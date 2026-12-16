import { app, globalShortcut, ipcMain, screen, type BrowserWindow } from 'electron';
import { spawn, type ChildProcess } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { createInterface } from 'node:readline';
import {
  anywhereCode,
  AUTO_SETTLE_MS,
  AutoExplainGate,
  AutoSettle,
  bubbleCopy,
  EDITOR_NAMES,
  ghostPlacement,
  ghostWindowBounds,
  GHOST_IDLE_MS,
  GHOST_SIZE,
  parseHelperLine,
  previewBullets,
  previewTitle,
  PILL_WIDTH,
  reduceGhost,
  type BubbleItem,
  type BubblePlatform,
  type GhostInput,
  type GhostState,
  type Point,
} from '../core/bubble';
import { isCodeCheck } from '../core/isCodeCheck';
import { isProPlan } from '../core/plan';
import { scanReviewPayload } from '../core/secretFilter';
import { explanationFailure, serviceMessage } from '../core/serviceError';
import { SseParser } from '../core/sse';
import { shown, UI_ZOOM } from '../core/uiZoom';
import type { ExplanationLevel } from '../core/protocol';
import { readAiKey } from './aiKey';
import { postPreview } from './backend';
import { bubbleStore } from './bubbleStore';
import { providerInUse } from './consent';
import { codeConsented, sendingSwitchedOff } from './consentStore';
import { buildSelectionPayload, sendNearbyFiles } from './contextBuilder';
import { buildLocalPreviewSystemPrompt, buildLocalPreviewUserPrompt, streamLocalAi } from './localAi';
import { captureForAuto, captureSelection, frontmostApp, readSelectionAnywhere } from './selection';
import { settings } from './settings';
import { store } from './store';
import { cachedAppUsage } from './usage';
import { createGhostWindow } from './windows';
import { autoExplainer } from './hoverCardFlow';

/** What the ghost's renderer draws. Only what main decided; nothing from another app's window reaches it. */
export interface GhostView {
  look: 'hidden' | 'ghost' | 'pill' | 'preview';
  flipped: boolean;
  shortcut: string;
  preview?: {
    phase: 'reading' | 'streaming' | 'done' | 'error';
    title: string;
    bullets: string[];
    message?: string;
  };
}

const FIRST_TOKEN_MS = 30_000;
const STREAM_IDLE_MS = 30_000;
const RESTART_WINDOW_MS = 10 * 60_000;
const MAX_RESTARTS = 5;
const NOT_READ = "Couldn't read your selection. Select the code again, then press the button or the shortcut.";

/**
 * Which system's editor list and coordinates apply. The real platform, except in an unpackaged dev build, where
 * `UNVIBE_DEV_BUBBLE_PLATFORM` lets the laptop harness walk the Mac or Windows behaviour with a scripted helper.
 */
function bubblePlatform(): BubblePlatform | null {
  const dev = !app.isPackaged ? process.env.UNVIBE_DEV_BUBBLE_PLATFORM : undefined;
  const p = dev === 'darwin' || dev === 'win32' ? dev : process.platform;
  return p === 'darwin' || p === 'win32' ? p : null;
}

/**
 * The helper ships inside the app (Security H1): Contents/Resources/selection-watch on a Mac, resources\selection-watch
 * on Windows, launched by that absolute path with no arguments. An unpackaged build uses native/dist, or the dev-only
 * scripted helper the laptop harness names.
 */
export function helperPath(): string | null {
  const devScript = !app.isPackaged ? process.env.UNVIBE_DEV_SELECTION_HELPER : undefined;
  if (devScript) return path.isAbsolute(devScript) && existsSync(devScript) ? devScript : null;
  const name = process.platform === 'win32' ? 'unvibe-selection-watch.exe' : 'unvibe-selection-watch';
  const dir = app.isPackaged ? path.join(process.resourcesPath, 'selection-watch') : path.join(app.getAppPath(), 'native', 'dist');
  const file = path.join(dir, name);
  return existsSync(file) ? file : null;
}

