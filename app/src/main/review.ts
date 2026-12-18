/**
 * Review pipeline (main process — the only place with network access).
 * capture → build context → local secret filter → (consent) → stream → record → sync.
 */
import { net, type BrowserWindow } from 'electron';
import { scanReviewPayload, hasBlocking, type SecretFinding } from '../core/secretFilter';
import { SseParser } from '../core/sse';
import { explanationFailure, serviceMessage } from '../core/serviceError';
import { guessLanguage } from '../core/language';
import type { ExplanationLevel, QuizMode, ReviewRequestPayload } from '../core/protocol';
import { localDayKey, type LocalEvent } from '../core/learning';
import { fetchQuestion, PlanLimitError, postReview } from './backend';
import { store } from './store';

/** Longest wait for the first words of an explanation. */
const FIRST_TOKEN_MS = 30_000;
/** Longest silence allowed once words are streaming. */
const STREAM_IDLE_MS = 30_000;
import { flush } from './sync';
import { cachedAppUsage, refreshAppUsage } from './usage';
import { settings } from './settings';
import { readAiKey } from './aiKey';
import { buildLocalSystemPrompt, buildLocalUserPrompt, estimateCost, streamLocalAi } from './localAi';
import { buildSelectionPayload, sendNearbyFiles, type ReviewMode } from './contextBuilder';
import { isProPlan } from '../core/plan';
import { raiseLimitPause } from './windows';
import { pulseBar } from './notify';
import { knowledgeStore } from './knowledgeStore';
import { noteOwnCodeExplained } from './ownCodeStep';
import { productEvent } from '../core/productEvents';
import { CONSENT_PROVIDERS, ConsentRequiredError, type ConsentProvider } from '../core/consent';
import { codeConsented } from './consentStore';
import { providerInUse } from './consent';
import type { ConfirmReason } from './selection';

export type WidgetEvent =
  /**
   * `consentProvider`: ask first, for this provider (the person hasn't agreed to sending code to it);
   * `confirm`: a link started this review, or (Linux) the shortcut read the last highlight, which may be
   * stale; Explain must be pressed before anything is sent. `confirmFrom` says which, for the sheet's wording.
   */
  | { type: 'init'; hasCode: boolean; sourceApp?: string | null; file?: string; lines?: number; language?: string; preview?: string; autoStart?: boolean; consentProvider?: ConsentProvider; confirm?: boolean; confirmFrom?: ConfirmReason; providerName: string; mode?: string; level: ExplanationLevel }
  /** The person hasn't agreed to sending their code to this provider: the panel asks first. */
  | { type: 'consentNeeded'; provider: ConsentProvider }
  /**
   * `part: 'detail'`: about a "More detail" run, shown under the short answer; the answer itself stays.
   * `short`: the answer on its way is the short default (its "Not sure:" line shows in the quiet style).
   * `level`: the depth a new explanation runs at, so the panel's depth control shows the one main is running (a press
   * main dropped while another explanation ran must not stay selected).
   */
  | { type: 'status'; message: string; resetQuiz?: boolean; part?: 'detail'; short?: boolean; level?: ExplanationLevel }
  | { type: 'consent'; findings: SecretFinding[] }
  | { type: 'blocked'; findings: SecretFinding[] }
  | { type: 'token'; text: string; part?: 'detail' }
  /** `short`: the answer was the short default, so the panel offers "More detail". */
  | { type: 'done'; model: string; mock: boolean; part?: 'detail'; short?: boolean }
  | { type: 'error'; message: string; code?: string; upgradePath?: string; part?: 'detail' }
  | { type: 'cancelled' }
  | { type: 'question'; question: string; options: string[]; conceptLabel: string; index: number; total: number; mode: QuizMode }
  | { type: 'graded'; correct: boolean; answerIndex: number; rationale: string; hasMissed: boolean }
  | { type: 'usage'; used: number; limit: number; remaining: number; resetsAt: string; plan: string }
  | { type: 'understood' }
  /** The current lesson was saved or unsaved from the Saved tab: Explain's Save chip follows. */
  | { type: 'pinned'; pinned: boolean }
  /** Test me could not get a question; the panel keeps the explanation and offers to ask again. */
  | { type: 'quizError'; message: string };

