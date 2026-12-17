// Look walk (Design MUST-B1, ledger 666): the app's own windows drawn by the real system on a Mac and a Windows
// runner, with fixed mock answers, so Design can check fonts, wraps and colours on Core Text and DirectWrite.
// It runs the development build of this commit (`electron <app dir>`), never a packaged one: only a development
// build reads UNVIBE_BACKEND (main/backendUrl.ts), and here that is a server inside this script on 127.0.0.1.
// Nothing leaves the runner: no hosted AI, no install row, no sign-in.
//
// Per theme (light, then dark) on a fresh profile with setup done and the AI agreement on file:
//   the lesson of a saved explanation; the panel's dot points for two selections (4 points; 5 points whose key
//   line wraps in its chip) and the level menu open; the Island and its card.
// Each state is a page capture (CSS px), the operating system's whole-screen capture (the pixels on screen at the
// app's 7/8 zoom) and an axe check (serious and critical findings are FAIL lines).
//
// The explanations start from the clipboard (setup's "Explain my clipboard"), so no editor or Accessibility
// grant is involved. The answers are written as dot points, which the panel draws the same however the
// explanation started; which runs ask for points is covered by the app's tests.
//
// Env: UNVIBE_APP_DIR (the built app folder, required), SHOTS_DIR, UNVIBE_OS ("mac" | "windows"), AXE_PATH.
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { launchApp } from './cdp-launch.mjs';

