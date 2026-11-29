import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { app, net, shownNotifications } from './electronStub';

// Settings and the learning store live under userData; this file gets its own.
const userData = mkdtempSync(path.join(tmpdir(), 'unvibe-test-reminder-'));
app.getPath = (): string => userData;

import type { BrowserWindow } from 'electron';
import { reminderDueAt, reminderStep } from '../src/core/testReminder';
import { deleteAccountAndLocalData } from '../src/main/accountDeletion';
import { runReview, type ReviewSession } from '../src/main/review';
import { settings } from '../src/main/settings';
import { store } from '../src/main/store';
import { armTestReminder, cancelTestReminder, REMINDER_BODY, REMINDER_TITLE, setTestReminder, startTestReminders, testReminderDue } from '../src/main/testReminder';
import { CONSENT_ITEMS } from '../src/core/consent';
import { consentStore } from '../src/main/consentStore';

consentStore().agree([...CONSENT_ITEMS], 'unvibe');

// The explanation service streams one short explanation; anything else is not found.
net.fetch = async (input: string | URL | Request): Promise<Response> => {
  const url = new URL(String(input instanceof Request ? input.url : input));
  if (url.pathname !== '/api/v1/reviews') return Response.json({ error: 'not_found' }, { status: 404 });
  const events = [{ type: 'token', text: 'This adds one.' }, { type: 'done', model: 'test', mock: false }];
  return new Response(events.map((ev) => `data: ${JSON.stringify(ev)}\n\n`).join(''), { headers: { 'content-type': 'text/event-stream' } });
};

/** A finished explanation through the review pipeline; returns its lesson id and the reminder offers the panel got. */
async function explain(code: string, sample: boolean): Promise<{ id: string; offers: unknown[] }> {
  const offers: unknown[] = [];
  const win = {
    isDestroyed: () => false,
    webContents: { send: (_channel: string, ev: { type?: string }) => { if (ev?.type === 'remindOffer') offers.push(ev); } },
  } as unknown as BrowserWindow;
  const session: ReviewSession = {
    reviewId: `rv-${Math.random().toString(36).slice(2)}`, code, sourceApp: sample ? 'Unvibe' : 'Cursor',
    abort: null, recorded: false, level: 'intermediate', mode: 'selection', isSample: () => sample,
  };
  await runReview(win, session, { level: 'intermediate' });
  assert.ok(store().eventById(session.reviewId), 'the explanation was saved');
  return { id: session.reviewId, offers };
}

const opened: string[] = [];
startTestReminders((lessonId) => opened.push(lessonId));
settings().set({ onboarded: true });

test('due the next calendar day at 10:00 local, whether explained just before or just after midnight', () => {
  assert.equal(reminderDueAt(new Date(2026, 10, 30, 23, 50)).getTime(), new Date(2026, 11, 1, 10, 0).getTime());
  assert.equal(reminderDueAt(new Date(2026, 11, 1, 0, 10)).getTime(), new Date(2026, 11, 2, 10, 0).getTime());
  assert.equal(reminderDueAt(new Date(2026, 11, 31, 15, 0)).getTime(), new Date(2027, 0, 1, 10, 0).getTime());
});

test('shows from the due minute, waits before it and through quiet hours, and drops what it cannot read', () => {
  const r = { lessonId: 'l1', due: new Date(2026, 11, 1, 10, 0).toISOString() };
  assert.deepEqual(reminderStep(r, new Date(2026, 11, 1, 9, 59), false), { kind: 'wait', inMs: 60_000 });
  assert.deepEqual(reminderStep(r, new Date(2026, 11, 1, 10, 0), false), { kind: 'show' });
  assert.deepEqual(reminderStep(r, new Date(2026, 11, 3, 18, 0), false), { kind: 'show' }, 'the app was closed on the day');
  assert.deepEqual(reminderStep(r, new Date(2026, 11, 1, 10, 0), true), { kind: 'wait', inMs: 0 });
  assert.deepEqual(reminderStep({ lessonId: 'l1', due: 'soon' }, new Date(), false), { kind: 'drop' });
  assert.deepEqual(reminderStep({ lessonId: '', due: r.due }, new Date(), false), { kind: 'drop' });
});