export interface BubbleDeps {
  /** Exactly what Control+U does (Security G7). */
  explain: () => void;
  /** The full explanation of a selection Quick look already read: counts as one explanation. */
  explainCaptured: (code: string, sourceApp: string) => void;
  /** Auto mode's explanation of a selection it read: the same as explainCaptured, with Suggested fixes (ledger 646). */
  explainAuto: (code: string, sourceApp: string) => void;
  /** Auto mode's instant panel (680): slim top-of-screen explanation. Falls back to explainAuto when not wired. */
  explainInstant?: (code: string, sourceApp: string) => void;
  /** Hover card (691): compact card below the selection. Falls back to explainInstant then explainAuto. */
  explainHoverCard?: (code: string, sourceApp: string) => void;
  /** A new selection began (the hover card closes, Security S-2 L1). */
  selectionChanged?: () => void;
  /** An explanation is being fetched now. */
  busy: () => boolean;
  /** A press would stop at a limit now (the allowance with `remaining` left, or a trial build's selected-code prompts). */
  limited: (remaining: number) => boolean;
  /** Whether a sender is Settings (the companion): only it may change the switches. */
  fromSettings: (sender: Electron.WebContents) => boolean;
}

let deps: BubbleDeps | null = null;
let helper: ChildProcess | null = null;
let restarts: number[] = [];
let restartTimer: ReturnType<typeof setTimeout> | null = null;
let ghostWin: BrowserWindow | null = null;
let ghostReady = false;
let state: GhostState = { look: 'hidden' };
let anchor: { x: number; y: number; flipped: boolean } | null = null;
let restingPointer: Point | null = null;
let idleTimer: ReturnType<typeof setTimeout> | null = null;
let previewHeight = 120;
// The pill's measured width (the renderer reports it: the shortcut's caps differ by platform and setting).
let pillWidth = PILL_WIDTH;
let preview: { run: number; abort: AbortController; code: string | null; sourceApp: string; view: NonNullable<GhostView['preview']> } | null = null;
let previewRuns = 0;
let escapeHeld = false;
// Auto mode (ledger 646): the 700 ms wait after a mouse-up, when that mouse-up came (the read skips if any input followed
// it), and the guards' memory. The button's idle waits while a run for its state is under way, and starts over after
// one that left it showing.
const autoSettle = new AutoSettle<GhostState>(() => state, runAuto, AUTO_SETTLE_MS, (armed) => {
  if (state === armed) scheduleIdle();
});
let autoSettleStartedAt = 0;
const autoGate = new AutoExplainGate();

function active(): boolean {
  return bubblePlatform() !== null && bubbleStore().state().ghost && !sendingSwitchedOff();
}

/** Starts or stops the helper to match the switch, the agreement's off switch and the platform. Call after any of them changes. */
export function refreshBubble(): void {
  if (active()) startHelper();
  else stopBubble();
  // registerShortcut's unregisterAll() also drops a card's Esc: take it back while the card still shows (NIT N3).
  if (escapeHeld && !globalShortcut.isRegistered('Escape')) {
    escapeHeld = false;
    holdEscape(true);
  }
}

export function stopBubble(): void {
  if (restartTimer) clearTimeout(restartTimer);
  restartTimer = null;
  const running = helper;
  helper = null;
  running?.kill();
  apply({ look: 'hidden' });
}

function startHelper(): void {
  if (helper || restartTimer) return;
  const file = helperPath();
  if (!file) return;
  // No arguments, no shell, and stderr is never read or kept (Security H1, H2).
  const child = spawn(file, [], { stdio: ['pipe', 'pipe', 'ignore'], windowsHide: true, shell: false });
  helper = child;
  createInterface({ input: child.stdout! }).on('line', (line) => {
    const event = parseHelperLine(line);
    if (event) onInput(event);
  });
  child.on('error', () => undefined);
  child.on('exit', () => {
    if (helper !== child) return;
    helper = null;
    apply({ look: 'hidden' });
    const now = Date.now();
    restarts = [...restarts.filter((at) => now - at < RESTART_WINDOW_MS), now];
    // A helper that keeps dying is left stopped; Control+U still works.
    if (restarts.length > MAX_RESTARTS || !active()) return;
    restartTimer = setTimeout(() => {
      restartTimer = null;
      refreshBubble();
    }, 2_000);
  });
}

/** Windows hooks report physical pixels; Electron places windows in DIPs. */
function toDip(p: Point): Point {
  return process.platform === 'win32' && bubblePlatform() === 'win32' ? screen.screenToDipPoint(p) : p;
}

function insideBubble(p: Point): boolean {
  if (!ghostWin || ghostWin.isDestroyed() || !ghostWin.isVisible()) return false;
  const b = ghostWin.getBounds();
  return p.x >= b.x && p.x < b.x + b.width && p.y >= b.y && p.y < b.y + b.height;
}

