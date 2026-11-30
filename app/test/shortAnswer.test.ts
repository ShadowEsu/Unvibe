import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { renderToStaticMarkup } from 'react-dom/server';
import { createElement } from 'react';
import { ShortAnswer, splitPoints, splitUnsure } from '../src/renderer/shared/shortAnswer';

test('the "Not sure:" sentence is split off only where a sentence starts', () => {
  assert.deepEqual(splitUnsure('It adds prices. Not sure: where items comes from.'), { main: 'It adds prices.', unsure: 'Not sure: where items comes from.', after: '' });
  assert.deepEqual(splitUnsure('Not sure: nothing is shown.'), { main: '', unsure: 'Not sure: nothing is shown.', after: '' });
  assert.deepEqual(splitUnsure('It logs "Not sure: retry" and returns.'), { main: 'It logs "Not sure: retry" and returns.', unsure: '', after: '' });
  assert.deepEqual(splitUnsure('It adds prices.'), { main: 'It adds prices.', unsure: '', after: '' });
});

test('the short answer renders the sentences, then the uncertainty line in its own quiet block', () => {
  const html = renderToStaticMarkup(createElement(ShortAnswer, { text: 'It adds prices. Not sure: where items comes from.' }));
  assert.match(html, /^<div class="short-answer"><p>It adds prices\.<\/p><div class="short-answer__unsure"><p>Not sure: where items comes from\.<\/p><\/div><\/div>$/);
  assert.doesNotMatch(renderToStaticMarkup(createElement(ShortAnswer, { text: 'It adds prices.' })), /short-answer__unsure/);
});

test('Suggested fixes after the "Not sure:" line stay out of the quiet block; one inside the fixes is not the uncertainty line', () => {
  const fixes = '### Suggested fixes\n- `items` may be empty. Not sure: the caller. Check `items.length` first.';
  assert.deepEqual(splitUnsure(`It adds prices. Not sure: where items comes from.\n\n${fixes}`), { main: 'It adds prices.', unsure: 'Not sure: where items comes from.', after: fixes });
  assert.deepEqual(splitUnsure(`It adds prices.\n\n${fixes}`), { main: `It adds prices.\n\n${fixes}`, unsure: '', after: '' });
  const html = renderToStaticMarkup(createElement(ShortAnswer, { text: `It adds prices. Not sure: where items comes from.\n\n${fixes}` }));
  assert.match(html, /<div class="short-answer__unsure"><p>Not sure: where items comes from\.<\/p><\/div><h3[^>]*>Suggested fixes<\/h3><ul[^>]*><li>/);
});

const render = (text: string, streaming = false) => renderToStaticMarkup(createElement(ShortAnswer, { text, streaming }));
const items = (html: string) => [...html.matchAll(/<li>(.*?)<\/li>/g)].map((m) => m[1]);

test('dot points render as a real list, then the "Not sure:" line in its quiet block', () => {
  const html = render('- Adds up the cart prices\n- `return items.reduce((sum, i) => sum + i.price, 0)` sums them\n- An empty cart gives 0\n- Check `price` is a number\n\nNot sure: where `items` comes from.');
  assert.match(html, /^<div class="short-answer"><ul class="short-answer__points"><li>Adds up the cart prices<\/li><li><code class="inline" title="return items.reduce\(\(sum, i\) =&gt; sum \+ i.price, 0\)">return items.reduce\(\(sum, i\) =&gt; sum \+ i.price, 0\)<\/code> sums them<\/li><li>An empty cart gives 0<\/li><li>Check <code class="inline">price<\/code> is a number<\/li><\/ul><div class="short-answer__unsure"><p>Not sure: where <code class="inline">items<\/code> comes from\.<\/p><\/div><\/div>$/);
  assert.deepEqual(splitPoints('- a\n- b\n- c\n- d\nNot sure: e'), { points: ['a', 'b', 'c', 'd'], rest: 'Not sure: e' }, 'no blank line before it');
  assert.deepEqual(splitUnsure('- a\n- b\nNot sure: e'), { main: '- a\n- b', unsure: 'Not sure: e', after: '' }, 'after a new line, with no full stop before it');
});

test('a "- Not sure:" bullet is the quiet line, not a point', () => {
  for (const text of ['- a\n- b\n- c\n- Not sure: the caller', '- a\n- b\n- c\n\n- Not sure: the caller']) {
    const html = render(text);
    assert.deepEqual(items(html), ['a', 'b', 'c']);
    assert.match(html, /<\/ul><div class="short-answer__unsure"><p>Not sure: the caller<\/p><\/div><\/div>$/);
  }
});

test('3 points from a short selection; only the second point opening with code is the key line', () => {
  const html = render('- Returns early for a missing user\n- `if (!user) return null` stops early\n- `null` reaches the caller');
  assert.deepEqual(items(html), ['Returns early for a missing user', '<code class="inline" title="if (!user) return null">if (!user) return null</code> stops early', '<code class="inline">null</code> reaches the caller']);
  assert.doesNotMatch(html, /short-answer__unsure/);
  assert.doesNotMatch(render('- a\n- Stops early at `if (!user)`\n- c'), /title=/, 'code later in the key point is a plain chip');
});

