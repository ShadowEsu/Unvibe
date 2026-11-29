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

// A code span: a backtick run not escaped by an odd number of backslashes, closed by a run of the
// same length on the same line. Spans can't cross blocks in Markdown, so a line is the safe limit.
const INLINE_CODE = /(?<!(?:^|[^\\])\\(?:\\\\)*)(?<!`)(`+)(?!`).*?(?<!`)\1(?!`)/g;

/**
 * Inside what is judged a code span, in case a Markdown app disagrees (a GFM table splits a row on
 * pipes even inside backticks): a zero-width space after `<` before a tag character and between `!`
 * and `[`, so no tag or image can start. It is invisible in the code.
 */
function inertSpan(span: string): string {
  return span.replace(/<(?=[A-Za-z/!?])/g, '<\u200B').replace(/!\[/g, '!\u200B[');
}

function inertLine(line: string): string {
  let done = '';
  let from = 0;
  for (const span of line.matchAll(INLINE_CODE)) {
    done += inertProse(line.slice(from, span.index)) + inertSpan(span[0]);
    from = span.index + span[0].length;
  }
  return done + inertProse(line.slice(from));
}

/**
 * Model-written text (the explanation, a quiz's concept name) made inert before it is written: an
 * image would load its URL the moment the file is previewed in Obsidian, VS Code or Typora, and raw
 * HTML could do the same (Security MUST-398a). Images become "alt (url)", reference definitions and
 * HTML show as text, inline code gets `inertSpan`. Only real fenced code blocks stay byte for byte.
 * Where this and a Markdown app might disagree, it errs toward treating text as prose.
 */
export function inertMarkdown(text: string): string {
  const out: string[] = [];
  let open: { char: string; length: number; indent: number } | null = null;
  for (const line of text.split('\n')) {
    const opening = /^( {0,3})(`{3,}|~{3,})(.*)$/.exec(line);
    const marks = opening?.[2];
    // A fence opened with 1-3 spaces may sit in a list item, which (with the fence) ends at the first
    // non-blank line indented less than the fence. Close it there and read that line afresh (B6).
    if (open && open.indent > 0 && line.trim() && indentWidth(line) < open.indent) open = null;
    if (open) {
      out.push(line);
      if (marks && marks[0] === open.char && marks.length >= open.length && line.trim() === marks) open = null;
    } else if (marks && !(marks[0] === '`' && opening?.[3]?.includes('`'))) {
      // A backtick fence whose info string has a backtick is a paragraph, not a fence (CommonMark 4.5).
      out.push(line);
      open = { char: marks[0]!, length: marks.length, indent: opening?.[1]?.length ?? 0 };
    } else out.push(inertLine(line));
  }
  return out.join('\n');
}

/** Leading indentation in columns, a tab reaching the next multiple of 4 as in CommonMark. */
function indentWidth(line: string): number {
  let width = 0;
  for (const char of line) {
    if (char === ' ') width += 1;
    else if (char === '\t') width += 4 - (width % 4);
    else break;
  }
  return width;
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
