import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { anywhereCode } from '../src/core/bubble';
import { detectCode } from '../src/core/codeDetector';

interface Entry {
  text: string;
  kind: string;
  expect: 'code' | 'not';
  app: string;
}

const app = path.join(__dirname, '..');
const load = (file: string) => JSON.parse(readFileSync(path.join(app, file), 'utf8')) as Entry[];

/**
 * Each corpus and the most it may miss, judged as select anywhere ships (the size floor, then the detector), so a
 * one-line `npm i react` or a regex alone is labelled not code (lead D3). A sentence judged as code is the costly
 * error, so none may be.
 */
const CORPORA: Array<{ file: string; maxFalseNegative: number }> = [
  { file: 'src/core/__fixtures__/code-detector-corpus.json', maxFalseNegative: 0.03 },
  { file: 'test/fixtures/code-detector-holdout.json', maxFalseNegative: 0.06 },
  { file: 'test/fixtures/code-detector-holdout2.json', maxFalseNegative: 0.03 },
];

for (const { file, maxFalseNegative } of CORPORA) {
  test(`select anywhere's verdict on ${path.basename(file)}: no prose judged as code, and few code selections missed`, (t) => {
    const corpus = load(file);
    const prose = corpus.filter((e) => e.expect === 'not');
    const code = corpus.filter((e) => e.expect === 'code');
    const falsePositives = prose.filter((e) => anywhereCode(e.text));
    const falseNegatives = code.filter((e) => !anywhereCode(e.text));
    t.diagnostic(`${corpus.length} entries; prose judged code ${falsePositives.length}/${prose.length}; code missed ${falseNegatives.length}/${code.length}`);
    assert.deepEqual(falsePositives.map((e) => `${e.kind}: ${e.text.slice(0, 80)}`), []);
    assert.ok(falseNegatives.length / code.length <= maxFalseNegative, falseNegatives.map((e) => `${e.kind}: ${e.text.slice(0, 80)}`).join('\n'));
  });
}

test('what is never code: a sentence, a chat line naming a function, a URL, an email, a path, one word, a number', () => {
  for (const text of [
    'Can you take a look at the login page before the demo on Friday?',
    'the build failed again after I renamed getUserById, any idea why?',
    'Return the form by Friday.',
    'https://example.com/docs/getting-started?ref=nav',
    'jane@example.com',
    '/Users/jane/Documents/notes.txt',
    'function',
    '42',
    'v2.3.1',
    'Run `npm install` before you start the dev server.',
    'Name: Jane Doe\nEmail: jane@example.com\nPhone: (555) 010-9876',
    '- milk\n- eggs\n- bread',
    '',
    '   ',
    // Notes shaped like tool output: none of them is.
    'Expected: 3 days\nReceived: 5 days',
    'deleted: old photos\nmodified: resume',
    'warning: wet floor\nerror: none',
    '1234567 call Jane\n7654321 call Bob',
    'Title\n=======\nSome text here about the plan.',
    'home <- work',
    'price: $5;',
    '>>> Thanks for the update\n>>> see you Monday',
  ]) {
    assert.equal(detectCode(text).code, false, text);
  }
});

test('what is code: a statement, a function, a shell command, a stack trace, config', () => {
  for (const text of [
    'const total = items.reduce((sum, item) => sum + item.price, 0);',
    'def greet(name):\n    return f"Hello, {name}"',
    'npm install --save-dev typescript',
    'TypeError: Cannot read properties of undefined (reading \'map\')\n    at App (App.tsx:12:15)\n    at renderWithHooks (react-dom.development.js:16305:18)',
    // Jest's failure: its indented Expected and Received lines count as output (the indent survives the squash).
    'expect(received).toBe(expected) // Object.is equality\n\n    Expected: 3\n    Received: 5',
    '{\n  "name": "unvibe",\n  "private": true\n}',
    'SELECT id, email FROM users WHERE created_at > now() - interval \'7 days\';',
  ]) {
    assert.equal(detectCode(text).code, true, text);
  }
});

test('a regex alone is not code, even long; inside code lines it is', () => {
  for (const text of [
    '/^[\\w.+-]+@[\\w-]+\\.[\\w.]+$/',
    '^(?:[a-z0-9._%+-]+)@(?:[a-z0-9-]+\\.)+[a-z]{2,}$',
    '\\b(?:https?|ftp):\\/\\/[^\\s/$.?#].[^\\s]*\\b',
  ]) {
    assert.equal(detectCode(text).code, false, text);
  }
  assert.equal(detectCode('const EMAIL = /^[\\w.+-]+@[\\w-]+\\.[\\w.]+$/;\nif (!EMAIL.test(input)) throw new Error("bad email");').code, true);
});

