import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { app } from 'electron';
import { AX_MAX_CHARS, parseAxLine } from '../src/core/axRead';
import { ANYWHERE_COPY_VERSION, ANYWHERE_WIN_READ_GAP_MS, AUTO_COOLDOWN_MS, AUTO_REPEAT_MS, AutoExplainGate, anywhereAllowedIn, anywhereOn, reduceGhost } from '../src/core/bubble';
import { bubbleStore } from '../src/main/bubbleStore';

const b64 = (text: string) => Buffer.from(text, 'utf8').toString('base64');
const nowhere = () => false;

test('the accessibility read gives text only from a text line; skips, nothing, junk, empty and huge selections give none', () => {
  assert.deepEqual(parseAxLine(`text ${b64('const x = 1;\nconst y = 2;')} Google Chrome`), { text: 'const x = 1;\nconst y = 2;', sourceApp: 'Google Chrome' });
  assert.deepEqual(parseAxLine(`text ${b64('héllo → wörld')}`), { text: 'héllo → wörld', sourceApp: null });
  // Windows and RichEdit line ends, and an image inside the selection, come back as plain lines.
  assert.deepEqual(parseAxLine(`text ${b64('a = 1\r\nb = 2\rc = 3\uFFFC')}`), { text: 'a = 1\nb = 2\nc = 3', sourceApp: null });
  assert.deepEqual(parseAxLine('skip secure Safari'), { text: null, skipped: 'secure' });
  assert.deepEqual(parseAxLine('skip busy'), { text: null, skipped: 'busy' });
  assert.deepEqual(parseAxLine('skip app Notes'), { text: null, skipped: 'app' });
  assert.deepEqual(parseAxLine('none Slack'), { text: null, skipped: 'none' });
  assert.deepEqual(parseAxLine(`text ${b64('   \n ')}`), { text: null, skipped: 'none' });
  assert.deepEqual(parseAxLine(`text ${b64('x'.repeat(AX_MAX_CHARS + 1))}`), { text: null, skipped: 'big' });
  for (const junk of ['', 'copied 1 Code', 'text', 'text not*base64!', 'skip whatever', 'TEXT aGk=']) {
    assert.equal(parseAxLine(junk).text, null, junk);
  }
});

test('select anywhere reads any app but the editors (they keep the button), password managers, Unvibe, remote desktops and VMs', () => {
  for (const app of ['com.google.Chrome', 'com.apple.Safari', 'com.tinyspeck.slackmacgap', 'com.apple.Notes', 'com.apple.Terminal', 'com.microsoft.Word']) {
    assert.equal(anywhereAllowedIn('darwin', app), true, app);
  }
  for (const app of ['com.microsoft.VSCode', 'com.1password.1password', 'com.unvibe.app', 'com.microsoft.rdc.macos', 'com.vmware.fusion', 'com.parallels.desktop.console', 'com.utmapp.UTM', '']) {
    assert.equal(anywhereAllowedIn('darwin', app), false, app);
  }
  for (const app of ['chrome.exe', 'WindowsTerminal.exe', 'slack.exe', 'WINWORD.EXE']) assert.equal(anywhereAllowedIn('win32', app), true, app);
  for (const app of ['Code.exe', 'KeePassXC.exe', 'Unvibe.exe', 'mstsc.exe', 'msrdc.exe', 'vmware.exe', 'VirtualBoxVM.exe']) {
    assert.equal(anywhereAllowedIn('win32', app), false, app);
  }
});

