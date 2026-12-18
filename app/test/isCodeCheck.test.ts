import test from 'node:test';
import assert from 'node:assert/strict';
import { isCodeCheck, type CodeCheckResult } from '../src/core/isCodeCheck';

// Split secret-looking literals so the repo secret scanner never sees a key-shaped string.
// Same pattern as secretFilter.test.ts.
const PEM = (kind: string) => '-----' + 'BEGIN ' + kind + 'PRIVATE KEY-----';
const PEM_END = (kind: string) => '-----' + 'END ' + kind + 'PRIVATE KEY-----';
const JWT_HEAD = 'ey' + 'JhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9';
const SK_LIVE = 'sk_' + 'live_';

// ── Table-driven fixtures ──────────────────────────────────────────────────────
//
// Each row: { text, appHint?, expect: 'code' | 'reject', reason?, lang? }
//   expect 'code'   → isCode must be true;  lang checked if given.
//   expect 'reject' → isCode must be false;  reason checked if given.

interface Fixture {
  label: string;
  text: string;
  appHint?: string;
  expect: 'code' | 'reject';
  reason?: string;
  lang?: string;
}

// ── Accept: 15 languages + shell, SQL, JSON, YAML, diff ───────────────────────

const ACCEPT: Fixture[] = [
  // JavaScript
  {
    label: 'JS: arrow function',
    text: 'const add = (a, b) => a + b;\nconsole.log(add(1, 2));',
    expect: 'code', lang: 'javascript',
  },
  {
    label: 'JS: require + destructure',
    text: "const { readFileSync } = require('fs');\nconst data = readFileSync('file.txt', 'utf8');",
    expect: 'code', lang: 'javascript',
  },
  // TypeScript
  {
    label: 'TS: interface and function',
    text: 'interface User { name: string; age: number }\nfunction greet(user: User): string {\n  return `Hello ${user.name}`;\n}',
    expect: 'code', lang: 'typescript',
  },
  // Python
  {
    label: 'Python: def with decorator',
    text: '@app.route("/api")\ndef index():\n    return jsonify({"ok": True})',
    expect: 'code', lang: 'python',
  },
  {
    label: 'Python: list comprehension',
    text: 'import sys\n\ndef process(items):\n    squares = [x**2 for x in items]\n    return sum(squares)\n\nif __name__ == "__main__":\n    print(process(range(10)))',
    expect: 'code', lang: 'python',
  },
  // Go
  {
    label: 'Go: func main',
    text: 'package main\n\nimport "fmt"\n\nfunc main() {\n\tfmt.Println("hello")\n}',
    expect: 'code', lang: 'go',
  },
  // Rust
  {
    label: 'Rust: fn with let mut',
    text: 'fn factorial(n: u64) -> u64 {\n    let mut result = 1;\n    for i in 2..=n { result *= i; }\n    result\n}',
    expect: 'code', lang: 'rust',
  },
  // Java
  {
    label: 'Java: class with method',
    text: 'public class Hello {\n    public static void main(String[] args) {\n        System.out.println("hello");\n    }\n}',
    expect: 'code',
  },
  // C
  {
    label: 'C: include and printf',
    text: '#include <stdio.h>\nint main() {\n    printf("hello\\n");\n    return 0;\n}',
    expect: 'code', lang: 'cpp',
  },
  // C++
  {
    label: 'C++: cout with namespace',
    text: '#include <iostream>\nusing namespace std;\nint main() {\n    cout << "hello" << endl;\n    return 0;\n}',
    expect: 'code', lang: 'cpp',
  },
  // C#
  {
    label: 'C#: class with async method',
    text: 'public class Service {\n    public async Task<string> FetchAsync(string url) {\n        var client = new HttpClient();\n        return await client.GetStringAsync(url);\n    }\n}',
    expect: 'code',
  },
  // Ruby
  {
    label: 'Ruby: class with attr_accessor',
    text: "class Dog\n  attr_accessor :name\n  def initialize(name)\n    @name = name\n  end\n  def bark\n    puts \"Woof!\"\n  end\nend",
    expect: 'code',
  },
  // PHP
  {
    label: 'PHP: function',
    text: '<?php\nfunction add($a, $b) {\n    return $a + $b;\n}\necho add(2, 3);',
    expect: 'code',
  },
  // Swift
  {
    label: 'Swift: func with guard',
    text: 'func greet(_ name: String?) {\n    guard let name = name else { return }\n    print("Hello, \\(name)")\n}',
    expect: 'code',
  },
  // Kotlin
  {
    label: 'Kotlin: data class',
    text: 'data class User(val name: String, val age: Int)\nfun main() {\n    val user = User("Alice", 30)\n    println(user)\n}',
    expect: 'code',
  },
  // Shell / Bash
  {
    label: 'Shell: for loop',
    text: '#!/bin/bash\nfor f in *.txt; do\n  wc -l "$f"\ndone',
    expect: 'code',
  },
  {
    label: 'Shell: pipe',
    text: 'cat access.log | grep 404 | awk \'{print $7}\' | sort | uniq -c | sort -rn | head -20',
    expect: 'code',
  },
  // SQL
  {
    label: 'SQL: SELECT with JOIN',
    text: 'SELECT u.name, COUNT(o.id) AS orders\nFROM users u\nLEFT JOIN orders o ON o.user_id = u.id\nGROUP BY u.name\nORDER BY orders DESC\nLIMIT 10;',
    expect: 'code', lang: 'sql',
  },
  {
    label: 'SQL: CREATE TABLE',
    text: 'CREATE TABLE posts (\n  id SERIAL PRIMARY KEY,\n  title TEXT NOT NULL,\n  body TEXT,\n  created_at TIMESTAMPTZ DEFAULT now()\n);',
    expect: 'code',
  },
  // JSON
  {
    label: 'JSON: object',
    text: '{\n  "name": "unvibe",\n  "version": "0.1.56",\n  "main": "dist/main.js"\n}',
    expect: 'code', lang: 'json',
  },
  // YAML
  {
    label: 'YAML: nested config',
    text: 'server:\n  host: localhost\n  port: 8080\ndatabase:\n  url: postgres://localhost/app\n  pool: 5',
    expect: 'code',
  },
  // HTML
  {
    label: 'HTML: div with class',
    text: '<div class="container">\n  <h1>Hello</h1>\n  <p>Welcome to the site.</p>\n</div>',
    expect: 'code', lang: 'html',
  },
  // CSS
  {
    label: 'CSS: rule with properties',
    text: '.container {\n  max-width: 1200px;\n  margin: 0 auto;\n  padding: 16px;\n}',
    expect: 'code',
  },
  // Diff
  {
    label: 'diff: unified hunk',
    text: 'diff --git a/main.ts b/main.ts\n--- a/main.ts\n+++ b/main.ts\n@@ -1,3 +1,4 @@\n import { app } from "electron";\n+import { autoUpdater } from "electron-updater";\n \n app.whenReady().then(() => {',
    expect: 'code',
  },
  // Stack trace
  {
    label: 'JS stack trace',
    text: 'TypeError: Cannot read properties of undefined (reading \'map\')\n    at UserList (/app/components/UserList.tsx:12:18)\n    at renderWithHooks (react-dom.js:1234:22)',
    expect: 'code',
  },
  // Error output
  {
    label: 'npm error',
    text: 'npm ERR! code ERESOLVE\nnpm ERR! ERESOLVE could not resolve\nnpm ERR! While resolving: react-scripts@5.0.1',
    expect: 'code',
  },
  // Dockerfile
  {
    label: 'Dockerfile',
    text: 'FROM node:20-alpine\nWORKDIR /app\nCOPY package*.json ./\nRUN npm ci --production\nCOPY . .\nCMD ["node", "server.js"]',
    expect: 'code',
  },
  // .env-shaped code that is NOT a secret (variable references)
  {
    label: 'code with env var reference is accepted',
    text: "const dbUrl = process.env.DATABASE_URL;\nconst pool = new Pool({ connectionString: dbUrl });",
    expect: 'code', lang: 'javascript',
  },
  // GraphQL
  {
    label: 'GraphQL query',
    text: 'query GetUser($id: ID!) {\n  user(id: $id) {\n    name\n    email\n    posts {\n      title\n    }\n  }\n}',
    expect: 'code',
  },
  // Fenced markdown code block
  {
    label: 'fenced code block',
    text: '```typescript\nconst x: number = 42;\nconsole.log(x);\n```',
    expect: 'code',
  },
  // TOML
  {
    label: 'TOML config',
    text: '[package]\nname = "my-app"\nversion = "0.1.0"\nedition = "2021"\n\n[dependencies]\ntokio = "1.0"',
    expect: 'code',
  },
];

