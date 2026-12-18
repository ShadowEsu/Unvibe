import { app, BrowserWindow, nativeTheme, screen, shell, systemPreferences } from 'electron';
import path from 'node:path';
import { settings, type BarPosition, type BarSize, type InactiveBehavior, type ThemePreference } from './settings';
import { ownCodeStepDueNow } from './ownCodeStep';
import { noteWindowRevealed, noteWindowShown } from './progress';
import { isSafeExternalUrl } from '../core/permissions';
import { clampSpot, islandWindowAt, keepOnDisplays, NUDGE_PX, pillSpotIn, savedSpot, snapSpot, withSpot, type Spot } from './spots';
import { watchCommandU } from './commandUHint';
import { shown, UI_ZOOM } from '../core/uiZoom';

const preload = () => path.join(__dirname, '../preload/preload.cjs');
const page = (name: string) => path.join(__dirname, `../renderer/${name}/${name}.html`);

/**
 * Overlay B (Design b-refined SPEC, Pane), compact since 0.1.54 (Vitalii via BOSS 636, Design 633): 320 wide in every
 * Density; the height fits the content between 360 and 560, past which the answer scrolls inside while the header and
 * tabs stay. The renderer measures its content (widget:fitHeight). Those are CSS px; drawn at UI_ZOOM (658) the
 * window is 280 wide, 315 to 490 tall.
 */
export const PANEL_W = shown(320);
export const PANEL_MIN_H = shown(360);
export const PANEL_MAX_H = shown(560);
/** One shared review panel — ⌘U reuses this instead of stacking windows. */
let panelWin: BrowserWindow | null = null;
let barIsExpanded = false;
/** A notice's text is showing under the compact Island (renderer bar:setNotice). */
let barHasNotice = false;
let limitPauseActive = false;
/** A file or folder dialog the panel opened is up: its blur is not a click away. */
let panelDialogs = 0;

/** Runs a dialog the panel opened; meanwhile losing focus neither fades nor hides the panel. */
export async function whilePanelDialog<T>(work: () => Promise<T>): Promise<T> {
  panelDialogs += 1;
  try {
    return await work();
  } finally {
    panelDialogs -= 1;
  }
}

/** The panel's guide opened System Settings for Accessibility: losing focus to it is not a click away. Cleared when
 * the grant arrives (or the panel closes). */
let grantFlowOpen = false;
export function setGrantFlowOpen(open: boolean): void {
  grantFlowOpen = open;
}

export const secureWebPrefs = () => ({
  preload: preload(),
  contextIsolation: true,
  nodeIntegration: false,
  sandbox: true,
  zoomFactor: UI_ZOOM,
});

/**
 * Every window draws its page at UI_ZOOM (658). The web preference sets it for the first page; a reload or a new
 * page in the same window starts again at 1, so each finished load sets it once more.
 */
export function applyUiZoom(win: BrowserWindow): void {
  win.webContents.on('did-finish-load', () => {
    if (!win.isDestroyed() && win.webContents.getZoomFactor() !== UI_ZOOM) win.webContents.setZoomFactor(UI_ZOOM);
  });
}

/** Renderers are local files; deny any attempt to open new windows or navigate away. Every window passes here once. */
export function lockNavigation(win: BrowserWindow): void {
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (isSafeExternalUrl(url)) void shell.openExternal(url);
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (e) => e.preventDefault());
  applyUiZoom(win);
}

/**
 * Only macOS attaches the top Island to the screen edge around the camera notch. Elsewhere
 * 'top-center' is a floating pill below the top of the work area, like the other positions.
 */
function attachedIsland(position: BarPosition): boolean {
  return position === 'top-center' && process.platform === 'darwin';
}

/** The display the Island belongs on: the one under the pointer (Settings "Follow active display"), else the primary. */
function islandDisplay(): Electron.Display {
  return settings().all().followActiveDisplay
    ? screen.getDisplayNearestPoint(screen.getCursorScreenPoint())
    : screen.getPrimaryDisplay();
}

/**
 * Where the Island window goes, and whether a floating one opens its card upward. The notch Island is fixed to the
 * screen edge. A floating Island sits where the person last dragged it on this display (settings.islandSpots), else
 * where its Settings position names; it opens upward from the lower half of the screen.
 */
function barPlacement(position: BarPosition, w: number, h: number): { x: number; y: number; opensUp: boolean } {
  const display = islandDisplay();
  const { workArea, bounds } = display;
  const attached = attachedIsland(position);
  if (!attached) {
    const pill = { width: compactBarWidth(position), height: compactBarHeight(position) };
    const spot = savedSpot(settings().all().islandSpots, display.id, pill, workArea);
    if (spot) return islandWindowAt(spot, pill, { width: w, height: h }, workArea);
  }
  const centerArea = attached ? bounds : workArea;
  const cx = centerArea.x + Math.round((centerArea.width - w) / 2);
  const right = workArea.x + workArea.width - w - 12;
  // Keep every interactive pixel below the macOS camera/menu-bar safe area.
  const top = attached ? bounds.y : workArea.y + 12;
  const bottom = workArea.y + workArea.height - h - 12;
  const opensUp = position.startsWith('bottom');
  switch (position) {
    case 'top-center':
      return { x: cx, y: top, opensUp };
    case 'top-right':
      return { x: right, y: top, opensUp };
    case 'bottom-right':
      return { x: right, y: bottom, opensUp };
    default:
      return { x: cx, y: bottom, opensUp };
  }
}

