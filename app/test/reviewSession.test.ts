import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { app, net } from './electronStub';

// The store and settings live under userData; give this file its own so nothing else is touched.
const userData = mkdtempSync(path.join(tmpdir(), 'unvibe-review-session-'));
app.getPath = (): string => userData;

import type { BrowserWindow } from 'electron';
import type { ReviewRequestPayload } from '../src/core/protocol';
import { applyBuiltReview, explanationInFlight, gradeComprehension, initWidget, markUnderstood, panelRequestBusy, runReview, startComprehension, type ReviewSession } from '../src/main/review';
import { store } from '../src/main/store';
import { computeToday } from '../src/core/learning';
import { CONSENT_ITEMS } from '../src/core/consent';
import { consentStore } from '../src/main/consentStore';

// These tests are about explaining the person's own code, so the person has agreed to sending it
// (consent.test.ts covers what happens before that).
consentStore().agree([...CONSENT_ITEMS], 'unvibe');

/** Every request body the backend received, by path. */
const received: Array<{ path: string; body: ReviewRequestPayload }> = [];

/** When set, the question service answers with this HTTP status instead of a question. */
let quizStatus: number | null = null;
/** When set, the explanation service refuses with this response instead of explaining. */
let reviewRefusal: { status: number; body: Record<string, unknown> } | null = null;
/** When set, the explanation service streams these events instead of explaining. */
let reviewEvents: object[] | null = null;
/** When set, runs just before the explanation service answers (the request is already out). */
let beforeReviewAnswer: (() => void) | null = null;

/** A backend that explains code, answers questions differently, and writes one quiz question. */
net.fetch = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
  const url = new URL(String(input instanceof Request ? input.url : input));
  const body = typeof init?.body === 'string' ? (JSON.parse(init.body) as ReviewRequestPayload) : ({} as ReviewRequestPayload);
  received.push({ path: url.pathname, body });
  if (url.pathname === '/api/v1/reviews') {
    beforeReviewAnswer?.();
    if (reviewRefusal) return Response.json(reviewRefusal.body, { status: reviewRefusal.status });
    const text = body.question
      ? `ANSWER to "${body.question}"`
      : body.detail === 'short'
        ? `EXPLANATION at ${body.level}${body.variant === 'different' ? ' (different)' : ''}, short: it delays a call until input goes quiet.`
        : `EXPLANATION at ${body.level}${body.variant === 'different' ? ' (different)' : ''} of a debounce helper that waits for quiet input.`;
    const events = reviewEvents ?? [{ type: 'token', text }, { type: 'done', model: 'test', mock: false }];
    return new Response(events.map((ev) => `data: ${JSON.stringify(ev)}\n\n`).join(''), { headers: { 'content-type': 'text/event-stream' } });
  }
  if (url.pathname === '/api/v1/comprehension') {
    if (quizStatus) return Response.json({ error: 'unavailable' }, { status: quizStatus });
    return Response.json({ question: 'What does wait control?', options: ['Delay', 'Retries', 'Size', 'Order'], answerIndex: 0, concept: 'debounce', conceptLabel: 'Debounce', rationale: 'It is the quiet period.' });
  }
  return Response.json({ error: 'not_found' }, { status: 404 });
};

function panel(): { win: BrowserWindow; events: Array<Record<string, unknown>> } {
  const events: Array<Record<string, unknown>> = [];
  // Only webContents.send is used by the review module; the rest of BrowserWindow is irrelevant here.
  const win = { isDestroyed: () => false, webContents: { send: (_channel: string, ev: Record<string, unknown>) => events.push(ev) } } as unknown as BrowserWindow;
  return { win, events };
}

function session(level: ReviewSession['level']): ReviewSession {
  return {
    reviewId: `rv-${Math.random().toString(36).slice(2)}`,
    code: 'function debounce(fn, wait) {\n  let timer;\n  return (...args) => {\n    clearTimeout(timer);\n    timer = setTimeout(() => fn(...args), wait);\n  };\n}',
    sourceApp: 'Terminal',
    abort: null,
    recorded: false,
    level,
    mode: 'selection',
  };
}

const lesson = (id: string) => store().eventById(id);
const reviewBodies = () => received.filter((r) => r.path === '/api/v1/reviews').map((r) => r.body);

test('the panel is told the session depth, so a Beginner default shows and stays Beginner', () => {
  const { win, events } = panel();
  initWidget(win, session('beginner'), { autoStart: true });
  const init = events.find((ev) => ev.type === 'init');
  assert.equal(init?.level, 'beginner');
});