test('every password manager and remote screen app Security listed is never read (ids from vendor docs and casks)', () => {
  const mac = [
    'org.keepassxc.keepassxc', 'org.keepassx.keepassxc', 'com.keepassium.ios', 'com.keepassium.ios.pro', 'com.markmcguill.strongbox',
    'com.markmcguill.strongbox.pro', 'com.hicknhacksoftware.MacPass', 'me.proton.pass.electron', 'in.sinew.Enpass-Desktop',
    'com.nordsec.nordpass', 'com.keepersecurity.passwordmanager', 'com.sibersystems.RoboFormMac', 'com.SiberSystems.RoboForm',
    'com.agilebits.onepassword7', 'com.bitwarden.desktop', 'com.dashlane.Dashlane', 'com.lastpass.lastpassmacdesktop',
    'com.apple.ScreenSharing', 'com.carriez.rustdesk', 'com.splashtop.stb.macosx', 'com.splashtop.stp.macosx', 'com.nomachine.nxdock',
    'com.lemonmojo.RoyalTSX.App', 'com.devolutions.remotedesktopmanager', 'tv.parsec.www',
  ];
  for (const app of mac) assert.equal(anywhereAllowedIn('darwin', app), false, app);
  const win = [
    'KeePass.exe', 'ProtonPass.exe', 'Enpass.exe', 'NordPass.exe', 'keeperpasswordmanager.exe', 'robotaskbaricon.exe', '1Password.exe',
    'Bitwarden.exe', 'rustdesk.exe', 'strwinclt.exe', 'nxplayer.exe', 'royalts.exe', 'RemoteDesktopManager.exe', 'RemoteDesktopManager64.exe',
  ];
  for (const app of win) assert.equal(anywhereAllowedIn('win32', app), false, app);
  // Near misses still read: the patterns are anchored, so an id that only looks alike is not caught.
  for (const app of ['com.apple.ScreenSharingSettings.extension', 'com.example.keepassnotes']) assert.equal(anywhereAllowedIn('darwin', app), true, app);
  assert.equal(anywhereAllowedIn('win32', 'keepassnotes.exe'), true);
});

test('outside the editors a selection shows nothing: watched with select anywhere on, ignored with it off', () => {
  const ctx = { platform: 'darwin' as const, previewOn: false, inside: nowhere };
  const select = { e: 'select' as const, x: 300, y: 200, app: 'com.google.Chrome', g: 'drag' as const };
  const watched = reduceGhost({ look: 'hidden' }, select, { ...ctx, anywhere: true });
  assert.deepEqual(watched, { state: { look: 'watching', at: { x: 300, y: 200 }, app: 'com.google.Chrome' }, effect: 'hide' });
  assert.deepEqual(reduceGhost({ look: 'hidden' }, select, ctx).state, { look: 'hidden' });
  // A click, a scroll or another app ends the wait; so does a selection in a password manager.
  const state = watched.state;
  assert.deepEqual(reduceGhost(state, { e: 'down', x: 1, y: 1 }, ctx).state, { look: 'hidden' });
  assert.deepEqual(reduceGhost(state, { e: 'scroll', x: 1, y: 1 }, ctx).state, { look: 'hidden' });
  assert.deepEqual(reduceGhost(state, { e: 'app', app: 'com.apple.Notes' }, ctx).state, { look: 'hidden' });
  assert.deepEqual(reduceGhost(state, { ...select, app: 'com.1password.1password' }, { ...ctx, anywhere: true }).state, { look: 'hidden' });
  // There is no button to hover, press or idle away.
  for (const input of [{ e: 'hover' as const, on: true }, { e: 'press' as const }, { e: 'idle' as const }]) {
    assert.equal(reduceGhost(state, input, ctx).state, state);
  }
  // An editor still gets its button.
  assert.equal(reduceGhost(state, { ...select, app: 'com.microsoft.VSCode' }, { ...ctx, anywhere: true }).state.look, 'ghost');
});