/** The Island page draws its card above the pill when this is true (the Settings position alone can't say). */
let islandOpensUp: boolean | null = null;
function sendIslandDirection(win: BrowserWindow, opensUp: boolean): void {
  if (win.isDestroyed() || islandOpensUp === opensUp) return;
  islandOpensUp = opensUp;
  win.webContents.send('bar:opensUp', opensUp);
}
/** The Island page asks once it has loaded (its first `bar:opensUp` may have gone before it listened). */
export function islandDirection(): boolean {
  return islandOpensUp ?? settings().all().barPosition.startsWith('bottom');
}

/**
 * Compact top surface. Width leaves independent controls on both sides of a Mac notch. The Island's sizes below are
 * CSS px, so each window size is `shown(…)` of them (658, UI_ZOOM); the notch's gap and the menu bar's height are
 * physical and stay as they are.
 */
const FLOATING_BAR_W = 184;
const BOTTOM_BAR_COMPACT_W = 184;
/** Floating (not attached) bars open into a card this wide, above or below the pill. */
const FLOATING_EXPANDED_W = 372;
/**
 * Height of the expanded overview under (or above) the compact row: header, tiles, ramp, allowance, hint, an
 * optional note and the actions with no dead band above the buttons (Design Spectral island S-1, 07 Nov: ~220).
 * 230 leaves room for the note when the card opens upward from a bottom bar (11 px top padding there).
 */
const BAR_EXPANDED_BODY_H = 230;
const FLOATING_ROW_H = 38;
/**
 * A notice (notify()) shows its text under the compact row (above it at the bottom) without
 * expanding the Island: up to three lines, never wider than the expanded card (F-18).
 */
const BAR_NOTICE_H = 64;
/** The camera notch's gap in the attached Island (bar.css `--notch-gap`), in screen points at any zoom. */
const NOTCH_GAP = 193;

/** The attached Island's window, in screen points: its two wings drawn at UI_ZOOM around the notch's real gap. */
function islandMetrics(): { w: number; h: number } {
  const size: BarSize = settings().all().barSize ?? 'medium';
  // The built-in 14-inch M4 screen reports a 185-point camera housing through
  // NSScreen's auxiliary top areas. The renderer reserves 193 points for it.
  const css = size === 'small' ? { w: 402, h: 38 } : size === 'large' ? { w: 466, h: 39 } : { w: 432, h: 38 };
  return { w: shown(css.w - NOTCH_GAP) + NOTCH_GAP, h: shown(css.h) };
}

function compactBarWidth(position: BarPosition): number {
  if (attachedIsland(position)) return islandMetrics().w;
  if (position.startsWith('bottom')) return shown(BOTTOM_BAR_COMPACT_W);
  return shown(FLOATING_BAR_W);
}

/** The black cap attaches to the screen; controls start below the camera safe area. */
function islandSafeTop(position: BarPosition): number {
  if (!attachedIsland(position)) return 0;
  const display = settings().all().followActiveDisplay
    ? screen.getDisplayNearestPoint(screen.getCursorScreenPoint()) : screen.getPrimaryDisplay();
  return Math.max(process.platform === 'darwin' ? 38 : 0, display.workArea.y - display.bounds.y);
}

function compactBarHeight(position: BarPosition): number {
  return attachedIsland(position) ? Math.max(islandMetrics().h, islandSafeTop(position)) : shown(FLOATING_ROW_H);
}

function barSize(position: BarPosition, expanded: boolean): { width: number; height: number } {
  const attached = attachedIsland(position);
  if (expanded) {
    if (attached) return { width: compactBarWidth(position), height: shown(BAR_EXPANDED_BODY_H) + islandSafeTop(position) };
    return { width: shown(FLOATING_EXPANDED_W), height: shown(BAR_EXPANDED_BODY_H + FLOATING_ROW_H) };
  }
  if (barHasNotice) return { width: attached ? compactBarWidth(position) : shown(FLOATING_EXPANDED_W), height: compactBarHeight(position) + shown(BAR_NOTICE_H) };
  return { width: compactBarWidth(position), height: compactBarHeight(position) };
}

export function createBar(): BrowserWindow {
  barIsExpanded = false;
  barHasNotice = false;
  const position = settings().all().barPosition;
  const compactWidth = compactBarWidth(position);
  const compactHeight = compactBarHeight(position);
  const { x, y, opensUp } = barPlacement(position, compactWidth, compactHeight);
  islandOpensUp = opensUp;
  const win = new BrowserWindow({
    width: compactWidth,
    height: compactHeight,
    x,
    y,
    frame: false,
    transparent: true,
    resizable: false,
    movable: !attachedIsland(position),
    focusable: false,
    skipTaskbar: true,
    hasShadow: false,
    alwaysOnTop: true,
    fullscreenable: false,
    enableLargerThanScreen: true,
    roundedCorners: false,
    ...(process.platform === 'darwin' ? { type: 'panel' as const } : {}),
    show: false,
    webPreferences: secureWebPrefs(),
  });
  win.setAlwaysOnTop(true, 'screen-saver', 1);
  win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true, skipTransformProcessType: true });
  if (process.platform === 'darwin') win.setHiddenInMissionControl(true);
  win.setFullScreenable(false);
  if (process.platform === 'darwin') win.setWindowButtonVisibility(false);
  lockNavigation(win);
  endDragsOnLoss(win);
  void win.loadFile(page('bar'));
  return win;
}