test('Suggested fixes after the points render as today, with or without the "Not sure:" line', () => {
  const fixes = '### Suggested fixes\n- `items` may be empty. Not sure: the caller. Check `items.length` first.';
  const html = render(`- a\n- b\n- c\n\nNot sure: where items comes from.\n\n${fixes}`);
  assert.match(html, /^<div class="short-answer"><ul class="short-answer__points"><li>a<\/li><li>b<\/li><li>c<\/li><\/ul><div class="short-answer__unsure"><p>Not sure: where items comes from\.<\/p><\/div><h3[^>]*>Suggested fixes<\/h3><ul class="rich-list"><li>/);
  const bare = render(`- a\n- b\n- c\n\n${fixes}`);
  assert.match(bare, /<\/ul><h3[^>]*>Suggested fixes<\/h3><ul class="rich-list"><li><code class="inline">items<\/code> may be empty\. Not sure: the caller\./);
  assert.doesNotMatch(bare, /short-answer__unsure/, 'a "Not sure:" inside the fixes is not the quiet line');
});

test('text that is not a list renders exactly as today\'s paragraph', () => {
  assert.equal(splitPoints('It adds prices. Not sure: where items comes from.'), null);
  assert.equal(splitPoints('Here is what it does:\n- a\n- b'), null, 'something before the points');
  assert.equal(splitPoints('* a\n* b'), null);
  assert.equal(render('It adds prices. Not sure: where items comes from.'), '<div class="short-answer"><p>It adds prices.</p><div class="short-answer__unsure"><p>Not sure: where items comes from.</p></div></div>');
  assert.equal(render('I can only explain code, and this looks like a paragraph of prose.'), '<div class="short-answer"><p>I can only explain code, and this looks like a paragraph of prose.</p></div>');
});

test('while streaming, a half-written last point stays a point, and the points shown never change', () => {
  const full = '- Waits for input to go quiet\n- `clearTimeout(timer)` drops the last call\n- Only the final call runs\n\nNot sure: what calls it.';
  const done = items(render(full));
  let shown: string[] = [];
  for (let end = 1; end <= full.length; end += 1) {
    const now = items(render(full.slice(0, end), true));
    assert.ok(now.length >= shown.length, `no point goes away at ${end}`);
    // Every point but the one being written is already final.
    now.slice(0, -1).forEach((point, i) => assert.equal(point, done[i], `point ${i + 1} at ${end}`));
    shown = now;
  }
  const writing = render('- Waits for input to go quiet\n- Only the fin', true);
  assert.deepEqual(items(writing), ['Waits for input to go quiet', 'Only the fin<span class="cursor"></span>']);
  const waits = ['Waits<span class="cursor"></span>'];
  assert.deepEqual(items(render('- Waits\n-', true)), waits, 'the next marker waits for its words');
  assert.deepEqual(items(render('- Waits\n- ', true)), waits);
  assert.deepEqual(items(render('- Waits\n- Not s', true)), waits, 'what may be "Not sure:" waits');
  assert.equal(render('- Waits\n\nNot s', true), '<div class="short-answer"><ul class="short-answer__points"><li>Waits<span class="cursor"></span></li></ul></div>');
  assert.equal(render('-', true), '<div class="short-answer"><span class="cursor"></span></div>', 'the first marker is the list on its way, not a paragraph');
});

test('while streaming, a half-written code span in a point is closed, or waits when nothing follows it yet', () => {
  assert.deepEqual(items(render('- a\n- `if (!user) ret', true)), ['a', '<code class="inline" title="if (!user) ret">if (!user) ret</code><span class="cursor"></span>']);
  assert.deepEqual(items(render('- a\n- `', true)), ['a', '<span class="cursor"></span>']);
  assert.deepEqual(items(render('- a `b\n- c', true)), ['a `b', 'c<span class="cursor"></span>'], 'a finished point keeps a lone backtick as text');
});

test('a key line wider than the column is still one chip with the whole line in its title, never cut', () => {
  const line = `const total = ${Array.from({ length: 30 }, (_, i) => `order.items[${i}].price`).join(' + ')};`;
  const html = render(`- Sums every price\n- \`${line}\` adds them all\n- Check for missing prices`);
  assert.equal(items(html)[1], `<code class="inline" title="${line}">${line}</code> adds them all`);
  // MUST-655c and MUST-655a: code in a point wraps (no ellipsis), and a point is never clipped.
  const css = readFileSync(path.resolve(__dirname, '../src/renderer/widget/widget.css'), 'utf8');
  const rules = css.split('\n').filter((rule) => rule.includes('.short-answer__points'));
  assert.match(rules.find((rule) => rule.includes('code.inline')) ?? '', /overflow-wrap: anywhere; -webkit-box-decoration-break: clone; box-decoration-break: clone;/);
  assert.ok(rules.length >= 4 && rules.every((rule) => !/line-clamp|max-height|text-overflow|nowrap|overflow: hidden/.test(rule)), rules.join('\n'));
});

test('markup in a point is shown as written: no HTML, links, bold or citations, only the code chip', () => {
  const html = render('- <img src=x onerror="alert(1)"> runs [this link](https://example.com) **now**\n- `<b>x</b>` writes [[cite:a.ts:1]] and _this_\n- c');
  assert.deepEqual(items(html), [
    '&lt;img src=x onerror=&quot;alert(1)&quot;&gt; runs [this link](https://example.com) **now**',
    '<code class="inline" title="&lt;b&gt;x&lt;/b&gt;">&lt;b&gt;x&lt;/b&gt;</code> writes [[cite:a.ts:1]] and _this_',
    'c',
  ]);
  assert.doesNotMatch(html, /<(a|img|b|strong|em)[\s>]/);
});
