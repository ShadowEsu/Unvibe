import { contextBridge, ipcRenderer } from 'electron';
import type { ConsentProvider } from '../core/consent';
import type { BubbleSettings, GhostView } from '../main/bubble';
import type { PmfDraft, PmfTextKey } from '../core/pmf';
import type { ConsentStatus } from '../main/consent';
import type { SavedLesson, SavedRow } from '../main/panelSaved';

type ConsentAnswer = { ok: true; status: ConsentStatus } | { ok: false; error: string };

/** Bridge exposed to sandboxed renderers as window.unvibe. No node, no network. */
const api = {
  // bar + companion
  reviewSelection: () => ipcRenderer.send('bar:review'),
  openCompanion: () => ipcRenderer.send('bar:openCompanion'),
  openSettings: () => ipcRenderer.send('bar:openSettings'),
  companionReview: () => ipcRenderer.send('companion:review'),
  // The start stage left (or never showed): main restores the window chrome it darkened for it (Windows/Linux).
  companionStageDone: () => ipcRenderer.send('companion:stage-done'),
  // The companion drew its first real screen; main shows the window then (#208).
  companionPainted: () => ipcRenderer.send('companion:painted'),
  appInfo: (): Promise<{ version: string; user: string; shortcut: string; sendsSetupProgress: boolean }> => ipcRenderer.invoke('app:info'),
  onBarNotify: (cb: (notice: { text: string; problem: boolean }) => void) => {
    const listener = (_e: Electron.IpcRendererEvent, notice: { text: string; problem: boolean }) =>
      cb({ text: String(notice.text), problem: notice.problem === true });
    ipcRenderer.on('bar:notify', listener);
    return () => ipcRenderer.removeListener('bar:notify', listener);
  },
  onBarPulse: (cb: (pulse: { phase: string; label: string }) => void) => {
    const listener = (_e: Electron.IpcRendererEvent, pulse: { phase: string; label: string }) => cb(pulse);
    ipcRenderer.on('bar:pulse', listener);
    return () => ipcRenderer.removeListener('bar:pulse', listener);
  },
  onBarCollapse: (cb: () => void) => {
    const listener = () => cb();
    ipcRenderer.on('bar:collapse', listener);
    return () => ipcRenderer.removeListener('bar:collapse', listener);
  },
  onBarSettings: (cb: (settings: { barPosition?: string; barSize?: 'small' | 'medium' | 'large'; barHoverPreview?: boolean; barHoverDelayMs?: number; soundEffects?: boolean; soundVolume?: number; soundStyle?: 'soft' | 'pixel'; theme?: 'system' | 'light' | 'dark' }) => void) => {
    const listener = (_e: Electron.IpcRendererEvent, settings: { barPosition?: string; barSize?: 'small' | 'medium' | 'large'; barHoverPreview?: boolean; barHoverDelayMs?: number; soundEffects?: boolean; soundVolume?: number; soundStyle?: 'soft' | 'pixel'; theme?: 'system' | 'light' | 'dark' }) => cb(settings);
    ipcRenderer.on('bar:settings', listener);
    return () => ipcRenderer.removeListener('bar:settings', listener);
  },
  setBarExpanded: (expanded: boolean) => ipcRenderer.send('bar:setExpanded', expanded),
  /** A notice's text is showing (or gone) under the compact Island: the window grows to fit it. */
  setBarNotice: (on: boolean) => ipcRenderer.send('bar:setNotice', on),
  barContextMenu: (state: { hasRecent: boolean }) => ipcRenderer.send('bar:contextMenu', state),
  barSnapshot: () => ipcRenderer.invoke('bar:snapshot'),
  /** The floating Island's card opens upward (main decides from where the Island sits on its screen). */
  barOpensUp: (): Promise<boolean> => ipcRenderer.invoke('bar:opensUp'),
  onBarOpensUp: (cb: (opensUp: boolean) => void) => {
    const listener = (_e: Electron.IpcRendererEvent, opensUp: boolean) => cb(opensUp === true);
    ipcRenderer.on('bar:opensUp', listener);
    return () => ipcRenderer.removeListener('bar:opensUp', listener);
  },
  /** Dragging the floating Island: the pointer's travel since the drag began, in screen pixels. */
  barDragStart: () => ipcRenderer.send('bar:dragStart'),
  barDragMove: (dx: number, dy: number) => ipcRenderer.send('bar:dragMove', dx, dy),
  barDragEnd: () => ipcRenderer.send('bar:dragEnd'),

  // widget review (one panel, one session)
  widgetReady: () => ipcRenderer.send('widget:ready'),
  /** Overlay B: the content's natural height; main fits the window between 360 and 560. */
  fitHeight: (height: number) => ipcRenderer.send('widget:fitHeight', height),
  /** A finished answer's table: how wide it is against the 320 px pane, numbers only (main logs it; Design, 0.1.55). */
  tableFit: (fit: { columns: number; scrollWidth: number; clientWidth: number }) => ipcRenderer.send('widget:tableFit', fit),
  /** Moving the panel by its header: drag (pointer travel since the drag began), arrow keys, double-click to put it back. */
  panelDragStart: () => ipcRenderer.send('widget:dragStart'),
  panelDragMove: (dx: number, dy: number) => ipcRenderer.send('widget:dragMove', dx, dy),
  panelDragEnd: () => ipcRenderer.send('widget:dragEnd'),
  panelNudge: (dx: number, dy: number) => ipcRenderer.send('widget:nudge', dx, dy),
  panelResetPosition: () => ipcRenderer.send('widget:resetPosition'),
  /** Saved tab: pinned lessons, then Recent, from this computer's store. */
  savedLessons: (): Promise<{ pinned: SavedRow[]; recent: SavedRow[] }> => ipcRenderer.invoke('widget:savedLessons'),
  /** One saved lesson's text as stored; never re-reads the file or runs a review. */
  savedLesson: (id: string): Promise<{ ok: true; lesson: SavedLesson } | { ok: false; error: string }> => ipcRenderer.invoke('widget:savedLesson', id),
  /** Save: pins (or unpins) the current explanation's lesson. */
  saveLesson: (pinned: boolean): Promise<{ ok: boolean; pinned?: boolean }> => ipcRenderer.invoke('widget:saveLesson', pinned),
  /** Save/unsave a lesson opened from the Saved tab, by its id. */
  pinSaved: (id: string, pinned: boolean): Promise<{ ok: boolean; pinned?: boolean }> => ipcRenderer.invoke('widget:pinSaved', id, pinned),
  request: (opts: unknown) => ipcRenderer.send('widget:request', opts),
  cancel: () => ipcRenderer.send('widget:cancel'),
  useClipboard: (opts: unknown) => ipcRenderer.send('widget:useClipboard', opts),
  pickFile: (opts?: unknown): Promise<{ ok: boolean; cancelled?: boolean; error?: string }> =>
    ipcRenderer.invoke('widget:pickFile', opts),
  usePaste: (opts: unknown) => ipcRenderer.send('widget:usePaste', opts),
  explainDiff: (opts?: unknown) => ipcRenderer.invoke('review:explainDiff', opts),
  explainCompare: (opts?: unknown) => ipcRenderer.invoke('review:explainCompare', opts),
  buildChangeBrief: (opts?: unknown) => ipcRenderer.invoke('brief:build', opts),
  /** The working-tree brief the user last built in Briefs, or null. Runs no git. */
  lastChangeBrief: () => ipcRenderer.invoke('brief:last'),
  lookupOrigin: () => ipcRenderer.invoke('origin:lookup'),
  listKnowledge: () => ipcRenderer.invoke('knowledge:list'),
  verifyKnowledge: (input: unknown) => ipcRenderer.invoke('knowledge:verify', input),
  refreshKnowledge: (id: string) => ipcRenderer.invoke('knowledge:refresh', id),
  gradeTeachBack: (input: unknown) => ipcRenderer.invoke('teachback:grade', input),
  snoozeLive: (hours: number) => ipcRenderer.invoke('live:snooze', hours),
  pickProjectRoot: () => ipcRenderer.invoke('project:pickRoot'),
  reviewQueue: (limit: number) => ipcRenderer.invoke('learning:queue', limit),
  learningToday: () => ipcRenderer.invoke('learning:today'),
  reopenLearningItem: (item: unknown) => ipcRenderer.invoke('review:reopenItem', item),
  testMe: () => ipcRenderer.send('widget:testMe'),
  answer: (choice: number) => ipcRenderer.send('widget:answer', choice),
  gotIt: () => ipcRenderer.send('widget:gotIt'),
  closeWidget: () => ipcRenderer.send('widget:close'),
  openStudy: () => ipcRenderer.send('widget:openStudy'),
  openPlan: () => ipcRenderer.send('companion:openPlan'),
  openUrl: (url: string) => ipcRenderer.invoke('app:openUrl', url),
  sendFeedback: (input: { rating: number; message: string; email?: string }) => ipcRenderer.invoke('feedback:send', input),
  pmfState: (): Promise<{ show: boolean; draft: PmfDraft }> => ipcRenderer.invoke('pmf:state'),
  pmfSaveDraft: (draft: PmfDraft) => ipcRenderer.send('pmf:draft', draft),
  pmfDismiss: (): Promise<{ ok: boolean; error?: string }> => ipcRenderer.invoke('pmf:dismiss'),
  pmfSend: (draft: PmfDraft): Promise<{ ok: true; installId: string } | { ok: false; error: string; field?: PmfTextKey; retry?: true }> => ipcRenderer.invoke('pmf:send', draft),
  onShowPage: (cb: (page: string) => void) => {
    const listener = (_event: Electron.IpcRendererEvent, page: string) => cb(page);
    ipcRenderer.on('companion:showPage', listener);
    return () => ipcRenderer.removeListener('companion:showPage', listener);
  },
  onReviewEvent: (cb: (ev: unknown) => void) => ipcRenderer.on('review:event', (_e, ev) => cb(ev)),
  /** Fade: main says the panel lost (true) or got back (false) focus; the page animates its own opacity. */
  onPanelAway: (cb: (away: boolean) => void) => ipcRenderer.on('panel:away', (_e, away: unknown) => cb(away === true)),
  /** Settings › Theme, Density or "When I click away" changed. */
  onPanelSettings: (cb: (settings: { theme?: 'system' | 'light' | 'dark'; density?: 'comfortable' | 'compact'; inactiveBehavior?: 'fade' | 'hide' }) => void) =>
    ipcRenderer.on('panel:settings', (_e, settings: { theme?: 'system' | 'light' | 'dark'; density?: 'comfortable' | 'compact'; inactiveBehavior?: 'fade' | 'hide' }) => cb(settings)),

  // learning (companion)
  profile: () => ipcRenderer.invoke('learning:profile'),
  history: (limit: number) => ipcRenderer.invoke('learning:history', limit),
  learningItem: (id: string) => ipcRenderer.invoke('learning:item', id),
  setLearningNote: (input: { id: string; note: string }) => ipcRenderer.invoke('learning:setNote', input),
  forgetLearning: (id: string) => ipcRenderer.invoke('learning:forget', id),
  studyAskStatus: () => ipcRenderer.invoke('study:askStatus'),
  studyAsk: (input: { eventId: string; question: string; messages?: Array<{ role: 'user' | 'assistant'; content: string }> }) => ipcRenderer.invoke('study:ask', input),
  quizStatus: () => ipcRenderer.invoke('quiz:status'),
  quizStart: (input: { eventId: string; mode?: 'quick-check' | 'recall' | 'scenario' }) => ipcRenderer.invoke('quiz:start', input),
  quizAnswer: (input: { eventId: string; choice: number }) => ipcRenderer.invoke('quiz:answer', input),
  chatAsk: (input: { messages?: Array<{ role: 'user' | 'assistant'; content: string }>; question: string; wipeGeneration?: number }) =>
    ipcRenderer.invoke('chat:ask', input),
  chatThreads: () => ipcRenderer.invoke('chat:threads'),
  saveChatThread: (thread: {
    id: string;
    title: string;
    startedAt: string;
    updatedAt: string;
    turns: Array<{ role: 'user' | 'assistant'; content: string; ts: string }>;
  }, wipeGeneration: number) => ipcRenderer.invoke('chat:saveThread', thread, wipeGeneration),
  deleteChatThread: (id: string) => ipcRenderer.invoke('chat:deleteThread', id),
  syncStatus: () => ipcRenderer.invoke('sync:status'),
  retrySync: () => ipcRenderer.invoke('sync:retry'),
  onSyncStatus: (cb: (status: unknown) => void) => ipcRenderer.on('sync:status', (_e, status) => cb(status)),
  /** A saved lesson, outcome, note, sync merge or removal changed what the companion lists. */
  onLearningChanged: (cb: () => void) => {
    const listener = () => cb();
    ipcRenderer.on('learning:changed', listener);
    return () => { ipcRenderer.removeListener('learning:changed', listener); };
  },

  // consent before the user's own code is sent: status, the three-box form, the off switch
  consentStatus: (): Promise<ConsentStatus> => ipcRenderer.invoke('consent:status'),
  consentAgree: (form: { aiSend: boolean; terms: boolean; age18: boolean; provider: ConsentProvider }): Promise<ConsentAnswer> =>
    ipcRenderer.invoke('consent:agree', form),
  consentRevoke: (): Promise<ConsentAnswer> => ipcRenderer.invoke('consent:revoke'),
  /** After Agree in the panel: run the clipboard explain asked for before agreeing, if it is recent. */
  explainAfterConsent: (): Promise<{ explained: boolean }> => ipcRenderer.invoke('consent:explainHeld'),
  // settings
  getSettings: () => ipcRenderer.invoke('settings:get'),
  setSettings: (patch: unknown) => ipcRenderer.invoke('settings:set', patch),
  /** Settings › Activation shortcut started (true) or stopped (false) listening for new keys. */
  setShortcutRecording: (on: boolean) => ipcRenderer.send('settings:recordingShortcut', on),
  integrations: () => ipcRenderer.invoke('integrations:status'),
  installDesktopBridge: (editor: 'cursor' | 'vscode') => ipcRenderer.invoke('integrations:installBridge', editor),
  /**
   * Settings › the Unvibe button, Quick look and auto mode (D5, ledger 646): read, and turn one on or off (main records
   * version and time). `withButton`: auto mode on with the button's line ticked too, while the button is off.
   */
  bubbleSettings: (): Promise<BubbleSettings> => ipcRenderer.invoke('bubble:get'),
  setBubble: (item: 'ghost' | 'preview' | 'auto', on: boolean, withButton = false): Promise<BubbleSettings> => ipcRenderer.invoke('bubble:set', item, on, withButton),
  // the Unvibe button's own window (main ignores these from any other window)
  onGhostView: (cb: (view: GhostView) => void) => ipcRenderer.on('ghost:view', (_e, view: GhostView) => cb(view)),
  ghostHover: (on: boolean) => ipcRenderer.send('ghost:hover', on),
  ghostPress: () => ipcRenderer.send('ghost:press'),
  ghostClose: () => ipcRenderer.send('ghost:close'),
  ghostOpenFull: () => ipcRenderer.send('ghost:openFull'),
  ghostHeight: (height: number) => ipcRenderer.send('ghost:height', height),
  ghostWidth: (width: number) => ipcRenderer.send('ghost:width', width),

  // instant explain panel (680)
  instantReady: () => ipcRenderer.send('instant:ready'),
  instantDismiss: () => ipcRenderer.send('instant:dismiss'),
  instantExpand: () => ipcRenderer.send('instant:expand'),
  instantFitHeight: (height: number) => ipcRenderer.send('instant:fitHeight', height),
  onInstantTheme: (cb: (theme: 'light' | 'dark') => void) => {
    const listener = (_e: Electron.IpcRendererEvent, theme: 'light' | 'dark') => cb(theme);
    ipcRenderer.on('instant:theme', listener);
    return () => ipcRenderer.removeListener('instant:theme', listener);
  },

  // hover card (691)
  hoverCardReady: () => ipcRenderer.send('hoverCard:ready'),
  hoverCardDismiss: () => ipcRenderer.send('hoverCard:dismiss'),
  hoverCardOpen: () => ipcRenderer.send('hoverCard:open'),
  hoverCardSave: (text: string) => ipcRenderer.send('hoverCard:save', text),
  hoverCardFitHeight: (height: number) => ipcRenderer.send('hoverCard:fitHeight', height),
  hoverCardPointerEnter: () => ipcRenderer.send('hoverCard:pointerEnter'),
  hoverCardPointerLeave: () => ipcRenderer.send('hoverCard:pointerLeave'),
  onHoverCardRequestText: (cb: () => void) => {
    const listener = () => cb();
    ipcRenderer.on('hoverCard:requestText', listener);
    return () => ipcRenderer.removeListener('hoverCard:requestText', listener);
  },

  // permissions
  accessibility: () => ipcRenderer.invoke('perms:accessibility'),
  promptAccessibility: () => ipcRenderer.invoke('perms:promptAccessibility'),
  openAccessibility: () => ipcRenderer.invoke('perms:openAccessibility'),
  openDictation: () => ipcRenderer.invoke('perms:openDictation'),
  resetAccessibility: () => ipcRenderer.invoke('perms:resetAccessibility'),
  restartApp: () => ipcRenderer.invoke('app:restart'),
  /** After the Accessibility grant: explain the selection the shortcut could not read. */
  explainAfterGrant: (): Promise<{ explained: boolean }> => ipcRenderer.invoke('perms:explainAfterGrant'),
  /** macOS: why the last shortcut press read nothing, when System Events (Automation) was the cause. */
  captureBlock: (): Promise<'automation_denied' | 'automation_timeout' | 'elevated' | null> => ipcRenderer.invoke('perms:captureBlock'),
  onCaptureBlock: (cb: (block: 'automation_denied' | 'automation_timeout' | 'elevated' | null) => void) => {
    const listener = (_e: Electron.IpcRendererEvent, block: 'automation_denied' | 'automation_timeout' | 'elevated' | null) => cb(block);
    ipcRenderer.on('perms:captureBlock', listener);
    return () => ipcRenderer.removeListener('perms:captureBlock', listener);
  },
  openAutomation: () => ipcRenderer.invoke('perms:openAutomation'),

  // privacy
  openPrivacy: () => ipcRenderer.invoke('app:openPrivacy'),
  reportFeedback: (context: { screen: string; version: string }) => ipcRenderer.invoke('app:reportFeedback', context),

  // onboarding
  completeOnboarding: () => ipcRenderer.invoke('onboarding:complete'),
  /** First run: explain a built-in sample for real, so the first explanation needs no permission. */
  explainSample: () => ipcRenderer.send('onboarding:explainSample'),
  /** First run step 3: explain what is on the clipboard (no Accessibility needed). */
  explainClipboard: () => ipcRenderer.send('onboarding:explainClipboard'),
  answerLevel: (answer: 'too_basic' | 'about_right' | 'too_advanced'): Promise<{ ok: true; level: string } | { ok: false }> => ipcRenderer.invoke('onboarding:levelAnswer', answer),
  /** Optional first-run answer to "Where did you hear about Unvibe?"; fire and forget. */
  answerHeardFrom: (answer: string) => ipcRenderer.send('onboarding:heardFrom', answer),
  /** The first-run sample answer finished; returns an unsubscribe. */
  onSampleDone: (cb: () => void) => {
    const listener = () => cb();
    ipcRenderer.on('onboarding:sampleDone', listener);
    return () => { ipcRenderer.removeListener('onboarding:sampleDone', listener); };
  },
  /** Setup is still open and the user's own code was just explained; returns an unsubscribe. */
  onOwnCodeDone: (cb: () => void) => {
    const listener = () => cb();
    ipcRenderer.on('onboarding:ownCodeDone', listener);
    return () => { ipcRenderer.removeListener('onboarding:ownCodeDone', listener); };
  },
  /** The review panel closed; returns an unsubscribe. */
  onPanelClosed: (cb: () => void) => {
    const listener = () => cb();
    ipcRenderer.on('panel:closed', listener);
    return () => { ipcRenderer.removeListener('panel:closed', listener); };
  },
  onShortcutFired: (cb: () => void) => ipcRenderer.on('shortcut:fired', () => cb()),
  /** Whether this open leads with the paste step, before Today. */
  ownCodeStep: (): Promise<boolean> => ipcRenderer.invoke('ownCode:step'),
  /** The paste step's "Choose a file…": explains the chosen file in the panel. */
  companionPickFile: (): Promise<{ ok: boolean; cancelled?: boolean; error?: string }> => ipcRenderer.invoke('companion:pickFile'),
  /** "Not now": hides the step until the next open. */
  ownCodeNotNow: (): Promise<void> => ipcRenderer.invoke('ownCode:notNow'),
  /** The companion was brought back from minimized, a new open; returns an unsubscribe. */
  onOwnCodeChanged: (cb: () => void) => {
    const listener = () => cb();
    ipcRenderer.on('ownCode:changed', listener);
    return () => { ipcRenderer.removeListener('ownCode:changed', listener); };
  },

  // account
  account: () => ipcRenderer.invoke('account:get'),
  signIn: (email: string) => ipcRenderer.invoke('account:signIn', email),
  signUp: (email: string) => ipcRenderer.invoke('account:signUp', email),
  startDeviceAuth: () => ipcRenderer.invoke('account:startDevice'),
  openDeviceAuth: () => ipcRenderer.invoke('account:openDeviceAuth'),
  /** The sign-in card closed: drop its waiting code (`userCode`), so approving it later signs nobody in. */
  cancelDeviceAuth: (userCode: string) => ipcRenderer.invoke('account:cancelDevice', userCode),
  /** The sign-in card closed while main was still asking the server for its code: open no browser and poll nothing for it. */
  cancelDeviceStart: () => ipcRenderer.invoke('account:cancelDeviceStart'),
  onDeviceAuth: (cb: (result: { ok: boolean; email?: string; name?: string; error?: string }) => void) => {
    const listener = (_e: Electron.IpcRendererEvent, r: { ok: boolean; email?: string; name?: string; error?: string }) => cb(r);
    ipcRenderer.on('account:device', listener);
    return () => { ipcRenderer.removeListener('account:device', listener); };
  },
  /** The browser could not be opened for this sign-in link (it may arrive before or after startDeviceAuth replies). */
  onDeviceBrowserFailed: (cb: (result: { verificationUri: string }) => void) => {
    const listener = (_e: Electron.IpcRendererEvent, r: { verificationUri: string }) => cb(r);
    ipcRenderer.on('account:deviceBrowserFailed', listener);
    return () => { ipcRenderer.removeListener('account:deviceBrowserFailed', listener); };
  },
  signOut: () => ipcRenderer.invoke('account:signOut'),
  deleteAccount: () => ipcRenderer.invoke('account:delete'),

  // plans + usage (network stays in the main process)
  billingOverview: () => ipcRenderer.invoke('billing:overview'),
  /** Public: whether Pro checkout is open right now. */
  billingStatus: (): Promise<{ paymentsOpen: boolean }> => ipcRenderer.invoke('billing:status'),
  usageGet: () => ipcRenderer.invoke('usage:get'),
  giftStatus: () => ipcRenderer.invoke('gift:status'),
  giftClaim: (codeOrLink: string) => ipcRenderer.invoke('gift:claim', codeOrLink) as Promise<{ ok: boolean; monthAdded?: boolean; error?: string }>,
  updateCheck: () => ipcRenderer.invoke('update:check'),
  updateInstall: () => ipcRenderer.invoke('update:install'),
  onUpdateAvailable: (cb: (info: { latest?: string; current: string }) => void) => {
    const listener = (_e: Electron.IpcRendererEvent, info: { latest?: string; current: string }) => cb(info);
    ipcRenderer.on('update:available', listener);
    return () => { ipcRenderer.removeListener('update:available', listener); };
  },
  onUpdateProgress: (cb: (pct: number) => void) => {
    const listener = (_e: Electron.IpcRendererEvent, pct: number) => cb(pct);
    ipcRenderer.on('update:progress', listener);
    return () => { ipcRenderer.removeListener('update:progress', listener); };
  },
  aiKeyStatus: () => ipcRenderer.invoke('ai:keyStatus'),
  aiSetKey: (key: string) => ipcRenderer.invoke('ai:setKey', key),
  aiClearKey: () => ipcRenderer.invoke('ai:clearKey'),
  aiModels: () => ipcRenderer.invoke('ai:models'),
  aiCostOverview: (model?: string) => ipcRenderer.invoke('ai:costOverview', model),
  startBillingCheckout: (input: unknown) => ipcRenderer.invoke('billing:checkout', input),
  openBillingPortal: (workspaceId: string) => ipcRenderer.invoke('billing:portal', workspaceId),
};

contextBridge.exposeInMainWorld('unvibe', api);
export type UnvibeApi = typeof api;
