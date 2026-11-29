import test from 'node:test';
import assert from 'node:assert/strict';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import type { LocalEvent } from '../src/core/learning';
import { hasLessonFile, inertMarkdown, lessonFileName, lessonMarkdown } from '../src/core/libraryMarkdown';
import { syncLibraryFolder as syncWith } from '../src/main/libraryFolder';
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

test('model-written text can never load an image or run HTML when a Markdown app previews the file', () => {
  const explanation = [
    'Look: ![x](https://evil.example/p?d=1 "t") and ![y][r] and ![z]',
    '[r]: https://evil.example/q',
    '<img src="https://evil.example/z"> <iframe src=//evil.example>',
    '``<img src="https://evil.example/unclosed">`',
  ].join('\n');
  const text = lessonMarkdown(lesson({ conceptLabel: '<img src=x onerror=1> ![t](https://evil.example/t)', explanation, code: '' }));
  assert.doesNotMatch(text, /!\[/, 'no image syntax left');
  assert.doesNotMatch(text, /<(img|iframe)/i, 'no raw HTML tags left');
  assert.doesNotMatch(text, /^ {0,3}\[r\]:/m, 'no live reference definition');
  assert.match(text, /x \(https:\/\/evil\.example\/p\?d=1\) and y \[r\] and z/, 'the URL is still readable as text');
  assert.match(text, /^# &lt;img src=x onerror=1> t \(https:\/\/evil\.example\/t\)\n/);
});

test('text a Markdown app reads as prose stays inert even where it looks like code (Security B1-B6)', () => {
  const img = '<img src="https://evil.example/i">';
  const pic = '![x](https://evil.example/p)';
  const shapes = {
    'B1 a backtick fence with a backtick in its info string is a paragraph': ['``` a`b', `${img} ${pic}`, '```'].join('\n'),
    'B2 a code span cannot cross a blank line': ['see `a', '', `${img} ${pic}`, '', 'and b`'].join('\n'),
    'B3 an escaped backtick opens no code span': `x \\\`${img} ${pic}\` y`,
    'B4 a code span cannot cross a heading': ['a `b', `# ${img} ${pic}`, 'c` d'].join('\n'),
    'B5 a table row splits on pipes inside backticks': `| \`a | ${img} ${pic} | b\` |`,
    'B6 an unclosed fence in a list item ends with the item': ['- step one', '  ```', '  npm test', `Then ${img} ${pic} renders.`].join('\n'),
    'B6 a new numbered item ends the fence in the item before': ['1. run', '   ```', '   make', `2. see ${img} ${pic}`].join('\n'),
    'B6 a tab-indented line still counts as inside the item': ['- a', '  ```', '\tx', `${img} ${pic}`].join('\n'),
  };
  for (const [name, explanation] of Object.entries(shapes)) {
    for (const text of [inertMarkdown(explanation), lessonMarkdown(lesson({ explanation, code: '' }))]) {
      assert.doesNotMatch(text, /<(img|iframe)/i, name);
      assert.doesNotMatch(text, /!\[/, name);
    }
  }
  for (const title of [shapes['B3 an escaped backtick opens no code span'], shapes['B5 a table row splits on pipes inside backticks']]) {
    const heading = lessonMarkdown(lesson({ conceptLabel: title })).split('\n')[0]!;
    assert.doesNotMatch(heading, /<(img|iframe)|!\[/i, title);
  }
  const listCode = ['1. run', '   ```html', '   <div>![a](b)</div>', '', '   ```', '2. done'].join('\n');
  assert.equal(inertMarkdown(listCode), listCode, 'code in a list item, closed in time, stays byte for byte');
});

test('real fenced code and the person\'s own note are written byte for byte; inline code only gains invisible breaks', () => {
  const block = ['```html', '<div>![a](b)</div>', '```'].join('\n');
  const explanation = `Before \`<b>![c](d)</b> a < b\` inline.\n\n${block}\n\n~~~~ js\`x\n<p>\n~~~~\nAfter <i>.`;
  const note = 'My note keeps <kbd>Ctrl</kbd> and ![me](local.png)';
  const text = lessonMarkdown(lesson({ explanation, note }));
  assert.ok(text.includes(`Before \`<\u200Bb>!\u200B[c](d)<\u200B/b> a < b\` inline.\n\n${block}\n\n~~~~ js\`x\n<p>\n~~~~\nAfter &lt;i>.`));
  assert.ok(text.includes(`## Your note\n\n${note}\n`));
});

const made: string[] = [];
function folder(): string {
  const dir = mkdtempSync(path.join(tmpdir(), 'unvibe-library-md-'));
  made.push(dir);
  return dir;
}
test.after(() => { for (const dir of made) rmSync(dir, { recursive: true, force: true }); });

const sync = (dir: string, events: LocalEvent[], forgottenIds: string[] = [], stillChosen = () => true) =>
  syncWith(() => ({ folder: dir, events, forgottenIds, stillChosen }));

test('writes each lesson once, rewrites only what changed, and never creates a missing folder', async () => {
  const dir = folder();
  const a = lesson();
  const b = lesson({ id: 'b0b0b0b0-0000-4000-8000-000000000000', file: 'app.py', language: 'python' });
  assert.deepEqual(await sync(dir, [a, b, lesson({ id: 'chat1', scope: 'chat' })]), { found: true, written: 2, removed: 0, failed: 0 });
  assert.deepEqual(readdirSync(dir).sort(), ['2026-11-28-app-py-b0b0b0b00000.md', '2026-11-28-debounce-ts-3f2a9c1e77b0.md']);
  assert.equal((await sync(dir, [a, b])).written, 0, 'unchanged lessons are not rewritten');
  const tested = { ...a, outcome: 'understood' as const, answeredOn: ['2026-11-29'] };
  assert.equal((await sync(dir, [tested, b])).written, 1);
  assert.match(readFileSync(path.join(dir, '2026-11-28-debounce-ts-3f2a9c1e77b0.md'), 'utf8'), /Test me: answered on 2026-11-29/);
  assert.equal(readdirSync(dir).length, 2, 'no temporary files are left behind');
  rmSync(dir, { recursive: true });
  assert.deepEqual(await sync(dir, [tested, b]), { found: false, written: 0, removed: 0, failed: 0 });
  assert.equal(existsSync(dir), false, 'a folder the person deleted stays deleted');
});

test('in the same run, a folder that comes back and a file deleted by hand get their lessons again', async () => {
  const dir = folder();
  const a = lesson();
  const b = lesson({ id: 'b0b0b0b0-0000-4000-8000-000000000000', file: 'app.py' });
  await sync(dir, [a, b]);
  rmSync(path.join(dir, '2026-11-28-app-py-b0b0b0b00000.md'));
  assert.equal((await sync(dir, [a, b])).written, 1, 'the deleted file is written again, the other is left alone');
  rmSync(dir, { recursive: true });
  await sync(dir, [a, b]);
  mkdirSync(dir);
  assert.equal((await sync(dir, [a, b])).written, 2);
  assert.equal(readdirSync(dir).length, 2);
});

test('a write that fails leaves no temporary file behind and is counted', { skip: process.platform === 'win32' || process.getuid?.() === 0 }, async () => {
  const dir = folder();
  chmodSync(dir, 0o500);
  try {
    assert.deepEqual(await sync(dir, [lesson()]), { found: true, written: 0, removed: 0, failed: 1 });
    assert.deepEqual(readdirSync(dir), []);
  } finally {
    chmodSync(dir, 0o700);
  }
});

test('passes run one at a time; calls that arrive meanwhile share one more pass with the latest lessons', async () => {
  const dir = folder();
  const first = sync(dir, [lesson()]);
  const second = sync(dir, [lesson({ explanation: 'older' })]);
  const third = sync(dir, [lesson({ explanation: 'newest' })]);
  assert.equal((await first).written, 1);
  assert.equal(second, third, 'one queued pass, shared');
  assert.equal((await third).written, 1);
  assert.match(readFileSync(path.join(dir, '2026-11-28-debounce-ts-3f2a9c1e77b0.md'), 'utf8'), /newest/);
});

test('a pass stops writing as soon as the folder is no longer chosen (Off or Erase during a slow pass)', async () => {
  const dir = folder();
  let chosen = true;
  const lessons = [lesson(), lesson({ id: 'b0b0b0b0-0000-4000-8000-000000000000', file: 'app.py' }), lesson({ id: 'c0c0c0c0-0000-4000-8000-000000000000', file: 'c.go' })];
  let asked = 0;
  const result = await sync(dir, lessons, [], () => { asked += 1; if (asked === 2) chosen = false; return chosen; });
  assert.equal(result.written, 1, 'only the file written before Off');
  assert.equal(readdirSync(dir).length, 1);
});

test('a forgotten lesson loses only its own file; other files in the folder are never touched', async () => {
  const dir = folder();
  const a = lesson();
  await sync(dir, [a]);
  writeFileSync(path.join(dir, 'my-notes.md'), 'mine');
  writeFileSync(path.join(dir, '2026-01-01-other-0123456789ab.md'), 'not a forgotten lesson');
  mkdirSync(path.join(dir, '2026-11-27-dir-3f2a9c1e77b0.md'));
  assert.equal((await sync(dir, [], [a.id])).removed, 1);
  assert.deepEqual(readdirSync(dir).sort(), ['2026-01-01-other-0123456789ab.md', '2026-11-27-dir-3f2a9c1e77b0.md', 'my-notes.md']);
});

test('writing replaces a link at the lesson\'s name instead of writing through it', async () => {
  const dir = folder();
  const outside = path.join(folder(), 'outside.txt');
  writeFileSync(outside, 'untouched');
  symlinkSync(outside, path.join(dir, '2026-11-28-debounce-ts-3f2a9c1e77b0.md'));
  await sync(dir, [lesson({ explanation: 'fresh' })]);
  assert.equal(readFileSync(outside, 'utf8'), 'untouched');
  assert.match(readFileSync(path.join(dir, '2026-11-28-debounce-ts-3f2a9c1e77b0.md'), 'utf8'), /fresh/);
});

test('a page can never set the Library folder through a settings patch', () => {
  assert.deepEqual(rendererSettingsPatch({ libraryFolder: '/etc', nearbyFiles: true }), { nearbyFiles: true });
});