export interface ReviewSession {
  reviewId: string;
  code: string | null;
  sourceApp: string | null;
  abort: AbortController | null;
  recorded: boolean;
  level: ExplanationLevel;
  /** Accumulated streamed explanation for local history (on-device only). */
  explanationText?: string;
  /** The finished short answer, kept for "More detail" (which sends it back so the detail goes on from it). */
  shortText?: string;
  /** The "More detail" text streamed under the short answer. */
  detailText?: string;
  /**
   * Trial builds' local selected-code credit for this capture (REG-83): 'held' once taken, 'returned' after a
   * refused or failed explanation gave it back (the next attempt takes it again). Unset once an explanation
   * arrives, and in builds that don't count credits.
   */
  selectionCredit?: 'held' | 'returned';
  /** Prevents a pulse event for every streamed token. */
  islandStreaming?: boolean;
  /** Auto mode started this capture (ledger 646): its explanation asks for the "Suggested fixes" section. */
  suggestFixes?: boolean;
  /**
   * Select anywhere or auto mode started this capture (ledger 655): its explanations ask for dot points, and its "More
   * detail" sends them back with the flag. Never on a follow-up.
   */
  points?: boolean;
  payload?: ReviewRequestPayload;
  file?: string;
  project?: string;
  sourceFilePath?: string;
  /** Raw file text for memory baselines — never the display blob for diffs/compares. */
  snapshotText?: string;
  mode?: ReviewMode;
  pendingAnswer?: { answerIndex: number; concept: string; conceptLabel: string; rationale: string };
  /** Per-explanation progress, kept in main so renderer clicks cannot choose angles or exceed three. */
  comprehension?: { asked: number; hasMissed: boolean; understood: boolean; loading: boolean };
  /** True while the session holds the built-in first-run sample rather than the user's own code. */
  isSample?: () => boolean;
  /**
   * True when an `unvibe://review` link captured this code: any web page can open that link, so
   * nothing is sent until the person presses Explain in the panel (Security 10-22 LOW #8).
   */
  awaitingConfirm?: boolean;
  /** What is waiting: a link's clipboard text, or Linux's last highlight (PRIMARY can be stale). */
  confirmFrom?: ConfirmReason;
  /** The panel asks about secret-check findings and waits for the person: auto mode never replaces it (SHOULD-384b). */
  secretQuestion?: boolean;
  onRecorded?: () => void;
  onUnderstood?: () => void;
  /** store().wipeGeneration() when the latest run started: a run that outlives a wipe records nothing. */
  wipeGeneration?: number;
}

export interface RequestOpts {
  level: ExplanationLevel;
  question?: string;
  variant?: 'default' | 'different';
  /** "More detail" on the short answer: the full depth, streamed under it. */
  moreDetail?: boolean;
  consented?: boolean;
}

function send(win: BrowserWindow, session: ReviewSession, ev: object): void {
  if (!win.isDestroyed()) {
    win.webContents.send('review:event', ev);
  }
  const typed = ev as { type?: string; message?: string };
  if (typed.type === 'status') pulseBar({ phase: 'thinking', label: 'Thinking' });
  else if (typed.type === 'token' && !session.islandStreaming) {
    session.islandStreaming = true;
    pulseBar({ phase: 'generating', label: 'Generating' });
  }
  else if (typed.type === 'done') pulseBar({ phase: 'finalizing', label: 'Finalizing' });
  else if (typed.type === 'understood') pulseBar({ phase: 'understood', label: 'Understood' });
  else if (typed.type === 'error') {
    const offline = /could not reach|network|offline|connection/i.test(typed.message ?? '');
    pulseBar({ phase: offline ? 'offline' : 'error', label: offline ? 'Offline' : 'Issue' });
  }
  else if (typed.type === 'blocked') pulseBar({ phase: 'error', label: 'Blocked' });
  else if (typed.type === 'cancelled') pulseBar({ phase: 'idle', label: 'Ready' });
}

/**
 * Stop: the request is dropped and the panel told, through `send`, so the Island leaves its working word for Ready
 * (it used to keep saying "Writing" while the panel stayed open; polish backlog P3).
 */
export function cancelReview(win: BrowserWindow, session: ReviewSession): void {
  session.abort?.abort();
  send(win, session, { type: 'cancelled' });
}

