/**
 * Select anywhere (ledger 655): outside code editors, auto mode reads the selection through the system's accessibility
 * interface (Mac `AXSelectedText` on the focused element, Windows UI Automation's TextPattern selection), never through
 * the clipboard and never with a keystroke (Security and BOSS MUST, 28 Nov). An app that gives no accessible selection
 * gives nothing: there is no clipboard fallback. The native call prints one line, parsed here.
 */

/** The most text a read hands over: a bigger selection (a whole page) is never explained automatically. */
export const AX_MAX_CHARS = 20_000;

export type AxSkip = 'app' | 'busy' | 'secure' | 'big' | 'none';

export type AxReadResult = { text: string; sourceApp?: string | null } | { text: null; skipped: AxSkip | 'failed' };

/**
 * The native call's line: `skip app|busy|secure|big [app name]`, `none [app name]` (no accessible selection), or
 * `text <base64 of the UTF-8 text> [app name]`. Anything else, an empty selection or one over AX_MAX_CHARS reads as
 * nothing. Line ends come back as \n (some apps give \r alone), and the object placeholder U+FFFC (an image or widget
 * inside the selection) is dropped.
 */
export function parseAxLine(line: string): AxReadResult {
  const [kind, second, ...rest] = line.trim().split(/\s+/);
  if (kind === 'skip' && (second === 'app' || second === 'busy' || second === 'secure' || second === 'big')) return { text: null, skipped: second };
  if (kind === 'none') return { text: null, skipped: 'none' };
  if (kind === 'text' && second && /^[A-Za-z0-9+/]+={0,2}$/.test(second)) {
    const text = Buffer.from(second, 'base64').toString('utf8').replace(/\r\n?/g, '\n').replace(/\uFFFC/g, '');
    if (!text.trim()) return { text: null, skipped: 'none' };
    if (text.length > AX_MAX_CHARS) return { text: null, skipped: 'big' };
    return { text, sourceApp: rest.join(' ') || null };
  }
  return { text: null, skipped: 'failed' };
}
