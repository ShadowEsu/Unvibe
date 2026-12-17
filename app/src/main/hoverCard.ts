/**
 * Hover card (v8, ledger 691 §3.9): with auto mode on, a compact card that appears after a selection settles, right
 * below the pointer. Shows summary (streaming) + 2 top bullets + Open/Save. Never steals focus; dismissed on pointer
 * leave + 400 ms, Esc (held globally while it shows), or a new selection; closing it stops its stream.
 *
 * Security S-2 on #460: the card takes the same credit as a press (main.ts, hoverCardFlow.startHoverExplain), Open
 * hands this run to the panel and Save pins the lesson it recorded (neither sends the code again), and every IPC
 * message must come from the card's own window.
 *
 * BOSS rule (phase 5): no SVG connectors to third-party editors. The hover card uses pills only.
 */
import { BrowserWindow, globalShortcut, ipcMain, screen } from 'electron';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { secureWebPrefs, lockNavigation } from './windows';
import { settings } from './settings';
import { initWidget, runReview, type ReviewSession } from './review';
import type { ExplanationLevel } from '../core/protocol';
import type { SelectionCredit } from './selectionCredit';
import { cardAction, closeCardRun, reholdEscape } from './hoverCardFlow';
import { store } from './store';

/** A selected-code credit that paid for an answer the closed card never got goes back (as for a press). */
const refundCredit = (): void => { store().refundBetaSelectedCodePrompt(); };

const page = (name: string) => path.join(__dirname, `../renderer/${name}/${name}.html`);

const CARD_W = 440;
const CARD_MIN_H = 80;
const CARD_MAX_H = 320;
/** Gap between the selection end and the card top. */
const CARD_GAP = 8;
/** Minimum space below cursor for the card; otherwise flip above. */
const FLIP_THRESHOLD = 220;
/** Auto-dismiss after pointer leaves card + selection, ms. */
const DISMISS_DELAY = 400;

let win: BrowserWindow | null = null;
let session: ReviewSession | null = null;
let dismissTimer: NodeJS.Timeout | null = null;
let escapeHeld = false;
/** The card's run now belongs to the panel (Open): closing the card must not stop it. */
let handedOver = false;
/** Injected by main.ts: hand a finished run to the panel, and pin a run's lesson to Saved (pinLesson). */
let adoptFn: ((run: ReviewSession) => void) | null = null;
let pinFn: ((cardWin: BrowserWindow, run: ReviewSession) => boolean) | null = null;

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/** Inject callbacks from main.ts. */
export function registerHoverCard(deps: {
  adopt: (run: ReviewSession) => void;
  pin: (cardWin: BrowserWindow, run: ReviewSession) => boolean;
}): void {
  adoptFn = deps.adopt;
  pinFn = deps.pin;
}

/** Show the hover card below the cursor position; `credit` is the selected-code credit the caller already took. */
export function showHoverCard(code: string, sourceApp: string, cursorX: number, cursorY: number, credit: SelectionCredit): void {
  hideHoverCard();

  const display = screen.getDisplayNearestPoint({ x: cursorX, y: cursorY });
  const { workArea } = display;

  const w = CARD_W;
  const h = CARD_MIN_H;

  // Position: left-aligned to cursor, below cursor with CARD_GAP
  const x = Math.max(workArea.x, Math.min(cursorX, workArea.x + workArea.width - w));
  let y = cursorY + CARD_GAP;

  // Flip above if not enough space below
  if (cursorY + CARD_GAP + FLIP_THRESHOLD > workArea.y + workArea.height) {
    y = cursorY - CARD_GAP - h;
  }

  const bw = new BrowserWindow({
    x,
    y,
    width: w,
    height: h,
    frame: false,
    transparent: true,
    resizable: false,
    movable: false,
    focusable: false,
    skipTaskbar: true,
    hasShadow: false,
    alwaysOnTop: true,
    fullscreenable: false,
    acceptFirstMouse: true,
    roundedCorners: false,
    ...(process.platform === 'darwin' ? { type: 'panel' as const } : {}),
    show: false,
    // Drawn at 1, not UI_ZOOM: the card is v8's 440 px card on screen (hoverCard.css is in screen px).
    webPreferences: { ...secureWebPrefs(), zoomFactor: 1 },
  });

  bw.setAlwaysOnTop(true, 'screen-saver', 2);
  bw.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true, skipTransformProcessType: true });
  if (process.platform === 'darwin') {
    bw.setHiddenInMissionControl(true);
    bw.setWindowButtonVisibility(false);
  }

  lockNavigation(bw);
  win = bw;
  handedOver = false;

  const level: ExplanationLevel = settings().all().defaultExplanationLevel;
  const run: ReviewSession = {
    reviewId: randomUUID(),
    code,
    sourceApp,
    abort: null,
    recorded: false,
    level,
    suggestFixes: false,
    points: true,
  };
  // A trial build's credit goes back if this run fails (review.ts) or the card closes before its answer (closeCardRun).
  if (credit === 'held') run.selectionCredit = 'held';
  session = run;

  const onReady = (e: Electron.IpcMainEvent): void => {
    if (win !== bw || bw.isDestroyed() || session !== run || e.sender !== bw.webContents) return;
    bw.showInactive();
    holdEscape(true);
    initWidget(bw, run, { autoStart: true });
    void runReview(bw, run, { level: run.level });
  };
  ipcMain.on('hoverCard:ready', onReady);

  bw.on('closed', () => {
    ipcMain.removeListener('hoverCard:ready', onReady);
    if (win === bw) {
      closeCardRun(session, handedOver, refundCredit);
      holdEscape(false);
      win = null;
      session = null;
    }
    clearDismissTimer();
  });

  void bw.loadFile(page('hoverCard'));
}

