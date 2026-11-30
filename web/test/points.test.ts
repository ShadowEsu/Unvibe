import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { test } from 'node:test';
import { POST } from '../app/api/v1/reviews/route';
import { buildSystemPrompt, buildUserPrompt, wantsPoints } from '../src/ai/prompt';
import type { ReviewRequestPayload } from '../src/ai/protocol';
import { payloadSizeError } from '../src/lib/reviewLimits';
import { ANTHROPIC_HOST, anthropicAnswer, spendMeterRpc } from './anthropicStub';

const base: ReviewRequestPayload = { scope: 'selection', level: 'beginner', context: { language: 'typescript', projectStructure: [], imports: [], code: 'const x = 1;' } };
const short: ReviewRequestPayload = { ...base, detail: 'short' };
const moreDetail: ReviewRequestPayload = { ...base, detail: 'full', shortAnswer: 'It sets x to 1.' };
const INVALID_POINTS = { error: 'invalid_points', message: 'points must be true or false.' };
const MORE_DETAIL_LINE = 'Start with 2 to 4 plain sentences on what the code does.';

/** Every kind of request the app sends: the flag may change only the short selection explanation (and More detail after it). */
const kinds: Array<[string, ReviewRequestPayload]> = [
  ['short', short],
  ['short, suggested fixes', { ...short, suggestFixes: true }],
  ['short, explain differently', { ...short, variant: 'different' }],
  ['full', base],
  ['full, expert', { ...base, detail: 'full', level: 'expert' }],
  ['follow-up', { ...short, question: 'why?' }],
  ['more detail', moreDetail],
  ['diff', { ...base, scope: 'diff', detail: 'short' }],
];

/**
 * SHA-256 of each prompt an old client (0.1.56 and earlier, no `points` field) gets: taken on main a9fc0562 before
 * the flag existed (the same values as the ledger 659 fixture from d6c9b470). A change here changes old clients' prompts.
 */
const OLD_CLIENT_HASHES: Record<string, { system: string; user: string }> = {
  short: { system: 'e919c8f2de9cebbf5743f4298cc743e98a522d1658f8841401e69134832b5383', user: 'b6e58f5de4a987856f990d20b04d0a5689e6b2a02f86640b7779b5804157a4fc' },
  'short, suggested fixes': { system: 'f72c471362ddd330ffc72832f7419c3758986b99144142445730eabe68154f3b', user: '684c858e780c0b28d9c200ef720dc2765ca07fe947bb5e427eeb9aff3a7015f1' },
  'short, explain differently': { system: '9d64c69a17e8a2988c05b3092401c3b87032c564e5fc8133487825f5916b1ff5', user: 'b6e58f5de4a987856f990d20b04d0a5689e6b2a02f86640b7779b5804157a4fc' },
  full: { system: 'e20553c40b37ba8c790f682b66e0e28c85897cea7c13ca6496e607a1606bed35', user: '0ec6a94e6e433dc458598e5e5690be8fcb95040aab04103fd0c29765729f021d' },
  'full, expert': { system: 'c0f2af0db5ab02803d0e66dac381de7957494750f5005f4d6562b6ae5a201ba3', user: '0ec6a94e6e433dc458598e5e5690be8fcb95040aab04103fd0c29765729f021d' },
  'follow-up': { system: 'e20553c40b37ba8c790f682b66e0e28c85897cea7c13ca6496e607a1606bed35', user: 'c4540f2a4d3446376b036db8d9d0295aef91c4e4cd55d40e1ed97c708b971ddd' },
  'more detail': { system: 'e20553c40b37ba8c790f682b66e0e28c85897cea7c13ca6496e607a1606bed35', user: 'f83df4c9f7ee667a1533d84bb57d0a0b29f5233b14f3310fac2f6d56ca7ec55c' },
  diff: { system: 'e20553c40b37ba8c790f682b66e0e28c85897cea7c13ca6496e607a1606bed35', user: '48da661afdc2155aedf860c18fe48540a4533c0a5c5cbaa88165e9252b734a01' },
};

const sha256 = (text: string): string => createHash('sha256').update(text).digest('hex');

test('old clients get the same bytes as before points: every prompt matches its pinned hash', () => {
  assert.deepEqual(kinds.map(([name]) => name).sort(), Object.keys(OLD_CLIENT_HASHES).sort());
  for (const [name, payload] of kinds) {
    assert.equal(sha256(buildSystemPrompt(payload)), OLD_CLIENT_HASHES[name]!.system, `${name} system`);
    assert.equal(sha256(buildUserPrompt(payload)), OLD_CLIENT_HASHES[name]!.user, `${name} user`);
  }
});