test('a follow-up answer never replaces the saved explanation, and the question does not stick', async () => {
  received.length = 0;
  const { win } = panel();
  const s = session('beginner');
  await runReview(win, s, { level: 'beginner' });
  const original = lesson(s.reviewId)?.explanation;
  assert.match(original ?? '', /^EXPLANATION at beginner/);

  await runReview(win, s, { level: 'beginner', question: 'What if wait is 0?' });
  assert.equal(reviewBodies().at(-1)?.question, 'What if wait is 0?');
  assert.equal(lesson(s.reviewId)?.explanation, original, 'the lesson keeps the explanation of the code');

  // A later depth change is an explanation again, not a second answer to the old question.
  await runReview(win, s, { level: 'advanced' });
  assert.equal(reviewBodies().at(-1)?.question, undefined);
  assert.match(lesson(s.reviewId)?.explanation ?? '', /^EXPLANATION at advanced/);

  // Test me quizzes the code, not the follow-up.
  await startComprehension(win, s);
  const quiz = received.filter((r) => r.path === '/api/v1/comprehension').at(-1)?.body;
  assert.equal(quiz?.question, undefined);
});

test('"Explain differently" applies to that request only', async () => {
  received.length = 0;
  const { win } = panel();
  const s = session('intermediate');
  await runReview(win, s, { level: 'intermediate' });
  await runReview(win, s, { level: 'intermediate', variant: 'different' });
  assert.equal(reviewBodies().at(-1)?.variant, 'different');
  assert.match(lesson(s.reviewId)?.explanation ?? '', /\(different\)/);
  await runReview(win, s, { level: 'advanced' });
  assert.equal(reviewBodies().at(-1)?.variant, 'default');
});

test('a selection explanation asks for the short answer; More detail sends it back and streams under it', async () => {
  received.length = 0;
  const { win, events } = panel();
  const s = session('beginner');
  await runReview(win, s, { level: 'beginner' });
  const first = reviewBodies().at(-1);
  assert.equal(first?.detail, 'short');
  assert.equal(first?.shortAnswer, undefined);
  const shortText = 'EXPLANATION at beginner, short: it delays a call until input goes quiet.';
  assert.equal(events.find((ev) => ev.type === 'status')?.short, true, 'the panel knows the answer is short before it streams');
  assert.equal(events.find((ev) => ev.type === 'done')?.short, true);
  assert.equal(lesson(s.reviewId)?.explanation, shortText);

  events.length = 0;
  await runReview(win, s, { level: 'beginner', moreDetail: true });
  const detail = reviewBodies().at(-1);
  assert.equal(detail?.detail, 'full');
  assert.equal(detail?.shortAnswer, shortText);
  assert.equal(detail?.question, undefined);
  // Every event of the detail run is tagged, so the panel keeps the short answer above it.
  assert.ok(events.filter((ev) => ev.type !== 'usage').every((ev) => ev.part === 'detail'), JSON.stringify(events));
  assert.equal(events.find((ev) => ev.type === 'status')?.resetQuiz, false);
  // The lesson keeps both, short answer first.
  assert.equal(lesson(s.reviewId)?.explanation, `${shortText}\n\nEXPLANATION at beginner of a debounce helper that waits for quiet input.`);

  // A new explanation (another depth) is short again and forgets the old short answer.
  await runReview(win, s, { level: 'advanced' });
  assert.equal(reviewBodies().at(-1)?.detail, 'short');
  assert.equal(reviewBodies().at(-1)?.shortAnswer, undefined);
  assert.equal(lesson(s.reviewId)?.explanation, 'EXPLANATION at advanced, short: it delays a call until input goes quiet.');
});

test('More detail without a finished short answer is an ordinary explanation; follow-up questions stay full', async () => {
  received.length = 0;
  const { win, events } = panel();
  const s = session('beginner');
  await runReview(win, s, { level: 'beginner', moreDetail: true });
  assert.equal(reviewBodies().at(-1)?.detail, 'short', 'nothing to go on from, so it is a new short answer');
  assert.ok(events.every((ev) => ev.part === undefined));

  await runReview(win, s, { level: 'beginner', question: 'Why wait?' });
  assert.equal(reviewBodies().at(-1)?.detail, 'full');
  assert.equal(reviewBodies().at(-1)?.shortAnswer, undefined);
});