/**
 * The Unvibe button (D5): never takes focus, so the editor keeps its selection and stays the app a press copies
 * from (Design NOTE §1, "non-activating"). Created hidden; main sizes and shows it inactive per look.
 */
export function createGhostWindow(): BrowserWindow {
  const win = new BrowserWindow({
    width: 32,
    height: 32,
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
  win.setAlwaysOnTop(true, 'screen-saver', 2);
  win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true, skipTransformProcessType: true });
  if (process.platform === 'darwin') {
    win.setHiddenInMissionControl(true);
    win.setWindowButtonVisibility(false);
  }
  lockNavigation(win);
  void win.loadFile(page('ghost'));
  return win;
}

/** Hover expansion is a real window resize so the transparent area never blocks other apps. */
export function resizeBar(win: BrowserWindow | null, expanded: boolean, force = false): void {
  if (!win || win.isDestroyed()) return;
  if (barIsExpanded === expanded && !force) return;
  barIsExpanded = expanded;
  applyBarSize(win, force);
}

/**
 * The Island grows to show a notice's text, and back when the notice is gone. A hidden Island only
 * records it (showBar sizes it then): resizing calls moveTop, which on macOS brings a hidden window back.
 */
export function setBarNotice(win: BrowserWindow | null, on: boolean): void {
  if (!win || win.isDestroyed() || barHasNotice === on) return;
  barHasNotice = on;
  if (!barIsExpanded && win.isVisible()) applyBarSize(win, false);
}

function applyBarSize(win: BrowserWindow, force: boolean, animate = true): void {
  // Mid-drag the pointer places the Island; the drag's end applies the size and spot.
  if (dragOrigins.has(win)) return;
  const position = settings().all().barPosition;
  const { width, height } = barSize(position, barIsExpanded);
  const { x, y, opensUp } = barPlacement(position, width, height);
  // Hover previews must never activate the app or interrupt typing in the editor.
  win.setFocusable(false);
  sendIslandDirection(win, opensUp);
  const prev = win.getBounds();
  if (force || prev.x !== x || prev.y !== y || prev.width !== width || prev.height !== height) {
    win.setBounds({ x, y, width, height }, animate);
  }
  win.moveTop();
}

/** Move the bar to a new position (called when the setting changes, and on every show). */
export function positionBar(win: BrowserWindow): void {
  // Mid-drag the pointer places the Island (a notice or the review pulse shows it); the drag's end places it.
  if (dragOrigins.has(win)) return;
  const position = settings().all().barPosition;
  const { width, height } = barSize(position, barIsExpanded);
  win.setMovable(!attachedIsland(position));
  const { x, y, opensUp } = barPlacement(position, width, height);
  sendIslandDirection(win, opensUp);
  win.setBounds({ x, y, width, height });
  if (attachedIsland(position)) win.setPosition(x, y);
}

/** Where a window was when a drag of it began; the drag moves it by the pointer's travel since then. */
const dragOrigins = new WeakMap<BrowserWindow, Spot>();
/** No pointer travels further than this in one drag; anything else is not a drag (review NIT: bound the IPC input). */
const MAX_TRAVEL_PX = 20_000;
export function startWindowDrag(win: BrowserWindow): void {
  if (win.isDestroyed()) return;
  const { x, y } = win.getBounds();
  dragOrigins.set(win, { x, y });
}
export function moveWindowDrag(win: BrowserWindow, dx: number, dy: number): void {
  const from = dragOrigins.get(win);
  if (!from || win.isDestroyed() || !Number.isFinite(dx) || !Number.isFinite(dy)) return;
  if (Math.abs(dx) > MAX_TRAVEL_PX || Math.abs(dy) > MAX_TRAVEL_PX) return;
  // Each move stays on the screens (Security S3 on #344), not only the drop: a page may never send its dragEnd.
  const { width, height } = win.getBounds();
  const to = { x: Math.round(from.x + dx), y: Math.round(from.y + dy) };
  const spot = keepOnDisplays(to, { width, height }, screen.getAllDisplays().map((d) => d.bounds));
  win.setPosition(spot.x, spot.y);
}

/**
 * A drag that ended without its drop (the window hid or lost focus, its page reloaded or crashed): forget it, so the
 * window places, fits and nudges itself again, apply a height that waited for the drop, and bring the window back
 * inside its screen. Nothing is saved: the person didn't put it there. Lead review on #344.
 */
export function abandonWindowDrag(win: BrowserWindow): void {
  if (!dragOrigins.delete(win)) return;
  const waiting = heightAfterDrag.get(win);
  heightAfterDrag.delete(win);
  if (win.isDestroyed()) return;
  if (waiting !== undefined) fitPanelHeight(win, waiting);
  const b = win.getBounds();
  const spot = clampSpot(b, b, displayOf(win).workArea);
  if (spot.x !== b.x || spot.y !== b.y) win.setPosition(spot.x, spot.y);
}

/** Wires abandonWindowDrag to every way a drag can lose its window. */
export function endDragsOnLoss(win: Pick<BrowserWindow, 'on'> & { webContents: Pick<Electron.WebContents, 'on'> }): void {
  const abandon = () => abandonWindowDrag(win as BrowserWindow);
  win.on('hide', abandon);
  win.on('blur', abandon);
  win.webContents.on('render-process-gone', abandon);
  win.webContents.on('did-start-loading', abandon);
}

