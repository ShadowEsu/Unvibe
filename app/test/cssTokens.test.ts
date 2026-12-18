import assert from 'node:assert/strict';
import test from 'node:test';
import { RENDERER_WINDOWS, windowCss } from '../scripts/windowCss.mjs';

/*
 * Resolves the custom properties set on <html> in each window's built stylesheet, the way the cascade does, for every
 * root state the windows set (theme, the companion's v3/v7 look, platform, density). A var() cycle voids every name in
 * it: in the 0.1.58 RC one took out the ink, the box borders and every purple fill in the companion (axe
 * color-contrast on Ask Vibe and the Settings Island preview).
 */

type Attrs = Record<string, string>;
type Decl = { value: string; important: boolean; spec: number; order: number };

function splitTop(text: string, sep: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < text.length; i += 1) {
    const c = text[i];
    if (c === '(' || c === '[') depth += 1;
    else if (c === ')' || c === ']') depth -= 1;
    else if (c === sep && depth === 0) {
      parts.push(text.slice(start, i));
      start = i + 1;
    }
  }
  parts.push(text.slice(start));
  return parts;
}

/** Style rules at the top level and inside @media / @supports; the body keeps any nested rules. */
function styleRules(css: string): { selector: string; body: string }[] {
  const rules: { selector: string; body: string }[] = [];
  let prelude = '';
  for (let i = 0; i < css.length; i += 1) {
    const c = css[i];
    if (c === ';' && prelude.trim().startsWith('@')) {
      prelude = '';
    } else if (c === '{') {
      let depth = 1;
      let j = i + 1;
      for (; j < css.length && depth > 0; j += 1) {
        if (css[j] === '{') depth += 1;
        else if (css[j] === '}') depth -= 1;
      }
      const head = prelude.trim();
      const body = css.slice(i + 1, j - 1);
      if (/^@(media|supports)\b/.test(head)) rules.push(...styleRules(body));
      else if (!head.startsWith('@')) rules.push({ selector: head, body });
      prelude = '';
      i = j - 1;
    } else if (c === '}') {
      prelude = '';
    } else {
      prelude += c;
    }
  }
  return rules;
}

/** Specificity (classes × 1000 + types) of a selector that matches <html> in this state, else null. */
function rootSpecificity(selector: string, attrs: Attrs): number | null {
  const head = /^(:root|html)/.exec(selector);
  if (!head) return null;
  let spec = head[1] === ':root' ? 1000 : 1;
  let rest = selector.slice(head[1].length);
  const attrMatches = (compound: string): { ok: boolean; spec: number } | null => {
    let ok = true;
    let s = 0;
    let text = compound;
    while (text) {
      const m = /^\[([\w-]+)(?:=["']?([^"'\]]*)["']?)?\]/.exec(text);
      if (!m) return null;
      const has = Object.prototype.hasOwnProperty.call(attrs, m[1]);
      if (!has || (m[2] !== undefined && attrs[m[1]] !== m[2])) ok = false;
      s += 1000;
      text = text.slice(m[0].length);
    }
    return { ok, spec: s };
  };
  while (rest) {
    const not = /^:not\(([^()]*)\)/.exec(rest);
    if (not) {
      const inner = attrMatches(not[1]);
      if (!inner || inner.ok) return null;
      spec += inner.spec;
      rest = rest.slice(not[0].length);
      continue;
    }
    const attr = /^\[[^\]]+\]/.exec(rest);
    if (!attr) return null;
    const one = attrMatches(attr[0]);
    if (!one || !one.ok) return null;
    spec += one.spec;
    rest = rest.slice(attr[0].length);
  }
  return spec;
}

