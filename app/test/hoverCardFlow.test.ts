import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { autoExplainer, cardAction, closeCardRun, startHoverExplain, type CardRun } from '../src/main/hoverCardFlow';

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
  const d = { explainAuto: 'panel', explainHoverCard: 'card', explainInstant: 'instant' };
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

test('S-2 L1: closing the card stops its stream, unless the panel took the run over', () => {
  const streaming = { abort: new AbortController() };
  closeCardRun(streaming, false);
  assert.equal(streaming.abort.signal.aborted, true);
  const handed = { abort: new AbortController() };
  closeCardRun(handed, true);
  assert.equal(handed.abort.signal.aborted, false);
  closeCardRun(null, false);
  // Esc is held while the card shows, a new selection hides it, and every card message must come from the card.
  const card = src('hoverCard.ts');
  assert.match(card, /globalShortcut\.register\('Escape', \(\) => hideHoverCard\(\)\)/);
  assert.match(card, /e\.sender === win\.webContents/);
  assert.match(card, /typeof height === 'number' && Number\.isFinite\(height\)/);
  assert.match(src('main.ts'), /selectionChanged: \(\) => hideHoverCard\(\)/);
});