/**
 * The displays changed (one was unplugged, or a resolution shrank): an open window whose centre is now on no display
 * comes back whole onto the nearest one, instead of waiting for the OS to move it. A window still on a display, or
 * mid-drag (its own moves keep it on screen), stays put. Nothing is saved. Security SHOULD after 0.1.54.
 */
export function keepWindowOnDisplays(win: BrowserWindow): void {
  if (win.isDestroyed() || dragOrigins.has(win)) return;
  const b = win.getBounds();
  const size = { width: b.width, height: b.height };
  const onScreen = keepOnDisplays(b, size, screen.getAllDisplays().map((d) => d.bounds));
  if (onScreen.x === b.x && onScreen.y === b.y) return;
  const centre = { x: onScreen.x + Math.round(b.width / 2), y: onScreen.y + Math.round(b.height / 2) };
  const spot = clampSpot(onScreen, size, screen.getDisplayNearestPoint(centre).workArea);
  win.setPosition(spot.x, spot.y);
}

/** The floating Island can be dragged; the notch Island stays on the screen edge. */
export function islandDraggable(): boolean {
  return !attachedIsland(settings().all().barPosition);
}

/**
 * A drag of the floating Island ended: its pill stays inside the work area of the display it belongs on and that spot
 * is remembered for that display. Without "Follow active display" the Island lives on the primary display, so it is
 * kept there.
 */
export function endIslandDrag(win: BrowserWindow): void {
  if (!dragOrigins.delete(win) || win.isDestroyed() || !islandDraggable()) return;
  const position = settings().all().barPosition;
  const pill = { width: compactBarWidth(position), height: compactBarHeight(position) };
  const at = pillSpotIn(win.getBounds(), pill, islandDirection());
  const centre = { x: at.x + Math.round(pill.width / 2), y: at.y + Math.round(pill.height / 2) };
  const display = settings().all().followActiveDisplay ? screen.getDisplayNearestPoint(centre) : screen.getPrimaryDisplay();
  const spot = clampSpot(snapSpot(at, pill, display.workArea), pill, display.workArea);
  settings().set({ islandSpots: withSpot(settings().all().islandSpots, display.id, spot) });
  // Straight to the kept spot: no glide after a drag (and none for people who turn motion down).
  applyBarSize(win, true, false);
}

/** Quiet aisle — only show while a review is active. */
export function showBar(win: BrowserWindow | null): void {
  if (!win || win.isDestroyed()) return;
  // macOS can lower an auxiliary window while an editor enters a full-screen
  // Space. Reassert both flags whenever the Island is shown.
  win.setAlwaysOnTop(true, 'screen-saver', 1);
  win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true, skipTransformProcessType: true });
  positionBar(win);
  if (!win.isVisible()) win.showInactive();
  win.moveTop();
}

export function hideBar(win: BrowserWindow | null): void {
  if (!win || win.isDestroyed()) return;
  win.hide();
}

/**
 * The panel inside a work area: 12 px from every edge (24 in all, Design Q3) and, when the Island sits at the
 * top, clear of it: a panel that would reach under the Island starts 8 px below it and gets shorter instead.
 * (At 1024 px wide a 440 px panel can't step aside, and QA saw its corner under the Island there.) Only a real
 * overlap counts (the Island may be on another display), and only if the room below still fits the minimum height.
 */
export function fitPanelBounds(bounds: Electron.Rectangle, workArea: Electron.Rectangle, island?: Electron.Rectangle): Electron.Rectangle {
  const width = Math.min(bounds.width, workArea.width - 24);
  let height = Math.min(bounds.height, workArea.height - 24);
  const x = Math.min(Math.max(bounds.x, workArea.x + 12), workArea.x + workArea.width - width - 12);
  let y = Math.min(Math.max(bounds.y, workArea.y + 12), workArea.y + workArea.height - height - 12);
  if (island && x < island.x + island.width && x + width > island.x && y < island.y + island.height && y + height > island.y) {
    const below = island.y + island.height + 8;
    const room = workArea.y + workArea.height - 12 - below;
    if (room >= Math.min(height, PANEL_MIN_H)) {
      y = below;
      height = Math.min(height, room);
    }
  }
  return { x, y, width, height };
}

/** Where the compact Island is when it sits in the upper half of its display (the panel steps below it); else undefined. */
function topIslandRect(): Electron.Rectangle | undefined {
  const position = settings().all().barPosition;
  const { width, height } = barSize(position, false);
  const { x, y, opensUp } = barPlacement(position, width, height);
  return opensUp ? undefined : { x, y, width, height };
}

function clampToVisibleArea(bounds: Electron.Rectangle): Electron.Rectangle {
  const displays = screen.getAllDisplays();
  const visible = displays.find(({ workArea }) =>
    bounds.x < workArea.x + workArea.width && bounds.x + bounds.width > workArea.x &&
    bounds.y < workArea.y + workArea.height && bounds.y + bounds.height > workArea.y,
  );
  return fitPanelBounds(bounds, (visible ?? screen.getPrimaryDisplay()).workArea, topIslandRect());
}

/**
 * Where the pointer was at the last ⌃U: the selection is usually near it, so the panel opens beside it, and a
 * double-click on the panel's header puts it back there.
 */
let panelAnchor: Electron.Point | null = null;

