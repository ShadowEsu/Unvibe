/**
 * "Remind me tomorrow to test what I learned" (spec E4; rules in core/testReminder.ts). The panel offers the box only
 * under the explanation review.ts reports as the user's first of their own code, and main accepts a tick only for that
 * lesson. The reminder lives in the local store (Erase everything removes it), shows once as a notification on this
 * computer, and clicking it opens Test me on that lesson in the companion. Nothing is sent for it.
 */
import { Notification, powerMonitor } from 'electron';
import { isOwnCodeLesson } from '../core/learning';
import { reminderDueAt, reminderStep } from '../core/testReminder';
import { settings } from './settings';
import { store } from './store';

/** While waiting, look again at least this often: a sleeping computer or a changed clock moves the due time. */
const CHECK_EVERY_MS = 60_000;

export const REMINDER_TITLE = 'Test what you learned';
export const REMINDER_BODY = 'You asked Unvibe to remind you. Click to answer a question about the code you explained.';

/** The lesson this run of the app offered the box for (the first own-code explanation); nothing else can be ticked. */
let offered: string | null = null;
let timer: ReturnType<typeof setTimeout> | null = null;
let openLesson: ((lessonId: string) => void) | null = null;
/** Held so the click handler isn't collected with the notification object. */
let shown: Notification | null = null;

/** review.ts: the panel is offering the box under this lesson. */
export function offerTestReminder(lessonId: string): void {
  offered = lessonId;
}

/** The panel's box: ticked sets the reminder for the offered lesson; unticked removes it. False when refused. */
export function setTestReminder(lessonId: unknown, on: unknown): boolean {
  if (typeof lessonId !== 'string' || typeof on !== 'boolean') return false;
  if (!on) {
    if (store().testReminder()?.lessonId === lessonId) store().setTestReminder(undefined);
    armTestReminder();
    return true;
  }
  if (lessonId !== offered) return false;
  const lesson = store().eventById(lessonId);
  if (!lesson || !isOwnCodeLesson(lesson)) return false;
  store().setTestReminder({ lessonId, due: reminderDueAt(new Date(lesson.ts)).toISOString() });
  armTestReminder();
  return true;
}

/** Settings: when the ticked reminder will show (ISO), or null. */
export function testReminderDue(): string | null {
  return store().testReminder()?.due ?? null;
}

/** Settings' off switch: removes the reminder, whichever lesson it was for. */
export function cancelTestReminder(): void {
  store().setTestReminder(undefined);
  armTestReminder();
}

/** Shows the reminder when it is due, or waits for it; call again whenever it may have changed. */
export function armTestReminder(now = new Date()): void {
  if (timer) clearTimeout(timer);
  timer = null;
  const reminder = store().testReminder();
  if (!reminder) return;
  const step = reminderStep(reminder, now, settings().inQuietHours(now));
  if (step.kind === 'drop') {
    store().setTestReminder(undefined);
    return;
  }
  if (step.kind === 'wait') {
    timer = setTimeout(() => armTestReminder(), step.inMs > 0 ? Math.min(step.inMs, CHECK_EVERY_MS) : CHECK_EVERY_MS);
    // The app's windows and tray keep it running; the wait alone never does.
    timer.unref?.();
    return;
  }
  // Once: removed before it shows, so a crash or a quit can't bring it back. A lesson removed since shows nothing.
  store().setTestReminder(undefined);
  const lesson = store().eventById(reminder.lessonId);
  if (!lesson || !Notification.isSupported()) return;
  const note = new Notification({ title: REMINDER_TITLE, body: REMINDER_BODY, silent: false });
  note.on('click', () => {
    if (shown === note) shown = null;
    openLesson?.(reminder.lessonId);
  });
  shown = note;
  note.show();
}

/** At launch, after the app is ready: shows a reminder already due (the app wasn't running), and keeps watching. */
export function startTestReminders(open: (lessonId: string) => void): void {
  openLesson = open;
  powerMonitor.on('resume', () => armTestReminder());
  armTestReminder();
}
