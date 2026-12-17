// Real-device walkthrough of the installed Unvibe app, run by .github/workflows/real-device-test.yml
// on GitHub's macOS and Windows machines. It drives the packaged app through Chromium's debug port
// (cdp-launch.mjs; release builds turn off the Node inspector that Playwright's Electron launch
// needs), saves a screenshot after every step, and writes a plain report of what passed.
//
// Env: UNVIBE_EXE (path to the installed app executable), SHOTS_DIR (output folder),
//      UNVIBE_OS ("mac" | "windows"), AXE_PATH (optional axe.min.js for the a11y check),
//      UNVIBE_E2E_PROFILE (optional profile folder; default a new temp folder),
//      E2E_INSTALL_ID (the run's install id, qa-prefixed; CI flags it as QA in a later step, so this
//      script never holds the admin token),
//      E2E_LOCAL=1 (a run on someone's own Mac: no keystrokes into other apps, no whole-screen shots),
//      DESKTOP_RECORDING=1 (also record the whole screen around the global-shortcut step, for the demo
//      video; written to DESKTOP_RECORDING_DIR, default <SHOTS_DIR>/desktop-recording),
//      QA_AI_OK=1 (workflow input ai=true) explains for real: the first-run sample, one pasted own code in setup,
//      the editor shortcut path and the global shortcut, 4 hosted-AI calls per system, plus 2 hover-card explanations
//      of a Notepad selection on Windows (Settings' "Explain automatically when I select code"); it needs Unvibe 0.1.53+ and
//      refuses an older build before sending anything. Anything else (the default, ai=false) is a walk only with NO
//      hosted-AI call: setup is skipped with "Skip for now" twice, the editor-bridge explanation is skipped, and the
//      launch-at-login checks, which need an own-code explanation, become NOTEs. The sending steps (the sample's
//      Explain, the setup paste, every explanation wait) call mustAllowAi, which refuses (FAILs) in a walk-only run.
//      The global shortcut is still pressed: first the profile must hold no send agreement (unvibe-consent.json),
//      or the keystroke is refused; then the panel must ask for the agreement (never ticked) and nothing may stream.
import { chromium } from 'playwright';
import { launchApp, readStore } from './cdp-launch.mjs';
import { execFile, execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdtempSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';

const exe = process.env.UNVIBE_EXE;
const out = process.env.SHOTS_DIR ?? path.resolve('shots');
const os = process.env.UNVIBE_OS ?? (process.platform === 'win32' ? 'windows' : 'mac');
mkdirSync(out, { recursive: true });
const report = [];
let n = 0;
const log = (ok, step, detail = '') => { report.push(`${ok ? 'PASS' : 'FAIL'}  ${step}${detail ? `: ${detail}` : ''}`); console.log(report.at(-1)); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const name = (label) => `${String(++n).padStart(2, '0')}-${label}.png`;

// axe-core runs after every in-app screenshot; serious/critical violations become FAIL lines.
// CI does not install the website's node_modules, so a missing axe file skips the check (noted).
const axePath = [process.env.AXE_PATH, path.resolve('node_modules/axe-core/axe.min.js'),
  '/tmp/unvibe-work/marketing/node_modules/axe-core/axe.min.js'].find((p) => p && existsSync(p));
const axeSource = axePath ? readFileSync(axePath, 'utf8') : null;
report.push(axeSource
  ? 'NOTE  a11y: axe-core checks each screenshot; color-contrast in Electron depends on what was rendered at that moment.'
  : 'NOTE  a11y: skipped, axe-core not found (set AXE_PATH to axe.min.js).');
let a11yMs = 0; // kept out of the timed first-run measurement

async function a11y(page, label) {
  // Only Unvibe's own screens: Google's account page is not ours to gate on.
  if (!axeSource || /^https?:/.test(page.url()) && !/^https:\/\/unvibe\.site\//.test(page.url())) return;
  const start = Date.now();
  try {
    // evaluate() goes through the debugger, so the pages' script-src 'self' CSP does not block it.
    if (!(await page.evaluate(() => Boolean(window.axe)))) await page.evaluate(axeSource);
    const found = await page.evaluate(async () => (await window.axe.run(document, { resultTypes: ['violations'] })).violations
      .filter((v) => v.impact === 'serious' || v.impact === 'critical')
      .map((v) => ({ id: v.id, nodes: v.nodes.slice(0, 6).map((n) => ({ target: n.target.join(' '), html: n.html.slice(0, 160), why: n.failureSummary?.split('\n').slice(1, 2).join(' ').trim() })) })));
    if (found.length) {
      log(false, `a11y ${label}`, found.map((v) => v.id).join(', '));
      for (const v of found) for (const n of v.nodes) report.push(`      ${v.id}: ${n.target} | ${n.why ?? ''} | ${n.html}`);
    }
  } catch (e) { report.push(`NOTE  a11y ${label}: not checked (${e.message.split('\n')[0]})`); }
  a11yMs += Date.now() - start;
}

async function shot(page, label) {
  const file = name(label);
  try { await page.screenshot({ path: path.join(out, file), animations: 'disabled' }); }
  catch (e) { log(false, `Screenshot ${label}`, e.message.split('\n')[0]); }
  // The app draws every window at 7/8 (658, core/uiZoom.ts); a page screenshot is redrawn at CSS size, so the
  // pixels the screen shows (blur, 1 px rules, text size) are only in the operating system's capture next to it.
  if (!/^https?:/.test(page.url())) desktopShot(label);
  await a11y(page, label);
  return file;
}

/** Whole-screen capture from the operating system, so floating windows and the island show too. */
function desktopShot(label) {
  // On someone's own Mac a whole-screen shot would capture their other windows.
  if (process.env.E2E_LOCAL === '1') return;
  const file = path.join(out, name(`desktop-${label}`));
  try {
    if (os === 'mac') execFileSync('screencapture', ['-x', file]);
    else execFileSync('powershell', ['-NoProfile', '-Command',
      `Add-Type -AssemblyName System.Windows.Forms,System.Drawing; $b=[System.Windows.Forms.SystemInformation]::VirtualScreen; $bmp=New-Object System.Drawing.Bitmap $b.Width,$b.Height; $g=[System.Drawing.Graphics]::FromImage($bmp); $g.CopyFromScreen($b.Left,$b.Top,0,0,$bmp.Size); $bmp.Save('${file}')`]);
  } catch (e) { log(false, `Desktop screenshot ${label}`, e.message.split('\n')[0]); }
}

/**
 * Whole-screen recording around one step, for the demo video (DESKTOP_RECORDING=1, never on someone's own Mac).
 * Mac: `screencapture -v` writes an H.264 .mov until it gets a key on stdin (capped at 120 s); the .mov starts a
 * moment after the process does, so the edit lines it up on the select-all highlight appearing against the
 * 'select all (Command+A): sent' event.
 * Windows: PowerShell copies the screen to numbered JPEG frames about 10 times a second until a stop file appears
 * (capped at 120 s) and appends each frame's copy time (epoch ms, taken just before the copy) to frames.txt; a copy
 * that fails writes no frame, and the frames are uploaded as they are, so nothing in them is re-timed or re-drawn.
 * `mark(event)` writes the time of a real input (epoch ms `at`, and ms since the recorder started) to
 * <label>-events.json, so a keycap in the edit can be matched to it.
 * A recording that fails is a NOTE, never a FAIL: the walkthrough's own checks don't depend on it.
 */
function startDesktopRecording(label) {
  if (process.env.DESKTOP_RECORDING !== '1') return null;
  const dir = process.env.DESKTOP_RECORDING_DIR ?? path.join(out, 'desktop-recording');
  const started = Date.now();
  const events = [];
  let stopFile;
  let child;
  let file;
  let ended = null; // when the recorder exited, if it did before stop()
  try {
    const work = mkdtempSync(path.join(tmpdir(), 'unvibe-recording-')); // the script and stop file, kept out of the upload
    stopFile = path.join(work, 'stop');
    mkdirSync(dir, { recursive: true });
    if (os === 'mac') {
      file = path.join(dir, `${label}.mov`);
      // stdin stays open: screencapture -v stops on any character it reads, so /dev/null would end it at once.
      child = spawn('screencapture', ['-x', '-v', '-V', '120', file], { stdio: ['pipe', 'ignore', 'ignore'] });
    } else {
      file = path.join(dir, label);
      mkdirSync(file, { recursive: true });
      const script = path.join(work, 'record.ps1');
      writeFileSync(script, [
        'param([string]$dir, [string]$stop)',
        'Add-Type -AssemblyName System.Windows.Forms,System.Drawing',
        '$b = [System.Windows.Forms.SystemInformation]::VirtualScreen',
        '$bmp = New-Object System.Drawing.Bitmap $b.Width, $b.Height',
        '$g = [System.Drawing.Graphics]::FromImage($bmp)',
        '$times = Join-Path $dir "frames.txt"',
        '$watch = [Diagnostics.Stopwatch]::StartNew()',
        '$i = 0',
        'while (-not (Test-Path $stop) -and $watch.ElapsedMilliseconds -lt 120000) {',
        '  try {',
        '    $t = [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds()',
        '    $g.CopyFromScreen($b.Left, $b.Top, 0, 0, $bmp.Size)',
        '    $i++; $bmp.Save((Join-Path $dir ("{0:D5}.jpg" -f $i)), [System.Drawing.Imaging.ImageFormat]::Jpeg)',
        '    Add-Content -Path $times -Value "$i $t"',
        '  } catch { }',
        '  Start-Sleep -Milliseconds (100 - ($watch.ElapsedMilliseconds % 100))',
        '}',
      ].join('\r\n'));
      child = spawn('powershell', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', script, '-dir', file, '-stop', stopFile], { stdio: 'ignore' });
    }
  } catch (e) {
    report.push(`NOTE  desktop recording ${label}: not started (${e.message.split('\n')[0]})`);
    return null;
  }
  child.stdin?.on('error', () => {}); // a recorder that already exited must not crash the walkthrough
  const closed = new Promise((resolve) => {
    const done = () => { ended ??= Date.now(); resolve(); };
    child.on('close', done);
    child.on('error', done);
  });
  const waitClosed = (ms) => Promise.race([closed.then(() => true), sleep(ms).then(() => false)]);
  return {
    /** `at`: when it happened (epoch ms), if measured elsewhere; default now. */
    mark(event, at = Date.now()) { events.push({ event, at, ms: at - started }); },
    async stop() {
      try {
        const early = ended;
        this.mark('stop');
        let killed = false;
        if (os === 'mac') {
          child.stdin.end('\n');
          if (!await waitClosed(5000)) { child.kill('SIGINT'); if (!await waitClosed(15000)) { child.kill(); killed = true; } }
        } else {
          writeFileSync(stopFile, '');
          if (!await waitClosed(20000)) { child.kill(); killed = true; }
        }
        writeFileSync(path.join(dir, `${label}-events.json`), JSON.stringify({ os, started: new Date(started).toISOString(), events }, null, 2));
        const frames = os === 'mac' ? 0 : (existsSync(path.join(file, 'frames.txt')) ? readdirSync(file).filter((f) => f.endsWith('.jpg')).length : 0);
        const kept = os === 'mac' ? existsSync(file) && statSync(file).size > 0 : frames > 0;
        const notes = [early ? `the recorder stopped by itself ${early - started} ms after it started` : '', killed ? 'killed after 20 s, may be unfinished' : ''].filter(Boolean);
        report.push(kept
          ? `NOTE  desktop recording ${label}: ${os === 'mac' ? `${path.basename(file)}, ${statSync(file).size} bytes` : `${frames} frames`}, events in ${label}-events.json${notes.length ? ` (${notes.join('; ')})` : ''}`
          : `NOTE  desktop recording ${label}: nothing was written${notes.length ? ` (${notes.join('; ')})` : ''}`);
      } catch (e) {
        report.push(`NOTE  desktop recording ${label}: not finished (${e.message.split('\n')[0]})`);
      }
    },
  };
}

async function windowWith(app, part, timeout = 30000) {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    const hit = app.windows().find((w) => w.url().includes(part));
    if (hit) return hit;
    await sleep(300);
  }
  return null;
}

async function clickText(page, text, timeout = 8000) {
  await page.getByRole('button', { name: text, exact: typeof text === 'string' }).first().click({ timeout });
}

// Must match FIRST_RUN_SAMPLE in app/src/main/main.ts: onboarding explains it for real.
const FIRST_RUN_SAMPLE = [
  'function debounce(fn, wait) {',
  '  let timer;',
  '  return (...args) => {',
  '    clearTimeout(timer);',
  '    timer = setTimeout(() => fn(...args), wait);',
  '  };',
  '}',
].join('\n');
// The promise to a new user: from opening the app to their first explanation within a minute.
const FIRST_EXPLANATION_BUDGET_S = 60;

// CI sets UNVIBE_E2E_PROFILE so its QA-flag step can read this run's install ID afterwards.
const userData = process.env.UNVIBE_E2E_PROFILE || mkdtempSync(path.join(tmpdir(), 'unvibe-e2e-'));
mkdirSync(userData, { recursive: true });
// A known, qa-prefixed install id: every launch registers the install with the server.
const installId = process.env.E2E_INSTALL_ID || `qa-walkthrough-local-${Date.now()}`;
if (!existsSync(path.join(userData, 'unvibe-store.json'))) writeFileSync(path.join(userData, 'unvibe-store.json'), JSON.stringify({ installId }));
report.push(`NOTE  install id ${readStore(userData).installId}`);
// Shell-launched protocol handlers must use the same isolated profile as the driven app.
process.env.UNVIBE_USER_DATA = userData;
const local = process.env.E2E_LOCAL === '1';
// The workflow sets QA_AI_OK from its ai input (default false). Only QA_AI_OK=1 lets this run request explanations.
const walkOnly = process.env.QA_AI_OK !== '1';
report.push(walkOnly
  ? 'NOTE  mode: walk only (QA_AI_OK is not 1; workflow input ai=false): no explanation is requested anywhere in this run (no hosted-AI call)'
  : `NOTE  mode: AI (QA_AI_OK=1; workflow input ai=true): the sample, one pasted own code, the editor shortcut path and the global shortcut explain for real (4 hosted-AI calls${os === 'windows' ? ', plus 2 hover-card explanations' : ''})`);
// Called before every step that would send code for an explanation: a walk-only run refuses (that step FAILs) and
// never sends, as the QA_AI_OK=0 / NO_EXPLAIN=1 guard on the install-matrix harness does.
function mustAllowAi(what) {
  if (walkOnly) throw new Error(`walk only (QA_AI_OK is not 1): ${what} would send code for a hosted explanation; refused`);
}
const launchedAt = Date.now();
// UNVIBE_APP_DIR lets a developer run this against `electron <app dir>` instead of an installed build.
// The app under test never gets the founder stats token, even if this process has it.
const appEnv = { ...process.env, UNVIBE_USER_DATA: userData };
delete appEnv.UNVIBE_ADMIN_STATS_TOKEN;
const app = await launchApp({ exe, userData, args: process.env.UNVIBE_APP_DIR ? [process.env.UNVIBE_APP_DIR] : [], env: appEnv, timeout: 90000 });
// Zero runtime errors is part of the gate: console errors and uncaught errors in Unvibe's own
// windows fail the run. Google's account page is not ours. Main-process output is kept for review.
const runtimeErrors = [];
const ours = (url) => !/^https?:/.test(url) || /^https:\/\/unvibe\.site\//.test(url);
const where = (page) => page.url().split('/').pop() || page.url();
const watch = (page) => {
  page.on('console', (msg) => { if (msg.type() === 'error' && ours(page.url())) runtimeErrors.push(`console ${where(page)}: ${msg.text()}`); });
  page.on('pageerror', (err) => { if (ours(page.url())) runtimeErrors.push(`pageerror ${where(page)}: ${err.message}`); });
};
app.onWindow(watch);
const mainLog = app.output;
const companion = await windowWith(app, 'companion.html', 60000);
if (!companion) { log(false, 'App opens'); writeFileSync(path.join(out, 'report.txt'), report.join('\n')); process.exit(1); }
await companion.waitForLoadState('domcontentloaded');
const appVersion = (await companion.evaluate(() => window.unvibe.appInfo())).version;
log(true, 'App opens', `version ${appVersion}`);
// An AI run needs 0.1.53+: before it, setup step 3 drops a paste while the sample's panel is still open (fixed by
// #339), so the run would spend the sample's call and then fail. Refused here, before anything is sent. Only a plain
// x.y.z version is read; anything else (a suffix, an empty answer) is refused too.
if (!walkOnly) {
  const m = /^(\d+)\.(\d+)\.(\d+)$/.exec(String(appVersion));
  const [major, minor, patch] = m ? m.slice(1).map(Number) : [];
  if (!m || (major === 0 && (minor < 1 || (minor === 1 && patch < 53)))) {
    log(false, 'AI mode (ai=true) needs Unvibe 0.1.53 or later', `this build is ${appVersion}; nothing was sent`);
    writeFileSync(path.join(out, 'report.txt'), `Unvibe real-device walkthrough (${os})\n\n${report.join('\n')}\n`);
    await app.close().catch(() => {});
    process.exit(1);
  }
}
// The launch-at-login question is a native dialog. The main process can't be stubbed on a release
// build, so the operating system answers it: on macOS a watcher reads every sheet/dialog the app
// shows, keeps its message, and presses No (Cancel/OK for any other one) through Accessibility.
// The store's loginPromptAsked flag (set when the question is due) is checked on both systems.
const messageBoxes = [];
let dialogWatchError = ''; // shown if the watcher never saw the question (Accessibility, a locked screen)
const answerDialogs = () => {
  if (os !== 'mac') return;
  execFile('osascript', ['-e', `tell application "System Events"
  set p to first process whose unix id is ${app.process.pid}
  set found to ""
  repeat with w in windows of p
    try
      set boxes to (sheets of w)
      if subrole of w is "AXDialog" then set end of boxes to w
      repeat with s in boxes
        set t to ""
        repeat with x in (static texts of s)
          set t to t & (value of x) & " "
        end repeat
        repeat with b in {"No", "Cancel", "OK"}
          if exists button b of s then
            click button b of s
            set found to found & t & "|"
            exit repeat
          end if
        end repeat
      end repeat
    end try
  end repeat
  return found
end tell`], (error, stdout) => {
    if (error) dialogWatchError = String(error.message).split('\n').filter(Boolean).pop() ?? '';
    else for (const message of String(stdout).split('|').map((m) => m.trim()).filter(Boolean)) messageBoxes.push(message);
  });
};
const dialogWatch = setInterval(answerDialogs, 1500);
if (os === 'windows') {
  // What setAsDefaultProtocolClient(exe, ['--user-data-dir=…']) writes: unvibe:// links start the
  // installed app with this run's profile, so they reach the running instance.
  const key = 'HKCU\\Software\\Classes\\unvibe\\shell\\open\\command';
  execFileSync('reg', ['add', key, '/ve', '/t', 'REG_SZ', '/d', `"${exe}" --user-data-dir=${userData} "%1"`, '/f']);
  const registered = execFileSync('reg', ['query', key, '/ve'], { encoding: 'utf8' }).includes(`--user-data-dir=${userData}`);
  assert.equal(registered, true, 'the installed app must register its protocol handler');
}
desktopShot('first-launch');

// --- First run, timed: hello → explain the sample for real → your own code ------------------------
// The walkthrough acts at a brisk human pace (no sleeps beyond what the UI needs), so the time is
// close to what a new user who reads and clicks straight through would see. A Mac's setup has 4
// steps (step 3 pastes your own code, step 4 offers the shortcut once that worked); Windows has 3
// (step 3 pastes your own code and names the global shortcut).
const setupSteps = os === 'windows' ? 3 : 4;
// The own code pasted at setup step 3 in an AI run.
const SETUP_PASTE = 'function clamp(n, lo, hi) {\n  return Math.min(hi, Math.max(lo, n));\n}';
// An AI run explains the sample (step 2) and one pasted own code (step 3) on both systems; a walk-only run skips both.
try {
  await companion.locator('.onboard__count').filter({ hasText: `1 / ${setupSteps}` }).waitFor({ timeout: 20000 });
  await shot(companion, 'onboarding-1-hello');
  await companion.getByPlaceholder('Your name').fill('Sam Test');
  await clickText(companion, "Let's go");
  await companion.locator('.onboard__count').filter({ hasText: `2 / ${setupSteps}` }).waitFor({ timeout: 8000 });
  await shot(companion, 'onboarding-2-try-it');
  if (walkOnly) {
    // Walk only: the step's quiet forward button ("Skip for now") goes to step 3 without explaining.
    await clickText(companion, 'Skip for now');
    log(true, 'Onboarding: hello, then the sample step skipped (walk only)');
  } else {
    mustAllowAi('the sample step\'s Explain this code');
    await clickText(companion, 'Explain this code');
    log(true, 'Onboarding: hello and sample');
  }
} catch (e) { log(false, 'Onboarding: hello and sample', e.message.split('\n')[0]); await shot(companion, 'onboarding-stuck'); }

if (walkOnly) {
  const toStep3 = Math.round((Date.now() - launchedAt - a11yMs) / 100) / 10;
  report.push(`NOTE  first-run explanation and its time budget: skipped (walk only); launch to setup step 3 took ${toStep3}s`);
} else {
  const first = await waitForExplanation('first-run-explanation', FIRST_RUN_SAMPLE);
  const seconds = Math.round((Date.now() - launchedAt - a11yMs) / 100) / 10;
  log(first.ok, 'First-run sample explains code', first.why);
  log(first.ok && seconds <= FIRST_EXPLANATION_BUDGET_S, 'Time from launch to first explanation', `${seconds}s (budget ${FIRST_EXPLANATION_BUDGET_S}s)`);
  writeFileSync(path.join(out, 'time-to-first-explanation.txt'), `${seconds}\n`);
}
// Step 2 after the sample's explanation: the level question shows, and an answer is saved (0.1.52+).
if (!walkOnly) {
  try {
    const about = companion.locator('.onboard__level').getByRole('button', { name: 'About right', exact: true });
    await about.waitFor({ timeout: 30000 });
    await shot(companion, 'onboarding-2-level-question');
    await about.click();
    await companion.locator('.onboard__level').getByText('Got it.', { exact: false }).waitFor({ timeout: 10000 });
    await shot(companion, 'onboarding-2-level-answered');
    log(true, 'Setup step 2: the level question shows after the sample, and About right is saved');
  } catch (e) { log(false, 'Setup step 2: the level question shows after the sample, and About right is saved', e.message.split('\n')[0]); await shot(companion, 'onboarding-2-level-stuck'); }
}
// The built-in sample is not the user's own code, so the launch-at-login question is not due yet.
const askedAfterSample = readStore(userData).loginPromptAsked === true;

try {
  if (!walkOnly) await clickText(companion, 'Next');
  await companion.locator('.onboard__count').filter({ hasText: `3 / ${setupSteps}` }).waitFor({ timeout: 8000 });
  await companion.locator('.paste-target__box').waitFor({ timeout: 8000 });
  await shot(companion, 'onboarding-3-anywhere');
  if (!walkOnly) {
    mustAllowAi('pasting your own code at setup step 3');
    // One pasted own code on both systems, through the system clipboard (a release build has no main-process access).
    if (os === 'mac') execFileSync('pbcopy', { input: SETUP_PASTE });
    else execFileSync('powershell', ['-NoProfile', '-Command', '[Console]::In.ReadToEnd() | Set-Clipboard'], { input: SETUP_PASTE });
    await companion.locator('.paste-target__box').focus();
    await companion.keyboard.press(os === 'mac' ? 'Meta+V' : 'Control+V');
    const own = await waitForExplanation('setup-own-code', SETUP_PASTE, { agree: true });
    log(own.ok, 'Setup step 3: pasting your own code explains it', own.why);
    if (os === 'mac') {
      // A Mac moves on to the shortcut step by itself once its own code is explained (companion.tsx onOwnCodeDone,
      // dd3351b4); its footer then says Not now, Do it later or (shortcut already allowed) Start using Unvibe.
      await companion.locator('.onboard__count').filter({ hasText: `4 / ${setupSteps}` }).waitFor({ timeout: 15000 });
      await shot(companion, 'onboarding-4-shortcut');
      // The walk never opens System Settings: the footer's own forward button finishes setup.
      await companion.locator('.onboard__foot .onboard__primary, .onboard__foot .onboard__quiet').first().click();
    } else {
      const forward = companion.locator('.onboard__foot').getByRole('button', { name: 'Start using Unvibe', exact: true });
      await forward.waitFor({ timeout: 15000 });
      await shot(companion, 'onboarding-3-own-code-done');
      await forward.click();
    }
  } else {
    // Walk only: nothing is pasted, so step 3 finishes with Skip for now.
    await clickText(companion, 'Skip for now');
  }
  await companion.locator('.onboard').waitFor({ state: 'detached', timeout: 10000 });
  await shot(companion, 'after-onboarding');
  log(true, 'Onboarding: every step');
} catch (e) { log(false, 'Onboarding: every step', e.message.split('\n')[0]); await shot(companion, 'onboarding-stuck'); }

// Local mode is the default: no sign-in wall after onboarding.
try {
  await companion.locator('.topbar__title').waitFor({ timeout: 15000 });
  assert.equal((await companion.locator('.topbar__title').innerText()).trim(), 'Today');
  assert.equal(await companion.locator('.login').count(), 0, 'no sign-in wall after onboarding');
  await shot(companion, 'home');
  log(true, 'Home opens');
} catch (e) { log(false, 'Home opens', e.message.split('\n')[0]); }

// Google sign-in from the account menu: start the device flow, then open the approval page.
// The app opens the approval page in the default browser too; on someone's own Mac that would be
// their browser and their unvibe.site session, so a local run leaves this step to CI.
let userCode = '';
if (local) report.push('NOTE  Google sign-in start: skipped (E2E_LOCAL: the app would open the person\'s own browser)');
else try {
  await companion.locator('.acct-trigger').click();
  await companion.getByRole('menuitem', { name: 'Sign in to sync' }).click();
  await clickText(companion, 'Continue with Google');
  await companion.locator('.signin__code b').first().waitFor({ timeout: 20000 });
  userCode = ((await companion.locator('.signin__code b').first().innerText().catch(() => '')) || '').trim();
  await shot(companion, 'google-signin-code-in-app');
  // The repo is public and the Actions log is readable while the run goes, and the app keeps polling for approval for
  // up to 10 minutes: the code itself is never printed, only its length (Security, requests/security/20261118-0051-…).
  log(Boolean(userCode), 'Google sign-in starts in the app', userCode ? `a code (${userCode.length} characters)` : 'no code shown');
} catch (e) { log(false, 'Google sign-in starts in the app', e.message.split('\n')[0]); }

if (userCode) {
  let browser;
  try {
    browser = await chromium.launch();
    const page = await browser.newPage({ viewport: { width: 1280, height: 860 } });
    // The page the app's hand-off opens (the API's verificationUri), not unvibe.site/activate (BOSS 31 Oct).
    await page.goto(`https://api.unvibe.site/activate?user_code=${encodeURIComponent(userCode)}`, { waitUntil: 'networkidle', timeout: 60000 });
    await sleep(1500);
    await shot(page, 'google-signin-approval-page');
    // Consent comes first: Google stays disabled until the Terms box and the 18+ box are both ticked.
    const google = page.getByRole('button', { name: /Continue with Google/i }).first();
    assert.equal(await google.isDisabled(), true, 'Continue with Google is disabled before the two consent boxes');
    assert.equal(await page.locator('#activate-agree-terms').isChecked(), false, 'the Terms box starts unticked');
    assert.equal(await page.locator('#activate-agree-age').isChecked(), false, 'the 18+ box starts unticked');
    await page.locator('#activate-agree-terms').check();
    assert.equal(await google.isDisabled(), true, 'Continue with Google stays disabled with only the Terms box');
    await page.locator('#activate-agree-age').check();
    await google.click({ timeout: 15000 });
    await page.waitForURL(/accounts\.google\.com/, { timeout: 30000 });
    await sleep(2500);
    await shot(page, 'google-signin-google-account-page');
    log(true, 'Google sign-in reaches the Google account page');
  } catch (e) { log(false, 'Google sign-in reaches the Google account page', e.message.split('\n')[0].split(encodeURIComponent(userCode)).join('[code]').split(userCode).join('[code]')); }
  await browser?.close();
}

// Back to the app without an account.
try {
  const skip = companion.locator('.login__local');
  if (await skip.count()) await skip.first().click();
  await companion.locator('.topbar__title').filter({ hasText: 'Today' }).waitFor({ timeout: 15000 });
  log(true, 'Back to the app without signing in');
} catch (e) { log(false, 'Back to the app without signing in', e.message.split('\n')[0]); }

for (const page of ['Ask Vibe', 'Library', 'Quiz', 'Briefs', 'Momentum', 'Plan', 'Share']) {
  try {
    // Mono's sidebar lists every page but Plan, which opens from the usage card above Share (0.1.52+).
    const nav = page === 'Plan'
      ? companion.locator('.side .side-usage')
      : companion.locator('.side').getByRole('button', { name: page, exact: true });
    await nav.click();
    await companion.locator('.topbar__title').filter({ hasText: page }).waitFor({ timeout: 10000 });
    assert.equal((await companion.locator('.topbar__title').innerText()).trim(), page);
    log(true, `Page ${page}`);
    await shot(companion, `page-${page.toLowerCase().replace(/\s+/g, '-')}`);
  } catch (e) { log(false, `Page ${page}`, e.message.split('\n')[0]); }
}

// Main → companion navigation (companion:showPage): the two pages main really sends, through the
// same IPC the island and the plan buttons use. The earlier check also pushed Projects, Concepts,
// Notebook, Library and Profile through this channel from the main process; that needs main access,
// and nothing in the app sends those ids (main only sends Settings and Plan), so it is not repeated.
try {
  await companion.evaluate(() => window.unvibe.openPlan());
  await companion.locator('.topbar__title').filter({ hasText: 'Plan' }).waitFor({ timeout: 10000 });
  await shot(companion, 'internal-plan');
  log(true, 'Internal page Plan (main sends companion:showPage)');
} catch (e) { log(false, 'Internal page Plan (main sends companion:showPage)', e.message.split('\n')[0]); }
try {
  await companion.evaluate(() => window.unvibe.openSettings());
  await companion.locator('.mbody h2').filter({ hasText: 'Island' }).waitFor({ timeout: 10000 });
  await shot(companion, 'internal-settings');
  await companion.getByRole('button', { name: 'Close settings', exact: true }).click();
  await companion.getByRole('dialog', { name: 'Settings', exact: true }).waitFor({ state: 'detached' });
  log(true, 'Internal page Settings (main sends companion:showPage)');
} catch (e) { log(false, 'Internal page Settings (main sends companion:showPage)', e.message.split('\n')[0]); }
report.push('NOTE  internal pages Projects, Concepts, Notebook, Library, Profile via companion:showPage: not checked (needs main-process access; no sender in the app). Library is checked as a sidebar page.');

// Design coverage includes the controls people use after their first explanation.
try {
  await companion.locator('.side-settings').click();
  for (const tab of ['General', 'Island', 'Sound & alerts', 'Learning', 'Privacy & Data', 'Integrations', 'AI', 'Account & Plan', 'About']) {
    await companion.locator('.mside').getByRole('button', { name: tab, exact: true }).click();
    await companion.locator('.mbody h2').filter({ hasText: tab }).waitFor();
    await shot(companion, `settings-${tab.toLowerCase().replace(/[^a-z]+/g, '-')}`);
  }
  await companion.getByRole('button', { name: 'Close settings', exact: true }).click();
  await companion.getByRole('dialog', { name: 'Settings', exact: true }).waitFor({ state: 'detached' });
  log(true, 'All settings tabs are reachable and dismissible');
} catch (e) { log(false, 'Settings design coverage', e.message.split('\n')[0]); await shot(companion, 'settings-stuck'); }

try {
  await companion.locator('.side .side-search').click();
  await companion.getByRole('dialog').waitFor();
  await shot(companion, 'search-empty');
  await companion.keyboard.press('Escape');
  await companion.locator('.acct-trigger').click();
  await companion.getByRole('menu', { name: 'Account', exact: true }).waitFor();
  await shot(companion, 'account-menu');
  await companion.getByRole('menuitem', { name: 'Send feedback', exact: true }).click();
  await companion.locator('.fbk').waitFor();
  await shot(companion, 'feedback-unsent');
  await companion.locator('.fbk__close').click();
  log(true, 'Search, account menu and feedback open without sending');
} catch (e) { log(false, 'Dialog design coverage', e.message.split('\n')[0]); await shot(companion, 'dialog-stuck'); }

// globalShortcut.isRegistered needs the main process. A shortcut that is not registered makes the
// global-shortcut step below fail, so its result is reported as the registration check too.
const { shortcut } = await companion.evaluate(() => window.unvibe.appInfo());
const sample = 'function total(items) {\n  return items.reduce((sum, item) => sum + item.price * item.qty, 0);\n}';

async function waitForExplanation(label, expectedCode, { confirm = false, agree = confirm } = {}) {
  try { mustAllowAi(label); } catch (error) { return { ok: false, why: error.message }; }
  const panel = await windowWith(app, 'widget.html', 20000);
  if (!panel) return { ok: false, why: 'review panel did not open' };
  try {
    if (agree) {
      // The first code of the person's own (0.1.46+): the send agreement comes first. Continue does
      // nothing until all three boxes are ticked; nothing may stream before it.
      const consent = panel.locator('.consent-form');
      // attached, not visible: since 0.1.52 the panel folds the selected code behind "Show code".
      await consent.or(panel.locator('#confirm-title')).or(panel.locator('.ob-code__all code').filter({ hasText: expectedCode })).first().waitFor({ state: 'attached', timeout: 30000 });
      if (await consent.count()) {
        const boxes = consent.locator('input[type="checkbox"]');
        assert.equal(await boxes.count(), 3, 'the send agreement has three boxes');
        for (let i = 0; i < 3; i++) assert.equal(await boxes.nth(i).isChecked(), false, 'every agreement box starts unticked');
        const agreeButton = consent.getByRole('button', { name: 'Continue', exact: true });
        assert.equal(await agreeButton.getAttribute('aria-disabled'), 'true', 'Continue is off before the boxes are ticked');
        await shot(panel, `${label}-consent`);
        for (let i = 0; i < 3; i++) await boxes.nth(i).check();
        assert.equal(await panel.locator('.ob-answer').count(), 0, 'nothing streams before the agreement');
        await agreeButton.click();
        report.push(`NOTE  first own code (${label}): send agreement shown, all three boxes ticked, Continue`);
        if (!confirm) {
          // A clipboard explain that waited on the agreement comes back on the confirm sheet (QA F1, Security
          // U-F1-L2): the clipboard is read again and nothing is sent before Explain.
          const sheet = panel.locator('#confirm-title');
          await sheet.or(panel.locator('.ob-answer')).first().waitFor({ state: 'attached', timeout: 30000 });
          if (await sheet.count()) {
            await sleep(1500);
            assert.equal(await panel.locator('.ob-answer').count(), 0, 'nothing streams before Explain on the confirm sheet');
            await shot(panel, `${label}-confirm`);
            await panel.locator('[aria-labelledby="confirm-title"]').getByRole('button', { name: 'Explain', exact: true }).click();
            report.push(`NOTE  first own code (${label}): the held clipboard explain came back on the confirm sheet; Explain pressed`);
          } else {
            // Security SHOULD (2136): the clipboard must be shown again before it is sent.
            log(false, `First own code (${label}): the confirm sheet comes before anything is sent`, 'the explanation started without the confirm sheet');
          }
        }
      }
    }
    if (confirm) {
      // A link-started review waits for Explain (Security LOW #8): nothing may stream before the click.
      await panel.locator('#confirm-title').waitFor({ timeout: 30000 });
      await sleep(1500);
      assert.equal(await panel.locator('.ob-answer').count(), 0, 'a link-started review must not start before Explain');
      await shot(panel, `${label}-confirm`);
      // The confirm sheet's own Explain; the panel's ⋯ menu has an Explain item as well.
      await panel.locator('[aria-labelledby="confirm-title"]').getByRole('button', { name: 'Explain', exact: true }).click();
    }
    const preview = panel.locator('.ob-code__all code').filter({ hasText: expectedCode });
    await preview.waitFor({ state: 'attached', timeout: 30000 });
    assert.equal((await preview.textContent()).trim(), expectedCode.trim());
    // The selected-code preview alone is not an AI explanation: the panel reaches its done phase and the typing
    // cursor is gone before the answer is read.
    await panel.locator('.ob.ob--done').waitFor({ timeout: 90000 });
    await panel.locator('.ob-answer .cursor').waitFor({ state: 'detached', timeout: 30000 });
    const text = (await panel.locator('.ob-answer').innerText()).trim();
    assert.ok(text.length > 80, 'a completed review must contain an explanation beyond the code preview');
    await shot(panel, label);
    return { ok: true, why: text.slice(0, 120).replace(/\s+/g, ' ') };
  } catch (error) {
    await shot(panel, `${label}-failed`);
    return { ok: false, why: error.message.split('\n')[0] };
  }
}

// Walk only: the panel the shortcut opens, with no explanation. The profile holds no send agreement (checked before
// the keystroke), so the panel must ask for it: the agreement form with three unticked boxes and Continue off.
// Anything else (the Explain sheet, an answer) FAILs. The agreement is never ticked, and nothing may stream.
async function waitForPopup(label) {
  const panel = await windowWith(app, 'widget.html', 20000);
  if (!panel) return { ok: false, why: 'review panel did not open' };
  try {
    const consent = panel.locator('.consent-form');
    await consent.or(panel.locator('#confirm-title')).or(panel.locator('.ob-answer')).first().waitFor({ state: 'attached', timeout: 30000 });
    assert.equal(await consent.count(), 1, 'the panel asks for the send agreement (this profile has none)');
    await consent.waitFor({ state: 'visible', timeout: 5000 });
    assert.equal(await panel.evaluate(() => document.visibilityState), 'visible', 'the panel window is shown');
    const boxes = consent.locator('input[type="checkbox"]');
    assert.equal(await boxes.count(), 3, 'the send agreement has three boxes');
    for (let i = 0; i < 3; i++) assert.equal(await boxes.nth(i).isChecked(), false, 'every agreement box starts unticked');
    assert.equal(await consent.getByRole('button', { name: 'Continue', exact: true }).getAttribute('aria-disabled'), 'true', 'Continue is off before the boxes are ticked');
    await sleep(3000);
    assert.equal(await panel.locator('.ob-answer').count(), 0, 'nothing streams in a walk-only run');
    assert.equal(await panel.locator('#confirm-title').count(), 0, 'no Explain sheet in a walk-only run');
    await shot(panel, label);
    return { ok: true, why: 'the panel popped up asking for the send agreement (3 unticked boxes, Continue off); nothing streamed in 3 s; the agreement was not ticked' };
  } catch (error) {
    await shot(panel, `${label}-failed`);
    return { ok: false, why: error.message.split('\n')[0] };
  }
}

// --- Editor bridge path (what ⌘U / Ctrl+U does inside VS Code and Cursor) -------------------
if (walkOnly) report.push('NOTE  editor shortcut path (unvibe:// link → Explain): skipped (walk only: it ends in an explanation)');
else try {
  if (os === 'mac') execFileSync('pbcopy', { input: sample });
  else execFileSync('powershell', ['-NoProfile', '-Command', '[Console]::In.ReadToEnd() | Set-Clipboard'], { input: sample });
  // Plain `open` asks macOS for the registered unvibe:// handler, as a real editor does. A build that
  // is not the installed one (a local run) gets the link directly, so the person's own Unvibe never opens.
  const bundle = exe.replace(/\/Contents\/MacOS\/[^/]+$/, '');
  if (os === 'mac') execFileSync('open', bundle === '/Applications/Unvibe.app' ? ['unvibe://review?source=ide'] : ['-a', bundle, 'unvibe://review?source=ide']);
  else execFileSync('cmd', ['/c', 'start', '', 'unvibe://review?source=ide']);
  const r = await waitForExplanation('editor-bridge-explanation', sample, { confirm: true });
  log(r.ok, 'Editor shortcut path waits for Explain, then explains code', r.why);
} catch (e) { log(false, 'Editor shortcut path explains code', e.message.split('\n')[0]); }

// --- Global shortcut in another app ------------------------------------------------------------
let globalShortcutWorked = false;
// Off unless the run asks for it (workflow input desktop_recording); starts before the editor opens, stops 2 s after
// the explanation is done (or failed).
const recording = local ? null : startDesktopRecording('global-shortcut');
if (local) report.push('NOTE  global shortcut in another app: skipped (E2E_LOCAL: no keystrokes into the person\'s own apps)');
else try {
  // Walk only: without the send agreement the shortcut only opens the agreement. A profile that already holds it
  // (unvibe-consent.json, e.g. a reused UNVIBE_E2E_PROFILE from an AI run) would send the selection at once, so the
  // keystroke is refused there.
  if (walkOnly && existsSync(path.join(userData, 'unvibe-consent.json'))) throw new Error('walk only: this profile already holds the send agreement (unvibe-consent.json), so the global shortcut would send the selection; refused before the keystroke');
  const file = path.join(tmpdir(), 'unvibe-sample.js');
  const globalSample = sample.replace('function total', 'function selectedTotal');
  writeFileSync(file, globalSample);
  if (recording) await sleep(1500); // lead-in while the recorder starts; frames.txt and events.json carry the real times
  if (os === 'mac') {
    recording?.mark('editor opening');
    execFileSync('open', ['-a', 'TextEdit', file]);
    await sleep(3000);
    // No 'sending' mark: this call also activates TextEdit and waits 1 s before the key.
    execFileSync('osascript', ['-e', 'tell application "TextEdit" to activate', '-e', 'delay 1', '-e', 'tell application "System Events" to keystroke "a" using command down']);
    recording?.mark('select all (Command+A): sent');
    await sleep(800);
    desktopShot('textedit-selected');
    recording?.mark(`shortcut (${shortcut}): sending`);
    execFileSync('osascript', ['-e', 'tell application "System Events" to keystroke "u" using control down']);
    recording?.mark(`shortcut (${shortcut}): sent`);
  } else {
    recording?.mark('editor opening');
    execFile('notepad', [file]);
    await sleep(3000);
    // No main-process check of the registration first: the explanation below only appears if it is.
    const keys = `${/Control|CommandOrControl/i.test(shortcut) ? '^' : ''}${/Alt/i.test(shortcut) ? '%' : ''}${/Shift/i.test(shortcut) ? '+' : ''}u`;
    // Windows refuses focus requests from background processes (the taskbar icon only flashes),
    // so bring Notepad forward and confirm it is the foreground window before sending any keys.
    const focusScript = path.join(tmpdir(), 'unvibe-focus-notepad.ps1');
    writeFileSync(focusScript, [
      'param([string]$keys)',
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
      '$w = New-Object -ComObject WScript.Shell',
      "$w.SendKeys('^a'); \"selectall $([DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds())\"; Start-Sleep -Milliseconds 500",
      'if ((Title) -notlike "*unvibe-sample*") { throw "Notepad lost focus before the shortcut (foreground: $(Title))" }',
      '$w.SendKeys($keys); "shortcut $([DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds())"',
    ].join('\r\n'));
    const sent = execFileSync('powershell', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', focusScript, '-keys', keys], { encoding: 'utf8' });
    // The script prints when each SendKeys call returned (epoch ms), so the recording's events carry the real times.
    for (const [, what, at] of sent.matchAll(/^(selectall|shortcut) (\d+)\s*$/gm)) {
      recording?.mark(`${what === 'selectall' ? 'select all (Ctrl+A)' : `shortcut (${shortcut})`}: sent`, Number(at));
    }
    desktopShot('notepad-selected');
  }
  const r = walkOnly ? await waitForPopup('global-shortcut-popup') : await waitForExplanation('global-shortcut-explanation', globalSample);
  recording?.mark(r.ok ? (walkOnly ? 'pop-up shown' : 'explanation done') : (walkOnly ? 'pop-up failed' : 'explanation failed'));
  globalShortcutWorked = r.ok;
  log(r.ok, `Global shortcut (${shortcut}) in ${os === 'mac' ? 'TextEdit' : 'Notepad'}${walkOnly ? ' pops up the panel' : ''}`, r.why);
} catch (e) { log(false, 'Global shortcut in another app', e.message.split('\n')[0]); }
finally {
  if (recording) { await sleep(2000); await recording.stop(); }
}
if (!local) log(globalShortcutWorked, 'Configured global shortcut is registered', `${shortcut} (shown by the step above)`);

// --- Hover card (Windows): Explain automatically when I select code, in Notepad ----------------------------------
// What the app accepts (main/bubble.ts, native/selection-watch/win/main.c): the helper's low-level mouse hook sees a left
// press over the text I-beam and a release more than 4 px away (a drag), in an app that is not a code editor, so the
// selection is watched unseen; 700 ms later, with no input since the release and Notepad still in front, the app reads
// the selection through UI Automation, checks it is code, and opens the hover card (main/hoverCard.ts) below the pointer.
// Auto starts are at least 15 s apart and the same text is never explained twice within 10 minutes, so the second card
// is a different function, selected after the 15 s. The card closes on Esc (a global Escape held while it shows), a new
// selection, or the pointer leaving it; a click elsewhere is not a dismissal. The drags and clicks are real input
// (user32 SetCursorPos/mouse_event), Esc goes through WScript.Shell SendKeys, as for the global shortcut above.
const hoverLabel = 'Explain automatically when I select code';
if (os !== 'windows') report.push('NOTE  hover card in another app: Windows only (this run is the Mac)');
else if (local) report.push('NOTE  hover card in another app: skipped (E2E_LOCAL: no mouse input into the person\'s own apps)');
else if (walkOnly) report.push('NOTE  hover card in another app: skipped (walk only: it ends in an explanation)');
else {
  const hoverScript = path.join(tmpdir(), 'unvibe-hover-notepad.ps1');
  writeFileSync(hoverScript, String.raw`param([string]$mode, [int]$x1 = 0, [int]$y1 = 0, [string]$keys = '')
$ErrorActionPreference = 'Stop'
Add-Type @"
using System; using System.Text; using System.Runtime.InteropServices;
public class Hv {
  [StructLayout(LayoutKind.Sequential)] public struct PT { public int X; public int Y; }
  [StructLayout(LayoutKind.Sequential)] public struct RC { public int L; public int T; public int R; public int B; }
  [StructLayout(LayoutKind.Sequential)] public struct CI { public int cbSize; public int flags; public IntPtr hCursor; public PT pt; }
  [DllImport("user32.dll")] public static extern bool SetProcessDPIAware();
  [DllImport("user32.dll")] public static extern uint GetDpiForSystem();
  [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr h);
  [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr h, int c);
  [DllImport("user32.dll")] public static extern bool MoveWindow(IntPtr h, int x, int y, int w, int hh, bool r);
  [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr h, out RC r);
  [DllImport("user32.dll")] public static extern void keybd_event(byte k, byte s, uint f, UIntPtr e);
  [DllImport("user32.dll")] public static extern void mouse_event(uint f, int dx, int dy, uint d, UIntPtr e);
  [DllImport("user32.dll")] public static extern bool SetCursorPos(int x, int y);
  [DllImport("user32.dll")] public static extern bool GetCursorInfo(ref CI c);
  [DllImport("user32.dll")] public static extern IntPtr LoadCursor(IntPtr i, IntPtr n);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern int GetWindowText(IntPtr h, StringBuilder b, int n);
  public static string Title() { var b = new StringBuilder(512); GetWindowText(GetForegroundWindow(), b, 512); return b.ToString(); }
  public static int Beam() { var c = new CI(); c.cbSize = Marshal.SizeOf(typeof(CI)); if (!GetCursorInfo(ref c) || c.hCursor == IntPtr.Zero) return -1; return c.hCursor == LoadCursor(IntPtr.Zero, (IntPtr)32513) ? 1 : 0; }
}
"@
[void][Hv]::SetProcessDPIAware()
Add-Type -AssemblyName UIAutomationClient, UIAutomationTypes, System.Windows.Forms
function Now { [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds() }
$p = $null
for ($i = 0; $i -lt 40 -and -not $p; $i++) { $p = Get-Process notepad -ErrorAction SilentlyContinue | Where-Object { $_.MainWindowTitle -like '*unvibe-hover*' } | Select-Object -First 1; if (-not $p) { Start-Sleep -Milliseconds 250 } }
if (-not $p) { throw 'The Notepad window with the hover sample was not found' }
$h = $p.MainWindowHandle
$scr = [System.Windows.Forms.Screen]::PrimaryScreen.Bounds
function Fg { [Hv]::GetForegroundWindow() -eq $h }
function Front {
  for ($i = 0; $i -lt 10 -and -not (Fg); $i++) {
    [Hv]::keybd_event(0x12, 0, 0, [UIntPtr]::Zero); [Hv]::keybd_event(0x12, 0, 2, [UIntPtr]::Zero)
    [void][Hv]::ShowWindow($h, 9); [void][Hv]::SetForegroundWindow($h); Start-Sleep -Milliseconds 300
  }
  if (-not (Fg)) { throw "Notepad is not the foreground window (foreground: $([Hv]::Title()))" }
}
# As the app's own read (selection.ts PS_AX_READ): the focused element or one of up to 8 parents with a TextPattern;
# else any element of the Notepad window that has one. Fails with what the focused element offers instead.
function Doc {
  $tp = $null
  $el = $null
  try { $el = [System.Windows.Automation.AutomationElement]::FocusedElement } catch { $el = $null }
  $walker = [System.Windows.Automation.TreeWalker]::ControlViewWalker
  for ($i = 0; $el -ne $null -and $i -lt 8 -and -not $tp; $i++) {
    $pat = $null
    if ($el.TryGetCurrentPattern([System.Windows.Automation.TextPattern]::Pattern, [ref]$pat)) { $tp = $pat } else { try { $el = $walker.GetParent($el) } catch { $el = $null } }
  }
  if (-not $tp) {
    $root = [System.Windows.Automation.AutomationElement]::FromHandle($h)
    foreach ($d in $root.FindAll([System.Windows.Automation.TreeScope]::Descendants, [System.Windows.Automation.Condition]::TrueCondition)) {
      $pat = $null
      if ($d.TryGetCurrentPattern([System.Windows.Automation.TextPattern]::Pattern, [ref]$pat)) { $tp = $pat; break }
    }
  }
  if (-not $tp) {
    $f = [System.Windows.Automation.AutomationElement]::FocusedElement
    throw "Notepad shows no UI Automation TextPattern (focused: $($f.Current.ControlType.ProgrammaticName), class $($f.Current.ClassName), patterns $((@($f.GetSupportedPatterns()) | ForEach-Object { $_.ProgrammaticName }) -join ' '))"
  }
  $tp
}
function Sel { (@((Doc).GetSelection()) | ForEach-Object { $_.GetText(-1) }) -join '' }
function Text { (Doc).DocumentRange.GetText(-1) }
function Lines {
  $r = (Doc).DocumentRange.Clone()
  $r.MoveEndpointByRange([System.Windows.Automation.Text.TextPatternRangeEndpoint]::End, $r, [System.Windows.Automation.Text.TextPatternRangeEndpoint]::Start)
  $out = @()
  for ($i = 0; $i -lt 12; $i++) {
    $line = $r.Clone(); $line.ExpandToEnclosingUnit([System.Windows.Automation.Text.TextUnit]::Line)
    $b = @($line.GetBoundingRectangles())
    if ($b.Count -gt 0) { $out += [pscustomobject]@{ i = $i; text = $line.GetText(200).TrimEnd(); l = [int]$b[0].Left; t = [int]$b[0].Top; r = [int]$b[0].Right; b = [int]$b[0].Bottom } }
    if ($r.Move([System.Windows.Automation.Text.TextUnit]::Line, 1) -eq 0) { break }
  }
  return ,$out
}
function MoveTo([int]$x, [int]$y) {
  [void][Hv]::SetCursorPos($x, $y)
  [Hv]::mouse_event(0x8001, [int][Math]::Round($x * 65535 / ($scr.Width - 1)), [int][Math]::Round($y * 65535 / ($scr.Height - 1)), 0, [UIntPtr]::Zero)
}
function Cursor { $c = [System.Windows.Forms.Cursor]::Position; @{ x = $c.X; y = $c.Y } }
function WinRect { $w = New-Object Hv+RC; [void][Hv]::GetWindowRect($h, [ref]$w); @{ x = $w.L; y = $w.T; w = $w.R - $w.L; h = $w.B - $w.T } }
switch ($mode) {
  'setup' {
    Front
    $wa = [System.Windows.Forms.Screen]::PrimaryScreen.WorkingArea
    [void][Hv]::ShowWindow($h, 9)
    [void][Hv]::MoveWindow($h, $wa.Left, $wa.Top + 90, [Math]::Min(1000, $wa.Width), [Math]::Min(560, $wa.Height - 100), $true)
    Start-Sleep -Milliseconds 600
    Front
    [pscustomobject]@{ title = [Hv]::Title(); dpi = [Hv]::GetDpiForSystem(); work = @{ x = $wa.Left; y = $wa.Top; w = $wa.Width; h = $wa.Height }; win = (WinRect); lines = (Lines); text = (Text) } | ConvertTo-Json -Compress -Depth 4
  }
  'drag' {
    # $x1,$y1: start; $keys: "x2,y2" end. One downward drag; nothing moves after the release.
    Front
    $end = $keys.Split(',') | ForEach-Object { [int]$_ }
    MoveTo $x1 $y1; Start-Sleep -Milliseconds 300
    $beam = [Hv]::Beam()
    [Hv]::mouse_event(2, 0, 0, 0, [UIntPtr]::Zero); $down = Now
    Start-Sleep -Milliseconds 150
    for ($s = 1; $s -le 12; $s++) { MoveTo ([int]($x1 + ($end[0] - $x1) * $s / 12)) ([int]($y1 + ($end[1] - $y1) * $s / 12)); Start-Sleep -Milliseconds 30 }
    Start-Sleep -Milliseconds 150
    [Hv]::mouse_event(4, 0, 0, 0, [UIntPtr]::Zero); $up = Now
    Start-Sleep -Milliseconds 200
    [pscustomobject]@{ beam = $beam; down = $down; up = $up; cursor = (Cursor); title = [Hv]::Title(); fg = (Fg); sel = (Sel) } | ConvertTo-Json -Compress
  }
  'key' {
    # No refocus: the card must have left Notepad in front.
    $title = [Hv]::Title()
    if (-not (Fg)) { [pscustomobject]@{ sent = $false; title = $title } | ConvertTo-Json -Compress; break }
    (New-Object -ComObject WScript.Shell).SendKeys($keys); $at = Now
    [pscustomobject]@{ sent = $true; at = $at; title = $title } | ConvertTo-Json -Compress
  }
  'click' {
    $before = Sel; $fgBefore = [Hv]::Title()
    MoveTo $x1 $y1; Start-Sleep -Milliseconds 250
    [Hv]::mouse_event(2, 0, 0, 0, [UIntPtr]::Zero); Start-Sleep -Milliseconds 60; [Hv]::mouse_event(4, 0, 0, 0, [UIntPtr]::Zero); $at = Now
    Start-Sleep -Milliseconds 500
    [pscustomobject]@{ at = $at; titleBefore = $fgBefore; title = [Hv]::Title(); fg = (Fg); selBefore = $before; sel = (Sel); cursor = (Cursor) } | ConvertTo-Json -Compress
  }
  'state' { [pscustomobject]@{ title = [Hv]::Title(); fg = (Fg); text = (Text); sel = (Sel); cursor = (Cursor) } | ConvertTo-Json -Compress }
  'close' { [void]$p.CloseMainWindow() }
}
`.replace(/\r?\n/g, '\r\n'));
  // Async, so the event loop sees the card's window close while PowerShell runs.
  const ps = (mode, x = 0, y = 0, keys = '') => new Promise((resolve, reject) => {
    execFile('powershell', ['-NoProfile', '-STA', '-ExecutionPolicy', 'Bypass', '-File', hoverScript, '-mode', mode, '-x1', String(Math.round(x)), '-y1', String(Math.round(y)), ...(keys ? ['-keys', keys] : [])], { encoding: 'utf8', timeout: 60000 }, (error, stdout, stderr) => {
      if (error) reject(new Error(`hover PowerShell ${mode}: ${(stderr || error.message).split(/\r?\n/).map((l) => l.trim()).filter(Boolean).slice(0, 3).join(' | ')}`));
      else { try { resolve(stdout.trim() ? JSON.parse(stdout.trim().split('\n').at(-1)) : {}); } catch { reject(new Error(`hover PowerShell ${mode}: ${stdout.trim().slice(0, 200)}`)); } }
    });
  });
  const openCard = () => app.windows().find((w) => w.url().includes('hoverCard.html') && !w.isClosed()) ?? null;
  /** The card window, once it is shown with content (main shows it on the page's ready, before the first status). */
  const waitForCard = async (since, timeout = 60000) => {
    while (Date.now() - since < timeout) {
      const card = openCard();
      if (card && await card.locator('.hcard').count().catch(() => 0)) return { card, at: Date.now() };
      await sleep(200);
    }
    return { card: null, at: Date.now() };
  };
  /** Waits for the streamed answer to finish (Open and Save show), then returns the card's text and its bounds. */
  const readCard = async (card) => {
    await card.locator('.hc-actions').or(card.locator('.hcard > p.hc-meta')).first().waitFor({ timeout: 90000 });
    const error = await card.locator('.hcard > p.hc-meta').count() ? (await card.locator('.hcard > p.hc-meta').innerText()).trim() : '';
    const summary = ((await card.locator('.hc-summary').count()) ? await card.locator('.hc-summary').innerText() : '').trim();
    const rows = (await card.locator('.hc-row__text').allInnerTexts()).map((t) => t.trim());
    const box = await card.evaluate(() => {
      const c = document.querySelector('.hcard').getBoundingClientRect();
      return { x: window.screenX, y: window.screenY, w: window.outerWidth, h: window.outerHeight, content: { left: c.left, top: c.top, width: c.width, height: c.height } };
    });
    return { error, summary, rows, box };
  };
  const helperRunning = () => { try { return /unvibe-selection-watch/i.test(execFileSync('tasklist', ['/FI', 'IMAGENAME eq unvibe-selection-watch.exe'], { encoding: 'utf8' })); } catch { return false; } };
  let autoOn = false;
  let settingsHow = '';
  try {
    // The explanation panel from the global shortcut stays on top of everything: closed first, as a person would.
    const panel = app.windows().find((w) => w.url().includes('widget.html') && !w.isClosed());
    if (panel && await panel.getByRole('button', { name: 'Close panel', exact: true }).isVisible().catch(() => false)) {
      await panel.getByRole('button', { name: 'Close panel', exact: true }).click();
      await sleep(1000);
    }
    const before = await companion.evaluate(() => window.unvibe.bubbleSettings());
    if (!before.available) throw new Error('Settings has no auto-explain switch: bubble:get says the selection helper is not available in this build');
    // Settings › General, the switch a person flips. With the Unvibe button off, it asks for both lines (each its own
    // unticked box) and "Turn on both" (companion.tsx AutoWithButton).
    await companion.locator('.side-settings').click();
    await companion.locator('.mside').getByRole('button', { name: 'General', exact: true }).click();
    await companion.locator('.mbody h2').filter({ hasText: 'General' }).waitFor();
    const toggle = companion.getByRole('switch', { name: hoverLabel, exact: true });
    const toggleOn = companion.locator(`[role="switch"][aria-label="${hoverLabel}"][aria-checked="true"]`);
    await toggle.waitFor({ timeout: 10000 });
    if ((await toggle.getAttribute('aria-checked')) === 'true') settingsHow = 'the switch was already on';
    else {
      await toggle.click();
      const ask = companion.locator('section.auto-ask');
      await ask.or(toggleOn).first().waitFor({ timeout: 10000 });
      if (await ask.count()) {
        const boxes = ask.locator('input[type="checkbox"]');
        assert.equal(await boxes.count(), 2, 'auto mode asks for two lines: the button and auto mode');
        for (let i = 0; i < 2; i++) assert.equal(await boxes.nth(i).isChecked(), false, 'both lines start unticked');
        for (let i = 0; i < 2; i++) await boxes.nth(i).check();
        await ask.getByRole('button', { name: 'Turn on both', exact: true }).click();
        settingsHow = 'Settings › General: switch clicked, both boxes ticked, Turn on both';
      } else settingsHow = 'Settings › General: switch clicked (the Unvibe button was already on)';
      await toggleOn.waitFor({ timeout: 10000 });
    }
    await shot(companion, 'hover-settings-auto-on');
    const bubble = await companion.evaluate(() => window.unvibe.bubbleSettings());
    await companion.getByRole('button', { name: 'Close settings', exact: true }).click();
    await companion.getByRole('dialog', { name: 'Settings', exact: true }).waitFor({ state: 'detached' });
    await sleep(2500); // the selection helper starts with the switch
    autoOn = bubble.auto && bubble.anywhere;
    log(autoOn, `Settings turns on "${hoverLabel}"`, `${settingsHow}; bubble:get auto=${bubble.auto} anywhere=${bubble.anywhere} button=${bubble.ghost}; helper running=${helperRunning()}`);
  } catch (e) { log(false, `Settings turns on "${hoverLabel}"`, e.message.split('\n')[0]); await shot(companion, 'hover-settings-stuck'); }

  const cardLine = 'Hover card appears next to the selection';
  const escLine = 'Esc closes the hover card';
  const clickLine = 'Click-through to the app behind works';
  if (!autoOn) for (const line of [cardLine, escLine, clickLine]) log(false, line, 'not run: auto-explain could not be turned on');
  else {
    const hoverSample = 'function hoverTotal(items) {\n  return items.reduce((sum, item) => sum + item.price * item.qty, 0);\n}\nfunction hoverCount(items) {\n  return items.filter((item) => item.qty > 0).length;\n}\n';
    const hoverFile = path.join(tmpdir(), 'unvibe-hover-sample.js');
    writeFileSync(hoverFile, hoverSample.replace(/\n/g, '\r\n'));
    let scale = 1;
    let lines = [];
    let notepad = null;
    let text0 = '';
    let firstAt = 0;
    let cardLogged = false;
    let escLogged = false;
    // Selects lines a..b (a downward drag from the first character to just past the end of line b) and waits for the card.
    const selectAndWait = async (a, b) => {
      const from = lines[a];
      const to = lines[b];
      const drag = await ps('drag', from.l + 2, (from.t + from.b) / 2, `${to.r + 3},${Math.round((to.t + to.b) / 2)}`);
      const { card, at } = await waitForCard(drag.up);
      return { drag, card, at };
    };
    // The card's bounds come in DIPs; the cursor and the clicks are physical pixels.
    const toPx = (box) => ({ x: Math.round(box.x * scale), y: Math.round(box.y * scale), w: Math.round(box.w * scale), h: Math.round(box.h * scale) });
    const fmt = (r) => `${r.w}x${r.h} at (${r.x},${r.y})`;
    try {
      execFile('notepad', [hoverFile]);
      await sleep(3000);
      const setup = await ps('setup');
      scale = (setup.dpi || 96) / 96;
      lines = setup.lines ?? [];
      notepad = setup.win;
      text0 = setup.text;
      if (lines.length < 6) throw new Error(`Notepad's UI Automation gave ${lines.length} line boxes, not 6 (title ${setup.title})`);
      report.push(`NOTE  hover card: Notepad "${setup.title}" ${fmt(notepad)}, work area ${setup.work.w}x${setup.work.h}, ${setup.dpi} dpi; line 1 box ${lines[0].l},${lines[0].t}-${lines[0].r},${lines[0].b}`);
      // 1. Lines 1-3 (hoverTotal).
      const { drag, card, at } = await selectAndWait(0, 2);
      const why = `drag from (${lines[0].l + 2},${Math.round((lines[0].t + lines[0].b) / 2)}), released at (${drag.cursor.x},${drag.cursor.y}), I-beam ${drag.beam}, Notepad selection ${drag.sel.length} chars`;
      if (!card) throw new Error(`no hover card within 60 s of the release (${why}; foreground "${drag.title}"; helper running=${helperRunning()})`);
      firstAt = at;
      const shownMs = at - drag.up;
      const fgShown = await ps('state');
      const r = await readCard(card);
      const box = toPx(r.box);
      const content = `${r.summary} ${r.rows.join(' ')}`.trim();
      // Next to the selection: the card's nearest edge within 40 px of where the pointer was released.
      const dx = Math.max(box.x - drag.cursor.x, 0, drag.cursor.x - (box.x + box.w));
      const dy = Math.max(box.y - drag.cursor.y, 0, drag.cursor.y - (box.y + box.h));
      await shot(card, 'hover-card-notepad');
      const problems = [];
      if (r.error) problems.push(`the card shows an error: ${r.error}`);
      if (content.length < 20) problems.push(`no streamed summary (${JSON.stringify(content)})`);
      if (dx > 40 || dy > 40) problems.push(`card is ${dx}x${dy} px away from the release point`);
      if (!fgShown.fg) problems.push(`the card took the foreground ("${fgShown.title}")`);
      log(problems.length === 0, cardLine, `${problems.length ? `${problems.join('; ')}; ` : ''}shown ${shownMs} ms after the release; window ${fmt(box)} (content ${Math.round(r.box.content.width)}x${Math.round(r.box.content.height)}), cursor (${drag.cursor.x},${drag.cursor.y}), card top ${box.y - drag.cursor.y} px below it; foreground "${fgShown.title}"; ${why}; summary: ${content.slice(0, 140).replace(/\s+/g, ' ')}`);
      cardLogged = true;

      // 2. Esc, with Notepad still in front: the card's global Escape closes it; Notepad's text stays as it was.
      const closed = new Promise((resolve) => card.once('close', () => resolve(Date.now())));
      const key = await ps('key', 0, 0, '{ESC}');
      if (!key.sent) throw new Error(`Notepad was not in front before Esc (foreground "${key.title}")`);
      const closedAt = await Promise.race([closed, sleep(Math.max(0, key.at + 2500 - Date.now())).then(() => 0)]);
      const after = await ps('state');
      const hiddenMs = closedAt ? closedAt - key.at : null;
      const textSame = after.text === text0;
      log(hiddenMs !== null && hiddenMs <= 2000 && after.fg && textSame, escLine, `${hiddenMs === null ? 'still open 2.5 s after Esc' : `closed ${hiddenMs} ms after Esc`}; foreground before "${key.title}", after "${after.title}"; Notepad text ${textSame ? 'unchanged' : 'CHANGED'} (${after.text.length} chars)`);
      escLogged = true;
    } catch (e) {
      if (!cardLogged) log(false, cardLine, e.message.split('\n')[0]);
      if (!escLogged) log(false, escLine, cardLogged ? e.message.split('\n')[0] : 'not run: no hover card');
      desktopShot('hover-card-notepad-failed');
    }
    if (openCard()) await openCard().evaluate(() => window.unvibe.hoverCardDismiss()).catch(() => {});

    // 3. A new card for lines 4-6 (hoverCount), 16 s after the first (auto starts are 15 s apart), then a click on
    // Notepad: inside the card window where it draws nothing, if the window is larger than its content, else beside it.
    if (firstAt) try {
      await sleep(Math.max(0, firstAt + 16000 - Date.now()));
      const { drag, card } = await selectAndWait(3, 5);
      if (!card) throw new Error(`the second hover card did not appear within 60 s (released at (${drag.cursor.x},${drag.cursor.y}), I-beam ${drag.beam}, Notepad selection ${drag.sel.length} chars, foreground "${drag.title}")`);
      const r = await readCard(card);
      const box = toPx(r.box);
      const c = { left: r.box.content.left * scale, top: r.box.content.top * scale, w: r.box.content.width * scale, h: r.box.content.height * scale };
      const extraBottom = box.h - (c.top + c.h);
      const extraRight = box.w - (c.left + c.w);
      let target;
      let where;
      if (extraBottom >= 4) { target = { x: box.x + box.w / 2, y: box.y + c.top + c.h + extraBottom / 2 }; where = `inside the card window, ${Math.round(extraBottom)} px below its content`; }
      else if (extraRight >= 4) { target = { x: box.x + c.left + c.w + extraRight / 2, y: box.y + box.h / 2 }; where = `inside the card window, ${Math.round(extraRight)} px right of its content`; }
      else if (box.x + box.w + 40 < notepad.x + notepad.w - 20) { target = { x: box.x + box.w + 40, y: box.y + Math.min(box.h / 2, 30) }; where = 'beside the card, 40 px right of it (the window is no larger than its content)'; }
      else { target = { x: box.x - 30, y: box.y + Math.min(box.h / 2, 30) }; where = 'beside the card, 30 px left of it (the window is no larger than its content)'; }
      target = { x: Math.round(target.x), y: Math.round(target.y) };
      const click = await ps('click', target.x, target.y);
      await sleep(1000);
      const stillOpen = Boolean(openCard());
      if (stillOpen) await shot(openCard(), 'hover-card-clickthrough');
      else desktopShot('hover-card-clickthrough');
      const collapsed = click.selBefore.length > 0 && click.sel.length === 0;
      log(click.fg && collapsed, clickLine, `card window ${fmt(box)}, content ${Math.round(c.w)}x${Math.round(c.h)}; clicked (${target.x},${target.y}) ${where}; foreground before "${click.titleBefore}", after "${click.title}"; Notepad selection ${click.selBefore.length} → ${click.sel.length} chars${collapsed ? ' (collapsed: Notepad got the click)' : ''}; the card ${stillOpen ? 'stays open 1 s later (by design: it closes on Esc, a new selection or the pointer leaving it, not on a click elsewhere)' : 'closed after the click'}`);
    } catch (e) { log(false, clickLine, e.message.split('\n')[0]); desktopShot('hover-card-clickthrough-failed'); }
    else log(false, clickLine, 'not run: the first hover card did not appear');
    // Leave nothing open: the card (Esc again, else its own dismiss), and the unchanged Notepad.
    try {
      if (openCard()) {
        await ps('key', 0, 0, '{ESC}').catch(() => {});
        await sleep(1000);
        if (openCard()) await openCard().evaluate(() => window.unvibe.hoverCardDismiss()).catch(() => {});
      }
      await ps('close');
    } catch { /* cleanup only */ }
  }
}

// Launch-at-login question: due after the first explanation of the user's own code (the setup paste), never after
// the built-in sample, and only once (the store flag stops a second ask).
await sleep(3000); // one more pass of the dialog watcher
clearInterval(dialogWatch);
const askedAtEnd = readStore(userData).loginPromptAsked === true;
if (walkOnly) report.push(`NOTE  launch-at-login checks: skipped (no own-code explanation in this run: the question is due only after one); store flag at end: ${askedAtEnd}`);
else log(!askedAfterSample && askedAtEnd, 'Launch-at-login question becomes due after the first own-code explanation, not the sample', `after sample: ${askedAfterSample}, at end: ${askedAtEnd}`);
if (os === 'mac') {
  const loginAsks = messageBoxes.filter((message) => /Open Unvibe when you log in/.test(message)).length;
  if (!walkOnly) log(loginAsks === 1, 'Launch-at-login question shown once (answered No)', `${loginAsks} time(s)${loginAsks ? '' : dialogWatchError ? `; watcher: ${dialogWatchError}` : '; the watcher saw no sheet (Accessibility or a locked screen)'}`);
  else if (loginAsks) report.push(`NOTE  launch-at-login question shown ${loginAsks} time(s) in a walk-only run (answered No)`);
  for (const message of messageBoxes.filter((m) => !/Open Unvibe when you log in/.test(m))) report.push(`      other native dialog: ${message}`);
} else report.push('NOTE  launch-at-login dialog count: not read on Windows (no main-process access); the store flag above covers when it is due.');

await sleep(1000);
desktopShot('final');
log(runtimeErrors.length === 0, 'No console or uncaught errors in Unvibe windows', runtimeErrors.length ? `${runtimeErrors.length} found` : '');
for (const line of runtimeErrors) report.push(`      ${line}`);
writeFileSync(path.join(out, 'main-process.log'), mainLog.join(''));
writeFileSync(path.join(out, 'report.txt'), `Unvibe real-device walkthrough (${os})\n\n${report.join('\n')}\n`);
await app.close().catch(() => {});
process.exit(report.some((line) => line.startsWith('FAIL')) ? 1 : 0);
