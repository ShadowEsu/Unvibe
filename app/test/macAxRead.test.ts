import assert from 'node:assert/strict';
import test from 'node:test';
import vm from 'node:vm';
import { parseAxLine } from '../src/core/axRead';
import { MAC_AX_READ } from '../src/main/selection';

/** An accessibility element in the stand-in: its attributes, its parent, and text a marker range reads back as. */
interface Node {
  attrs?: Record<string, string | boolean>;
  parent?: Node;
  markerText?: string;
}

interface Front {
  bundle: string;
  name: string;
}

/**
 * Runs the Mac accessibility read's JXA against a stand-in for AppKit and the AX API: the front app, the HID idle time,
 * held modifiers, the focused element's tree (and what they become after the script's one wait), and whether the app's
 * AXManualAccessibility is already on. Returns what it printed, the attributes it set on the app, the app attributes it
 * read, and the waits it made.
 */
function read(opts: {
  front?: Front | null;
  frontAfterWait?: Front | null;
  idle?: number;
  modifiers?: number;
  focused?: Node;
  focusedAfterWait?: Node;
  manualOn?: boolean;
  app?: string;
}) {
  const lines: string[] = [];
  const set: string[] = [];
  const appReads: string[] = [];
  const waits: number[] = [];
  const ns = (s: string) => ({
    ns: s,
    dataUsingEncoding: () => ({ ns: s, base64EncodedStringWithOptions: () => ({ ns: Buffer.from(s, 'utf8').toString('base64') }) }),
  });
  const frontApp = (f: Front | null | undefined) => (f === null ? null : { bundleIdentifier: ns(f?.bundle ?? 'com.google.Chrome'), localizedName: ns(f?.name ?? 'Google Chrome'), processIdentifier: 4242 });
  const appElement = { app: true };
  const wrap = (node: Node | undefined) => (node ? { node } : undefined);
  const workspace = { frontmostApplication: frontApp(opts.front) };
  const $ = Object.assign((s: string) => ns(s), {
    NSUTF8StringEncoding: 4,
    NSFileHandle: { fileHandleWithStandardOutput: { writeData: (d: { ns: string }) => lines.push(d.ns.replace(/\n$/, '')) } },
    NSWorkspace: { sharedWorkspace: workspace },
    NSEvent: { modifierFlags: opts.modifiers ?? 0 },
    NSNumber: { numberWithBool: (b: boolean) => b },
    NSProcessInfo: { processInfo: { systemUptime: 1000 } },
    CGEventSourceCounterForEventType: () => 0,
    AXUIElementCreateApplication: (pid: number) => {
      assert.equal(pid, 4242);
      return appElement;
    },
    AXUIElementSetAttributeValue: (el: unknown, name: { ns: string }, value: unknown) => {
      assert.equal(el, appElement);
      set.push(`${name.ns}=${String(value)}`);
      return 0;
    },
    AXUIElementCopyAttributeValue: (el: { node?: Node; app?: boolean }, name: { ns: string }, out: unknown[]) => {
      let value: unknown;
      if (el.app) {
        appReads.push(name.ns);
        if (name.ns === 'AXFocusedUIElement') value = wrap(waits.length && 'focusedAfterWait' in opts ? opts.focusedAfterWait : opts.focused);
        else if (name.ns === 'AXRole') value = ns('AXApplication');
        else if (name.ns === 'AXManualAccessibility') value = opts.manualOn ? true : undefined;
      } else if (name.ns === 'AXParent') value = wrap(el.node!.parent);
      else if (name.ns === 'AXSelectedTextMarkerRange') value = el.node!.markerText !== undefined ? { range: el.node } : undefined;
      else {
        const v = el.node!.attrs?.[name.ns];
        value = typeof v === 'string' ? ns(v) : v;
      }
      if (value === undefined) return -25212;
      out[0] = value;
      return 0;
    },
    AXUIElementCopyParameterizedAttributeValue: (_el: unknown, name: { ns: string }, range: { range: Node }, out: unknown[]) => {
      assert.equal(name.ns, 'AXStringForTextMarkerRange');
      out[0] = ns(range.range.markerText!);
      return 0;
    },
  });
  const ObjC = { import() {}, bindFunction() {}, unwrap: (v: unknown) => (v && typeof v === 'object' && 'ns' in v ? (v as { ns: string }).ns : v) };
  const me = { doShellScript: () => `| "HIDIdleTime" = ${Math.round((opts.idle ?? 9) * 1e9)}\n` };
  const delay = (seconds: number) => {
    waits.push(seconds);
    if ('frontAfterWait' in opts) workspace.frontmostApplication = frontApp(opts.frontAfterWait);
  };
  const ctx = vm.createContext({ $, ObjC, Ref: () => [], delay, Application: { currentApplication: () => me } });
  const settle = Date.now() - 100;
  vm.runInContext(`${MAC_AX_READ}\nrun(${JSON.stringify([opts.app ?? 'com.google.Chrome', String(settle)])});`, ctx);
  assert.equal(lines.length, 1, 'one line');
  return { line: lines[0]!, result: parseAxLine(lines[0]!), set, appReads, waits };
}

