import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { app } from './electronStub';

const userData = mkdtempSync(path.join(tmpdir(), 'unvibe-usage-counts-'));
app.getPath = (): string => userData;

import { cachedAppUsage, invalidateAppUsage, onAppUsage, refreshAppUsage, type AppUsage } from '../src/main/usage';
import { collectUsageMeters, type AppUsageLine } from '../src/renderer/shared/usageMeters';

// 0.1.58 RC (Windows walk): the Plan page said "2 of 50 used · 48 left" while the Island said "45 left".

test('the Plan page shows main\'s count, not its own billing fetch, beside the follow-up meter', () => {
  const main: AppUsageLine = {
    used: 5, limit: 50, remaining: 45, resetsAt: '2027-01-01T00:00:00.000Z', plan: 'free',
    selections: { used: 7, limit: 50, remaining: 43, resetsAt: '2027-01-01T00:00:00.000Z' },
  };
  const overview = {
    usage: [
      { kind: 'ai_explanation', used: 2, limit: 50, remaining: 48, resetsAt: '2027-01-01T00:00:00.000Z' },
      { kind: 'project_question', used: 1, limit: 20, remaining: 19, resetsAt: '2027-01-01T00:00:00.000Z' },
    ],
  };
  const meters = collectUsageMeters(overview, main);
  assert.deepEqual(meters.map((m) => [m.kind, m.used, m.remaining]), [
    ['ai_explanation', 5, 45],
    ['project_question', 1, 19],
    ['selected_code', 7, 43],
  ]);
  // Signed out (no overview): the same count.
  assert.deepEqual(collectUsageMeters(null, main)[0], { kind: 'ai_explanation', used: 5, limit: 50, remaining: 45, resetsAt: main.resetsAt });
});

test('every fresh count reaches the windows, and the Island\'s snapshot read is that same count', async () => {
  invalidateAppUsage();
  const heard: AppUsage[] = [];
  const off = onAppUsage((usage) => heard.push(usage));
  try {
    const fresh = await refreshAppUsage();
    assert.deepEqual(heard, [fresh], 'usage:changed carries the value usage:get returns');
    // bar:snapshot reads cachedAppUsage: within the snapshot's life it is the value every window was sent.
    assert.equal(await cachedAppUsage(), fresh);
  } finally {
    off();
  }
  await refreshAppUsage();
  assert.equal(heard.length, 1, 'an unsubscribed listener hears nothing');
});
