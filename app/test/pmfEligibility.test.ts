import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { app } from './electronStub';

// The store lives under userData; give this file its own so nothing else is touched.
const userData = mkdtempSync(path.join(tmpdir(), 'unvibe-pmf-eligibility-'));
app.getPath = (): string => userData;

import type { LocalEvent } from '../src/core/learning';
import { completedExplanations, latestIsSample, pmfEligible, type PmfEligibilityInput } from '../src/core/pmf';
import { store } from '../src/main/store';

const DAY = 86_400_000;
const NOW = new Date('2026-11-10T12:00:00.000Z');
const daysAgo = (days: number) => new Date(NOW.getTime() - days * DAY).toISOString();
const base: PmfEligibilityInput = { explanations: 1, afterSample: false, status: undefined, shownAt: null };

function lesson(id: string, ts: string, extra: Partial<LocalEvent> = {}): LocalEvent {
  return { id, ts, eventType: 'explanation_completed', scope: 'selection', level: 'beginner', outcome: 'reviewed', lines: 3, ...extra };
}

test('never shown: the first completed own-code explanation is eligible, none is not', () => {
  assert.equal(pmfEligible(base), true);
  assert.equal(pmfEligible({ ...base, explanations: 0 }), false);
  assert.equal(pmfEligible({ ...base, explanations: 40 }), true, 'an install with older explanations and no answer is eligible');
});

test('never shown: right after the built-in sample is not eligible, even with older own explanations', () => {
  assert.equal(pmfEligible({ ...base, afterSample: true }), false);
  assert.equal(pmfEligible({ ...base, explanations: 12, afterSample: true }), false, 'setup shown again on an older install runs the sample');
});

test('dismissed or sent is never eligible again, even in the run that showed it', () => {
  assert.equal(pmfEligible({ ...base, status: 'dismissed' }), false);
  assert.equal(pmfEligible({ ...base, status: 'sent' }), false);
  assert.equal(pmfEligible({ ...base, status: 'dismissed', shownAt: 1 }), false);
  assert.equal(pmfEligible({ ...base, status: 'sent', shownAt: 1 }), false);
});

test('shown: eligible only in the same run and until the next explanation finishes', () => {
  assert.equal(pmfEligible({ ...base, status: 'shown', shownAt: 1 }), true, 'same run, same explanation (panel asked again)');
  assert.equal(pmfEligible({ ...base, status: 'shown', shownAt: 1, explanations: 2 }), false, 'a second explanation never brings it back');
  assert.equal(pmfEligible({ ...base, status: 'shown', shownAt: null }), false, 'after a restart it never comes back');
});

test('only explanations the person asked for count: not the first-run sample or day markers', () => {
  const events = [
    lesson('a', daysAgo(5)),
    lesson('sample', daysAgo(5), { sample: true }),
    lesson('day', daysAgo(4), { eventType: 'day_active' }),
    lesson('legacy', daysAgo(4), { eventType: undefined }),
    lesson('b', daysAgo(1)),
  ];
  assert.equal(completedExplanations(events), 3);
  assert.equal(completedExplanations(events.slice(0, 3)), 1);
});

test('the newest explanation decides "after the sample", by time, with day markers skipped', () => {
  assert.equal(latestIsSample([]), false);
  assert.equal(latestIsSample([lesson('a', daysAgo(3)), lesson('sample', daysAgo(0), { sample: true })]), true);
  assert.equal(latestIsSample([lesson('sample', daysAgo(0), { sample: true }), lesson('a', daysAgo(3))]), true, 'by time, not by position');
  assert.equal(latestIsSample([lesson('sample', daysAgo(3), { sample: true }), lesson('a', daysAgo(0))]), false);
  assert.equal(latestIsSample([lesson('sample', daysAgo(1), { sample: true }), lesson('day', daysAgo(0), { eventType: 'day_active' })]), true);
});

test('store: the draft stays until the survey is sent or closed, and a closed survey survives a wipe', () => {
  const s = store();
  assert.equal(s.pmfStatus(), undefined);
  s.savePmfDraft({ q1: 'somewhat', q2: 'Students', q3: '', q4: 'Faster' });
  assert.deepEqual(s.pmfDraft(), { q1: 'somewhat', q2: 'Students', q3: '', q4: 'Faster' });
  s.setPmfStatus('shown');
  assert.deepEqual(s.pmfDraft(), { q1: 'somewhat', q2: 'Students', q3: '', q4: 'Faster' }, 'shown keeps the draft for this run');
  s.savePmfDraft({ q1: 'very', q2: 'Students', q3: '', q4: 'Faster' });
  assert.equal(s.pmfStatus(), 'shown');
  assert.equal(s.pmfDraft().q1, 'very', 'typing while shown still saves');
  s.setPmfStatus('dismissed');
  assert.equal(s.pmfStatus(), 'dismissed');
  assert.deepEqual(s.pmfDraft(), { q1: '', q2: '', q3: '', q4: '' }, 'closing deletes the draft');
  s.savePmfDraft({ q1: 'very', q2: '', q3: '', q4: '' });
  assert.deepEqual(s.pmfDraft(), { q1: '', q2: '', q3: '', q4: '' }, 'a closed survey keeps no new draft');
  s.wipeEverything();
  assert.equal(s.pmfStatus(), 'dismissed');
});