test('Mac: the focused element\'s selected text comes back with the app\'s name; the app is asked for its tree first', () => {
  const r = read({ focused: { attrs: { AXRole: 'AXTextArea', AXSelectedText: 'const a = 1;\nconst b = "ü";' } } });
  assert.deepEqual(r.result, { text: 'const a = 1;\nconst b = "ü";', sourceApp: 'Google Chrome' });
  // Chrome builds its web tree when its role is read; Electron when the flag is set.
  assert.ok(r.appReads.indexOf('AXRole') < r.appReads.indexOf('AXFocusedUIElement'));
  assert.deepEqual(r.set, ['AXManualAccessibility=true']);
  assert.deepEqual(r.waits, []);
});

test('Mac: web content gives its selection through a marker range on a parent', () => {
  const page: Node = { attrs: { AXRole: 'AXWebArea' }, markerText: 'npm install --save-dev vitest' };
  const r = read({ focused: { attrs: { AXRole: 'AXStaticText' }, parent: { attrs: { AXRole: 'AXGroup' }, parent: page } } });
  assert.deepEqual(r.result, { text: 'npm install --save-dev vitest', sourceApp: 'Google Chrome' });
});

test('Mac: an app whose tree is still being built is read once more after 2.3 s; one already on is neither set nor waited for', () => {
  const later: Node = { attrs: { AXSelectedText: 'SELECT id FROM users;' } };
  const r = read({ focused: { attrs: { AXRole: 'AXWindow' } }, focusedAfterWait: later });
  assert.deepEqual(r.waits, [2.3]);
  assert.deepEqual(r.result, { text: 'SELECT id FROM users;', sourceApp: 'Google Chrome' });
  // Already on (Electron after an earlier read): setting it again would restart Electron's 2 s, so it isn't.
  const on = read({ manualOn: true, focused: { attrs: { AXRole: 'AXWindow' } }, focusedAfterWait: later });
  assert.deepEqual(on.set, []);
  assert.deepEqual(on.waits, []);
  assert.equal(on.line, 'none');
  // The second try runs the same checks: another app in front by then reads nothing.
  assert.equal(read({ focused: { attrs: {} }, focusedAfterWait: later, frontAfterWait: { bundle: 'com.apple.Notes', name: 'Notes' } }).line, 'skip app');
});

test('Mac: a password field anywhere on the way up stops the read, before any text is taken', () => {
  const field: Node = { attrs: { AXSubrole: 'AXSecureTextField', AXSelectedText: 'hunter2hunter2' } };
  assert.equal(read({ focused: field }).line, 'skip secure');
  assert.equal(read({ focused: { attrs: { AXRole: 'AXStaticText' }, parent: field } }).line, 'skip secure');
});

test('Mac: another app in front, recent input or a held modifier reads nothing, and nothing is asked of the app', () => {
  const focused: Node = { attrs: { AXSelectedText: 'SELECT 1;' } };
  for (const r of [
    read({ focused, front: { bundle: 'com.apple.Notes', name: 'Notes' } }),
    read({ focused, front: null }),
  ]) {
    assert.equal(r.line, 'skip app');
    assert.deepEqual(r.appReads, []);
  }
  assert.equal(read({ focused, idle: 0.2 }).line, 'skip busy');
  assert.equal(read({ focused, modifiers: 0x100000 }).line, 'skip busy');
});

test('Mac: no accessible selection reads as nothing, and the walk up stops after 8 parents', () => {
  assert.equal(read({}).line, 'none');
  assert.equal(read({ focused: { attrs: { AXRole: 'AXButton' } } }).line, 'none');
  let deep: Node = { attrs: { AXSelectedText: 'too far up' } };
  for (let i = 0; i < 8; i++) deep = { attrs: { AXRole: 'AXGroup' }, parent: deep };
  assert.equal(read({ focused: deep }).line, 'none');
});