async function ensurePayload(session: ReviewSession, opts: RequestOpts): Promise<ReviewRequestPayload> {
  if (session.payload) {
    return {
      ...session.payload,
      level: opts.level,
      question: opts.question ?? session.payload.question,
      variant: opts.variant ?? session.payload.variant ?? 'default',
    };
  }
  const code = session.code;
  if (!code) throw new Error('No code captured.');
  const usage = await cachedAppUsage();
  const sample = session.isSample?.() === true;
  const built = await buildSelectionPayload({
    code,
    level: opts.level,
    filePath: session.sourceFilePath,
    question: opts.question,
    variant: opts.variant,
    // The sample is Unvibe's own code: no project name or nearby files of the person's go with it.
    noRepo: sample,
    withNearby: !sample && sendNearbyFiles(usage.plan),
  });
  session.payload = built.payload;
  session.file = built.file ?? session.file;
  session.project = built.project ?? session.project;
  session.sourceFilePath = built.sourceFilePath ?? session.sourceFilePath;
  session.snapshotText = built.snapshotText ?? session.snapshotText;
  session.mode = built.mode;
  return built.payload;
}

export function applyBuiltReview(session: ReviewSession, built: {
  payload: ReviewRequestPayload;
  displayCode: string;
  file?: string;
  project?: string;
  sourceFilePath?: string;
  snapshotText?: string;
  mode: ReviewMode;
}): void {
  session.code = built.displayCode;
  session.payload = built.payload;
  session.file = built.file;
  session.project = built.project;
  session.sourceFilePath = built.sourceFilePath;
  session.snapshotText = built.snapshotText;
  session.mode = built.mode;
  session.level = built.payload.level;
  session.recorded = false;
  session.comprehension = undefined;
  session.pendingAnswer = undefined;
  // Built from something the person picked (a file, a brief, a Study lesson), not a link capture.
  session.awaitingConfirm = false;
}

function persistUnderstoodSnapshot(session: ReviewSession): void {
  if (!session.file || !session.snapshotText) return;
  if (session.mode === 'diff' || session.mode === 'brief') return;
  store().saveFileSnapshot(session.file, session.project, session.snapshotText.slice(0, 12_000));
}

/** True once the store was wiped (account deletion, Erase everything) after this session's latest run started. */
function wipedSinceRun(session: ReviewSession): boolean {
  return session.wipeGeneration !== undefined && session.wipeGeneration !== store().wipeGeneration();
}

/**
 * Mark the current review understood (Got it) and refresh the file memory baseline when safe. On a
 * panel that outlived a wipe nothing is saved: no lesson, outcome or file snapshot.
 */
export function markUnderstood(win: BrowserWindow, session: ReviewSession): void {
  if (wipedSinceRun(session)) return;
  if (!session.recorded) recordReview(win, session, false);
  try {
    store().setOutcome(session.reviewId, 'understood');
    persistUnderstoodSnapshot(session);
  } catch (error) {
    send(win, session, {
      type: 'error',
      message: error instanceof Error ? error.message : 'Could not save that you understood this.',
    });
    return;
  }
  session.onUnderstood?.();
  void flush();
  send(win, session, { type: 'understood' });
}

/**
 * Save (overlay B): pins this explanation's lesson to Saved, or unpins it. Every finished explanation is already
 * saved to Recent; a lesson not yet saved (or a panel that outlived a wipe) is saved first. Local only.
 */
export function pinLesson(win: BrowserWindow, session: ReviewSession, pinned: boolean): boolean {
  if (wipedSinceRun(session)) return false;
  if (!session.recorded && !recordReview(win, session, false)) return false;
  try {
    return store().setPinned(session.reviewId, pinned);
  } catch (error) {
    send(win, session, {
      type: 'error',
      message: error instanceof Error ? error.message : 'The explanation could not be saved locally.',
    });
    return false;
  }
}

export function initWidget(
  win: BrowserWindow,
  session: ReviewSession,
  opts?: { autoStart?: boolean },
): void {
  const code = session.code;
  // Asked when the panel opens, before anything can be sent; an empty panel asks too, so a
  // shortcut or link that captured nothing still shows what Unvibe would do (Security CC-4, CC-5).
  const consentProvider = consentNeededFor(session);
  send(win, session, {
    type: 'init',
    hasCode: code !== null,
    sourceApp: session.sourceApp,
    file: session.file,
    lines: code ? code.split('\n').length : 0,
    language: code ? guessLanguage(code) : undefined,
    // Renderer-local only. The preview never leaves this process and is not persisted here. It is the whole selection
    // up to the same 40,000-character cap the lesson keeps, so the panel's "Show all N lines" shows all of it.
    preview: code ? code.slice(0, 40_000) : undefined,
    autoStart: Boolean(opts?.autoStart && code && !session.awaitingConfirm) && !consentProvider,
    ...(consentProvider ? { consentProvider } : {}),
    providerName: CONSENT_PROVIDERS[providerInUse()],
    confirm: Boolean(session.awaitingConfirm && code),
    ...(session.awaitingConfirm && code && session.confirmFrom ? { confirmFrom: session.confirmFrom } : {}),
    mode: session.mode,
    // The panel's depth row and every re-request it sends start from the session depth (the user's default).
    level: session.level,
  });
}

