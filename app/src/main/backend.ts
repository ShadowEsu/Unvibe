/** Thin HTTP client for the Unvibe backend. Main process only. */
import { readFileSync, existsSync } from 'node:fs';
import { app, net } from 'electron';
import { join } from 'node:path';
import { forSync, type LocalEvent } from '../core/learning';
import type { ComprehensionQuestion, ReviewRequestPayload } from '../core/protocol';
import { isFirstRunSamplePayload } from '../core/consent';
import { requireCodeConsent } from './consentStore';
import { serviceMessage } from '../core/serviceError';
import { store } from './store';
import { bakedTrialToken } from './trial';
import { resolveBackendUrl } from './backendUrl';

export { resolveBackendUrl } from './backendUrl';

/**
 * Development only: load .env into process.env when present. Never overrides existing vars. A packaged app reads no
 * .env file, so nothing on disk can change where it sends its tokens (Security 5o).
 */
function loadDevEnv(): void {
  const candidates = [
    join(process.cwd(), '.env'),
    join(__dirname, '..', '..', '.env'),
  ];
  for (const file of candidates) {
    if (!existsSync(file)) continue;
    try {
      for (const line of readFileSync(file, 'utf8').split('\n')) {
        const trimmed = line.trim();
        if (!trimmed || trimmed.startsWith('#')) continue;
        const eq = trimmed.indexOf('=');
        if (eq <= 0) continue;
        const key = trimmed.slice(0, eq).trim();
        const value = trimmed.slice(eq + 1).trim();
        if (!(key in process.env)) process.env[key] = value;
      }
    } catch {
      // ignore unreadable env files
    }
    // Keep scanning so a later file can fill gaps left by an earlier one.
  }
}

if (!app.isPackaged) loadDevEnv();

export const BACKEND = resolveBackendUrl(app.isPackaged);
const REQUEST_TIMEOUT_MS = 20_000;

/**
 * Trial headers: token, install ID, and (instrumentation spec 7.1) the OS family and app version,
 * which the server stores once, on the install's first online launch. Exported for tests.
 */
export function trialAuthHeaders(trial: string, installId: string, platform: NodeJS.Platform, version: string): Record<string, string> {
  const os = platform === 'darwin' ? 'mac' : platform === 'win32' ? 'win' : null;
  return {
    authorization: `Bearer ${trial}`,
    'x-unvibe-install-id': installId,
    ...(os ? { 'x-unvibe-platform': os } : {}),
    'x-unvibe-version': version,
  };
}

/** Session bearer when signed in (nothing else); otherwise sealed trial token + install id. */
export function aiAuthHeaders(sessionToken?: string | null): Record<string, string> {
  if (sessionToken) return { authorization: `Bearer ${sessionToken}` };
  const trial = bakedTrialToken();
  if (!trial) return {};
  return trialAuthHeaders(trial, store().installId(), process.platform, app.getVersion());
}

/** One setup-progress ping (see progress.ts). Returns the HTTP status, or null when nothing came back. */
export function postTrialProgress(step: string, headers: Record<string, string>, answer?: string): Promise<number | null> {
  return postForStatus('/api/v1/trial/progress', answer === undefined ? { step } : { step, answer }, headers);
}

/**
 * One PMF survey answer (pmf.ts), sent only when the person presses Send. Always the trial headers
 * (`aiAuthHeaders(null)`), signed in or not: the server keys answers by a hash of the install ID.
 * Returns the HTTP status, or null when nothing came back. Never retried automatically.
 */
export function postPmfAnswer(body: unknown, headers: Record<string, string>): Promise<number | null> {
  return postForStatus('/api/v1/feedback/pmf', body, headers);
}

/**
 * 692: submit PMF feedback with optional Bearer token. When signed in, the server grants Pro.
 * Returns `{ ok, proGranted }`. Falls back to the old code-path shape on network error.
 */
