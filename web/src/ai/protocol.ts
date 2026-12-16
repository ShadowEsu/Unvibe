/**
 * Wire contract — mirror of extension/src/protocol.ts (source of truth). Kept in sync by hand
 * during MVP; a shared package is a post-MVP cleanup.
 */

export type ReviewScope = 'selection' | 'file' | 'diff' | 'project';
export type ExplanationLevel = 'new' | 'beginner' | 'intermediate' | 'advanced' | 'expert';
export type QuizMode = 'quick-check' | 'recall' | 'scenario';

export interface DiffHunk {
  file: string;
  oldStart: number;
  oldLines: number;
  newStart: number;
  newLines: number;
  lines: string[];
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
  /**
   * 'short' (the app's default since 2 Nov): 2 to 4 plain sentences on what a selection does.
   * 'full', or absent (apps before then): today's full-depth explanation.
   */
  detail?: 'short' | 'full';
  /** With detail 'full' after a short answer ("More detail"): that answer, so the detail goes on from it without repeating it. */
  shortAnswer?: string;
  quizMode?: QuizMode;
  /** Auto mode in the app (ledger 646): end a short selection explanation with a "Suggested fixes" section. Only `true` turns it on. */
  suggestFixes?: boolean;
  /**
   * Select anywhere and auto mode in the app (ledger 655): a short selection explanation as 3 to 5 "- " points. With
   * "More detail" (the points sent back as `shortAnswer`) the full answer opens with 2 to 4 sentences. Only `true` turns it on.
   */
  points?: boolean;
  /**
   * The 0.1.58 app (v8 redesign, ledger 691): a short selection explanation in the grouped format: a summary line, a
   * "Risk:" line, then "## What it does" (and Watch out / Fix / Concepts when they have content) with "- L3 …" bullets.
   * Sent beside `points: true`; it replaces both the points and the Suggested fixes rules. Only `true` turns it on.
   */
  grouped?: boolean;
  /** Optional OpenRouter free-chat model id. Ignored unless the backend key is OpenRouter. */
  model?: string;
}

export type StreamEvent =
  | { type: 'token'; text: string }
  | { type: 'done'; model: string; mock: boolean }
  | { type: 'error'; message: string };
