import assert from 'node:assert/strict';
import { test } from 'node:test';
import { POST } from '../app/api/v1/reviews/route';
import { buildSystemPrompt, buildUserPrompt, wantsGrouped, wantsPoints, wantsSuggestedFixes } from '../src/ai/prompt';
import type { ReviewRequestPayload } from '../src/ai/protocol';
import { payloadSizeError } from '../src/lib/reviewLimits';
import { ANTHROPIC_HOST, anthropicAnswer, spendMeterRpc } from './anthropicStub';

// The v8 grouped format (0.1.58 app, ledger 691): `grouped: true` beside `points: true` on a short selection explanation.
const base: ReviewRequestPayload = { scope: 'selection', level: 'beginner', context: { language: 'typescript', projectStructure: [], imports: [], code: 'const x = 1;' } };
const short: ReviewRequestPayload = { ...base, detail: 'short' };
const v8: ReviewRequestPayload = { ...short, points: true, suggestFixes: true, grouped: true };
const GROUPED_TASK = 'Explain this code in the grouped format: the summary line, the Risk line, then the sections with line-numbered bullets.';

test('grouped replaces the points, paragraph and Suggested fixes rules on a short selection answer', () => {
  assert.equal(wantsGrouped(v8), true);
  assert.equal(wantsPoints(v8), false, 'grouped wins over points');
  assert.equal(wantsSuggestedFixes(v8), false, 'the grouped Fix section stands in for Suggested fixes');
  const system = buildSystemPrompt(v8);
  assert.match(system, /^- First line: one plain sentence on what the code does overall/m);
  assert.match(system, /^- Second line: "Risk: " then Low, Medium or High risk/m);
  assert.match(system, /"## What it does" always, then "## Watch out", "## Fix" and "## Concepts" only when/);
  assert.match(system, /^- Every bullet starts with "- L" and the line number or range in the selected code, counting its first line as 1/m);
  assert.doesNotMatch(system, /3 to 5 points|2 to 4 short, plain sentences|### Suggested fixes/);
  const rules = system.split('\n').filter((line) => line.startsWith('- First line') || line.startsWith('- Second line') || line.startsWith('- Then sections') || line.startsWith('- Every bullet'));
  for (const line of rules) assert.doesNotMatch(line, /\u2014/, 'no em dashes in the grouped rules');
  const user = buildUserPrompt(v8);
  assert.ok(user.endsWith(`\n## Task\n${GROUPED_TASK}`), user);
  // Same answer whatever else the short request carries.
  assert.equal(buildSystemPrompt({ ...short, grouped: true }), system);
  assert.equal(buildUserPrompt({ ...short, grouped: true }), user);
});

test('grouped changes nothing outside a short selection answer, and only true counts', () => {
  const others: Array<[string, ReviewRequestPayload]> = [
    ['full', base],
    ['full, expert', { ...base, detail: 'full', level: 'expert' }],
    ['follow-up', { ...short, question: 'why?' }],
    ['more detail', { ...base, detail: 'full', shortAnswer: 'It sets x to 1.', points: true }],
    ['diff', { ...base, scope: 'diff', detail: 'short' }],
  ];
  for (const [name, payload] of others) {
    assert.equal(wantsGrouped({ ...payload, grouped: true }), false, name);
    assert.equal(buildSystemPrompt({ ...payload, grouped: true }), buildSystemPrompt(payload), `${name} system`);
    assert.equal(buildUserPrompt({ ...payload, grouped: true }), buildUserPrompt(payload), `${name} user`);
  }
  const pointsOnly: ReviewRequestPayload = { ...short, points: true, suggestFixes: true };
  for (const off of [false, undefined, 'true', 1] as unknown[]) {
    const payload = { ...pointsOnly, grouped: off as boolean };
    assert.equal(buildSystemPrompt(payload), buildSystemPrompt(pointsOnly), String(off));
    assert.equal(buildUserPrompt(payload), buildUserPrompt(pointsOnly), String(off));
  }
});

test('reviewLimits accepts grouped only as a boolean', async () => {
  assert.equal(payloadSizeError(v8), null);
  assert.equal(payloadSizeError({ ...v8, grouped: false }), null);
  for (const odd of ['true', 1, {}, null, []] as unknown[]) {
    const res = payloadSizeError({ ...v8, grouped: odd as boolean });
    assert.equal(res?.status, 400, JSON.stringify(odd));
    assert.deepEqual(await res!.json(), { error: 'invalid_grouped', message: 'grouped must be true or false.' });
  }
});

test('the review route gives a grouped answer the 1200-token budget and the grouped rules', async () => {
  const previousEnv = { ...process.env };
  const previousFetch = globalThis.fetch;
  process.env.UNVIBE_TRIAL_TOKEN = 'local-trial-token-abcdefghijklmnop';
  process.env.SUPABASE_URL = 'https://grouped.supabase.test';
  process.env.SUPABASE_SERVICE_ROLE_KEY = 'local-service-key';
  process.env.ANTHROPIC_API_KEY = 'local-anthropic-key';
  delete process.env.ENABLE_MOCK_AI;
  const calls: Array<{ max_tokens: number; system: string }> = [];
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(String(input));
    if (url.hostname === ANTHROPIC_HOST) {
      const body = JSON.parse(String(init?.body)) as { max_tokens: number; system: unknown };
      calls.push({ max_tokens: body.max_tokens, system: JSON.stringify(body.system) });
      return anthropicAnswer(init, 'Sets `x` to 1.\nRisk: Low risk, nothing to watch.\n## What it does\n- L1 declares the constant `x`');
    }
    const meter = spendMeterRpc(url);
    if (meter) return meter;
    if (url.pathname === '/rest/v1/trial_installs') {
      return init?.method === 'POST' ? new Response(null, { status: 201 }) : Response.json([{ started_at: new Date().toISOString() }]);
    }
    if (url.pathname === '/rest/v1/rpc/trial_reserve') return Response.json(1);
    if (url.pathname === '/rest/v1/trial_counters') return Response.json([{ used: 1 }]);
    if (url.pathname === '/rest/v1/trial_activation') return new Response(null, { status: 201 });
    throw new Error(`Unexpected request: ${url.pathname}`);
  }) as typeof fetch;
  const post = (body: unknown, install: string) => POST(new Request('http://localhost/api/v1/reviews', {
    method: 'POST',
    headers: { authorization: `Bearer ${process.env.UNVIBE_TRIAL_TOKEN}`, 'x-unvibe-install-id': install },
    body: JSON.stringify(body),
  }));
  try {
    const refused = await post({ ...v8, grouped: 'yes' }, 'grouped-odd');
    assert.equal(refused.status, 400);
    assert.equal(calls.length, 0, 'a refused request reaches no model');
    for (const [body, install] of [[v8, 'grouped-on'], [{ ...short, grouped: true }, 'grouped-alone'], [{ ...base, detail: 'full', grouped: true }, 'grouped-full']] as const) {
      assert.match(await (await post(body, install)).text(), /"type":"done"/, install);
    }
    // Literal numbers on purpose: each budget is the meter's worst-case hold, a cost claim (Security SHOULD-U116b).
    assert.deepEqual(calls.map((call) => call.max_tokens), [1200, 1200, 2048]);
    assert.match(calls[0]!.system, /First line: one plain sentence/);
    assert.match(calls[1]!.system, /First line: one plain sentence/);
    assert.doesNotMatch(calls[2]!.system, /First line: one plain sentence/, 'a full answer ignores the flag');
  } finally {
    process.env = previousEnv;
    globalThis.fetch = previousFetch;
  }
});