/**
 * The provider this run would send to, when the person hasn't agreed to sending code there; null
 * when it may go. The built-in sample is exempt while nothing of the person's is added (a typed
 * question is theirs). `remaining` lets the automatic switch to an own key count.
 */
function consentNeededFor(session: ReviewSession, remaining?: number, question?: string): ConsentProvider | null {
  if (session.isSample?.() && !question) return null;
  const provider = providerInUse(remaining);
  return codeConsented(provider) ? null : provider;
}

function askConsent(win: BrowserWindow, session: ReviewSession, provider: ConsentProvider): void {
  send(win, session, { type: 'consentNeeded', provider });
  pulseBar({ phase: 'idle', label: 'Ready' });
}

function appendExplanation(session: ReviewSession, text: string): void {
  session.explanationText = (session.explanationText ?? '') + text;
}

/**
 * Saves the finished run as the lesson. A follow-up answer is shown in the panel but never replaces
 * the saved explanation of the code (its first run still records the lesson, so nothing is lost).
 * A run that started before the store was wiped (account deletion, Erase everything) saves nothing.
 */
function recordReview(win: BrowserWindow, session: ReviewSession, followUp: boolean): boolean {
  if (!session.code) return false;
  if (wipedSinceRun(session)) return false;
  const explanation = session.explanationText?.trim() || undefined;
  if (session.recorded) {
    if (followUp) return true;
    try {
      store().updateLesson(session.reviewId, {
        code: session.code,
        explanation,
        level: session.level,
      });
    } catch (error) {
      send(win, session, {
        type: 'error',
        message: error instanceof Error ? error.message : 'The explanation could not be saved locally.',
      });
      return false;
    }
    return true;
  }
  session.recorded = true;
  const now = new Date();
  const ev: LocalEvent = {
    id: session.reviewId,
    ts: now.toISOString(),
    eventType: 'explanation_completed',
    localDate: localDayKey(now),
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
    scope: session.payload?.scope ?? 'selection',
    level: session.level,
    outcome: 'reviewed',
    lines: session.code.split('\n').length,
    language: guessLanguage(session.code),
    sourceApp: session.sourceApp ?? undefined,
    file: session.file,
    project: session.project,
    code: session.code.slice(0, 40_000),
    explanation: explanation?.slice(0, 60_000),
    ...(session.isSample?.() ? { sample: true as const } : {}),
  };
  try {
    store().recordReview(ev);
  } catch (error) {
    session.recorded = false;
    send(win, session, {
      type: 'error',
      message: error instanceof Error ? error.message : 'The explanation could not be saved locally.',
    });
    return false;
  }
  // Every explanation path saves here, so the companion's own-code step ends after whichever came first.
  if (!ev.sample) noteOwnCodeExplained();
  try {
    if (explanation && session.file) {
      knowledgeStore().upsert({
        objectType: session.mode === 'brief' ? 'change_brief' : 'file',
        objectId: `${session.project ?? 'local'}:${session.file}:${session.reviewId}`,
        title: session.file,
        summary: explanation.slice(0, 240),
        body: explanation,
        sourceType: 'review',
        sourceRefs: [session.file],
        visibility: 'PRIVATE',
        verificationStatus: 'AI_GENERATED',
        code: session.snapshotText ?? session.code ?? explanation,
        repositoryId: session.project,
        file: session.file,
      });
      productEvent('knowledge_saved');
    }
    productEvent('explanation_completed');
  } catch {
    /* learning already saved */
  }
  session.onRecorded?.();
  void flush();
  return true;
}

/**
 * The request for this run: a selection explanation is short by default (2 to 4 sentences); "More
 * detail" asks for the full depth and sends the short answer back so the detail goes on from it;
 * follow-up questions and the other scopes are full, as before.
 */
export function withDetail(payload: ReviewRequestPayload, detailRun: boolean, shortText: string | undefined): ReviewRequestPayload {
  if (detailRun && shortText) return { ...payload, question: undefined, variant: 'default', detail: 'full', shortAnswer: shortText };
  if (!payload.question && payload.scope === 'selection') return { ...payload, detail: 'short', shortAnswer: undefined };
  return { ...payload, detail: 'full', shortAnswer: undefined };
}

/**
 * An auto-mode capture's own explanation asks for Suggested fixes; follow-ups and More detail never do. The built
 * payload (kept on the session for follow-ups) never carries the flag itself: it's added per run.
 */