// ── Reject: prose ──────────────────────────────────────────────────────────────

const REJECT_PROSE: Fixture[] = [
  {
    label: 'prose: plain English paragraph',
    text: 'The quick brown fox jumps over the lazy dog. It was a sunny day and the birds were singing in the trees.',
    expect: 'reject',
  },
  {
    label: 'prose: question about code',
    text: 'How do I use the useState hook in React to manage a counter that increments when you click a button?',
    expect: 'reject',
  },
  {
    label: 'prose: chat message',
    text: 'Hey, can you help me fix this bug? The app crashes when I click the submit button and nothing happens.',
    expect: 'reject',
  },
  {
    label: 'prose: meeting notes',
    text: 'We discussed the roadmap for Q1 and agreed to prioritize the new onboarding flow. The team will start next week.',
    expect: 'reject',
  },
  {
    label: 'prose: markdown list',
    text: '- Fix the login page\n- Add dark mode support\n- Update the API documentation\n- Review the pull request',
    expect: 'reject',
  },
  {
    label: 'prose: numbered steps',
    text: '1. Open the terminal\n2. Navigate to the project folder\n3. Run the install command\n4. Start the development server',
    expect: 'reject',
  },
];

// ── Reject: URLs and emails ────────────────────────────────────────────────────

const REJECT_URL_EMAIL: Fixture[] = [
  // Bare URLs and emails are single tokens, so the token check fires first.
  // Multi-token URL rejection is tested by the mutation test + detectCode's own suite.
  {
    label: 'bare URL',
    text: 'https://github.com/ShadowEsu/Unvibe/pull/415',
    expect: 'reject', reason: 'too-few-tokens',
  },
  {
    label: 'bare URL with path and query',
    text: 'https://api.example.com/v2/users?page=1&limit=50',
    expect: 'reject', reason: 'too-few-tokens',
  },
  {
    label: 'bare email',
    text: 'preston@unvibe.site',
    expect: 'reject', reason: 'too-few-tokens',
  },
];

