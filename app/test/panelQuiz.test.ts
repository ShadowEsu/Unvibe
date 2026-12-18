import test from 'node:test';
import assert from 'node:assert/strict';
import { renderToStaticMarkup } from 'react-dom/server';
import { createElement } from 'react';
import { QuizActions, QuizCard, quizCount, quizKind, type Quiz } from '../src/renderer/widget/panelQuiz';
import { plainSyntax } from './plainSyntax';

const noop = () => undefined;
const base: Quiz = {
  phase: 'answering', question: 'When does fn run?', options: ['On the first call', 'Every 300 ms', 'Once, 300 ms after the last call', 'Never'], index: 1, total: 3, mode: 'scenario',
};
const card = (quiz: Quiz, pick: number | null = null) => plainSyntax(renderToStaticMarkup(createElement(QuizCard, { quiz, depth: 'Advanced', pick, onPick: noop })));
const graded = (over: Partial<Quiz>): Quiz => ({ ...base, phase: 'graded', choice: 2, answerIndex: 2, correct: true, rationale: 'Every call clears the old timer.', ...over });
const verdict = (html: string) => /<p class="ob-verdict__line"[^>]*>(.*?)<\/p>/.exec(html)?.[1] ?? '';
const actions = (quiz: Quiz, pick: number | null = null) => [...renderToStaticMarkup(createElement(QuizActions, { quiz, pick, onCheck: noop, onAnother: noop, onRetry: noop, onClose: noop }))
  .matchAll(/<button[^>]*class="([^"]+)"[^>]*>(.*?)<\/button>/g)].map((m) => `${m[1]}:${m[2].replace(/<[^>]+>/g, '')}`);

test('the kicker says which question this is, and what kind at which depth', () => {
  assert.equal(quizCount(base), 'Question 1 of 3');
  assert.equal(quizCount({ ...base, index: 2 }), 'Question 2 of 3');
  assert.equal(quizKind(base, 'Advanced'), 'Prove it · Advanced');
  assert.equal(quizKind({ ...base, mode: 'quick-check' }, 'Beginner'), 'Beginner');
});

test('each verdict is main\'s line, verbatim, with Vibe in the matching mood', () => {
  const cases: Array<[Partial<Quiz>, string, string, string]> = [
    [{ correct: true }, 'Correct. That one is understood.', 'celebrate', 'is-ok'],
    [{ correct: true, hasMissed: true }, 'Correct. Earlier misses are saved to revisit.', 'celebrate', 'is-ok'],
    [{ correct: false, choice: 0 }, 'Not quite. Saved to revisit.', 'confused', 'is-no'],
  ];
  for (const [over, line, mood, kind] of cases) {
    const html = card(graded(over));
    assert.equal(verdict(html), line);
    assert.match(html, new RegExp(`<div class="ob-verdict ${kind}">`), line);
    assert.match(html, new RegExp(`<span aria-hidden="true"><[^>]*class="buddy buddy--${mood}`), 'Vibe is decoration beside the line');
  }
});

test('rows carry key tiles 1 to 4; once graded the right one gets the check, a wrong pick the × and the rest switch off', () => {
  const html = card(graded({ correct: false, choice: 0 }));
  const rows = [...html.matchAll(/<button[^>]*class="(ob-opt[^"]*)"[^>]*><kbd class="ob-opt__key" aria-hidden="true">(.)<\/kbd>/g)].map((m) => `${m[1]}:${m[2]}`);
  assert.deepEqual(rows, ['ob-opt is-picked is-wrong:1', 'ob-opt is-off:2', 'ob-opt is-right:3', 'ob-opt is-off:4']);
  assert.equal((html.match(/ob-opt__mark--right/g) ?? []).length, 1);
  assert.equal((html.match(/ob-opt__mark--wrong/g) ?? []).length, 1);
  assert.ok(!html.includes('✓'), 'JetBrains Mono has no ✓: the check is an icon');
});