test('without points, and with it false, every prompt is the same as before', () => {
  for (const [name, payload] of kinds) {
    for (const off of [{ points: false }, { points: undefined }]) {
      assert.equal(buildSystemPrompt({ ...payload, ...off }), buildSystemPrompt(payload), `${name} system`);
      assert.equal(buildUserPrompt({ ...payload, ...off }), buildUserPrompt(payload), `${name} user`);
    }
    assert.doesNotMatch(buildSystemPrompt(payload), /3 to 5 points/, name);
    assert.doesNotMatch(buildUserPrompt(payload), /short points|Start with 2 to 4/, name);
  }
});

test('points only works on a short selection explanation, and only as true', () => {
  assert.equal(wantsPoints({ ...short, points: true }), true);
  assert.equal(wantsPoints({ ...short, suggestFixes: true, points: true }), true);
  assert.equal(wantsPoints({ ...short, variant: 'different', points: true }), true);
  for (const [name, payload] of kinds.filter(([kind]) => !kind.startsWith('short'))) {
    assert.equal(wantsPoints({ ...payload, points: true }), false, name);
    assert.equal(buildSystemPrompt({ ...payload, points: true }), buildSystemPrompt(payload), `${name} system`);
    if (name !== 'more detail') {
      assert.equal(buildUserPrompt({ ...payload, points: true }), buildUserPrompt(payload), `${name} user`);
    }
  }
  // A value that slipped past validation still turns nothing on.
  for (const odd of ['true', 1, {}] as unknown[]) {
    assert.equal(wantsPoints({ ...short, points: odd as boolean }), false, String(odd));
    assert.equal(buildSystemPrompt({ ...short, points: odd as boolean }), buildSystemPrompt(short), String(odd));
    assert.equal(buildUserPrompt({ ...short, points: odd as boolean }), buildUserPrompt(short), String(odd));
    assert.equal(buildUserPrompt({ ...moreDetail, points: odd as boolean }), buildUserPrompt(moreDetail), String(odd));
  }
});

test('reviewLimits accepts points only as a boolean', async () => {
  assert.equal(payloadSizeError({ ...short, points: true }), null);
  assert.equal(payloadSizeError({ ...short, points: false }), null);
  assert.equal(payloadSizeError(short), null);
  for (const odd of ['true', 1, {}, null, []] as unknown[]) {
    const res = payloadSizeError({ ...short, points: odd as boolean });
    assert.equal(res?.status, 400, JSON.stringify(odd));
    assert.deepEqual(await res!.json(), INVALID_POINTS, JSON.stringify(odd));
  }
});

/** Lines of `after` that are not `before`'s lines, in order, once the lines `before` shares with it are matched up. */
function changedLines(before: string, after: string): { removed: string[]; added: string[] } {
  const a = before.split('\n');
  const b = after.split('\n');
  const removed: string[] = [];
  const added: string[] = [];
  let i = 0;
  let j = 0;
  while (i < a.length || j < b.length) {
    if (i < a.length && j < b.length && a[i] === b[j]) {
      i += 1;
      j += 1;
    } else if (j < b.length && (i >= a.length || !a.slice(i).includes(b[j]!))) {
      added.push(b[j]!);
      j += 1;
    } else {
      removed.push(a[i]!);
      i += 1;
    }
  }
  return { removed, added };
}

test('points on a short answer: only the 3 paragraph rules and the task line change', () => {
  for (const extra of [{}, { suggestFixes: true }, { variant: 'different' as const }]) {
    const today = { ...short, ...extra };
    const system = changedLines(buildSystemPrompt(today), buildSystemPrompt({ ...today, points: true }));
    assert.equal(system.removed.length, 3, JSON.stringify(extra));
    assert.match(system.removed[0]!, /^- Answer in 2 to 4 short, plain sentences/);
    assert.match(system.removed[1]!, /^- No headings, no bullets, no lists/);
    assert.match(system.removed[2]!, /^- Only say what the code plainly shows\. .*one last short sentence that starts with "Not sure:"/);
    assert.equal(system.added.length, 5, JSON.stringify(extra));
    assert.match(system.added[0]!, /^- Answer with 3 to 5 points, each on its own line starting with "- ", in this order: what the code does; the key line;/);
    assert.match(system.added[1]!, /^- The key line point starts with the most important line of the selected code, copied exactly, in single backticks/);
    assert.match(system.added[2]!, /^- Each point is a short fragment of about 7 words, never more than 10/);
    assert.match(system.added[3]!, /^- No headings, no bold, no code blocks, no cite markers, nothing before or between the points\./);
    assert.match(system.added[4]!, /^- Only say what the code plainly shows\. .*add one line after the points, not starting with "- ", that starts with "Not sure:"/);
    for (const line of system.added) assert.doesNotMatch(line, /\u2014/, 'no em dashes in the new rules');

    const user = changedLines(buildUserPrompt(today), buildUserPrompt({ ...today, points: true }));
    assert.equal(user.removed.length, 1);
    assert.equal(user.added.length, 1);
    assert.equal(user.added[0], 'suggestFixes' in extra
      ? 'Say what this code does in 3 to 5 short points, then end with the Suggested fixes section.'
      : 'Say what this code does in 3 to 5 short points.');
  }
  // The Suggested fixes rules still follow, after the points' "Not sure:" rule.
  const withFixes = buildSystemPrompt({ ...short, suggestFixes: true, points: true });
  assert.ok(withFixes.indexOf('### Suggested fixes') > withFixes.indexOf('starts with "Not sure:"'), 'fixes after the Not sure rule');
  assert.ok(withFixes.indexOf('### Suggested fixes') > withFixes.indexOf('- Answer with 3 to 5 points'), 'fixes after the points rules');
});