export async function submitPmfFeedback(
  installId: string,
  token: string | null,
  body: unknown,
): Promise<{ ok: boolean; proGranted: boolean }> {
  const headers: Record<string, string> = {
    'content-type': 'application/json',
    'x-unvibe-install-id': installId,
  };
  if (token) headers.authorization = `Bearer ${token}`;
  try {
    const res = await request(`${BACKEND}/api/v1/feedback/pmf`, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
    });
    if (res.status === 201 || res.status === 409) {
      const data = await res.json().catch(() => ({})) as Record<string, unknown>;
      return { ok: true, proGranted: data.proGranted === true };
    }
    await res.body?.cancel().catch(() => undefined);
    return { ok: false, proGranted: false };
  } catch {
    return { ok: false, proGranted: false };
  }
}

async function postForStatus(route: string, body: unknown, headers: Record<string, string>): Promise<number | null> {
  if (!headers.authorization) return null;
  const res = await request(`${BACKEND}${route}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...headers },
    body: JSON.stringify(body),
  }).catch(() => null);
  await res?.body?.cancel().catch(() => undefined);
  return res?.status ?? null;
}

/**
 * Open the HTTPS connection before the first explanation so it does not pay for DNS and the
 * TLS handshake. Health is a public liveness route; nothing about the user is sent.
 */
export function warmBackend(): void {
  if (!/^https:/i.test(BACKEND)) return;
  void request(`${BACKEND}/api/v1/health`, { method: 'GET' })
    .then((res) => res.body?.cancel())
    .catch(() => undefined);
}

/**
 * Electron's network-stack failures that prove the request never reached the server: the name didn't resolve, no
 * connection or proxy tunnel was made, or TLS failed before the request was written. A reset, an empty response or a
 * proxy drop after the request went out proves nothing, so it isn't here.
 */
const NOTHING_SENT = /^net::ERR_(NAME_NOT_RESOLVED|NAME_RESOLUTION_FAILED|INTERNET_DISCONNECTED|ADDRESS_UNREACHABLE|ADDRESS_INVALID|UNSAFE_PORT|CONNECTION_REFUSED|CONNECTION_TIMED_OUT|CONNECTION_FAILED|PROXY_CONNECTION_FAILED|TUNNEL_CONNECTION_FAILED|MANDATORY_PROXY_CONFIGURATION_FAILED|CERT_[A-Z_]+)$/;

/**
 * Whether a request that failed on Electron's path may be sent again on Node's. A GET or HEAD always may. Anything else
 * (an explanation, a quiz, a deletion) may only when the error proves the server never got it: sending it twice would
 * spend a second hosted call and a second count of the person's free quota (Security, 0.1.55).
 */
export function safeToResend(method: string | undefined, error: unknown): boolean {
  const m = (method ?? 'GET').toUpperCase();
  if (m === 'GET' || m === 'HEAD') return true;
  return error instanceof Error && NOTHING_SENT.test(error.message);
}

/**
 * Electron's network stack first: it honours the computer's proxy settings and trusts the
 * operating system's certificate store (school, work and antivirus networks often need both).
 * If that path fails outright, try Node's fetch once before giving up, when sending again is safe.
 */
export async function networkFetch(url: string, init: RequestInit): Promise<Response> {
  try {
    return await net.fetch(url, init as Parameters<typeof net.fetch>[1]);
  } catch (error) {
    if (init.signal?.aborted || (error instanceof DOMException && (error.name === 'AbortError' || error.name === 'TimeoutError'))) throw error;
    if (!safeToResend(init.method, error)) throw error;
    return await fetch(url, init);
  }
}

/** Network access stays in the main process. Bound requests so an unavailable backend never
 * leaves the widget or account controls waiting indefinitely. */
async function request(url: string, init: RequestInit): Promise<Response> {
  try {
    const timeout = AbortSignal.timeout(REQUEST_TIMEOUT_MS);
    const signal = init.signal ? AbortSignal.any([init.signal, timeout]) : timeout;
    return await networkFetch(url, { ...init, signal });
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw new Error('Sync cancelled.');
    }
    if (error instanceof DOMException && error.name === 'TimeoutError') {
      throw new Error('Unvibe could not reach the service in time. Check your connection and try again.');
    }
    throw new Error('Unvibe could not reach the service. You can keep learning locally and sync later.');
  }
}

/** Allowance refusals retain their existing wording without treating every service error as a limit. */
export class PlanLimitError extends Error {}

async function json<T>(res: Response): Promise<T> {
  if (!res.ok) {
    const body: unknown = await res.json().catch(() => ({}));
    if (res.status === 401) throw new Error('Your session has expired. Please sign in again.');
    if (res.status === 429 || res.status === 402) throw new PlanLimitError(serviceMessage(body) || 'Your plan limit has been reached. Open Plan & usage to review options.');
    if (res.status === 501) throw new Error('Cloud sign-in is not configured for this build. You can keep learning locally.');
    if (res.status >= 500) throw new Error('The service is temporarily unavailable. Please try again shortly.');
    throw new Error(`The service could not complete that request (${res.status}).`);
  }
  return (await res.json()) as T;
}

export interface BillingUsageLine { kind: string; used: number; limit: number; remaining: number; resetsAt: string }
export interface BillingOverview {
  workspace: { id: string; name: string; type: 'personal' | 'team'; role: 'owner' | 'admin' | 'member' };
  subscription: { plan: 'free' | 'pro' | 'teams'; interval: 'monthly' | 'annual' | null; status: string; seats: number; currentPeriodEnd?: string; cancelAtPeriodEnd: boolean };
  usage: BillingUsageLine[];
  occupiedSeats: number;
  pendingInvitations: number;
  minimumBillableSeats: number;
  canManageBilling: boolean;
  hasBillingAccount: boolean;
}

export async function billingOverview(token: string): Promise<{ overview: BillingOverview; checkoutAvailable: boolean; teamsAvailable?: boolean; paymentsOpen?: boolean; feedbackProGranted?: boolean }> {
  return json(await request(`${BACKEND}/api/v1/billing/overview`, { headers: { authorization: `Bearer ${token}` } }));
}

export async function giftProgress(token: string): Promise<{ code: string; used: number; shareUrl: string }> {
  return json(await request(`${BACKEND}/api/v1/gifts/mine`, { headers: { authorization: `Bearer ${token}` } }));
}

/** Redeem a friend's gift code for the signed-in account. 4xx answers carry a message for the person. */
export async function claimGiftCode(token: string, code: string): Promise<{ monthAdded: boolean }> {
  const res = await request(`${BACKEND}/api/v1/gifts/claim`, {
    method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` }, body: JSON.stringify({ code }),
  });
  if (res.status === 400 || res.status === 409) {
    throw new Error(serviceMessage(await res.json().catch(() => null)) || 'That gift code could not be used.');
  }
  return json(res);
}