test('an auto-mode capture asks for Suggested fixes on its explanation only; follow-ups, More detail and pressed captures never', async () => {
  received.length = 0;
  const { win } = panel();
  const auto: ReviewSession = { ...session('beginner'), suggestFixes: true };
  await runReview(win, auto, { level: 'beginner' });
  assert.equal(reviewBodies().at(-1)?.suggestFixes, true);
  assert.equal(reviewBodies().at(-1)?.detail, 'short');
  await runReview(win, auto, { level: 'beginner', moreDetail: true });
  assert.equal(reviewBodies().at(-1)?.suggestFixes, undefined, 'More detail');
  await runReview(win, auto, { level: 'beginner', question: 'Why wait?' });
  assert.equal(reviewBodies().at(-1)?.suggestFixes, undefined, 'a follow-up');
  await runReview(win, auto, { level: 'beginner', variant: 'different' });
  assert.equal(reviewBodies().at(-1)?.suggestFixes, true, 'Explain differently is still this selection\'s explanation');
  await startComprehension(win, auto);
  assert.ok(received.filter((r) => r.path === '/api/v1/comprehension').every((r) => r.body.suggestFixes === undefined), 'Test me');
  await runReview(win, session('beginner'), { level: 'beginner' });
  assert.equal(reviewBodies().at(-1)?.suggestFixes, undefined, 'a pressed capture');
});

test('a select-anywhere or auto-mode capture asks for dot points on its explanations, and More detail sends them back with the flag; follow-ups, Test me and pressed captures never', async () => {
  received.length = 0;
  const { win } = panel();
  const auto: ReviewSession = { ...session('beginner'), suggestFixes: true, points: true };
  const points = '- Waits for input to go quiet\n- `timer = setTimeout(() => fn(...args), wait);` restarts the wait\n- Only the last call runs\n\nNot sure: what calls it.';
  reviewEvents = [{ type: 'token', text: points }, { type: 'done', model: 'test', mock: false }];
  try {
    await runReview(win, auto, { level: 'beginner' });
  } finally {
    reviewEvents = null;
  }
  assert.equal(reviewBodies().at(-1)?.points, true);
  assert.equal(reviewBodies().at(-1)?.suggestFixes, true, 'with Suggested fixes after the points');
  assert.equal(reviewBodies().at(-1)?.detail, 'short');
  await runReview(win, auto, { level: 'beginner', moreDetail: true });
  const detail = reviewBodies().at(-1);
  assert.equal(detail?.detail, 'full');
  assert.equal(detail?.shortAnswer, points, 'the points go back as the short answer');
  assert.equal(detail?.points, true, 'so More detail opens with the sentences they replaced');
  assert.equal(detail?.suggestFixes, undefined);
  await runReview(win, auto, { level: 'beginner', question: 'Why wait?' });
  assert.equal(reviewBodies().at(-1)?.points, undefined, 'a follow-up');
  await runReview(win, auto, { level: 'advanced' });
  assert.equal(reviewBodies().at(-1)?.points, true, 'another depth is still this selection\'s explanation');
  await runReview(win, auto, { level: 'advanced', variant: 'different' });
  assert.equal(reviewBodies().at(-1)?.points, true, 'so is Explain differently');
  await startComprehension(win, auto);
  assert.ok(received.filter((r) => r.path === '/api/v1/comprehension').every((r) => r.body.points === undefined), 'Test me');
  const pressed = session('beginner');
  await runReview(win, pressed, { level: 'beginner' });
  assert.equal(reviewBodies().at(-1)?.points, undefined, 'a pressed capture');
  await runReview(win, pressed, { level: 'beginner', moreDetail: true });
  assert.equal(reviewBodies().at(-1)?.points, undefined, 'its More detail');
});

test('an explanation counts as in flight from its start until its answer ends', async () => {
  const { win } = panel();
  let during: boolean | null = null;
  beforeReviewAnswer = () => { during = explanationInFlight(); };
  try {
    assert.equal(explanationInFlight(), false);
    const run = runReview(win, session('beginner'), { level: 'beginner' });
    assert.equal(explanationInFlight(), true, 'from the start');
    await run;
    assert.equal(during, true, 'while the request is out');
    assert.equal(explanationInFlight(), false, 'after the answer');
    reviewRefusal = { status: 500, body: { error: 'boom' } };
    await runReview(win, session('beginner'), { level: 'beginner' });
    assert.equal(explanationInFlight(), false, 'after a failure');
  } finally {
    beforeReviewAnswer = null;
    reviewRefusal = null;
  }
});