/** Hide and destroy the hover card; its stream stops unless the panel took the run over. */
export function hideHoverCard(): void {
  clearDismissTimer();
  holdEscape(false);
  closeCardRun(session, handedOver, refundCredit);
  const closing = win;
  win = null;
  session = null;
  if (closing && !closing.isDestroyed()) closing.destroy();
}

/** Is the hover card visible? */
export function isHoverCardVisible(): boolean {
  return win !== null && !win.isDestroyed();
}

/** Resize the card height to fit content. */
function fitHoverCardHeight(contentHeight: number): void {
  if (!win || win.isDestroyed()) return;
  const h = Math.max(CARD_MIN_H, Math.min(CARD_MAX_H, Math.ceil(contentHeight)));
  const [w] = win.getSize();
  win.setSize(w, h);
}

/** Start the auto-dismiss timer (pointer left card area). */
function startDismissTimer(): void {
  clearDismissTimer();
  dismissTimer = setTimeout(() => hideHoverCard(), DISMISS_DELAY);
}

/** Cancel the auto-dismiss timer (pointer re-entered card area). */
function clearDismissTimer(): void {
  if (dismissTimer) { clearTimeout(dismissTimer); dismissTimer = null; }
}

/** Esc closes the card while it shows, held only then (the card never takes focus, so its own keydown can't). */
function holdEscape(on: boolean): void {
  if (on && !escapeHeld) {
    try {
      escapeHeld = globalShortcut.register('Escape', () => hideHoverCard());
    } catch {
      escapeHeld = false;
    }
  } else if (!on && escapeHeld) {
    globalShortcut.unregister('Escape');
    escapeHeld = false;
  }
}

/**
 * registerShortcut's `globalShortcut.unregisterAll()` also drops the card's Esc: main calls this right after it, so the
 * card stays dismissable with Esc while it shows (Security S-2 follow-up).
 */
export function refreshHoverCardEscape(): void {
  escapeHeld = reholdEscape(escapeHeld, {
    isRegistered: () => globalShortcut.isRegistered('Escape'),
    register: () => globalShortcut.register('Escape', () => hideHoverCard()),
  });
}

// ---------------------------------------------------------------------------
// IPC handlers (registered once at import time); each only from the card's own window (Security S-2 L2).
// ---------------------------------------------------------------------------

const fromCard = (e: Electron.IpcMainEvent): boolean => Boolean(win && !win.isDestroyed() && e.sender === win.webContents);

ipcMain.on('hoverCard:dismiss', (e) => { if (fromCard(e)) hideHoverCard(); });
ipcMain.on('hoverCard:open', (e) => {
  if (!fromCard(e) || !adoptFn) return;
  const adopt = adoptFn;
  if (cardAction('open', session, { pin: () => false, adopt: (run) => { handedOver = true; adopt(run); } })) hideHoverCard();
});
ipcMain.on('hoverCard:save', (e) => {
  if (!fromCard(e) || !pinFn || !win) return;
  const pin = pinFn;
  const cardWin = win;
  if (cardAction('save', session, { pin: (run) => pin(cardWin, run), adopt: () => undefined })) hideHoverCard();
});
ipcMain.on('hoverCard:fitHeight', (e, height: unknown) => {
  if (fromCard(e) && typeof height === 'number' && Number.isFinite(height)) fitHoverCardHeight(height);
});
ipcMain.on('hoverCard:pointerEnter', (e) => { if (fromCard(e)) clearDismissTimer(); });
ipcMain.on('hoverCard:pointerLeave', (e) => { if (fromCard(e)) startDismissTimer(); });
