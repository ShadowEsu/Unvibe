/**
 * Unvibe desktop agent.
 * Owns: tray, floating bar, widget windows, companion window, the global shortcut, selection
 * capture, secret filtering, the local learning store, settings, account/auth, and ALL network
 * I/O. Renderers are sandboxed (CSP: no network) and talk only over the preload bridge.
 */
import {
  app,
  BrowserWindow,
  Menu,
  Notification,
  Tray,
  clipboard,
  dialog,
  globalShortcut,
  ipcMain,
  nativeImage,
  nativeTheme,
  powerMonitor,
  screen,
  shell,
  systemPreferences,
} from 'electron';
import { execFile } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { homedir, userInfo } from 'node:os';
import {
  applyCompanionChrome,
  createBar,
  companionLoading,
  companionPainted,
  createCompanion,
  currentWidget,
  endIslandDrag,
  endPanelDrag,
  fitPanelHeight,
  focusPanelForPaste,
  getOrCreateWidget,
  hideBar,
  islandDirection,
  islandDraggable,
  keepWindowOnDisplays,
  moveWindowDrag,
  nudgePanel,
  positionBar,
  raiseLimitPause,
  resetPanelPosition,
  resizeBar,
  setBarNotice,
  setGrantFlowOpen,
  showBar,
  startWindowDrag,
  watchAppSwitches,
  whilePanelDialog,
} from './windows';
import { captureConfirmReason, captureSelection, frontmostApp, nextCaptureBlock, pulseThenUsage, restoresOpenPanel, startFrontmostWatch, type CaptureBlock, type ConfirmReason } from './selection';
import { rendererSettingsPatch } from './spots';
import type { ExplanationLevel } from '../core/protocol';
import {
  cancelReview,
  initWidget,
  explanationInFlight,
  panelRequestBusy,
  runReview,
  startComprehension,
  gradeComprehension,
  markUnderstood,
  pinLesson,
  applyBuiltReview,
  type ReviewSession,
  type RequestOpts,
} from './review';
import { takeSelectionCredit, type SelectionCredit } from './selectionCredit';
import { openSavedLesson, savedLessons } from './panelSaved';
import { onLearningChanged, store, type ChatThread } from './store';
import { forgetWritten, syncLibraryFolder, type LibraryFolderResult } from './libraryFolder';
import { applyLoginItem, loginItemState, settings, type Settings } from './settings';
import { capGiftUsed, giftCodeFromInput, GIFT_LIMIT } from './gift';
import { deviceVerificationUrl } from '../core/deviceAuth';
import { createDevicePoll, OWNER_GONE_EVENTS, type DevicePollOwner } from './devicePoll';
import { isLevelAnswer, levelAfterAnswer } from '../core/levelAnswer';
import { SUPPORT_EMAIL } from '../core/support';
import { isLoginLaunch, launchBringsWindowFront, launchOpensWindow, loginItemFallback, loginPromptStep } from '../core/loginItem';
import { firstRunEvent, noteCompanionOpen, ownCodeStepNotNow, ownCodeStepShown } from './ownCodeStep';
import { grantReturnApp, heldReviewToRun, type HeldClipboardReview, type PendingGrant } from '../core/grantReturn';
import { isBillingUrl } from '../core/permissions';
import { fullProductBuildEnabled, trialBuildEnabled } from './trial';
import { answerHeardFrom, reportProgress, syncProgress } from './progress';
import { flush, onSyncStatus, retrySync, stopSync, syncStatus } from './sync';
import {
  signIn,
  signUp,
  signOut as revokeSession,
  startDeviceAuth,
  redeemDeviceAuth,
  accountInfo,
  billingOverview,
  billingStatus,
  startBillingCheckout,
  startBillingPortal,
  giftProgress,
  claimGiftCode,
  type Account as BackendAccount,
  warmBackend,
  networkFetch,
  aiAuthHeaders,
  postPmfAnswer,
} from './backend';
import { dismissPmf, PMF_SEND_FAILED, pmfCardState, savePmfDraft, sendPmfAnswer, type PmfDeps } from './pmf';
import { completedExplanations, EMPTY_PMF_DRAFT, latestIsSample } from '../core/pmf';
import { setBar, notify, pulseBar, settleBar } from './notify';
import { setShortcutRecording } from './commandUHint';
import { computeProfile, computeLearningItems, computeReviewQueue, computeToday, localDayKey } from '../core/learning';
import { sendFeedback, type FeedbackInput } from './feedback';
import { cachedAppUsage, invalidateAppUsage, refreshAppUsage, resolveAppUsage } from './usage';
import { installHardening } from './hardening';
import { aiKeyStatus, clearAiKey, writeAiKey } from './aiKey';
import {
  costOverview,
  guessProviderFromKey,
  listLocalAiProviders,
  normalizeLocalAiProvider,
  type LocalAiProviderId,
} from './localAi';
import {
  buildComparePayload,
  buildDiffPayload,
  buildSelectionPayload,
  sendNearbyFiles,
  resolveRepoRoot,
} from './contextBuilder';
import { answerQuizCard, askChat, askStudyAssistant, quizCardStatus, saveChatThread, startQuizCard, studyAskStatus } from './studyQuiz';
import { consentStatus, providerInUse } from './consent';
import { codeConsented, consentStore, sendingSwitchedOff } from './consentStore';
import { agreedItems, FIRST_RUN_SAMPLE, reviewCapture } from '../core/consent';
import { shortcutKeys } from '../core/shortcutKeys';
import { installDesktopBridge, integrationStatus } from './integrations';
import { startLiveWatch } from './liveWatch';
import { checkForUpdate, cleanupPortableUpdate, installUpdate, isNewer } from './updater';
import { knowledgeStore } from './knowledgeStore';
import { deleteAccountAndLocalData } from './accountDeletion';
import { briefRepoLabel, buildChangeBrief, type BriefScope, type ChangeBrief } from '../core/changeBrief';
import { buildOriginReport } from '../core/codeOrigin';
import { gradeTeachBack } from '../core/teachBack';
import { capHunks, collectDiffHunks, blameRange, fileHistory, gitHeadState, readRepoFile } from '../core/gitDiff';
import { productEvent } from '../core/productEvents';
import { isProPlan } from '../core/plan';
import { tableFitLine } from '../core/tableFit';
import { refreshBubble, registerBubble } from './bubble';

function osUserName(): string {
  try {
    return userInfo().username;
  } catch {
    return '';
  }
}

function firstName(): Promise<string> {
  // `id -F` (full name) only exists on macOS.
  if (process.platform !== 'darwin') {
    return Promise.resolve(osUserName() || process.env.USERNAME || process.env.USER || 'there');
  }
  return new Promise((resolve) => {
    execFile('id', ['-F'], { timeout: 1500 }, (err, stdout) => {
      const full = err ? '' : stdout.trim();
      resolve(full.split(/\s+/)[0] || process.env.USER || 'there');
    });
  });
}

function greetingName(osName: string): string {
  const saved = (settings().all().displayName ?? '').trim();
  if (saved) return saved.split(/\s+/)[0];
  return osName;
}

const todayKey = () => localDayKey(new Date());
const isMac = process.platform === 'darwin';

let tray: Tray | null = null;
let bar: BrowserWindow | null = null;
let companion: BrowserWindow | null = null;
/** Google sign-in by device code: the one code main polls for, dropped when its card or window closes or the app quits. */
const devicePoll = createDevicePoll({
  redeem: redeemDeviceAuth,
  approved: async (token, stillCurrent) => {
    let account: Awaited<ReturnType<typeof accountInfo>>;
    try {
      account = await accountInfo(token);
    } catch (err) {
      // Lead N3 on #354: the code is spent, so nobody will ever hold this token; end its session before giving up.
      endUnheldSession(token, 'its account could not be read');
      throw err;
    }
    // The card closed while the account was read: nobody is signed in.
    if (!stillCurrent()) return false;
    await persistAccount({ userId: account.userId, email: account.email ?? 'Signed-in user', token });
    void flush();
    companion?.webContents.send('account:device', { ok: true, email: account.email ?? 'Signed-in user', name: account.name });
    return true;
  },
  // Security NIT-3 on #354: no orphaned session for a token nobody holds.
  abandoned: (token) => endUnheldSession(token, 'it was approved after its card closed'),
  ended: (error) => companion?.webContents.send('account:device', { ok: false, error }),
});
/** End the server session of a device-code token nobody holds, so none is left orphaned. */
function endUnheldSession(token: string, why: string): void {
  void revokeSession(token).then(
    () => console.info(`[auth] ended the session of a sign-in: ${why}`),
    () => console.warn(`[auth] could not end the session of a sign-in: ${why}`),
  );
}
/** Device-code starts still waiting on the server, by the page that asked; a card that closes meanwhile drops its start. */
const deviceStarts = new Map<Electron.WebContents, () => void>();
/** The one review session inside the single shared panel (overlay B has no review tabs). */
let panelSession: ReviewSession | undefined;
let panelReady = false;
let pendingExternalReview: { preferClipboard: boolean } | null = null;
/** The working-tree brief the user last built (Briefs), which Home and Chat show without running git. */
let lastWorkingBrief: { ok: true; brief: ChangeBrief; repoLabel: string; branch: string; detached: boolean } | null = null;

/**
 * The IDE bridge deliberately carries no code. The desktop app captures the current selection
 * locally through a trusted, on-device clipboard handoff, so a selection never appears in a
 * URL, log, extension setting, or third-party process.
 */
function parseExternalReviewUrl(rawUrl: string): { preferClipboard: boolean } | null {
  try {
    const url = new URL(rawUrl);
    const isReview = url.protocol === 'unvibe:' && url.hostname === 'review' &&
      (url.pathname === '' || url.pathname === '/') && url.hash === '';
    if (!isReview) return null;
    // This is an intent flag only — a URL must never contain selected source text.
    if (url.search === '') return { preferClipboard: false };
    if (url.searchParams.size === 1 && url.searchParams.get('source') === 'ide') {
      return { preferClipboard: true };
    }
    return null;
  } catch {
    return null;
  }
}

function handleExternalReviewUrl(rawUrl: string): void {
  const request = parseExternalReviewUrl(rawUrl);
  if (!request) return;
  if (app.isReady()) void startReview({ ...request, confirm: true });
  else pendingExternalReview = request;
}

function makeSession(
  code: string | null,
  sourceApp: string | null,
  level: ExplanationLevel = settings().all().defaultExplanationLevel,
): ReviewSession {
  const session: ReviewSession = {
    reviewId: randomUUID(),
    code,
    sourceApp,
    abort: null,
    recorded: false,
    level,
    isSample: () => session.code === FIRST_RUN_SAMPLE,
    // No Island notice for success: the Island's own pulse already says Ready, then Understood.
    onRecorded: () => {
      // First run: step 2 asks its one level question once the sample answer has finished, and
      // the Mac setup offers the shortcut once the user's own code has been explained.
      const event = firstRunEvent(session.isSample?.() === true);
      if (event && companion && !companion.isDestroyed()) companion.webContents.send(event);
      void askLaunchAtLogin(!session.isSample?.());
    },
  };
  return session;
}