test('a link-captured review sends nothing until Explain, then exactly one request', async () => {
  received.length = 0;
  const { win, events } = panel();
  const s = { ...session('intermediate'), awaitingConfirm: true };
  initWidget(win, s, { autoStart: true });
  const init = events.find((ev) => ev.type === 'init');
  assert.deepEqual([init?.confirm, init?.autoStart], [true, false], 'the panel asks first, even when a caller asks to auto-start');
  await runReview(win, s, { level: 'intermediate' });
  assert.equal(reviewBodies().length, 0, 'nothing is sent while the panel waits for Explain');
  s.awaitingConfirm = false; // what Explain (widget:request) does
  await runReview(win, s, { level: 'intermediate' });
  assert.equal(reviewBodies().length, 1);
});

test('a Linux highlight capture shows the text as the last highlight and calls the provider 0 times before Explain', async () => {
  received.length = 0;
  const { win, events } = panel();
  const s = { ...session('intermediate'), awaitingConfirm: true, confirmFrom: 'highlight' as const };
  initWidget(win, s, { autoStart: true });
  const init = events.find((ev) => ev.type === 'init');
  assert.deepEqual([init?.confirm, init?.confirmFrom, init?.autoStart], [true, 'highlight', false]);
  assert.equal(init?.type === 'init' && init.preview, s.code, 'the person sees the exact text before anything is sent');
  await runReview(win, s, { level: 'intermediate' });
  assert.equal(reviewBodies().length, 0, 'no provider call while the highlight waits for Explain');
  s.awaitingConfirm = false; // what Explain (widget:request) does
  await runReview(win, s, { level: 'intermediate' });
  assert.equal(reviewBodies().length, 1);
});

test('a file or brief built over a waiting link capture runs as the person\'s own pick', () => {
  const { win, events } = panel();
  const s = { ...session('intermediate'), awaitingConfirm: true };
  applyBuiltReview(s, {
    payload: { scope: 'selection', level: 'advanced', context: { language: 'typescript', primaryFile: 'picked.ts', projectStructure: [], imports: [], code: 'const picked = true;' } },
    displayCode: 'const picked = true;',
    file: 'picked.ts',
    mode: 'selection',
  });
  initWidget(win, s, { autoStart: true });
  const init = events.find((ev) => ev.type === 'init');
  assert.deepEqual([s.awaitingConfirm, init?.confirm, init?.autoStart], [false, false, true]);
});

test('a Test me failure stays in the quiz and leaves the finished explanation on screen', async () => {
  const { win, events } = panel();
  const s = session('intermediate');
  await runReview(win, s, { level: 'intermediate' });
  const before = events.length;
  quizStatus = 503;
  try {
    await startComprehension(win, s);
  } finally {
    quizStatus = null;
  }
  const after = events.slice(before);
  // A panel-level error replaces the explanation with "Couldn't explain that" and a Retry that re-runs (and re-meters) it.
  assert.deepEqual(after.filter((ev) => ev.type === 'error'), []);
  assert.equal(after.filter((ev) => ev.type === 'quizError').length, 1);
  assert.match(lesson(s.reviewId)?.explanation ?? '', /^EXPLANATION at intermediate/);
});

test('a server 402 pro_required opens the Pro upgrade panel, not the plan limit', async () => {
  const { win, events } = panel();
  const s = session('intermediate');
  reviewRefusal = { status: 402, body: { error: 'pro_required', message: 'Git diff explanations, change briefs and since last understood compares are included with Unvibe Pro.', upgradePath: '/plan' } };
  try {
    await runReview(win, s, { level: 'intermediate' });
  } finally {
    reviewRefusal = null;
  }
  const errors = events.filter((ev) => ev.type === 'error');
  assert.equal(errors.length, 1);
  assert.equal(errors[0]?.code, 'pro_required');
  assert.equal(errors[0]?.upgradePath, '/plan');
  assert.match(String(errors[0]?.message), /included with Unvibe Pro/);
});

test('the service\'s error text reaches the panel only as a capped string, streamed or refused', async () => {
  const hostile: unknown[] = [{ html: '<img src=x onerror=alert(1)>' }, ['a'], 42, '   '];
  const firstError = async (setup: () => void): Promise<unknown> => {
    const { win, events } = panel();
    setup();
    try {
      await runReview(win, session('intermediate'), { level: 'intermediate' });
    } finally {
      reviewEvents = null;
      reviewRefusal = null;
    }
    return events.find((ev) => ev.type === 'error')?.message;
  };
  assert.equal(await firstError(() => { reviewEvents = [{ type: 'error', message: ` ${'r'.repeat(1_000)} ` }]; }), 'r'.repeat(300));
  assert.equal(await firstError(() => { reviewRefusal = { status: 413, body: { error: 'too_long', message: 'q'.repeat(1_000) } }; }), 'q'.repeat(300));
  for (const message of hostile) {
    assert.equal(await firstError(() => { reviewEvents = [{ type: 'error', message }]; }), 'The explanation service could not complete that request. Please try again.', `streamed ${JSON.stringify(message)}`);
    assert.equal(
      await firstError(() => { reviewRefusal = { status: 429, body: { error: 'plan_limit_reached', message } }; }),
      'You have used this plan\'s explanations for now. Open Plan & usage to see when they reset or to upgrade.',
      `refused ${JSON.stringify(message)}`,
    );
  }
});