let firstOwn = '';

test('the panel offers the box once: under the first own-code explanation, never the sample or a later one', async () => {
  assert.deepEqual((await explain('function debounce(fn, wait) {}', true)).offers, [], 'the first-run sample');
  const first = await explain('const total = items.length + 1;', false);
  assert.deepEqual(first.offers, [{ type: 'remindOffer', lessonId: first.id }]);
  assert.deepEqual((await explain('const next = total * 2;', false)).offers, [], 'a second own-code explanation');
  firstOwn = first.id;
});

test('main sets a reminder only for the lesson it offered, and unticking removes it', () => {
  const other = store().events().find((ev) => ev.id !== firstOwn && !ev.sample)!;
  assert.equal(setTestReminder(other.id, true), false, 'a lesson the box was not offered for');
  assert.equal(setTestReminder(firstOwn, 'yes'), false);
  assert.equal(store().testReminder(), undefined);

  assert.equal(setTestReminder(firstOwn, true), true);
  const due = reminderDueAt(new Date(store().eventById(firstOwn)!.ts)).toISOString();
  assert.deepEqual(store().testReminder(), { lessonId: firstOwn, due });
  assert.equal(testReminderDue(), due);

  assert.equal(setTestReminder(firstOwn, false), true);
  assert.equal(store().testReminder(), undefined);
  assert.equal(testReminderDue(), null);
});

test('it shows once when due, not before or in quiet hours, and its click opens that lesson', () => {
  setTestReminder(firstOwn, true);
  const due = Date.parse(testReminderDue()!);
  const shownBefore = shownNotifications.length;

  armTestReminder(new Date(due - 60_000));
  assert.equal(shownNotifications.length, shownBefore, 'a minute early');

  const dueAt = new Date(due);
  const quietStart = `${String(dueAt.getHours()).padStart(2, '0')}:00`;
  const quietEnd = `${String(dueAt.getHours() + 1).padStart(2, '0')}:00`;
  settings().set({ quietHours: { enabled: true, start: quietStart, end: quietEnd } });
  armTestReminder(new Date(due + 1_000));
  assert.equal(shownNotifications.length, shownBefore, 'quiet hours hold it');
  assert.ok(store().testReminder(), 'still set after quiet hours held it');
  settings().set({ quietHours: { enabled: false, start: quietStart, end: quietEnd } });

  armTestReminder(new Date(due + 1_000));
  assert.equal(shownNotifications.length, shownBefore + 1);
  const note = shownNotifications.at(-1)!;
  assert.deepEqual(note.options, { title: REMINDER_TITLE, body: REMINDER_BODY, silent: false });
  assert.equal(store().testReminder(), undefined, 'removed as it shows');
  armTestReminder(new Date(due + 60_000));
  assert.equal(shownNotifications.length, shownBefore + 1, 'never twice');

  note.click();
  assert.deepEqual(opened, [firstOwn]);
});

test('a reminder for a lesson removed since shows nothing, and the off switch and Erase everything remove it', async () => {
  setTestReminder(firstOwn, true);
  cancelTestReminder();
  assert.equal(store().testReminder(), undefined, 'Settings turned it off');

  setTestReminder(firstOwn, true);
  const due = Date.parse(testReminderDue()!);
  store().forgetEvent(firstOwn);
  const shownBefore = shownNotifications.length;
  armTestReminder(new Date(due + 1_000));
  assert.equal(shownNotifications.length, shownBefore);
  assert.equal(store().testReminder(), undefined);

  const again = await explain('const total = items.length + 1;', false);
  store().setTestReminder({ lessonId: again.id, due: new Date(due).toISOString() });
  const result = await deleteAccountAndLocalData(() => undefined);
  assert.deepEqual(result, { ok: true, status: 'erased_locally' });
  assert.equal(store().testReminder(), undefined);
});