/** Launch at login, asked once after the user's first explanation of their own code (first-run spec). */
async function askLaunchAtLogin(ownCode: boolean): Promise<void> {
  const step = loginPromptStep({
    ownCode,
    asked: store().loginPromptAsked(),
    launchAtLogin: () => settings().all().launchAtLogin || loginItemState().openAtLogin,
  });
  if (step === 'none') return;
  store().markLoginPromptAsked();
  if (step === 'settle') return;
  reportProgress('login_prompt_shown');
  const question: Electron.MessageBoxOptions = {
    type: 'question',
    buttons: ['Yes', 'No'],
    defaultId: 0,
    cancelId: 1,
    message: 'Open Unvibe when you log in, so the shortcut is ready?',
    detail: 'You can turn this off in Settings.',
  };
  const panel = currentWidget();
  // Like the file dialogs: the panel neither fades nor hides behind its own question (review SHOULD).
  const { response } = await whilePanelDialog(() => (panel && !panel.isDestroyed()
    ? dialog.showMessageBox(panel, question)
    : dialog.showMessageBox(question)));
  if (response !== 0) return;
  settings().set({ launchAtLogin: true });
  reportProgress('login_prompt_accepted');
  const fallback = loginItemFallback(process.platform, loginItemState());
  if (fallback) await dialog.showMessageBox({ type: 'info', buttons: ['OK'], message: fallback });
}

function clearPanelSessions(): void {
  panelSession?.abort?.abort();
  panelSession = undefined;
  panelReady = false;
}

/**
 * The review panel, opened if needed. A fresh panel starts with no session, and the session the
 * caller then puts on it is started once by the renderer's widget:ready, never twice.
 */
function openPanel(): { win: BrowserWindow; fresh: boolean } {
  if (currentWidget()) return { win: getOrCreateWidget(), fresh: false };
  const win = getOrCreateWidget();
  clearPanelSessions();
  win.on('closed', () => {
    clearPanelSessions();
    // Before any hide: a pulse shows the Island, and the hide below must win.
    settleBar();
    if (settings().all().barVisibility === 'during-review') hideBar(bar);
    // The companion's paste step stops saying the explanation is opening if none came.
    if (companion && !companion.isDestroyed()) companion.webContents.send('panel:closed');
  });
  return { win, fresh: true };
}

/** A picked file's name, project and path on the session, as the panel's own file picker records them. */
interface FileMeta { file?: string; project?: string; sourceFilePath?: string }

function applyFileMeta(session: ReviewSession, meta: FileMeta | undefined): void {
  if (!meta) return;
  session.file = meta.file;
  session.project = meta.project;
  session.sourceFilePath = meta.sourceFilePath;
  session.snapshotText = meta.sourceFilePath && session.code ? session.code.slice(0, 12_000) : undefined;
}

/**
 * A new capture replaces the panel's session: its follow-ups, depth and Test me belong to the selection they were
 * about, so the new one starts at the Settings depth (Design ruling b).
 */
function beginCapture(
  win: BrowserWindow,
  code: string | null,
  sourceApp: string | null,
  confirmFrom: ConfirmReason | null = null,
  meta?: FileMeta,
  credit: SelectionCredit = 'free',
  suggestFixes = false,
): void {
  panelSession?.abort?.abort();
  const session = makeSession(code, sourceApp);
  applyFileMeta(session, meta);
  if (credit === 'held') session.selectionCredit = 'held';
  if (suggestFixes) session.suggestFixes = true;
  if (confirmFrom && code) {
    session.awaitingConfirm = true;
    session.confirmFrom = confirmFrom;
  }
  panelSession = session;
  if (!panelReady) return;
  // No selection → calm picker UI (never auto-error / auto-run). A link or Linux-highlight capture waits for Explain.
  const start = Boolean(code) && !session.awaitingConfirm;
  initWidget(win, session, { autoStart: start });
  if (start) void runReview(win, session, { level: session.level });
}

const MAX_PICK_BYTES = 200_000;

function loadCodeIntoSession(
  win: BrowserWindow,
  session: ReviewSession,
  code: string,
  sourceLabel: string | null,
  level?: ExplanationLevel,
  meta?: { file?: string; project?: string; sourceFilePath?: string },
): void {
  session.abort?.abort();
  session.code = code;
  session.sourceApp = sourceLabel;
  session.recorded = false;
  session.reviewId = randomUUID();
  session.awaitingConfirm = false;
  // Clipboard, paste and file explains never use a selected-code credit. One still held by a capture whose
  // explanation this replaces goes back first (that answer never came), then none carries over.
  if (session.selectionCredit === 'held') store().refundBetaSelectedCodePrompt();
  session.selectionCredit = undefined;
  session.suggestFixes = undefined;
  session.payload = undefined;
  session.mode = 'selection';
  session.file = meta?.file;
  session.project = meta?.project;
  session.sourceFilePath = meta?.sourceFilePath;
  session.snapshotText = meta?.sourceFilePath ? code.slice(0, 12_000) : undefined;
  if (level) session.level = level;
  initWidget(win, session, { autoStart: true });
  void runReview(win, session, { level: session.level });
}

/** True on Pro. Otherwise the panel, when given, shows the upgrade prompt; callers return 'Pro required'. */
async function requireProOrError(win: BrowserWindow | null, feature: string): Promise<boolean> {
  const usage = await resolveAppUsage();
  if (isProPlan(usage.plan)) return true;
  win?.webContents.send('review:event', {
    type: 'error',
    code: 'pro_required',
    upgradePath: '/plan',
    message: `${feature} is included with Unvibe Pro. Pro connects explanations across diffs, nearby files, and what you already understood.`,
  });
  return false;
}

async function startBuiltReview(
  win: BrowserWindow,
  session: ReviewSession,
  builder: () => Promise<Parameters<typeof applyBuiltReview>[1]>,
  sourceLabel: string,
): Promise<{ ok: boolean; error?: string }> {
  try {
    pulseBar({ phase: 'contextualizing', label: 'Contextualizing' });
    const built = await builder();
    session.abort?.abort();
    session.sourceApp = sourceLabel;
    session.reviewId = randomUUID();
    applyBuiltReview(session, built);
    // A panel that is still loading starts this session itself on widget:ready.
    if (!panelReady) return { ok: true };
    initWidget(win, session, { autoStart: true });
    void runReview(win, session, { level: session.level });
    return { ok: true };
  } catch (err) {
    pulseBar({ phase: 'error', label: 'Issue' });
    return { ok: false, error: err instanceof Error ? err.message : 'Could not start that review.' };
  }
}

onSyncStatus((status) => {
  if (companion && !companion.isDestroyed()) companion.webContents.send('sync:status', status);
});

// Lessons saved from the panel, sync or the Library show in a companion that stays open but unfocused.
onLearningChanged(() => {
  if (companion && !companion.isDestroyed()) companion.webContents.send('learning:changed');
  scheduleLibrarySync();
});

// The Library as Markdown files (Settings › Learning): changes are batched for a second, then only
// changed lessons are written, off the main thread's way. Nothing is sent; a missing folder is skipped
// (libraryFolder.ts).
let librarySyncTimer: NodeJS.Timeout | undefined;
function syncLibraryNow(): Promise<LibraryFolderResult> {
  return syncLibraryFolder(() => {
    const folder = settings().all().libraryFolder ?? '';
    return { folder, events: store().events(), forgottenIds: store().forgottenIds(), stillChosen: () => settings().all().libraryFolder === folder };
  });
}
function scheduleLibrarySync(): void {
  if (!settings().all().libraryFolder) return;
  clearTimeout(librarySyncTimer);
  librarySyncTimer = setTimeout(() => void syncLibraryNow(), 1000);
}

async function persistAccount(account: BackendAccount): Promise<void> {
  invalidateAppUsage();
  try {
    store().setAccount(account.userId, account.email, account.token);
    reportProgress('signed_in');
  } catch (error) {
    try {
      await revokeSession(account.token);
    } catch {
      // The original secure-storage error is more actionable; the server will still expire
      // an unreachable orphan session according to its session policy.
    }
    throw error;
  }
}

/** True when macOS lets Unvibe read selections. The first true is reported as setup progress. */
function accessibilityGranted(prompt = false): boolean {
  if (!isMac) return true;
  const granted = systemPreferences.isTrustedAccessibilityClient(prompt);
  if (granted) reportProgress('accessibility');
  return granted;
}

/**
 * Release builds are signed with the same certificate every time, so the designated requirement
 * stays the same across updates (identical in v0.1.42 and v0.1.43, unsigned-install research
 * 2026-10-22) and macOS should keep the Accessibility grant. Local ad-hoc builds still change
 * identity, and macOS can then keep an entry that looks on but no longer applies. So, as a
 * fallback: after an update, if access was lost, clear the stale entry and say how to turn it on
 * again. It never raises the macOS prompt by itself: Settings explains first what the shortcut
 * does with a selection, and its button asks (Security U3, CC-4).
 */
function repairAccessibilityAfterUpdate(): void {
  if (!isMac) return;
  const file = path.join(app.getPath('userData'), 'last-run-version.txt');
  let last = '';
  try { last = readFileSync(file, 'utf8').trim(); } catch { /* first run */ }
  const current = app.getVersion();
  try { writeFileSync(file, current); } catch { /* still repair this launch */ }
  if (!last || last === current || accessibilityGranted(false)) return;
  execFile('tccutil', ['reset', 'Accessibility', 'com.unvibe.app'], () => {
    notify('Unvibe updated. To use the shortcut again, open Settings, General, and press Allow Accessibility.', { problem: true });
  });
}

let quitting = false;
app.on('before-quit', () => {
  quitting = true;
  devicePoll.cancel();
});

/** Menu items call this as `click`, so it takes no arguments (Electron passes the menu item first). */
function openCompanion(): void {
  openCompanionWindow(false);
}

/** `front`: a new companion window is brought in front of other apps once its first real screen is drawn (first-run launch only). */
function openCompanionWindow(front: boolean): void {
  // Always keep a Dock icon on macOS so Unvibe can be clicked like any other app.
  if (isMac) void app.dock?.show();
  if (companion && !companion.isDestroyed()) {
    // Still loading (hidden until its first real screen): its own reveal shows it, so don't show a blank window now.
    if (companionLoading(companion)) return;
    if (companion.isMinimized()) companion.restore();
    companion.show();
    companion.focus();
    return;
  }
  companion = createCompanion({ front });
  noteCompanionOpen();
  const win = companion;
  // Brought back from minimized (the Windows close button minimizes) is an open the user started too.
  win.on('restore', () => {
    noteCompanionOpen();
    win.webContents.send('ownCode:changed');
  });
  // On Windows and Linux the taskbar button belongs to the window, so closing it would make
  // Unvibe vanish into the tray. Minimize instead so it always stays clickable in the taskbar.
  if (!isMac) {
    win.on('close', (event) => {
      if (quitting) return;
      event.preventDefault();
      win.minimize();
    });
  }
  win.on('closed', () => {
    if (companion === win) companion = null;
  });
}

function openCompanionPage(page: string): void {
  openCompanion();
  const send = () => {
    if (companion && !companion.isDestroyed()) companion.webContents.send('companion:showPage', page);
  };
  if (companion && companion.webContents.isLoading()) companion.webContents.once('did-finish-load', send);
  else send();
}

/** The open dialog for one source file, read and checked; shared by the panel and the companion. */
async function chooseCodeFile(parent: BrowserWindow): Promise<{ ok: true; filePath: string; text: string } | { ok: false; cancelled?: true; error?: string }> {
  const picked = await dialog.showOpenDialog(parent, {
    title: 'Choose a file to explain',
    message: 'Pick a source file from your project',
    properties: ['openFile'],
    filters: [
      {
        name: 'Code',
        extensions: [
          'ts', 'tsx', 'js', 'jsx', 'mjs', 'cjs', 'py', 'go', 'rs', 'java', 'kt', 'swift',
          'c', 'cc', 'cpp', 'h', 'hpp', 'cs', 'rb', 'php', 'md', 'json', 'css', 'scss',
          'html', 'sql', 'sh', 'zsh', 'yml', 'yaml', 'toml',
        ],
      },
      { name: 'All files', extensions: ['*'] },
    ],
  });
  if (picked.canceled || !picked.filePaths[0]) return { ok: false, cancelled: true };
  const filePath = picked.filePaths[0];
  let text: string;
  try {
    const buf = await readFile(filePath);
    if (buf.byteLength > MAX_PICK_BYTES) {
      return { ok: false, error: 'That file is a bit large — pick a smaller source file (under ~200KB).' };
    }
    text = buf.toString('utf8').trim();
  } catch {
    return { ok: false, error: 'Could not read that file.' };
  }
  if (!text) return { ok: false, error: 'That file looks empty.' };
  return { ok: true, filePath, text };
}

function allowedExternalUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'https:') return false;
    return parsed.hostname === 'unvibe.site'
      || parsed.hostname === 'unvibe.live'
      || parsed.hostname === '5fmnqm5vw5o.typeform.com';
  } catch {
    return false;
  }
}

function broadcastShortcut(): void {
  if (companion && !companion.isDestroyed()) companion.webContents.send('shortcut:fired');
}

function asset(...parts: string[]): string {
  return path.join(__dirname, '..', 'assets', ...parts);
}

/**
 * The app a shortcut press came from while macOS had not allowed Accessibility yet, and when. Once
 * the grant shows up, the panel asks main to go back there and explain the selection already made;
 * `grantReturnApp` drops presses older than five minutes (Security L2).
 */
let pendingGrant: PendingGrant | null = null;
/**
 * Why the last shortcut capture got nothing on macOS, when System Events was the cause: refused
 * (Automation switched off after Don't Allow; macOS never asks again) or timed out while macOS was
 * still asking. The panel's empty state reads it and says which switch to turn on.
 */
let captureBlock: CaptureBlock = null;
/**
 * A clipboard explain asked for before the person agreed to sending code (QA F1): nothing was read
 * then. After Agree, the panel asks main to read it and show the confirm sheet; `heldReviewToRun`
 * drops requests older than five minutes. Any other review started meanwhile replaces or clears it.
 */
let heldClipboardReview: HeldClipboardReview | null = null;

/**
 * `confirm`: an `unvibe://review` link asked for this; capture it, but send nothing until Explain is pressed.
 * A Linux shortcut capture waits for Explain too: PRIMARY may still hold an old highlight from any app.
 * Before the person agrees to sending code, nothing is captured at all (Windows' synthetic copy would
 * overwrite the clipboard): the panel opens on the agreement instead (Security CC-4, CC-5).
 */
async function startReview(options: { preferClipboard?: boolean; sample?: boolean; confirm?: boolean; captured?: { code: string; sourceApp: string; meta?: FileMeta }; suggestFixes?: boolean } = {}): Promise<void> {
  broadcastShortcut();
  // The Island at once, before the usage round trip, but only when something will be read. Past the limit check below
  // `remaining` is above 0, where the provider doesn't depend on it, so this is the same answer as `agreed` there.
  // A recent usage snapshot keeps ⌘U instant; the server still enforces the real limit.
  const usage = await pulseThenUsage(
    { agreed: codeConsented(providerInUse()), sample: options.sample },
    () => pulseBar({ phase: 'loading', label: 'Loading' }),
    cachedAppUsage,
  );
  if (usage.remaining <= 0) {
    pulseBar({ phase: 'error', label: 'Limit' });
    showBar(bar);
    const win = getOrCreateWidget();
    raiseLimitPause(win);
    win.webContents.send('review:event', {
      type: 'usage',
      used: usage.used,
      limit: usage.limit,
      remaining: usage.remaining,
      resetsAt: usage.resetsAt,
      plan: usage.plan,
    });
    win.webContents.send('review:event', {
      type: 'error',
      code: 'plan_limit_reached',
      upgradePath: '/plan',
      message: 'You have reached your monthly explanation limit.',
    });
    return;
  }
  // The macOS TCC preflight can report a false negative for a freshly rebuilt,
  // locally installed app even after its Accessibility switch is enabled. Try
  // the on-device capture first; System Events is the real permission boundary.
  // This prevents ⌘U from trapping someone in System Settings when capture is
  // already allowed.
  // Capture before showing any Unvibe surface. This preserves the active editor selection
  // for the global shortcut, while the IDE bridge uses its just-written local clipboard text.
  const agreed = codeConsented(providerInUse(usage.remaining));
  if (!options.sample && !options.captured) {
    heldClipboardReview = !agreed && options.preferClipboard ? { at: Date.now() } : null;
  }
  const capture = await reviewCapture(options, agreed, () => captureSelection(options));
  const code = capture.code;
  const confirmFrom = captureConfirmReason(options);
  // Windows capture already looked up the foreground app in the same PowerShell call. A clipboard
  // explain during setup (step 3's paste) names no app: asking System Events for it would put
  // macOS's Automation question in the middle of setup, for a paste that needs no permission.
  const sourceApp = capture.sourceApp !== undefined
    ? capture.sourceApp
    : options.preferClipboard && !settings().all().onboarded ? null : await frontmostApp();
  const captureFailed = !code && agreed;
  const needsGrant = captureFailed && isMac && !options.preferClipboard && !accessibilityGranted(false);
  // ⌃U with nothing newly selected brings a faded or hidden panel back as it was (Design ruling e), but only after a
  // real read: before the agreement the panel opens on it instead (restoresOpenPanel). Decided before the failure
  // signals, so restoring doesn't flash "Select code" or the Windows copy notice (review SHOULD).
  const restoring = restoresOpenPanel({ code, agreed, needsGrant, panelOpen: Boolean(currentWidget()), panelHasCode: Boolean(panelSession?.code) });
  // A Mac without the Accessibility grant may well have code selected; the read failed, so "Select code" would loop
  // (Security SHOULD-381a): the Island says Issue and the panel leads with the paste box and "Turn on the shortcut".
  if (captureFailed && !restoring) pulseBar({ phase: 'error', label: needsGrant ? 'Issue' : 'Select code' });
  captureBlock = nextCaptureBlock(captureBlock, options, capture);
  // A clipboard explain (onboarding's button or the IDE link) with nothing copied: say so,
  // instead of leaving the panel to guess why.
  if (captureFailed && options.preferClipboard) notify('Your clipboard is empty. Copy some code first, then try again.', { problem: true });
  if (captureFailed && !restoring && process.platform === 'win32' && !options.preferClipboard) {
    // macOS explains a missing Accessibility grant in the panel; on Windows say what happened.
    const from = sourceApp && !/unvibe|^electron$/i.test(sourceApp) ? sourceApp : 'that app';
    notify(`Couldn't copy from ${from}. Select the code and press the shortcut again, or use Explain my clipboard.`, { problem: true });
  }
  if (needsGrant) {
    // The panel leads with its paste box; Turn on the shortcut asks for the grant.
    reportProgress('accessibility_asked');
    pendingGrant = sourceApp && !/unvibe|^electron$/i.test(sourceApp) ? { app: sourceApp, at: Date.now() } : null;
  }
  // Aisle + review panel only appear when you invoke a review (⌘U / start).
  showBar(bar);
  // A link-started (or Linux PRIMARY) capture is counted when Explain is pressed (widget:request), not when it arrives.
  const credit = code && !confirmFrom ? takeSelectionCredit() : 'free';
  if (credit === null) return;
  if (code && confirmFrom) pulseBar({ phase: 'idle', label: 'Ready' });
  const { win, fresh } = openPanel();
  // An open panel keeps its empty state mounted, so tell it the new answer (a fresh one asks on mount).
  if (!fresh) win.webContents.send('perms:captureBlock', captureBlock);
  // Only this empty state takes focus, so ⌘V lands in the paste box instead of the editor.
  if (needsGrant) focusPanelForPaste(win, fresh);
  // A fresh panel's session is started by widget:ready. A restore ends the "Loading" pulse sent above, as the failure
  // pulse used to (review MUST).
  if (restoring) {
    pulseBar({ phase: 'idle', label: 'Ready' });
    return;
  }
  beginCapture(win, code, sourceApp, confirmFrom, options.captured?.meta, credit, options.suggestFixes === true);
}

function registerShortcut(accel: string): boolean {
  globalShortcut.unregisterAll();
  // The Unvibe button follows the same off switch as the shortcut (sending switched off: neither runs).
  refreshBubble();
  const keys = shortcutKeys(accel, isMac, sendingSwitchedOff());
  // None while sending is switched off in Settings, Privacy & Data; that isn't a "shortcut taken" failure.
  if (keys.length === 0) return true;
  let any = false;
  for (const key of keys) {
    try {
      if (globalShortcut.register(key, () => void startReview())) any = true;
    } catch {
      /* shortcut taken by another app */
    }
  }
  return any;
}

function widgetOf(e: Electron.IpcMainEvent | Electron.IpcMainInvokeEvent): BrowserWindow | null {
  return BrowserWindow.fromWebContents(e.sender);
}

app.setName('Unvibe');
// Development and QA only: run against a throwaway profile instead of the real learning data.
if (process.env.UNVIBE_USER_DATA) app.setPath('userData', process.env.UNVIBE_USER_DATA);
installHardening();
// Windows only shows toasts for apps with an explicit AppUserModelID matching the installer.
if (process.platform === 'win32') app.setAppUserModelId('com.unvibe.app');

// One process owns the global fallback shortcut and the `unvibe://` protocol. Without this,
// two copies (for example, one in Applications and one opened from a mounted DMG) can race for
// ⌘U and leave a review panel open with no captured selection.
// The lock carries this copy's version and path so an older running copy can hand over to it.
const hasSingleInstanceLock = app.requestSingleInstanceLock({ version: app.getVersion(), execPath: process.execPath });
// The copy that lost the lock has already handed its link to the running one (second-instance). It quits, but Electron
// still goes ready first, so nothing below may start for it: it used to open its own Island, companion and panel, try
// for the shortcut and write the shared store for about a second, on every unvibe:// link (Run A 44835707720).
if (!hasSingleInstanceLock) app.quit();
/** Windows and Linux deliver `unvibe://` links as command-line arguments, not via open-url. */
function protocolUrlFrom(argv: readonly string[]): string | null {
  return argv.find((arg) => arg.toLowerCase().startsWith('unvibe://')) ?? null;
}

app.on('second-instance', (_event, argv, _cwd, additionalData) => {
  // A newer Unvibe was just opened while this older one runs: step aside and start the new one.
  const incoming = additionalData as { version?: unknown; execPath?: unknown } | undefined;
  if (typeof incoming?.version === 'string' && typeof incoming.execPath === 'string' && isNewer(incoming.version, app.getVersion())) {
    app.relaunch({ execPath: incoming.execPath, args: [] });
    quitting = true;
    app.exit(0);
    return;
  }
  const url = protocolUrlFrom(argv);
  if (url) handleExternalReviewUrl(url);
  else openCompanion();
});

// A protocol link can also cold-start the app on Windows; macOS uses open-url for this.
if (!isMac && hasSingleInstanceLock) {
  const launchUrl = protocolUrlFrom(process.argv);
  if (launchUrl) handleExternalReviewUrl(launchUrl);
}

// Register before Electron becomes ready: macOS can deliver an open-url event during launch. The copy that lost the
// lock drops it: a link that cold-starts a second Mac bundle reaches that copy's open-url, not the running app's
// second-instance argv, so it isn't forwarded (it never was; Launch Services normally hands links to the running copy).
app.on('open-url', (event, url) => {
  event.preventDefault();
  if (hasSingleInstanceLock) handleExternalReviewUrl(url);
});

