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

/**
 * Runs the Mac accessibility read's JXA against a stand-in for AppKit and the AX API: the front app, the HID idle time,
 * held modifiers, and the focused element's tree. Returns what it printed and the attributes it set on the app.
 */
function read(opts: { front?: { bundle: string; name: string } | null; idle?: number; modifiers?: number; focused?: Node; app?: string }) {
  const lines: string[] = [];
  const set: string[] = [];
  const ns = (s: string) => ({
    ns: s,
    dataUsingEncoding: () => ({ ns: s, base64EncodedStringWithOptions: () => ({ ns: Buffer.from(s, 'utf8').toString('base64') }) }),
  });
  const appElement = { app: true };
  const wrap = (node: Node | undefined) => (node ? { node } : undefined);
  const $ = Object.assign((s: string) => ns(s), {
    NSUTF8StringEncoding: 4,
    NSFileHandle: { fileHandleWithStandardOutput: { writeData: (d: { ns: string }) => lines.push(d.ns.replace(/\n$/, '')) } },
    NSWorkspace: {
      sharedWorkspace: {
        frontmostApplication: opts.front === null ? null : { bundleIdentifier: ns(opts.front?.bundle ?? 'com.google.Chrome'), localizedName: ns(opts.front?.name ?? 'Google Chrome'), processIdentifier: 4242 },
      },
    },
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
      if (el.app) value = name.ns === 'AXFocusedUIElement' ? wrap(opts.focused) : undefined;
      else if (name.ns === 'AXParent') value = wrap(el.node!.parent);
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
  const me = { doShellScript: () => `| "HIDIdleTime" = ${Math.round((opts.idle ?? 2) * 1e9)}\n` };
  const ctx = vm.createContext({ $, ObjC, Ref: () => [], Application: { currentApplication: () => me } });
  const settle = Date.now() - 100;
  vm.runInContext(`${MAC_AX_READ}\nrun(${JSON.stringify([opts.app ?? 'com.google.Chrome', String(settle)])});`, ctx);
  assert.equal(lines.length, 1, 'one line');
  return { line: lines[0]!, result: parseAxLine(lines[0]!), set };
}

test('Mac: the focused element\'s selected text comes back with the app\'s name, and accessibility is asked for first', () => {
  const r = read({ focused: { attrs: { AXRole: 'AXTextArea', AXSelectedText: 'const a = 1;\nconst b = "ü";' } } });
  assert.deepEqual(r.result, { text: 'const a = 1;\nconst b = "ü";', sourceApp: 'Google Chrome' });
  assert.deepEqual(r.set, ['AXManualAccessibility=true']);
});

test('Mac: web content gives its selection through a marker range on a parent', () => {
  const page: Node = { attrs: { AXRole: 'AXWebArea' }, markerText: 'npm install --save-dev vitest' };
  const r = read({ focused: { attrs: { AXRole: 'AXStaticText' }, parent: { attrs: { AXRole: 'AXGroup' }, parent: page } } });
  assert.deepEqual(r.result, { text: 'npm install --save-dev vitest', sourceApp: 'Google Chrome' });
});

test('Mac: a password field anywhere on the way up stops the read, before any text is taken', () => {
  const field: Node = { attrs: { AXSubrole: 'AXSecureTextField', AXSelectedText: 'hunter2hunter2' } };
  assert.equal(read({ focused: field }).line, 'skip secure');
  assert.equal(read({ focused: { attrs: { AXRole: 'AXStaticText' }, parent: field } }).line, 'skip secure');
});

test('Mac: another app in front, recent input or a held modifier reads nothing', () => {
  const focused: Node = { attrs: { AXSelectedText: 'SELECT 1;' } };
  assert.equal(read({ focused, front: { bundle: 'com.apple.Notes', name: 'Notes' } }).line, 'skip app');
  assert.equal(read({ focused, front: null }).line, 'skip app');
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
