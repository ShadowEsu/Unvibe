import test from 'node:test';
import assert from 'node:assert/strict';
import { renderToStaticMarkup } from 'react-dom/server';
import { createElement } from 'react';
import { DepthControl, LEVELS, LevelMenu, levelChoice, levelKey } from '../src/renderer/widget/levelChip';
import type { ExplanationLevel } from '../src/core/protocol';

const noop = () => undefined;
const pill = (level: ExplanationLevel, disabled = false) =>
  renderToStaticMarkup(createElement(DepthControl, { level, plan: 'pro', disabled, onPick: noop }));
const menu = (level: ExplanationLevel, plan?: string) =>
  renderToStaticMarkup(createElement(LevelMenu, { id: 'm', level, plan, rowRef: noop, onChoose: noop, onKeyDown: noop }));
const rows = (html: string) => [...html.matchAll(/<button[^>]*>.*?<\/button>/g)].map((m) => m[0]);
const expertRow = (html: string) => rows(html).find((r) => r.includes('data-level="expert"')) ?? '';
const INTERMEDIATE = LEVELS.findIndex((l) => l.id === 'intermediate');

test('closed, the control is one "Level: <current>" pill that says it opens a menu', () => {
  const html = pill('intermediate');
  const button = /<button[^>]*>/.exec(html)?.[0] ?? '';
  assert.match(html, /^<div class="ob-level"><button/);
  assert.match(button, /aria-haspopup="menu"/);
  assert.match(button, /aria-expanded="false"/);
  assert.doesNotMatch(button, /aria-controls/, 'no idref to a menu that is not in the page');
  assert.match(button, /aria-label="Level: Intermediate"/);
  assert.match(html, />Level:<span class="ob-level__value">Intermediate<\/span><span class="ob-level__chev" aria-hidden="true"><\/span><\/button>/);
  assert.ok(!html.includes('role="menu"'), 'no menu until it is opened');
  assert.ok(!button.includes('disabled'));
  assert.match(/<button[^>]*>/.exec(pill('new', true))?.[0] ?? '', /\sdisabled=""/, 'disabled while the control is');
});

test('the menu lists the five levels in order as menuitemradio rows, only the current one checked and ticked', () => {
  const html = menu('beginner', 'pro');
  assert.match(html, /^<div class="ob-level__menu" id="m" role="menu" aria-label="Explanation depth">/);
  const all = rows(html);
  assert.deepEqual(all.map((b) => /data-level="(\w+)"/.exec(b)?.[1]), ['new', 'beginner', 'intermediate', 'advanced', 'expert']);
  assert.ok(all.every((b) => b.includes('role="menuitemradio"') && b.includes('tabindex="-1"')));
  assert.deepEqual(all.map((b) => /aria-checked="(\w+)"/.exec(b)?.[1]), ['false', 'true', 'false', 'false', 'false']);
  assert.deepEqual(all.map((b) => b.includes('ob-level__check')), [false, true, false, false, false]);
  assert.match(all[1]!, /class="ob-level__item is-on"/);
  assert.ok(!html.includes('aria-disabled'), 'nothing is locked on Pro');
});

test('Expert always keeps its Pro marker; locked, it has a lock before its label, is aria-disabled and keeps its title', () => {
  for (const plan of [undefined, 'free', 'trial']) {
    const expert = expertRow(menu('beginner', plan));
    assert.match(expert, /\saria-disabled="true"/, String(plan));
    assert.match(expert, /title="Expert explanations are included with Unvibe Pro"/);
    assert.match(expert, /^<button[^>]*><svg class="ob-icon ob-level__lock" width="12" height="12"[^>]*aria-hidden="true"/, 'a 12 px lock before the label');
    assert.match(expert, /Expert<span class="ob-pro">Pro<\/span>/);
  }
  for (const plan of ['pro', 'teams', 'full']) {
    const expert = expertRow(menu('beginner', plan));
    assert.ok(!expert.includes('aria-disabled') && !expert.includes('ob-level__lock'), plan);
    assert.match(expert, /<span class="ob-pro">Pro<\/span>/, `${plan}: the marker stays`);
  }
});

test('on the pill, Enter, Space and ArrowDown open the menu on the current level; other keys are not ours', () => {
  for (const key of ['Enter', ' ', 'ArrowDown']) assert.deepEqual(levelKey(key, null, INTERMEDIATE), { open: INTERMEDIATE }, key);
  for (const key of ['ArrowUp', 'Escape', 'Tab', 'a']) assert.equal(levelKey(key, null, INTERMEDIATE), null, key);
});

test('in the menu, the arrows move and wrap, Home and End jump, and no row is skipped', () => {
  const last = LEVELS.length - 1;
  assert.deepEqual(levelKey('ArrowDown', 0, 2), { focus: 1 });
  assert.deepEqual(levelKey('ArrowDown', 3, 2), { focus: 4 }, 'onto Expert even when it is locked');
  assert.deepEqual(levelKey('ArrowDown', last, 2), { focus: 0 });
  assert.deepEqual(levelKey('ArrowUp', 2, 2), { focus: 1 });
  assert.deepEqual(levelKey('ArrowUp', 0, 2), { focus: last });
  assert.deepEqual(levelKey('Home', 3, 2), { focus: 0 });
  assert.deepEqual(levelKey('End', 1, 2), { focus: last });
  assert.equal(levelKey('ArrowRight', 1, 2), null);
});

test('in the menu, Enter and Space choose the focused row, Escape closes back to the pill and Tab closes', () => {
  assert.deepEqual(levelKey('Enter', 3, 2), { choose: 3 });
  assert.deepEqual(levelKey(' ', 0, 2), { choose: 0 });
  assert.deepEqual(levelKey('Escape', 3, 2), { close: 'pill' });
  assert.deepEqual(levelKey('Tab', 3, 2), { close: 'away' });
});

test('choosing another level closes and picks it; the current one only closes; a locked Expert does nothing', () => {
  const at = (id: ExplanationLevel) => LEVELS.findIndex((l) => l.id === id);
  assert.deepEqual(levelChoice(at('advanced'), 'intermediate', 'free'), { close: true, pick: 'advanced' });
  assert.deepEqual(levelChoice(at('intermediate'), 'intermediate', 'free'), { close: true, pick: null });
  assert.deepEqual(levelChoice(at('expert'), 'intermediate', 'free'), { close: false, pick: null });
  assert.deepEqual(levelChoice(at('expert'), 'intermediate', undefined), { close: false, pick: null });
  assert.deepEqual(levelChoice(at('expert'), 'intermediate', 'pro'), { close: true, pick: 'expert' });
});
