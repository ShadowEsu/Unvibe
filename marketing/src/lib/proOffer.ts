/**
 * How the site describes Pro access (692: "Unvibe is free for everyone"). There are no paid plans.
 * Pro is unlocked free for any signed-in user who has submitted app feedback (the in-app feedback
 * form or PMF survey). The entitlement is granted server-side.
 */

/** "Pro unlocks free when you share feedback in the app." — the one-line summary for every surface. */
export function proSentence(): string {
  return "Pro unlocks free when you share feedback in the app.";
}

/** No try offer needed: Pro is free with feedback. */
export function proTryToday(): null {
  return null;
}
