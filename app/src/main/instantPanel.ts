/**
 * Instant explain panel (ledger 680 Part A): a slim, top-of-screen overlay that shows streaming AI
 * explanations when the user selects code. Never steals focus; can expand to the full side panel;
 * dismissed with Esc or the close button.
 */
import { BrowserWindow, ipcMain, screen } from 'electron';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import type { ReviewSession } from './review';
import { initWidget, runReview } from './review';
import { secureWebPrefs, lockNavigation } from './windows';
import { shown } from '../core/uiZoom';
import { settings } from './settings';
import type { ExplanationLevel } from '../core/protocol';

const page = (name: string) => path.join(__dirname, `../renderer/${name}/${name}.html`);

const PANEL_W = shown(576);   // 560 + 16 padding
const MIN_H = shown(56);
const MAX_H = shown(200);

let win: BrowserWindow | null = null;
let session: ReviewSession | null = null;
/** Callback injected by main.ts to open the full widget with captured code. */
let expandFn: ((code: string, sourceApp: string) => void) | null = null;

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/** Inject the callback that opens the full widget panel with captured code (called once from main.ts). */
export function registerInstantPanel(deps: { expand: (code: string, sourceApp: string) => void }): void {
  expandFn = deps.expand;
}

/** Create and show the instant panel at top-center of the active display. */
export function showInstantPanel(code: string, sourceApp: string): void {
  // Tear down any existing panel first.
  hideInstantPanel();

  const display = screen.getDisplayNearestPoint(screen.getCursorScreenPoint());
  const { workArea } = display;

  const w = PANEL_W;
  const h = MIN_H;
  const x = Math.round(workArea.x + (workArea.width - w) / 2);
  const y = workArea.y + shown(8);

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
    webPreferences: secureWebPrefs(),
  });

  bw.setAlwaysOnTop(true, 'screen-saver', 2);
  bw.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true, skipTransformProcessType: true });
  if (process.platform === 'darwin') {
    bw.setHiddenInMissionControl(true);
    bw.setWindowButtonVisibility(false);
  }

  lockNavigation(bw);

  win = bw;

  // Build a session for this instant explanation.
  const level: ExplanationLevel = settings().all().defaultExplanationLevel;
  session = {
    reviewId: randomUUID(),
    code,
    sourceApp,
    abort: null,
    recorded: false,
    level,
    suggestFixes: true,
    points: true,
  };

  const consented = settings().all().instantExplainConsented;

  // Once the renderer reports ready, either show consent or start streaming.
  const onReady = (_e: Electron.IpcMainEvent): void => {
    if (!win || win.isDestroyed() || !session) return;
    win.showInactive();
    if (!consented) {
      // First run: show the one-time consent notice instead of the explanation.
      win.webContents.send('instant:consent');
    } else {
      initWidget(win, session, { autoStart: true });
      void runReview(win, session, { level: session.level });
    }
  };
  ipcMain.once('instant:ready', onReady);

  // If the window is destroyed before ready fires, clean up the listener.
  bw.on('closed', () => {
    ipcMain.removeListener('instant:ready', onReady);
    if (win === bw) {
      win = null;
      session = null;
    }
  });

  void bw.loadFile(page('instant'));
}

/** Hide and destroy the instant panel. */
export function hideInstantPanel(): void {
  if (!win) return;
  session?.abort?.abort();
  if (!win.isDestroyed()) win.destroy();
  win = null;
  session = null;
}

/** The instant panel's BrowserWindow, if it exists. */
export function currentInstantPanel(): BrowserWindow | null {
  if (win && win.isDestroyed()) {
    win = null;
    session = null;
  }
  return win;
}

/** The instant panel's review session, if it exists. */
export function instantSession(): ReviewSession | null {
  return session;
}

/** Transfer the instant panel's session to the full widget panel, then close. */
export function expandInstantToWidget(): void {
  const s = session;
  if (!s?.code || !expandFn) {
    hideInstantPanel();
    return;
  }
  const code = s.code;
  const sourceApp = s.sourceApp ?? '';
  hideInstantPanel();
  expandFn(code, sourceApp);
}

/**
 * Resize the instant panel's height to fit rendered content.
 * Clamps between MIN_H and MAX_H; keeps x/y unchanged.
 */
export function fitInstantHeight(contentHeight: number): void {
  if (!win || win.isDestroyed()) return;
  const h = Math.max(MIN_H, Math.min(MAX_H, Math.round(contentHeight)));
  const bounds = win.getBounds();
  win.setBounds({ x: bounds.x, y: bounds.y, width: bounds.width, height: h });
}

/**
 * The user acknowledged the instant explain consent notice. Set the flag and start the
 * explanation that was deferred.
 */
export function consentInstantExplain(): void {
  settings().set({ instantExplainConsented: true });
  if (!win || win.isDestroyed() || !session) return;
  initWidget(win, session, { autoStart: true });
  void runReview(win, session, { level: session.level });
}