/**
 * Whether Pro checkout works right now (public GET /api/v1/billing/status, no sign-in, one boolean).
 * Unknown (offline, older server) counts as closed, so the app never promises an upgrade it can't sell.
 */
export async function billingStatus(): Promise<{ paymentsOpen: boolean }> {
  try {
    const res = await request(`${BACKEND}/api/v1/billing/status`, { method: 'GET' });
    if (!res.ok) return { paymentsOpen: false };
    const body = (await res.json().catch(() => ({}))) as { paymentsOpen?: unknown };
    return { paymentsOpen: body.paymentsOpen === true };
  } catch {
    return { paymentsOpen: false };
  }
}

export async function startBillingCheckout(token: string, input: { plan: 'pro' | 'teams'; interval: 'monthly' | 'annual'; seats: number; workspaceId?: string; workspaceName?: string }): Promise<string> {
  const result = await json<{ url: string }>(await request(`${BACKEND}/api/v1/billing/checkout`, {
    method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` }, body: JSON.stringify(input),
  }));
  return result.url;
}

export async function startBillingPortal(token: string, workspaceId: string): Promise<string> {
  const result = await json<{ url: string }>(await request(`${BACKEND}/api/v1/billing/portal`, {
    method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` }, body: JSON.stringify({ workspaceId }),
  }));
  return result.url;
}

export interface Account {
  token: string;
  userId: string;
  email: string;
}

export interface DeviceStart { deviceCode: string; userCode: string; verificationUri: string; interval: number; }

export async function startDeviceAuth(): Promise<DeviceStart> {
  return json<DeviceStart>(await request(`${BACKEND}/api/v1/auth/device`, { method: 'POST' }));
}

export async function redeemDeviceAuth(deviceCode: string): Promise<{ token: string } | null> {
  const res = await request(`${BACKEND}/api/v1/auth/token`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ deviceCode }) });
  if (res.status === 202) return null;
  return json<{ token: string }>(res);
}