const appDir = process.env.UNVIBE_APP_DIR;
if (!appDir || !existsSync(path.join(appDir, 'package.json'))) throw new Error('UNVIBE_APP_DIR must be the built app folder');
const electron = createRequire(path.join(appDir, 'package.json'))('electron');
const out = process.env.SHOTS_DIR ?? path.resolve('look-shots');
// linux: a developer's smoke run under xvfb (no whole-screen capture; the clipboard is written by the page).
const os = process.env.UNVIBE_OS ?? (process.platform === 'win32' ? 'windows' : process.platform === 'darwin' ? 'mac' : 'linux');
mkdirSync(out, { recursive: true });
const report = [];
const log = (ok, step, detail = '') => { report.push(`${ok ? 'PASS' : 'FAIL'}  ${step}${detail ? `: ${detail}` : ''}`); console.log(report.at(-1)); };
const note = (text) => { report.push(`NOTE  ${text}`); console.log(report.at(-1)); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const DEBOUNCE = 'function debounce(fn, wait) {\n  let timer;\n  return (...args) => {\n    clearTimeout(timer);\n    timer = setTimeout(() => fn(...args), wait);\n  };\n}';
const COPIED = "async function waitForCopiedText(): Promise<string> {\n  // Windows editors and terminals can take longer to commit the copy after SendKeys.\n  const attempts = isWindows ? 32 : 18;\n  for (let attempt = 0; attempt < attempts; attempt += 1) {\n    await delay(70);\n    const text = clipboard.readText();\n    if (text.trim().length > 0) return text;\n  }\n  return '';\n}";
// The answer for each selection, matched by a word in its code, in the v8 grouped format the 0.1.58 app asks for
// (grouped: true, ledger 691): a summary line, a "Risk:" line, then ## groups of "- L3 …" bullets. The second one's
// What it does key line holds a long code chip, so it must wrap inside its chip in the panel (MUST-655c).
const ANSWERS = [
  ['waitForCopiedText', [
    'Polls the clipboard until copied text appears, then returns it.',
    'Risk: Medium risk, 2 things to watch.',
    '',
    '## What it does',
    '- L3 Tries 32 times on Windows, 18 elsewhere',
    '- L5 `const text = clipboard.readText(); if (text.trim().length > 0) return text;` reads and returns the copy',
    '- L4 Waits `70` ms between tries',
    '',
    '## Watch out',
    '- L6 Stale clipboard text would be returned immediately',
    '- L9 Returns an empty string after the last try',
    '',
    '## Fix',
    '- L5 Clear the clipboard before sending the copy keys',
    '',
    '## Concepts',
    '- L4-8 Polling: check, wait, check again',
  ].join('\n')],
  ['debounce', [
    'Wraps `fn` so it runs once, after the calls stop for `wait` ms.',
    'Risk: Low risk, 1 thing to watch.',
    '',
    '## What it does',
    '- L2 Keeps one `timer` shared by every call',
    '- L4 `clearTimeout(timer)` restarts the wait on every call',
    "- L5 Runs `fn` with the last call's arguments",
    '',
    '## Watch out',
    '- L5 Check that `wait` suits what you debounce',
  ].join('\n')],
];
// A saved explanation, so Library has a lesson to open; the launch-at-login question already answered, so its
// dialog doesn't cover the panel after the first explanation.
const STORE = {
  outbox: [],
  loginPromptAsked: true,
  events: [{
    id: 'look-walk-debounce', ts: '2026-11-27T15:35:36.119Z', eventType: 'explanation_completed', localDate: '2026-11-27',
    timezone: 'America/Los_Angeles', scope: 'selection', level: 'intermediate', outcome: 'understood', lines: 9,
    // Round 4: one line with a string, a number and a call, so the lesson shot shows every syntax colour.
    language: 'javascript', sourceApp: 'Code', code: `${DEBOUNCE}\n\nconst saveSoon = debounce(() => save('draft'), 300);`, concept: 'trailing-edge debounce', conceptLabel: 'Trailing-edge debounce',
    answeredOn: [], project: 'sample-app', file: 'src/lib/debounce.js',
    explanation: "Turns a burst of calls into one call to `fn`, `wait` ms after the last.\nRisk: Low risk, 1 thing to watch.\n\n## What it does\n- L2 `let timer` lives in the closure, so every call sees it\n- L4 `clearTimeout(timer)` cancels the call that was waiting\n- L5 `setTimeout` schedules a new one `wait` ms out\n\n## Watch out\n- L5 Only the last call's arguments reach `fn`\n\n## Concepts\n- L1-7 Debounce: wait for a pause, then run once",
  }],
};

// --- The mock API: the usage the panel asks for, and each explanation streamed in small pieces. ---
const requests = [];
let streaming = 0;
const server = createServer((req, res) => {
  let raw = '';
  req.on('data', (chunk) => { raw += chunk; });
  req.on('end', () => {
    const url = new URL(req.url ?? '/', 'http://127.0.0.1');
    let body = {};
    try { body = raw ? JSON.parse(raw) : {}; } catch { /* not JSON */ }
    if (req.method === 'GET' && url.pathname === '/api/v1/trial/usage') {
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ plan: 'trial', usage: [{ kind: 'ai_explanation', used: 1, limit: 30, remaining: 29, resetsAt: '2026-12-21T00:00:00.000Z' }] }));
      return;
    }
    if (req.method === 'POST' && url.pathname === '/api/v1/reviews') {
      const code = String(body.context?.code ?? '');
      const text = (ANSWERS.find(([word]) => code.includes(word)) ?? ANSWERS[1])[1];
      requests.push({ word: ANSWERS.find(([word]) => code.includes(word))?.[0] ?? 'other', detail: body.detail ?? null, level: body.level ?? null });
      res.writeHead(200, { 'content-type': 'text/event-stream' });
      const chunks = text.match(/[\s\S]{1,40}/g) ?? [text];
      streaming += 1;
      let i = 0;
      const tick = () => {
        if (i >= chunks.length) {
          res.end(`data: ${JSON.stringify({ type: 'done', model: 'look-walk-mock', mock: false })}\n\n`);
          streaming -= 1;
          return;
        }
        res.write(`data: ${JSON.stringify({ type: 'token', text: chunks[i] })}\n\n`);
        i += 1;
        setTimeout(tick, 40);
      };
      tick();
      return;
    }
    res.writeHead(404, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ error: 'not_found' }));
  });
});
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const backend = `http://127.0.0.1:${server.address().port}`;

// --- Captures ---
const axePath = [process.env.AXE_PATH, path.resolve('node_modules/axe-core/axe.min.js')].find((p) => p && existsSync(p));
const axeSource = axePath ? readFileSync(axePath, 'utf8') : null;
if (!axeSource) note('a11y: skipped, axe-core not found (set AXE_PATH to axe.min.js)');
let n = 0;
const file = (label) => path.join(out, `${String(++n).padStart(2, '0')}-${os}-${label}.png`);