export function withFixes(payload: ReviewRequestPayload, fixes: boolean): ReviewRequestPayload {
  return fixes ? { ...payload, suggestFixes: true } : payload;
}

/**
 * How a run ended, for the selection credit: 'explained' (it was used), 'failed' (refused or broken, with
 * no explanation: it goes back), 'waiting' (paused for the person or replaced by a newer run: kept).
 */
type RunOutcome = 'explained' | 'failed' | 'waiting';

const SELECTION_CREDITS_USED_UP = (limit: number) =>
  `Your 30-day beta includes ${limit} selected-code prompts. Your saved learning is still available.`;

/** Explanations running now, from the start of a run to its end (streamed, refused, failed or replaced). */
let runsInFlight = 0;

/** Whether an explanation is being fetched: auto mode never starts or cancels one then (ledger 646). */
export function explanationInFlight(): boolean {
  return runsInFlight > 0;
}

/** New explanations still running, per panel session, whoever started them (the panel, ⌃U, a held capture, Study, the sample). */
const explaining = new WeakMap<ReviewSession, number>();

/** A question or More detail goes on from the answer; anything else asks for a new explanation. */
const newExplanation = (opts: RequestOpts) => !opts.question && !opts.moreDetail;

/**
 * Whether the panel's request would start a second new explanation while one is still running. A double press on
 * Explain or Retry lands before the panel hears back. The second would abort the first after the service had already
 * counted it, so the person would pay twice for one answer (Security, 0.1.55). A question or More detail passes: the
 * panel allows one of those at a time itself. A new capture doesn't ask here; it starts over.
 */
export function panelRequestBusy(session: ReviewSession, opts: RequestOpts): boolean {
  return newExplanation(opts) && (explaining.get(session) ?? 0) > 0;
}

export async function runReview(win: BrowserWindow, session: ReviewSession, opts: RequestOpts): Promise<void> {
  runsInFlight += 1;
  try {
    await runSessionReview(win, session, opts);
  } finally {
    runsInFlight -= 1;
  }
}

async function runSessionReview(win: BrowserWindow, session: ReviewSession, opts: RequestOpts): Promise<void> {
  if (!newExplanation(opts)) return runReviewOnce(win, session, opts);
  explaining.set(session, (explaining.get(session) ?? 0) + 1);
  try {
    await runReviewOnce(win, session, opts);
  } finally {
    const left = (explaining.get(session) ?? 1) - 1;
    if (left > 0) explaining.set(session, left);
    else explaining.delete(session);
  }
}

async function runReviewOnce(win: BrowserWindow, session: ReviewSession, opts: RequestOpts): Promise<void> {
  // "More detail" goes on from the short answer this panel already has; anything else is a new answer.
  const detailRun = Boolean(opts.moreDetail) && !opts.question && Boolean(session.shortText?.trim());
  // Only a new explanation of the selection uses its credit; follow-ups and More detail never do.
  const creditRun = !opts.question && !detailRun && session.selectionCredit !== undefined && !session.awaitingConfirm;
  if (creditRun && session.selectionCredit === 'returned') {
    if (!store().consumeBetaSelectedCodePrompt().ok) {
      send(win, session, { type: 'error', message: SELECTION_CREDITS_USED_UP(store().betaSelectedCodeUsage().limit) });
      return;
    }
    session.selectionCredit = 'held';
  }
  const outcome = await explain(win, session, opts, detailRun);
  if (!creditRun) return;
  if (outcome === 'explained') session.selectionCredit = undefined;
  else if (outcome === 'failed' && session.selectionCredit === 'held') {
    // REG-83: the explanation this credit paid for never came (AI paused, a 5xx, offline...), so it goes back.
    store().refundBetaSelectedCodePrompt();
    session.selectionCredit = 'returned';
  }
}

