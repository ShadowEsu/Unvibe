// QA only (qa/win-shortcut-0156): on a Windows runner, after the 0.1.56 RC's setup (or install.ps1 for public v0.1.56)
// installed Unvibe, drive the installed app through its debug port (app/e2e/cdp-launch.mjs) and prove two things:
//  A. every surface that shows the explain shortcut reads Ctrl+Alt+U (never ⌘ / Cmd / Command / Control+U);
//  B. selecting code in Notepad and pressing Ctrl+Alt+U ends in an explanation in the Unvibe panel.
// Env: UNVIBE_EXE, UNVIBE_PROFILE (the default %APPDATA%\Unvibe profile the first launch used), SHOTS_DIR, WANT_VERSION,
//      QA_AI_OK (must be "1": B sends one selection for one hosted explanation).
import { launchApp, readStore } from './cdp-launch.mjs';
import { execFile, execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const exe = process.env.UNVIBE_EXE;
const userData = process.env.UNVIBE_PROFILE;
const out = process.env.SHOTS_DIR;
mkdirSync(out, { recursive: true });
const report = [];
const labels = [];
let n = 0;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const log = (ok, step, detail = '') => { report.push(`${ok === null ? 'NOTE' : ok ? 'PASS' : 'FAIL'}  ${step}${detail ? `: ${detail}` : ''}`); console.log(report.at(-1)); };
const name = (label) => `${String(++n).padStart(2, '0')}-${label}.png`;
const short = (e) => String(e?.message ?? e).split('\n')[0];

function desktopShot(label) {
  const file = path.join(out, name(`desktop-${label}`));
  try {
    execFileSync('powershell', ['-NoProfile', '-Command',
      `Add-Type -AssemblyName System.Windows.Forms,System.Drawing; $b=[System.Windows.Forms.SystemInformation]::VirtualScreen; $bmp=New-Object System.Drawing.Bitmap $b.Width,$b.Height; $g=[System.Drawing.Graphics]::FromImage($bmp); $g.CopyFromScreen($b.Left,$b.Top,0,0,$bmp.Size); $bmp.Save('${file}')`]);
  } catch (e) { log(false, `desktop shot ${label}`, short(e)); }
  return path.basename(file);
}
async function shot(page, label) {
  const file = name(label);
  try { await page.screenshot({ path: path.join(out, file), animations: 'disabled' }); } catch (e) { log(false, `screenshot ${label}`, short(e)); }
  return file;
}

// Every key-looking string a window shows: visible text, aria-label and title attributes, and key caps.
const BAD = /⌘|⌃|⌥|\bCmd\b|\bCommand\b|CommandOrControl|Control\+U|\bControl U\b/;
async function scan(page, surface) {
  if (page.isClosed()) return { hits: [], bad: [], caps: [], full: '' };
  const found = await page.evaluate(() => {
    const strings = [];
    const push = (kind, s) => { if (s && s.trim()) strings.push({ kind, s: s.replace(/\s+/g, ' ').trim() }); };
    push('text', document.body?.innerText ?? '');
    for (const el of document.querySelectorAll('[aria-label],[title],[placeholder]')) {
      push('aria-label', el.getAttribute('aria-label')); push('title', el.getAttribute('title')); push('placeholder', el.getAttribute('placeholder'));
    }
    const caps = [];
    for (const group of document.querySelectorAll('.onboard__keys-caps,.today-step__keys,.ob-keys,.ghost__keys')) caps.push([...group.querySelectorAll('kbd,span')].map((k) => k.textContent.trim()).filter(Boolean).join(' '));
    for (const k of document.querySelectorAll('kbd')) caps.push(k.textContent.trim());
    return { strings, caps };
  });
  const window = page.url().split('/').pop().split('?')[0];
  const hits = [];
  const bad = [];
  for (const { kind, s } of found.strings) {
    // Pieces of text around any key name, so the report shows the sentence each label sits in.
    for (const m of s.matchAll(/.{0,70}(Ctrl\+Alt\+U|Ctrl Alt U|Ctrl\+U|⌘|⌃|⌥|\bCmd\b|\bCommand\b|CommandOrControl|Control\+U|\bControl U\b).{0,50}/g)) {
      const hit = { window, kind, text: m[0] };
      hits.push(hit);
      if (BAD.test(m[0])) bad.push(hit);
    }
  }
  const caps = [...new Set(found.caps.filter(Boolean))];
  // Expectations are matched on the whole strings: a sentence can straddle two of the excerpts above.
  const full = [...found.strings.map((x) => x.s), ...caps].join(' | ');
  labels.push({ surface, window, hits, caps });
  for (const c of caps) if (BAD.test(c)) bad.push({ window, kind: 'kbd', text: c });
  return { hits, bad, caps, full };
}
async function checkSurface(page, surface, expect) {
  const file = await shot(page, surface);
  try {
    const { hits, bad, caps, full } = await scan(page, surface);
    const shown = [...new Set([...hits.map((h) => h.text), ...caps])].join(' | ');
    const missing = expect.filter((re) => !re.test(full));
    const ok = missing.length === 0 && bad.length === 0;
    log(ok, `label ${surface}`, `${file}; ${missing.length ? `MISSING ${missing.map(String).join(' ')}; ` : expect.length ? `found ${expect.map(String).join(' ')}; ` : ''}${bad.length ? `BAD: ${bad.map((b) => `${b.kind} "${b.text}"`).join('; ')}` : 'no Mac key names'}; key strings: ${shown.slice(0, 400) || 'none'}`);
    return ok;
  } catch (e) { log(false, `label ${surface}`, `${file}; ${short(e)}`); return false; }
}

if (process.env.QA_AI_OK !== '1') throw new Error('QA_AI_OK is not 1; this run needs one hosted explanation');
report.push(`NOTE  install id ${readStore(userData).installId}`);
const appEnv = { ...process.env, UNVIBE_USER_DATA: userData };
delete appEnv.UNVIBE_QA_FLAG_TOKEN;
// --enable-logging: Chromium/Electron log lines on stderr, kept in main-process.log (0.1.55 writes no log file of its own).
const app = await launchApp({ exe, userData, args: ['--enable-logging'], env: appEnv, timeout: 90000 });
const errors = [];
const consoleLines = [];
app.onWindow((p) => {
  const where = () => p.url().split('/').pop();
  p.on('pageerror', (e) => errors.push(`${where()}: ${e.message}`));
  p.on('console', (m) => consoleLines.push(`${new Date().toISOString()} ${where()} ${m.type()}: ${m.text()}`));
});
const companion = await app.windowWith('companion.html', 60000);
if (!companion) throw new Error('companion window did not open');
await companion.waitForLoadState('domcontentloaded');
const info = await companion.evaluate(() => window.unvibe.appInfo());
log(info.version === process.env.WANT_VERSION, 'App version', `${info.version} (want ${process.env.WANT_VERSION}); configured shortcut accelerator "${info.shortcut}"`);
log(info.shortcut === 'Control+Alt+U', 'Stored Windows shortcut is Control+Alt+U', info.shortcut);

const CTRL_ALT_U = /Ctrl\+Alt\+U/;
const CAPS = /Ctrl Alt U/;
// --- A. labels ------------------------------------------------------------------------------------------------
try {
  await companion.locator('.onboard__count').filter({ hasText: '1 / 3' }).waitFor({ timeout: 20000 });
  await shot(companion, 'onboarding-1-hello');
  await companion.getByPlaceholder('Your name').fill('QA Windows');
  await companion.getByRole('button', { name: "Let's go", exact: true }).click();
  await companion.locator('.onboard__count').filter({ hasText: '2 / 3' }).waitFor({ timeout: 8000 });
  await checkSurface(companion, 'onboarding-2-keycaps', [CAPS]);
  await companion.getByRole('button', { name: 'Skip for now', exact: true }).first().click();
  await companion.locator('.onboard__count').filter({ hasText: '3 / 3' }).waitFor({ timeout: 8000 });
  await checkSurface(companion, 'onboarding-3-any-app-line', [/Or select code in any app and press Ctrl\+Alt\+U/]);
  await companion.getByRole('button', { name: 'Skip for now', exact: true }).first().click();
  await companion.locator('.onboard').waitFor({ state: 'detached', timeout: 10000 });
} catch (e) { log(false, 'onboarding', short(e)); await shot(companion, 'onboarding-stuck'); }

try {
  await companion.locator('.topbar__title').filter({ hasText: 'Today' }).waitFor({ timeout: 15000 });
  await sleep(800);
  await checkSurface(companion, 'home-topbar-headline-steps-askdock', [/Select any code and press Ctrl\+Alt\+U/, CAPS, CTRL_ALT_U]);
} catch (e) { log(false, 'home', short(e)); }

for (const page of ['Ask Vibe', 'Library', 'Quiz', 'Briefs', 'Momentum', 'Share']) {
  try {
    await companion.locator('.side').getByRole('button', { name: page, exact: true }).click();
    await companion.locator('.topbar__title').filter({ hasText: page }).waitFor({ timeout: 10000 });
    await sleep(500);
    await checkSurface(companion, `page-${page.toLowerCase().replace(/\s+/g, '-')}`, []);
  } catch (e) { log(false, `page ${page}`, short(e)); }
}
try {
  await companion.locator('.side').getByRole('button', { name: 'Library', exact: true }).click();
  await companion.locator('.topbar__title').filter({ hasText: 'Library' }).waitFor({ timeout: 10000 });
  await sleep(500);
  await checkSurface(companion, 'library-empty-state', [/Select code and press Ctrl\+Alt\+U/]);
} catch (e) { log(false, 'library empty state', short(e)); }

try {
  await companion.locator('.side .side-search').click();
  await companion.getByRole('dialog').waitFor();
  await companion.keyboard.type('Explain');
  await sleep(500);
  await checkSurface(companion, 'search-palette-explain-action', [/Select code and press Ctrl\+Alt\+U/]);
  await companion.keyboard.press('Escape');
} catch (e) { log(false, 'search palette', short(e)); }

try {
  await companion.locator('.side-settings').click();
  for (const [tab, expect] of [['General', [CTRL_ALT_U, /Nothing to allow on Windows\. Ctrl\+Alt\+U copies/]], ['Island', [/until you press Ctrl\+Alt\+U/]], ['Integrations', []]]) {
    await companion.locator('.mside').getByRole('button', { name: tab, exact: true }).click();
    await companion.locator('.mbody h2').filter({ hasText: tab }).waitFor();
    await sleep(400);
    await checkSurface(companion, `settings-${tab.toLowerCase()}`, expect);
    if (tab === 'General') {
      // The Windows permission row sits below the fold: scrolled into view so the screenshot shows it.
      await companion.getByText('Nothing to allow on Windows', { exact: false }).first().scrollIntoViewIfNeeded();
      await sleep(400);
      await checkSurface(companion, 'settings-general-permission-row', [/Nothing to allow on Windows\. Ctrl\+Alt\+U copies/]);
    }
  }
  await companion.getByRole('button', { name: 'Close settings', exact: true }).click();
} catch (e) { log(false, 'settings', short(e)); await shot(companion, 'settings-stuck'); }

try {
  await companion.locator('.acct-trigger').click();
  await companion.getByRole('menuitem', { name: 'Sign in to sync' }).click();
  await sleep(1200);
  await checkSurface(companion, 'login-screen', [/Press Ctrl\+Alt\+U for a focused explanation/]);
  const back = companion.locator('.login__local');
  if (await back.count()) await back.first().click();
  await companion.locator('.login').waitFor({ state: 'detached', timeout: 15000 });
  await companion.locator('.topbar__title').waitFor({ timeout: 15000 });
} catch (e) { log(false, 'login screen', short(e)); await shot(companion, 'login-stuck'); }

// The Island (bar.html): its tool button's title/aria-label carry the shortcut; the hint row shows when expanded.
try {
  const bar = await app.windowWith('bar.html', 10000);
  if (!bar) log(null, 'Island window', 'not open');
  else {
    await checkSurface(bar, 'island-compact', [/Understand selected code, Ctrl\+Alt\+U/]);
    try {
      // The notch is a span, so the Island's own click handler expands it (a click on the code button would start a review).
      await bar.evaluate(() => document.querySelector('.island__notch').click());
      await sleep(900);
      await checkSurface(bar, 'island-expanded', [/press Ctrl\+Alt\+U/]);
      desktopShot('island-expanded');
      await bar.evaluate(() => document.querySelector('.island__notch').click());
    } catch (e) { log(null, 'Island expanded', short(e)); }
  }
} catch (e) { log(false, 'Island', short(e)); }

// The panel's empty picker: Explain with nothing selected (no code, so nothing is sent).
try {
  await companion.evaluate(() => window.unvibe.companionReview());
  const panel = await app.windowWith('widget.html', 20000);
  if (!panel) log(false, 'panel empty picker', 'panel did not open');
  else {
    await sleep(2500);
    await checkSurface(panel, 'panel-after-explain-no-selection', []);
    desktopShot('panel-after-explain-no-selection');
    await panel.evaluate(() => window.unvibe.closeWidget()).catch(() => {});
    await sleep(1500);
  }
} catch (e) { log(false, 'panel empty picker', short(e)); }

const ghost = app.windows().find((w) => w.url().includes('ghost.html'));
if (ghost) await checkSurface(ghost, 'ghost-button', []);
else log(null, 'Unvibe button (ghost.html)', 'not shown in this run (it appears beside a live selection only when the bubble feature is on)');
report.push('NOTE  tray menu: "Explain selected code" / "Open Unvibe" with no accelerator text (main.ts:860), nothing to read');

// --- B. Ctrl+Alt+U from Notepad ------------------------------------------------------------------------------
const snippet = 'function selectedTotal(items) {\n  return items.reduce((sum, item) => sum + item.price * item.qty, 0);\n}';
const file = path.join(tmpdir(), 'unvibe-sample.js');
writeFileSync(file, snippet);
const focusScript = path.join(tmpdir(), 'unvibe-focus-notepad.ps1');
// Method sendkeys: WScript.Shell SendKeys "^%u". Method keybd: explicit keybd_event downs/ups (VK_CONTROL, VK_MENU, U).
writeFileSync(focusScript, [
  'param([string]$method)',
  'Add-Type @"',
  'using System; using System.Text; using System.Runtime.InteropServices;',
  'public class Fg {',
  '  [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();',
  '  [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr h);',
  '  [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr h, int c);',
  '  [DllImport("user32.dll")] public static extern void keybd_event(byte k, byte s, uint f, UIntPtr e);',
  '  [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern int GetWindowText(IntPtr h, StringBuilder b, int n);',
  '}',
  '"@',
  'function Title { $b = New-Object System.Text.StringBuilder 512; [void][Fg]::GetWindowText([Fg]::GetForegroundWindow(), $b, 512); $b.ToString() }',
  '$p = $null',
  'for ($i = 0; $i -lt 40 -and -not $p; $i++) { $p = Get-Process notepad -ErrorAction SilentlyContinue | Where-Object { $_.MainWindowTitle -like "*unvibe-sample*" } | Select-Object -First 1; if (-not $p) { Start-Sleep -Milliseconds 250 } }',
  'if (-not $p) { throw "The Notepad window with the sample was not found" }',
  'for ($i = 0; $i -lt 10 -and (Title) -notlike "*unvibe-sample*"; $i++) {',
  '  [Fg]::keybd_event(0x12, 0, 0, [UIntPtr]::Zero); [Fg]::keybd_event(0x12, 0, 2, [UIntPtr]::Zero)',
  '  [void][Fg]::ShowWindow($p.MainWindowHandle, 9); [void][Fg]::SetForegroundWindow($p.MainWindowHandle); Start-Sleep -Milliseconds 300',
  '}',
  'if ((Title) -notlike "*unvibe-sample*") { throw "Notepad is not the foreground window (foreground: $(Title))" }',
  '"foreground before select: $(Title)"',
  '$w = New-Object -ComObject WScript.Shell',
  "$w.SendKeys('^a'); Start-Sleep -Milliseconds 600",
  'if ((Title) -notlike "*unvibe-sample*") { throw "Notepad lost focus before the shortcut (foreground: $(Title))" }',
  '"foreground before shortcut: $(Title)"',
  'if ($method -eq "keybd") {',
  '  [Fg]::keybd_event(0x11, 0x1D, 0, [UIntPtr]::Zero); Start-Sleep -Milliseconds 60',
  '  [Fg]::keybd_event(0x12, 0x38, 0, [UIntPtr]::Zero); Start-Sleep -Milliseconds 60',
  '  [Fg]::keybd_event(0x55, 0x16, 0, [UIntPtr]::Zero); Start-Sleep -Milliseconds 80',
  '  [Fg]::keybd_event(0x55, 0x16, 2, [UIntPtr]::Zero); Start-Sleep -Milliseconds 60',
  '  [Fg]::keybd_event(0x12, 0x38, 2, [UIntPtr]::Zero); [Fg]::keybd_event(0x11, 0x1D, 2, [UIntPtr]::Zero)',
  '} else { $w.SendKeys("^%u") }',
  '"sent Ctrl+Alt+U via $method"',
].join('\r\n'));

/** Opens Notepad on the sample, selects all and sends Ctrl+Alt+U with the given method; false when focus failed. */
async function press(m, label) {
  try { execFileSync('taskkill', ['/IM', 'notepad.exe', '/F'], { stdio: 'ignore' }); } catch { /* none open */ }
  execFile('notepad', [file]);
  await sleep(3000);
  try {
    const said = execFileSync('powershell', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', focusScript, '-method', m], { encoding: 'utf8' });
    report.push(...said.trim().split(/\r?\n/).map((l) => `      ${label}: ${l}`));
  } catch (e) { log(false, `${label}: focus Notepad / send keys (${m})`, short(e)); return false; }
  desktopShot(`${label}-notepad-selected-${m}`);
  return true;
}
async function visiblePanel(ms) {
  const start = Date.now();
  while (Date.now() - start < ms) {
    const p = app.windows().find((w) => w.url().includes('widget.html') && !w.isClosed());
    if (p && await p.evaluate(() => document.visibilityState === 'visible').catch(() => false)) return p;
    await sleep(300);
  }
  return null;
}

let panel = null;
// The panel opened above must be hidden first, so only the shortcut can make it visible again.
for (const w of app.windows().filter((p) => p.url().includes('widget.html') && !p.isClosed())) await w.evaluate(() => window.unvibe.closeWidget()).catch(() => {});
await sleep(1500);
const stillOpen = await visiblePanel(500);
log(stillOpen ? false : true, 'No panel visible before the shortcut press', stillOpen ? 'a panel is still visible, so press 1 below proves nothing' : '');
let method = '';
for (const m of ['sendkeys', 'keybd', 'sendkeys']) {
  if (!await press(m, 'press1')) continue;
  const start = Date.now();
  panel = await visiblePanel(20000);
  log(panel ? true : null, `Ctrl+Alt+U via ${m} opens the panel`, panel ? `after ${Date.now() - start} ms` : 'no visible panel in 20 s');
  if (panel) { method = m; break; }
  desktopShot(`no-panel-${m}`);
}

if (!panel) log(false, 'Ctrl+Alt+U in Notepad explains code', 'the panel never opened after SendKeys or keybd_event');
else {
  try {
    const consent = panel.locator('.consent-form');
    const sheet = panel.locator('#confirm-title');
    const preview = panel.locator('.ob-code__all code').filter({ hasText: 'selectedTotal' });
    const answer = panel.locator('.ob-answer');
    const picker = panel.locator('.ob-keys');
    await consent.or(sheet).or(preview).or(answer).first().waitFor({ state: 'attached', timeout: 30000 });
    if (await consent.count()) {
      // Security CC-4: before the agreement nothing is read, so this first press only asks for it.
      await shot(panel, 'shortcut-press1-send-agreement');
      desktopShot('shortcut-press1-send-agreement');
      const boxes = consent.locator('input[type="checkbox"]');
      for (let i = 0; i < await boxes.count(); i++) await boxes.nth(i).check();
      await consent.getByRole('button', { name: 'Continue', exact: true }).click();
      report.push('NOTE  press 1 (no agreement on this new profile): the panel asked for the send agreement; its boxes were ticked and Continue pressed');
      await sheet.or(preview).or(answer).or(picker).first().waitFor({ state: 'attached', timeout: 30000 });
      if (!(await sheet.count()) && !(await preview.count()) && !(await answer.count())) {
        // Nothing was read before the agreement, so the panel now says to select and press the shortcut again.
        await sleep(800);
        await checkSurface(panel, 'panel-after-agreement-select-and-press', [CAPS]);
        desktopShot('panel-after-agreement');
        if (!await press(method, 'press2')) throw new Error('second press: Notepad focus failed');
        report.push('NOTE  press 2: Ctrl+Alt+U again from Notepad, now with the agreement');
        await sheet.or(preview).or(answer).first().waitFor({ state: 'attached', timeout: 30000 });
      }
    }
    if (await sheet.count()) {
      await shot(panel, 'shortcut-panel-confirm');
      await panel.locator('[aria-labelledby="confirm-title"]').getByRole('button', { name: 'Explain', exact: true }).click();
      report.push('NOTE  the confirm sheet showed; Explain pressed');
    }
    await preview.waitFor({ state: 'attached', timeout: 30000 });
    const code = (await preview.textContent()).trim();
    log(code === snippet.trim(), 'The panel holds the code selected in Notepad', JSON.stringify(code.slice(0, 60)));
    await panel.locator('.ob.ob--done').waitFor({ timeout: 120000 });
    await panel.locator('.ob-answer .cursor').waitFor({ state: 'detached', timeout: 30000 });
    const text = (await answer.innerText()).trim();
    writeFileSync(path.join(out, 'explanation.txt'), text);
    const file1 = await shot(panel, 'shortcut-panel-explanation');
    const file2 = desktopShot('shortcut-panel-explanation');
    log(text.length > 80, `Ctrl+Alt+U (${method}) in Notepad explains code`, `${file1}, ${file2}; ${text.length} chars: ${text.slice(0, 140).replace(/\s+/g, ' ')}`);
    await checkSurface(panel, 'panel-with-explanation', []);
    // After the first own-code explanation Unvibe asks (native dialog) whether to open at login; answer No so the last
    // desktop shot shows Notepad's selection next to the panel's explanation.
    try {
      const dialogScript = path.join(tmpdir(), 'unvibe-answer-dialog.ps1');
      writeFileSync(dialogScript, [
        'Add-Type -AssemblyName UIAutomationClient,UIAutomationTypes',
        '$A = [Windows.Automation.AutomationElement]; $S = [Windows.Automation.TreeScope]',
        "$dlgs = $A::RootElement.FindAll($S::Children, (New-Object Windows.Automation.PropertyCondition($A::ClassNameProperty, '#32770')))",
        'foreach ($d in $dlgs) {',
        '  $t = $d.FindAll($S::Descendants, [Windows.Automation.Condition]::TrueCondition) | ForEach-Object { $_.Current.Name } | Where-Object { $_ }',
        "  $no = $d.FindFirst($S::Descendants, (New-Object Windows.Automation.PropertyCondition($A::NameProperty, 'No')))",
        "  if ($no) { $no.GetCurrentPattern([Windows.Automation.InvokePattern]::Pattern).Invoke(); 'answered No: ' + ($t -join ' / ') }",
        '}',
      ].join('\r\n'));
      const said = execFileSync('powershell', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', dialogScript], { encoding: 'utf8' });
      report.push(`NOTE  native dialog: ${said.trim() || 'none open'}`);
      await sleep(1000);
      desktopShot('shortcut-panel-explanation-after-dialog');
    } catch (e) { report.push(`NOTE  native dialog: not answered (${short(e)})`); }
  } catch (e) {
    await shot(panel, 'shortcut-panel-failed');
    desktopShot('shortcut-panel-failed');
    log(false, 'Ctrl+Alt+U in Notepad explains code', short(e));
  }
}

const anyBad = labels.flatMap((l) => l.hits.filter((h) => BAD.test(h.text)).map((h) => `${l.surface}: ${h.kind} "${h.text}"`));
log(anyBad.length === 0, 'No Mac key name (⌘ ⌃ ⌥ Cmd Command Control+U) on any scanned Windows surface', anyBad.join(' | '));
const ctrlU = labels.flatMap((l) => l.hits.filter((h) => /Ctrl\+U/.test(h.text)).map((h) => `${l.surface}: "${h.text}"`));
if (ctrlU.length) report.push(`NOTE  Ctrl+U (the VS Code / Cursor bridge key, not the global shortcut) seen: ${[...new Set(ctrlU)].join(' | ')}`);
report.push(`NOTE  page errors: ${errors.length ? errors.join(' | ') : 'none'}`);
writeFileSync(path.join(out, 'labels.json'), JSON.stringify(labels, null, 2));
writeFileSync(path.join(out, 'main-process.log'), app.output.join(''));
writeFileSync(path.join(out, 'renderer-console.log'), consoleLines.join('\n'));
writeFileSync(path.join(out, 'report.txt'), `Unvibe ${info.version} Windows shortcut proof\n\n${report.join('\n')}\n`);
await app.close().catch(() => {});
process.exit(report.some((l) => l.startsWith('FAIL')) ? 1 : 0);