function onInput(input: GhostInput): void {
  const platform = bubblePlatform();
  if (!platform) return;
  const event = 'x' in input && 'y' in input ? { ...input, ...toDip(input) } : input;
  const before = state;
  const next = reduceGhost(state, event, { platform, previewOn: bubbleStore().state().preview, inside: insideBubble, anywhere: bubbleStore().anywhere() });
  if (next.effect === 'none' && next.state === before) return;
  if (next.effect === 'explain') {
    apply(next.state);
    deps?.explain();
    return;
  }
  if (event.e === 'select' && next.state.look === 'ghost') {
    anchor = null;
    // Where the pointer rests, so the ghost is never placed under it (G7).
    restingPointer = event.px !== undefined && event.py !== undefined ? toDip({ x: event.px, y: event.py }) : null;
  }
  apply(next.state);
  if (next.effect === 'preview') void runPreview(++previewRuns);
  // Auto mode (ledger 646): once a drag or triple-click selection has stayed put for about 700 ms after the mouse-up (no
  // click, scroll, new selection or app switch: any of them changes the button's state, which cancels the wait), explain
  // it with no press. A double-click picks one word, never enough to explain, so it never reaches the clipboard (MUST-A2).
  // Outside the editors (select anywhere, ledger 655) the same wait runs with nothing on screen.
  if (event.e === 'select') deps?.selectionChanged?.();
  if (event.e === 'select' && event.g !== 'double' && (next.state.look === 'ghost' || next.state.look === 'watching') && bubbleStore().state().auto) {
    autoSettleStartedAt = Date.now();
    autoSettle.arm(next.state);
  }
}

/**
 * The guards, then the same explanation a press starts. Anything that stops it leaves the button showing, so a press
 * still works. Nothing here retries: a skipped or failed start waits for the next selection.
 */
async function runAuto(armed: GhostState): Promise<void> {
  const still = () => state === armed && active() && bubbleStore().state().auto;
  if (armed.look === 'hidden') return;
  if (armed.look === 'watching') return runAnywhere(armed);
  try {
    const usage = await cachedAppUsage();
    if (!still() || !deps) return;
    // Nothing is read before the AI agreement: a press opens the panel on it instead (Security CC-4).
    if (!codeConsented(providerInUse(usage.remaining))) return;
    const before = autoGate.before(Date.now(), { busy: deps.busy(), limited: deps.limited(usage.remaining) });
    if (before === 'show-limit') {
      // What a press shows at the limit, once; nothing more starts until a selection after it resets.
      apply({ look: 'hidden' });
      deps.explain();
      return;
    }
    if (before !== 'read') return;
    const capture = await captureForAuto(armed.app, autoSettleStartedAt);
    if (!still() || !capture.code) return;
    // The same rule as in other apps (ledger 655): a selection that isn't code (a README paragraph, a comment block)
    // is never sent automatically. The button stays, so a press still explains it.
    // isCodeCheck (680 A.1): pure, sync, no network. Replaces detectCode for the auto path.
    if (!isCodeCheck({ text: capture.code }).isCode) return;
    // Not armed.app on the Mac: that's the helper's bundle id, and the panel and Library show frontmostApp()'s
    // process name ("Cursor", not "com.todesktop.…"). The button's idle waits for this run (AutoSettle's hold).
    const sourceApp = capture.sourceApp ?? (await frontmostApp()) ?? '';
    // A press may have started an explanation while the selection was read: auto mode never replaces it.
    if (!still() || deps.busy()) return;
    // The repeat check keeps a hash of the text, in memory only.
    const hash = createHash('sha256').update(capture.code).digest('hex');
    if (autoGate.after(Date.now(), capture.code, hash) !== 'start') return;
    apply({ look: 'hidden' });
    autoExplainer('start', deps)(capture.code, sourceApp);
  } catch {
    /* the button stays; a press still works */
  }
}

/**
 * Select anywhere (ledger 655): a selection outside the editors, settled. Read through accessibility (no keystroke, no
 * clipboard; nothing if the app gives no accessible text), then judged on this computer: the size floor, then the code
 * detector. Too short or not code ends here: nothing shown, nothing sent, nothing kept, and no cooldown used, so code
 * selected next isn't held up.
 * Code goes through the same guards as auto mode in the editors (agreement, one at a time, 15 s apart, the 10-minute
 * repeat check, the limit shown once) and the same explanation, secret check included.
 */
