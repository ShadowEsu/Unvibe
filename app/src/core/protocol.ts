/**
 * Wire contract with the Unvibe backend (web/src/ai/protocol.ts mirrors this).
 * Source of truth moved here from extension/src/protocol.ts at the desktop pivot;
 * adds the 5-level scale ('new' … 'expert').
 */

export type ReviewScope = 'selection' | 'file' | 'diff' | 'project';
export type ExplanationLevel = 'new' | 'beginner' | 'intermediate' | 'advanced' | 'expert';
/** The learning intent for a comprehension card. It affects the generated question, not the code sent. */
export type QuizMode = 'quick-check' | 'recall' | 'scenario';

export interface DiffHunk {
  file: string;
  oldStart: number;
  oldLines: number;
  newStart: number;
  newLines: number;
  lines: string[];
  /** From git's `new file mode` / `deleted file mode` header lines (an untracked file is `added`); absent for an edit. */
  change?: 'added' | 'removed';
}

export interface ReviewContext {
  language: string;
  primaryFile?: string;
  projectStructure: string[];
  imports: string[];
  code?: string;
  enclosing?: string;
  diffHunks?: DiffHunk[];
  selection?: { file: string; startLine: number; endLine: number };
  truncated?: boolean;
}

export interface ReviewRequestPayload {
  scope: ReviewScope;
  level: ExplanationLevel;
  context: ReviewContext;
  question?: string;
  variant?: 'default' | 'different';
  /** 'short': 2 to 4 plain sentences (the default for a selection). 'full': the full depth ("More detail"). */
  detail?: 'short' | 'full';
  /** With detail 'full' after a short answer: that answer, so the detail goes on from it without repeating it. */
  shortAnswer?: string;
  quizMode?: QuizMode;
  /** Auto mode (ledger 646): end the short selection explanation with a "Suggested fixes" section. Only `true` turns it on. */
  suggestFixes?: boolean;
  /**
   * Select anywhere and auto mode (ledger 655): the short selection explanation is 3 to 5 "- " points. With detail
   * 'full' and the points as `shortAnswer`, "More detail" opens with the 2 to 4 sentences they replaced. Only `true` turns it on.
   */
  points?: boolean;
  /**
   * v8 grouped answer (ledger 691), sent with `points: true`: a summary line, a "Risk:" line, then "## What it does" and
   * the other groups of "- L3 …" bullets. Servers without it ignore the flag and send plain "- " points; the app draws both.
   */
  grouped?: boolean;
}

/**
 * Server -> app streaming events (one JSON object per SSE `data:` line).
 * This is the WIRE format from the backend. The app also generates local
 * events (consent, blocked, status, question, graded) — those are defined
 * in WidgetEvent (review.ts) and are never part of the SSE stream.
 */
export type StreamEvent =
  | { type: 'token'; text: string }
  | { type: 'done'; model: string; mock: boolean }
  | { type: 'error'; message: string };

/** A single multiple-choice comprehension question (non-streaming). answerIndex/rationale
 * are held in the main process and never sent to the widget renderer until after grading. */
export interface ComprehensionQuestion {
  question: string;
  options: string[];
  answerIndex: number;
  rationale: string;
  concept: string;
  conceptLabel: string;
}