async function explain(win: BrowserWindow, session: ReviewSession, opts: RequestOpts, detailRun: boolean): Promise<RunOutcome> {
  // Fails closed: link-captured code is only sent after Explain (widget:request clears the flag first).
  if (session.awaitingConfirm) return 'waiting';
  // Events about a "More detail" run carry part 'detail', so the panel keeps the short answer above it.
  const tag = detailRun ? { part: 'detail' as const } : {};
  session.secretQuestion = false;
  // Fails closed: nothing of the person's is sent before they agree; the panel shows the form.
  const before = consentNeededFor(session, undefined, opts.question);
  if (before) {
    askConsent(win, session, before);
    return 'waiting';
  }
  if (!session.code && !session.payload) {
    send(win, session, { type: 'error', message: 'No code captured.', ...tag });
    return 'failed';
  }
  session.level = opts.level;
  if (!opts.question && !detailRun) {
    session.comprehension = undefined;
    session.pendingAnswer = undefined;
  }
  if (detailRun) {
    session.detailText = '';
  } else {
    session.explanationText = '';
    session.shortText = undefined;
    session.detailText = undefined;
  }
  session.islandStreaming = false;
  // A lesson this panel saved before a wipe went with it: this run saves a new one.
  if (wipedSinceRun(session)) session.recorded = false;
  session.wipeGeneration = store().wipeGeneration();
  pulseBar({ phase: 'contextualizing', label: 'Contextualizing' });

  const usageEarly = await cachedAppUsage();
  // With the free allowance used up, a saved key takes over: that provider needs its own agreement.
  const switched = consentNeededFor(session, usageEarly.remaining, opts.question);
  if (switched) {
    askConsent(win, session, switched);
    return 'waiting';
  }
  if (opts.level === 'expert' && !isProPlan(usageEarly.plan)) {
    send(win, session, {
      type: 'error',
      code: 'pro_required',
      upgradePath: '/plan',
      message: 'Expert explanations are included with Unvibe Pro.',
      ...tag,
    });
    return 'failed';
  }

  let payload: ReviewRequestPayload;
  try {
    const built = withFixes(withDetail(await ensurePayload(session, opts), detailRun, session.shortText), Boolean(session.suggestFixes) && !opts.question && !detailRun);
    // v8 (ledger 691): the short answer asks for the grouped format too; a server without it sends plain points.
    payload = session.points && !opts.question ? { ...built, points: true, ...(detailRun ? {} : { grouped: true }) } : built;
  } catch (err) {
    send(win, session, { type: 'error', message: err instanceof Error ? err.message : 'Could not build review context.', ...tag });
    return 'failed';
  }
  const shortRun = payload.detail === 'short';
  const take = (text: string): void => {
    if (detailRun) session.detailText = (session.detailText ?? '') + text;
    else appendExplanation(session, text);
  };
  // A finished "More detail" run saves the short answer and the detail together as the lesson.
  const save = (): boolean => {
    if (!detailRun) return recordReview(win, session, Boolean(opts.question));
    session.explanationText = `${session.shortText ?? ''}\n\n${session.detailText ?? ''}`.trim();
    return recordReview(win, session, false);
  };

  pulseBar({ phase: 'analyzing', label: 'Analyzing' });
  const findings = scanReviewPayload(payload);
  if (hasBlocking(findings)) {
    send(win, session, { type: 'blocked', findings });
    return 'failed';
  }
  if (findings.length > 0 && !opts.consented) {
    send(win, session, { type: 'consent', findings });
    session.secretQuestion = true;
    pulseBar({ phase: 'idle', label: 'Ready' });
    return 'waiting';
  }

  session.abort?.abort();
  const abort = new AbortController();
  session.abort = abort;
  let timedOut = false;
  // Wait up to FIRST_TOKEN_MS for the first words, then only fail if the stream goes quiet.
  // A long answer that keeps streaming is never cut off.
  let watchdog = setTimeout(() => { timedOut = true; abort.abort(); }, FIRST_TOKEN_MS);
  const stillStreaming = () => {
    clearTimeout(watchdog);
    watchdog = setTimeout(() => { timedOut = true; abort.abort(); }, STREAM_IDLE_MS);
  };

  send(win, session, { type: 'status', message: 'thinking', resetQuiz: !opts.question && !detailRun, short: shortRun, ...(!opts.question && !detailRun ? { level: opts.level } : {}), ...tag });
  try {
    const token = store().token();
    const usage = await cachedAppUsage();
    send(win, session, {
      type: 'usage',
      used: usage.used,
      limit: usage.limit,
      remaining: usage.remaining,
      resetsAt: usage.resetsAt,
      plan: usage.plan,
    });

    const prefs = settings().all();
    const localKey = readAiKey();
    const wantLocal = Boolean(localKey) && (prefs.useOwnAi || usage.remaining <= 0);
    if (usage.remaining <= 0 && !localKey) {
      const resets = new Date(usage.resetsAt).toLocaleDateString(undefined, { month: 'long', day: 'numeric' });
      const planName = usage.plan === 'pro' ? 'Pro' : usage.plan === 'teams' ? 'Teams' : 'Free';
      send(win, session, {
        type: 'error',
        code: 'plan_limit_reached',
        upgradePath: '/plan',
        message: `You have reached your ${usage.plan === 'trial' ? '30-day' : 'monthly'} ${planName} explanation limit (${usage.limit}). ${usage.plan === 'trial' ? 'Free explanations on this computer end' : 'Resets'} on ${resets}. Add your own API key in Settings → AI. Pro unlocks free when you sign in and share feedback.`,
        ...tag,
      });
      raiseLimitPause(win);
      return 'failed';
    }

    if (wantLocal && localKey) {
      const lines = (payload.context.code ?? '').split('\n').length;
      const cost = estimateCost(prefs.aiProvider, opts.level, lines);
      send(win, session, { type: 'status', message: `your AI · ${cost.label} · ${session.mode ?? 'selection'}`, ...tag });
      try {
        const model = await streamLocalAi({
          provider: prefs.aiProvider,
          apiKey: localKey,
          system: buildLocalSystemPrompt(payload),
          user: buildLocalUserPrompt(payload),
          onToken: (text) => {
            stillStreaming();
            take(text);
            send(win, session, { type: 'token', text, ...tag });
          },
          signal: abort.signal,
        });
        if (shortRun) session.shortText = session.explanationText;
        send(win, session, { type: 'done', model, mock: false, short: shortRun, ...tag });
        if (save()) pulseBar({ phase: 'ready', label: 'Ready' });
        void refreshAppUsage().then((next) => {
          send(win, session, {
            type: 'usage',
            used: next.used,
            limit: next.limit,
            remaining: next.remaining,
            resetsAt: next.resetsAt,
            plan: next.plan,
          });
          if (next.remaining <= 0) raiseLimitPause(win);
        }).catch(() => undefined);
        return 'explained';
      } catch (err) {
        if (err instanceof ConsentRequiredError) {
          askConsent(win, session, err.provider);
          return 'waiting';
        }
        if (abort.signal.aborted) {
          if (timedOut) send(win, session, { type: 'error', message: 'The explanation took too long. Please try again.', ...tag });
          return timedOut ? 'failed' : 'waiting';
        }
        send(win, session, {
          type: 'error',
          message: err instanceof Error ? err.message : 'Your local AI provider could not complete that request.',
          ...tag,
        });
        return 'failed';
      }
    }

    const res = await postReview(payload, token, abort.signal);
    if (!res.ok || !res.body) {
      const body = (await res.json().catch(() => ({}))) as {
        error?: string; message?: string; upgradePath?: string;
        usage?: { used: number; limit: number; remaining: number; resetsAt: string };
      };
      if (body.usage) {
        send(win, session, {
          type: 'usage',
          used: body.usage.used,
          limit: body.usage.limit,
          remaining: body.usage.remaining,
          resetsAt: body.usage.resetsAt,
          plan: usage.plan,
        });
        if (body.usage.remaining <= 0) raiseLimitPause(win);
      }
      const failure = explanationFailure(res.status, body);
      send(win, session, {
        type: 'error',
        message: failure.message,
        // 402 pro_required opens the Pro upgrade panel; only a used-up allowance is plan_limit_reached.
        code: failure.proRequired ? 'pro_required' : failure.planLimit ? 'plan_limit_reached' : undefined,
        upgradePath: body.upgradePath ?? (failure.planLimit || failure.proRequired ? '/plan' : undefined),
        ...tag,
      });
      return 'failed';
    }
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    const parser = new SseParser();
    let completed = false;
    // The service's own error (for example "AI features are paused for maintenance") ends the stream
    // without a done; it is the message the person sees, not the generic cut-off notice below.
    let serviceErrored = false;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      stillStreaming();
      for (const ev of parser.feed(decoder.decode(value, { stream: true }))) {
        // The service streams only token, done and error (web/app/api/v1/reviews/route.ts). Each is
        // rebuilt from the checked fields the panel reads, so nothing else the service sends reaches
        // it; any other type is dropped (init, usage, consent and the rest come from the app).
        if (ev.type === 'token') {
          if (typeof ev.text !== 'string') continue;
          take(ev.text);
          send(win, session, { type: 'token', text: ev.text, ...tag });
        } else if (ev.type === 'error') {
          // The service's error text reaches the panel only as a capped string.
          send(win, session, { type: 'error', message: serviceMessage(ev) || 'The explanation service could not complete that request. Please try again.', ...tag });
          serviceErrored = true;
        } else if (ev.type === 'done') {
          if (shortRun) session.shortText = session.explanationText;
          send(win, session, { type: 'done', model: typeof ev.model === 'string' ? ev.model.slice(0, 80) : undefined, mock: ev.mock === true, short: shortRun, ...tag });
          completed = true;
          if (save()) pulseBar({ phase: 'ready', label: 'Ready' });
          void refreshAppUsage().then((next) => {
            send(win, session, {
              type: 'usage',
              used: next.used,
              limit: next.limit,
              remaining: next.remaining,
              resetsAt: next.resetsAt,
              plan: next.plan,
            });
            if (next.remaining <= 0) raiseLimitPause(win);
          }).catch(() => undefined);
        }
      }
    }
    if (!completed && !serviceErrored) send(win, session, { type: 'error', message: 'The explanation ended before it was complete. Please try again.', ...tag });
    return completed ? 'explained' : 'failed';
  } catch (err) {
    if (err instanceof ConsentRequiredError) {
      askConsent(win, session, err.provider);
      return 'waiting';
    }
    if (abort.signal.aborted) {
      if (timedOut) send(win, session, { type: 'error', message: 'The explanation stopped responding. Check your connection and try again.', ...tag });
      return timedOut ? 'failed' : 'waiting';
    }
    send(win, session, {
      type: 'error',
      message: net.isOnline()
        ? 'Unvibe could not reach its explanation service. Try again in a moment.'
        : 'You appear to be offline. Reconnect to the internet and try again.',
      ...tag,
    });
    void err;
    return 'failed';
  } finally {
    clearTimeout(watchdog);
    if (session.abort === abort) session.abort = null;
  }
}

