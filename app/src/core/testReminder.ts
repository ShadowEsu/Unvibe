/**
 * "Remind me tomorrow to test what I learned" (spec E4): an unticked box under the user's first explanation of their
 * own code. Ticked, the app shows a notification on this computer the next day, and clicking it opens Test me on that
 * lesson. Nothing is sent for it. Pure timing rules; main/testReminder.ts schedules and shows it.
 */

/** The reminder comes at this hour (local time) on the day after the explanation. */
export const REMINDER_HOUR = 10;

/** A ticked reminder: the lesson it opens and when it may show (ISO). */
export interface TestReminder {
  lessonId: string;
  due: string;
}

/** The next calendar day at REMINDER_HOUR, local time (an explanation at 23:50 or at 00:10 both come the day after). */
export function reminderDueAt(explainedAt: Date): Date {
  return new Date(explainedAt.getFullYear(), explainedAt.getMonth(), explainedAt.getDate() + 1, REMINDER_HOUR, 0, 0, 0);
}

/**
 * What the reminder does at `now`: `show` once it is due and quiet hours aren't on; `wait` before that (`inMs` until
 * it is due, 0 while quiet hours hold it); `drop` for a reminder that can't be read. A reminder the app wasn't running
 * for shows at the next launch, once.
 */
export function reminderStep(reminder: TestReminder, now: Date, quiet: boolean): { kind: 'show' } | { kind: 'wait'; inMs: number } | { kind: 'drop' } {
  const due = Date.parse(reminder.due);
  if (!reminder.lessonId || !Number.isFinite(due)) return { kind: 'drop' };
  const inMs = due - now.getTime();
  if (inMs > 0) return { kind: 'wait', inMs };
  return quiet ? { kind: 'wait', inMs: 0 } : { kind: 'show' };
}