test('a review that started before a wipe saves no lesson when its answer arrives, and the next run does', async () => {
  const { win, events } = panel();
  const s = session('intermediate');
  // The wipe (account deletion or Erase everything) lands while the request is out; this panel was not closed.
  beforeReviewAnswer = () => store().wipeEverything();
  try {
    await runReview(win, s, { level: 'intermediate' });
  } finally {
    beforeReviewAnswer = null;
  }
  assert.ok(events.some((ev) => ev.type === 'done'), 'the answer still arrived');
  assert.equal(lesson(s.reviewId), undefined, 'no lesson written into the wiped store');
  assert.deepEqual(store().events(), []);
  await runReview(win, s, { level: 'intermediate' });
  assert.match(lesson(s.reviewId)?.explanation ?? '', /^EXPLANATION at intermediate/, 'a run started after the wipe is saved');
});

test('"Got it" on a panel that outlived a wipe saves no file snapshot; after a new run it does', async () => {
  const { win, events } = panel();
  const file = `wipe-${Math.random().toString(36).slice(2)}.js`;
  const s: ReviewSession = { ...session('intermediate'), file, snapshotText: 'function debounce(fn, wait) {}' };
  await runReview(win, s, { level: 'intermediate' });
  assert.ok(lesson(s.reviewId), 'the run was saved before the wipe');
  // The wipe lands while this panel is still open, then the person presses Got it.
  store().wipeEverything();
  markUnderstood(win, s);
  assert.equal(store().fileSnapshot(file), undefined, 'no snapshot written into the wiped store');
  assert.deepEqual(store().events(), []);
  assert.ok(!events.some((ev) => ev.type === 'understood'));
  // A run started after the wipe is new learning: Got it saves it and its snapshot.
  await runReview(win, s, { level: 'intermediate' });
  markUnderstood(win, s);
  assert.ok(store().fileSnapshot(file), 'a run started after the wipe saves its snapshot');
  assert.equal(lesson(s.reviewId)?.outcome, 'understood');
});

test('a correct quiz answer on a panel that outlived a wipe saves no snapshot; after a new run it does', async () => {
  const { win, events } = panel();
  const file = `quiz-wipe-${Math.random().toString(36).slice(2)}.js`;
  const s: ReviewSession = { ...session('intermediate'), file, snapshotText: 'function debounce(fn, wait) {}' };
  await runReview(win, s, { level: 'intermediate' });
  await startComprehension(win, s);
  assert.ok(lesson(s.reviewId));
  store().wipeEverything();
  gradeComprehension(win, s, 0);
  assert.equal(store().fileSnapshot(file), undefined, 'no snapshot written into the wiped store');
  assert.deepEqual(store().events(), []);
  assert.ok(!events.some((ev) => ev.type === 'graded'));
  await runReview(win, s, { level: 'intermediate' });
  await startComprehension(win, s);
  gradeComprehension(win, s, 0);
  assert.ok(store().fileSnapshot(file));
  assert.equal(lesson(s.reviewId)?.outcome, 'understood');
});

test('review streams forward only the token, done and error events the service sends', async () => {
  const appOnly = ['init', 'understood', 'pinned', 'status', 'consent', 'consentNeeded', 'blocked', 'quizError', 'cancelled', 'question', 'graded', 'usage'];
  const { win, events } = panel();
  // Forwarded events are rebuilt without extra fields, so the stream's own values mark them.
  reviewEvents = [...appOnly, 'token', 'error', 'unhandled', 'constructor', '', 'done'].map((type) => ({
    type, text: 'marker words', message: 'marker notice', model: 'marker-model', mock: false,
  }));
  try {
    await runReview(win, session('intermediate'), { level: 'intermediate' });
  } finally {
    reviewEvents = null;
  }
  const fromStream = events.filter((ev) => ev.text === 'marker words' || ev.message === 'marker notice' || ev.model === 'marker-model');
  assert.deepEqual(fromStream.map((ev) => ev.type), ['token', 'error', 'done']);
});