function defaultWidgetBounds(anchor: Electron.Point): Electron.Rectangle {
  const { workArea } = screen.getDisplayNearestPoint(anchor);
  const w = PANEL_W;
  const h = PANEL_MIN_H;
  return {
    width: w,
    height: h,
    x: Math.min(Math.max(anchor.x + 24, workArea.x), workArea.x + workArea.width - w - 12),
    y: Math.min(Math.max(anchor.y - 40, workArea.y), workArea.y + workArea.height - h - 12),
  };
}

/** Where the panel was last left on the display the ⌃U came from, else beside the pointer; its width is fixed. */
function resolveWidgetBounds(anchor: Electron.Point): Electron.Rectangle {
  const display = screen.getDisplayNearestPoint(anchor);
  const spot = savedSpot(settings().all().overlaySpots, display.id, { width: PANEL_W, height: PANEL_MIN_H }, display.workArea);
  return spot ? { ...spot, width: PANEL_W, height: PANEL_MIN_H } : defaultWidgetBounds(anchor);
}

/** The display a window's centre is on, which is where its spot is remembered. */
function displayOf(win: BrowserWindow): Electron.Display {
  const b = win.getBounds();
  return screen.getDisplayNearestPoint({ x: b.x + Math.round(b.width / 2), y: b.y + Math.round(b.height / 2) });
}

/** Keeps the panel inside its display's work area at this spot; returns where it ended up and on which display. */
function placePanel(win: BrowserWindow, at: Spot, snapToEdges: boolean): { displayId: number; spot: Spot } {
  const b = win.getBounds();
  const display = displayOf(win);
  const size = { width: b.width, height: b.height };
  const spot = clampSpot(snapToEdges ? snapSpot(at, size, display.workArea) : at, size, display.workArea);
  if (spot.x !== b.x || spot.y !== b.y) win.setPosition(spot.x, spot.y);
  return { displayId: display.id, spot };
}

/** Remembers the panel's spot for this display; a spot that is already the saved one doesn't touch the file. */
function savePanelSpot(displayId: number, spot: Spot): void {
  const saved = settings().all().overlaySpots?.[String(displayId)];
  if (saved?.x === spot.x && saved?.y === spot.y) return;
  settings().set({ overlaySpots: withSpot(settings().all().overlaySpots, displayId, spot) });
}

/**
 * A held arrow key repeats fast: the panel moves at once, and its spot is saved this long after the last nudge, not
 * once per key repeat (Security S1 on #344).
 */
export const NUDGE_SAVE_MS = 500;
let nudgeSave: NodeJS.Timeout | null = null;
/** A drop or a reset decides the spot now: a nudge's save still waiting must not overwrite it. */
function cancelNudgeSave(): void {
  clearTimeout(nudgeSave ?? undefined);
  nudgeSave = null;
}

/** A drag of the panel by its header ended: it lands inside the screen, near edges snap, and the spot is kept. */
export function endPanelDrag(win: BrowserWindow): void {
  if (!dragOrigins.delete(win) || win.isDestroyed()) return;
  cancelNudgeSave();
  // The answer may have grown during the drag: fit it first, so the spot saved is where the panel ends up.
  const grown = heightAfterDrag.get(win);
  heightAfterDrag.delete(win);
  if (grown !== undefined) fitPanelHeight(win, grown);
  const { x, y } = win.getBounds();
  const placed = placePanel(win, { x, y }, true);
  savePanelSpot(placed.displayId, placed.spot);
}

/** An arrow key on the focused header moves the panel by one step (16 px, Design 633); the spot is saved once it rests. */
export function nudgePanel(win: BrowserWindow, dx: number, dy: number): void {
  if (win.isDestroyed() || dragOrigins.has(win) || !Number.isFinite(dx) || !Number.isFinite(dy)) return;
  const { x, y } = win.getBounds();
  const { displayId, spot } = placePanel(win, { x: x + Math.sign(dx) * NUDGE_PX, y: y + Math.sign(dy) * NUDGE_PX }, false);
  cancelNudgeSave();
  nudgeSave = setTimeout(() => {
    nudgeSave = null;
    savePanelSpot(displayId, spot);
  }, NUDGE_SAVE_MS);
}

/** A double-click on the header: forget this display's spot and put the panel back beside the last ⌃U. */
export function resetPanelPosition(win: BrowserWindow): void {
  if (win.isDestroyed()) return;
  cancelNudgeSave();
  const display = displayOf(win);
  settings().set({ overlaySpots: withSpot(settings().all().overlaySpots, display.id, null) });
  const { height } = win.getBounds();
  win.setBounds(clampToVisibleArea({ ...defaultWidgetBounds(panelAnchor ?? screen.getCursorScreenPoint()), height }), false);
}

/**
 * The window height for content this tall, measured by the page in CSS px: drawn at UI_ZOOM, between 360 and 560 CSS
 * px (past that the answer scrolls inside).
 */
export function panelHeightFor(contentHeight: number): number {
  if (!Number.isFinite(contentHeight)) return PANEL_MIN_H;
  return Math.round(Math.min(PANEL_MAX_H, Math.max(PANEL_MIN_H, contentHeight * UI_ZOOM)));
}

/** A content height that arrived while the panel was being dragged; the drag's end applies it. */
const heightAfterDrag = new WeakMap<BrowserWindow, number>();