test('More detail after points opens with 2 to 4 sentences; nothing else gets that line', () => {
  const points = '- Sets `x` to 1\n- `const x = 1;` declares a constant\n- Cannot be reassigned later';
  const payload: ReviewRequestPayload = { ...base, detail: 'full', shortAnswer: points, points: true };
  const user = changedLines(buildUserPrompt({ ...payload, points: undefined }), buildUserPrompt(payload));
  assert.deepEqual(user, { removed: [], added: [MORE_DETAIL_LINE] });
  assert.ok(buildUserPrompt(payload).endsWith(`\n${MORE_DETAIL_LINE}`), 'the last line of the More detail task');
  assert.equal(buildSystemPrompt(payload), buildSystemPrompt({ ...payload, points: undefined }), 'the full rules are unchanged');

  const without: Array<[string, ReviewRequestPayload]> = [
    ['points false', { ...payload, points: false }],
    ['no flag', { ...payload, points: undefined }],
    ['empty short answer', { ...payload, shortAnswer: '   ' }],
    ['no short answer', { ...payload, shortAnswer: undefined }],
    ['a follow-up question', { ...payload, question: 'why?' }],
    ['detail short', { ...payload, detail: 'short' }],
    ['diff scope', { ...payload, scope: 'diff' }],
    ['file scope', { ...payload, scope: 'file' }],
  ];
  for (const [name, other] of without) assert.ok(!buildUserPrompt(other).includes(MORE_DETAIL_LINE), name);
});

test('the review route accepts points only as a boolean, and gives dot points 800, or 1200 with fixes', async () => {
  const previousEnv = { ...process.env };
  const previousFetch = globalThis.fetch;
  process.env.UNVIBE_TRIAL_TOKEN = 'local-trial-token-abcdefghijklmnop';
  process.env.SUPABASE_URL = 'https://points.supabase.test';
  process.env.SUPABASE_SERVICE_ROLE_KEY = 'local-service-key';
  process.env.ANTHROPIC_API_KEY = 'local-anthropic-key';
  delete process.env.ENABLE_MOCK_AI;
  const calls: Array<{ max_tokens: number; system: string }> = [];
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(String(input));
    if (url.hostname === ANTHROPIC_HOST) {
      const body = JSON.parse(String(init?.body)) as { max_tokens: number; system: unknown };
      calls.push({ max_tokens: body.max_tokens, system: JSON.stringify(body.system) });
      return anthropicAnswer(init, '- Sets `x` to 1');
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
    for (const odd of ['true', 1, null, [], {}]) {
      const res = await post({ ...short, points: odd }, 'points-odd');
      assert.equal(res.status, 400, JSON.stringify(odd));
      assert.deepEqual(await res.json(), INVALID_POINTS);
    }
    assert.equal(calls.length, 0, 'a refused request reaches no model');
    const runs: Array<[unknown, string]> = [
      [{ ...short, points: true }, 'points-on'],
      [{ ...short, points: false }, 'points-off'],
      [short, 'points-none'],
      [{ ...short, points: true, suggestFixes: true }, 'points-fixes'],
      [{ ...base, detail: 'full', points: true }, 'points-full'],
    ];
    for (const [body, install] of runs) assert.match(await (await post(body, install)).text(), /"type":"done"/, install);
    // Literal numbers on purpose: each budget is the meter's worst-case hold, a cost claim (Security SHOULD-U116b).
    assert.deepEqual(calls.map((call) => call.max_tokens), [800, 400, 400, 1200, 2048]);
    assert.match(calls[0]!.system, /3 to 5 points/);
    assert.doesNotMatch(calls[1]!.system, /3 to 5 points/);
    assert.doesNotMatch(calls[2]!.system, /3 to 5 points/);
    assert.match(calls[3]!.system, /3 to 5 points/);
    assert.match(calls[3]!.system, /Suggested fixes/);
    assert.doesNotMatch(calls[4]!.system, /3 to 5 points/, 'a full answer ignores the flag');
  } finally {
    process.env = previousEnv;
    globalThis.fetch = previousFetch;
  }
});
