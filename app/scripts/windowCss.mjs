import { readFileSync, readdirSync } from 'node:fs';

/** The renderer windows scripts/build.mjs builds, each with its own stylesheet. */
export const RENDERER_WINDOWS = ['bar', 'widget', 'companion', 'ghost', 'hoverCard'];

/** One window's stylesheet as build.mjs writes it (paths from app/). test/cssTokens.test.ts reads the same text. */
export function windowCss(name) {
  const read = (path) => readFileSync(`src/renderer/${path}`, 'utf8');
  const shared = ['fonts', 'tokens', 'usageRings', 'buddy', 'vibeBubble', 'pasteTarget', 'shortcutGuide', 'consentForm'].map((f) => read(`shared/${f}.css`));
  // v8 (ledger 691): the syntax colours and the short answer (grouped rows, line pills) look the same in every window.
  const answer = `${read('shared/syntax.css')}\n${read('shared/shortAnswer.css')}`;
  const css = read(`${name}/${name}.css`);
  // The companion's v3 design layer loads last so it wins over the older layers; the 0.1.51 redesign (app-0151.css) after v7.
  const v3 = name === 'companion' ? `\n${['v3', 'v5', 'v7', 'app-0151'].map((f) => read(`companion/${f}.css`)).join('\n')}` : '';
  // Mono (shared/mono.css: tokens + shared rules) loads last in every window, then that window's Mono slices
  // (src/renderer/<name>/mono-*.css, in name order): frame, screens, quiz, overlay, island.
  const look = read('shared/mono.css');
  const slices = readdirSync(`src/renderer/${name}`).filter((f) => /^mono-.*\.css$/.test(f)).sort().map((f) => read(`${name}/${f}`)).join('\n');
  return `${shared.join('\n')}\n${answer}\n${css}${v3}\n${look}\n${slices}`;
}
