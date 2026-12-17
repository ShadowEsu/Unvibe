/**
 * Local "is this code?" check for automatic explanations (ledger 680 A.1). Pure, synchronous, no network,
 * no model call. Composes the existing detectors (codeDetector, secretFilter, language) behind one
 * interface so the wiring layer only needs `isCodeCheck(input)`.
 *
 * Order: cheapest rejects first (token count, length), then secrets, then the full code detector,
 * then language. Under 5 ms on 5 KB.
 */

import { detectCode } from './codeDetector';
import { detectLanguage, guessLanguage } from './language';
import { scanText, type SecretFinding } from './secretFilter';

// ── Types ──────────────────────────────────────────────────────────────────────

export interface CodeCheckInput {
  /** The selected text. */
  text: string;
  /** An app bundle id, exe name, or file path; used only for language detection. */
  appHint?: string;
}

export interface CodeCheckResult {
  isCode: boolean;
  /** IETF-ish language id when isCode is true (e.g. 'typescript', 'python', 'shell'). */
  language?: string;
  /** Machine-readable reason tag, never shown to the user. */
  reason: string;
}

// ── Constants ──────────────────────────────────────────────────────────────────

/** Matches the existing explain size cap (codeDetector MAX_CHARS, axRead AX_MAX_CHARS). */
const MAX_CHARS = 20_000;

/**
 * Selections under 2 whitespace-delimited tokens are too small to be an explanable snippet.
 * A single identifier, number, or keyword alone is not useful to explain.
 */
const MIN_TOKENS = 2;

// ── Helpers ────────────────────────────────────────────────────────────────────

function normalize(raw: string): string {
  return raw.replace(/\r\n?/g, '\n').replace(/\u00a0/g, ' ').trim();
}

/** Whitespace-delimited token count, ignoring empty pieces. */
function tokenCount(text: string): number {
  let count = 0;
  let inToken = false;
  for (let i = 0; i < text.length; i++) {
    const ws = text.charCodeAt(i) <= 0x20; // space, tab, newline, etc.
    if (!ws && !inToken) { count++; inToken = true; }
    else if (ws) inToken = false;
  }
  return count;
}

const reject = (reason: string): CodeCheckResult => ({ isCode: false, reason });
const accept = (language: string | undefined, reason: string): CodeCheckResult => ({
  isCode: true,
  language: language && language !== 'unknown' ? language : undefined,
  reason,
});

// ── Main ───────────────────────────────────────────────────────────────────────

/** Pure, synchronous, no network: is this selected text code worth explaining? */
export function isCodeCheck(input: CodeCheckInput): CodeCheckResult {
  const text = normalize(input.text);

  // 1. Too few tokens.
  if (tokenCount(text) < MIN_TOKENS) return reject('too-few-tokens');

  // 2. Over the explain size cap.
  if (text.length > MAX_CHARS) return reject('too-long');

  // 3. Secrets: any finding (block or suspect) rejects the selection.
  const secrets: SecretFinding[] = scanText(text, 'selection');
  if (secrets.length > 0) return reject('secret');

  // 4. Code detection (prose, URLs, emails, weak signals all rejected here).
  const verdict = detectCode(text);
  if (!verdict.code) return reject(verdict.reason);

  // 5. Language detection: file path hint first, then content.
  const lang = input.appHint
    ? detectLanguage(text, input.appHint)
    : { language: guessLanguage(text), source: 'content' as const };

  return accept(lang.language, verdict.reason);
}
