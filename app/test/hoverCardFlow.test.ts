import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { autoExplainer, cardAction, closeCardRun, reholdEscape, startHoverExplain, type CardRun } from '../src/main/hoverCardFlow';

const src = (file: string) => readFileSync(path.join(__dirname, '..', 'src', 'main', file), 'utf8');

test('S-2 M1: a hover-card explain in a trial build uses up a selected-code credit, and none left shows and sends nothing', () => {
  let taken = 0;
  const shown: Array<[string, string, string]> = [];
  const show = (code: string, app: string, credit: string) => { shown.push([code, app, credit]); };
  assert.equal(startHoverExplain('let a = 1;', 'Code', { takeCredit: () => { taken += 1; return 'held'; }, show }), true);
  assert.deepEqual([taken, shown], [1, [['let a = 1;', 'Code', 'held']]]);
  assert.equal(startHoverExplain('let b = 2;', 'Code', { takeCredit: () => { taken += 1; return null; }, show }), false);
  assert.deepEqual([taken, shown.length], [2, 1], 'used up: nothing shown, so nothing is sent');
  // main.ts wires the card through the same credit a press takes.
  assert.match(src('main.ts'), /explainHoverCard:[\s\S]{0,200}startHoverExplain\([\s\S]{0,120}takeCredit: \(\) => takeSelectionCredit\(\)/);
});

test('S-2 M1: at the limit an automatic explanation goes to the panel path, which shows the limit and sends nothing; never the card', () => {
  const d = { explainAuto: 'panel', explainHoverCard: 'card' };
  assert.equal(autoExplainer('show-limit', d), 'panel');
  assert.equal(autoExplainer('start', d), 'card');
  assert.equal(autoExplainer('start', { explainAuto: 'panel' }), 'panel');
  assert.doesNotMatch(src('bubble.ts'), /deps\.explainHoverCard \?\?/, 'bubble.ts picks through autoExplainer only');
});

test('S-2 M2: the card\'s Save pins its own finished run and Open hands that run to the panel; neither calls startReview', () => {
  const run: CardRun & { id: string } = { id: 'r1', abort: null, explanationText: 'Polls the clipboard.' };
  const pinned: string[] = [];
  const adopted: string[] = [];
  const deps = { pin: (r: typeof run) => { pinned.push(r.id); return true; }, adopt: (r: typeof run) => { adopted.push(r.id); } };
  assert.equal(cardAction('save', run, deps), true);
  assert.equal(cardAction('open', run, deps), true);
  assert.deepEqual([pinned, adopted], [['r1'], ['r1']]);
  // Still streaming, or no answer: nothing.
  assert.equal(cardAction('save', { ...run, abort: new AbortController() }, deps), false);
  assert.equal(cardAction('open', { ...run, explanationText: '' }, deps), false);
  assert.equal(cardAction('open', null, deps), false);
  assert.deepEqual([pinned.length, adopted.length], [1, 1]);
  assert.doesNotMatch(src('hoverCard.ts'), /startReview/);
  const wiring = /registerHoverCard\(\{[^\n]*\}\);/.exec(src('main.ts'))?.[0] ?? '';
  assert.match(wiring, /adopt: adoptCardRun, pin: \(cardWin, run\) => pinLesson\(cardWin, run, true\)/);
  assert.doesNotMatch(wiring, /startReview/);
});

const noRefund = (): void => { throw new Error('no credit to refund'); };

test('S-2 L1: closing the card stops its stream, unless the panel took the run over', () => {
  const streaming = { abort: new AbortController() };
  closeCardRun(streaming, false, noRefund);
  assert.equal(streaming.abort.signal.aborted, true);
  const handed = { abort: new AbortController() };
  closeCardRun(handed, true, noRefund);
  assert.equal(handed.abort.signal.aborted, false);
  closeCardRun(null, false, noRefund);
  // Esc is held while the card shows, a new selection hides it, and every card message must come from the card.
  const card = src('hoverCard.ts');
  assert.match(card, /globalShortcut\.register\('Escape', \(\) => hideHoverCard\(\)\)/);
  assert.match(card, /e\.sender === win\.webContents/);
  assert.match(card, /typeof height === 'number' && Number\.isFinite\(height\)/);
  assert.match(src('main.ts'), /selectionChanged: \(\) => hideHoverCard\(\)/);
});

test('S-2 follow-up: a card closed before its answer gives the held credit back once; never after the answer or a hand-over', () => {
  let refunds = 0;
  const refund = (): void => { refunds += 1; };

  // Closed before the answer: the credit goes back once, however many times the card closes.
  const early: CardRun = { abort: new AbortController(), selectionCredit: 'held' };
  closeCardRun(early, false, refund);
  assert.equal(refunds, 1, 'closed before answer: refunded');
  closeCardRun(early, false, refund);
  assert.equal(refunds, 1, 'closed twice: still refunded once');

  // Closed after the answer: review.ts cleared the held credit when the answer came, so it stays used.
  const answered: CardRun = { abort: null, explanationText: 'Polls the clipboard.', selectionCredit: undefined };
  closeCardRun(answered, false, refund);
  assert.equal(refunds, 1, 'closed after answer: not refunded');

  // Handed over to the panel: the run (and its credit) is the panel's now.
  const handed: CardRun = { abort: new AbortController(), selectionCredit: 'held' };
  closeCardRun(handed, true, refund);
  assert.equal(refunds, 1, 'handed over: not refunded');
  assert.equal(handed.selectionCredit, 'held');

  // A failed run's credit review.ts already gave back ('returned') is not given back twice.
  closeCardRun({ abort: null, selectionCredit: 'returned' }, false, refund);
  assert.equal(refunds, 1, 'already returned by review.ts: not refunded again');

  // Wiring: the card's run holds the credit it took, review.ts clears it on an answer, and both close paths refund.
  const card = src('hoverCard.ts');
  assert.match(card, /if \(credit === 'held'\) run\.selectionCredit = 'held';/);
  assert.equal(card.match(/closeCardRun\(session, handedOver, refundCredit\)/g)?.length, 2);
  assert.match(card, /refundCredit = \(\): void => \{ store\(\)\.refundBetaSelectedCodePrompt\(\); \}/);
  assert.match(src('review.ts'), /if \(outcome === 'explained'\) session\.selectionCredit = undefined;/);
});

test('S-2 follow-up: the card\'s Esc is registered again after registerShortcut\'s unregisterAll', () => {
  let registers = 0;
  const deps = (registered: boolean, register: () => boolean) => ({
    isRegistered: () => registered,
    register: () => { registers += 1; return register(); },
  });
  assert.equal(reholdEscape(true, deps(false, () => true)), true, 'held and dropped: registered again');
  assert.equal(registers, 1);
  assert.equal(reholdEscape(true, deps(true, () => true)), true, 'held and still registered: left alone');
  assert.equal(registers, 1);
  assert.equal(reholdEscape(false, deps(false, () => true)), false, 'not held: nothing registered');
  assert.equal(registers, 1);
  assert.equal(reholdEscape(true, deps(false, () => false)), false, 'register refused: not held');
  assert.equal(reholdEscape(true, deps(false, () => { throw new Error('taken'); })), false, 'register threw: not held');
  assert.equal(registers, 3);
  // main.ts takes the card's Esc back right after every unregisterAll in registerShortcut.
  assert.match(src('main.ts'), /function registerShortcut\([^)]*\)[^{]*\{\s*globalShortcut\.unregisterAll\(\);\s*\/\/[^\n]*\n\s*refreshHoverCardEscape\(\);/);
});