test('streamed token, done and error events reach the panel with only their checked fields', async () => {
  const { win, events } = panel();
  const extras = { html: '<img src=x onerror=alert(1)>', extra: { nested: { deep: ['x'] } }, tabId: 'other-tab' };
  reviewEvents = [
    { type: 'token', text: 'Kept words.', ...extras },
    { type: 'token', text: { html: '<b>not text</b>' }, ...extras },
    { type: 'error', message: { html: '<b>x</b>' }, code: 'pro_required', upgradePath: 'https://elsewhere.test', ...extras },
    { type: 'done', model: 'service-model', mock: 'yes', ...extras },
    { type: 'done', model: { name: 'x' }, mock: true, ...extras },
    { type: 'done', model: 'm'.repeat(500), mock: false, ...extras },
  ];
  try {
    await runReview(win, session('intermediate'), { level: 'intermediate' });
  } finally {
    reviewEvents = null;
  }
  const streamed = events.filter((ev) => ev.type === 'token' || ev.type === 'done' || ev.type === 'error');
  // `short` is the app's own flag (this run asked for the short answer), never a field the service sent.
  assert.deepEqual(streamed, [
    { type: 'token', text: 'Kept words.' },
    { type: 'error', message: 'The explanation service could not complete that request. Please try again.' },
    { type: 'done', model: 'service-model', mock: false, short: true },
    { type: 'done', model: undefined, mock: true, short: true },
    { type: 'done', model: 'm'.repeat(80), mock: false, short: true },
  ]);
  for (const ev of streamed) {
    const expected = ev.type === 'token' ? ['text', 'type'] : ev.type === 'error' ? ['message', 'type'] : ['mock', 'model', 'short', 'type'];
    assert.deepEqual(Object.keys(ev).sort(), expected);
    assert.ok(Object.values(ev).every((value) => value === undefined || typeof value === 'string' || typeof value === 'boolean'), JSON.stringify(ev));
  }
});

test("the service's error is the last word: a stream that ends on it shows that message, not the cut-off notice", async () => {
  const { win, events } = panel();
  reviewEvents = [{ type: 'error', message: 'AI features are paused for maintenance. Back soon.' }];
  try {
    await runReview(win, session('intermediate'), { level: 'intermediate' });
  } finally {
    reviewEvents = null;
  }
  assert.deepEqual(events.filter((ev) => ev.type === 'error').map((ev) => ev.message), ['AI features are paused for maintenance. Back soon.']);
});

test('a stream that stops with neither done nor an error still says it was cut off', async () => {
  const { win, events } = panel();
  reviewEvents = [{ type: 'token', text: 'Half an' }];
  try {
    await runReview(win, session('intermediate'), { level: 'intermediate' });
  } finally {
    reviewEvents = null;
  }
  assert.deepEqual(events.filter((ev) => ev.type === 'error').map((ev) => ev.message), ['The explanation ended before it was complete. Please try again.']);
});

test('Test me asks quick-check, scenario, recall, then makes no fourth request', async () => {
  received.length = 0;
  const { win, events } = panel();
  const s = session('intermediate');
  await runReview(win, s, { level: s.level });
  for (let i = 0; i < 4; i++) {
    await startComprehension(win, s);
    gradeComprehension(win, s, 0);
  }
  assert.deepEqual(received.filter((r) => r.path === '/api/v1/comprehension').map((r) => r.body.quizMode),
    ['quick-check', 'scenario', 'recall'], 'exactly three requests in angle order');
  assert.deepEqual(events.filter((ev) => ev.type === 'question').map(({ index, total, mode }) => ({ index, total, mode })), [
    { index: 1, total: 3, mode: 'quick-check' },
    { index: 2, total: 3, mode: 'scenario' },
    { index: 3, total: 3, mode: 'recall' },
  ]);
});

test('a new explanation resets Test me, but a follow-up does not', async () => {
  received.length = 0;
  const { win, events } = panel();
  const s = session('intermediate');
  await runReview(win, s, { level: s.level });
  await startComprehension(win, s);
  await runReview(win, s, { level: s.level, question: 'Why wait?' });
  await startComprehension(win, s);
  await runReview(win, s, { level: 'advanced', variant: 'different' });
  await startComprehension(win, s);
  assert.deepEqual(received.filter((r) => r.path === '/api/v1/comprehension').map((r) => r.body.quizMode),
    ['quick-check', 'scenario', 'quick-check'], 'new explanation starts again at quick-check');
  assert.equal(events.filter((ev) => ev.type === 'question').at(-1)?.index, 1);
});

