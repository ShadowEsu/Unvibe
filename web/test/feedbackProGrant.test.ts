import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MemoryBillingStore } from '../src/billing/memoryBillingStore';

test('feedback Pro grant upgrades a Free user to Pro with Pro limits', async () => {
  const store = new MemoryBillingStore();
  const userId = 'feedback-test-user';
  await store.ensurePersonalWorkspace(userId);

  // Before grant: Free plan, 50 AI explanations
  const before = await store.overview(userId);
  assert.equal(before.subscription.plan, 'free');
  assert.equal(before.feedbackProGranted, false);
  const aiLine = before.usage.find((u) => u.kind === 'ai_explanation');
  assert.equal(aiLine?.limit, 50);

  // Grant Pro
  await store.grantFeedbackPro(userId);
  assert.equal(await store.hasFeedbackProGrant(userId), true);

  // After grant: Pro plan, 200 AI explanations
  const after = await store.overview(userId);
  assert.equal(after.subscription.plan, 'pro');
  assert.equal(after.subscription.status, 'active');
  assert.equal(after.feedbackProGranted, true);
  const aiLineAfter = after.usage.find((u) => u.kind === 'ai_explanation');
  assert.equal(aiLineAfter?.limit, 200);
});

test('feedback grant is idempotent', async () => {
  const store = new MemoryBillingStore();
  const userId = 'feedback-idem-user';
  await store.ensurePersonalWorkspace(userId);
  await store.grantFeedbackPro(userId);
  await store.grantFeedbackPro(userId);
  assert.equal(await store.hasFeedbackProGrant(userId), true);
  const overview = await store.overview(userId);
  assert.equal(overview.subscription.plan, 'pro');
});

test('feedback grant does not downgrade a Teams user', async () => {
  const store = new MemoryBillingStore();
  const userId = 'teams-user';
  const workspace = await store.ensurePersonalWorkspace(userId);
  // Manually set the subscription to teams via syncSubscription
  await store.syncSubscription({
    workspaceId: workspace.id,
    plan: 'teams',
    interval: 'monthly',
    status: 'active',
    seats: 3,
    stripeCustomerId: 'cus_test',
    stripeSubscriptionId: 'sub_test',
    stripePriceId: 'price_test',
    currentPeriodStart: new Date().toISOString(),
    currentPeriodEnd: new Date(Date.now() + 30 * 86_400_000).toISOString(),
    cancelAtPeriodEnd: false,
  });
  await store.grantFeedbackPro(userId);

  const overview = await store.overview(userId);
  assert.equal(overview.subscription.plan, 'teams', 'Teams stays Teams');
  // feedbackProGranted should be falsy because plan was not free
  assert.ok(!overview.feedbackProGranted);
});

test('feedback-granted user can reserve request 51 (beyond Free limit of 50)', async () => {
  const store = new MemoryBillingStore();
  const userId = 'feedback-usage-user';
  await store.ensurePersonalWorkspace(userId);
  await store.grantFeedbackPro(userId);

  // Use 50 explanations (the Free limit)
  for (let i = 0; i < 50; i++) {
    const reservation = await store.reserveUsage(userId, 'ai_explanation');
    assert.equal(reservation.allowed, true, `request ${i + 1} should be allowed`);
  }

  // Request 51: would fail on Free (limit 50), must succeed on feedback Pro (limit 200)
  const r51 = await store.reserveUsage(userId, 'ai_explanation');
  assert.equal(r51.allowed, true, 'request 51 must be allowed for feedback Pro');
  assert.equal(r51.line.used, 51);
  assert.equal(r51.line.limit, 200);
  assert.equal(r51.line.remaining, 149);
});

test('a Free user WITHOUT feedback grant is refused at request 51', async () => {
  const store = new MemoryBillingStore();
  const userId = 'no-feedback-user';
  await store.ensurePersonalWorkspace(userId);

  for (let i = 0; i < 50; i++) {
    const reservation = await store.reserveUsage(userId, 'ai_explanation');
    assert.equal(reservation.allowed, true);
  }

  const r51 = await store.reserveUsage(userId, 'ai_explanation');
  assert.equal(r51.allowed, false, 'request 51 must be refused on Free');
  assert.equal(r51.reason, 'limit_reached');
});