/** Fits the panel to its content's height, kept inside the work area and clear of a top Island. */
export function fitPanelHeight(win: BrowserWindow, contentHeight: number): void {
  if (win.isDestroyed()) return;
  // Growing while the answer streams would move the panel under the pointer (and jitter near an edge): wait.
  if (dragOrigins.has(win)) {
    heightAfterDrag.set(win, contentHeight);
    return;
  }
  const current = win.getBounds();
  const height = panelHeightFor(contentHeight);
  if (current.height === height && current.width === PANEL_W) return;
  win.setBounds(clampToVisibleArea({ ...current, width: PANEL_W, height }), false);
}

/**
 * What the panel does when it loses focus: Fade (the default) drops the pane to 22 % but keeps it clickable;
 * Hide closes the window and keeps its state for ⌃U. While the explanation limit holds the panel up, it stays.
 */
export function clickAwayOnBlur(behavior: InactiveBehavior, limitPause: boolean): InactiveBehavior | 'stay' {
  if (limitPause) return 'stay';
  return behavior === 'hide' ? 'hide' : 'fade';
}

/** Tells the panel page whether it is faded (it animates the opacity itself, so reduced motion is honoured). */
function sendAway(win: BrowserWindow, away: boolean): void {
  if (!win.isDestroyed() && !win.webContents.isDestroyed()) win.webContents.send('panel:away', away);
}

/** Whether the limit pause, a dialog or the Accessibility guide holds the panel up (it neither fades nor hides). */
function panelHeld(): boolean {
  return limitPauseActive || panelDialogs > 0 || grantFlowOpen;
}

/** The click-away rule on the panel's own blur. */
function leavePanel(win: BrowserWindow): void {
  if (win.isDestroyed()) return;
  const action = clickAwayOnBlur(settings().all().inactiveBehavior, panelHeld());
  if (action === 'hide') win.hide();
  else if (action === 'fade') sendAway(win, true);
}

/**
 * The pid in an NSWorkspace activation note, or null when it can't be read. Electron passes the NSRunningApplication
 * under NSWorkspaceApplicationKey as its description (undocumented), "<NSRunningApplication: 0x… (com.microsoft.VSCode
 * - 812) LSASN:…>"; Unvibe's own entry carries its main process id.
 */
export function activatedPid(info: Record<string, unknown>): number | null {
  const app = info.NSWorkspaceApplicationKey;
  if (typeof app !== 'string') return null;
  const match = / - (\d+)\)/.exec(app);
  return match ? Number(match[1]) : null;
}

/** What macOS told us: Unvibe resigned, some app became active (its note), or Unvibe became active again. */
export type AppSwitch = { kind: 'resigned' } | { kind: 'activated'; info: Record<string, unknown> } | { kind: 'returned' };

/**
 * The panel's answer to an app switch: leaving runs the click-away rule (fade, hide, or nothing while held) when the
 * panel shows; another app's note counts only when it is readable and not Unvibe's own (with Hide, a misread of
 * Unvibe's own activation would hide the panel the user just clicked: lead S1 on #378); coming back with the panel as
 * the key window brings it back.
 */
export function appSwitchAction(
  event: AppSwitch,
  ownPid: number,
  panel: { visible: boolean; focused: boolean },
  behavior: InactiveBehavior,
  held: boolean,
): 'fade' | 'hide' | 'back' | 'none' {
  if (!panel.visible) return 'none';
  if (event.kind === 'returned') return panel.focused ? 'back' : 'none';
  if (event.kind === 'activated') {
    const pid = activatedPid(event.info);
    if (pid === null || pid === ownPid) return 'none';
  }
  const action = clickAwayOnBlur(behavior, held);
  return action === 'stay' ? 'none' : action;
}

/**
 * macOS: ⌃U shows the panel without activating Unvibe (the editor keeps its selection), so its window can stay the
 * key window of an app that was never active, and leaving it sends no blur (QA run 44841461573, A5 and launch F).
 * Unvibe resigning, or another app coming to the front, runs the same click-away rule; Unvibe coming back with the
 * panel as its key window brings the panel back. A panel opened with ⌃U and never touched still stays when you click
 * into the editor that was in front all along: nothing reaches Unvibe then (lead's call, options 1 + 3).
 */
export function watchAppSwitches(): void {
  if (process.platform !== 'darwin') return;
  const run = (event: AppSwitch) => {
    const win = panelWin;
    if (!win || win.isDestroyed()) return;
    const action = appSwitchAction(event, process.pid, { visible: win.isVisible(), focused: win.isFocused() }, settings().all().inactiveBehavior, panelHeld());
    if (action === 'hide') win.hide();
    else if (action === 'fade') sendAway(win, true);
    else if (action === 'back') sendAway(win, false);
  };
  app.on('did-resign-active', () => run({ kind: 'resigned' }));
  systemPreferences.subscribeWorkspaceNotification('NSWorkspaceDidActivateApplicationNotification', (_event, info) => run({ kind: 'activated', info }));
  app.on('did-become-active', () => run({ kind: 'returned' }));
}