test('a wrong answer then a right answer stays needs_review for this explanation', async () => {
  const { win, events } = panel();
  const s = session('intermediate');
  await runReview(win, s, { level: s.level });
  await startComprehension(win, s);
  gradeComprehension(win, s, 1);
  await startComprehension(win, s);
  gradeComprehension(win, s, 0);
  assert.equal(lesson(s.reviewId)?.outcome, 'needs_review', 'a later right answer must not clear a miss');
  assert.equal(events.filter((ev) => ev.type === 'graded').at(-1)?.hasMissed, true);
  await runReview(win, s, { level: 'advanced' });
  await startComprehension(win, s);
  gradeComprehension(win, s, 0);
  assert.equal(lesson(s.reviewId)?.outcome, 'understood', 'a new explanation starts a fresh outcome');
});

test('a Test me answer counts toward today\'s goal; "Got it" alone does not', async () => {
  const { win } = panel();
  const s = session('intermediate');
  await runReview(win, s, { level: s.level });
  markUnderstood(win, s);
  assert.deepEqual(computeToday([lesson(s.reviewId)!], new Date()), { explained: true, answered: false }, 'Got it is not an answer');
  await startComprehension(win, s);
  gradeComprehension(win, s, 1);
  assert.deepEqual(computeToday([lesson(s.reviewId)!], new Date()), { explained: true, answered: true }, 'a graded Test me answer, even a wrong one');
});

test('all right answers stay understood and save the snapshot and callback only once', async () => {
  const { win } = panel();
  const file = `quiz-once-${Math.random().toString(36).slice(2)}.js`;
  let understood = 0;
  const s: ReviewSession = { ...session('intermediate'), file, snapshotText: 'original', onUnderstood: () => { understood++; } };
  await runReview(win, s, { level: s.level });
  for (let i = 0; i < 3; i++) {
    await startComprehension(win, s);
    gradeComprehension(win, s, 0);
    s.snapshotText = 'must not overwrite first snapshot';
  }
  assert.equal(lesson(s.reviewId)?.outcome, 'understood');
  assert.equal(understood, 1, 'only the first right answer calls onUnderstood');
  assert.equal(store().fileSnapshot(file)?.text, 'original', 'only the first right answer saves the snapshot');
});

test('question allowance refusals keep the explanation and use the existing plan wording', async () => {
  const { win, events } = panel();
  const s = session('intermediate');
  await runReview(win, s, { level: s.level });
  try {
    for (const status of [402, 429]) {
      quizStatus = status;
      await startComprehension(win, s);
      assert.equal(events.filter((ev) => ev.type === 'quizError').at(-1)?.message,
        'Your plan limit has been reached. Open Plan & usage to review options.', `allowance status ${status}`);
    }
  } finally {
    quizStatus = null;
  }
  await startComprehension(win, s);
  assert.equal(events.filter((ev) => ev.type === 'question').at(-1)?.index, 1, 'refusals do not consume a question position');
  assert.match(lesson(s.reviewId)?.explanation ?? '', /^EXPLANATION/);
});

/** A capture in a trial build: the app took one selection credit before the request (main.ts takeSelectionCredit). */
function capturedWithCredit(level: ReviewSession['level']): ReviewSession {
  assert.equal(store().consumeBetaSelectedCodePrompt().ok, true);
  return { ...session(level), selectionCredit: 'held' };
}
const creditsUsed = () => store().betaSelectedCodeUsage().used;

test('REG-83: a refused or broken explanation gives its selection credit back; a finished one keeps it', async () => {
  const { win } = panel();
  const refusals: Array<[string, () => void]> = [
    ['AI paused (streamed error)', () => { reviewEvents = [{ type: 'error', message: 'AI features are paused for maintenance. Back soon.' }]; }],
    ['503 from the service', () => { reviewRefusal = { status: 503, body: { error: 'ai_paused', message: 'AI features are paused for maintenance. Back soon.' } }; }],
    ['a stream cut off before done', () => { reviewEvents = [{ type: 'token', text: 'Half an' }]; }],
  ];
  for (const [label, refuse] of refusals) {
    const before = creditsUsed();
    const s = capturedWithCredit('beginner');
    assert.equal(creditsUsed(), before + 1);
    refuse();
    try {
      await runReview(win, s, { level: 'beginner' });
    } finally {
      reviewEvents = null;
      reviewRefusal = null;
    }
    assert.equal(creditsUsed(), before, `${label}: the credit is back`);
    assert.equal(s.selectionCredit, 'returned', label);
  }

  const before = creditsUsed();
  const s = capturedWithCredit('beginner');
  await runReview(win, s, { level: 'beginner' });
  assert.equal(creditsUsed(), before + 1, 'an explanation that arrives uses its credit');
  assert.equal(s.selectionCredit, undefined);
  // Later runs on the same capture (another depth, a follow-up) neither take nor give back a credit.
  reviewRefusal = { status: 503, body: { error: 'ai_paused', message: 'Paused.' } };
  try {
    await runReview(win, s, { level: 'advanced' });
    await runReview(win, s, { level: 'advanced', question: 'Why?' });
  } finally {
    reviewRefusal = null;
  }
  assert.equal(creditsUsed(), before + 1);
});