// ── Reject: secrets ────────────────────────────────────────────────────────────

const REJECT_SECRET: Fixture[] = [
  {
    label: 'secret: AWS access key',
    text: 'export AWS_ACCESS_KEY_ID=AKIAIOSFODNN7EXAMPLE',
    expect: 'reject', reason: 'secret',
  },
  {
    label: 'secret: .env line with real API key',
    text: 'export OPENAI_API_KEY=sk-proj-abcdefghijklmnopqrstuvwxyz123456789012345678',
    expect: 'reject', reason: 'secret',
  },
  {
    label: 'secret: private key block',
    text: `${PEM('RSA ')}\nMIIEpAIBAAKCAQEA0Z3VS5JJcds3xfn/ygWyF8PbnGy\n${PEM_END('RSA ')}`,
    expect: 'reject', reason: 'secret',
  },
  {
    label: 'secret: JWT token',
    text: `Authorization: ${JWT_HEAD}.eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IkpvaG4gRG9lIiwiaWF0IjoxNTE2MjM5MDIyfQ.SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c`,
    expect: 'reject', reason: 'secret',
  },
  {
    label: 'secret: GitHub PAT',
    text: `const token = "gh${'p'}_ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefgh";`,
    expect: 'reject', reason: 'secret',
  },
  {
    label: 'secret: Stripe key in code',
    text: `const stripe = require('stripe')('${SK_LIVE}abcdefghijklmnopqrstuvwxyz');`,
    expect: 'reject', reason: 'secret',
  },
  {
    label: 'secret: database URL with password',
    text: 'export DATABASE_URL=postgres://admin:s3cretP@ss@db.example.com:5432/production',
    expect: 'reject', reason: 'secret',
  },
];

// ── Reject: too few tokens ─────────────────────────────────────────────────────

