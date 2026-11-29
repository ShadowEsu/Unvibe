import test from 'node:test';
import assert from 'node:assert/strict';
import type { WidgetEvent } from '../src/main/review';
import type { SecretFinding } from '../src/core/secretFilter';
import { FOLLOW_UP_BLOCKED, freshState, heldFollowUp, reduceEvent, type PanelState } from '../src/renderer/widget/panelState';

const finding = { rule: 'high-entropy-string', severity: 'suspect', file: 'question', line: 1, masked: 'Xq7f••••Qe' } satisfies SecretFinding;
const consent = { type: 'consent', findings: [finding] } satisfies WidgetEvent;

/** An explanation on screen with one follow-up in the thread (on its way unless said otherwise). */
function withFollowUp(question: string, phase: 'waiting' | 'done' = 'waiting'): PanelState {
  return {
    ...freshState(),
    phase: 'done',
    text: 'The answer.',
    followUps: [{ id: 1, question, answer: phase === 'done' ? 'Because.' : '', phase }],
  };
}

test('a follow-up held for a possible secret keeps its exact question; editing the Ask field never changes what Send anyway sends', () => {
  const held = reduceEvent(withFollowUp('Is Xq7fP2vL9mZr4Tb8Kw1Nc6Hy3Ds5Gj0Qe right?'), consent);
  assert.equal(held.phase, 'consent');
  assert.deepEqual(held.followUps, []);
  assert.equal(held.refusedQuestion, 'Is Xq7fP2vL9mZr4Tb8Kw1Nc6Hy3Ds5Gj0Qe right?');
  // The field is edited while the sheet shows (or before Send anyway): consent still covers only the held text.
  const edited = { ...held, ask: 'something else entirely' };
  assert.equal(heldFollowUp(edited), 'Is Xq7fP2vL9mZr4Tb8Kw1Nc6Hy3Ds5Gj0Qe right?');
});

test('a follow-up held for the AI agreement keeps its question too', () => {
  const held = reduceEvent(withFollowUp('Why a closure?'), { type: 'consentNeeded', provider: 'unvibe' } satisfies WidgetEvent);
  assert.equal(held.phase, 'aiConsent');
  assert.equal(heldFollowUp(held), 'Why a closure?');
});

test('a sheet about the explanation itself holds no question, so Send anyway re-sends the explanation', () => {
  const s = reduceEvent({ ...freshState(), phase: 'ready', ask: 'typed but never sent' }, consent);
  assert.equal(s.phase, 'consent');
  assert.equal(heldFollowUp(s), null);
});

test('an answered follow-up is never held: a later sheet about the explanation sends no old question with consent', () => {
  const s = reduceEvent(withFollowUp('Why a closure?', 'done'), consent);
  assert.equal(s.phase, 'consent');
  assert.equal(heldFollowUp(s), null);
  assert.deepEqual(s.followUps.map((f) => f.question), ['Why a closure?']);
});

test('a credential in a follow-up stays in the Ask thread and the answer stays on Explain', () => {
  // Main found a credential in the question (its scan isn't part of this reducer, so the words don't matter here).
  const s = reduceEvent(withFollowUp('Why does my access key fail?'), { type: 'blocked', findings: [{ ...finding, severity: 'block' }] } satisfies WidgetEvent);
  assert.equal(s.phase, 'done');
  assert.equal(s.text, 'The answer.');
  assert.equal(s.refusedQuestion, '');
  assert.deepEqual(s.followUps.map((f) => [f.phase, f.error]), [['error', FOLLOW_UP_BLOCKED]]);
});

test('a new selection drops a held question', () => {
  const held = reduceEvent(withFollowUp('Why a closure?'), consent);
  const next = reduceEvent(held, { type: 'init', hasCode: true, providerName: 'Unvibe', level: 'beginner' } satisfies WidgetEvent);
  assert.equal(heldFollowUp(next), null);
});

test('a new explanation shows the depth main runs, so a later press main dropped does not stay selected', () => {
  // Done at Intermediate; Advanced is pressed (main starts it), then Expert too before main answers (main drops it).
  const pressedTwice: PanelState = { ...freshState(), phase: 'done', text: 'An answer.', level: 'expert' };
  const running = reduceEvent(pressedTwice, { type: 'status', message: 'thinking', level: 'advanced' } satisfies WidgetEvent);
  assert.deepEqual([running.phase, running.level], ['streaming', 'advanced']);
  // A follow-up's or More detail's status carries no depth and leaves the control alone.
  assert.equal(reduceEvent({ ...running, phase: 'done' }, { type: 'status', message: 'thinking', resetQuiz: false } satisfies WidgetEvent).level, 'advanced');
});

test('the reminder box belongs to the explanation it was offered under: unticked, and gone with the next selection', () => {
  const done: PanelState = { ...freshState(), phase: 'done', text: 'An answer.' };
  const offered = reduceEvent(done, { type: 'remindOffer', lessonId: 'lesson-1' } satisfies WidgetEvent);
  assert.deepEqual(offered.remind, { lessonId: 'lesson-1', on: false });
  const ticked: PanelState = { ...offered, remind: { lessonId: 'lesson-1', on: true } };
  assert.equal(reduceEvent(ticked, { type: 'init', hasCode: true, providerName: 'Unvibe', level: 'intermediate' } satisfies WidgetEvent).remind, null);
});