async function a11y(page, label) {
  if (!axeSource) return;
  try {
    if (!(await page.evaluate(() => Boolean(window.axe)))) await page.evaluate(axeSource);
    const found = await page.evaluate(async () => (await window.axe.run(document, { resultTypes: ['violations'] })).violations
      .filter((v) => v.impact === 'serious' || v.impact === 'critical')
      .map((v) => ({ id: v.id, nodes: v.nodes.slice(0, 6).map((x) => ({ target: x.target.join(' '), why: x.failureSummary?.split('\n').slice(1, 2).join(' ').trim() })) })));
    if (found.length) {
      log(false, `a11y ${label}`, found.map((v) => v.id).join(', '));
      for (const v of found) for (const x of v.nodes) report.push(`      ${v.id}: ${x.target} | ${x.why ?? ''}`);
    } else log(true, `a11y ${label}`);
  } catch (e) { note(`a11y ${label}: not checked (${e.message.split('\n')[0]})`); }
}

function desktopShot(label) {
  if (os === 'linux') return;
  const target = file(`desktop-${label}`);
  try {
    if (os === 'mac') execFileSync('screencapture', ['-x', target]);
    else execFileSync('powershell', ['-NoProfile', '-Command',
      `Add-Type -AssemblyName System.Windows.Forms,System.Drawing; $b=[System.Windows.Forms.SystemInformation]::VirtualScreen; $bmp=New-Object System.Drawing.Bitmap $b.Width,$b.Height; $g=[System.Drawing.Graphics]::FromImage($bmp); $g.CopyFromScreen($b.Left,$b.Top,0,0,$bmp.Size); $bmp.Save('${target}')`]);
  } catch (e) { log(false, `desktop capture ${label}`, e.message.split('\n')[0]); }
}

async function shot(page, label, selector) {
  try {
    if (selector) await page.locator(selector).first().screenshot({ path: file(label), animations: 'disabled' });
    else await page.screenshot({ path: file(label), animations: 'disabled' });
  } catch (e) { log(false, `capture ${label}`, e.message.split('\n')[0]); }
  desktopShot(label);
  await a11y(page, label);
}

async function setClipboard(page, text) {
  if (os === 'mac') execFileSync('pbcopy', { input: text });
  else if (os === 'windows') execFileSync('powershell', ['-NoProfile', '-Command', 'Set-Clipboard -Value $env:LOOK_CLIP'], { env: { ...process.env, LOOK_CLIP: text } });
  else await page.evaluate((t) => navigator.clipboard.writeText(t), text);
}

/** Explains `code` from the clipboard and waits for the panel to finish drawing its answer. */
async function explain(app, companion, code, label) {
  const before = requests.length;
  await setClipboard(companion, code);
  await companion.evaluate(() => window.unvibe.explainClipboard());
  const panel = await app.windowWith('widget.html', 20000);
  const t = Date.now();
  while (Date.now() - t < 30000 && (requests.length === before || streaming > 0)) await sleep(200);
  await sleep(1200);
  const points = panel ? await panel.locator('.short-answer__points li').count() : 0;
  log(Boolean(panel) && requests.length > before && points >= 3, `${label}: the panel shows the answer as dot points`, `${points} points`);
  // The panel follows the stream down; the first capture is the answer from its top, as someone reads it.
  await panel?.evaluate(() => { for (const e of document.querySelectorAll('*')) if (e.scrollHeight > e.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(e).overflowY)) e.scrollTop = 0; });
  await sleep(300);
  return panel;
}

const display = os === 'mac'
  ? execFileSync('system_profiler', ['SPDisplaysDataType']).toString().split('\n').map((l) => l.trim()).filter((l) => /resolution|retina|display type|looks like|pixels|mirror|online/i.test(l)).join('; ')
  : os === 'windows'
    ? execFileSync('powershell', ['-NoProfile', '-Command', 'Add-Type -AssemblyName System.Windows.Forms; $s=[System.Windows.Forms.Screen]::PrimaryScreen; "$($s.Bounds.Width)x$($s.Bounds.Height)"; (Get-ItemProperty "HKCU:\\Control Panel\\Desktop\\WindowMetrics" -ErrorAction SilentlyContinue).AppliedDPI']).toString().trim().split(/\r?\n/).join(' dpi ')
    : 'xvfb';
note(`system: ${os}, display ${display || 'unknown'}`);

