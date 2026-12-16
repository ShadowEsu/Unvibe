import { isProPlan } from '../../core/plan';
import { refillDate } from './planStatus';

/** A used-up allowance: what to say, and the one button, which always opens Plan. */
export interface LimitOfferCopy {
  title: string;
  body: string;
  primary: string;
  /** Free, trial or local: the session pauses and Plan is where feedback unlocks Pro. */
  paused: boolean;
}

/** How Pro unlocks (692): signed in, feedback on Plan unlocks it; signed out (trial or local), after signing in. */
export function proForFeedbackLine(plan: string | undefined): string {
  return plan === 'free' ? 'Pro unlocks free when you share feedback on Plan.' : 'Pro unlocks free when you sign in and share feedback on Plan.';
}

/**
 * Unvibe is free for everyone and sells nothing (692), so a used-up Free allowance says when it comes back
 * (`resetsAt` as a date, never a countdown) and how Pro unlocks. The public-beta trial never refills; it points to the
 * Free plan instead.
 */
export function limitOfferCopy(plan: string | undefined, usage: { used: number; limit: number; resetsAt: string }): LimitOfferCopy {
  const refill = refillDate(plan, usage.resetsAt);
  if (plan && isProPlan(plan)) {
    return {
      title: 'Monthly limit reached',
      body: `You used ${usage.used} of ${usage.limit} explanations.${refill ? ` They refill on ${refill}.` : ''}`,
      primary: 'Open Plan',
      paused: false,
    };
  }
  const when = refill
    ? `Your ${usage.limit} Free explanations refill on ${refill}. `
    : plan === 'trial' ? 'The free explanations on this computer don\'t refill. Sign in to keep going on the Free plan, which refills every month. ' : '';
  return {
    title: 'Session paused',
    body: `${when}${proForFeedbackLine(plan)}`,
    primary: plan === 'free' ? 'Share feedback' : 'Open Plan',
    paused: true,
  };
}
