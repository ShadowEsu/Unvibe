/**
 * Hover card (v8, ledger 691 §3.9): a compact card that appears ~300 ms after a selection settles,
 * right below the selected code. Shows summary (streaming) + 2 top bullets + Open/Save.
 * Never steals focus; dismissed on pointer leave + 400 ms, Esc, or selection change.
 *
 * BOSS rule (phase 5): no SVG connectors to third-party editors. The hover card uses pills only.
 */
import { BrowserWindow, ipcMain, screen } from 'electron';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { secureWebPrefs, lockNavigation } from './windows';
import { settings } from './settings';
import { initWidget, runReview, type ReviewSession } from './review';
import type { ExplanationLevel } from '../core/protocol';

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
/** Callback injected by main.ts to open the full widget with captured code. */
let expandFn: ((code: string, sourceApp: string) => void) | null = null;
/** Callback to save the explanation. */
let saveFn: ((code: string, sourceApp: string, text: string) => void) | null = null;

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/** Inject callbacks from main.ts. */
export function registerHoverCard(deps: {
  expand: (code: string, sourceApp: string) => void;
  save: (code: string, sourceApp: string, text: string) => void;
}): void {
  expandFn = deps.expand;
  saveFn = deps.save;
}

/** Show the hover card below the cursor position. */
export function showHoverCard(code: string, sourceApp: string, cursorX: number, cursorY: number): void {
  hideHoverCard();

  const display = screen.getDisplayNearestPoint({ x: cursorX, y: cursorY });
  const { workArea } = display;

  const w = CARD_W;
  const h = CARD_MIN_H;

  // Position: left-aligned to cursor, below cursor with CARD_GAP
  let x = Math.max(workArea.x, Math.min(cursorX, workArea.x + workArea.width - w));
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

  const level: ExplanationLevel = settings().all().defaultExplanationLevel;
  session = {
    reviewId: randomUUID(),
    code,
    sourceApp,
    abort: null,
    recorded: false,
    level,
    suggestFixes: false,
    points: true,
  };

  const onReady = (_e: Electron.IpcMainEvent): void => {
    if (!win || win.isDestroyed() || !session) return;
    win.showInactive();
    initWidget(win, session, { autoStart: true });
    void runReview(win, session, { level: session.level });
  };
  ipcMain.once('hoverCard:ready', onReady);

  bw.on('closed', () => {
    ipcMain.removeListener('hoverCard:ready', onReady);
    if (win === bw) {
      win = null;
      session = null;
    }
    clearDismissTimer();
  });

  void bw.loadFile(page('hoverCard'));
}

/** Hide and destroy the hover card. */
export function hideHoverCard(): void {
  clearDismissTimer();
  if (!win || win.isDestroyed()) { win = null; session = null; return; }
  win.destroy();
  win = null;
  session = null;
}

/** Is the hover card visible? */
export function isHoverCardVisible(): boolean {
  return win !== null && !win.isDestroyed();
}

/** Resize the card height to fit content. */
export function fitHoverCardHeight(contentHeight: number): void {
  if (!win || win.isDestroyed()) return;
  const h = Math.max(CARD_MIN_H, Math.min(CARD_MAX_H, Math.ceil(contentHeight)));
  const [w] = win.getSize();
  win.setSize(w, h);
}

/** Start the auto-dismiss timer (pointer left card area). */
export function startDismissTimer(): void {
  clearDismissTimer();
  dismissTimer = setTimeout(() => hideHoverCard(), DISMISS_DELAY);
}

/** Cancel the auto-dismiss timer (pointer re-entered card area). */
export function clearDismissTimer(): void {
  if (dismissTimer) { clearTimeout(dismissTimer); dismissTimer = null; }
}

/** "Open" button: expand to the full panel and close the card. */
export function expandHoverToWidget(): void {
  if (!session || !expandFn) return;
  const code = session.code ?? '';
  const sourceApp = session.sourceApp ?? '';
  hideHoverCard();
  expandFn(code, sourceApp);
}

/** "Save" button: save the explanation. */
export function saveHoverResult(): void {
  if (!session || !saveFn || !win || win.isDestroyed()) return;
  // The renderer sends the current text back via IPC
  win.webContents.send('hoverCard:requestText');
}

// ---------------------------------------------------------------------------
// IPC handlers (registered once at import time)
// ---------------------------------------------------------------------------

ipcMain.on('hoverCard:ready', () => { /* handled by onReady above */ });
ipcMain.on('hoverCard:dismiss', () => hideHoverCard());
ipcMain.on('hoverCard:open', () => expandHoverToWidget());
ipcMain.on('hoverCard:save', (_e, text: string) => {
  if (session && saveFn) saveFn(session.code ?? '', session.sourceApp ?? '', text);
  hideHoverCard();
});
ipcMain.on('hoverCard:fitHeight', (_e, height: number) => fitHoverCardHeight(height));
ipcMain.on('hoverCard:pointerEnter', () => clearDismissTimer());
ipcMain.on('hoverCard:pointerLeave', () => startDismissTimer());