export async function accountInfo(token: string): Promise<{ userId: string; email?: string; name?: string }> {
  return json<{ userId: string; email?: string; name?: string }>(await request(`${BACKEND}/api/v1/account`, { headers: { authorization: `Bearer ${token}` } }));
}

export async function signIn(email: string): Promise<Account> {
  const res = await request(`${BACKEND}/api/v1/auth/signin`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email }),
  });
  if (res.status === 400) throw new Error('Please enter a valid email address.');
  return json<Account>(res);
}

export async function signUp(email: string): Promise<Account> {
  const res = await request(`${BACKEND}/api/v1/auth/signup`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email }),
  });
  if (res.status === 400) throw new Error('Please enter a valid email address.');
  if (res.status === 409) throw new Error('An account with this email already exists. Sign in instead.');
  return json<Account>(res);
}

export type AccountDeletionStatus = 'deleted' | 'already_deleted';

/** A confirmed deletion, with the service's note for the person when it sent one (e.g. cleanup still pending). */
export interface AccountDeletion {
  status: AccountDeletionStatus;
  message?: string;
}

const UNEXPECTED_DELETE_ANSWER = 'The service gave an answer Unvibe did not expect, so nothing was removed from this computer. Try again in a minute.';

/**
 * DELETE /api/v1/account. Resolves only when the service answers 200 that the account is gone:
 * `deleted`, or `already_deleted` when an earlier request finished but its answer was lost. Older
 * services answer `{ ok: true }` without a status, which also means deleted. A `message` on that
 * answer is passed on to show the person. Anything else throws a message for the person and the
 * caller keeps every local file: a 409 refusal carries the service's reason, a 503 or a network
 * failure means retry. Redirects are refused, so only the configured service can confirm a deletion.
 */
export async function deleteAccount(token: string): Promise<AccountDeletion> {
  let res: Response;
  try {
    res = await request(`${BACKEND}/api/v1/account`, {
      method: 'DELETE',
      headers: { authorization: `Bearer ${token}` },
      redirect: 'error',
    });
  } catch {
    // The request may have reached the service; only this computer is known to be untouched.
    throw new Error('Unvibe could not reach the service. Nothing was deleted on this computer. Try again in a minute.');
  }
  if (res.status === 409 || res.status === 503) {
    const message = serviceMessage(await res.json().catch(() => null));
    if (message) throw new Error(message);
    throw new Error(res.status === 409 ? 'The service refused to delete this account. Nothing was deleted.' : 'Nothing was deleted. Try again in a minute.');
  }
  if (!res.ok) await json(res); // throws the usual message for 401, other 4xx and 5xx
  if (res.status !== 200) throw new Error(UNEXPECTED_DELETE_ANSWER);
  const body = (await res.json().catch(() => null)) as { ok?: unknown; status?: unknown } | null;
  let status: AccountDeletionStatus;
  if (body?.ok === true && (body.status === undefined || body.status === 'deleted')) status = 'deleted';
  else if (body?.ok === true && body.status === 'already_deleted') status = 'already_deleted';
  else throw new Error(UNEXPECTED_DELETE_ANSWER);
  const message = serviceMessage(body);
  return message ? { status, message } : { status };
}

export async function signOut(token: string): Promise<void> {
  const res = await request(`${BACKEND}/api/v1/auth/signout`, {
    method: 'POST',
    headers: { authorization: `Bearer ${token}` },
  });
  await json<{ ok: boolean }>(res);
}

/**
 * Best-effort event sync. Returns the ids the backend accepted (for outbox clearing).
 * A 409 names event ids that already belong to a different account; the server refuses the whole
 * batch, so send the rest once more and clear the refused ids too. They stay in local history but
 * can never sync to this account, and keeping them queued would fail every future sync.
 */