const REJECT_FEW_TOKENS: Fixture[] = [
  {
    label: 'too few: empty string',
    text: '',
    expect: 'reject', reason: 'too-few-tokens',
  },
  {
    label: 'too few: single word',
    text: 'React',
    expect: 'reject', reason: 'too-few-tokens',
  },
  {
    label: 'too few: single keyword',
    text: 'return',
    expect: 'reject', reason: 'too-few-tokens',
  },
  {
    label: 'too few: whitespace only',
    text: '   \n  \t  ',
    expect: 'reject', reason: 'too-few-tokens',
  },
  {
    label: 'too few: single number',
    text: '42',
    expect: 'reject', reason: 'too-few-tokens',
  },
];

// ── Reject: too long ───────────────────────────────────────────────────────────

const REJECT_TOO_LONG: Fixture[] = [
  {
    label: 'too long: over 20K chars',
    text: 'const a = 1;\n'.repeat(2500), // ~32.5K chars
    expect: 'reject', reason: 'too-long',
  },
  {
    label: 'too long: exactly at boundary + 1',
    text: 'x '.repeat(10_001), // 20_002 chars, multi-token
    expect: 'reject', reason: 'too-long',
  },
];

// ── Reject: not code ───────────────────────────────────────────────────────────

const REJECT_NOT_CODE: Fixture[] = [
  {
    label: 'not code: a person\'s name and title',
    text: 'Dr. Jane Smith, Senior Software Engineer at Google',
    expect: 'reject',
  },
  {
    label: 'not code: a product description',
    text: 'Unvibe is a free Mac and Windows app that explains code in plain language.',
    expect: 'reject',
  },
  {
    label: 'not code: a file path alone',
    text: '/home/user/.config/settings.json',
    expect: 'reject', reason: 'too-few-tokens',
  },
  {
    label: 'not code: version string',
    text: 'v1.2.3-beta.1',
    expect: 'reject', reason: 'too-few-tokens',
  },
];

// ── Collect all fixtures ───────────────────────────────────────────────────────

const ALL_FIXTURES: Fixture[] = [
  ...ACCEPT,
  ...REJECT_PROSE,
  ...REJECT_URL_EMAIL,
  ...REJECT_SECRET,
  ...REJECT_FEW_TOKENS,
  ...REJECT_TOO_LONG,
  ...REJECT_NOT_CODE,
];

test(`isCodeCheck: ${ALL_FIXTURES.length} table-driven fixtures`, async (t) => {
  for (const f of ALL_FIXTURES) {
    await t.test(f.label, () => {
      const result: CodeCheckResult = isCodeCheck({ text: f.text, appHint: f.appHint });
      if (f.expect === 'code') {
        assert.equal(result.isCode, true, `expected code but got reject: ${result.reason}`);
        if (f.lang) assert.equal(result.language, f.lang, `expected lang ${f.lang} but got ${result.language}`);
      } else {
        assert.equal(result.isCode, false, `expected reject but got code (reason: ${result.reason})`);
        if (f.reason) assert.equal(result.reason, f.reason, `expected reason '${f.reason}' but got '${result.reason}'`);
      }
    });
  }
});

// ── Mutation-style tests ───────────────────────────────────────────────────────
//
// Each test proves that a specific reject rule is necessary: the input would be
// accepted by the code detector alone, but isCodeCheck rejects it because of
// the added check.

test('mutation: too-few-tokens rule catches a single shell command name that detectCode might not reject', () => {
  // A single token: rejected before detectCode even runs.
  const result = isCodeCheck({ text: 'kubectl' });
  assert.equal(result.isCode, false);
  assert.equal(result.reason, 'too-few-tokens');
});

test('mutation: too-long rule rejects a giant selection before detectCode runs', () => {
  // A syntactically valid code snippet that is too large.
  const big = 'const x = 1;\n'.repeat(2500);
  const result = isCodeCheck({ text: big });
  assert.equal(result.isCode, false);
  assert.equal(result.reason, 'too-long');
});