test('the end line is plain text under the verdict, and only after the last question', () => {
  assert.ok(!card(graded({ index: 1 })).includes('ob-quiz__end'));
  const last = card(graded({ index: 3 }));
  assert.match(last, /<p class="ob-quiz__end">All three right\.<\/p>/);
  assert.match(card(graded({ index: 3, hasMissed: true })), /That&#x27;s all three for this code\. Missed ones come back in your review queue\./);
});

test('the question can take focus and the rows are pressable until answered', () => {
  const html = card(base);
  const h2 = /<h2([^>]*)>When does fn run\?<\/h2>/.exec(html)?.[1] ?? '';
  assert.match(h2, /class="ob-quiz__q"/);
  assert.match(h2, /tabindex="-1"/);
  assert.equal((html.match(/<button[^>]*disabled=""/g) ?? []).length, 0);
  assert.equal((card(graded({})).match(/<button[^>]*disabled=""/g) ?? []).length, 4);
});

test('code in the question, the options and the reasoning shows as a code chip, never raw backticks or HTML', () => {
  const quiz = graded({
    question: 'After `const d = debounce(log, 200)`, what does `d(\'c\')` do?',
    options: ['Runs `log` once, 200 ms after `d(\'c\')`', 'Runs <b>twice</b>', 'It throws, see [[cite:debounce.ts:3]]', 'Nothing'],
    choice: 0, answerIndex: 0,
    rationale: 'Each call clears the timer, so only the last `d(...)` schedules `log`.',
  });
  const html = card(quiz);
  const q = /<h2[^>]*>(.*?)<\/h2>/.exec(html)?.[1] ?? '';
  assert.equal(q, 'After <code class="inline">const d = debounce(log, 200)</code>, what does <code class="inline">d(&#x27;c&#x27;)</code> do?');
  const first = /<span class="ob-opt__text">(.*?)<\/span>/.exec(html)?.[1] ?? '';
  assert.equal(first, 'Runs <code class="inline">log</code> once, 200 ms after <code class="inline">d(&#x27;c&#x27;)</code>');
  assert.match(html, /<p class="ob-quiz__why">Each call clears the timer, so only the last <code class="inline">d\(\.\.\.\)<\/code> schedules <code class="inline">log<\/code>\.<\/p>/);
  assert.ok(!html.includes('`'), 'no raw backtick is left');
  // Text from the model is text: markup in it is shown escaped, not run.
  assert.ok(html.includes('Runs &lt;b&gt;twice&lt;/b&gt;') && !html.includes('<b>'));
  // A model-written cite is a plain text chip: nothing interactive ends up nested inside an option's <button>.
  const rows = [...html.matchAll(/<button[^>]*class="ob-opt[^"]*"[^>]*>(.*?)<\/button>/g)].map((m) => m[1]);
  assert.equal(rows.length, 4);
  assert.match(rows[2]!, /<span class="cite" title="[^"]*">/);
  for (const row of rows) assert.doesNotMatch(row, /<(?:button|a|input|select|textarea|label)\b|tabindex|href=/i);
});

test('a press selects a row without grading it', () => {
  const html = card(base, 2);
  const rows = [...html.matchAll(/<button[^>]*class="(ob-opt[^"]*)"/g)].map((m) => m[1]);
  assert.deepEqual(rows, ['ob-opt', 'ob-opt', 'ob-opt is-picked', 'ob-opt']);
  assert.ok(!html.includes('ob-opt__mark'), 'nothing is marked before Check');
});

test('the footer offers Check while a question is open, then the next question or a way back', () => {
  assert.deepEqual(actions(base), ['ob-btn ob-btn--small:Check↵']);
  assert.match(renderToStaticMarkup(createElement(QuizActions, { quiz: base, pick: null, onCheck: noop, onAnother: noop, onRetry: noop, onClose: noop })), /Press 1 to 4, then Return.*disabled=""/);
  assert.doesNotMatch(renderToStaticMarkup(createElement(QuizActions, { quiz: base, pick: 1, onCheck: noop, onAnother: noop, onRetry: noop, onClose: noop })), /disabled=""/);
  assert.deepEqual(actions(graded({ index: 1 })), ['ob-btn ob-btn--small:Another question', 'ob-btn ob-btn--small ghost:Hide question']);
  assert.deepEqual(actions(graded({ index: 3 })), ['ob-btn ob-btn--small:Hide question']);
  assert.deepEqual(actions({ phase: 'failed', error: 'x' }), ['ob-btn ob-btn--small:Try again', 'ob-btn ob-btn--small ghost:Hide']);
});