function buildWidgetWindow(bounds: Electron.Rectangle): BrowserWindow {
  const win = new BrowserWindow({
    ...clampToVisibleArea(bounds),
    minWidth: PANEL_W,
    minHeight: PANEL_MIN_H,
    maxWidth: PANEL_W,
    maxHeight: PANEL_MAX_H,
    frame: false,
    transparent: true,
    // The content decides the height (widget:fitHeight); the width is fixed.
    resizable: false,
    hasShadow: false,
    roundedCorners: false,
    skipTaskbar: true,
    alwaysOnTop: true,
    // macOS: the panel opens without focus and its header no longer is an OS drag region, so the first press must
    // reach the page or a drag (or a button) would need a click to focus first (lead review S2 on #344).
    acceptFirstMouse: true,
    show: false,
    webPreferences: secureWebPrefs(),
  });
  // Use the same level as the Island so the review remains reachable above a
  // full-screen editor, not just ordinary desktop windows.
  win.setAlwaysOnTop(true, 'screen-saver');
  win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true, skipTransformProcessType: true });
  if (process.platform === 'darwin') win.setHiddenInMissionControl(true);
  win.setFullScreenable(false);

  // Its spot is saved when a drag or an arrow key moves it (endPanelDrag, nudgePanel), per display.

  win.on('blur', () => leavePanel(win));
  win.on('focus', () => sendAway(win, false));

  lockNavigation(win);
  endDragsOnLoss(win);
  watchCommandU(win);
  win.once('ready-to-show', () => win.showInactive());
  // The theme and density ride in the URL so the panel's first paint matches Settings.
  void win.loadFile(page('widget'), { query: { theme: settings().all().theme ?? 'light', density: settings().all().density } });
  return win;
}

/** Prefer the existing review panel; create only when needed. */
export function getOrCreateWidget(): BrowserWindow {
  panelAnchor = screen.getCursorScreenPoint();
  if (panelWin && !panelWin.isDestroyed()) {
    if (panelWin.isMinimized()) panelWin.restore();
    // A faded panel comes back before it is focused: the shortcut always shows a full panel.
    sendAway(panelWin, false);
    panelWin.showInactive();
    panelWin.focus();
    return panelWin;
  }
  panelWin = buildWidgetWindow(resolveWidgetBounds(panelAnchor));
  panelWin.on('closed', () => {
    panelWin = null;
  });
  return panelWin;
}

/**
 * The panel shows without taking focus, so the editor keeps its selection. A Mac without
 * Accessibility gets the panel's paste box instead, and ⌘V must land there, not in the editor: make
 * Unvibe the active app and the panel its key window. A fresh panel shows on ready-to-show, so wait
 * for that (its own showInactive runs first).
 */
export function focusPanelForPaste(win: BrowserWindow, fresh: boolean): void {
  const take = () => {
    if (win.isDestroyed()) return;
    app.focus({ steal: true });
    win.focus();
  };
  if (fresh) win.once('ready-to-show', take);
  else take();
}

/** @deprecated use getOrCreateWidget — kept for any stray callers */
export function createWidget(): BrowserWindow {
  return getOrCreateWidget();
}

export function currentWidget(): BrowserWindow | null {
  return panelWin && !panelWin.isDestroyed() ? panelWin : null;
}

/** Keep the overlay visible over Cursor after the beta explanations are used up. */
export function raiseLimitPause(win: BrowserWindow | null): void {
  limitPauseActive = true;
  if (!win || win.isDestroyed()) return;
  win.setAlwaysOnTop(true, 'screen-saver');
  win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true, skipTransformProcessType: true });
  sendAway(win, false);
  if (win.isMinimized()) win.restore();
  win.show();
  win.moveTop();
  win.focus();
}

export function clearLimitPause(): void {
  limitPauseActive = false;
}

/** The part of a BrowserWindow the reveal uses (a fake in tests). */
export type RevealTarget = Pick<BrowserWindow, 'isDestroyed' | 'maximize' | 'show' | 'setAlwaysOnTop' | 'moveTop' | 'focus'>;

/** `reveal` shows the companion once (later calls do nothing); `revealed` says whether it has. */
export interface CompanionRevealer {
  reveal: () => void;
  revealed: () => boolean;
}

/**
 * The companion's one reveal, once its page has drawn its first real screen (companionPainted): maximized first
 * on a first run, then shown, and with `front` (a first-run launch the user started) brought above other apps.
 * Later calls do nothing, so that signal and the 5 s fallback can both call it.
 */
export function companionRevealer(win: RevealTarget, { maximize, front, platform }: { maximize: boolean; front: boolean; platform: NodeJS.Platform }): CompanionRevealer {
  let shown = false;
  const reveal = () => {
    if (shown || win.isDestroyed()) return;
    shown = true;
    if (maximize) win.maximize();
    win.show();
    if (!front) return;
    // Windows won't hand focus to a window whose process didn't get the foreground (it flashes the
    // taskbar button instead); topmost and straight back puts it above the other windows anyway.
    if (platform === 'win32') {
      win.setAlwaysOnTop(true);
      win.setAlwaysOnTop(false);
    }
    win.moveTop();
    win.focus();
  };
  return { reveal, revealed: () => shown };
}

/** Companions whose reveal hasn't run yet: their page hasn't drawn its first real screen. */
const companionReveals = new WeakMap<BrowserWindow, CompanionRevealer>();

/**
 * Whether this companion is still loading, hidden until its first real screen (companionPainted). Reopening it
 * then must not show it early (blank) or out of turn: its reveal shows it.
 */
export function companionLoading(win: BrowserWindow): boolean {
  return companionReveals.get(win)?.revealed() === false;
}

/** The window events armCompanionReveal listens to (a BrowserWindow, or a stand-in in tests). */
export interface RevealWiring { once(event: 'show' | 'closed', listener: () => void): unknown }

/**
 * The hidden companion's fallback: it shows after `fallbackMs` unless it showed or closed first. Nothing else here
 * reveals it; in particular not ready-to-show, which fires on the empty 'checking' frame (#208). The page's own
 * signal (companionPainted) is the normal reveal.
 */