async function runAnywhere(armed: GhostState & { look: 'watching' }): Promise<void> {
  const still = () => state === armed && active() && bubbleStore().anywhere();
  try {
    const usage = await cachedAppUsage();
    if (!still() || !deps) return;
    // Nothing is read before the AI agreement (Security CC-4), nothing while an explanation is under way, and on
    // Windows not within 3 s of the last read.
    if (!codeConsented(providerInUse(usage.remaining)) || deps.busy()) return;
    if (!autoGate.anywhereRead(Date.now(), bubblePlatform())) return;
    const read = await readSelectionAnywhere(armed.app, autoSettleStartedAt);
    if (!still() || read.text === null) return;
    if (!anywhereCode(read.text)) return;
    const hash = createHash('sha256').update(read.text).digest('hex');
    const gate = autoGate.anywhere(Date.now(), { busy: deps.busy(), limited: deps.limited(usage.remaining) }, hash);
    if (gate !== 'start' && gate !== 'show-limit') return;
    const sourceApp = read.sourceApp ?? (await frontmostApp()) ?? '';
    if (!still()) return;
    apply({ look: 'hidden' });
    // At a limit the panel shows the limit, once, as a press would; the explanation stops there and nothing is sent
    // (explainAuto → startReview, never the hover card: Security S-2 M1).
    autoExplainer(gate, deps)(read.text, sourceApp);
  } catch {
    /* nothing shows; the shortcut still works */
  }
}

function shortcut(): string {
  return settings().all().shortcut;
}

function view(): GhostView {
  return {
    look: state.look === 'watching' ? 'hidden' : state.look,
    flipped: anchor?.flipped ?? false,
    shortcut: shortcut(),
    ...(state.look === 'preview' && preview ? { preview: preview.view } : {}),
  };
}

function ensureWindow(): BrowserWindow {
  if (ghostWin && !ghostWin.isDestroyed()) return ghostWin;
  ghostReady = false;
  const win = createGhostWindow();
  win.webContents.on('did-finish-load', () => {
    ghostReady = true;
    if (!win.isDestroyed()) win.webContents.send('ghost:view', view());
  });
  win.on('closed', () => {
    if (ghostWin === win) ghostWin = null;
  });
  ghostWin = win;
  return win;
}

function scheduleIdle(): void {
  if (idleTimer) clearTimeout(idleTimer);
  idleTimer = null;
  if (state.look === 'ghost' && !autoSettle.holds(state)) idleTimer = setTimeout(() => onInput({ e: 'idle' }), GHOST_IDLE_MS);
}

function apply(next: GhostState): void {
  // Leaving the card for any reason, from any path (an event, the switch going off, the helper exiting), drops its
  // request, its result and its Esc (Security A4; SHOULD-366a / lead S1).
  if (state.look === 'preview' && next.look !== 'preview') endPreview();
  // Any change to the button (a click, a scroll, a new selection, a press, the switch going off) ends a pending auto start.
  if (next !== state) autoSettle.cancel();
  state = next;
  scheduleIdle();
  if (next.look === 'hidden' || next.look === 'watching') {
    anchor = null;
    if (ghostWin && !ghostWin.isDestroyed()) {
      ghostWin.hide();
      if (ghostReady) ghostWin.webContents.send('ghost:view', view());
    }
    return;
  }
  const work = screen.getDisplayNearestPoint(next.at).workArea;
  anchor ??= ghostPlacement(next.at, work, pillWidth, restingPointer ?? undefined);
  const win = ensureWindow();
  const bounds = ghostWindowBounds(anchor, next.look, work, previewHeight, pillWidth);
  win.setBounds(bounds);
  // Windows keeps a transparent frameless window at least about 64 px on each side (electron#23200), so a 32 px
  // button got an invisible strip to its right and below it that took clicks meant for the editor. The shape clips the
  // window, both what's drawn and what takes the pointer, to the bounds asked for.
  if (process.platform === 'win32') win.setShape([{ x: 0, y: 0, width: bounds.width, height: bounds.height }]);
  if (ghostReady) win.webContents.send('ghost:view', view());
  if (!win.isVisible()) win.showInactive();
  win.moveTop();
}

function sendPreview(patch: Partial<NonNullable<GhostView['preview']>>): void {
  if (!preview) return;
  preview.view = { ...preview.view, ...patch };
  if (state.look === 'preview' && ghostWin && !ghostWin.isDestroyed() && ghostReady) ghostWin.webContents.send('ghost:view', view());
}