test('outside the editors a selection under the floor is never sent, code or not; over it the detector decides', () => {
  for (const text of ['npm i react', 'git push -f', 'x += 1', 'console.log(data)', 'SELECT * FROM users WHERE id = 1;']) {
    assert.equal(anywhereCode(text), false, text);
  }
  assert.equal(anywhereCode('const total = items.reduce((sum, item) => sum + item.price, 0);'), true);
  assert.equal(anywhereCode('def f(x):\n    return x * 2'), true);
  assert.equal(anywhereCode('Can you take a look at the login page before the demo on Friday?'), false);
});

test('a selection too big to be one snippet is not judged at all', () => {
  assert.equal(detectCode('const a = 1;\n'.repeat(3000)).code, false);
});

test('selections shaped to make line patterns backtrack are still judged quickly (it runs on the main process)', () => {
  const nasty = [
    `a:${' '.repeat(19_000)}b`,
    Array.from({ length: 19 }, () => `SELECT${'\t'.repeat(990)};`).join('\n'),
    Array.from({ length: 19 }, () => `for${' '.repeat(990)}b`).join('\n'),
    Array.from({ length: 19 }, () => `private${' '.repeat(990)}:`).join('\n'),
    `import ${' '.repeat(19_000)})`,
    // An opening fence never closed, near the read's 20,000-character cap (Security SHOULD-402d).
    `\`\`\`\n${'x\n'.repeat(9_950)}`,
    `\`\`\`\n${'\n'.repeat(19_900)}\`\`\``,
    // Shapes that backtracked exponentially (Security FIX-402h): a Kotlin class line with no commas or with a tab before
    // each comma, an HTML tag of quotes and tabs, a regex literal of escaped spaces that never closes.
    `class A(${'val a: Int = 1 '.repeat(30)}x`,
    `x = 1\nclass A(${'val a: Int = 1 '.repeat(30)}x`,
    `class b(val r:c=l${'\t,val\tr:c=('.repeat(40)}`,
    `<a\t.=${'=\'\t.="\t\'>"\t.=\'\t.==\'\t.="\t\'>"\t.='.repeat(26)}='\t'>`,
    `/${'\\ '.repeat(30)}x`,
    // Shapes that took 1 to 3 s on long runs of spaces or tabs between \s quantifiers (a Python def and except, a JS
    // stack frame), alone and 19 times.
    `def c()->${' '.repeat(490)}${' '.repeat(490)}->s:`,
    `except\t${' '.repeat(490)}s${' '.repeat(490)}\t(:`,
    Array.from({ length: 19 }, () => `def c()->${' '.repeat(490)}${' '.repeat(490)}->s:`).join('\n'),
    Array.from({ length: 19 }, () => `except\t${' '.repeat(490)}s${' '.repeat(490)}\t(:`).join('\n'),
    Array.from({ length: 19 }, () => `at async\t${' '.repeat(490)}n${'0'.repeat(490)}0`).join('\n'),
    `div${' '.repeat(450)}a${' '.repeat(450)}x`,
    // Two shapes still quadratic in a line's length (Security NIT on 38e4e0b8): closing brackets, and a CSS-like id.
    Array.from({ length: 19 }, () => `${')'.repeat(999)}x`).join('\n'),
    Array.from({ length: 19 }, () => `#${'l'.repeat(998)}x`).join('\n'),
  ];
  for (const text of nasty) {
    const started = performance.now();
    detectCode(text);
    assert.ok(performance.now() - started < 500, `${text.slice(0, 12)}…: ${Math.round(performance.now() - started)} ms`);
  }
  // The fixes keep what the patterns are for.
  assert.equal(detectCode('class User(val name: String, val age: Int = 0)').code, true);
  assert.equal(detectCode('div > ul li.active a {').code, true);
});

test('a fenced block is code only with something inside and a closing fence', () => {
  assert.equal(detectCode('Try this:\n```js\nfoo(bar)\n```\nthen reload.').code, true);
  assert.equal(detectCode('Try this:\n~~~\nsomething here\n~~~').code, true);
  assert.equal(detectCode('Notes for Friday\n```\n\n```\nbring the slides and the printed agenda').code, false);
  assert.equal(detectCode('Notes for Friday\n```\nbring the slides and the printed agenda for everyone').code, false);
});