function rootProperties(css: string, attrs: Attrs): Map<string, Decl> {
  const winners = new Map<string, Decl>();
  let order = 0;
  for (const { selector, body } of styleRules(css.replace(/\/\*[\s\S]*?\*\//g, ''))) {
    const specs = splitTop(selector, ',').map((s) => rootSpecificity(s.trim(), attrs)).filter((s): s is number => s !== null);
    if (!specs.length) continue;
    const spec = Math.max(...specs);
    let own = body;
    for (let prev = ''; prev !== own; ) {
      prev = own;
      own = own.replace(/[^;{}]*\{[^{}]*\}/g, '');
    }
    for (const part of splitTop(own, ';')) {
      const m = /^\s*(--[\w-]+)\s*:([\s\S]*)$/.exec(part);
      if (!m) continue;
      order += 1;
      const important = /!important\s*$/.test(m[2]);
      const decl = { value: m[2].replace(/!important\s*$/, '').trim(), important, spec, order };
      const was = winners.get(m[1]);
      const beats = !was
        || (decl.important !== was.important ? decl.important : decl.spec !== was.spec ? decl.spec > was.spec : decl.order > was.order);
      if (beats) winners.set(m[1], decl);
    }
  }
  return winners;
}

function findCycle(props: Map<string, Decl>): string[] | null {
  const done = new Set<string>();
  const visit = (name: string, path: string[]): string[] | null => {
    const at = path.indexOf(name);
    if (at >= 0) return [...path.slice(at), name];
    if (done.has(name) || !props.has(name)) return null;
    for (const [, next] of props.get(name)!.value.matchAll(/var\(\s*(--[\w-]+)/g)) {
      const cycle = visit(next, [...path, name]);
      if (cycle) return cycle;
    }
    done.add(name);
    return null;
  };
  for (const name of props.keys()) {
    const cycle = visit(name, []);
    if (cycle) return cycle;
  }
  return null;
}

/** The value with every var() substituted (fallback when the name is unset); null if it resolves to nothing. */
function resolve(props: Map<string, Decl>, name: string): string | null {
  const decl = props.get(name);
  if (!decl) return null;
  let value = decl.value;
  for (let guard = 0; guard < 50 && value.includes('var('); guard += 1) {
    let failed = false;
    value = value.replace(/var\(\s*(--[\w-]+)\s*(?:,([^()]*))?\)/g, (_all, ref: string, fallback?: string) => {
      const r = resolve(props, ref) ?? fallback?.trim() ?? null;
      if (r === null) failed = true;
      return r ?? '';
    });
    if (failed) return null;
  }
  return value.includes('var(') ? null : value;
}

function luminance(hex: string): number {
  const h = hex.replace('#', '');
  const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h.slice(0, 6);
  const [r, g, b] = [0, 2, 4].map((i) => {
    const c = parseInt(full.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
const contrast = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

function rootStates(name: string): { label: string; attrs: Attrs }[] {
  const looks: Attrs[] = name === 'companion'
    ? [{}, { 'data-ui': 'v3', 'data-v7': '', 'data-r2': 'g1', 'data-platform': 'mac' }, { 'data-ui': 'v3', 'data-v7': '', 'data-r2': 'g1', 'data-platform': 'win' }]
    : [{ 'data-r2': 'g1' }];
  const states: { label: string; attrs: Attrs }[] = [];
  for (const theme of ['light', 'dark']) {
    for (const density of ['comfortable', 'compact']) {
      for (const look of looks) {
        const attrs = { ...look, 'data-theme': theme, 'data-density': density };
        states.push({ label: `${name} ${JSON.stringify(attrs)}`, attrs });
      }
    }
  }
  return states;
}

test('no window stylesheet has a var() cycle on <html>, in any theme, look, platform or density', () => {
  for (const name of RENDERER_WINDOWS) {
    const css = windowCss(name);
    for (const { label, attrs } of rootStates(name)) {
      const cycle = findCycle(rootProperties(css, attrs));
      assert.equal(cycle, null, `${label}: ${cycle?.join(' → ')}`);
    }
  }
});

test('the Mono roles resolve to colours, and text on them meets 4.5:1 (axe color-contrast)', () => {
  for (const name of RENDERER_WINDOWS) {
    const css = windowCss(name);
    for (const { label, attrs } of rootStates(name)) {
      const props = rootProperties(css, attrs);
      const colour = (token: string) => {
        const value = resolve(props, token);
        assert.match(value ?? 'nothing', /^#[0-9a-f]{3,8}$/i, `${label}: ${token} resolves to ${value ?? 'nothing'}`);
        return value!;
      };
      for (const token of ['--u-paper', '--u-surface', '--u-ink', '--u-ink-2', '--u-ink-3', '--u-border', '--u-action', '--u-action-on', '--u-accent-soft']) colour(token);
      // The filled button (Ask Vibe, Save): its text on the purple, at rest and hovered.
      for (const fill of ['--u-action', '--u-action-hover']) {
        const ratio = contrast(colour('--u-action-on'), colour(fill));
        assert.ok(ratio >= 4.5, `${label}: --u-action-on on ${fill} is ${ratio.toFixed(2)}:1`);
      }
      // Grey text on the darkest ground it sits on (table heads, "Not installed", the sign-in code line).
      for (const ground of ['--u-paper', '--u-sunken']) {
        const ratio = contrast(colour('--u-ink-3'), colour(ground));
        assert.ok(ratio >= 4.5, `${label}: --u-ink-3 on ${ground} is ${ratio.toFixed(2)}:1`);
      }
      // The Settings Island preview: the pill is ink, its name the ground colour.
      const pill = contrast(colour('--u-paper'), colour('--u-ink'));
      assert.ok(pill >= 4.5, `${label}: --u-paper on --u-ink is ${pill.toFixed(2)}:1`);
    }
  }
});