/** Esc closes the card while it shows (A4), held only then: the ghost itself never listens to keys (G3). */
function holdEscape(on: boolean): void {
  if (on && !escapeHeld) {
    try {
      escapeHeld = globalShortcut.register('Escape', () => onInput({ e: 'close' }));
    } catch {
      escapeHeld = false;
    }
  } else if (!on && escapeHeld) {
    globalShortcut.unregister('Escape');
    escapeHeld = false;
  }
}

function endPreview(): void {
  holdEscape(false);
  preview?.abort.abort();
  preview = null;
  previewHeight = 120;
}

/**
 * Quick look (D5 T3): read the selection the way Control+U does, run the same secret scan, then stream 3 bullets
 * from the preview route (or the person's own key). Nothing is saved to the Library (A8). A selection with any
 * secret-scan finding goes to the full panel instead, which shows the scan's own question.
 */
/** Quick look's run; a throw before the request (usage, capture, payload) shows the error, never a stuck card (lead N3). */
async function runPreview(run: number): Promise<void> {
  try {
    await previewSteps(run);
  } catch {
    if (preview?.run === run) sendPreview({ phase: 'error', message: 'Quick look could not finish just now. Open the full explanation instead.' });
  }
}

async function previewSteps(run: number): Promise<void> {
  const abort = new AbortController();
  preview = { run, abort, code: null, sourceApp: '', view: { phase: 'reading', title: '', bullets: [] } };
  holdEscape(true);
  sendPreview({});
  const current = () => preview?.run === run && !abort.signal.aborted;
  const usage = await cachedAppUsage();
  const provider = providerInUse(usage.remaining);
  if (!current()) return;
  if (!codeConsented(provider)) {
    // The panel asks for the agreement first; nothing is read before it (Security CC-4).
    onInput({ e: 'close' });
    deps?.explain();
    return;
  }
  const capture = await captureSelection({});
  if (!current()) return;
  if (!capture.code) {
    sendPreview({ phase: 'error', message: NOT_READ });
    return;
  }
  const code = capture.code;
  const sourceApp = capture.sourceApp ?? (await frontmostApp()) ?? '';
  if (!current()) return;
  preview!.code = code;
  preview!.sourceApp = sourceApp;
  sendPreview({ title: previewTitle(code) });
  const chosen: ExplanationLevel = settings().all().defaultExplanationLevel;
  const level: ExplanationLevel = chosen === 'expert' && !isProPlan(usage.plan) ? 'advanced' : chosen;
  const built = await buildSelectionPayload({ code, level, withNearby: sendNearbyFiles(usage.plan) });
  if (!current()) return;
  if (scanReviewPayload(built.payload).length > 0) {
    onInput({ e: 'close' });
    deps?.explainCaptured(code, sourceApp);
    return;
  }
  let text = '';
  let timedOut = false;
  let watchdog = setTimeout(() => { timedOut = true; abort.abort(); }, FIRST_TOKEN_MS);
  const take = (chunk: string) => {
    clearTimeout(watchdog);
    watchdog = setTimeout(() => { timedOut = true; abort.abort(); }, STREAM_IDLE_MS);
    text += chunk;
    if (current()) sendPreview({ phase: 'streaming', bullets: previewBullets(text) });
  };
  try {
    const prefs = settings().all();
    const key = readAiKey();
    if (provider !== 'unvibe' && key) {
      // A9: the person's own key, at their cost; the setting says so before it's ticked.
      await streamLocalAi({
        provider: prefs.aiProvider,
        apiKey: key,
        system: buildLocalPreviewSystemPrompt(built.payload),
        user: buildLocalPreviewUserPrompt(built.payload),
        onToken: take,
        signal: abort.signal,
      });
      if (current()) sendPreview({ phase: 'done', bullets: previewBullets(text) });
      return;
    }
    const res = await postPreview(built.payload, store().token(), abort.signal);
    if (!res.ok || !res.body) {
      const body = (await res.json().catch(() => ({}))) as { error?: unknown; message?: unknown };
      const message = res.status === 401 ? explanationFailure(401, body).message : serviceMessage(body) || 'Quick look could not finish just now. Open the full explanation instead.';
      if (current()) sendPreview({ phase: 'error', message });
      return;
    }
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    const parser = new SseParser();
    let completed = false;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      for (const ev of parser.feed(decoder.decode(value, { stream: true }))) {
        // Only token, done and error are read, each from its checked field (as for an explanation).
        if (ev.type === 'token' && typeof ev.text === 'string') take(ev.text);
        else if (ev.type === 'error') {
          if (current()) sendPreview({ phase: 'error', message: serviceMessage(ev) || 'Quick look could not finish just now. Open the full explanation instead.' });
          return;
        } else if (ev.type === 'done') completed = true;
      }
    }
    if (current()) {
      sendPreview(completed
        ? { phase: 'done', bullets: previewBullets(text) }
        : { phase: 'error', message: 'Quick look stopped before it finished. Open the full explanation instead.' });
    }
  } catch {
    if (preview?.run !== run) return;
    if (!abort.signal.aborted || timedOut) {
      sendPreview({ phase: 'error', message: timedOut ? 'Quick look took too long. Open the full explanation instead.' : 'Unvibe could not reach Quick look. Check your connection, or open the full explanation.' });
    }
  } finally {
    clearTimeout(watchdog);
  }
}