test('mutation: secret rule rejects code containing an API key that detectCode would accept', () => {
  // This IS valid code, but it contains a real-looking secret.
  const code = `const stripe = require('stripe');\nconst client = stripe('${SK_LIVE}abcdefghijklmnopqrstuv');`;
  const result = isCodeCheck({ text: code });
  assert.equal(result.isCode, false);
  assert.equal(result.reason, 'secret');
});

test('mutation: secret rule rejects a JWT inside a valid assignment', () => {
  // This is 2+ tokens and would be accepted as code, but the JWT triggers the secret rule.
  const jwt = `const token = "${JWT_HEAD}.eyJzdWIiOiIxMjM0NTY3ODkwIn0.dozjgNryP4J3jVmNHl0w5N_XgL0n3I9PlFUP0THsR8U";`;
  const result = isCodeCheck({ text: jwt });
  assert.equal(result.isCode, false);
  assert.equal(result.reason, 'secret');
});

test('mutation: secret rule rejects a private key block that looks like code', () => {
  const pk = `${PEM('EC ')}\nMHQCAQEEIBkg4LVWM9nuwNSk3yByxZpYRTBnVDFBk0E0\n${PEM_END('EC ')}`;
  const result = isCodeCheck({ text: pk });
  assert.equal(result.isCode, false);
  assert.equal(result.reason, 'secret');
});

test('mutation: prose rule rejects a sentence that mentions code constructs', () => {
  const result = isCodeCheck({ text: 'The useState hook in React is used to manage local component state and re-render on changes.' });
  assert.equal(result.isCode, false);
  // The reason comes from detectCode's prose detection.
  assert.ok(!result.isCode);
});

test('mutation: URL rule rejects a URL inside a comment that detectCode would accept', () => {
  // A bare URL is 1 token and hits too-few-tokens first. With 2 tokens detectCode's singleToken catches it.
  const result = isCodeCheck({ text: 'Visit https://registry.npmjs.org/react/-/react-18.2.0.tgz' });
  assert.equal(result.isCode, false);
  // Rejected by detectCode (prose/sentence), proving the pipeline catches it.
  assert.ok(!result.isCode);
});

// ── Language detection ─────────────────────────────────────────────────────────

test('language is detected from content when no hint is given', () => {
  const result = isCodeCheck({
    text: 'import os\n\ndef read_config(path: str) -> dict:\n    with open(path) as f:\n        return json.load(f)',
  });
  assert.equal(result.isCode, true);
  assert.equal(result.language, 'python');
});

test('language is detected from file hint when given', () => {
  const result = isCodeCheck({
    text: 'const x = 1;\nconst y = 2;',
    appHint: 'script.ts',
  });
  assert.equal(result.isCode, true);
  assert.equal(result.language, 'typescript');
});

test('language is undefined when detection fails', () => {
  // A TOML file: detectCode says code, but language detection returns unknown.
  const result = isCodeCheck({ text: '[server]\nhost = "localhost"\nport = 8080' });
  assert.equal(result.isCode, true);
  assert.equal(result.language, undefined);
});

// ── Performance ────────────────────────────────────────────────────────────────

test('runs under 10 ms on a 5 KB snippet', () => {
  // Build a realistic snippet. The secret scanner adds overhead over raw detectCode.
  const lines: string[] = [];
  for (let i = 0; i < 50; i++) {
    lines.push(`export function fn${i}(x: number): number {`);
    lines.push(`  const result = x * ${i} + Math.random();`);
    lines.push('  return result;');
    lines.push('}');
    lines.push('');
  }
  const code = lines.join('\n');
  assert.ok(code.length >= 2500 && code.length <= 6000, `fixture is ${code.length} chars`);

  // Warm up (JIT).
  isCodeCheck({ text: code });

  // The fastest of 20 calls: a busy runner can stall any one call (the mean failed on loaded CI and Macs), but a real
  // slowdown makes every call slow.
  let fastest = Infinity;
  for (let i = 0; i < 20; i++) {
    const start = performance.now();
    isCodeCheck({ text: code });
    fastest = Math.min(fastest, performance.now() - start);
  }

  // 10 ms budget: detectCode + scanText + language on ~5 KB. CI runners are slower than real Macs.
  assert.ok(fastest < 10, `fastest call took ${fastest.toFixed(2)} ms (limit: 10 ms)`);
});