export function armCompanionReveal(win: RevealWiring, reveal: () => void, fallbackMs = 5000): void {
  const fallback = setTimeout(reveal, fallbackMs);
  win.once('show', () => clearTimeout(fallback));
  win.once('closed', () => clearTimeout(fallback));
}

/**
 * The companion's page has drawn its first real screen (setup, sign-in or the app; not the empty frame it shows
 * while it reads its settings): show it now. Chromium's ready-to-show fires on that empty frame, which is the blank
 * first window QA measured on Windows (#208), so the reveal waits for the page instead.
 */
export function companionPainted(win: BrowserWindow): void {
  companionReveals.get(win)?.reveal();
}

/**
 * The companion's own chrome (Mono): the window background behind the first paint and, on Windows and Linux, the
 * min/max/close overlay take the theme's ground (#ffffff / #000000) with the text colour for the symbols. Flat
 * colours only: Electron 36 ignores the overlay colour's alpha on Linux (it painted black) and Windows is unverified.
 * The top bar's box stops short of the overlay (mono-frame.css), so the strip sits on open ground. "system" follows
 * the OS appearance.
 */
export function companionChrome(theme: ThemePreference, osDark = nativeTheme.shouldUseDarkColors, stage = false): {
  background: string;
  overlay: { color: string; symbolColor: string; height: number };
} {
  // The strip is the top bar's 40 CSS px as drawn at UI_ZOOM (658), so the buttons keep to the bar's row.
  const height = shown(40);
  // While the start stage (the sharks, dark in both themes) is up, the window-button strip and the first paint take
  // the stage's ground so a light theme never shows a white strip over the dark stage (Design S-1 whole-app MUST 14).
  // Mono's stage ground is #0f0f0f (mono.css `.sharks-intro`); the strip's symbols are Mono's dark-theme ink.
  if (stage) return { background: '#0f0f0f', overlay: { color: '#0f0f0f', symbolColor: '#f5f5f5', height } };
  const dark = theme === 'dark' || (theme === 'system' && osDark);
  return dark
    ? { background: '#000000', overlay: { color: '#000000', symbolColor: '#f5f5f5', height } }
    : { background: '#ffffff', overlay: { color: '#ffffff', symbolColor: '#111111', height } };
}

/**
 * The stage shows on a launch into the app proper with the Settings row on: not the first run, and not an open
 * that leads with the own-code step (the renderer ends the stage for both).
 */
function stageAtLaunch(): boolean {
  const all = settings().all();
  return all.onboarded && all.startAnimation && !ownCodeStepDueNow();
}

/** Re-colour an open companion after a theme change (Settings › Theme, or the OS when the theme is "system"). */
export function applyCompanionChrome(win: BrowserWindow): void {
  if (win.isDestroyed()) return;
  const chrome = companionChrome(settings().all().theme);
  win.setBackgroundColor(chrome.background);
  if (process.platform !== 'darwin') win.setTitleBarOverlay(chrome.overlay);
}

/**
 * The home window. It stays hidden until its page has drawn its first real screen (companionPainted), so nobody
 * sees a blank (on first run, maximized) window while it loads; if the page never says so, it shows anyway after
 * 5 s. `front` (a first-run launch the user started) then brings it above other apps.
 */
export function createCompanion({ front = false }: { front?: boolean } = {}): BrowserWindow {
  const stage = stageAtLaunch();
  const win = new BrowserWindow({
    width: 1180,
    height: 780,
    minWidth: 980,
    minHeight: 620,
    // 'hiddenInset' is macOS-only; elsewhere it would drop the min/max/close buttons, so draw
    // them as an overlay in the theme's ground colour (the companion reserves 150 px for it).
    ...(process.platform === 'darwin'
      ? { titleBarStyle: 'hiddenInset' as const }
      : { titleBarStyle: 'hidden' as const, titleBarOverlay: companionChrome(settings().all().theme, undefined, stage).overlay }),
    backgroundColor: companionChrome(settings().all().theme, undefined, stage).background,
    skipTaskbar: false,
    show: false,
    webPreferences: secureWebPrefs(),
  });
  lockNavigation(win);
  watchCommandU(win);
  // Setup is intentionally a full-window moment. Once it is complete, future
  // launches retain the normal companion size so the app stays out of the way.
  const revealer = companionRevealer(win, { maximize: !settings().all().onboarded, front, platform: process.platform });
  companionReveals.set(win, revealer);
  armCompanionReveal(win, revealer.reveal);
  // `window_shown` (progress.ts): the marker that a person saw the window, 3 s after it is revealed (by the page's
  // first paint or the fallback; both show the window). Every later show and restore counts too, so a window
  // minimized or hidden within those 3 s (Windows' X minimizes) is counted when the person brings it back; once
  // the marker is saved these calls do nothing. `window_revealed` marks the reveal itself, before those 3 s.
  const noteShown = () => void noteWindowShown(win);
  win.once('show', () => void noteWindowRevealed());
  win.on('show', noteShown);
  win.on('restore', noteShown);
  // The page draws its loading frame on the ground of the screen to come (the stage's, or the app's). A window
  // hidden at creation gets no frames, so that frame is the one on screen for the moment after the reveal (#208).
  void win.loadFile(page('companion'), { query: { first: stage ? 'stage' : 'app' } });
  return win;
}