function openFull(): void {
  const held = preview;
  onInput({ e: 'close' });
  if (held?.code) deps?.explainCaptured(held.code, held.sourceApp);
  else deps?.explain();
}

export interface BubbleSettings {
  /** The helper exists for this system (Mac and Windows builds); Linux has no button. */
  available: boolean;
  ghost: boolean;
  preview: boolean;
  auto: boolean;
  /** Auto mode reads selections in any app (ledger 655); false while it was turned on under the editors-only copy. */
  anywhere: boolean;
  editors: string;
  copy: ReturnType<typeof bubbleCopy>;
}

export function bubbleSettings(): BubbleSettings {
  const platform = bubblePlatform();
  const pretty = platform === 'win32' ? 'Ctrl+Alt+U' : 'Control+U';
  return {
    available: platform !== null && helperPath() !== null,
    ...bubbleStore().state(),
    anywhere: bubbleStore().anywhere(),
    editors: platform ? EDITOR_NAMES[platform] : '',
    copy: bubbleCopy(pretty),
  };
}

export function registerBubble(d: BubbleDeps): void {
  deps = d;
  const fromGhost = (e: Electron.IpcMainEvent) => Boolean(ghostWin && !ghostWin.isDestroyed() && e.sender === ghostWin.webContents);
  ipcMain.on('ghost:hover', (e, on: unknown) => {
    if (fromGhost(e) && typeof on === 'boolean') onInput({ e: 'hover', on });
  });
  ipcMain.on('ghost:press', (e) => {
    if (fromGhost(e)) onInput({ e: 'press' });
  });
  ipcMain.on('ghost:close', (e) => {
    if (fromGhost(e)) onInput({ e: 'close' });
  });
  ipcMain.on('ghost:openFull', (e) => {
    if (fromGhost(e) && state.look === 'preview') openFull();
  });
  // The page measures in CSS px; the window is drawn at UI_ZOOM (658), so its size in points is that times the zoom.
  ipcMain.on('ghost:height', (e, height: unknown) => {
    if (!fromGhost(e) || typeof height !== 'number' || !Number.isFinite(height) || state.look !== 'preview') return;
    previewHeight = Math.round(height * UI_ZOOM);
    apply(state);
  });
  ipcMain.on('ghost:width', (e, width: unknown) => {
    if (!fromGhost(e) || typeof width !== 'number' || !Number.isFinite(width)) return;
    const next = Math.round(Math.min(shown(240), Math.max(GHOST_SIZE, width * UI_ZOOM)));
    if (next === pillWidth) return;
    pillWidth = next;
    if (state.look === 'pill') apply(state);
  });
  ipcMain.handle('bubble:get', () => bubbleSettings());
  // `withButton`: auto mode turned on from Settings with both lines ticked, the button's and its own (ledger 646 rule 1).
  ipcMain.handle('bubble:set', (e, item: unknown, on: unknown, withButton: unknown) => {
    if (!deps?.fromSettings(e.sender) || (item !== 'ghost' && item !== 'preview' && item !== 'auto') || typeof on !== 'boolean') return bubbleSettings();
    bubbleStore().set(item as BubbleItem, on, new Date(), item === 'auto' && withButton === true);
    refreshBubble();
    return bubbleSettings();
  });
  app.on('will-quit', () => stopBubble());
  refreshBubble();
}