test('select anywhere starts code only: the limit once, one at a time, 15 s apart, never the same code twice in 10 minutes', () => {
  const gate = new AutoExplainGate();
  const free = { busy: false, limited: false };
  assert.equal(gate.anywhere(0, free, 'a'), 'start');
  assert.equal(gate.anywhere(1_000, free, 'b'), 'cooldown');
  assert.equal(gate.anywhere(AUTO_COOLDOWN_MS, { busy: true, limited: false }, 'b'), 'busy');
  assert.equal(gate.anywhere(AUTO_COOLDOWN_MS, free, 'a'), 'repeat');
  assert.equal(gate.anywhere(AUTO_COOLDOWN_MS + 1, free, 'b'), 'start');
  assert.equal(gate.anywhere(AUTO_REPEAT_MS + 1, free, 'a'), 'start');
  assert.equal(gate.anywhere(AUTO_REPEAT_MS + AUTO_COOLDOWN_MS * 2, { busy: false, limited: true }, 'c'), 'show-limit');
  assert.equal(gate.anywhere(AUTO_REPEAT_MS + AUTO_COOLDOWN_MS * 3, { busy: false, limited: true }, 'd'), 'limit');
  // An explanation started in an editor counts toward the 15 s too.
  const mixed = new AutoExplainGate();
  assert.equal(mixed.before(0, free), 'read');
  assert.equal(mixed.after(0, 'const a = 1;\nconst b = 2;', 'e'), 'start');
  assert.equal(mixed.anywhere(5_000, free, 'f'), 'cooldown');
});

test('on Windows select anywhere reads at most once every 3 s, code or not; on a Mac every settled selection is read', () => {
  const win = new AutoExplainGate();
  assert.equal(win.anywhereRead(0, 'win32'), true);
  assert.equal(win.anywhereRead(ANYWHERE_WIN_READ_GAP_MS - 1, 'win32'), false);
  // A refused read doesn't restart the 3 s.
  assert.equal(win.anywhereRead(ANYWHERE_WIN_READ_GAP_MS, 'win32'), true);
  const mac = new AutoExplainGate();
  assert.equal(mac.anywhereRead(0, 'darwin'), true);
  assert.equal(mac.anywhereRead(1, 'darwin'), true);
});

test('auto mode turned on under the editors-only words stays in the editors until it is turned on again', () => {
  const at = '2026-11-21T09:00:00.000Z';
  const old = [{ item: 'ghost' as const, on: true, copyVersion: '2026-11-21', at }, { item: 'auto' as const, on: true, copyVersion: '2026-11-21', at }];
  assert.equal(anywhereOn(old), false);
  assert.equal(anywhereOn([...old, { item: 'auto', on: true, copyVersion: ANYWHERE_COPY_VERSION, at }]), true);
  assert.equal(anywhereOn([...old, { item: 'auto', on: true, copyVersion: ANYWHERE_COPY_VERSION, at }, { item: 'ghost', on: false, copyVersion: ANYWHERE_COPY_VERSION, at }]), false);

  // The store: an editors-only yes on disk; turning auto mode on again records it under the any-app words.
  const userData = mkdtempSync(path.join(tmpdir(), 'unvibe-anywhere-'));
  app.getPath = (): string => userData;
  const file = path.join(userData, 'unvibe-bubble.json');
  writeFileSync(file, JSON.stringify({ choices: old }));
  const store = bubbleStore();
  assert.deepEqual(store.state(), { ghost: true, preview: false, auto: true });
  assert.equal(store.anywhere(), false);
  store.set('auto', true, new Date('2026-11-30T10:00:00Z'));
  assert.equal(store.anywhere(), true);
  const choices = (JSON.parse(readFileSync(file, 'utf8')) as { choices: unknown[] }).choices;
  assert.deepEqual(choices.at(-1), { item: 'auto', on: true, copyVersion: ANYWHERE_COPY_VERSION, at: '2026-11-30T10:00:00.000Z' });
  // Already on under the any-app words: nothing more is recorded.
  store.set('auto', true, new Date('2026-11-30T10:01:00Z'));
  assert.equal((JSON.parse(readFileSync(file, 'utf8')) as { choices: unknown[] }).choices.length, choices.length);
});