test('REG-83: trying again after a refund takes the credit again, and is refused once credits are used up', async () => {
  const { win, events } = panel();
  const before = creditsUsed();
  const s = capturedWithCredit('beginner');
  reviewEvents = [{ type: 'error', message: 'Paused.' }];
  try {
    await runReview(win, s, { level: 'beginner' });
  } finally {
    reviewEvents = null;
  }
  assert.equal(creditsUsed(), before);
  await runReview(win, s, { level: 'beginner' });
  assert.equal(creditsUsed(), before + 1, 'the retry that explained paid for it');
  assert.equal(s.selectionCredit, undefined);

  // Credits used up while a refunded capture waits: its retry sends nothing and says why.
  const t = capturedWithCredit('beginner');
  reviewEvents = [{ type: 'error', message: 'Paused.' }];
  try {
    await runReview(win, t, { level: 'beginner' });
  } finally {
    reviewEvents = null;
  }
  while (store().consumeBetaSelectedCodePrompt().ok) { /* use up the rest */ }
  received.length = 0;
  events.length = 0;
  await runReview(win, t, { level: 'beginner' });
  assert.equal(reviewBodies().length, 0, 'no request without a credit');
  assert.match(String(events.find((ev) => ev.type === 'error')?.message), /selected-code prompts/);
  assert.equal(t.selectionCredit, 'returned');
});

test('a second Explain or Retry press while the first explanation runs is dropped; a question or More detail is not', async () => {
  const { win } = panel();
  const s = session('beginner');
  const other = session('beginner');
  const seen: Record<string, boolean> = {};
  // The press arrives while the first request is already out (a double-click lands before the panel hears back).
  beforeReviewAnswer = () => {
    seen.explain = panelRequestBusy(s, { level: 'beginner' });
    seen.different = panelRequestBusy(s, { level: 'beginner', variant: 'different' });
    seen.question = panelRequestBusy(s, { level: 'beginner', question: 'Why wait?' });
    seen.detail = panelRequestBusy(s, { level: 'beginner', moreDetail: true });
    seen.otherPanel = panelRequestBusy(other, { level: 'beginner' });
  };
  try {
    await runReview(win, s, { level: 'beginner' });
  } finally {
    beforeReviewAnswer = null;
  }
  assert.deepEqual(seen, { explain: true, different: true, question: false, detail: false, otherPanel: false });
  assert.equal(panelRequestBusy(s, { level: 'beginner' }), false, 'once it has ended, the next press runs');
});

test('a run started outside the panel (⌃U, Study, the sample) holds a mid-run press too; a question does not', async () => {
  const { win } = panel();
  const s = session('beginner');
  const busy: boolean[] = [];
  beforeReviewAnswer = () => busy.push(panelRequestBusy(s, { level: 'beginner' }));
  try {
    // A new capture that starts over while one runs: both are marked, and the panel is free only after both end.
    await Promise.all([runReview(win, s, { level: 'beginner' }), runReview(win, s, { level: 'intermediate' })]);
    assert.equal(panelRequestBusy(s, { level: 'beginner' }), false);
    await runReview(win, s, { level: 'beginner', question: 'Why wait?' });
  } finally {
    beforeReviewAnswer = null;
  }
  assert.deepEqual(busy, [true, true, false]);
});

test('a refused explanation frees the panel, so Retry runs', async () => {
  const { win } = panel();
  const s = session('beginner');
  reviewRefusal = { status: 503, body: { error: 'unavailable' } };
  try {
    await runReview(win, s, { level: 'beginner' });
  } finally {
    reviewRefusal = null;
  }
  assert.equal(panelRequestBusy(s, { level: 'beginner' }), false);
});