for (const theme of ['light', 'dark']) {
  const userData = mkdtempSync(path.join(tmpdir(), `unvibe-look-${theme}-`));
  writeFileSync(path.join(userData, 'unvibe-settings.json'), JSON.stringify({ onboarded: true, ownCodeExplained: true, settingsRevision: 8, appearanceRevision: 2, theme }));
  writeFileSync(path.join(userData, 'unvibe-consent.json'), JSON.stringify({ records: [{ items: ['ai_send', 'terms', 'age_18'], provider: 'unvibe', policyVersion: '2026-10-30', agreedAt: new Date().toISOString() }] }));
  writeFileSync(path.join(userData, 'unvibe-store.json'), JSON.stringify(STORE));
  const app = await launchApp({ exe: electron, userData, args: [appDir], env: { ...process.env, UNVIBE_BACKEND: backend }, timeout: 90000 });
  try {
    const companion = await app.windowWith('companion.html', 60000);
    if (!companion) throw new Error('the main window did not open');
    await sleep(2500);
    await companion.evaluate(() => [...document.querySelectorAll('button')].filter((b) => ['Not now', 'Maybe later'].includes(b.textContent)).forEach((b) => b.click()));
    log((await companion.evaluate(() => document.documentElement.dataset.theme)) === theme, `${theme}: the app draws the ${theme} theme`);

    await companion.locator('#companion-sidebar').getByText('Library', { exact: true }).click();
    await sleep(1200);
    await companion.locator('.mlib-row__open, .mlib-card__go').first().click();
    await sleep(1800);
    log(await companion.locator('.lesson-explain, .mles-code__line').first().isVisible().catch(() => false), `${theme}: the lesson opens`);
    // Every line of the lesson's code shows whole inside its well: none past the right edge or below the bottom
    // (rc-0158 16-r4: line 9 sat cut off at the right).
    const cutLines = await companion.evaluate(() => {
      const well = document.querySelector('.mles-code');
      if (!well) return null;
      const box = well.getBoundingClientRect();
      return [...well.querySelectorAll('.mles-code__line')].flatMap((line, i) => {
        const range = document.createRange();
        range.selectNodeContents(line);
        return [...range.getClientRects()].some((r) => r.width > 0 && (r.right > box.right + 0.5 || r.bottom > box.bottom + 0.5)) ? [i + 1] : [];
      });
    });
    log(Array.isArray(cutLines) && cutLines.length === 0, `${theme}: every line of the lesson's code shows whole in its well`, cutLines?.length ? `cut: ${cutLines.join(', ')}` : '');
    await shot(companion, `${theme}-lesson`);

    let panel = await explain(app, companion, DEBOUNCE, `${theme} debounce`);
    if (panel) {
      await shot(panel, `${theme}-dots-4`);
      await panel.locator('.ob-level__pill').click();
      await sleep(500);
      log((await panel.locator('[role="menuitemradio"]').count()) === 5, `${theme}: the level menu opens with 5 levels`);
      await shot(panel, `${theme}-level-menu-open`);
      await panel.keyboard.press('Escape');
      await sleep(300);
      await panel.keyboard.press('Escape');
      await sleep(1500);
    }
    panel = await explain(app, companion, COPIED, `${theme} waitForCopiedText`);
    if (panel) {
      const lines = await panel.evaluate(() => {
        const chip = document.querySelector('.short-answer__points li:nth-child(2) code');
        return chip ? chip.getClientRects().length : 0;
      });
      log(lines >= 2, `${theme}: the key line's code chip wraps (MUST-655c)`, `${lines} line boxes`);
      await shot(panel, `${theme}-dots-5`);
      await panel.evaluate(() => document.querySelector('.short-answer__unsure, .short-answer__points li:last-child')?.scrollIntoView({ block: 'end' }));
      await sleep(400);
      await shot(panel, `${theme}-dots-5-end`);
    }

    const bar = await app.windowWith('bar.html', 10000);
    if (bar) {
      await shot(bar, `${theme}-island`, '.island');
      await bar.locator('.island__compact').click().catch(() => {});
      await sleep(1500);
      await shot(bar, `${theme}-island-card`, '.island');
    } else log(false, `${theme}: the Island window`, 'not found');
  } catch (e) {
    log(false, `${theme} walk`, e.message.split('\n')[0]);
  } finally {
    await app.close();
  }
}

server.close();
note(`explanations served: ${requests.map((r) => `${r.word}/${r.detail ?? '-'}`).join(', ')}`);
writeFileSync(path.join(out, 'report.txt'), `${report.join('\n')}\n`);
if (report.some((l) => l.startsWith('FAIL'))) process.exitCode = 1;