const QUESTION_MODES: readonly QuizMode[] = ['quick-check', 'scenario', 'recall'];

export async function startComprehension(win: BrowserWindow, session: ReviewSession): Promise<void> {
  // Questions always come from Unvibe's server; the sample's are exempt (fetchQuestion checks again).
  if (!session.isSample?.() && !codeConsented('unvibe')) {
    askConsent(win, session, 'unvibe');
    return;
  }
  if (!session.code && !session.payload) return;
  const progress = session.comprehension ??= { asked: 0, hasMissed: false, understood: false, loading: false };
  if (progress.loading || progress.asked >= QUESTION_MODES.length) return;
  const mode = QUESTION_MODES[progress.asked];
  progress.loading = true;
  session.pendingAnswer = undefined;
  try {
    pulseBar({ phase: 'thinking', label: 'Thinking' });
    const payload = await ensurePayload(session, { level: session.level });
    if (session.comprehension !== progress) return;
    const q = await fetchQuestion({ ...payload, quizMode: mode }, store().token());
    if (session.comprehension !== progress) return;
    progress.asked++;
    session.pendingAnswer = {
      answerIndex: q.answerIndex,
      concept: q.concept,
      conceptLabel: q.conceptLabel,
      rationale: q.rationale,
    };
    send(win, session, {
      type: 'question',
      question: q.question,
      options: q.options,
      conceptLabel: q.conceptLabel,
      index: progress.asked,
      total: QUESTION_MODES.length,
      mode,
    });
    pulseBar({ phase: 'ready', label: 'Ready' });
  } catch (error) {
    if (session.comprehension !== progress) return;
    if (error instanceof ConsentRequiredError) {
      askConsent(win, session, error.provider);
      return;
    }
    send(win, session, { type: 'quizError', message: error instanceof PlanLimitError
      ? error.message
      : 'Could not write a question for this one. Your explanation is still here.' });
  } finally {
    progress.loading = false;
  }
}

export function gradeComprehension(win: BrowserWindow, session: ReviewSession, choice: number): void {
  if (wipedSinceRun(session)) return;
  const a = session.pendingAnswer;
  const progress = session.comprehension;
  if (!a || !progress) return;
  const correct = choice === a.answerIndex;
  const hasMissed = progress.hasMissed || !correct;
  const firstRight = correct && !progress.understood;
  try {
    store().setOutcome(session.reviewId, hasMissed ? 'needs_review' : 'understood', a.concept, a.conceptLabel, new Date());
    if (firstRight) persistUnderstoodSnapshot(session);
  } catch (error) {
    send(win, session, {
      type: 'error',
      message: error instanceof Error ? error.message : 'The check result could not be saved locally.',
    });
    return;
  }
  progress.hasMissed = hasMissed;
  if (firstRight) {
    progress.understood = true;
    session.onUnderstood?.();
  }
  session.pendingAnswer = undefined;
  void flush();
  send(win, session, {
    type: 'graded',
    correct,
    answerIndex: a.answerIndex,
    rationale: a.rationale,
    hasMissed,
  });
}
