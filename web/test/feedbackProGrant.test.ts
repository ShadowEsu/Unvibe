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