// CFBundleURLTypes below registers packaged builds. A dev launch (npm start, electron .) would
// otherwise re-point every unvibe:// link on the machine at the bare Electron binary, so local
// development registers only when asked: UNVIBE_DEV_PROTOCOL=1. Only the running copy registers: on Windows a copy
// that lost the lock from another path (an old install, the portable exe, a dev build) re-pointed unvibe:// at itself.
if (hasSingleInstanceLock) {
  if (process.defaultApp) {
    const entry = process.argv[1];
    if (entry && process.env.UNVIBE_DEV_PROTOCOL === '1') app.setAsDefaultProtocolClient('unvibe', process.execPath, [path.resolve(entry)]);
  } else {
    app.setAsDefaultProtocolClient('unvibe');
  }
}

app.whenReady().then(() => {
  if (!hasSingleInstanceLock) return;
  cleanupPortableUpdate();
  // Theme "system": the companion's window chrome follows the OS appearance as it changes.
  nativeTheme.on('updated', () => {
    if (companion && settings().all().theme === 'system') applyCompanionChrome(companion);
  });
  // Open the backend connection and fetch usage early so the first explanation starts faster.
  setTimeout(() => {
    warmBackend();
    // The usage check creates the server's install row, so setup progress goes after it.
    void refreshAppUsage().catch(() => undefined).finally(() => void syncProgress({
      onboarded: settings().all().onboarded,
      accessibilityGranted: isMac && accessibilityGranted(false),
      signedIn: Boolean(store().token()),
    }));
  }, 1200);
  powerMonitor.on('resume', warmBackend);
  powerMonitor.on('unlock-screen', warmBackend);
  // macOS: the panel also fades (or hides) when another app comes to the front, not only on its own blur.
  watchAppSwitches();
  // A UI/settings migration may re-show setup, but an app update must never erase learning.
  settings().takeFreshStart();
  store();
  const s = settings().all();
  applyLoginItem(s.launchAtLogin);
  void flush();
  // Lessons saved while the Library folder was unplugged or the app was older reach it now.
  scheduleLibrarySync();
  // The watch asks macOS for System Events, so a fresh install gets that question once setup is done
  // (onboarding:complete), or at its first shortcut press if that comes sooner.
  if (s.onboarded) startFrontmostWatch();
  startLiveWatch();

  const dockIcon = nativeImage.createFromPath(asset('icon.png'));
  if (isMac) {
    // Keep Unvibe in the Dock / Cmd-Tab list (not a menu-bar-only accessory).
    app.dock?.show();
    if (!dockIcon.isEmpty()) app.dock?.setIcon(dockIcon);
  }

  // Design's tray art (build.mjs copies it to assets/): the black template for the macOS menu bar, the colour 16 px
  // icon for the Windows tray. Electron picks the @2x file beside each on a 2x display.
  let trayImage = nativeImage.createFromPath(asset(process.platform === 'win32' ? 'tray.png' : 'trayTemplate.png'));
  if (trayImage.isEmpty()) trayImage = dockIcon.resize({ width: 16, height: 16 });
  else if (isMac) trayImage.setTemplateImage(true);
  tray = new Tray(trayImage);
  tray.setIgnoreDoubleClickEvents(true);
  tray.setToolTip('Unvibe');
  tray.setContextMenu(
    Menu.buildFromTemplate([
      { label: 'Explain selected code', click: () => void startReview() },
      { label: 'Open Unvibe', click: openCompanion },
      { type: 'separator' },
      { label: 'Show learning island', click: () => showBar(bar) },
      { label: 'Hide learning island', click: () => hideBar(bar) },
      { type: 'separator' },
      { label: 'Quit Unvibe', role: 'quit' },
    ]),
  );
  tray.on('click', () => openCompanion());

  bar = createBar();
  setBar(bar);
  positionBar(bar);
  if (s.onboarded && s.barVisibility === 'always') showBar(bar);
  else hideBar(bar);

  // Keep the learning strip correctly placed and above full-screen Spaces after display changes, and bring an open
  // overlay back from a display that went away (the Island is placed again by showBar).
  const restoreFloatingWindows = () => {
    if (bar && !bar.isDestroyed() && bar.isVisible()) showBar(bar);
    const panel = currentWidget();
    if (!panel || panel.isDestroyed()) return;
    keepWindowOnDisplays(panel);
    panel.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true, skipTransformProcessType: true });
    panel.moveTop();
  };
  screen.on('display-added', restoreFloatingWindows);
  screen.on('display-removed', restoreFloatingWindows);
  screen.on('display-metrics-changed', restoreFloatingWindows);
  if (!registerShortcut(s.shortcut)) {
    notify('That shortcut is in use by another app. Pick a different one in Settings.', { problem: true });
  }
  // Companion home keeps the app visible in Dock / Cmd-Tab on launch. A login launch after setup
  // starts quietly in the tray instead, so the shortcut is ready with no window.
  const loginLaunch = isLoginLaunch(process.platform, process.argv, isMac && loginItemState().wasOpenedAtLogin);
  if (launchOpensWindow(loginLaunch, s.onboarded)) openCompanionWindow(launchBringsWindowFront(loginLaunch, s.onboarded));
  repairAccessibilityAfterUpdate();
  if (pendingExternalReview) {
    const request = pendingExternalReview;
    pendingExternalReview = null;
    void startReview({ ...request, confirm: true });
  }

  // --- bar / companion ---
  ipcMain.on('bar:review', () => void startReview());
  ipcMain.on('bar:openCompanion', () => openCompanion());
  ipcMain.on('bar:openSettings', () => openCompanionPage('Settings'));
  ipcMain.on('bar:setExpanded', (_e, expanded: boolean) => {
    // Click and keyboard expansion remain available when hover expansion is off.
    // The renderer decides whether a pointer entering the Island requests this.
    resizeBar(bar, Boolean(expanded));
  });
  ipcMain.on('bar:setNotice', (_e, on: unknown) => setBarNotice(bar, on === true));
  // Dragging the floating Island (Vitalii via BOSS 636): its page reports the pointer's travel; the notch Island stays.
  ipcMain.handle('bar:opensUp', (e) => (bar && BrowserWindow.fromWebContents(e.sender) === bar ? islandDirection() : false));
  ipcMain.on('bar:dragStart', (e) => { if (bar && BrowserWindow.fromWebContents(e.sender) === bar && islandDraggable()) startWindowDrag(bar); });
  ipcMain.on('bar:dragMove', (e, dx: unknown, dy: unknown) => {
    if (bar && BrowserWindow.fromWebContents(e.sender) === bar && typeof dx === 'number' && typeof dy === 'number') moveWindowDrag(bar, dx, dy);
  });
  ipcMain.on('bar:dragEnd', (e) => { if (bar && BrowserWindow.fromWebContents(e.sender) === bar) endIslandDrag(bar); });
  ipcMain.on('bar:contextMenu', (_e, state: { hasRecent?: boolean }) => {
    if (!bar || bar.isDestroyed()) return;
    Menu.buildFromTemplate([
      { label: 'Explain selected code', click: () => void startReview() },
      ...(state.hasRecent ? [{ label: 'Open last explanation', click: openCompanion }] : []),
      { type: 'separator' },
      { label: 'Open Unvibe', click: openCompanion },
      { label: 'Settings', click: () => openCompanionPage('Settings') },
      { label: 'Hide Island', click: () => hideBar(bar) },
      { type: 'separator' },
      { label: 'Quit Unvibe', role: 'quit' },
    ]).popup({ window: bar });
  });
  ipcMain.handle('bar:snapshot', async () => {
    const recent = computeLearningItems(store().events(), 1)[0];
    const profile = computeProfile(store().events(), todayKey());
    let quota = { used: 0, limit: 30, remaining: 30 };
    let selections = { used: 0, limit: 30, remaining: 30 };
    try {
      const appUsage = await cachedAppUsage();
      quota = { used: appUsage.used, limit: appUsage.limit, remaining: appUsage.remaining };
      selections = store().betaSelectedCodeUsage();
    } catch { /* keep local defaults */ }
    return {
      shortcut: settings().all().shortcut,
      recent: recent ? { id: recent.id, title: recent.title, detail: recent.meta, level: recent.level } : null,
      explanations: profile.reviews,
      understood: profile.understood,
      needsReview: profile.needsReview,
      linesUnderstood: profile.linesUnderstood,
      conceptsSeen: profile.conceptsSeen,
      conceptsStrong: profile.conceptsStrong,
      quota,
      selections,
      heat: profile.heat.slice(-14),
    };
  });
  ipcMain.on('companion:review', () => void startReview());
  // The start stage is gone: the window chrome goes back to the theme's (it was the stage's ground for the sharks).
  ipcMain.on('companion:stage-done', () => { if (companion) applyCompanionChrome(companion); });
  // The companion drew its first real screen: show it (#208). Only the companion's own page can say so.
  ipcMain.on('companion:painted', (e) => { if (companion && e.sender === companion.webContents) companionPainted(companion); });

  // --- consent before the user's own code is sent (BOSS ledger 299) ---
  ipcMain.handle('consent:status', () => consentStatus());
  // Only a form with all three boxes exactly true, naming a provider Unvibe knows, is an agreement;
  // the time is set here, not by the renderer.
  ipcMain.handle('consent:agree', (_e, form: unknown) => {
    const agreed = agreedItems(form);
    if (!agreed) return { ok: false as const, error: 'Tick all three boxes to continue.' };
    try {
      consentStore().agree(agreed.items, agreed.provider);
    } catch {
      return { ok: false as const, error: 'Unvibe could not save your answer. Nothing was sent; try again.' };
    }
    // Back from the off switch: the shortcuts come back too.
    registerShortcut(settings().all().shortcut);
    return { ok: true as const, status: consentStatus() };
  });
  // After Agree in the panel: read the clipboard explain that waited on the agreement (QA F1) and show
  // it on the confirm sheet; nothing is sent before Explain (Security: the clipboard may have changed
  // since it was asked for). startReview checks the agreement again itself.
  ipcMain.handle('consent:explainHeld', async () => {
    const held = heldReviewToRun(heldClipboardReview, Date.now());
    heldClipboardReview = null;
    if (!held || !codeConsented(providerInUse())) return { explained: false };
    await startReview({ preferClipboard: true, confirm: true });
    return { explained: true };
  });
  // The off switch: every send checks the record, so it applies to the next request at once, and
  // every global shortcut (the Mac's Control+U too) is unregistered.
  ipcMain.handle('consent:revoke', () => {
    try {
      consentStore().revoke();
    } catch {
      return { ok: false as const, error: 'Unvibe could not save that. Try again.' };
    }
    registerShortcut(settings().all().shortcut);
    return { ok: true as const, status: consentStatus() };
  });

  // --- widget lifecycle (one panel, one session) ---
  ipcMain.on('widget:ready', (e) => {
    const win = widgetOf(e);
    if (!win) return;
    panelReady = true;
    const session = panelSession;
    if (!session) return;
    const start = Boolean(session.code) && !session.awaitingConfirm;
    initWidget(win, session, { autoStart: start });
    if (start) void runReview(win, session, { level: session.level });
  });
  // Overlay B's height fits its content (360–560); the renderer measures it.
  ipcMain.on('widget:fitHeight', (e, height: unknown) => {
    const win = widgetOf(e);
    if (win && win === currentWidget() && typeof height === 'number') fitPanelHeight(win, height);
  });
  // Whether a finished answer's tables fit the pane; real answers decide if stacking is ever built. Only the open panel
  // reports (every window shares the preload).
  ipcMain.on('widget:tableFit', (e, fit: unknown) => {
    const win = widgetOf(e);
    const line = win && win === currentWidget() ? tableFitLine(fit) : null;
    if (line) console.info(line);
  });
  // The panel moves by its header (0.1.54): drag, arrow keys (16 px) and a double-click that puts it back; the spot is
  // remembered per display. Only the open panel can move itself.
  const thePanel = (e: Electron.IpcMainEvent) => { const win = widgetOf(e); return win && win === currentWidget() ? win : null; };
  ipcMain.on('widget:dragStart', (e) => { const win = thePanel(e); if (win) startWindowDrag(win); });
  ipcMain.on('widget:dragMove', (e, dx: unknown, dy: unknown) => {
    const win = thePanel(e);
    if (win && typeof dx === 'number' && typeof dy === 'number') moveWindowDrag(win, dx, dy);
  });
  ipcMain.on('widget:dragEnd', (e) => { const win = thePanel(e); if (win) endPanelDrag(win); });
  ipcMain.on('widget:nudge', (e, dx: unknown, dy: unknown) => {
    const win = thePanel(e);
    if (win && typeof dx === 'number' && typeof dy === 'number') nudgePanel(win, dx, dy);
  });
  ipcMain.on('widget:resetPosition', (e) => { const win = thePanel(e); if (win) resetPanelPosition(win); });
  // Saved tab: pinned lessons, then Recent; opening one reads the saved text only (Design ruling a). Only the panel
  // reads them (review NIT: any window could list or open saved lessons).
  const fromPanel = (e: Electron.IpcMainInvokeEvent) => { const win = widgetOf(e); return Boolean(win) && win === currentWidget(); };
  const goneHere = `That lesson is no longer on this ${isMac ? 'Mac' : 'PC'}.`;
  ipcMain.handle('widget:savedLessons', (e) => (fromPanel(e) ? savedLessons(store().events(), store().pinnedIds()) : { pinned: [], recent: [] }));
  ipcMain.handle('widget:savedLesson', (e, id: unknown) => (fromPanel(e)
    ? openSavedLesson((lessonId) => store().eventById(lessonId), store().pinnedIds(), id, goneHere)
    : { ok: false as const, error: goneHere }));
  ipcMain.handle('widget:saveLesson', (e, pinned: unknown) => {
    const win = widgetOf(e);
    const session = panelSession;
    if (!fromPanel(e) || !win || !session || typeof pinned !== 'boolean') return { ok: false as const };
    return pinLesson(win, session, pinned) ? { ok: true as const, pinned } : { ok: false as const };
  });
  // Save/unsave a lesson opened from the Saved tab, by id: the panel's current selection may be another one (review
  // SHOULD). Only the panel may ask; the store refuses ids it doesn't have.
  ipcMain.handle('widget:pinSaved', (e, id: unknown, pinned: unknown) => {
    const win = widgetOf(e);
    if (!win || win !== currentWidget() || typeof id !== 'string' || typeof pinned !== 'boolean') return { ok: false as const };
    if (!store().setPinned(id, pinned)) return { ok: false as const };
    // The same lesson as the panel's current selection: Explain's Save chip follows.
    if (panelSession?.reviewId === id) win.webContents.send('review:event', { type: 'pinned', pinned });
    return { ok: true as const, pinned };
  });
  ipcMain.on('widget:request', (e, opts: RequestOpts) => {
    const win = widgetOf(e);
    const session = panelSession;
    if (!win || !session) return;
    // A second press while the first new explanation runs is dropped, before it can take a credit or abort that run.
    if (panelRequestBusy(session, opts)) return;
    if (session.awaitingConfirm) {
      // Explain on a link-started capture: the person chose to send it.
      const credit = takeSelectionCredit();
      if (credit === null) return;
      if (credit === 'held') session.selectionCredit = 'held';
      session.awaitingConfirm = false;
    }
    void runReview(win, session, opts);
  });
  ipcMain.on('widget:useClipboard', (e, opts: { level?: ExplanationLevel }) => {
    const win = widgetOf(e);
    const session = panelSession;
    if (!win || !session) return;
    const text = clipboard.readText().trim();
    if (!text) {
      // Stay on the calm picker — don't surface an error.
      initWidget(win, session, { autoStart: false });
      return;
    }
    loadCodeIntoSession(win, session, text, 'Clipboard', opts?.level);
  });
  ipcMain.handle('widget:pickFile', async (e, opts?: { level?: ExplanationLevel }) => {
    const win = widgetOf(e);
    const session = panelSession;
    if (!win || !session) return { ok: false as const };
    const picked = await whilePanelDialog(() => chooseCodeFile(win));
    if (!picked.ok) return picked;
    const { filePath, text } = picked;
    const root = await resolveRepoRoot(path.dirname(filePath));
    const rel = root ? path.relative(root, filePath) : path.basename(filePath);
    const usage = await cachedAppUsage();
    try {
      const built = await buildSelectionPayload({
        code: text,
        level: opts?.level ?? session.level,
        filePath,
        repoRoot: root,
        withNearby: sendNearbyFiles(usage.plan),
      });
      session.abort?.abort();
      session.sourceApp = path.basename(filePath);
      session.reviewId = randomUUID();
      applyBuiltReview(session, built);
      session.file = rel;
      session.project = built.project;
      initWidget(win, session, { autoStart: true });
      void runReview(win, session, { level: session.level });
    } catch {
      loadCodeIntoSession(win, session, text, path.basename(filePath), opts?.level, {
        file: rel,
        project: root ? path.basename(root) : undefined,
        sourceFilePath: filePath,
      });
    }
    return { ok: true as const };
  });
  // The companion's paste step offers a file too; it explains in the panel like a shortcut press, and
  // records the file and project as the panel's picker does (QA 0.1.46 P3: Library said "selection").
  ipcMain.handle('companion:pickFile', async () => {
    if (!companion || companion.isDestroyed()) return { ok: false as const };
    const picked = await chooseCodeFile(companion);
    if (!picked.ok) return picked;
    const root = await resolveRepoRoot(path.dirname(picked.filePath));
    const meta: FileMeta = {
      file: root ? path.relative(root, picked.filePath) : path.basename(picked.filePath),
      project: root ? path.basename(root) : undefined,
      sourceFilePath: picked.filePath,
    };
    void startReview({ captured: { code: picked.text, sourceApp: path.basename(picked.filePath), meta } });
    return { ok: true as const };
  });
  ipcMain.on('widget:usePaste', (e, payload: { text?: string; level?: ExplanationLevel }) => {
    const win = widgetOf(e);
    const session = panelSession;
    if (!win || !session) return;
    const text = typeof payload?.text === 'string' ? payload.text.trim() : '';
    if (!text) {
      initWidget(win, session, { autoStart: false });
      return;
    }
    loadCodeIntoSession(win, session, text, 'Pasted code', payload?.level);
  });
  ipcMain.on('widget:cancel', (e) => {
    const win = widgetOf(e);
    const session = panelSession;
    if (!win || !session) return;
    cancelReview(win, session);
  });
  ipcMain.on('widget:testMe', (e) => {
    const win = widgetOf(e);
    const session = panelSession;
    if (win && session) void startComprehension(win, session);
  });
  ipcMain.on('widget:answer', (e, choice: number) => {
    const win = widgetOf(e);
    const session = panelSession;
    if (win && session) gradeComprehension(win, session, choice);
  });
  ipcMain.on('widget:gotIt', (e) => {
    const win = widgetOf(e);
    const session = panelSession;
    if (win && session) markUnderstood(win, session);
  });
  ipcMain.on('widget:close', (e) => widgetOf(e)?.close());
  ipcMain.on('widget:openStudy', () => openCompanion());
  ipcMain.on('companion:openPlan', () => openCompanionPage('Plan'));

  // --- app info + learning reads ---
  ipcMain.handle('app:info', async () => ({
    version: app.getVersion(),
    // Only sealed trial builds send setup progress, so only they show its setting.
    sendsSetupProgress: trialBuildEnabled() && !fullProductBuildEnabled(),
    user: greetingName(await firstName()),
    shortcut: settings().all().shortcut,
  }));
  ipcMain.handle('learning:profile', () => computeProfile(store().events(), todayKey()));
  ipcMain.handle('learning:history', (_e, limit: number) => computeLearningItems(store().events(), Math.max(1, Math.min(limit ?? 100, 250))));
  ipcMain.handle('learning:queue', (_e, limit: number) => computeReviewQueue(store().events(), new Date(), Math.max(1, Math.min(limit ?? 20, 50))));
  ipcMain.handle('learning:today', () => computeToday(store().events(), new Date()));
  ipcMain.handle('learning:item', (_e, id: string) => {
    const event = store().eventById(id);
    if (!event) return null;
    return computeLearningItems([event], 1)[0] ?? null;
  });
  ipcMain.handle('learning:setNote', (_e, input: { id?: unknown; note?: unknown } | undefined) => {
    if (typeof input?.id !== 'string' || !input.id) return { ok: false, error: 'Missing lesson.' };
    if (typeof input?.note !== 'string') return { ok: false, error: 'Note must be text.' };
    try {
      const saved = store().updateLesson(input.id, { note: input.note });
      return saved ? { ok: true } : { ok: false, error: goneHere };
    } catch (error) {
      return { ok: false, error: error instanceof Error ? error.message : 'Could not save this note.' };
    }
  });
  ipcMain.handle('learning:forget', (_e, id: string) => {
    if (typeof id !== 'string' || !id) return { ok: false, error: 'Missing lesson.' };
    store().forgetEvent(id);
    return { ok: true };
  });
  ipcMain.handle('study:askStatus', () => studyAskStatus());
  ipcMain.handle('study:ask', (_e, input: { eventId: string; question: string; messages?: Array<{ role: 'user' | 'assistant'; content: string }> }) => askStudyAssistant(input));
  ipcMain.handle('quiz:status', () => quizCardStatus());
  ipcMain.handle('quiz:start', (_e, input: { eventId: string; mode?: 'quick-check' | 'recall' | 'scenario' }) =>
    startQuizCard(input.eventId, input.mode),
  );
  ipcMain.handle('quiz:answer', (_e, input: { eventId: string; choice: number }) => answerQuizCard(input.eventId, input.choice));
  // wipeGeneration: the conversation's stamp; askChat refuses a conversation from before a wipe.
  ipcMain.handle('chat:ask', (_e, input: { messages?: Array<{ role: 'user' | 'assistant'; content: string }>; question: string; wipeGeneration?: number }) =>
    askChat(input));
  // wipeGeneration lets the panel stamp a conversation, so a save from before a wipe is dropped.
  ipcMain.handle('chat:threads', () => ({ ok: true, threads: store().chatThreads(), wipeGeneration: store().wipeGeneration() }));
  ipcMain.handle('chat:saveThread', (_e, thread: ChatThread, wipeGeneration: number) => saveChatThread(thread, wipeGeneration));
  ipcMain.handle('chat:deleteThread', (_e, id: string) => {
    store().deleteChatThread(id);
    return { ok: true };
  });

  ipcMain.handle('library:chooseFolder', async () => {
    const options: Electron.OpenDialogOptions = { properties: ['openDirectory', 'createDirectory'], title: 'Choose a folder for your Library', buttonLabel: 'Use this folder' };
    const picked = companion && !companion.isDestroyed() ? await dialog.showOpenDialog(companion, options) : await dialog.showOpenDialog(options);
    const folder = picked.filePaths[0];
    if (picked.canceled || !folder) return { ok: false, cancelled: true };
    const previous = settings().all().libraryFolder;
    try {
      settings().setLibraryFolder(folder);
    } catch {
      return { ok: false, error: 'Could not save that choice. Try again.' };
    }
    clearTimeout(librarySyncTimer);
    forgetWritten();
    const result = await syncLibraryNow();
    if (!result.found) {
      try { settings().setLibraryFolder(previous); } catch { /* the next sync skips a folder it can't open */ }
      return { ok: false, error: 'Unvibe could not open that folder.' };
    }
    if (result.failed) return { ok: true, folder, error: `Unvibe couldn't write ${result.failed} of the files there. Check that the folder isn't read-only.` };
    return { ok: true, folder };
  });
  ipcMain.handle('library:stopFolder', () => {
    clearTimeout(librarySyncTimer);
    try {
      settings().setLibraryFolder(undefined);
      return { ok: true };
    } catch {
      return { ok: false, error: 'Could not save that choice. Try again.' };
    }
  });
  ipcMain.handle('library:openFolder', async () => {
    const folder = settings().all().libraryFolder;
    if (!folder) return { ok: false, error: 'No folder is chosen.' };
    // Some desktops report success for a path that's gone, so check first.
    const there = await stat(folder).then((info) => info.isDirectory(), () => false);
    const error = there ? await shell.openPath(folder) : 'gone';
    return error ? { ok: false, error: 'That folder is gone. Choose a folder again.' } : { ok: true };
  });

  ipcMain.handle('project:pickRoot', async () => {
    const picked = await dialog.showOpenDialog({ properties: ['openDirectory'] });
    if (picked.canceled || !picked.filePaths[0]) return { ok: false, cancelled: true };
    const root = await resolveRepoRoot(picked.filePaths[0]);
    if (!root) return { ok: false, error: 'That folder is not a git repository.' };
    return { ok: true, root };
  });

  ipcMain.handle('review:explainDiff', async (e, opts?: { brief?: boolean; level?: ExplanationLevel; scope?: BriefScope }) => {
    const brief = Boolean(opts?.brief);
    const feature = brief ? 'Change briefs' : 'Git diff explanations';
    // Plan check first, so a Free user is never asked to pick a folder for a feature they cannot use.
    // Only the panel renders the upgrade prompt; Briefs gets `proRequired` and shows its own Pro card.
    const panel = currentWidget();
    const askedFromPanel = panel !== null && widgetOf(e) === panel;
    if (!(await requireProOrError(askedFromPanel ? panel : null, feature))) {
      return { ok: false, error: 'Pro required', proRequired: true };
    }
    let root = await resolveRepoRoot();
    if (!root) {
      const picked = await whilePanelDialog(() => dialog.showOpenDialog({ properties: ['openDirectory'], title: 'Choose a git project' }));
      if (picked.canceled || !picked.filePaths[0]) return { ok: false, cancelled: true };
      root = await resolveRepoRoot(picked.filePaths[0]);
    }
    if (!root) return { ok: false, error: 'Pick a git repository to explain changes.' };
    // Briefs asks from the companion window, which does not render reviews; the review always goes to the panel.
    const { win } = openPanel();
    showBar(bar);
    const session = panelSession ?? makeSession(null, null, opts?.level);
    panelSession = session;
    if (opts?.level) session.level = opts.level;
    const scope = opts?.scope ?? 'working';
    return startBuiltReview(
      win,
      session,
      () => buildDiffPayload({ repoRoot: root!, level: session.level, mode: brief ? 'brief' : 'diff', scope }),
      brief ? 'Change brief' : 'Git diff',
    );
  });

  // Only a user action builds a brief: opening Briefs or pressing its buttons. Home and Chat show the
  // last one built (brief:last) and never run git themselves (Security F-P1: the privacy page says
  // Unvibe does not read your repository in the background).
  ipcMain.handle('brief:build', async (_e, input?: { scope?: BriefScope; pick?: boolean }) => {
    const scope = input?.scope ?? 'working';
    let root = await resolveRepoRoot();
    // Only ever open a folder dialog when the user asked for it.
    if (input?.pick) {
      const picked = await dialog.showOpenDialog({ properties: ['openDirectory'], title: 'Choose a git project' });
      if (picked.canceled || !picked.filePaths[0]) return { ok: false, cancelled: true };
      root = await resolveRepoRoot(picked.filePaths[0]);
    }
    if (!root) return { ok: false, needsRepo: true, error: 'Choose a git project to build a change brief.' };
    try {
      pulseBar({ phase: 'searching', label: 'Searching' });
      const head = await gitHeadState(root);
      const hunks = capHunks(await collectDiffHunks(root, scope));
      pulseBar({ phase: 'analyzing', label: 'Analyzing' });
      const brief = buildChangeBrief({ repo: root, scope, hunks });
      productEvent('change_brief_opened', { files: brief.filesChanged });
      pulseBar({ phase: 'ready', label: 'Ready' });
      const result = { ok: true as const, brief, repoLabel: briefRepoLabel(root, homedir()), branch: head.branch, detached: head.detached };
      if (scope === 'working') lastWorkingBrief = result;
      return result;
    } catch (error) {
      pulseBar({ phase: 'error', label: 'Issue' });
      return { ok: false, error: error instanceof Error ? error.message : 'Could not read git changes.' };
    }
  });
  // The working-tree brief the user last built in this session, or null. No git: it's a copy.
  ipcMain.handle('brief:last', () => lastWorkingBrief);

  ipcMain.handle('origin:lookup', async () => {
    const session = panelSession;
    const file = session?.payload?.context.primaryFile ?? session?.file;
    const root = await resolveRepoRoot(session?.sourceFilePath ? path.dirname(session.sourceFilePath) : undefined);
    if (!root || !file) {
      return { ok: false, error: 'Unvibe could not find documented history for this code.' };
    }
    pulseBar({ phase: 'searching', label: 'Searching' });
    const start = session?.payload?.context.selection?.startLine ?? 1;
    const end = session?.payload?.context.selection?.endLine ?? start;
    const blame = await blameRange(root, file, start, end);
    const history = await fileHistory(root, file, 8);
    const first = history.at(-1);
    const report = buildOriginReport({
      file,
      lineStart: start,
      lineEnd: end,
      blameAuthor: blame?.author,
      blameDate: blame?.date,
      firstCommit: first ? `${first.hash} · ${first.date}` : blame?.commit,
      firstSubject: first?.subject || blame?.summary,
      laterSubjects: history.slice(0, 4).map((row) => `${row.hash} ${row.subject}`),
    });
    productEvent('origin_opened');
    pulseBar({ phase: 'ready', label: 'Ready' });
    return { ok: true, report };
  });

  ipcMain.handle('knowledge:list', async () => {
    const root = settings().all().lastProjectRoot;
    const repo = root ? path.basename(root) : undefined;
    const items = knowledgeStore().list();
    return { ok: true, items, repo };
  });

  ipcMain.handle('knowledge:verify', (_e, input: { id?: string; status?: 'HUMAN_CONFIRMED' | 'HUMAN_CORRECTED' }) => {
    if (!input?.id || !input.status) return { ok: false, error: 'Missing knowledge id.' };
    const item = knowledgeStore().verify(input.id, input.status);
    return item ? { ok: true, item } : { ok: false, error: 'That knowledge object was not found.' };
  });

  ipcMain.handle('knowledge:refresh', async (_e, id: string) => {
    const item = knowledgeStore().list().find((row) => row.id === id);
    if (!item?.file) return { ok: false, error: 'That knowledge object has no file to refresh against.' };
    const root = settings().all().lastProjectRoot;
    if (!root) return { ok: false, error: 'Pick a git repository first.' };
    const code = await readRepoFile(root, item.file);
    if (code == null) return { ok: false, error: 'Unvibe could not read the current file.' };
    const next = knowledgeStore().refreshAgainst(id, code);
    productEvent('knowledge_refreshed');
    return next ? { ok: true, item: next } : { ok: false, error: 'Could not refresh that knowledge object.' };
  });

  ipcMain.handle('teachback:grade', (_e, input: { answer?: string }) => {
    const session = panelSession;
    const explanation = session?.explanationText?.trim() ?? '';
    const answer = String(input?.answer ?? '');
    const result = gradeTeachBack(explanation, answer);
    if (result.evidence !== 'NOT_ENOUGH') {
      knowledgeStore().recordTeachBack({
        concept: session?.file ?? 'current explanation',
        file: session?.file,
        question: 'Explain this change in your own words.',
        answer,
        evidence: result.evidence,
        checks: result.checks,
        codeVersion: session?.reviewId ?? '',
      });
      productEvent('teachback_completed');
    }
    return { ok: true, result };
  });

  ipcMain.handle('live:snooze', (_e, hours: number) => {
    const ms = Math.min(24, Math.max(1, Number(hours) || 1)) * 60 * 60 * 1000;
    settings().set({ liveSnoozeUntil: new Date(Date.now() + ms).toISOString() });
    return { ok: true, until: settings().all().liveSnoozeUntil };
  });

  ipcMain.handle('review:explainCompare', async (e, opts?: { level?: ExplanationLevel }) => {
    const win = widgetOf(e) ?? getOrCreateWidget();
    showBar(bar);
    const session = panelSession ?? makeSession(null, null, opts?.level);
    panelSession = session;
    if (opts?.level) session.level = opts.level;
    if (!(await requireProOrError(win, 'Since last understood'))) {
      return { ok: false, error: 'Pro required' };
    }
    const picked = await whilePanelDialog(() => dialog.showOpenDialog({
      properties: ['openFile'],
      title: 'Choose a file to compare with what you last understood',
    }));
    if (picked.canceled || !picked.filePaths[0]) return { ok: false, cancelled: true };
    return startBuiltReview(
      win,
      session,
      () => buildComparePayload({ filePath: picked.filePaths[0]!, level: session.level }),
      'Compare',
    );
  });

  ipcMain.handle('review:reopenItem', async (_e, item: { id?: string; file?: string; project?: string; level?: string }) => {
    const { win } = openPanel();
    showBar(bar);
    const level = (item.level as ExplanationLevel) || 'intermediate';
    const session = panelSession ?? makeSession(null, null, level);
    session.level = level;
    panelSession = session;
    const saved = item.id ? store().eventById(item.id) : undefined;
    const savedCode = saved?.code?.trim();

    const openFromCode = async (code: string, filePath?: string, repoRoot?: string | null) => {
      if (code.length > MAX_PICK_BYTES) return { ok: false as const, error: 'That lesson is too large to reopen here.' };
      const usage = await cachedAppUsage();
      const built = await buildSelectionPayload({
        code,
        level: session.level,
        filePath,
        repoRoot: repoRoot ?? undefined,
        withNearby: sendNearbyFiles(usage.plan),
      });
      applyBuiltReview(session, built);
      session.sourceApp = 'Study';
      session.reviewId = randomUUID();
      // A panel that is still loading starts this tab itself on widget:ready.
      if (!panelReady) return { ok: true as const };
      initWidget(win, session, { autoStart: true });
      void runReview(win, session, { level: session.level });
      return { ok: true as const };
    };

    if (!item.file && savedCode) {
      return openFromCode(savedCode, saved?.file);
    }
    if (!item.file) {
      beginCapture(win, null, null);
      return { ok: true };
    }
    let root = await resolveRepoRoot();
    if (item.project && (!root || path.basename(root) !== item.project)) {
      const picked = await dialog.showOpenDialog({
        properties: ['openDirectory'],
        title: `Locate project “${item.project}”`,
      });
      if (picked.canceled || !picked.filePaths[0]) {
        if (savedCode) return openFromCode(savedCode, item.file);
        return { ok: false, cancelled: true };
      }
      root = await resolveRepoRoot(picked.filePaths[0]);
      if (!root || (item.project && path.basename(root) !== item.project)) {
        if (savedCode) return openFromCode(savedCode, item.file);
        return { ok: false, error: `That folder does not look like the “${item.project}” project.` };
      }
    }
    const abs = root ? path.join(root, item.file) : item.file;
    try {
      const text = await readFile(abs, 'utf8');
      return openFromCode(text, abs, root);
    } catch {
      if (savedCode) return openFromCode(savedCode, item.file, root);
      return { ok: false, error: 'Could not reopen that file. Open Study again and locate the project folder when prompted.' };
    }
  });
  ipcMain.handle('sync:status', () => syncStatus());
  ipcMain.handle('sync:retry', async () => {
    await retrySync();
    return syncStatus();
  });

  // --- the Unvibe button (D5): its press is exactly the shortcut's path; auto mode (646) the same, with no press ---
  registerBubble({
    explain: () => void startReview(),
    explainCaptured: (code, sourceApp) => void startReview({ captured: { code, sourceApp } }),
    explainAuto: (code, sourceApp) => void startReview({ captured: { code, sourceApp }, suggestFixes: true }),
    // Also busy while the open panel waits for the person: a link's Explain or the secret check's question (SHOULD-384b).
    busy: () => explanationInFlight() || Boolean(currentWidget()?.isVisible() && (panelSession?.awaitingConfirm || panelSession?.secretQuestion)),
    // The limits a press stops at: the explanation allowance (startReview) and a trial build's selected-code prompts.
    limited: (remaining) => remaining <= 0 || (trialBuildEnabled() && !fullProductBuildEnabled() && store().betaSelectedCodeUsage().remaining <= 0),
    // Only Settings (the companion) may change the switches (lead and Security NIT N1).
    fromSettings: (sender) => Boolean(companion && BrowserWindow.fromWebContents(sender) === companion),
  });

  // --- settings ---
  ipcMain.handle('settings:get', () => settings().all());
  ipcMain.handle('integrations:status', () => integrationStatus());
  ipcMain.handle('integrations:installBridge', (_e, editor: unknown) => {
    if (editor !== 'cursor' && editor !== 'vscode') return { ok: false, error: 'Choose Cursor or VS Code.' };
    return installDesktopBridge(editor);
  });
  // Settings is recording a new shortcut: the ⌘U hint stays quiet meanwhile (only the main window can say so).
  ipcMain.on('settings:recordingShortcut', (e, on: unknown) => {
    if (companion && BrowserWindow.fromWebContents(e.sender) === companion) setShortcutRecording(on === true);
  });
  ipcMain.handle('settings:set', (_e, rawPatch: Partial<Settings>) => {
    const patch = rendererSettingsPatch(rawPatch);
    const before = settings().all().shortcut;
    const next = settings().set(patch);
    if (patch.shortcut && patch.shortcut !== before) {
      const ok = registerShortcut(next.shortcut);
      if (!ok) {
        settings().set({ shortcut: before });
        registerShortcut(before);
        return { settings: settings().all(), shortcutError: 'That shortcut is taken or invalid.' };
      }
    }
    if ((patch.barPosition || patch.barSize) && bar && !bar.isDestroyed()) {
      resizeBar(bar, false, true);
      bar.webContents.send('bar:collapse');
      positionBar(bar);
    } else if (patch.followActiveDisplay && bar && !bar.isDestroyed()) {
      positionBar(bar);
    }
    if ((patch.barPosition || patch.barSize || patch.barHoverPreview !== undefined || patch.barHoverDelayMs !== undefined || patch.soundEffects !== undefined || patch.soundVolume !== undefined || patch.soundStyle !== undefined || patch.theme !== undefined) && bar && !bar.isDestroyed()) {
      bar.webContents.send('bar:settings', {
        barPosition: next.barPosition,
        barSize: next.barSize,
        barHoverPreview: next.barHoverPreview,
        barHoverDelayMs: next.barHoverDelayMs,
        soundEffects: next.soundEffects,
        soundVolume: next.soundVolume,
        soundStyle: next.soundStyle,
        theme: next.theme,
      });
    }
    if (patch.barVisibility && bar && !bar.isDestroyed()) {
      if (next.barVisibility === 'always' && next.onboarded) showBar(bar);
      else if (!currentWidget()) hideBar(bar);
    }
    if (patch.barHoverPreview === false) {
      resizeBar(bar, false);
      if (bar && !bar.isDestroyed()) bar.webContents.send('bar:collapse');
    }
    // The panel follows Settings › Theme, Density and "When I click away" live; the companion's window chrome follows the theme.
    const panel = currentWidget();
    if ((patch.theme !== undefined || patch.density !== undefined || patch.inactiveBehavior !== undefined) && panel) {
      panel.webContents.send('panel:settings', { theme: next.theme, density: next.density, inactiveBehavior: next.inactiveBehavior });
    }
    if (patch.theme !== undefined && companion) applyCompanionChrome(companion);
    return { settings: settings().all() };
  });

  // --- external links ---
  ipcMain.handle('app:openPrivacy', () => {
    void shell.openExternal('https://unvibe.site/privacy');
    return { ok: true };
  });
  ipcMain.handle('app:openUrl', (_event, url: unknown) => {
    if (typeof url !== 'string' || !allowedExternalUrl(url)) return { ok: false };
    void shell.openExternal(url);
    return { ok: true };
  });
  ipcMain.handle('feedback:send', (_event, input: FeedbackInput | undefined) => sendFeedback(input, { fetcher: networkFetch, appVersion: app.getVersion() }));
  // The PMF survey card in the panel (FE-09). Nothing is sent until pmf:send, which the Send button calls.
  // Shown in one run of the app only, after the explanation it follows: this count lives in memory,
  // so a restart or the next explanation never brings it back.
  let pmfShownAt: number | null = null;
  const pmfDeps = (): PmfDeps => ({
    explanations: () => completedExplanations(store().events()),
    latestIsSample: () => latestIsSample(store().events()),
    status: () => store().pmfStatus(),
    draft: () => store().pmfDraft(),
    saveDraft: (draft) => store().savePmfDraft(draft),
    setStatus: (status) => store().setPmfStatus(status),
    shownAt: () => pmfShownAt,
    markShown: (explanations) => { pmfShownAt = explanations; },
    installId: () => store().installId(),
    post: trialBuildEnabled() ? (body) => postPmfAnswer(body, aiAuthHeaders(null)) : null,
    appVersion: app.getVersion(),
  });
  ipcMain.handle('pmf:state', () => {
    try {
      return pmfCardState(pmfDeps());
    } catch {
      return { show: false, draft: { ...EMPTY_PMF_DRAFT } };
    }
  });
  ipcMain.on('pmf:draft', (_event, input: unknown) => {
    try {
      savePmfDraft(input, pmfDeps());
    } catch {
      // The panel keeps the answers on screen; the next change or Send saves again.
    }
  });
  ipcMain.handle('pmf:dismiss', () => {
    try {
      dismissPmf(pmfDeps());
      return { ok: true };
    } catch (error) {
      return { ok: false, error: error instanceof Error ? error.message : 'Could not save that.' };
    }
  });
  ipcMain.handle('pmf:send', async (_event, input: unknown) => {
    try {
      return await sendPmfAnswer(input, pmfDeps());
    } catch {
      // A full disk while saving the draft: the answers are still on screen.
      return { ok: false, error: PMF_SEND_FAILED };
    }
  });
  ipcMain.handle('app:reportFeedback', (_event, context: { screen?: unknown; version?: unknown }) => {
    const screen = typeof context.screen === 'string' ? context.screen.slice(0, 120) : 'Unknown screen';
    const version = typeof context.version === 'string' ? context.version.slice(0, 48) : app.getVersion();
    const subject = encodeURIComponent('Unvibe beta feedback');
    const body = encodeURIComponent([
      'Hi Unvibe team,',
      '',
      'What happened, and what were you trying to do?',
      '',
      'Context (added by Unvibe):',
      `• App version: ${version}`,
      `• Screen: ${screen}`,
      `• Platform: ${process.platform}`,
      '',
      'Optional: attach a screenshot if it makes the issue easier to see.',
    ].join('\n'));
    void shell.openExternal(`mailto:${SUPPORT_EMAIL}?subject=${subject}&body=${body}`);
    return { ok: true };
  });

  // --- permissions ---
  ipcMain.handle('perms:accessibility', () => ({ granted: accessibilityGranted(false), platform: process.platform }));
  // macOS can keep a stale Accessibility entry that looks switched on but no longer matches this
  // copy of Unvibe (for example after an ad-hoc local build). Clear it and ask again.
  ipcMain.handle('perms:resetAccessibility', async () => {
    if (!isMac) return { ok: true };
    await new Promise<void>((resolve) => execFile('tccutil', ['reset', 'Accessibility', 'com.unvibe.app'], () => resolve()));
    accessibilityGranted(true);
    return { ok: true };
  });
  ipcMain.handle('app:restart', () => { quitting = true; app.relaunch(); app.exit(0); });
  ipcMain.handle('perms:promptAccessibility', () => ({ granted: accessibilityGranted(true) }));
  ipcMain.handle('perms:openAccessibility', (event) => {
    if (isMac) {
      void shell.openExternal('x-apple.systempreferences:com.apple.preference.security?Privacy_Accessibility');
      // Opened from the panel's guide: System Settings takes focus, and that is not a click away (the panel would
      // fade or hide under the person following the guide). Held until the grant lands or the panel closes.
      const panel = currentWidget();
      if (panel && event.sender === panel.webContents) {
        setGrantFlowOpen(true);
        const poll = setInterval(() => {
          if (accessibilityGranted(false) || !currentWidget()) { setGrantFlowOpen(false); clearInterval(poll); }
        }, 2000);
      }
    }
    return { ok: true };
  });
  ipcMain.handle('perms:captureBlock', () => captureBlock);
  ipcMain.handle('perms:openAutomation', () => {
    if (isMac)
      void shell.openExternal('x-apple.systempreferences:com.apple.preference.security?Privacy_Automation');
    return { ok: true };
  });
  /**
   * The panel saw the grant arrive: go back to the app the shortcut was pressed in and explain the
   * selection already made. `explained: false` when there is nothing to go back to or nothing was
   * selected any more; the panel then says in one line what to do.
   */
  ipcMain.handle('perms:explainAfterGrant', async () => {
    const fromApp = grantReturnApp(pendingGrant, Date.now());
    if (!fromApp) {
      pendingGrant = null;
      return { explained: false };
    }
    if (!accessibilityGranted(false)) return { explained: false };
    pendingGrant = null;
    // Turned off since the press: capture nothing.
    if (!codeConsented(providerInUse())) return { explained: false };
    const capture = await captureSelection({ fromApp });
    // Accessibility is on now, but System Events may still be refused: the panel says which switch.
    captureBlock = nextCaptureBlock(captureBlock, {}, capture);
    if (!capture.code) return { explained: false };
    await startReview({ captured: { code: capture.code, sourceApp: fromApp } });
    return { explained: true };
  });
  // Voice questions use macOS Dictation; this opens the Keyboard pane where it is switched on.
  ipcMain.handle('perms:openDictation', () => {
    if (isMac) void shell.openExternal('x-apple.systempreferences:com.apple.Keyboard-Settings.extension');
    return { ok: true };
  });

  // --- onboarding ---
  ipcMain.on('onboarding:explainSample', () => void startReview({ sample: true }));
  // Step 3's second option: works without Accessibility, on Mac and Windows.
  ipcMain.on('onboarding:explainClipboard', () => void startReview({ preferClipboard: true }));
  /** The one skippable level question after the sample (first-run spec, change 3). */
  ipcMain.handle('onboarding:levelAnswer', (_e, answer: unknown) => {
    if (!isLevelAnswer(answer)) return { ok: false as const };
    const level = levelAfterAnswer(settings().all().defaultExplanationLevel, answer);
    settings().set({ defaultExplanationLevel: level });
    reportProgress('level_answered');
    return { ok: true as const, level };
  });
  /** The optional "Where did you hear about Unvibe?" answer from step 1; never awaited by setup. */
  ipcMain.on('onboarding:heardFrom', (_e, answer: unknown) => void answerHeardFrom(answer));
  ipcMain.handle('onboarding:complete', () => {
    const next = settings().set({ onboarded: true });
    reportProgress('onboarded');
    startFrontmostWatch();
    if (next.barVisibility === 'always') showBar(bar);
    return next;
  });
  ipcMain.handle('ownCode:step', () => ownCodeStepShown());
  ipcMain.handle('ownCode:notNow', () => ownCodeStepNotNow());

  // --- account ---
  ipcMain.handle('account:get', () => store().account());
  // Plan card and panel copy: "Pro opens soon" while checkout is closed. The server caches 5 minutes too.
  let billingStatusCache: { at: number; value: { paymentsOpen: boolean } } | null = null;
  ipcMain.handle('billing:status', async () => {
    if (billingStatusCache && Date.now() - billingStatusCache.at < 300_000) return billingStatusCache.value;
    const value = await billingStatus();
    billingStatusCache = { at: Date.now(), value };
    return value;
  });
  ipcMain.handle('billing:overview', async () => {
    const token = store().token();
    if (!token) return { ok: false, error: 'Sign in to view your plan and cloud usage.' };
    try { return { ok: true, data: await billingOverview(token) }; }
    catch (err) { return { ok: false, error: err instanceof Error ? err.message : 'Could not load plan.' }; }
  });
  ipcMain.handle('usage:get', async () => {
    try { return { ok: true, data: { ...await refreshAppUsage(), selections: store().betaSelectedCodeUsage() } }; }
    catch (err) { return { ok: false, error: err instanceof Error ? err.message : 'Could not load usage.' }; }
  });
  ipcMain.handle('update:check', async () => {
    try { return { ok: true, ...(await checkForUpdate(true)) }; }
    catch (err) { return { ok: false, error: err instanceof Error ? err.message : 'Could not check for updates.' }; }
  });
  ipcMain.handle('update:install', async () => {
    try {
      return await installUpdate((pct) => companion?.webContents.send('update:progress', pct));
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : 'The update could not be installed.' };
    }
  });
  // Look for a newer release shortly after launch and every hour. The Home page shows it, and a
  // desktop notification announces each new version once (clicking it installs the update).
  const notifiedFile = path.join(app.getPath('userData'), 'update-notified.txt');
  const alreadyNotified = (version: string) => {
    try { return readFileSync(notifiedFile, 'utf8').trim() === version; } catch { return false; }
  };
  const announceUpdate = () => void checkForUpdate().then((info) => {
    if (!info.available || !info.latest) return;
    companion?.webContents.send('update:available', info);
    if (alreadyNotified(info.latest) || !Notification.isSupported()) return;
    try { writeFileSync(notifiedFile, info.latest); } catch { /* still notify this session */ }
    const note = new Notification({
      title: `Unvibe ${info.latest} is ready`,
      body: 'Click to update now. It takes about a minute and reopens by itself.',
      silent: false,
    });
    note.on('click', () => {
      openCompanion();
      void installUpdate((pct) => companion?.webContents.send('update:progress', pct)).catch(() => undefined);
    });
    note.show();
  }).catch(() => undefined);
  setTimeout(announceUpdate, 8000);
  setInterval(announceUpdate, 60 * 60_000);

  // The server issues the code (an HMAC only it can compute) and counts friends who used it.
  ipcMain.handle('gift:status', async () => {
    const email = store().account()?.email ?? null;
    const token = store().token();
    if (!email || !token) {
      return { ok: true, needsSignIn: true, code: '', shareUrl: '', used: 0, limit: GIFT_LIMIT, email: null };
    }
    try {
      const progress = await giftProgress(token);
      return { ok: true, needsSignIn: false, code: progress.code, shareUrl: progress.shareUrl, used: capGiftUsed(progress.used), limit: GIFT_LIMIT, email };
    } catch (err) {
      const error = err instanceof Error ? err.message : 'Your invite link could not load.';
      return { ok: false, needsSignIn: false, code: '', shareUrl: '', used: 0, limit: GIFT_LIMIT, email, error };
    }
  });
  ipcMain.handle('gift:claim', async (_e, input: string) => {
    const token = store().token();
    if (!token) return { ok: false, error: 'Sign in before using a gift code.' };
    const code = giftCodeFromInput(String(input ?? ''));
    if (!code) return { ok: false, error: 'Paste the code or the whole link your friend shared.' };
    try {
      const result = await claimGiftCode(token, code);
      return { ok: true, monthAdded: result.monthAdded };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : 'The gift could not be used.' };
    }
  });
  ipcMain.handle('ai:keyStatus', () => ({ ok: true, data: aiKeyStatus() }));
  ipcMain.handle('ai:setKey', (_e, key: string) => {
    try {
      const trimmed = String(key ?? '');
      writeAiKey(trimmed);
      const guessed = guessProviderFromKey(trimmed);
      if (guessed) settings().set({ aiProvider: guessed });
      return { ok: true, data: aiKeyStatus(), provider: settings().all().aiProvider };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : 'Could not save the API key.' };
    }
  });
  ipcMain.handle('ai:clearKey', () => { clearAiKey(); return { ok: true, data: aiKeyStatus() }; });
  ipcMain.handle('ai:models', () => ({ ok: true, data: listLocalAiProviders() }));
  ipcMain.handle('ai:costOverview', (_e, provider?: LocalAiProviderId) => {
    const id = normalizeLocalAiProvider(provider ?? settings().all().aiProvider);
    return { ok: true, data: costOverview(id) };
  });
  ipcMain.handle('billing:checkout', async (_e, input: { plan: 'pro' | 'teams'; interval: 'monthly' | 'annual'; seats: number; workspaceId?: string; workspaceName?: string }) => {
    const token = store().token();
    if (!token) return { ok: false, error: 'Sign in before starting checkout.' };
    try {
      const url = await startBillingCheckout(token, input);
      if (!isBillingUrl(url)) return { ok: false, error: 'Checkout returned a link Unvibe does not open. Try again from unvibe.site.' };
      await shell.openExternal(url);
      return { ok: true };
    }
    catch (err) { return { ok: false, error: err instanceof Error ? err.message : 'Checkout could not start.' }; }
  });
  ipcMain.handle('billing:portal', async (_e, workspaceId: string) => {
    const token = store().token();
    if (!token) return { ok: false, error: 'Sign in before managing billing.' };
    try {
      const url = await startBillingPortal(token, workspaceId);
      if (!isBillingUrl(url)) return { ok: false, error: 'Billing returned a link Unvibe does not open. Try again from unvibe.site.' };
      await shell.openExternal(url);
      return { ok: true };
    }
    catch (err) { return { ok: false, error: err instanceof Error ? err.message : 'Billing could not open.' }; }
  });
  ipcMain.handle('account:signIn', async (_e, email: string) => {
    try {
      const acct = await signIn(email);
      await persistAccount(acct);
      void flush();
      return { ok: true, email: acct.email };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : 'Sign-in failed.' };
    }
  });
  ipcMain.handle('account:signUp', async (_e, email: string) => {
    try {
      const acct = await signUp(email);
      await persistAccount(acct);
      void flush();
      return { ok: true, email: acct.email };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : 'Sign-up failed.' };
    }
  });
  ipcMain.handle('account:startDevice', async (e) => {
    // The page may close, reload or crash while the server makes the code (seconds on a cold server): then no card
    // shows it, so neither the browser nor the poll starts.
    const page: DevicePollOwner = e.sender;
    let pageGone = false;
    const onPageGone = () => { pageGone = true; };
    for (const event of OWNER_GONE_EVENTS) page.once(event, onPageGone);
    deviceStarts.set(e.sender, onPageGone);
    try {
      const asked = Date.now();
      const device = await startDeviceAuth();
      console.info(`[auth] device code from the server in ${Date.now() - asked} ms`);
      if (pageGone || e.sender.isDestroyed()) {
        console.info('[auth] device code not used: the card or page that asked for it is gone');
        return { ok: false, error: 'Sign-in was closed.' };
      }
      // Use user_code — never ?code= (that collides with Google/Supabase OAuth).
      const verificationUrl = deviceVerificationUrl(device.verificationUri, device.userCode);
      // The code goes back to the window at once and the browser opens alongside: openExternal settles only once the
      // browser has taken the URL, so a slow browser launch would otherwise hold the code back. A failure arrives as
      // an event naming its link, so a Retry's newer link is never marked as failed by an older one. The durations
      // in these log lines are there to tell a slow server from a slow browser.
      const opening = Date.now();
      void shell.openExternal(verificationUrl).then(
        () => console.info(`[auth] opened device verification browser in ${Date.now() - opening} ms`),
        () => {
          console.warn(`[auth] could not open device verification browser (after ${Date.now() - opening} ms)`);
          if (!e.sender.isDestroyed()) e.sender.send('account:deviceBrowserFailed', { verificationUri: verificationUrl });
        },
      );
      // Polling is tied to the page that asked: its window closing (Mac close, ⌘W), a reload or a crash drops the code,
      // since none of those runs the card's own cleanup (lead M1 / Security SHOULD-1 on #354).
      devicePoll.start(device, verificationUrl, e.sender);
      return { ok: true, userCode: device.userCode, verificationUri: verificationUrl };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : 'Could not start secure sign-in.' };
    } finally {
      if (deviceStarts.get(e.sender) === onPageGone) deviceStarts.delete(e.sender);
      if (!e.sender.isDestroyed()) for (const event of OWNER_GONE_EVENTS) page.removeListener(event, onPageGone);
    }
  });
  // The sign-in card closed while its code was still being made: open no browser and poll nothing for it (lead N2).
  ipcMain.handle('account:cancelDeviceStart', (e) => {
    const drop = deviceStarts.get(e.sender);
    drop?.();
    return { ok: Boolean(drop) };
  });
  // The sign-in card closed with its code still waiting: stop polling and forget it. Only the page that started the
  // code may drop it, and only that card's own code.
  ipcMain.handle('account:cancelDevice', (e, userCode: unknown) => {
    if (typeof userCode !== 'string' || e.sender !== devicePoll.owner()) return { ok: false };
    const dropped = devicePoll.cancel(userCode);
    if (dropped) console.info('[auth] device sign-in cancelled: the card closed');
    return { ok: dropped };
  });
  ipcMain.handle('account:openDeviceAuth', async () => {
    const verificationUrl = devicePoll.verificationUrl();
    if (!verificationUrl) return { ok: false, error: 'Start sign-in again to create a fresh link.' };
    try {
      await shell.openExternal(verificationUrl);
      console.info('[auth] reopened device verification browser');
      return { ok: true };
    } catch {
      console.warn('[auth] could not reopen device verification browser');
      return { ok: false, error: 'Could not open your browser. Copy the link and open it yourself.' };
    }
  });
  ipcMain.handle('account:signOut', async () => {
    const token = store().token();
    let warning: string | undefined;
    if (token) {
      try {
        await revokeSession(token);
      } catch (err) {
        warning = err instanceof Error ? err.message : 'The remote session could not be revoked.';
      }
    }
    try {
      store().signOut();
      invalidateAppUsage();
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : 'Local sign-out could not be saved.', warning };
    }
    return { ok: true, warning };
  });
  ipcMain.handle('account:delete', async () => {
    const result = await deleteAccountAndLocalData(() => {
      const panel = currentWidget();
      if (panel && !panel.isDestroyed()) panel.close();
      clearPanelSessions();
      lastWorkingBrief = null;
    });
    if (result.ok) invalidateAppUsage();
    return result;
  });
});

app.on('browser-window-focus', () => void flush());
app.on('activate', () => {
  // Dock / Cmd-Tab selection — bring the home window back.
  if (hasSingleInstanceLock) openCompanion();
});
app.on('will-quit', () => {
  stopSync();
  globalShortcut.unregisterAll();
});
app.on('window-all-closed', () => {
  /* keep the agent alive — tray + dock stay until Quit */
});
