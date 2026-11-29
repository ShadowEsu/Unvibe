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
  const lines = [`# ${oneLine(lessonTitle(event))}`, ''];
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
  if (explanation) lines.push('', '## Explanation', '', explanation);
  const note = event.note?.trim();
  if (note) lines.push('', '## Your note', '', note);
  lines.push('', '---', '', 'Saved by Unvibe. Unvibe rewrites this file when the lesson changes.', '');
  return lines.join('\n');
}
