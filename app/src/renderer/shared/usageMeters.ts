/** Main's explanation count (usage:get and usage:changed): the server's when signed in, else the trial meter, else
 * counted on this computer. Every "N left" / "N of M used" in the app shows this one value. */
export interface AppUsageLine {
  used: number;
  limit: number;
  remaining: number;
  resetsAt: string;
  plan?: string;
  selections?: { used: number; limit: number; remaining: number; resetsAt: string };
}

export type UsageMeter = { kind: string; used: number; limit: number; remaining: number; resetsAt: string };

/**
 * The Plan page's meters. Explanations and selected code come from main's count, the same one the rail and the
 * Island show (0.1.58 RC: the page read its own billing fetch and said 48 left while the Island said 45); the billing
 * overview adds only what main doesn't count, follow-up questions.
 */
export function collectUsageMeters(overview: { usage: UsageMeter[] } | null, usage: AppUsageLine | null): UsageMeter[] {
  const meters: UsageMeter[] = [];
  if (usage) meters.push({ kind: 'ai_explanation', used: usage.used, limit: usage.limit, remaining: usage.remaining, resetsAt: usage.resetsAt });
  meters.push(...(overview?.usage.filter((line) => line.kind === 'project_question') ?? []));
  if (usage?.selections) meters.push({ kind: 'selected_code', ...usage.selections });
  return meters;
}
