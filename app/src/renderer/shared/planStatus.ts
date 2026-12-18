/** Plan-card status copy. Pure so the wording for each billing state is testable. */

export function daysUntil(iso: string, now = Date.now()): number {
  return Math.max(0, Math.ceil((new Date(iso).getTime() - now) / 86_400_000));
}

function shortDate(iso: string): string {
  return new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

function daysLeft(iso: string, now: number): string {
  const days = daysUntil(iso, now);
  return `${days} day${days === 1 ? '' : 's'} left`;
}

export function resetLabel(iso: string, plan: string, now = Date.now()): string {
  // The public beta is a 30-day window that ends; it does not reset.
  return plan === 'trial'
    ? `Free explanations on this computer end on ${shortDate(iso)} (${daysLeft(iso, now)})`
    : `Usage limits reset on ${shortDate(iso)} (${daysLeft(iso, now)})`;
}

/**
 * The line for Pro granted by a gift or welcome month: it ends on its own and nothing is ever charged (692: Unvibe
 * takes no payments). A missing, invalid or past end date shows no date.
 */
export function giftStatusLine(currentPeriodEnd: string | undefined, now = Date.now()): string {
  const end = currentPeriodEnd ? new Date(currentPeriodEnd).getTime() : Number.NaN;
  if (!currentPeriodEnd || Number.isNaN(end) || end <= now) {
    return 'Pro from a gift. When it ends you move to Free, and nothing is charged.';
  }
  return `Pro from a gift until ${shortDate(currentPeriodEnd)}. Then you move to Free, and nothing is charged.`;
}

/**
 * When a used-up allowance comes back: `resetsAt` as a date in the user's locale, never a
 * countdown. Null for the public-beta trial, whose `resetsAt` is the end of its 30 days (it never
 * refills), and for an unusable date.
 */
export function refillDate(plan: string | undefined, resetsAt: string): string | null {
  const at = new Date(resetsAt);
  if (plan === 'trial' || Number.isNaN(at.getTime())) return null;
  return at.toLocaleDateString(undefined, { month: 'long', day: 'numeric' });
}

