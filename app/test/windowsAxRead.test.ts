import assert from 'node:assert/strict';
import { execFile, spawn } from 'node:child_process';
import test from 'node:test';
import { frontmostApp, PS_AX_READ } from '../src/main/selection';

/** Runs the Windows select-anywhere read as the app does, with the app and settle time in the environment. */
function axRead(app: string, since: number): Promise<string> {
  return new Promise((resolve, reject) => {
    execFile(
      'powershell.exe',
      ['-NoProfile', '-NoLogo', '-STA', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-WindowStyle', 'Hidden', '-Command', PS_AX_READ],
      { timeout: 20000, windowsHide: true, env: { ...process.env, UNVIBE_AUTO_APP: app, UNVIBE_AUTO_SINCE: String(since) } },
      (err, stdout) => (err ? reject(err) : resolve(String(stdout).split(/\r?\n/)[0].trim())),
    );
  });
}

// Only a real Windows desktop runs PowerShell, UI Automation and the token check (the release workflow's Windows job).
// #402 shipped a read whose answer was always "4 <app>": a typed [uint32] variable from the foreground check kept the
// read's result from being stored. The app parses that as a failed read, so nothing ever started.
test('the Windows select-anywhere read answers text, none or skip, never a stray value', { skip: process.platform !== 'win32' }, async () => {
  const notepad = spawn('notepad.exe', [], { detached: true, stdio: 'ignore' });
  try {
    await new Promise((r) => setTimeout(r, 2500));
    const front = await frontmostApp();
    assert.ok(front, 'a foreground window to read from');
    const line = await axRead(`${front}.exe`, Date.now());
    console.log(`foreground ${front}: ${line}`);
    const [kind, second] = line.split(' ');
    assert.match(kind, /^(text|none|skip)$/, `first token of "${line}"`);
    // "skip app" would mean the read stopped at the foreground check and never reached UI Automation.
    assert.notEqual(`${kind} ${second}`, 'skip app', `the read got past the foreground check: "${line}"`);
  } finally {
    notepad.kill();
  }
});