export async function pushEvents(token: string, events: LocalEvent[]): Promise<string[]> {
  if (events.length === 0) return [];
  const post = (batch: LocalEvent[]) => request(`${BACKEND}/api/v1/events`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
    body: JSON.stringify({ events: batch.map(forSync) }),
  });
  const res = await post(events);
  if (res.status === 409) {
    const body: unknown = await res.json().catch(() => null);
    const refused = new Set(
      body && typeof body === 'object' && 'eventIds' in body && Array.isArray(body.eventIds)
        ? body.eventIds.filter((id): id is string => typeof id === 'string')
        : [],
    );
    const rest = events.filter((e) => !refused.has(e.id));
    if (refused.size === 0 || rest.length === events.length) throw new Error('The service refused these learning records.');
    if (rest.length > 0) await json<{ ok: boolean }>(await post(rest));
    return events.map((e) => e.id);
  }
  await json<{ ok: boolean }>(res);
  return events.map((e) => e.id);
}

interface HistoryPage {
  events: LocalEvent[];
  nextCursor?: string;
}

/** Pull every remote event using stable cursors. Pages are requested sequentially so retries
 * and reconnects cannot apply a later page before its predecessor. Duplicate ids are folded. */
export async function pullEvents(
  token: string,
  onProgress?: (loaded: number) => void,
  signal?: AbortSignal,
): Promise<LocalEvent[]> {
  const byId = new Map<string, LocalEvent>();
  const seenCursors = new Set<string>();
  let cursor: string | undefined;
  do {
    const params = new URLSearchParams({ limit: '200' });
    if (cursor) params.set('cursor', cursor);
    const res = await request(`${BACKEND}/api/v1/history?${params}`, {
      headers: { authorization: `Bearer ${token}` },
      signal,
    });
    const payload = await json<HistoryPage | LocalEvent[]>(res);
    const page = Array.isArray(payload) ? { events: payload } : payload;
    for (const event of page.events) byId.set(event.id, event);
    onProgress?.(byId.size);
    cursor = page.nextCursor;
    if (cursor && seenCursors.has(cursor)) throw new Error('The service returned a repeated history cursor.');
    if (cursor) seenCursors.add(cursor);
  } while (cursor);
  return [...byId.values()].sort((a, b) => a.ts.localeCompare(b.ts) || a.id.localeCompare(b.id));
}

/**
 * The one way the person's code, diffs and questions reach Unvibe's server for an explanation
 * (Unvibe's server uses Anthropic (Claude)). Refuses with ConsentRequiredError, before any request,
 * without an agreement; only the verbatim built-in sample is exempt (Security CC-1, CC-6).
 */
export async function postReview(payload: ReviewRequestPayload, token: string | null | undefined, signal: AbortSignal): Promise<Response> {
  if (!isFirstRunSamplePayload(payload)) requireCodeConsent('unvibe');
  return networkFetch(`${BACKEND}/api/v1/reviews`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      ...aiAuthHeaders(token),
    },
    body: JSON.stringify(payload),
    signal,
  });
}

/**
 * Quick look (D5 T3): 3 bullets on a pressed selection, from the preview route (web/app/api/v1/previews), which
 * keeps only `level` and the selection's context and meters previews apart from explanations. The same agreement
 * applies, checked before any request; the caller runs the secret scan first, as for an explanation.
 */
export async function postPreview(payload: ReviewRequestPayload, token: string | null | undefined, signal: AbortSignal): Promise<Response> {
  requireCodeConsent('unvibe');
  return networkFetch(`${BACKEND}/api/v1/previews`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      ...aiAuthHeaders(token),
    },
    body: JSON.stringify({ level: payload.level, context: payload.context }),
    signal,
  });
}

/** A quiz question about the code: the code goes to Unvibe's server too, so the same agreement applies. */
export async function fetchQuestion(payload: ReviewRequestPayload, token?: string | null, signal?: AbortSignal): Promise<ComprehensionQuestion> {
  if (!isFirstRunSamplePayload(payload)) requireCodeConsent('unvibe');
  const res = await request(`${BACKEND}/api/v1/comprehension`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      ...aiAuthHeaders(token),
    },
    body: JSON.stringify(payload),
    signal,
  });
  return json<ComprehensionQuestion>(res);
}

export async function trialUsageOverview(): Promise<{
  plan: 'trial';
  usage: Array<{ kind: string; used: number; limit: number; remaining: number; resetsAt: string }>;
} | null> {
  const headers = aiAuthHeaders(null);
  if (!headers.authorization) return null;
  const res = await request(`${BACKEND}/api/v1/trial/usage`, { headers });
  if (!res.ok) return null;
  return json(res);
}
