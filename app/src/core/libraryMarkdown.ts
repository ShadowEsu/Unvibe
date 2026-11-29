/**
 * The Library as Markdown files in a folder the person chose (ledger 653): one file per lesson with
 * its code, the explanation, the Test me result and the person's note. Pure rules only: which
 * lessons get a file, the file's name and its text. main/libraryFolder.ts writes them. Nothing here
 * is sent anywhere.
 */
import { isLibraryLesson, lessonTitle, OUTCOME_LABEL, type LocalEvent } from './learning';

/** A Library lesson with something to keep: its code or explanation (lessons synced from another computer have neither). */
export function hasLessonFile(event: LocalEvent): boolean {
  return isLibraryLesson(event) && Boolean(event.code?.trim() || event.explanation?.trim());
}

/** The lesson's id as it appears at the end of its file name. */
export function lessonFileId(id: string): string {
  return id.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 12) || 'lesson';
}

/** `2026-11-28-debounce-ts-1a2b3c4d5e6f.md`: the id part is the last segment (it has no dashes). */
export const LESSON_FILE_NAME = /^(?:\d{4}-\d{2}-\d{2}|undated)-[a-z0-9-]*-([a-z0-9]{1,12})\.md$/;

function lessonDate(event: LocalEvent): string {
  if (event.localDate && /^\d{4}-\d{2}-\d{2}$/.test(event.localDate)) return event.localDate;
  const day = event.ts.slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(day) ? day : 'undated';
}

function slug(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40).replace(/-+$/, '');
}

/**
 * Built only from what never changes after the lesson is saved (its day, file or language, id), so
 * a later Test me or concept name rewrites the same file instead of leaving an old copy behind.
 */
export function lessonFileName(event: LocalEvent): string {
  const base = event.file ? event.file.split(/[/\\]/).pop() ?? '' : '';
  const name = slug(base) || slug(event.language ?? '') || 'code';
  return `${lessonDate(event)}-${name}-${lessonFileId(event.id)}.md`;
}

function oneLine(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}

/** Images and raw HTML in one stretch of prose (no code in it) as plain text. */
function inertProse(text: string): string {
  return text
    // ![alt](url "title") → alt (url)
    .replace(/!\[([^\]\n]*)\]\(\s*<?([^\s)>]*)>?(?:\s+(?:"[^"\n]*"|'[^'\n]*'|\([^)\n]*\)))?\s*\)/g, (_m, alt: string, url: string) => `${alt} (${url})`)
    // ![alt][ref] and ![alt] → alt [ref]
    .replace(/!\[([^\]\n]*)\](\[[^\]\n]*\])?/g, (_m, alt: string, ref: string | undefined) => (ref ? `${alt} ${ref}` : alt))
    // [ref]: url (a reference definition) → shown as text
    .replace(/^( {0,3})\[([^\]\n]+)\]:/gm, '$1\\[$2\\]:')
    .replace(/</g, '&lt;');
}

const INLINE_CODE = /(?<!`)(`+)(?!`)[\s\S]*?(?<!`)\1(?!`)/g;

/**
 * Model-written text (the explanation, a quiz's concept name) made inert before it is written: an
 * image would load its URL the moment the file is previewed in Obsidian, VS Code or Typora, and raw
 * HTML could do the same (Security MUST-398a). Images become "alt (url)", reference definitions and
 * HTML show as text. Fenced code blocks and inline code are left byte for byte.
 */
export function inertMarkdown(text: string): string {
  const out: string[] = [];
  let prose: string[] = [];
  let open: { char: string; length: number } | null = null;
  const flush = () => {
    if (!prose.length) return;
    // Inline code counts only when a run of the same length closes it, as in Markdown; an unclosed
    // run is plain text there, so what follows it is made inert too.
    const block = prose.join('\n');
    let done = '';
    let from = 0;
    for (const span of block.matchAll(INLINE_CODE)) {
      done += inertProse(block.slice(from, span.index)) + span[0];
      from = span.index + span[0].length;
    }
    out.push(done + inertProse(block.slice(from)));
    prose = [];
  };
  for (const line of text.split('\n')) {
    const marks = /^ {0,3}(`{3,}|~{3,})/.exec(line)?.[1];
    if (open) {
      out.push(line);
      if (marks && marks[0] === open.char && marks.length >= open.length && line.trim() === marks) open = null;
    } else if (marks) {
      flush();
      out.push(line);
      open = { char: marks[0]!, length: marks.length };
    } else prose.push(line);
  }
  flush();
  return out.join('\n');
}

/** A fence longer than any backtick run in the code, so the code can't end the block early. */
function fence(code: string): string {
  const longest = Math.max(0, ...(code.match(/`+/g) ?? []).map((run) => run.length));
  return '`'.repeat(Math.max(3, longest + 1));
}

function testMeLine(event: LocalEvent): string {
  const days = [...new Set(event.answeredOn ?? [])].sort();
  return days.length ? `answered on ${days.join(', ')}` : 'not answered yet';
}

export function lessonMarkdown(event: LocalEvent): string {
  const lines = [`# ${inertMarkdown(oneLine(lessonTitle(event)))}`, ''];
  lines.push(`- Saved: ${lessonDate(event)}`);
  lines.push(`- Status: ${OUTCOME_LABEL[event.outcome] ?? OUTCOME_LABEL.reviewed}`);
  lines.push(`- Test me: ${testMeLine(event)}`);
  if (event.language) lines.push(`- Language: ${oneLine(event.language)}`);
  if (event.file) lines.push(`- File: ${oneLine(event.file)}`);
  if (event.project) lines.push(`- Project: ${oneLine(event.project)}`);
  if (event.sample) lines.push('- The built-in sample, not your code');
  const code = event.code?.replace(/\s+$/, '') ?? '';
  if (code) {
    const marks = fence(code);
    const language = (event.language ?? '').toLowerCase().replace(/[^a-z0-9+#-]/g, '');
    lines.push('', '## Code', '', `${marks}${language}`, code, marks);
  }
  const explanation = event.explanation?.trim();
  if (explanation) lines.push('', '## Explanation', '', inertMarkdown(explanation));
  const note = event.note?.trim();
  if (note) lines.push('', '## Your note', '', note);
  lines.push('', '---', '', 'Saved by Unvibe. Unvibe rewrites this file when the lesson changes.', '');
  return lines.join('\n');
}
