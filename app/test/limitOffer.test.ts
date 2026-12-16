import assert from 'node:assert/strict';
import test from 'node:test';
import { limitOfferCopy, PRO_FOR_FEEDBACK_LINE } from '../src/renderer/shared/limitOffer';
import { refillDate } from '../src/renderer/shared/planStatus';

const usage = { used: 30, limit: 30, resetsAt: '2026-09-01T00:00:00.000Z' };
const localDate = (iso: string) => new Date(iso).toLocaleDateString(undefined, { month: 'long', day: 'numeric' });

test('Free, trial and local pause the session and say how Pro unlocks with feedback (692)', () => {
  for (const plan of ['free', 'trial', 'local', undefined]) {
    const copy = limitOfferCopy(plan, usage);
    assert.equal(copy.title, 'Session paused', String(plan));
    assert.equal(copy.paused, true, String(plan));
    assert.ok(copy.body.endsWith(PRO_FOR_FEEDBACK_LINE), String(plan));
  }
  assert.equal(limitOfferCopy('free', usage).primary, 'Share feedback');
  assert.equal(PRO_FOR_FEEDBACK_LINE, 'Pro unlocks free when you sign in and share feedback.');
});

test('Pro says when it refills and sells nothing', () => {
  const copy = limitOfferCopy('pro', usage);
  assert.equal(copy.paused, false);
  assert.equal(copy.primary, 'Open Plan');
  assert.ok(copy.body.includes(localDate(usage.resetsAt)));
});

test('no limit copy names a price, a purchase or a team plan', () => {
  for (const plan of ['free', 'trial', 'local', 'pro', 'teams', undefined]) {
    const copy = limitOfferCopy(plan, usage);
    assert.doesNotMatch(`${copy.title} ${copy.body} ${copy.primary}`, /\$|price|buy|upgrade|subscription|checkout|billing|teams|opens soon/i, String(plan));
  }
});

test('a monthly allowance refills on resetsAt as a local date, never a countdown', () => {
  for (const plan of ['free', 'local', 'pro', 'teams', undefined]) {
    assert.equal(refillDate(plan, usage.resetsAt), localDate(usage.resetsAt), String(plan));
  }
  assert.doesNotMatch(refillDate('free', usage.resetsAt) ?? '', /day|hour|left/);
  assert.ok(limitOfferCopy('free', usage).body.includes(localDate(usage.resetsAt)));
  assert.equal(limitOfferCopy('trial', usage).body.includes(localDate(usage.resetsAt)), false, 'the trial never claims a refill date');
});

test('the public-beta trial and an unusable date have no refill date', () => {
  assert.equal(refillDate('trial', usage.resetsAt), null, 'resetsAt is the end of the 30 days');
  assert.equal(refillDate('free', 'not-a-date'), null);
  assert.equal(refillDate('free', ''), null);
});
