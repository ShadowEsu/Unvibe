import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import type { LocalEvent } from '../src/core/learning';
import { hasLessonFile, lessonFileName, lessonMarkdown } from '../src/core/libraryMarkdown';
import { syncLibraryFolder } from '../src/main/libraryFolder';
import { rendererSettingsPatch } from '../src/main/spots';

function lesson(extra: Partial<LocalEvent> = {}): LocalEvent {
  return {
    id: '3f2a9c1e-77b0-4d2e-9a51-0c6e1b2d3f4a', ts: '2026-11-28T18:04:00.000Z', localDate: '2026-11-28', eventType: 'explanation_completed',
    scope: 'selection', level: 'beginner', outcome: 'reviewed', lines: 3, language: 'TypeScript', file: 'src/lib/debounce.ts',
    code: 'export function debounce(fn) {\n  let t;\n}', explanation: 'It waits until the calls stop.', ...extra,
  };
}

test('one file per Library lesson with something to keep: not chats, app opens, day markers or code-less synced lessons', () => {
  assert.equal(hasLessonFile(lesson()), true);
  assert.equal(hasLessonFile(lesson({ sample: true })), true, 'the Library lists the sample, so it gets a file');
  assert.equal(hasLessonFile(lesson({ scope: 'chat' })), false);
  assert.equal(hasLessonFile(lesson({ scope: 'app' })), false);
  assert.equal(hasLessonFile(lesson({ eventType: 'day_active' })), false);
  assert.equal(hasLessonFile(lesson({ code: undefined, explanation: undefined })), false, 'synced from another computer: nothing to write');
});

test('the file name keeps only safe characters and never changes when the lesson gets a concept or a Test me result', () => {
  const first = lessonFileName(lesson());
  assert.equal(first, '2026-11-28-debounce-ts-3f2a9c1e77b0.md');
  assert.equal(lessonFileName(lesson({ conceptLabel: 'Debouncing', outcome: 'understood', answeredOn: ['2026-11-29'] })), first);
  assert.equal(lessonFileName(lesson({ file: '../../etc/pass wd', id: 'A/../B' })), '2026-11-28-pass-wd-ab.md', 'no path parts survive');
  assert.equal(lessonFileName(lesson({ file: undefined, language: undefined, localDate: undefined, ts: 'bad' })), 'undated-code-3f2a9c1e77b0.md');
});

test('the text has the title, the Test me result, the code in a fence it cannot break, the explanation and the note', () => {
  const text = lessonMarkdown(lesson({ conceptLabel: 'Debouncing', outcome: 'understood', answeredOn: ['2026-11-30', '2026-11-29', '2026-11-30'], note: 'Ask about leading edge', code: 'const s = "```";' }));
  assert.match(text, /^# Debouncing\n/);
  assert.match(text, /- Status: Understood\n- Test me: answered on 2026-11-29, 2026-11-30\n/);
  assert.match(text, /\n````typescript\nconst s = "```";\n````\n/, 'a fence longer than the code\'s own backticks');
  assert.match(text, /## Explanation\n\nIt waits until the calls stop\.\n/);
  assert.match(text, /## Your note\n\nAsk about leading edge\n/);
  assert.match(lessonMarkdown(lesson()), /- Test me: not answered yet\n/);
  assert.doesNotMatch(lessonMarkdown(lesson()), /## Your note/);
});

function folder(): string {
  return mkdtempSync(path.join(tmpdir(), 'unvibe-library-md-'));
}

test('writes each lesson once, rewrites only what changed, and never creates a missing folder', () => {
  const dir = folder();
  const a = lesson();
  const b = lesson({ id: 'b0b0b0b0-0000-4000-8000-000000000000', file: 'app.py', language: 'python' });
  assert.deepEqual(syncLibraryFolder(dir, [a, b, lesson({ id: 'chat1', scope: 'chat' })], []), { found: true, written: 2, removed: 0, failed: 0 });
  assert.deepEqual(readdirSync(dir).sort(), ['2026-11-28-app-py-b0b0b0b00000.md', '2026-11-28-debounce-ts-3f2a9c1e77b0.md']);
  assert.equal(syncLibraryFolder(dir, [a, b], []).written, 0, 'unchanged lessons are not rewritten');
  const tested = { ...a, outcome: 'understood' as const, answeredOn: ['2026-11-29'] };
  assert.equal(syncLibraryFolder(dir, [tested, b], []).written, 1);
  assert.match(readFileSync(path.join(dir, '2026-11-28-debounce-ts-3f2a9c1e77b0.md'), 'utf8'), /Test me: answered on 2026-11-29/);
  assert.equal(readdirSync(dir).length, 2, 'no temporary files are left behind');
  rmSync(dir, { recursive: true });
  assert.deepEqual(syncLibraryFolder(dir, [tested, b], []), { found: false, written: 0, removed: 0, failed: 0 });
  assert.equal(existsSync(dir), false, 'a folder the person deleted stays deleted');
});

test('a forgotten lesson loses only its own file; other files in the folder are never touched', () => {
  const dir = folder();
  const a = lesson();
  syncLibraryFolder(dir, [a], []);
  writeFileSync(path.join(dir, 'my-notes.md'), 'mine');
  writeFileSync(path.join(dir, '2026-01-01-other-0123456789ab.md'), 'not a forgotten lesson');
  mkdirSync(path.join(dir, '2026-11-27-dir-3f2a9c1e77b0.md'));
  assert.equal(syncLibraryFolder(dir, [], [a.id]).removed, 1);
  assert.deepEqual(readdirSync(dir).sort(), ['2026-01-01-other-0123456789ab.md', '2026-11-27-dir-3f2a9c1e77b0.md', 'my-notes.md']);
});

test('writing replaces a link at the lesson\'s name instead of writing through it', () => {
  const dir = folder();
  const outside = path.join(folder(), 'outside.txt');
  writeFileSync(outside, 'untouched');
  symlinkSync(outside, path.join(dir, '2026-11-28-debounce-ts-3f2a9c1e77b0.md'));
  syncLibraryFolder(dir, [lesson({ explanation: 'fresh' })], []);
  assert.equal(readFileSync(outside, 'utf8'), 'untouched');
  assert.match(readFileSync(path.join(dir, '2026-11-28-debounce-ts-3f2a9c1e77b0.md'), 'utf8'), /fresh/);
});

test('a page can never set the Library folder through a settings patch', () => {
  assert.deepEqual(rendererSettingsPatch({ libraryFolder: '/etc', nearbyFiles: true }), { nearbyFiles: true });
});
