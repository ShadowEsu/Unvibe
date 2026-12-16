/**
 * The /explain/<id> pages: one per language with a written, checked sample and notes.
 *
 * Every sample here was run or compiled before it went on the site, and every note describes that
 * exact sample. A language is listed only when its page says something the others don't; Google
 * treats near-identical pages made for search as spam, and they don't help a learner either.
 * Text in `backticks` renders as code.
 */

import { languages, type Language } from "@/lib/languages";

export interface ConceptNote {
  /** One of the language's `concepts` in languages.ts. */
  concept: string;
  text: string;
}

export interface ExplainPage {
  /** The language's id in languages.ts, and the URL segment. */
  id: string;
  /** File name in the Try it editor's title bar. */
  fileName: string;
  /** Up to 4 other explain page ids that a reader of this page is likely to want next, shown before the full list. */
  related?: readonly string[];
  /**
   * What follows "Explain" in the H1, the <title>, the /explain index link and the link-preview card, for pages
   * whose sample isn't code in a language: output, errors, config files and commands. A plural noun as people say it,
   * no article ("lsof output", "CORS errors", ".env files", "tar commands"). Without it the page reads
   * "Explain {name} code". The breadcrumb and Related chips keep the name.
   */
  heading?: string;
  /**
   * The sample is output, an error or a file a tool generates (lsof output, a traceback, package-lock.json, compiled
   * assembly), not code an AI tool writes for you. The download card then keeps its plain wording instead of
   * "When your AI tool writes {subject}, select the code…" (ledger 636).
   */
  sampleIsOutput?: true;
  /**
   * The <title> and link-preview title without the " · Unvibe" suffix, for pages whose target query is a command,
   * error or pattern: it starts with the words people type ("ps aux output explained, column by column"), at most
   * 51 characters so the whole title is at most 60. Without it the title is "Explain {heading} in plain English".
   * The H1 keeps "Explain {heading}" (Design); the two say the same thing in a different order.
   */
  title?: string;
  /**
   * The day the page went live on unvibe.site (Pacific, YYYY-MM-DD): the merge day of the PR that added it. The
   * sitemap's lastModified reads it, so bump it only when the page's content changes, never on a template or
   * metadata change; search engines re-read the sitemap on their own when these dates are honest.
   */
  published: string;
  /** The line under the page's heading. */
  lead: string;
  /** Meta description. */
  description: string;
  /** What the sample is, for the /explain index. */
  sampleSummary: string;
  /** Preloaded in Try it: realistic, correct, 8 to 25 lines, under the 1,500 character limit. */
  sample: string;
  /** Which of the language's concepts the sample shows, and where. */
  shows: ConceptNote[];
  notes: string[];
  watchOut: string;
}

export const explainPages: ExplainPage[] = [
  {
    id: "python",
    fileName: "sales_report.py",
    published: "2026-11-19",
    related: ["python-traceback", "asyncio", "requirements-txt", "pyproject-toml"],
    lead: "Paste Python your AI wrote, from a one-line comprehension to a decorator, and Vibe explains what it does in plain English, so you can tell whether it does what you asked.",
    description:
      "Paste Python code and get a plain English explanation online, free. The sample walks through a decorator, a generator and a dict comprehension.",
    sampleSummary: "A timing decorator, a generator that reads a CSV file and a dict comprehension.",
    sample: `import time
from functools import wraps

def timed(func):
    @wraps(func)
    def wrapper(*args, **kwargs):
        start = time.perf_counter()
        result = func(*args, **kwargs)
        print(f"{func.__name__} took {time.perf_counter() - start:.3f}s")
        return result
    return wrapper

def read_rows(path):
    with open(path) as f:
        for line in f:
            yield line.rstrip("\\n").split(",")

@timed
def total_by_city(path):
    totals = {}
    for city, amount in read_rows(path):
        totals[city] = totals.get(city, 0) + float(amount)
    return {city: round(total, 2) for city, total in sorted(totals.items())}`,
    shows: [
      {
        concept: "decorators",
        text: "`@timed` above `total_by_city` is shorthand for `total_by_city = timed(total_by_city)`. Every call now goes through `wrapper`, which runs the real function, prints how long it took and returns its result.",
      },
      {
        concept: "generators",
        text: "`read_rows` uses `yield`, so it hands back one row at a time instead of building a list. A large file never has to fit in memory at once.",
      },
      {
        concept: "comprehensions",
        text: "The last line is a dict comprehension: it builds a new dictionary from `totals`, in city order, with each total rounded to 2 decimal places.",
      },
    ],
    notes: [
      "`@wraps(func)` copies the original name and docstring onto `wrapper`. Without it, `total_by_city.__name__` would be `\"wrapper\"`, which makes logs and tracebacks harder to read.",
      "`for city, amount in read_rows(path)` unpacks each row into exactly two values. A row with more or fewer commas raises `ValueError`.",
      "`totals.get(city, 0)` returns 0 the first time a city appears. `collections.defaultdict(float)` does the same job without the `.get`.",
      "`round(total, 2)` only changes what is returned. The running totals are plain floats, so use `decimal.Decimal` when the amounts are money that must add up exactly.",
    ],
    watchOut:
      "A header row such as `city,amount` crashes the function, because `float(\"amount\")` raises `ValueError`. Skip it with `next(f)` before the loop, or read the file with the `csv` module.",
  },
  {
    id: "pyproject-toml",
    fileName: "pyproject.toml",
    published: "2026-11-05",
    heading: "pyproject.toml files",
    related: ["python", "requirements-txt", "python-traceback", "package-lock"],
    lead: "Paste a pyproject.toml and Vibe explains what each table does: how the package is built, what it depends on, which commands it installs and where tools like pytest read their settings.",
    description:
      "Paste a pyproject.toml and get it explained in plain English, free online. The sample builds a small Python package with setuptools and a dev extra.",
    sampleSummary: "A pyproject.toml for a small package: the setuptools build backend, name and version, the Python versions it supports, one dependency, a dev extra with pytest, a command called invoicer and pytest's settings.",
    sample: `# pyproject.toml: how to build, install and run the "invoicer" package.

[build-system]
requires = ["setuptools>=69"]
build-backend = "setuptools.build_meta"

[project]
name = "invoicer"
version = "0.3.1"
description = "Turn a CSV of hours into a PDF invoice"
requires-python = ">=3.10"
dependencies = [
    "python-dotenv>=1.0",
]

[project.optional-dependencies]
dev = ["pytest>=8"]

[project.scripts]
invoicer = "invoicer.cli:main"

[tool.pytest.ini_options]
testpaths = ["tests"]`,
    shows: [
      {
        concept: "[build-system]",
        text: "`[build-system]` tells pip what to install before it can build the package, here setuptools, and which backend does the build. `pip install .` read it, built the package and installed it: `pip show invoicer` then printed `Version: 0.3.1` and the description as its `Summary`.",
      },
      {
        concept: "dependencies and extras",
        text: "`dependencies` installs with the package: `pip show invoicer` listed `Requires: python-dotenv`, and python-dotenv was installed with it. `[project.optional-dependencies]` only installs when asked for: pytest came in with `pip install \".[dev]\"` and not with plain `pip install .`.",
      },
      {
        concept: "[project.scripts]",
        text: "Each line under `[project.scripts]` becomes a command. `invoicer = \"invoicer.cli:main\"` means: make a command called `invoicer` that runs the `main` function in `invoicer/cli.py`. After the install, typing `invoicer` printed `invoicer 0.3.1: ready`.",
      },
      {
        concept: "[tool.*] tables",
        text: "Tables under `[tool]` belong to other tools, which read their own. pytest reads `[tool.pytest.ini_options]`: run in the project folder, `pytest -q` found the test in `tests` and printed `1 passed`.",
      },
    ],
    notes: [
      "Run with Python 3.14 and pip 26.2 in a fresh virtual environment.",
      "`requires-python` is checked at install time. Changed to `>=3.99`, pip stopped with `ERROR: Package 'invoicer' requires a different Python: 3.14.7 not in '>=3.99'`.",
      "Names under `[project]` are checked. With `dependencies` misspelled as `dependancies`, the build failed with `configuration error`, saying `project` must not contain `{'dependancies'}`.",
    ],
    watchOut:
      "A plain `pip install .` copies your code, so edits don't show until you install again. After changing `cli.py`, `invoicer` still printed `invoicer 0.3.1: ready`. Installed with `pip install -e .` instead, the same edit showed straight away: `invoicer 0.3.1: edited`.",
  },
  {
    id: "requirements-txt",
    fileName: "requirements.txt",
    published: "2026-11-05",
    heading: "requirements.txt files",
    related: ["python", "pyproject-toml", "python-traceback", "package-lock"],
    lead: "Paste a requirements.txt and Vibe explains what each line asks pip for: an exact version, a range, a compatible release or a package only some machines need.",
    description:
      "Paste a requirements.txt and get it explained in plain English, free online. The sample pins one package, allows a range for another and uses ~= for a third.",
    sampleSummary: "A requirements.txt for a small Python app: requests pinned to one version, python-dotenv limited to 1.x, rich allowed any 15.x release, and tzdata only on Windows.",
    sample: `# requirements.txt: the packages this app needs, one per line.
# Install them all with: pip install -r requirements.txt

# Exactly this version, so every machine gets the same code.
requests==2.34.2

# 1.0 or newer, but not 2.0 or anything after it.
python-dotenv>=1.0,<2

# 15.0 or any later 15.x release.
rich~=15.0

# Only installed on Windows, which has no IANA time zone database.
tzdata; sys_platform == "win32"`,
    shows: [
      {
        concept: "pip install -r",
        text: "`pip install -r requirements.txt` installs every line in one go. In a fresh virtual environment it printed `Successfully installed` for 10 packages: the 3 named here plus 7 they need, such as `urllib3` and `certifi` for requests. Running it again changed nothing and printed `Requirement already satisfied` 10 times.",
      },
      {
        concept: "==, >= and <",
        text: "`==2.34.2` allows that one version only. `>=1.0,<2` allows 1.0 and up to, but not including, 2.0: pip's own version checker accepted 1.0 and 1.2.4 and turned down 0.9 and 2.0, and pip installed python-dotenv 1.2.4.",
      },
      {
        concept: "~= compatible release",
        text: "`~=15.0` means 15.0 or newer, but still 15: the same checker accepted 15.0 and 15.3 and turned down 14.9 and 16.0. pip installed rich 15.0.0.",
      },
      {
        concept: "markers after ;",
        text: "Text after `;` is a condition about the machine. On this machine, which isn't Windows, pip printed `Ignoring tzdata: markers 'sys_platform == \"win32\"' don't match your environment` and skipped it. Python's zoneinfo docs recommend tzdata because Windows systems don't have an IANA time zone database.",
      },
    ],
    notes: [
      "Run with Python 3.14 and pip 26.2 in a fresh virtual environment, with the versions that were current on PyPI at the time.",
      "Two lines that can't both be true stop the install: `requests==2.34.2` with `requests>=3` gave `ERROR: Cannot install requests==2.34.2 and requests>=3 because these package versions have conflicting dependencies.`",
      "A version that doesn't exist fails with `Could not find a version that satisfies the requirement requests==9.9.9`, followed by the versions that do exist.",
      "`pip uninstall requests` removed only requests: `urllib3`, `certifi` and `idna`, which came in with it, stayed installed.",
    ],
    watchOut:
      "`pip freeze > requirements.txt` writes down everything installed, not what you asked for. After installing these 4 lines, `pip freeze` listed 10 packages, each pinned with `==`, including `Pygments==2.21.0` and `mdurl==0.1.2`, which came in with rich and not from any line here. Keep the short file you wrote, and use freeze only when you want every version locked.",
  },
  {
    id: "javascript",
    fileName: "profiles.js",
    published: "2026-10-26",
    related: ["react-useeffect", "cors-error", "typescript", "json"],
    lead: "Paste JavaScript, whether it is a callback, a promise chain or an async function, and Vibe explains what runs when.",
    description:
      "Get any JavaScript snippet explained in plain English online, free. The sample loads several users at once with fetch and Promise.allSettled.",
    sampleSummary: "Loading several users at once with fetch and Promise.allSettled.",
    sample: `async function loadProfiles(ids) {
  const results = await Promise.allSettled(
    ids.map((id) =>
      fetch(\`/api/users/\${id}\`).then((res) => {
        if (!res.ok) throw new Error(\`User \${id}: HTTP \${res.status}\`);
        return res.json();
      })
    )
  );

  const profiles = [];
  const failed = [];
  results.forEach((result, i) => {
    if (result.status === "fulfilled") profiles.push(result.value);
    else failed.push({ id: ids[i], reason: result.reason.message });
  });
  return { profiles, failed };
}

console.log("before");
loadProfiles([1, 2, 3]).then(({ profiles, failed }) => {
  console.log(\`\${profiles.length} loaded, \${failed.length} failed\`);
});
console.log("after");`,
    shows: [
      {
        concept: "promises",
        text: "`fetch` returns a promise for each id, and `Promise.allSettled` waits until every one has either resolved or rejected. It never rejects itself, so one failed user doesn't lose the others.",
      },
      {
        concept: "event loop",
        text: "The script prints `before`, then `after`, and only then the count. `await` pauses `loadProfiles` and hands control back, so the last `console.log` runs while the requests are still in flight.",
      },
      {
        concept: "closures",
        text: "The arrow function inside `ids.map` closes over its own `id`, so each error message names the right user even though the requests can finish in any order.",
      },
    ],
    notes: [
      "All the requests start at once, because `map` calls `fetch` for every id before anything is awaited. To send them one at a time, `await` each one inside a `for...of` loop.",
      "`fetch` only rejects when the request itself fails, such as a network error. A 404 or a 500 still resolves, which is why the code checks `res.ok` and throws.",
      "With `Promise.all` instead, the first failure would reject the whole call and the profiles that did load would be lost.",
      "`results` keeps the same order as `ids`, which is why `ids[i]` finds the id of a failed request.",
    ],
    watchOut:
      "A relative URL like `/api/users/1` only works in a web page. In Node.js, `fetch` needs a full URL, so every request here would fail with `Failed to parse URL` and end up in `failed`.",
  },
  {
    id: "jquery",
    fileName: "products.js",
    published: "2026-11-05",
    related: ["javascript", "html", "css", "typescript"],
    lead: "Paste jQuery and Vibe explains what each `$()` selects, which element a handler runs on, and what `this` and `.closest()` point to.",
    description:
      "Paste jQuery code and get a plain English explanation, free online. The sample filters a product list as you type and removes items with a fade.",
    sampleSummary: "A jQuery script that filters a product list as you type, keeps a count of what's shown and fades out an item when its Remove button is clicked.",
    sample: `// Filter a product list as you type, and remove items with a fade.
// Load jQuery first: <script src="jquery.min.js"></script>
$(function () {
  const $items = $("#products li");

  $("#search").on("input", function () {
    const term = $(this).val().toLowerCase();
    $items.each(function () {
      const name = $(this).find(".name").text().toLowerCase();
      $(this).toggle(name.includes(term));
    });
    $("#count").text($items.filter(":visible").length + " shown");
  });

  $("#products").on("click", ".remove", function () {
    $(this).closest("li").fadeOut(200, function () {
      $(this).remove();
    });
  });
});`,
    shows: [
      {
        concept: "selectors",
        text: "`$(\"#products li\")` takes a CSS selector and returns every matching element, wrapped so jQuery methods work on all of them at once. `$(function () { ... })` waits for the page to be ready before running. `:visible` is jQuery's own addition: `document.querySelectorAll(\":visible\")` threw `':visible' is not a valid selector`.",
      },
      {
        concept: "events",
        text: "`.on(\"input\", ...)` runs on every keystroke in the search box, and inside the handler `this` is the element the handler runs for, here the search box. `.on(\"click\", \".remove\", ...)` is a delegated handler: it sits on the list and runs for any `.remove` button inside it, with `this` set to that button, so a Remove button added after the page loaded worked too.",
      },
      {
        concept: "traversal",
        text: "`.find(\".name\")` looks down inside each item, and `.closest(\"li\")` walks up from the clicked button to the item it belongs to. `.filter(\":visible\")` keeps the items still showing, which is how the count line reads `2 shown` after typing `blue`.",
      },
      {
        concept: "effects",
        text: "`.toggle(true)` shows an item and `.toggle(false)` hides it. `.fadeOut(200, ...)` fades the item over 200 ms and then runs the function, so the item was still in the list straight after the click and gone 400 ms later, once `.remove()` had run.",
      },
    ],
    notes: [
      "Run with jQuery 4.0.0 in Chromium on a list of three products: typing `blue` left `Blue mug` and `Blue plate` with `2 shown`, clearing the box brought back all three, and Remove on `Red mug` faded it out and took it off the list.",
      "The same Remove handler bound straight to the buttons with `$(\".remove\").on(\"click\", ...)` removed an original item but did nothing on a button added later, because that button didn't exist when the handler was bound.",
      "`$items` is a common naming habit, not syntax: the `$` at the start reminds you the variable holds a jQuery object, not a plain element.",
    ],
    watchOut:
      "`$items` is looked up once, when the page loads. A product added later isn't in it, so typing `blue` hid nothing new: an added `Green bowl` stayed on screen while the count still said `2 shown`. Looking the items up inside the input handler with `$(\"#products li\")` fixed both.",
  },
  {
    id: "typescript",
    fileName: "users.ts",
    published: "2026-10-26",
    related: ["javascript", "react-useeffect", "tsconfig"],
    lead: "Paste TypeScript, generics and all, and Vibe explains what the code does and what its types are telling you.",
    description:
      "Paste TypeScript and see what the code and its types mean, free online. The sample loads a user with a generic Result type, narrowing and async/await.",
    sampleSummary: "A generic Result type that a fetch helper returns instead of throwing.",
    sample: `type Result<T> = { ok: true; value: T } | { ok: false; error: string };

interface User {
  id: number;
  name: string;
  email?: string;
}

export async function getJson<T>(url: string): Promise<Result<T>> {
  try {
    const res = await fetch(url);
    if (!res.ok) return { ok: false, error: \`HTTP \${res.status}\` };
    return { ok: true, value: (await res.json()) as T };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}

export async function userLabel(id: number): Promise<string> {
  const result = await getJson<User>(\`https://example.com/users/\${id}\`);
  if (!result.ok) return \`Unknown user (\${result.error})\`;
  const { name, email } = result.value;
  return email ? \`\${name} <\${email}>\` : name;
}`,
    shows: [
      {
        concept: "generics",
        text: "`Result<T>` and `getJson<T>` work for any shape of data. `getJson<User>` fills in `T` as `User`, so `result.value` is typed as a `User`.",
      },
      {
        concept: "type narrowing",
        text: "`Result` is a union of two object types told apart by `ok`. After `if (!result.ok) return ...`, TypeScript knows only the `{ ok: true; value: T }` case is left, so reading `result.value` compiles.",
      },
      {
        concept: "async/await",
        text: "Both functions are `async`, so they return a `Promise`. `await` waits for the response, and then for its body, before the next line runs.",
      },
      {
        concept: "modules",
        text: "`export` makes the two functions importable from other files. `Result` and `User` are not exported, so they stay private to this file.",
      },
    ],
    notes: [
      "`as T` is a promise to the compiler, not a check. If the server sends a different shape, nothing fails until a later line uses a missing field. Validate data that comes from outside your code.",
      "`email?: string` means the field may be missing, so its type is `string | undefined`. The ternary in `userLabel` handles both cases.",
      "With `strict` on, a `catch` variable has the type `unknown`, so the code checks `err instanceof Error` before reading `err.message`.",
    ],
    watchOut:
      "`getJson` never throws: every failure becomes `{ ok: false }`. A caller that reads `.value` without checking `ok` first gets a compile error, which is the point of the pattern.",
  },
  {
    id: "tsconfig",
    fileName: "tsconfig.json",
    published: "2026-11-05",
    heading: "tsconfig.json files",
    related: ["typescript", "javascript", "eslint-config", "json"],
    lead: "Paste a tsconfig.json and Vibe explains what each compiler option changes, which files TypeScript checks and why `strict` suddenly finds errors.",
    description:
      "Paste a tsconfig.json and get a plain English explanation, free online. The sample builds a Node project from src/ to dist/ with strict checks on.",
    sampleSummary: "A tsconfig.json that compiles a small Node project from src/ to dist/ with strict checks, Node's own module rules, type files and source maps, and leaves test files out.",
    sample: `{
  // Compile src/ to dist/ for Node 20 and later. Run: npx tsc
  "compilerOptions": {
    "target": "ES2022",
    "module": "NodeNext",
    "moduleResolution": "NodeNext",
    "rootDir": "src",
    "outDir": "dist",
    "strict": true,
    "noUncheckedIndexedAccess": true,
    "declaration": true,
    "sourceMap": true,
    "skipLibCheck": true
  },
  "include": ["src"],
  "exclude": ["src/**/*.test.ts"]
}`,
    shows: [
      {
        concept: "compilerOptions",
        text: "`target` is the JavaScript version to write, `rootDir` and `outDir` say where the .ts files are and where the .js files go. `declaration` adds a .d.ts type file next to each .js file and `sourceMap` a .js.map, so one `npx tsc` wrote six files for two sources: `index.js`, `index.d.ts`, `index.js.map` and the same three for `prices`.",
      },
      {
        concept: "strict checks",
        text: "`strict` turns on a group of checks. One of them stopped `function double(x)` with `error TS7006: Parameter 'x' implicitly has an 'any' type.` `noUncheckedIndexedAccess` isn't part of `strict`: it treats `prices[0]` as maybe missing, so `first.toFixed(2)` failed with `'first' is possibly 'undefined'.` and passed with the option off.",
      },
      {
        concept: "modules",
        text: "`NodeNext` makes TypeScript follow Node's own rules for imports, which depend on package.json's `\"type\": \"module\"`. Under them a relative import needs its file extension, and you write `.js` even though the file on disk is .ts: `import { total } from \"./prices\"` failed with `error TS2835: Relative import paths need explicit file extensions`, and `\"./prices.js\"` worked. Without the `\"type\"` line, the same import compiled.",
      },
      {
        concept: "include and exclude",
        text: "`include` lists the files to start from and `exclude` takes some of them back out, so `npx tsc --listFilesOnly` named `src/prices.ts` and `src/index.ts` but not the test file. Patterns use `**` for any number of folders.",
      },
    ],
    notes: [
      "Run with TypeScript 5.9.3 on a two-file project: `npx tsc` finished with no errors, and `node dist/index.js` printed `total 19.75` and `cheapest 3.25`.",
      "Unlike package.json, a tsconfig.json may have `//` comments, and the compiler read this one, comment included, without complaint.",
      "`skipLibCheck` skips checking every .d.ts file, the ones in installed packages and any you write yourself (TypeScript's docs: \"Skip type checking of declaration files.\"). Builds get faster, and errors inside those files go unreported; your .ts files are still checked.",
    ],
    watchOut:
      "`exclude` only changes where TypeScript starts, not what it compiles. When `src/run-tests.ts` imported `./prices.test.js`, the test file was checked and written to `dist/` anyway, and `--listFilesOnly` listed it. To keep a file out of the build, nothing the build includes may import it.",
  },
  {
    id: "npm-scripts",
    fileName: "shop/package.json",
    published: "2026-11-05",
    heading: "npm scripts",
    related: ["package-lock", "json", "npm-error"],
    lead: "Paste the `scripts` from a package.json and Vibe explains what `npm run dev`, `npm run build` and the rest actually run, in what order, and where each command comes from.",
    description:
      "Paste npm scripts and get npm run dev, build, test and lint explained in plain English, free online. The sample is a small shop's package.json.",
    sampleSummary: "A package.json with the usual npm scripts: dev with a file watcher, start, build with a prebuild step, test, lint with ESLint, one that chains two others and one that prints package fields.",
    sample: `{
  "name": "shop",
  "version": "1.2.0",
  "private": true,
  "type": "module",
  "scripts": {
    "dev": "node --watch server.js",
    "start": "node server.js",
    "prebuild": "node clean.js",
    "build": "node build.js",
    "test": "node --test",
    "lint": "eslint .",
    "check": "npm run lint && npm test",
    "hello": "echo \\"$npm_package_name v$npm_package_version\\""
  },
  "devDependencies": {
    "eslint": "^9.39.0"
  }
}`,
    shows: [
      {
        concept: "npm run",
        text: "Each entry under `scripts` is a name and a shell command. `npm run build` runs the `build` line, and `npm run` on its own listed every script. `start` and `test` are special enough to have shortcuts: `npm start` and `npm test` work without `run`, while `npm run dev` needs it.",
      },
      {
        concept: "pre and post",
        text: "A script named `pre` plus another script's name runs first. `npm run build` printed `clean: removed dist/` from `prebuild`, then `build: wrote dist/app.js`. Each step is announced with a `>` line, such as `> shop@1.2.0 prebuild`.",
      },
      {
        concept: "local tools",
        text: "npm puts the project's own `node_modules/.bin` first on the PATH while a script runs. After `npm install` added ESLint 9.39.5, typing `eslint --version` in the terminal gave `eslint: command not found`, but `npm run lint` found it and, for a file with one stray variable, reported `'unused' is assigned a value but never used`.",
      },
      {
        concept: "chaining and exit codes",
        text: "`&&` runs the next command only if the one before it succeeded. With a lint error, `npm run check` stopped after ESLint with exit code 1 and `npm test` never ran; with the error fixed, lint passed and the test ran, exit code 0. That exit code is what CI checks.",
      },
    ],
    notes: [
      "Run with npm 11.10.1 on Node 25.7.0. Before `npm install`, `npm run lint` stopped with `eslint: command not found` and exit code 127: listing a tool in devDependencies isn't enough until it's installed.",
      "npm passes the package's fields to scripts as environment variables: `npm run hello` printed `shop v1.2.0` from `$npm_package_name` and `$npm_package_version`.",
      "`npm run nope` stopped with `npm error Missing script: \"nope\"` and pointed to `npm run` for the list.",
    ],
    watchOut:
      "Extra arguments for the script go after `--`. `npm run hello -- --loud` ran `echo ... --loud` and printed `shop v1.2.0 --loud`, but `npm test --watch` without the `--` gave the flag to npm itself: `npm warn Unknown cli config \"--watch\"`, and `node --test` ran without it.",
  },
  {
    id: "eslint-config",
    fileName: "eslint.config.js",
    published: "2026-11-05",
    heading: "ESLint config files",
    related: ["javascript", "typescript", "tsconfig", "npm-scripts"],
    lead: "Paste an eslint.config.js and Vibe explains which files each block covers, which rules it turns on and which block wins when two of them disagree.",
    description:
      "Paste an ESLint config and get it explained in plain English, free online. The sample starts from the recommended rules and splits browser and Node rules.",
    sampleSummary: "An ESLint flat config: a build folder left out, the recommended rules, browser globals and three rules for src, and Node globals for scripts.",
    sample: `// eslint.config.js: which files ESLint checks and which rules apply to them.
import js from "@eslint/js";
import globals from "globals";

export default [
  { ignores: ["dist/"] },

  js.configs.recommended,

  {
    files: ["src/**/*.js"],
    languageOptions: { globals: globals.browser },
    rules: {
      "no-unused-vars": "warn",
      eqeqeq: "error",
      "no-console": ["warn", { allow: ["error"] }],
    },
  },

  {
    files: ["scripts/**/*.js"],
    languageOptions: { globals: globals.node },
  },
];`,
    shows: [
      {
        concept: "a list of blocks",
        text: "The file exports a list, and ESLint applies every block that matches a file, in order. On a test project, `npx eslint .` reported `src/cart.js` with `4 problems (2 errors, 2 warnings)` and exited with code 1, which is what makes a CI step fail.",
      },
      {
        concept: "files and globals",
        text: "`files` limits a block to matching paths, and `globals` tells ESLint which names exist there. `document` passed in src, because `globals.browser` has it, but `process` was flagged `'process' is not defined`. The same `process` in `scripts/build.js` passed, because that block uses `globals.node`.",
      },
      {
        concept: "rules and severity",
        text: "Each rule is `\"off\"`, `\"warn\"` or `\"error\"`, and some take options after it. `no-console` with `allow: [\"error\"]` warned about `console.log` and let `console.error` through. Only errors change the exit code: warnings alone would still exit with 0.",
      },
      {
        concept: "later blocks win",
        text: "`js.configs.recommended` sets `no-unused-vars` to error, and the src block below it sets warn. Later wins: `npx eslint --print-config src/cart.js` showed `no-unused-vars` at 1, which is warn, and the unused variable was reported as a warning.",
      },
    ],
    notes: [
      "Run with ESLint 9.39.5, @eslint/js 9.39.5 and globals 17.14.0 on a test project with one file in each folder.",
      "A block with only `ignores` leaves those paths out everywhere. Asked to check `dist/bundle.js` directly, ESLint printed `File ignored because of a matching ignore pattern`.",
      "`npx eslint --fix` only changes `==` where it's safe: it turned `typeof x == \"string\"` into `===` but left `items.length == 0` as it was, for you to change.",
    ],
    watchOut:
      "`ignores` only works for every file when it's alone in its block. Adding `rules: { semi: \"error\" }` next to `ignores: [\"dist/\"]` made ESLint check dist again, and it failed on the build output with `Parsing error: Unexpected token ;`. Moving `js.configs.recommended` to the end of the list has a similar surprise: it turned `no-unused-vars` back into an error.",
  },
  {
    id: "sql",
    fileName: "report.sql",
    published: "2026-10-26",
    title: "SQL query explained, clause by clause",
    related: ["sql-joins", "supabase-rls", "prisma-schema", "sqlite"],
    lead: "Paste a SQL query and Vibe explains which rows it returns and why.",
    description:
      "Paste a SQL query and read what it returns, explained in plain English, free. The sample ranks customers by spend with a LEFT JOIN, GROUP BY and RANK().",
    sampleSummary: "Ranking customers by this year's spend with a LEFT JOIN, GROUP BY and RANK().",
    sample: `SELECT
  c.name,
  COUNT(o.id) AS orders,
  COALESCE(SUM(o.total), 0) AS spent,
  RANK() OVER (ORDER BY COALESCE(SUM(o.total), 0) DESC) AS spend_rank
FROM customers AS c
LEFT JOIN orders AS o
  ON o.customer_id = c.id
  AND o.created_at >= '2026-01-01'
GROUP BY c.id, c.name
ORDER BY spend_rank, c.name;`,
    shows: [
      {
        concept: "joins",
        text: "`LEFT JOIN` keeps every customer, including one with no matching orders. For that customer the order columns come back as `NULL`.",
      },
      {
        concept: "aggregation",
        text: "`GROUP BY` folds each customer's orders into one row. `COUNT(o.id)` counts only real orders, so a customer with none gets 0, where `COUNT(*)` would give 1.",
      },
      {
        concept: "window functions",
        text: "`RANK() OVER (...)` runs after the grouping and numbers the rows by spend without merging them. Ties share a rank and the next rank is skipped: two customers at 1 are followed by 3.",
      },
    ],
    notes: [
      "The date filter sits in the `ON` clause on purpose. Moved to `WHERE`, it would drop every customer without an order this year, and the `LEFT JOIN` would behave like an inner join.",
      "`COALESCE(SUM(o.total), 0)` turns the `NULL` sum of a customer with no orders into 0, both in the output and in the ranking.",
      "Use `DENSE_RANK()` to number ties 1, 1, 2 instead of 1, 1, 3.",
      "On a large `orders` table, an index on `orders (customer_id, created_at)` lets the database find each customer's recent orders without reading the whole table.",
      "This page is about what a query returns. A database's own `EXPLAIN` command answers a different question: it shows the plan the database will use to run the query, such as which index it reads and the order it joins the tables in.",
      "`ORDER BY spend_rank, c.name` lists the biggest spender first, and customers who share a rank in order of name.",
    ],
    watchOut:
      "Comparing `created_at` with `'2026-01-01'` works when dates are stored as a date type or as ISO text like `2026-03-01`. Text in another format, such as `03/01/2026`, compares character by character and gives wrong results.",
  },
  {
    id: "graphql",
    fileName: "query.graphql",
    published: "2026-11-05",
    related: ["javascript", "typescript", "json", "sql"],
    lead: "Paste a GraphQL query and Vibe explains what it asks the server for: which fields come back, what each variable and argument does and how a fragment fits in.",
    description:
      "Paste a GraphQL query and get it explained in plain English, free online. The sample asks an orders API for open orders, with variables and a fragment.",
    sampleSummary: "A named GraphQL query with two variables, one with a default: it asks for orders with their id, total, customer name and items, plus the signed-in user's name and email through a fragment.",
    sample: `# query.graphql: ask an orders API for exactly the fields this page shows.
query OpenOrders($status: Status = OPEN, $first: Int!) {
  orders(status: $status, first: $first) {
    id
    total
    customer {
      name
    }
    items {
      name
      qty
    }
  }
  me {
    ...UserBits
  }
}

fragment UserBits on User {
  name
  email
}`,
    shows: [
      {
        concept: "fields",
        text: "A query lists the fields it wants, and the reply has the same shape with only those fields. Run against a test schema, each order came back with just `id`, `total`, `customer.name` and `items`; asking for only `id` returned `{ \"id\": \"1001\" }` and nothing else.",
      },
      {
        concept: "variables and defaults",
        text: "`$status` and `$first` are filled in from a separate JSON object sent with the query. `Int!` means required, and `= OPEN` is a default: with only `{\"first\": 2}`, the reply held two open orders, 1001 and 1003, and skipped the shipped 1002. Sending `\"status\": \"SHIPPED\"` returned 1002.",
      },
      {
        concept: "arguments",
        text: "Values in parentheses after a field, such as `orders(status: $status, first: $first)`, are arguments the server uses to pick what to return. Here they filter by status and cap how many orders come back.",
      },
      {
        concept: "fragments",
        text: "`fragment UserBits on User` is a reusable list of fields for a `User`, and `...UserBits` pastes it in. `me` came back with `name` and `email`, as if they were written there.",
      },
    ],
    notes: [
      "Run with graphql-js 17.0.2 against a small test schema of orders, items and users, with made-up data.",
      "The server checks every field name: asking for `price` gave `Cannot query field \"price\" on type \"Order\".`",
      "A field that holds an object needs its own list of fields. `customer` on its own gave `Field \"customer\" of type \"User!\" must have a selection of subfields. Did you mean \"customer { ... }\"?`",
      "A field without `!` in the schema can come back `null`: the second customer's `email` did.",
    ],
    watchOut:
      "A required variable left out stops the whole query. Sent without `$first`, it returned no data, only `Variable \"$first\" has invalid value: Expected a value of non-null type \"Int!\" to be provided.` Enum values are case-sensitive too: `\"shipped\"` was refused with `Did you mean the enum value \"SHIPPED\"?`",
  },
  {
    id: "git-log",
    fileName: "git-log.txt",
    sampleIsOutput: true,
    published: "2026-11-05",
    heading: "git log output",
    related: ["git-diff", "git-rebase", "gitignore"],
    lead: "Paste what `git log` printed and Vibe explains each commit, what the `Merge:` line and `(HEAD -> main)` mean and how to read the `--graph` lines.",
    description:
      "Paste git log output and get a plain English explanation, free online. The sample is a small shop repo's log: commits, a merged branch, a tag and the graph.",
    sampleSummary: "The output of `git log -2` and `git log --oneline --graph --decorate --all` for a small repo: two people's commits, a branch merged back into main and a release tag.",
    sample: `$ git log -2
commit 6dd93ddd5276a4e1a8ee3c3af46db31f8057a267
Merge: b0b26af 6788b88
Author: Sam Lee <sam@example.com>
Date:   Wed Nov 4 08:30:00 2026 +0000

    Merge branch 'discount'

commit b0b26af6fdabbfa40bd89bb0cfc9e995afcdfd8c
Author: Sam Lee <sam@example.com>
Date:   Tue Nov 3 16:05:00 2026 +0000

    Say how to run it

$ git log --oneline --graph --decorate --all
*   6dd93dd (HEAD -> main, tag: v1.0) Merge branch 'discount'
|\\
| * 6788b88 (discount) Let total take a discount
* | b0b26af Say how to run it
|/
* 0626e29 Add cart total
* b5aaded Start the shop`,
    shows: [
      {
        concept: "commits",
        text: "Each entry is one commit, newest first: its full hash, who wrote it, when, and the message. `--oneline` keeps only a short hash and the first line, so `6dd93ddd5276...` became `6dd93dd`. `git log -1 --format='%h %an %ad %s' --date=short` printed `6dd93dd Sam Lee 2026-11-04 Merge branch 'discount'`.",
      },
      {
        concept: "merges",
        text: "A merge commit has two parents, and the `Merge:` line lists them: `b0b26af` is the commit main was on, and `6788b88` is the branch's last commit. `HEAD^1` named `Say how to run it` and `HEAD^2` named `Let total take a discount`.",
      },
      {
        concept: "the graph",
        text: "In `--graph`, each `*` is a commit and the lines show history splitting and joining: `|/` is where `discount` branched off after `Add cart total`, and `|\\` is where the merge brought it back. `--decorate` adds the names that point at a commit: `HEAD -> main` is the branch you're on, `tag: v1.0` a tag and `(discount)` the branch.",
      },
      {
        concept: "filtering",
        text: "`git log --author=Ana` listed only `Let total take a discount`, and `git log -- cart.js` only the 2 commits that changed that file. `git log discount..main` lists what main has that discount doesn't: the merge and `Say how to run it`. `main..discount` printed nothing, because the branch is fully merged.",
      },
    ],
    notes: [
      "Made with git 2.55.0 in a test repo with fixed names and dates, so the same commands give the same hashes. The graph's `|\\` and `|/` lines end in spaces in git's output; they're trimmed here.",
      "`git log -p` adds each commit's diff, and `--stat` a summary: for Ana's commit, `cart.js | 4 ++--` and `1 file changed, 2 insertions(+), 2 deletions(-)`.",
      "A long log opens in a pager, `less` unless you set another, so it can look stuck: press `q` to get back to the prompt.",
    ],
    watchOut:
      "A plain `git log` sorts every merged branch's commits into one list by date, so it isn't the order work landed on main: `git log --oneline` listed the merge, `Say how to run it`, then Ana's `Let total take a discount` from the branch, then `Add cart total`. `git log --first-parent` follows only main's side of each merge and listed 4 commits, the merge, `Say how to run it`, `Add cart total` and `Start the shop`, without Ana's.",
  },
  {
    id: "bash",
    fileName: "top-errors.sh",
    published: "2026-10-26",
    related: ["bashrc", "find", "grep", "sed"],
    lead: "Paste a shell script or a one-liner and Vibe explains what it does before you run it.",
    description:
      "Find out what a shell script does before you run it: paste it here, free. The sample finds the most common errors in a folder of logs with one pipeline.",
    sampleSummary: "A script that finds the 10 most common errors in a folder of logs.",
    sample: `#!/usr/bin/env bash
set -euo pipefail

log_dir="\${1:-/var/log/myapp}"
report="errors-$(date +%F).txt"

if [[ ! -d "$log_dir" ]]; then
  echo "No such directory: $log_dir" >&2
  exit 1
fi

grep -h "ERROR" "$log_dir"/*.log \\
  | cut -d' ' -f3- \\
  | sort \\
  | uniq -c \\
  | sort -rn \\
  | head -n 10 > "$report"

echo "Top errors written to $report"`,
    shows: [
      {
        concept: "pipes",
        text: "Each `|` sends one command's output into the next: `grep` keeps the error lines, `cut` drops the date and time, `sort | uniq -c` counts repeats, `sort -rn` puts the biggest count first and `head` keeps 10.",
      },
      {
        concept: "redirection",
        text: "`> \"$report\"` writes the result to a file instead of the screen. `>&2` sends the error message to standard error, so it still shows when the normal output is redirected.",
      },
      {
        concept: "variables",
        text: "`${1:-/var/log/myapp}` uses the first argument, or that folder when none is given. `$(date +%F)` runs `date` and puts its output, such as `2026-10-25`, into the file name.",
      },
      {
        concept: "exit codes",
        text: "`exit 1` tells whatever ran the script that it failed. `set -e` stops at the first failing command, `-u` treats unset variables as errors and `-o pipefail` makes a pipeline fail when any part of it fails.",
      },
    ],
    notes: [
      "The quotes in `\"$log_dir\"` keep a folder name with spaces as one argument. `*.log` stays outside the quotes so the shell can expand it into file names.",
      "`cut -d' ' -f3-` assumes every line starts with a date and a time separated by spaces. Logs in another format need a different field number.",
      "If the folder has no `.log` files, the pattern stays as the literal text `*.log`, `grep` can't open it and the script stops with exit code 2.",
    ],
    watchOut:
      "If no line contains `ERROR`, `grep` exits with 1, `pipefail` fails the pipeline and `set -e` ends the script before the last `echo`, leaving an empty report. Add `|| true` after the pipeline if no errors is a normal result.",
  },
  {
    id: "powershell",
    fileName: "Clear-OldLogs.ps1",
    published: "2026-11-05",
    related: ["bash", "csharp", "curl", "json"],
    lead: "Paste a PowerShell script and Vibe explains what each cmdlet in the pipeline passes along, what `$_` holds and what `-WhatIf` would change before anything runs.",
    description:
      "Paste a PowerShell script and get a plain English explanation, free online. The sample finds old log files, previews the delete with -WhatIf and sizes them.",
    sampleSummary: "A PowerShell script that finds .log files older than a number of days, deletes them with WhatIf support and prints a size report.",
    sample: `# Delete .log files older than -Days in a folder and its subfolders.
# Run: ./Clear-OldLogs.ps1 -Path ./logs -Days 30 -WhatIf
[CmdletBinding(SupportsShouldProcess)]
param(
    [Parameter(Mandatory)]
    [string]$Path,
    [int]$Days = 30
)

$cutoff = (Get-Date).AddDays(-$Days)

$old = Get-ChildItem -Path $Path -Filter *.log -Recurse -File |
    Where-Object { $_.LastWriteTime -lt $cutoff } |
    Sort-Object Length -Descending

foreach ($file in $old) {
    if ($PSCmdlet.ShouldProcess($file.FullName, "Delete")) {
        Remove-Item -LiteralPath $file.FullName
    }
}

$old | Select-Object Name, @{ Name = "SizeKB"; Expression = { [math]::Round($_.Length / 1KB, 1) } }
"{0} files, {1:N1} KB" -f $old.Count, (($old | Measure-Object Length -Sum).Sum / 1KB)`,
    shows: [
      {
        concept: "cmdlets and the pipeline",
        text: "`Get-ChildItem` lists the files, `|` hands each one to `Where-Object`, which keeps the ones that pass its test, and `Sort-Object Length -Descending` puts the biggest first. `-Filter *.log` and `-File` narrow the list before anything reaches the pipeline, so `notes.txt` and the folders never show up.",
      },
      {
        concept: "objects and properties",
        text: "The pipeline passes file objects, not lines of text. Inside `{ ... }`, `$_` is the current file, so `$_.LastWriteTime` and `$_.Length` are its date and size, with no text to cut apart. `@{ Name = \"SizeKB\"; Expression = { ... } }` adds a column worked out for each file, and `1KB` is PowerShell's own constant for 1,024.",
      },
      {
        concept: "parameters",
        text: "`param()` declares what the script takes. `[Parameter(Mandatory)]` made a run with no `-Path` stop with `missing mandatory parameters: Path`, `[int]` made `-Days abc` stop with `Cannot convert value \"abc\" to type \"System.Int32\"`, and `= 30` is the default when `-Days` is left out.",
      },
      {
        concept: "WhatIf and ShouldProcess",
        text: "`[CmdletBinding(SupportsShouldProcess)]` gives the script a `-WhatIf` switch. `$PSCmdlet.ShouldProcess(...)` returns false under `-WhatIf` and prints the change instead, so the run printed `What if: Performing the operation \"Delete\" on target ...` for each old log and deleted nothing.",
      },
    ],
    notes: [
      "Run with PowerShell 7.6.9 on four test files, two .log files from 20 September, one from 4 November and a .txt, with `-Days 30 -WhatIf` on 5 November: it listed the two September logs, printed `2 files, 250.0 KB` and left all four files in place.",
      "The same run without `-WhatIf`, on a copy of the folder, deleted exactly those two logs and kept `notes.txt` and the November log.",
      "With one old file the summary read `1 files, 2.0 KB`, and with none `0 files, 0.0 KB`. `.Count` works on a single result and on an empty one in PowerShell 7, so the line never breaks.",
    ],
    watchOut:
      "Use `-LiteralPath` for file names you didn't type. In a file called `app[1].log`, `-Path` reads `[1]` as a wildcard: `Remove-Item -Path` matched nothing, deleted nothing and still reported success, while `-LiteralPath` removed the file.",
  },
  {
    id: "curl",
    fileName: "check-orders.sh",
    published: "2026-11-05",
    heading: "curl commands",
    title: "curl command explained, flag by flag",
    related: ["http-headers", "cors-error", "bash"],
    lead: "Paste a curl command and Vibe explains what each flag does: what gets sent, which headers go with it, and what curl does with the reply.",
    description:
      "Paste curl commands and get every flag explained in plain English, free online. The sample reads, creates and deletes orders on an API and follows a redirect.",
    sampleSummary: "A shell script with four curl calls to an orders API: a quiet GET that fails on errors, a JSON POST with a bearer token, a redirect saved to a file with its status code, and a DELETE that prints the response headers.",
    sample: `#!/bin/sh
# Talk to an orders API from the terminal: read, create, follow a redirect.
API="\${API:-http://localhost:8080}"

# GET: -s hides the progress bar, -f fails on HTTP errors (4xx, 5xx).
curl -sf "$API/api/orders?status=open"

# POST JSON: --json sets the body and the JSON headers in one flag.
curl -sf --json '{"item":"mug","qty":2}' \\
  -H "Authorization: Bearer $ORDERS_TOKEN" \\
  "$API/api/orders"

# -L follows redirects; -o saves the reply; -w prints the status code.
curl -sL -o orders.json -w "%{http_code}\\n" "$API/old"

# -X sets the method; -i prints the response headers above the body.
curl -si -X DELETE "$API/api/orders/42"`,
    shows: [
      {
        concept: "-s and -f",
        text: "`-s` hides the progress bar, and `-f` makes an HTTP error count as a failure. Against a page that answers 404, `curl -sf` printed nothing and exited with code 22, so a script can stop there. Without `-f`, curl printed the error page, `{\"error\":\"not found\"}`, and exited with 0 as if it had worked.",
      },
      {
        concept: "--json and -H",
        text: "`--json` sends its text as the body and adds the JSON headers: the test server saw a POST with `Content-Type: application/json`, `Accept: application/json` and the body `{\"item\":\"mug\",\"qty\":2}`. Each `-H` adds a header, and the server saw `Authorization: Bearer` followed by the token from `$ORDERS_TOKEN`.",
      },
      {
        concept: "-L, -o and -w",
        text: "`/old` answers with a 301 redirect. Without `-L`, `-w \"%{http_code}\"` printed `301`. With `-L`, curl followed it to `/api/orders`, saved that reply in orders.json and printed `200`.",
      },
      {
        concept: "-X and -i",
        text: "`-X DELETE` changes the method, and the server saw `DELETE /api/orders/42`. `-i` put the response headers above the body: `HTTP/1.0 200 OK`, the `Content-Type` and the `Content-Length`.",
      },
    ],
    notes: [
      "Run with curl 8.21 against a test server on this machine that sends back what it received: no request left the machine.",
      "`-d` also sends a body, but as form data: with `-d '{\"item\":\"mug\"}'` the server saw `Content-Type: application/x-www-form-urlencoded`, not JSON. Adding `-H \"Content-Type: application/json\"` changed that, or use `--json`.",
      "`-s` also hides curl's own error message. With `-sS`, a 404 still printed `curl: (22) The requested URL returned error: 404`.",
      "Single quotes stop the shell from filling in a variable: with `-H 'Authorization: Bearer $ORDERS_TOKEN'`, the server got the words `$ORDERS_TOKEN` instead of the token.",
    ],
    watchOut:
      "Quote any URL with `&` in it. Unquoted, `curl -s http://localhost:8080/api/orders?status=open&limit=5` was split by the shell at the `&`: curl ran in the background and the server saw only `/api/orders?status=open`, with `limit=5` gone.",
  },
  {
    id: "bashrc",
    fileName: ".bashrc",
    published: "2026-11-05",
    heading: ".bashrc files",
    related: ["zshrc", "bash", "fish", "env"],
    lead: "Paste a .bashrc and Vibe explains what each line sets up for a new terminal: aliases, functions, `PATH`, history and what `PS1` puts in your prompt.",
    description:
      "Paste a .bashrc and get a plain English explanation, free online. The sample sets up history, PATH, two aliases, a function and a prompt with the git branch.",
    sampleSummary: "A personal .bashrc: an interactive-only guard, history settings, your own folder first on PATH, two aliases, a make-and-enter folder function and a prompt that shows the git branch.",
    sample: `# ~/.bashrc: read by every new interactive bash shell.
# Scripts and other non-interactive shells stop here.
[[ $- != *i* ]] && return

# History: more lines, no repeats, added to the file instead of overwriting it
HISTSIZE=5000
HISTCONTROL=ignoredups:erasedups
shopt -s histappend

# My own tools first, then the system's
export PATH="$HOME/bin:$PATH"
export EDITOR=nano

# Shortcuts
alias ll='ls -lah'
alias gs='git status --short'

# Make a folder and go into it: mkcd projects/new-app
mkcd() { mkdir -p "$1" && cd "$1"; }

# Prompt: user@host:folder, plus the git branch when there is one
PS1='\\u@\\h:\\w$(git branch --show-current 2>/dev/null | sed "s/.*/ (&)/")\\$ '`,
    shows: [
      {
        concept: "interactive shells",
        text: "bash reads ~/.bashrc each time it starts an interactive shell, the kind you type into. `$-` holds the shell's options and has an `i` only when it's interactive, so a script that ran `source ~/.bashrc` stopped at that line: its next line still ran, but `type ll` said `ll: not found`.",
      },
      {
        concept: "variables and PATH",
        text: "`export` hands a variable on to every program the shell starts, while `HISTSIZE` and `HISTCONTROL` are settings for bash itself. `PATH` is the list of folders searched for a command, in order, so with `$HOME/bin` put first, `command -v hello` found the `hello` script in ~/bin.",
      },
      {
        concept: "aliases and functions",
        text: "An alias swaps a short word for a longer command: `type ll` reported that `ll` is aliased to `ls -lah`. A function can take arguments, which an alias can't: `mkcd a/b` made both folders and moved into them, so `pwd` printed `~/a/b`.",
      },
      {
        concept: "the prompt",
        text: "`PS1` is the prompt. `\\u`, `\\h` and `\\w` stand for your user name, the computer's name and the current folder, and `$(...)` runs a command each time the prompt is drawn. In a repo on the `feature/login` branch, the prompt ended in `~/proj (feature/login)$`.",
      },
    ],
    notes: [
      "Run with GNU bash 5.3.15 on a test home folder, so nothing touched a real ~/.bashrc. Changes reach new terminals; in an open one, `source ~/.bashrc` reads the file again.",
      "Aliases are for typing, not for scripts: a script that defined `alias ll=\"ls -lah\"` and then ran `ll` stopped with `ll: command not found`. Write a function when a script needs the shortcut.",
      "The bash manual on the history lines: `erasedups` \"causes all previous lines matching the current line to be removed from the history list before that line is saved\", and with `histappend` \"the history list is appended to the file named by the value of the HISTFILE variable when the shell exits, rather than overwriting the file.\"",
    ],
    watchOut:
      "A login shell doesn't read ~/.bashrc. Started as `bash -l`, `type ll` printed `ll: not found`, because a login shell reads ~/.bash_profile instead. With `[ -f ~/.bashrc ] && . ~/.bashrc` in ~/.bash_profile, the same login shell had the alias.",
  },
  {
    id: "chmod",
    fileName: "set-permissions.sh",
    published: "2026-11-05",
    heading: "chmod commands",
    title: "chmod 755, 644 and 777 explained",
    related: ["bash", "find", "ssh-config", "rsync"],
    lead: "Paste chmod commands and Vibe explains what each number or letter code allows: who can read, change or run each file, and what `755`, `644` and `777` really mean.",
    description:
      "Paste chmod commands and get the numbers explained in plain English, free online. The sample sets permissions for a web app with 755, 644, 600 and u+x.",
    sampleSummary: "A shell script that sets permissions before a deploy: numeric modes for a script, a config file, a secrets file and a private folder, then letter modes that add or remove one permission.",
    sample: `#!/bin/sh
# Set file permissions for a small web app before deploying it.
# Each digit is owner, group, everyone else: read = 4, write = 2, run = 1.

chmod 755 bin/deploy.sh         # owner: read, write, run; others: read, run
chmod 644 config/app.json       # owner: read, write; others: read only
chmod 600 config/secrets.env    # owner only: read and write
chmod 700 private               # only the owner can open this folder

chmod u+x bin/start.sh          # add run for the owner, change nothing else
chmod go-w shared/notes.txt     # take write away from group and others
chmod -R a+rX public            # everyone reads; X adds run to folders only

ls -l bin config`,
    shows: [
      {
        concept: "the three digits",
        text: "Each digit is a sum: read 4, write 2, run 1. The first digit is the file's owner, the second its group and the third everyone else. So 7 is 4+2+1, all three; 5 is read and run; 4 is read only; 0 is nothing. After the script, `ls -l` showed `-rwxr-xr-x` for deploy.sh (755) and `-rw-------` for secrets.env (600).",
      },
      {
        concept: "letter modes",
        text: "Letters change one thing and leave the rest: `u` is the owner, `g` the group, `o` others and `a` all three, with `+` to add and `-` to take away. `chmod u+x` turned start.sh from 644 into 744, `-rwxr--r--`, and `chmod go-w` turned notes.txt from 666 into 644.",
      },
      {
        concept: "folders",
        text: "On a folder, read lets you list the names in it, and run lets you go inside and open what's there. Capital `X` adds run only to folders, and to files that already have it: `chmod -R a+rX public` turned a 700 folder into 755 and a 600 page into 644, with no run bit on the page.",
      },
      {
        concept: "running scripts",
        text: "A script needs the run bit to start as `./run.sh`. At 644, `./run.sh` stopped with `Permission denied`; `sh run.sh` still ran it, because then `sh` is the program being run and only reads the file. After `chmod u+x run.sh` it started directly.",
      },
    ],
    notes: [
      "Run with chmod from GNU coreutils 9.11 as a normal user, in a test folder, with umask 022: new files came out 644 and new folders 755.",
      "`chmod 777` gives everyone read, write and run: `ls -l` showed `-rwxrwxrwx`. Any account on the machine can then change the file, so it's rarely the fix it looks like.",
      "750 is `-rwxr-x---`: the owner does everything, the group can read and run, and everyone else gets nothing.",
    ],
    watchOut:
      "`chmod -R 644` on a folder locks you out of it, because it takes the run bit off folders too. `chmod -R 644 site` printed `chmod: cannot access 'site/img': Permission denied` partway through, and afterwards `cd site/img` and reading `site/img/a.txt` were refused. `chmod -R u=rwX,go=rX site` put it right: 755 for both folders and 644 for the file.",
  },
  {
    id: "find",
    fileName: "clean-project.sh",
    published: "2026-11-05",
    heading: "Unix find commands",
    related: ["xargs", "tar", "grep"],
    lead: "Paste find commands and Vibe explains what each test picks out, which folders are skipped and what happens to every file that matches.",
    description:
      "Paste find commands and get them explained in plain English, free online. The sample looks through a project for logs, big files and recent changes.",
    sampleSummary: "A shell script with six find commands for a project cleanup: .log files, node_modules folders, files over 1 MB, files changed this week outside .git, line counts for .js files and deleting empty folders.",
    sample: `#!/bin/sh
# Find files in a project folder before a cleanup.

# Every .log file anywhere under the project.
find . -name "*.log"

# Only folders called node_modules, without looking inside them.
find . -type d -name node_modules -prune

# Files bigger than 1 MB.
find . -type f -size +1M

# Files changed in the last 7 days, skipping .git.
find . -path ./.git -prune -o -type f -mtime -7 -print

# Count the lines in every .js file outside node_modules.
find . -name "*.js" -not -path "*/node_modules/*" -exec wc -l {} +

# Delete empty folders.
find . -type d -empty -delete`,
    shows: [
      {
        concept: "start folder and tests",
        text: "`find .` walks the current folder and everything below it, and each test after it narrows the list. `-name \"*.log\"` matched by file name and found `./debug.log` and `./logs/app.log` on a test project. `-type d` means folders and `-type f` means files.",
      },
      {
        concept: "-prune",
        text: "`-prune` stops find from going into a folder it matched. The second command printed `./node_modules` and `./web/node_modules` and nothing from inside them. In the fourth, `-path ./.git -prune -o ...` skips `.git` and checks everything else.",
      },
      {
        concept: "-size and -mtime",
        text: "`-size +1M` means bigger than 1 MB and found the 2 MB `logs/big.bin`. `-mtime -7` means changed less than 7 days ago: it printed `logs/big.bin` and `src/app.js`, and skipped files last changed 20 and 30 days ago.",
      },
      {
        concept: "-exec and -delete",
        text: "`-exec wc -l {} +` runs a command on the matches, with `{}` standing for the file names; the `+` hands them over in one go, so `wc` printed one line per file and a `3 total`. The node_modules files were left out by `-not -path`. `-delete` removes what matched: it removed both empty folders under `tmp`, and then `tmp` too, once it was empty.",
      },
    ],
    notes: [
      "Run with GNU find 4.11 on a test project with code, logs, node_modules folders, a .git folder and empty folders.",
      "Quote patterns like `\"*.log\"`. Unquoted, the shell filled in the .log files in the current folder first, and find stopped with `find: paths must precede expression`, naming one of those files, and asked about a possible unquoted pattern after `-name`.",
      "Run a find without `-delete` first and read the list. Nothing asks before `-delete` removes a file.",
    ],
    watchOut:
      "`-o` means or, and an action such as `-print` only belongs to the test right before it. `find . -name \"*.log\" -o -name \"*.bin\" -print` printed only `./logs/big.bin`. With parentheses, `find . \\( -name \"*.log\" -o -name \"*.bin\" \\) -print` printed all four matches.",
  },
  {
    id: "c",
    fileName: "players.c",
    published: "2026-10-26",
    related: ["cpp", "make", "assembly", "segmentation-fault"],
    lead: "Paste C and get its pointers, structs and memory explained in plain English before you compile.",
    description:
      "Paste C code and get pointers and memory explained in plain English, free. The sample builds an array of structs on the heap with calloc and frees it.",
    sampleSummary: "An array of structs allocated with calloc, filled in, used and freed.",
    sample: `#include <stdio.h>
#include <stdlib.h>
typedef struct {
    char name[16];
    int score;
} Player;

Player *make_players(size_t count) {
    Player *players = calloc(count, sizeof *players);
    if (players == NULL) return NULL;
    for (size_t i = 0; i < count; i++) {
        snprintf(players[i].name, sizeof players[i].name, "player%zu", i + 1);
        players[i].score = 0;
    }
    return players;
}

int main(void) {
    Player *team = make_players(3);
    if (team == NULL) return 1;
    team[1].score += 10;
    printf("%s has %d points\\n", team[1].name, team[1].score);
    free(team);
    return 0;
}`,
    shows: [
      {
        concept: "structs",
        text: "`typedef struct { ... } Player;` defines a record with a 16-byte name and an `int` score, and lets you write `Player` instead of a full `struct` type.",
      },
      {
        concept: "manual memory",
        text: "`calloc` reserves room for `count` players on the heap, and `free(team)` gives it back. Nothing frees it for you.",
      },
      {
        concept: "pointers",
        text: "`make_players` returns a `Player *`, the address of the first player. `team[1]` is the second player, the same as `*(team + 1)`.",
      },
      {
        concept: "the stack",
        text: "`team` and `players` are local variables on the stack, but the players they point to live on the heap. That is why the players still exist after `make_players` returns.",
      },
    ],
    notes: [
      "`sizeof *players` asks for the size of whatever `players` points to, so the line stays correct if its type changes.",
      "`calloc` returns `NULL` when it can't allocate, including when `count` times the size of a player is too big for a `size_t`. Both functions check for that before touching the memory.",
      "`snprintf` with `sizeof players[i].name` never writes past the 16-byte array. A longer name is cut short instead of overflowing into `score`.",
    ],
    watchOut:
      "After `free(team)`, `team` still holds the old address. Using it again, or calling `free` on it twice, is undefined behavior. Setting `team = NULL` right after freeing makes that mistake easier to catch.",
  },
  {
    id: "cpp",
    fileName: "documents.cpp",
    published: "2026-10-26",
    related: ["c", "make", "rust", "assembly"],
    lead: "Paste modern C++ and Vibe explains the templates, smart pointers and object lifetimes in it.",
    description:
      "Get C++ explained in plain English online, free. The sample shows a function template, RAII with a destructor and moving a unique_ptr.",
    sampleSummary: "A function template, a class with a destructor and a unique_ptr that changes owner.",
    sample: `#include <iostream>
#include <memory>
#include <string>
#include <vector>
template <typename T>
T largest(const std::vector<T>& items) {
    T best = items.at(0);
    for (const T& item : items)
        if (item > best) best = item;
    return best;
}

struct Document {
    std::string title;
    explicit Document(std::string t) : title(std::move(t)) {}
    ~Document() { std::cout << "closing " << title << '\\n'; }
};

int main() {
    std::vector<std::unique_ptr<Document>> open;
    open.push_back(std::make_unique<Document>("notes.txt"));
    std::unique_ptr<Document> current = std::move(open.front());
    std::cout << largest(std::vector<int>{3, 9, 4}) << '\\n';
    std::cout << std::boolalpha << (open.front() == nullptr) << ' ' << current->title << '\\n';
}`,
    shows: [
      {
        concept: "templates",
        text: "`largest` is written once for any `T` that can be copied and compared with `>`. `largest(std::vector<int>{3, 9, 4})` makes the compiler generate an `int` version, which returns 9.",
      },
      {
        concept: "RAII",
        text: "`Document` prints `closing` in its destructor. The destructor runs on its own when the `unique_ptr` that owns the document is destroyed at the end of `main`, so cleanup can't be forgotten.",
      },
      {
        concept: "move semantics",
        text: "`std::move(open.front())` hands ownership to `current`. The pointer left in the vector is now null, so the last line prints `true notes.txt`.",
      },
      {
        concept: "pointers",
        text: "`std::unique_ptr` is a pointer that owns its object: one owner at a time, deleted automatically, and it can be moved but not copied.",
      },
    ],
    notes: [
      "`items.at(0)` throws `std::out_of_range` on an empty vector, where `items[0]` would be undefined behavior.",
      "`explicit` stops a plain `std::string` from turning into a `Document` by accident, for example when passed to a function that takes a `Document`.",
      "The vector still holds one element after the move. It is an empty `unique_ptr`, and dereferencing it is undefined behavior.",
    ],
    watchOut:
      "`closing notes.txt` prints once, after everything else. The document is destroyed exactly once, by whichever `unique_ptr` owns it when `main` ends, here `current`.",
  },
  {
    id: "swift",
    fileName: "Todos.swift",
    published: "2026-10-26",
    related: ["kotlin", "dart", "rust", "cpp"],
    lead: "Paste Swift from an app or a playground and Vibe explains what it does, optionals included.",
    description:
      "Paste Swift and get a plain English explanation, free online. The sample filters a to-do list with a protocol, an optional due date and closures.",
    sampleSummary: "A to-do list with a protocol, an optional due date, closures and a key path.",
    sample: `protocol Describable {
    var summary: String { get }
}

struct Todo: Describable {
    let title: String
    let due: String?
    let minutes: Int
    var summary: String {
        let when = due.map { ", due \\($0)" } ?? ""
        return "\\(title) (\\(minutes) min)\\(when)"
    }
}

let todos = [
    Todo(title: "Write report", due: "Friday", minutes: 90),
    Todo(title: "Water plants", due: nil, minutes: 5),
    Todo(title: "Plan trip", due: nil, minutes: 45),
]

let quick = todos.filter { $0.minutes <= 30 }.map(\\.title)
if let undated = todos.first(where: { $0.due == nil }) {
    print(undated.summary)
}
print(quick)`,
    shows: [
      {
        concept: "optionals",
        text: "`due: String?` holds either a string or `nil`. `due.map { ... }` runs the closure only when there is a value, and `?? \"\"` supplies the fallback when there isn't.",
      },
      {
        concept: "protocols",
        text: "`Describable` requires a readable `summary`. `Todo` meets it with a computed property, so any code that takes a `Describable` can use a `Todo`.",
      },
      {
        concept: "closures",
        text: "`{ $0.minutes <= 30 }` is a closure, and `$0` is its first argument. `map(\\.title)` passes a key path, a shorthand for `{ $0.title }`.",
      },
    ],
    notes: [
      "Structs get a memberwise initializer for free. That is where `Todo(title:due:minutes:)` comes from.",
      "`if let undated = ...` unwraps the optional that `first(where:)` returns, so the body only runs when an undated to-do exists. Here it prints `Water plants (5 min)`.",
      "`quick` is `[\"Water plants\"]`, the only to-do that takes 30 minutes or less.",
    ],
    watchOut:
      "`first(where:)` stops at the first match. `Plan trip` has no due date either but is never printed. Use `filter` to get all of them.",
  },
  {
    id: "ruby",
    fileName: "member.rb",
    published: "2026-10-26",
    related: ["python", "perl", "lua", "yaml"],
    lead: "Paste Ruby and Vibe explains the blocks, symbols and mixins that keep it so short.",
    description:
      "Paste Ruby and get blocks, symbols and mixins explained in plain English, free. The sample mixes modules into a class and sorts members with the <=> operator.",
    sampleSummary: "A class that mixes in a module and Comparable, then sorts and filters with blocks.",
    sample: `module Greeting
  def greet
    "Hi, I'm #{name}"
  end
end

class Member
  include Greeting
  include Comparable
  attr_reader :name, :points

  def initialize(name, points)
    @name = name
    @points = points
  end

  def <=>(other)
    points <=> other.points
  end
end

members = [Member.new("Ana", 40), Member.new("Ben", 75), Member.new("Cy", 12)]
puts members.max.greet
puts members.select { |m| m.points > 20 }.map(&:name).join(", ")
puts members.sort.map(&:name).inspect`,
    shows: [
      {
        concept: "mixins",
        text: "`include Greeting` adds `greet` to every `Member`. `include Comparable` adds comparison methods such as `<`, `>`, `==` and `between?`, all built on the `<=>` method the class defines.",
      },
      {
        concept: "blocks",
        text: "`{ |m| m.points > 20 }` is a block passed to `select`, which keeps the members the block returns true for.",
      },
      {
        concept: "symbols",
        text: "`:name` and `:points` are symbols. `map(&:name)` turns the symbol into a block that calls `name` on each member.",
      },
      {
        concept: "metaprogramming",
        text: "`attr_reader :name, :points` writes the two reader methods for you when the class is defined, so `points` works without a `def points`.",
      },
    ],
    notes: [
      "`<=>` returns -1, 0 or 1. `max` and `sort` only need that method, so the script prints `Hi, I'm Ben`, then `Ana, Ben`, then `[\"Cy\", \"Ana\", \"Ben\"]`.",
      "`greet` calls `name` without `self.`, because a method from a module runs on the object it was mixed into.",
    ],
    watchOut:
      "`Comparable` also defines `==` from `<=>`, so two different members with the same points count as equal: `Member.new(\"Al\", 5) == Member.new(\"Bo\", 5)` is `true`.",
  },
  {
    id: "sqlite",
    fileName: "shop.sql",
    published: "2026-11-05",
    related: ["sql", "sql-joins", "prisma-schema"],
    lead: "Paste a SQLite schema or query and Vibe explains each table, constraint and join, and where SQLite behaves differently from other databases.",
    description:
      "Paste SQLite code and get a plain English explanation, free online. The sample creates two tables with keys and checks, adds an index and runs a report.",
    sampleSummary: "A SQLite script for a small shop: customers and orders tables with a foreign key, a CHECK and a default date, an index, a few rows and a spending report per customer.",
    sample: `-- A small shop database. Run: sqlite3 shop.db < shop.sql
PRAGMA foreign_keys = ON;

CREATE TABLE customers (
  id    INTEGER PRIMARY KEY,
  email TEXT NOT NULL UNIQUE
);

CREATE TABLE orders (
  id          INTEGER PRIMARY KEY,
  customer_id INTEGER NOT NULL REFERENCES customers(id),
  total       REAL NOT NULL CHECK (total >= 0),
  placed_at   TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX orders_by_customer ON orders(customer_id);

INSERT INTO customers (email) VALUES ('ana@example.com'), ('sam@example.com');
INSERT INTO orders (customer_id, total) VALUES (1, 12.50), (1, 48.00), (2, 9.99);

SELECT c.email, count(o.id) AS orders, round(sum(o.total), 2) AS spent
FROM customers c
LEFT JOIN orders o ON o.customer_id = c.id
GROUP BY c.id
ORDER BY spent DESC;`,
    shows: [
      {
        concept: "tables and keys",
        text: "`INTEGER PRIMARY KEY` makes `id` the row's own number, filled in when you leave it out: the two customers got 1 and 2. `REFERENCES customers(id)` says each order belongs to a customer, and `UNIQUE` refuses a second row with the same email: `UNIQUE constraint failed: customers.email`.",
      },
      {
        concept: "constraints",
        text: "`CHECK (total >= 0)` is tested on every insert and update, so a total of -3 stopped with `CHECK constraint failed: total >= 0`. `DEFAULT (datetime('now'))` fills in `placed_at` when an insert leaves it out, as text in UTC: `2026-11-05 18:38:24`, the same second `date -u` showed.",
      },
      {
        concept: "joins and grouping",
        text: "`LEFT JOIN` keeps every customer, even one with no orders, and `GROUP BY c.id` folds each customer's orders into one row. Run with `sqlite3 -header -column`, the report showed `ana@example.com` with 2 orders and 60.5 spent, then `sam@example.com` with 1 and 9.99.",
      },
      {
        concept: "indexes",
        text: "`orders_by_customer` lets SQLite go straight to one customer's orders. `EXPLAIN QUERY PLAN` for `WHERE customer_id = 1` said `SEARCH orders USING INDEX orders_by_customer (customer_id=?)`; for `WHERE total > 10`, which has no index, it said `SCAN orders`, every row.",
      },
    ],
    notes: [
      "Run with the sqlite3 command-line tool, SQLite 3.53.4, on a new shop.db. Every error quoted here is that tool's own message.",
      "`PRAGMA foreign_keys = ON` lasts only for that connection. In a new `sqlite3 shop.db` session, `PRAGMA foreign_keys` printed 0 and an order for customer 99, who doesn't exist, was saved. With the pragma on, the same insert stopped with `FOREIGN KEY constraint failed`.",
      "Column types are loose unless you ask otherwise: `total` is `REAL`, yet inserting `'lots'` was stored as text, and `typeof(total)` said `text`. The text `'7.25'` was turned into the number 7.25. In a table declared `STRICT`, `'lots'` was refused with `cannot store TEXT value in REAL column t.total`.",
    ],
    watchOut:
      "Running the script a second time doesn't stop at the first error. sqlite3 reported `table customers already exists` and `UNIQUE constraint failed: customers.email` but went on, and the orders `INSERT` ran again: ana now had 4 orders and 121.0 spent. `sqlite3 -bail` stopped at the first error and left the 3 orders as they were. `CREATE TABLE IF NOT EXISTS` is not enough on its own: with it, the second run still doubled the orders to 6.",
  },
  {
    id: "java",
    fileName: "Reports.java",
    published: "2026-10-28",
    related: ["kotlin", "csharp", "go", "xml"],
    lead: "Paste Java, from a record to a stream pipeline, and Vibe explains what each step does and which types it works with.",
    description:
      "Paste Java code and get a plain English explanation, free online. The sample totals paid orders with a record, a stream and Collectors.groupingBy.",
    sampleSummary: "A record for orders, a stream that totals paid orders per customer and a generic method that finds the top one.",
    sample: `import java.util.*;
import java.util.stream.Collectors;

record Order(String customer, String status, int cents) {
    Order {
        if (cents < 0) throw new IllegalArgumentException("negative total: " + cents);
    }
}

class Reports {
    static Map<String, Integer> paidByCustomer(List<Order> orders) {
        return orders.stream()
                .filter(o -> o.status().equals("PAID"))
                .collect(Collectors.groupingBy(Order::customer, TreeMap::new,
                        Collectors.summingInt(Order::cents)));
    }

    static <K, V extends Comparable<V>> Optional<K> topKey(Map<K, V> map) {
        return map.entrySet().stream()
                .max(Map.Entry.comparingByValue())
                .map(Map.Entry::getKey);
    }
}`,
    shows: [
      {
        concept: "classes",
        text: "`record Order(...)` declares a class from its three fields. Java writes the constructor, the accessors `customer()`, `status()` and `cents()`, and `equals`, `hashCode` and `toString`. The block inside is a compact constructor: it runs on every `new Order(...)` and throws `IllegalArgumentException` for a negative total.",
      },
      {
        concept: "streams",
        text: "`paidByCustomer` reads the list as a stream. `filter` keeps the paid orders, then `Collectors.groupingBy` puts them in a `TreeMap` keyed by customer and adds up their `cents` with `summingInt`. Paid orders of 1250 and 2750 for Ana and 3000 for Ben give `{Ana=4000, Ben=3000}`.",
      },
      {
        concept: "generics",
        text: "`topKey` works for any map whose values can be compared. The bound `V extends Comparable<V>` is what lets `Map.Entry.comparingByValue()` compile: with a plain `V`, javac rejects the method with an `incompatible types` error.",
      },
    ],
    notes: [
      "A customer with no paid orders is left out of the result, not listed with 0. A customer whose only order is `PENDING` never reaches `groupingBy`.",
      "`TreeMap::new` keeps the customers in name order. Without it, `groupingBy` promises no particular map or order; the JDK hands back a `HashMap`.",
      "`topKey` returns an `Optional` because an empty map has no top key: it gives `Optional.empty`, never `null`. The spec doesn't say which entry wins a tie; the JDK keeps the one `max` met first, which in a `TreeMap` is the name that sorts first.",
      "`o.status().equals(\"PAID\")` throws `NullPointerException` on an order whose status is `null`. Written as `\"PAID\".equals(o.status())`, it skips that order instead.",
    ],
    watchOut:
      "`summingInt` adds in an `int`, so a customer's total silently wraps around once it passes 2,147,483,647 cents, about 21.5 million dollars. Two paid orders of 2,000,000,000 cents add up to `-294967296`. Use `summingLong` for totals that can grow that large.",
  },
  {
    id: "html",
    fileName: "signup.html",
    published: "2026-10-28",
    related: ["css", "tailwind", "javascript", "jquery"],
    lead: "Paste HTML and Vibe explains what each element means to the browser, to keyboard users and to screen readers.",
    description:
      "Paste HTML and get a plain English explanation, free online. The sample is a sign-up form with labels, a required email field and radio buttons.",
    sampleSummary: "A sign-up form with a labelled email field, a hint, a group of radio buttons and two buttons.",
    sample: `<form action="/subscribe" method="post">
  <h2>Get the weekly digest</h2>

  <label for="email">Email</label>
  <input id="email" name="email" type="email" autocomplete="email"
         required aria-describedby="email-hint">
  <p id="email-hint">One email a week. Unsubscribe any time.</p>

  <fieldset>
    <legend>Format</legend>
    <label><input type="radio" name="format" value="html" checked> Full</label>
    <label><input type="radio" name="format" value="text"> Plain text</label>
  </fieldset>

  <button>Subscribe</button>
  <button type="button">Preview an issue</button>
</form>`,
    shows: [
      {
        concept: "forms",
        text: "`required` and `type=\"email\"` make the browser check the field before anything is sent. With the field empty, or holding `ana@`, Subscribe sends nothing: the browser moves focus to the field and shows a message such as `Please fill out this field.`",
      },
      {
        concept: "accessibility",
        text: "`<label for=\"email\">` ties the word Email to the input whose `id` is `email`. That makes Email the field's accessible name, the one a screen reader announces, and clicking the word puts the cursor in the field. `aria-describedby` makes the hint below the field's description.",
      },
      {
        concept: "semantics",
        text: "`<fieldset>` and `<legend>` group the two radio buttons under the name Format, so a screen reader can say which question Full and Plain text answer. Wrapping each radio in its own `<label>` names it without a `for` or an `id`, and makes the words clickable too.",
      },
    ],
    notes: [
      "Only fields with a `name` are sent. Submitting `ana@example.com` posts `email=ana%40example.com&format=html` to `/subscribe`. The buttons have no `name`, so they add nothing.",
      "A `<button>` inside a form submits it unless its `type` says otherwise. Preview an issue has `type=\"button\"`, so clicking it sends nothing until a script gives it a job.",
      "Pressing Enter in the email field submits the form too, through the same check. Real `<button>` elements also work from the keyboard with no script: Tab to Subscribe and press Enter or Space.",
      "The radio group is one Tab stop, on the checked option, and the arrow keys move between the options. Both share `name=\"format\"`, so checking Plain text unchecks Full.",
    ],
    watchOut:
      "The browser only checks the format, and only when a person submits. `ana@example` passes even without a dot, and a script that calls `form.submit()` sends the form with the field empty. Check the address again on the server.",
  },
  {
    id: "css",
    fileName: "cards.css",
    published: "2026-10-28",
    related: ["tailwind", "html"],
    lead: "Paste CSS and Vibe explains which rule wins, why the layout lands where it does and where each value comes from.",
    description:
      "Paste CSS and get a plain English explanation, free online. The sample lays out product cards with grid, flexbox and a custom property for the accent color.",
    sampleSummary: "A grid of product cards, a flexbox column inside each card and a custom property for the sale color.",
    sample: `.cards {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
  gap: 16px;
}

.card {
  display: flex;
  flex-direction: column;
  padding: 16px;
}

.card.sale {
  --accent: #dc2626;
}

.card .buy {
  margin-top: auto;
  background: var(--accent, #2563eb);
}

.buy {
  background: gray;
}`,
    shows: [
      {
        concept: "grid",
        text: "`repeat(auto-fill, minmax(220px, 1fr))` makes as many columns at least 220px wide as fit, then shares out the leftover space. A 960px container gets 4 columns of 228px, and one narrower than 456px gets a single column, with no media query.",
      },
      {
        concept: "flexbox",
        text: "Each `.card` is a flex column, and `margin-top: auto` on its `.buy` button takes all the free space above it. The grid stretches the cards in a row to one height, so the buttons in that row line up along the bottom, however long the text above them.",
      },
      {
        concept: "custom properties",
        text: "`.card.sale` sets `--accent`, and the button inside inherits it, so a sale card's button is red. Other cards don't set `--accent`, so `var(--accent, #2563eb)` falls back to blue.",
      },
      {
        concept: "the cascade",
        text: "Inside a card, `.card .buy` beats the `.buy` rule even though `.buy` comes later, because two classes are more specific than one. Source order only decides between equally specific selectors: a later `.card .buy { background: gray; }` would win.",
      },
    ],
    notes: [
      "A `.buy` button outside any card matches only the last rule, so it is gray and has no auto margin.",
      "`gap: 16px` adds space between the cards only, never around the outside of the grid.",
      "With `auto-fit` in place of `auto-fill`, empty columns collapse: two cards in a 960px container stretch to 472px each, where `auto-fill` keeps them at 228px.",
      "Items in a flex column stretch across by default, so each `.buy` button fills its card's width. Add `align-self: start` to the button to keep it its natural size.",
      "`margin-top: auto` pushes only because `.card` is a flex container. Make `.card` a plain block and it computes to 0, and the buttons no longer line up.",
    ],
    watchOut:
      "The fallback in `var(--accent, #2563eb)` is used only when `--accent` isn't set at all. A card that sets `--accent: 12px` gets a button with no background: not red, not blue and not the gray from `.buy`, because the browser can't tell the value is wrong until it uses it.",
  },
  {
    id: "xml",
    fileName: "catalog.xml",
    published: "2026-11-05",
    related: ["html", "json", "yaml", "markdown"],
    lead: "Paste XML and Vibe explains its structure: which elements hold which, what each attribute adds, and what `&amp;` and `<![CDATA[` are doing there.",
    description:
      "Paste XML and get a plain English explanation of its structure, free online. The sample is a product catalog with attributes, an escaped character and CDATA.",
    sampleSummary: "An XML product catalog: a root element with a schema reference, two products with attributes, nested tags, an escaped ampersand and a CDATA description.",
    sample: `<?xml version="1.0" encoding="UTF-8"?>
<!-- A shop's product list, checked against catalog.xsd -->
<catalog xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"
         xsi:noNamespaceSchemaLocation="catalog.xsd"
         updated="2026-11-05">
  <product id="mug-blue" inStock="true">
    <name>Blue mug</name>
    <price currency="USD">12.50</price>
    <tags>
      <tag>kitchen</tag>
      <tag>gift</tag>
    </tags>
  </product>
  <product id="plate-set" inStock="false">
    <name>Plates &amp; bowls set</name>
    <price currency="USD">48.00</price>
    <description><![CDATA[Fits <b>4 people</b>; dishwasher safe]]></description>
  </product>
</catalog>`,
    shows: [
      {
        concept: "elements and nesting",
        text: "An XML file is one tree: a single root element, here `<catalog>`, with every other element inside it, and each opening tag closed in the right order. Tag names are case-sensitive, so `<Name>Blue mug</name>` stopped the parser with `Opening and ending tag mismatch: Name line 7 and name`.",
      },
      {
        concept: "attributes",
        text: "Attributes add small facts to an element, in quotes inside its opening tag: `id=\"mug-blue\"`, `inStock=\"true\"`, `currency=\"USD\"`. The XPath query `//product[@inStock=\"true\"]/name/text()` picked out `Blue mug`, and `string(/catalog/@updated)` read `2026-11-05`.",
      },
      {
        concept: "escaping and CDATA",
        text: "`<` and `&` have jobs in XML, so in text they're written `&lt;` and `&amp;`: `Plates &amp; bowls set` reads back as `Plates & bowls set`. A plain `&` there stopped the parser with `xmlParseEntityRef: no name`. Inside `<![CDATA[ ... ]]>` nothing is read as markup, so the description came back as the text `Fits <b>4 people</b>; dishwasher safe`.",
      },
      {
        concept: "schemas",
        text: "A schema (.xsd) says which elements may appear, in what order and with what types. Well-formed isn't the same as valid: with the first `<name>` removed, the file still parsed, but the schema check said `Element 'price': This element is not expected. Expected is ( name ).` A price written `12,50` failed with `'12,50' is not a valid value of the atomic type 'xs:decimal'`.",
      },
    ],
    notes: [
      "Checked with xmllint, libxml2 2.15.3: `xmllint --noout catalog.xml` found no errors, `--schema catalog.xsd` printed `catalog.xml validates`, and XPath counted 2 tags and summed the prices to 60.5.",
      "`<?xml version=\"1.0\" encoding=\"UTF-8\"?>` is the declaration, and it has to come first. With a comment or even one blank line above it, xmllint stopped with `XML declaration allowed only at the start of the document`.",
      "In the schema, `id` has the type `xs:ID`, so two products with `id=\"mug-blue\"` failed with `'mug-blue' is not a valid value of the atomic type 'xs:ID'`: each ID can be used once per file.",
    ],
    watchOut:
      "A comment can't contain two hyphens in a row. With `check with xmllint --schema` in the comment on line 2, the whole file failed to parse with `Double hyphen within comment`, before any element was read.",
  },
  {
    id: "markdown",
    fileName: "README.md",
    published: "2026-11-05",
    related: ["html", "yaml", "css", "json"],
    lead: "Paste Markdown and Vibe explains what each mark turns into: headings, lists, links, code blocks and tables, and why a line sometimes doesn't break where you expect.",
    description:
      "Paste a Markdown file and get it explained in plain English, free online. The sample is a project README with headings, a list, a code block and a table.",
    sampleSummary: "A README for a small command line tool: a title, bold text and a link, a numbered install list, a shell code block, a bullet list, a tip in a quote and a table of flags.",
    sample: `# Invoicer

Turn a CSV of hours into a **PDF invoice**. See the [changelog](CHANGELOG.md).

## Install

1. Install Python 3.10 or newer.
1. Run \`pip install .\` in this folder.
1. Check it works with \`invoicer --version\`.

## Use

\`\`\`sh
invoicer hours.csv --client "Acme Ltd" --out march.pdf
\`\`\`

- Rates come from \`rates.toml\`.
- Dates are read as *day/month/year*.

> Tip: keep one CSV per client.

| Flag    | Meaning              |
|---------|----------------------|
| \`--out\` | Where to save the PDF |`,
    shows: [
      {
        concept: "headings and emphasis",
        text: "`#` starts the main heading and `##` a section heading; they came out as `<h1>` and `<h2>`. Two stars make bold and one makes italic: `**PDF invoice**` became `<strong>` and `*day/month/year*` became `<em>`. `[changelog](CHANGELOG.md)` is a link with its text in the brackets and its address in the parentheses.",
      },
      {
        concept: "lists",
        text: "Lines starting with a number and a dot make a numbered list, and lines starting with `-` a bullet list. The numbers you type don't have to count up: writing `1.` on every line still gave one `<ol>` with three items. Only the first number matters, and a list that starts at `3.` became `<ol start=\"3\">`.",
      },
      {
        concept: "code",
        text: "Single backticks mark code inside a sentence, such as `rates.toml`. Three backticks on their own lines fence a block, and the word after them names the language: the block came out as `<pre><code class=\"language-sh\">`, with the quotes in the command escaped as `&quot;`.",
      },
      {
        concept: "quotes and tables",
        text: "`>` makes a quote, `<blockquote>`. A table is rows of cells between `|` marks, and the row of dashes splits the header from the body: the renderer made `<th>` cells for Flag and Meaning and `<td>` cells below. The columns don't have to line up for it to work.",
      },
    ],
    notes: [
      "Rendered with markdown-it 15.0.3, which follows CommonMark and also renders tables like the one here.",
      "A `#` needs a space after it: `#Install` stayed a normal paragraph with the `#` showing.",
      "Underscores inside a word are left alone: `get_user_name` came out as written. Stars are not: `2*3*4` turned the 3 into italics, and `2\\*3\\*4` with backslashes showed the stars.",
      "Four spaces at the start of a line, after a blank line, make a code block: the indented line came out in `<pre><code>`.",
    ],
    watchOut:
      "A single line break doesn't start a new line. `Line one` and `Line two` on back-to-back lines came out in one paragraph and show as one line. End the first line with two spaces or a backslash to get a `<br>`, or leave a blank line between them to make two paragraphs.",
  },
  {
    id: "go",
    fileName: "counts.go",
    published: "2026-10-28",
    related: ["rust", "java", "c", "python"],
    lead: "Paste Go and Vibe explains what each goroutine does, what travels over each channel and where every error ends up.",
    description:
      "Paste Go code and get a plain English explanation, free online. The sample parses lines in goroutines and collects their errors over a buffered channel.",
    sampleSummary: "A function that parses each line in its own goroutine and returns the first error it receives over a buffered channel.",
    sample: `package main

import (
	"fmt"
	"strconv"
)

func parseCounts(raw []string) ([]int, error) {
	counts := make([]int, len(raw))
	errs := make(chan error, len(raw))
	for i, text := range raw {
		go func() {
			n, err := strconv.Atoi(text)
			counts[i] = n
			errs <- err
		}()
	}
	for range raw {
		if err := <-errs; err != nil {
			return nil, fmt.Errorf("parse counts: %w", err)
		}
	}
	return counts, nil
}`,
    shows: [
      {
        concept: "goroutines",
        text: "`go func() { ... }()` starts one goroutine per line, and each one writes only its own slot, `counts[i]`. Since Go 1.22 every loop iteration gets its own `i` and `text`, so each goroutine parses its own line. In a module that declares `go 1.21`, `go vet` reports `loop variable text captured by func literal`.",
      },
      {
        concept: "channels",
        text: "`errs` carries one result per line, `nil` or an error. The `for range raw` loop receives exactly that many, so by `return counts, nil` every goroutine has written its number; the race detector (`go build -race`) finds no race. `[\"3\", \"5\", \"8\"]` gives `[3 5 8]`.",
      },
      {
        concept: "error values",
        text: "`strconv.Atoi` returns its error as an ordinary value next to the number, and the function checks it with `err != nil`. `fmt.Errorf` with `%w` wraps it, so `\"7 \"` gives `parse counts: strconv.Atoi: parsing \"7 \": invalid syntax` and `errors.Is(err, strconv.ErrSyntax)` is still `true`.",
      },
    ],
    notes: [
      "One bad line means no counts at all: the function returns `nil` and the first error it receives. With no lines it returns an empty slice, not `nil`.",
      "When several lines are bad, which error you get depends on the scheduler, not on line order. In 200 calls with `[\"3\", \"x\", \"y\"]`, a normal build returned the `\"y\"` error all 200 times; a build with the race detector returned `\"x\"` 91 times and `\"y\"` 109 times.",
      "`Atoi` accepts a sign, so `\"+7\"` gives 7, but not a trailing space: `\"7 \"` is an error.",
    ],
    watchOut:
      "The buffer in `make(chan error, len(raw))` is what makes the early `return` safe. With `make(chan error)`, the goroutines that haven't sent yet wait for a receiver that never comes: after a call with `[\"x\", \"y\", \"z\", \"4\"]`, 2 of them were still stuck 200 ms later, and nothing reports it.",
  },
  {
    id: "rust",
    fileName: "stock.rs",
    published: "2026-10-28",
    related: ["cpp", "c", "go", "swift"],
    lead: "Paste Rust and Vibe explains what each borrow allows, what a lifetime ties together and why the compiler accepts or rejects it.",
    description:
      "Paste Rust code and get a plain English explanation, free online. The sample picks and reserves stock with a trait, a lifetime and shared and mutable borrows.",
    sampleSummary: "A trait for stock that can be sold, a function that borrows the first available item and one that reserves it.",
    sample: `pub struct Stock {
    pub sku: String,
    pub quantity: u32,
}

pub trait Available {
    fn available(&self) -> bool;
}

impl Available for Stock {
    fn available(&self) -> bool { self.quantity > 0 }
}

pub fn first_available<'a, T: Available>(items: &'a [T]) -> Option<&'a T> {
    items.iter().find(|item| item.available())
}

pub fn reserve(stock: &mut Stock) -> bool {
    if stock.quantity == 0 { return false; }
    stock.quantity -= 1;
    true
}`,
    shows: [
      {
        concept: "traits",
        text: "`Available` names one method, and `impl Available for Stock` gives `Stock` that method. `first_available` takes a slice of any type `T` that implements the trait; here that is `Stock`, and an item with a quantity of 0 doesn't count as available.",
      },
      {
        concept: "lifetimes",
        text: "`'a` ties the result to the slice: the `&'a T` that comes back points at the item inside `items` itself, not at a copy. Rust would infer the same lifetimes here: a version without `'a` compiles too, because only one reference goes in.",
      },
      {
        concept: "borrowing",
        text: "`first_available` takes `&[T]`, a shared borrow, and `reserve` takes `&mut Stock`, a mutable one. While the item `first_available(&items)` returned is still in use, `reserve(&mut items[0])` doesn't compile: rustc stops with error `E0502`, cannot borrow `items` as mutable because it is also borrowed as immutable.",
      },
    ],
    notes: [
      "With an empty item first, then `box` (quantity 2) and `bag` (quantity 1), `first_available` skips the empty one and returns `box`.",
      "`reserve` returns `true` twice for `box`, then `false`, and the quantity stays at 0. The next `first_available` call returns `bag`.",
      "`find` gives `None` for an empty slice or when nothing is available, so the caller has to handle the `Option` before it can read `sku`.",
    ],
    watchOut:
      "The `if stock.quantity == 0` check matters because `quantity` is a `u32`, which can't go below 0. Without it, `stock.quantity -= 1` on 0 panics with `attempt to subtract with overflow` in a debug build, and in a build with `-O`, where overflow checks are off by default, it quietly wraps to `4294967295`.",
  },
  {
    id: "csharp",
    fileName: "Batches.cs",
    published: "2026-10-28",
    related: ["java", "kotlin", "powershell", "typescript"],
    lead: "Paste C#, LINQ queries and records included, and Vibe explains what each line returns and when the query actually runs.",
    description:
      "Paste C# code and get a plain English explanation, free online. The sample filters task batches with LINQ and copies a record with a with expression.",
    sampleSummary: "A record for task batches, a LINQ query that keeps the long ones in name order and a with expression that renames a copy.",
    sample: `using System.Collections.Generic;
using System.Linq;

sealed record TaskBatch(string Name, List<int> Minutes);

static class Batches
{
    public static IEnumerable<TaskBatch> LongBatches(IEnumerable<TaskBatch> batches, int minimum)
    {
        return batches.Where(batch => batch.Minutes.Sum() >= minimum)
                      .OrderBy(batch => batch.Name);
    }

    public static TaskBatch Rename(TaskBatch batch, string name) =>
        batch with { Name = name };
}`,
    shows: [
      {
        concept: "LINQ",
        text: "`Where` keeps the batches whose minutes add up to at least `minimum`, and `OrderBy` sorts what is left by name. With `beta` (20 minutes), `alpha` (10 and 5) and `tiny` (2) and a minimum of 15, the result is `alpha, beta`: `>=` keeps `alpha` at exactly 15.",
      },
      {
        concept: "records",
        text: "`sealed record TaskBatch(string Name, List<int> Minutes)` declares a class from its two values. C# writes the `Name` and `Minutes` properties, value equality and a `ToString` that lists each property, though for the list it prints only the type name, not the numbers.",
      },
    ],
    notes: [
      "`batch with { Name = name }` returns a new record and leaves the old one alone: renaming `alpha` to `copy` gives a second batch, and the original is still named `alpha`.",
      "`with` copies the reference to the list, not the list. Add 7 minutes to the copy's `Minutes` and the original changes too: both now total 22.",
      "Record equality compares each property with that property's own `Equals`. Two batches named `a` that share one list are equal, but with a new list of the same numbers they are not, because a `List<int>` is only equal to itself.",
    ],
    watchOut:
      "`LongBatches` returns a query, not a list, and the query runs again every time you loop over it. Add a `delta` batch of 30 minutes to the source list after calling it and the same result now gives `alpha, beta, delta`, while a `ToList()` taken before still holds `alpha, beta`.",
  },
  {
    id: "kotlin",
    fileName: "Parcel.kt",
    published: "2026-10-28",
    related: ["java", "swift", "dart", "csharp"],
    lead: "Paste Kotlin and Vibe explains where null can turn up, what a data class writes for you and where an extension function comes from.",
    description:
      "Paste Kotlin code and get a plain English explanation, free online. The sample labels parcels with a data class, two extension functions and safe calls.",
    sampleSummary: "A data class for parcels with an optional note, two extension functions and a function that labels a list of parcels.",
    sample: `data class Parcel(val code: String, val grams: Int, val note: String? = null)

fun Parcel.label(): String {
    val text = note?.trim() ?: "no note"
    return "$code: $grams g ($text)"
}

fun Parcel.withExtra(extra: Int): Parcel = copy(grams = grams + extra)

fun packingLabels(parcels: List<Parcel>): List<String> {
    return parcels.map { it.label() }
}`,
    shows: [
      {
        concept: "null safety",
        text: "`note` is a `String?`, so it may be null, and it is unless you pass one. `note?.trim()` calls `trim` only when there is a note, and `?: \"no note\"` fills in when there isn't. Write `note.trim()` and the compiler stops: only safe (?.) or non-null asserted (!!.) calls are allowed on a nullable receiver of type `String?`.",
      },
      {
        concept: "extensions",
        text: "`fun Parcel.label()` and `fun Parcel.withExtra()` add functions to `Parcel` from outside the class, so `packingLabels` can call `it.label()` as if it were a method. Inside them, `code`, `grams`, `note` and `copy` belong to the parcel they were called on.",
      },
      {
        concept: "data classes",
        text: "`data class` writes `equals`, `copy` and destructuring for the three properties. `withExtra(25)` returns a 525 g copy and leaves the 500 g original as it was, `original == original.copy()` is `true`, and `val (code, grams, note) = original` gives `BOX`, `500` and `null`.",
      },
    ],
    notes: [
      "`packingLabels` turns a 500 g `BOX` without a note and a 100 g `BAG` whose note is `fragile` with two spaces on each side into `BOX: 500 g (no note)` and `BAG: 100 g (fragile)`.",
      "`withExtra` changes only `grams`: the copy keeps the original's `code` and `note`, and the two parcels are not equal.",
      "An empty list of parcels gives an empty list of labels.",
    ],
    watchOut:
      "`?:` only steps in for `null`. A note of three spaces trims to an empty string, which isn't null, so a 20 g `ENV` parcel with that note gets the label `ENV: 20 g ()`. `note?.trim()?.ifBlank { null } ?: \"no note\"` gives `no note` for it.",
  },
  {
    id: "regex",
    fileName: "access_log.py",
    published: "2026-11-04",
    heading: "regular expressions",
    title: "Regex pattern explained, piece by piece",
    related: ["grep", "sed", "awk", "python"],
    lead: "Paste a regular expression and Vibe explains what each part of it matches.",
    description:
      "Paste a regex and read what each part matches, explained in plain English, free. The sample pulls the fields out of one line of a web server's access log.",
    sampleSummary: "Pulling the fields out of a web server's access log line with one commented Python regex.",
    sample: String.raw`import re

# One line of a web server's access log in the common log format, for example:
# 203.0.113.7 - - [04/Nov/2026:06:12:09 +0000] "GET /pricing HTTP/2.0" 200 5123
ACCESS_LINE = re.compile(r"""
    ^(?P<ip>\d{1,3}(?:\.\d{1,3}){3})   # client IPv4 address
    \s-\s(?P<user>\S+)\s               # "-" when nobody is signed in
    \[(?P<time>[^\]]+)\]\s             # everything up to the closing bracket
    "(?P<method>[A-Z]+)\s(?P<path>\S+)\sHTTP/[\d.]+"\s
    (?P<status>[1-5]\d{2})\s
    (?P<bytes>\d+|-)$                  # "-" when no body was sent
""", re.VERBOSE)

line = '203.0.113.7 - - [04/Nov/2026:06:12:09 +0000] "GET /pricing HTTP/2.0" 200 5123'
m = ACCESS_LINE.match(line)
print(m.group("path"), m.group("status"), m.group("bytes"))`,
    shows: [
      {
        concept: "groups",
        text: "`(?P<ip>...)` is a named group: after a match, `m.group(\"ip\")` returns just that part of the line. `(?:\\.\\d{1,3})` groups without capturing, so `{3}` can repeat it without adding a group.",
      },
      {
        concept: "quantifiers",
        text: "`\\d{1,3}` takes one to three digits and `\\S+` takes one or more characters that aren't spaces. `(?P<bytes>\\d+|-)` takes either a number or a single `-`.",
      },
      {
        concept: "character classes",
        text: "`[^\\]]+` is a negated class: a run of anything except `]`. It stops at the first closing bracket, so the time can't run on into the rest of the line.",
      },
      {
        concept: "flags",
        text: "`re.VERBOSE` ignores spaces in the pattern and lets each line end in a `#` comment, which is why the pattern can be laid out one field per line. So a space to match is written here as `\\s`, which matches any whitespace.",
      },
    ],
    notes: [
      "Run on the sample line, the script prints `/pricing 200 5123`.",
      "`\\d{1,3}` checks the shape of an address, not its value: `999.999.999.999` matches. Pass the `ip` group to Python's `ipaddress.ip_address()` when the address has to be real.",
      "The pattern only knows IPv4. A line from an IPv6 client, such as `2001:db8::1`, doesn't match at all.",
      "`match()` already starts at the beginning of the string, so the `^` is there for the reader. The `$` at the end is what makes the whole line required.",
      "`[A-Z]+` takes one or more capital letters, such as `GET`, and `[1-5]\\d{2}` a status from 100 to 599. Before a symbol, a backslash makes it plain text: `\\.` is a dot and `\\[` a bracket. Inside a class a dot is already plain, so `HTTP/[\\d.]+` takes `HTTP/2.0`.",
    ],
    watchOut:
      "This is the common log format. Nginx's default `combined` format adds the referrer and the user agent after the byte count, so the `$` makes every one of those lines fail: `match()` returns `None`, and `m.group(...)` then raises `AttributeError`.",
  },
  {
    id: "cron",
    fileName: "crontab",
    published: "2026-11-05",
    heading: "crontab lines",
    related: ["bash", "systemd"],
    lead: "Paste a crontab line or a whole crontab and Vibe explains when each job runs, what `*/15` and `1-5` mean and where the job's output goes.",
    description:
      "Paste a cron expression or crontab and get a plain English explanation, free online. The sample schedules checks, a nightly backup and a monthly job.",
    sampleSummary: "A crontab for an app server: a check every 15 minutes, a nightly backup with a log, a weekday report, a monthly archive job and one schedule that runs far more often than meant.",
    sample: `# Jobs for the app server. Edit with: crontab -e
# minute  hour  day-of-month  month  day-of-week  command
MAILTO=ops@example.com

# Every 15 minutes: check the site is up.
*/15 * * * *   /opt/app/bin/healthcheck.sh

# 02:30 every night: back up the database, keeping a log.
30 2 * * *     /opt/app/bin/backup-db.sh >> /var/log/backup.log 2>&1

# 08:00 Monday to Friday: email yesterday's sales report.
0 8 * * 1-5    /opt/app/bin/sales-report.sh

# 03:00 on the 1st of every month: rotate the archive.
0 3 1 * *      /opt/app/bin/rotate-archive.sh

# Meant as 09:00 on the first Monday of the month.
0 9 1-7 * 1    /opt/app/bin/monthly-review.sh`,
    shows: [
      {
        concept: "five time fields",
        text: "Each job line starts with five fields: minute, hour, day of the month, month and day of the week, then the command. `*` means every value, so `30 2 * * *` is 02:30 every day. Counted from Thursday 5 November at 08:40, the backup's next runs were Fri 6 Nov 02:30 and Sat 7 Nov 02:30.",
      },
      {
        concept: "steps and ranges",
        text: "`*/15` in the minute field means every 15 minutes counting from 0, so the check's next runs were 08:45, 09:00 and 09:15. `1-5` in the day-of-week field is Monday to Friday, with 0 as Sunday, so after Fri 6 Nov the sales report skipped the weekend and ran next on Mon 9 Nov.",
      },
      {
        concept: "day-of-month and day-of-week",
        text: "When both day fields are set, a day that matches either one runs the job; it doesn't have to match both. The POSIX rule for crontab says \"any day matching either the month and day of month, or the day of week, shall be matched.\" When one of them is `*`, only the other one counts, which is why `0 3 1 * *` runs on the 1st alone: Tue 1 Dec, then Fri 1 Jan 2027.",
      },
      {
        concept: "commands and output",
        text: "Everything after the fifth field is the command, run with `sh`. `>> /var/log/backup.log` adds the job's output to the end of the log, and `2>&1` sends its error messages there as well. Run with sh, `{ echo out; echo err >&2; } >> file 2>&1` wrote both lines to the file.",
      },
    ],
    notes: [
      "The run times on this page were worked out with croniter 6.2.4, a Python library that follows cron's rules, from Thursday 5 November 2026 at 08:40. No cron daemon ran these jobs.",
      "`MAILTO=` is a setting, not a job. In cronie, if `MAILTO` is set, mail goes to that address whenever a job sends output, and `MAILTO=\"\"` turns the mail off. The backup line writes its output to a log instead, so it sends none.",
      "croniter rejected `60 * * * *`, because minutes go from 0 to 59, and `*/15 * * *`, which has only four time fields.",
    ],
    watchOut:
      "`0 9 1-7 * 1` is not the first Monday. Because both day fields are set, it runs every day from the 1st to the 7th and also every Monday: its next runs were Thu 5, Fri 6 and Sat 7 Nov, then Mon 9, 16 and 23 Nov, 31 runs from November to January in place of 3. Keep `*` for the weekday and test it in the command: `0 9 1-7 * * [ \"$(date +\\%u)\" = 1 ] && /opt/app/bin/monthly-review.sh`. Run with sh for 1 to 7 November 2026, that test passed only on Monday the 2nd. The `\\%` is needed because cron turns a bare `%` into a new line.",
  },
  {
    id: "dart",
    fileName: "track.dart",
    published: "2026-11-05",
    related: ["kotlin", "swift", "javascript", "typescript"],
    lead: "Paste Dart, Flutter app code included, and Vibe explains where null is allowed, what a constructor does with its arguments and what each type cast checks.",
    description:
      "Paste Dart code and get a plain English explanation, free online. The sample reads a JSON list of music tracks into a model class with null safety.",
    sampleSummary: "A model class for music tracks with a fromJson factory, the kind a Flutter app parses an API response into, and one optional field.",
    sample: `import 'dart:convert';

class Track {
  final String id;
  final String title;
  final int seconds;
  final String? artist;

  const Track({required this.id, required this.title, required this.seconds, this.artist});

  factory Track.fromJson(Map<String, dynamic> json) => Track(
        id: json['id'] as String,
        title: json['title'] as String,
        seconds: (json['seconds'] as num?)?.toInt() ?? 0,
        artist: json['artist'] as String?,
      );

  String get length => '\${seconds ~/ 60}:\${(seconds % 60).toString().padLeft(2, '0')}';
  String label() => '$title by \${artist ?? 'unknown artist'}, $length';
}

List<Track> parseTracks(String body) {
  final items = jsonDecode(body) as List<dynamic>;
  return items.map((item) => Track.fromJson(item as Map<String, dynamic>)).toList();
}`,
    shows: [
      {
        concept: "null safety",
        text: "`String? artist` may be null and the other three fields may not. `json['artist'] as String?` lets a missing or `null` artist through, and `artist ?? 'unknown artist'` fills in for it in the label. Write `track.artist.toUpperCase()` and the program doesn't compile: Method 'toUpperCase' cannot be called on 'String?' because it is potentially null.",
      },
      {
        concept: "constructors",
        text: "`const Track({required this.id, ...})` takes named arguments and puts each one straight into its field. Leave out a `required` one and the call doesn't compile, while `this.artist` can be left out and stays `null`. `factory Track.fromJson` is a constructor that runs code first: it reads the map, then calls the main constructor.",
      },
      {
        concept: "collections",
        text: "`jsonDecode` returns `dynamic`, so `as List<dynamic>` says the body is a list. `items.map(...)` builds nothing yet: it is a lazy `Iterable` that makes each `Track` only when it is read. `.toList()` makes all of them at once into a `List<Track>`.",
      },
    ],
    notes: [
      "Run on `[{\"id\":\"t1\",\"title\":\"Night Drive\",\"seconds\":215,\"artist\":\"Lumen\"},{\"id\":\"t2\",\"title\":\"Intro\",\"seconds\":9}]`, `parseTracks` gives two tracks labelled `Night Drive by Lumen, 3:35` and `Intro by unknown artist, 0:09`.",
      "`seconds ~/ 60` divides and drops the remainder, 3 for 215, and `% 60` is the 35 left over. `padLeft(2, '0')` turns 9 into `09`, so the label reads `0:09`, not `0:9`.",
      "A missing `seconds` becomes 0. A decimal like `95.9` is cut to 95 by `toInt()`, not rounded, so that track shows as `1:35`.",
      "`Track` doesn't define `==`, so two tracks parsed from the same JSON are not equal. Two `const Track(...)` written with the same values are the same object.",
      "The file imports only `dart:convert`, not Flutter, so it was run with the plain Dart SDK, and a Flutter app can use it as it is.",
    ],
    watchOut:
      "`as` checks the type when the code runs and throws if it's wrong. An API that sends `\"seconds\": \"215\"` as text makes `parseTracks` throw `type 'String' is not a subtype of type 'num?' in type cast`, and one track with no `id` gives `type 'Null' is not a subtype of type 'String' in type cast`. Either way the whole list fails, not just that track.",
  },
  {
    id: "zshrc",
    fileName: ".zshrc",
    published: "2026-11-05",
    heading: ".zshrc files",
    related: ["bashrc", "fish", "bash", "env"],
    lead: "Paste a .zshrc and Vibe explains what each line sets up in a new terminal: history options, `path`, completion, aliases, functions and what the `%` codes in `PROMPT` show.",
    description:
      "Paste a .zshrc and get a plain English explanation, free online. The sample sets up history, PATH, tab completion, aliases, a function and a prompt.",
    sampleSummary: "A personal .zshrc: history shared between terminals, your own folder first on the path without duplicates, tab completion, two aliases, a make-and-enter folder function and a short colored prompt.",
    sample: `# ~/.zshrc: read by every new interactive zsh, the default shell on a Mac.

# History: keep more, share it between open terminals, skip repeats
HISTFILE=~/.zsh_history
HISTSIZE=5000
SAVEHIST=5000
setopt SHARE_HISTORY HIST_IGNORE_DUPS

# My own tools first; typeset -U drops any folder that's already in the list
typeset -U path
path=(~/bin $path)
export EDITOR=nano

# Tab completion for commands like git
autoload -Uz compinit && compinit

# Shortcuts
alias ll='ls -lah'
alias gs='git status --short'

# Make a folder and go into it: mkcd projects/new-app
mkcd() { mkdir -p "$1" && cd "$1"; }

# Prompt: folder in blue, then % (or # for root)
PROMPT='%F{blue}%~%f %# '`,
    shows: [
      {
        concept: "when it runs",
        text: "zsh reads ~/.zshrc each time it starts an interactive shell, a terminal you type into, and that includes a login shell: `zsh -l -i` had the `ll` alias too. A script run with `zsh -c` doesn't read it: there `whence -v ll` said `ll not found`. bash ignores the file completely.",
      },
      {
        concept: "history and options",
        text: "`HISTSIZE` is how many commands a session keeps in memory and `SAVEHIST` how many the history file keeps. With `SHARE_HISTORY` on, each command is written to `HISTFILE` as you type it, so every open terminal sees the others' commands, and `HIST_IGNORE_DUPS` skips a command typed twice in a row. `setopt` listed both as `sharehistory` and `histignoredups`.",
      },
      {
        concept: "path and typeset -U",
        text: "In zsh, the array `path` and the text `PATH` are the same list, so `path=(~/bin $path)` puts ~/bin first, and `command -v hello` found the `hello` script there. `typeset -U path` keeps each folder once: after adding ~/bin again and re-reading the file, it was still listed 1 time. Without that line, two re-reads left it listed 3 times.",
      },
      {
        concept: "aliases, functions and the prompt",
        text: "`whence -v ll` printed `ll is an alias for ls -lah`, and `mkcd a/b` made both folders and moved into them. In `PROMPT`, `%F{blue}` and `%f` start and stop the color, `%~` is the folder with your home shown as `~` and `%#` is `%` for you or `#` for root: in ~/proj the prompt read `~/proj %` with the folder in blue.",
      },
    ],
    notes: [
      "Run with zsh 5.9.2 on a test home folder, so nothing touched a real ~/.zshrc. `compinit` wrote its cache, a `.zcompdump` file, into that folder on the first run.",
      "zsh doesn't split a variable on spaces the way bash does: with `f=\"my file.txt\"`, `set -- $f` gave 1 argument in zsh and 2 in bash. Code copied from a bash script can behave differently here.",
      "zsh arrays start at 1, not 0: with `a=(x y z)`, `${a[1]}` was `x`.",
    ],
    watchOut:
      "Settings that scripts need don't belong in .zshrc. A script run as `zsh -c` saw none of it: `ll not found`, ~/bin wasn't on its `path` and `command -v hello` found nothing. A variable exported in ~/.zshenv, which zsh reads for every shell, reached the same script: it printed `SHOP_ENV=[dev]`.",
  },
  {
    id: "lua",
    fileName: "Leaderboard.lua",
    published: "2026-11-05",
    related: ["python", "ruby", "c", "javascript"],
    lead: "Paste Lua, Roblox game scripts included, and Vibe explains what each table holds, what a colon call passes and how a metatable makes a class.",
    description:
      "Paste Lua code and get a plain English explanation, free online. The sample is a game leaderboard class in plain Lua, the metatable pattern Roblox scripts use.",
    sampleSummary: "A game leaderboard built from a table and a metatable, with a method that adds points and one that lists the top players.",
    sample: `local Leaderboard = {}
Leaderboard.__index = Leaderboard

function Leaderboard.new()
  return setmetatable({ scores = {} }, Leaderboard)
end

function Leaderboard:add(name, points)
  self.scores[name] = (self.scores[name] or 0) + points
end

function Leaderboard:top(count)
  local rows = {}
  for name, score in pairs(self.scores) do
    table.insert(rows, { name = name, score = score })
  end
  table.sort(rows, function(a, b)
    return a.score > b.score or (a.score == b.score and a.name < b.name)
  end)
  local lines = {}
  for i = 1, math.min(count, #rows) do
    lines[i] = i .. ". " .. rows[i].name .. ": " .. rows[i].score
  end
  return lines
end`,
    shows: [
      {
        concept: "tables",
        text: "The table is Lua's one data structure, and the sample uses it three ways: `scores` maps names to points, each `{ name = name, score = score }` is a record, and `rows` and `lines` are lists numbered from 1. Reading a missing key gives `nil`, so `self.scores[name] or 0` starts a new player at 0.",
      },
      {
        concept: "metatables",
        text: "`setmetatable({ scores = {} }, Leaderboard)` makes a board that looks up any key it doesn't have in `Leaderboard`, because `Leaderboard.__index` is `Leaderboard` itself. The board holds only `scores`, so `board:add` finds `add` on `Leaderboard`. `board:add(\"nova\", 30)` is short for `board.add(board, \"nova\", 30)`, and that first argument is `self`.",
      },
    ],
    notes: [
      "With `nova` adding 30 and then 20, `blitz` 45 and `echo` 50, `board:top(3)` returns `1. echo: 50`, `2. nova: 50` and `3. blitz: 45`.",
      "`pairs` visits keys in no set order, so `table.sort` decides the order: higher scores first, and a tie goes by name, which is why `echo` comes before `nova` on 50 every time.",
      "Names are compared as text, and in this run capital letters sorted before lowercase ones: three players tied on 10 come out as `Bolt`, `Zed`, `alpha`. Compare `a.name:lower() < b.name:lower()` to ignore case.",
      "`math.min(count, #rows)` stops at the players there are: `top(10)` with three players returns three lines, and an empty board returns an empty table.",
      "The sample uses only standard Lua, no Roblox APIs, and was run with Lua 5.5. In Roblox it would usually sit in a ModuleScript that ends with `return Leaderboard`, which other scripts load with `require`.",
    ],
    watchOut:
      "Methods need the colon. `board.add(\"nova\", 5)` with a dot passes `\"nova\"` as `self` and 5 as the name, and fails with `attempt to index a nil value (field 'scores')`. Leaving out the points fails too, with `attempt to perform arithmetic on a nil value (local 'points')`.",
  },
  {
    id: "yaml",
    fileName: "ci.yml",
    published: "2026-11-05",
    related: ["json", "terraform"],
    lead: "Paste YAML, GitHub Actions workflows included, and Vibe explains what each key sets, which lines are lists and what each value turns into when it's read.",
    description:
      "Paste YAML and get a plain English explanation, free online. The sample is a GitHub Actions workflow testing a Python app on pushes to main and pull requests.",
    sampleSummary: "A GitHub Actions workflow that installs a Python app's dependencies with a pip cache and runs its tests, with a secret passed in as an environment variable.",
    sample: `name: CI

on:
  push:
    branches: [main]
  pull_request:

jobs:
  test:
    runs-on: ubuntu-latest
    env:
      DATABASE_URL: \${{ secrets.DATABASE_URL }}
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-python@v5
        with:
          python-version: "3.12"
          cache: pip
      - run: pip install -r requirements.txt
      - run: pytest -q`,
    shows: [
      {
        concept: "mappings",
        text: "Each `key: value` line is a mapping entry, and a block indented under a key is that key's value, so `push`, `test` and `with` are mappings inside mappings. Read with Ruby's YAML library, `on:` comes back as the key `true`, not `\"on\"`, because YAML 1.1 reads a bare `on` as true. GitHub reads it as the `on` key, but another tool that reads the file can see `true`.",
      },
      {
        concept: "sequences",
        text: "A line that starts with `- ` is one item in a list, so `steps` is a list of four mappings, each with a `uses` or a `run`. `[main]` is the same kind of list written on one line. Drop the space in `-run: pytest -q` and it isn't a list item any more: the parser returns a mapping with the key `-run`.",
      },
      {
        concept: "scalars",
        text: "A plain value is read by how it looks: `20` is a number, and in YAML 1.1 `yes`, `no`, `on` and `off` are true or false, so `country: NO` reads as `false`. Quotes keep text as text, which is why `\"3.12\"` stays the string `3.12`. `\${{ secrets.DATABASE_URL }}` is plain text to YAML too: GitHub replaces it with the secret's value when the job runs.",
      },
      {
        concept: "indentation",
        text: "Nesting is set by spaces alone. A tab in front of `test:` gives `found character that cannot start any token`, and a `cache: pip` indented one space less than the `python-version` line above it gives `did not find expected key while parsing a block mapping`.",
      },
    ],
    notes: [
      "Parsed, the file is a mapping with three keys, `name`, `true` and `jobs`. An empty `pull_request:` is `null`, which GitHub takes to mean its default pull request events: opened, reopened and new commits pushed.",
      "`branches: [main]` sits under `push`, so it limits pushes only. Pull requests run the tests whatever branch they target.",
      "`cache: pip` asks `actions/setup-python` to save pip's downloads between runs, keyed on your requirements file.",
      "Secrets aren't passed to a workflow run for a pull request from a fork, so there `DATABASE_URL` is an empty string and tests that need the database fail.",
      "The file was parsed with the YAML library in Ruby 2.6, not run on GitHub. Parsing checks the YAML, not whether GitHub accepts the workflow.",
    ],
    watchOut:
      "Quote version numbers. `python-version: 3.10` without quotes is the number 3.1, and the list `[3.9, 3.10, 3.11]` reads as `[3.9, 3.1, 3.11]`. GitHub reads it the same way, so the job asks for Python 3.1.",
  },
  {
    id: "ini",
    fileName: "settings.ini",
    published: "2026-11-05",
    heading: "INI files",
    related: ["env", "yaml", "json", "ssh-config"],
    lead: "Paste an .ini file and Vibe explains what each section and setting is for, which defaults every section shares and how a value like `%(log_dir)s` gets filled in.",
    description:
      "Paste an INI file and get it explained in plain English, free online. The sample is an app's settings with defaults, a server, a database and email.",
    sampleSummary: "An app's settings.ini: a comment, a [DEFAULT] section shared by every section, then server, database and email sections, with one value built from another.",
    sample: `; settings.ini: settings for the invoicer app, one [section] per area.

[DEFAULT]
log_dir = /var/log/invoicer
debug = no

[server]
host = 127.0.0.1
port = 8080
debug = yes

[database]
path = data/invoices.db
backup_file = %(log_dir)s/backup.log
timeout_seconds = 5

[email]
sender = billing@example.com
subject = Your invoice from Acme`,
    shows: [
      {
        concept: "sections and keys",
        text: "`[server]` starts a section, and each `name = value` line below it belongs to that section until the next one. A line starting with `;` is a comment. Python's `configparser` listed the sections as `['server', 'database', 'email']`: `[DEFAULT]` isn't listed, because it's special.",
      },
      {
        concept: "[DEFAULT]",
        text: "Every section can see the keys in `[DEFAULT]`, unless it sets its own. `[email]` has no `debug` line, so it got the default `no`, read as `False`; `[server]` sets `debug = yes` and read as `True`. `[email]` also had `log_dir` without ever naming it.",
      },
      {
        concept: "%(name)s values",
        text: "`%(log_dir)s` is filled in from another key, here the one in `[DEFAULT]`. `backup_file` came out as `/var/log/invoicer/backup.log`.",
      },
      {
        concept: "everything is text",
        text: "Every value is read as text: `port` came back as the string `'8080'`. `getint`, `getfloat` and `getboolean` convert it, and `getboolean` took `yes` and `no`. Key names don't care about case, so `PORT` found `port`, but section names do: there was no `SERVER` section.",
      },
    ],
    notes: [
      "Read with `configparser` in Python 3.14. Other programs that read .ini files may follow different rules, so check the docs of the one reading yours.",
      "A `%` in a value has to be written `%%`. With `password = 50%off`, reading it raised `InterpolationSyntaxError: '%' must be followed by '%' or '(', found: '%off'`. `ConfigParser(interpolation=None)` read it as `50%off`.",
      "A missing file isn't an error: `read(\"nope.ini\")` returned `[]` and there were no sections. Check what `read` returns.",
      "The same key twice in one section stopped the read with `DuplicateOptionError`.",
    ],
    watchOut:
      "A comment at the end of a line becomes part of the value. `port = 8080 ; dev only` read as `'8080 ; dev only'`, and `getint` failed with `ValueError: invalid literal for int() with base 10: '8080 ; dev only'`. Put comments on their own line, or pass `inline_comment_prefixes=(\";\",)`, which read it as `'8080'`.",
  },
  {
    id: "json",
    fileName: "package.json",
    published: "2026-11-05",
    related: ["package-lock", "npm-scripts", "javascript"],
    lead: "Paste JSON, such as a package.json, and Vibe explains what each field is for, what npm runs for each script and which versions `^` and `~` let in.",
    description:
      "Paste JSON and get a plain English explanation, free online. The sample is a package.json for a small Node tool: its scripts, dependencies and version ranges.",
    sampleSummary: "A package.json for a Node command-line tool, with start and test scripts, a pretest check, an engines line and dependencies pinned three different ways.",
    sample: `{
  "name": "csv-report",
  "version": "1.2.0",
  "description": "Turn a sales CSV export into a monthly summary",
  "type": "module",
  "bin": {
    "csv-report": "./bin/report.js"
  },
  "scripts": {
    "start": "node bin/report.js data/sales.csv",
    "pretest": "node bin/check-data.js",
    "test": "node --test"
  },
  "engines": {
    "node": ">=20"
  },
  "dependencies": {
    "csv-parse": "^5.5.0",
    "dayjs": "~1.11.10"
  },
  "devDependencies": {
    "prettier": "3.3.3"
  }
}`,
    shows: [
      {
        concept: "objects and arrays",
        text: "The whole file is one JSON object: keys in double quotes, a colon, then a value, with commas between pairs. A value can be another object, like `scripts` and `dependencies` here, so each one groups its own named entries.",
      },
      {
        concept: "scripts",
        text: "`npm start` runs the `start` line and `npm test` runs `test`. npm also runs a script called `pre` plus the name first, so `npm test` printed `data/sales.csv found` from `pretest` before the test ran. `npm pkg get dependencies.dayjs` reads one field back without opening the file.",
      },
      {
        concept: "version ranges",
        text: "`^5.5.0` allows any 5.x.x from 5.5.0 up, `~1.11.10` only 1.11.x patches, and `3.3.3` that exact version. On 5 Nov npm installed csv-parse 5.6.0 although 7.0.3 was out, dayjs 1.11.23, and prettier 3.3.3 while 3.9.10 was the latest.",
      },
      {
        concept: "strict syntax",
        text: "JSON is stricter than JavaScript: no comments, no comma after the last item and only double quotes. One stray comma after `\"3.3.3\"` made every npm command stop with `npm error code EJSONPARSE` and `Note: package.json must be actual JSON, not just JavaScript.`",
      },
    ],
    notes: [
      "Run with npm 11.10.1 on Node 25.7.0: `npm install` added the 3 packages, `npm start` printed `2026-10 200.50` and `2026-11 42.25`, and `npm test` passed 1 test.",
      "`\"type\": \"module\"` tells Node the .js files use `import`. With that line removed, Node 25 still ran the tool but printed a `MODULE_TYPELESS_PACKAGE_JSON` warning first, because it had to read each file twice to find out.",
      "`engines` is a request, not a lock. With `\"node\": \">=26\"` on Node 25, `npm install` printed `npm warn EBADENGINE Unsupported engine` and installed everything anyway, exit code 0.",
    ],
    watchOut:
      "`devDependencies` are for working on the project, not for using it. With `import prettier from \"prettier\"` added to `bin/report.js`, the tool ran after a full `npm install` but failed after `npm install --omit=dev`, which skips devDependencies, with `Error [ERR_MODULE_NOT_FOUND]: Cannot find package 'prettier'`.",
  },
  {
    id: "csv",
    fileName: "orders.csv",
    published: "2026-11-05",
    heading: "CSV files",
    related: ["sql", "json", "awk", "python"],
    lead: "Paste a CSV file and Vibe explains what each column holds and how the quoting works: why some values sit in quotes, what a doubled quote means and why one row can run over two lines.",
    description:
      "Paste a CSV file and get it explained in plain English, free online. The sample is an orders export with a header row, quoted commas and a 2-line note.",
    sampleSummary: "An orders export: a header row, then six orders with an id, customer, item, quantity, price and note, including quoted values with commas, a doubled quote, a note over two lines and empty notes.",
    sample: `order_id,customer,item,qty,price,note
1001,Ana Ruiz,Blue mug,2,12.50,
1002,"Lee, Sam",Teapot,1,34.00,gift wrap
1003,Priya Shah,"Mug, large",3,14.00,"said ""no rush"""
1004,Tom Berg,Coasters,4,3.25,"leave at
back door"
1005,Mei Lin,Teapot,1,34.00,
1006,Ana Ruiz,Coasters,2,3.25,`,
    shows: [
      {
        concept: "header and rows",
        text: "The first line names the columns, and every other row gives one value per column, separated by commas. Python's `csv.DictReader` used the header as keys and read 6 orders, each with `order_id`, `customer`, `item`, `qty`, `price` and `note`.",
      },
      {
        concept: "quotes",
        text: "A value with a comma in it goes in double quotes, so the comma is part of the value. `\"Lee, Sam\"` came out as `Lee, Sam` and `\"Mug, large\"` as `Mug, large`. Inside quotes, two double quotes stand for one: `\"said \"\"no rush\"\"\"` came out as `said \"no rush\"`.",
      },
      {
        concept: "line breaks in a value",
        text: "A quoted value can hold a line break. Order 1004's note runs over two lines of the file, and the reader kept it as one value, `leave at` and `back door` with a line break between, so the file has 8 lines but 6 orders.",
      },
      {
        concept: "empty values and text",
        text: "A trailing comma means an empty last value: orders 1001, 1005 and 1006 came out with a note of `''`. Every value is text, quantities and prices too, so code has to convert them: `int(qty) * float(price)` over all rows gave 154.5.",
      },
    ],
    notes: [
      "Read with the `csv` module in Python 3.14, opening the file with `newline=\"\"` as the module's docs ask.",
      "Not every CSV uses commas. A file separated by `;` came back as one column, `['id;name']`, until it was read with `delimiter=\";\"`.",
      "A space after a comma counts as part of the value: `a, \"b, c\"` gave `' \"b'` and `' c\"'`, while `skipinitialspace=True` read it as `b, c`.",
      "Writing with `csv.writer` quoted `Lee, Sam` and doubled the quotes in `said \"hi\"` by itself, and ended the row with `\\r\\n`.",
    ],
    watchOut:
      "Splitting lines on commas breaks on quoted values. `line.split(\",\")` on the Lee, Sam row gave 7 pieces for 6 columns, with `\"Lee` and ` Sam\"` apart, and reading line by line would cut order 1004's note in two. Use a CSV reader instead of `split`.",
  },
  {
    id: "env",
    fileName: ".env",
    published: "2026-11-05",
    heading: ".env files",
    title: "What is a .env file? Explained with a sample",
    related: ["ini", "yaml", "bashrc", "prisma-schema"],
    lead: "Paste a .env file, with real keys and passwords swapped for placeholders, and Vibe explains what each setting is for, which part a `#` cuts off and why every value reaches your code as text.",
    description:
      "Paste a .env file, with placeholders in place of real keys, and get a plain English explanation, free online. The sample holds an app's local settings.",
    sampleSummary: "A .env file for running a web shop on your own machine: the port, a database URL, a test API key, quoted values, a comment after a value and one value built from another.",
    sample: `# Settings for running the shop on your own machine.
# Copy .env.example to .env, fill in your values, and keep .env out of git.
NODE_ENV=development
PORT=3000

# Database on this machine
DATABASE_URL=postgres://shop:devpass@localhost:5432/shop
DB_POOL_SIZE=5

# Keys for outside services: test keys only, never the live ones
PAYMENTS_API_KEY=replace-with-your-test-key
MAIL_FROM="Shop Team <team@example.com>"

# Quotes keep spaces and a # inside the value
WELCOME_TEXT="Hello # this is part of the value"
DEBUG=true # this part is a comment

# One value built from another
APP_URL=http://localhost:\${PORT}`,
    shows: [
      {
        concept: "names and values",
        text: "Each line is `NAME=value`, and the app reads it as an environment variable: `process.env[\"PORT\"]` in Node, `os.environ[\"PORT\"]` in Python. Lines starting with `#` are comments, and blank lines are skipped.",
      },
      {
        concept: "quotes and comments",
        text: "A `#` after a value starts a comment, so `DEBUG=true # this part is a comment` came through as `true`. Inside double quotes it doesn't: `WELCOME_TEXT` kept `Hello # this is part of the value`, and the quotes around `MAIL_FROM` kept its spaces and `<team@example.com>` in one value.",
      },
      {
        concept: "text only",
        text: "Every value arrives as a string. In Node, `process.env[\"PORT\"] + 1` printed `30001`, not 3001, and `process.env[\"DEBUG\"] === true` was false while `=== \"true\"` was true. Numbers and true/false have to be converted in your code.",
      },
      {
        concept: "loading the file",
        text: "Nothing reads a .env file on its own: plain `node show.js` saw every value as `undefined`. `node --env-file=.env show.js` loaded it, and in Python `load_dotenv()` from python-dotenv does. A variable already set wins: with `PORT=8080` set, both kept 8080, and only `load_dotenv(override=True)` let the file's 3000 win.",
      },
    ],
    notes: [
      "This box sends what you paste to Unvibe and Anthropic, and only common key formats are refused, so paste your .env.example or swap each real value for a placeholder first.",
      "Run with Node 25.7.0 (`--env-file`) and python-dotenv 1.2.4 on this file: both read the same values, apart from `APP_URL` (see below).",
      "A missing file stops Node before your code runs: `node --env-file=.env.missing` printed `node: .env.missing: not found` and exited with code 9. `--env-file-if-exists` printed `.env.missing not found. Continuing without it.` and ran.",
      "Keep the real .env out of git and commit a `.env.example` with the same names and placeholder values, so others know which settings to fill in.",
    ],
    watchOut:
      "`\${PORT}` isn't filled in everywhere. python-dotenv turned `APP_URL` into `http://localhost:3000`, but Node's `--env-file` passed it through as the text `http://localhost:\${PORT}`, so the same file gave the two apps different URLs. Write the full value out when more than one tool reads the file.",
  },
  {
    id: "awk",
    fileName: "totals.awk",
    published: "2026-11-05",
    related: ["sed", "grep", "csv", "regex"],
    lead: "Paste awk, one-liners included, and Vibe explains which lines each pattern picks, which column each `$` number reads and what an array is adding up.",
    description:
      "Paste awk code and get a plain English explanation, free online. The sample totals sales per region from a CSV file, skips the header and sorts the result.",
    sampleSummary: "An awk script that skips a CSV file's header, adds up sales per region in an array and prints the totals sorted largest first.",
    sample: `# Total sales per region from a CSV export with a header row:
#   date,region,product,amount
# Run: awk -f totals.awk sales.csv

BEGIN { FS = "," }

NR == 1 { next }               # skip the header line

$4 == "" {                     # a sale with no amount yet
  missing++
  next
}

{
  total[$2] += $4
  rows[$2]++
}

END {
  for (region in total)
    printf "%-6s %8.2f  %d sales\\n", region, total[region], rows[region] | "sort -k2 -rn"
  close("sort -k2 -rn")
  print missing + 0, "rows had no amount"
}`,
    shows: [
      {
        concept: "fields",
        text: "`FS = \",\"` splits every line at its commas, so `$2` is the region and `$4` is the amount. awk turns `$4` into a number when it adds it: `12.50` adds 12.5, and text that doesn't start with a number adds 0.",
      },
      {
        concept: "patterns and actions",
        text: "Each `pattern { action }` runs on every line its pattern matches, in order from the top. `NR == 1 { next }` matches the first line, and `next` moves straight on to the line after, so the header never reaches the totals. `$4 == \"\"` catches a sale with no amount, and the last block has no pattern, so it runs on every line still left.",
      },
      {
        concept: "associative arrays",
        text: "`total[$2] += $4` uses the region as the key. The first time a region turns up its entry is empty, which counts as 0, so nothing has to be set up first. `rows[$2]++` counts each region's sales the same way.",
      },
      {
        concept: "BEGIN and END",
        text: "`BEGIN` runs before the first line is read, which is why `FS` is set there, and `END` runs after the last one. `for (region in total)` visits the keys in no set order, so each line goes through `sort -k2 -rn`, which sorts on the second column as a number, largest first.",
      },
    ],
    notes: [
      "Run on six sales with one missing amount, the script prints `west` 32.50 from 2 sales, `east` 28.00 from 2 and `north` 12.50 from 1, then `1 rows had no amount`.",
      "`close(\"sort -k2 -rn\")` waits for `sort` to finish. Without it, `1 rows had no amount` came out above the totals in this run, because `sort` can't print anything until its input is closed, and awk only closes it on exit.",
      "Given two files, `NR` keeps counting across both, so only the first header is skipped: the second file's header adds a region called `region` with 0.00. `FNR == 1` starts again for each file and skips both headers.",
      "The sample was run with the awk that comes with macOS, `awk version 20200816`, and uses only standard awk. Sorting inside awk with `asort` or `PROCINFO[\"sorted_in\"]` is gawk-only, which is why the sample hands its lines to `sort`.",
    ],
    watchOut:
      "awk splits at every comma, even one inside quotes. A product written `\"poster, large\"` becomes two fields, so `$4` is the text `large\"` with a space in front, which counts as 0: that sale's 30 is lost and `west` shows 12.50 from 2 sales, with no error. gawk 5.3 and later have a `--csv` option that reads quoted fields, while this macOS awk prints `unknown option --csv ignored`.",
  },
  {
    id: "fish",
    fileName: "config.fish",
    published: "2026-11-05",
    related: ["zshrc", "bashrc", "bash", "powershell"],
    lead: "Paste a fish config or script and Vibe explains what each line does: `set -gx`, `fish_add_path`, abbreviations, functions and where fish differs from bash.",
    description:
      "Paste fish shell code and get a plain English explanation, free online. The sample is a config.fish with PATH, an abbreviation, an alias and a function.",
    sampleSummary: "A personal config.fish: your own folder on the PATH, an exported EDITOR, an abbreviation and an alias for interactive shells, no greeting and a make-and-enter folder function.",
    sample: `# ~/.config/fish/config.fish: read by every new fish shell.

# My own tools first; fish_add_path skips a folder that's already there
fish_add_path ~/bin

# set -gx: a global variable, exported to programs fish starts
set -gx EDITOR nano

if status is-interactive
    # Abbreviations expand as you type: gs becomes git status --short
    abbr --add gs git status --short
    alias ll 'ls -lah'

    # No greeting when a terminal opens
    set -g fish_greeting
end

# Make a folder and go into it: mkcd projects/new-app
function mkcd --description 'Make a folder and go into it'
    mkdir -p $argv[1]; and cd $argv[1]
end`,
    shows: [
      {
        concept: "variables",
        text: "fish sets variables with `set`, not `NAME=value`. `-g` makes one global and `-x` exports it to the programs fish starts, so `set -gx EDITOR nano` gave `EDITOR=nano`. `set -g fish_greeting` with no value empties the greeting, so a new terminal opens without one.",
      },
      {
        concept: "PATH",
        text: "`fish_add_path ~/bin` puts ~/bin first on the PATH and leaves it alone if it's already there: after running it again and re-reading the file, ~/bin was still listed once. `command -v hello` then found the `hello` script in ~/bin.",
      },
      {
        concept: "abbreviations and aliases",
        text: "An abbreviation is expanded on the command line as you type, so the full `git status --short` lands in your history. `alias` in fish writes a small function: `type ll` showed `function ll --wraps='ls -lah'`. fish already ships an `ll` of its own, `ls -lh`, and the alias replaces it.",
      },
      {
        concept: "functions and status",
        text: "`function ... end` defines a command, and `$argv` holds its arguments, starting at 1: `mkcd a/b` made both folders and moved into them. `; and` runs the next command only if the one before it worked. `if status is-interactive` keeps the shortcuts to terminals you type into; the rest of the file runs for every fish, so a `fish -c` script still had `EDITOR` and `mkcd`.",
      },
    ],
    notes: [
      "Run with fish 4.8.1 on a test home folder, so nothing touched a real config.",
      "Some bash habits work in fish 4.8.1: `export FOO=bar`, `$(echo hi)` and `true && echo ok` all ran. A bash `if [ 1 = 1 ]; then echo yes; fi` didn't: fish stopped with `Missing end to balance this if statement`, because fish ends an `if` with `end`.",
      "fish doesn't split variables on spaces: with `set f \"my file.txt\"`, `count $f` printed 1. Lists start at 1, and `$l[-1]` is the last item.",
    ],
    watchOut:
      "Abbreviations exist only while you type. In a fish script, `abbr --add gs git status --short` followed by `gs` didn't run git: it ran the real `gs` command, which on the test machine was GPL Ghostscript 10.07.1. Write the full command, or a function, in scripts.",
  },
  {
    id: "make",
    fileName: "Makefile",
    published: "2026-11-05",
    heading: "Makefiles",
    related: ["c", "cpp", "bash", "npm-scripts"],
    lead: "Paste a Makefile and Vibe explains what each rule builds, why make reruns some commands and skips others, and what `$@`, `$^` and `$<` stand for.",
    description:
      "Paste a Makefile and get a plain English explanation, free online. The sample builds a small C program, rebuilds only the files that changed and runs a test.",
    sampleSummary: "A Makefile that compiles a C word-count tool from every file in src/, keeps the object files in build/ and checks the tool's output.",
    sample: `# Build the \`wordcount\` tool from the C files in src/.
# Run: make (build), make test (build, then check the output), make clean

CC      := cc
CFLAGS  := -Wall -Wextra -O2
SRC     := $(wildcard src/*.c)
OBJ     := $(SRC:src/%.c=build/%.o)

wordcount: $(OBJ)
	$(CC) $(CFLAGS) -o $@ $^

build/%.o: src/%.c src/count.h | build
	$(CC) $(CFLAGS) -c $< -o $@

build:
	mkdir -p build

test: wordcount
	./wordcount < tests/sample.txt | diff - tests/expected.txt

clean:
	rm -rf build wordcount

.PHONY: test clean`,
    shows: [
      {
        concept: "targets and prerequisites",
        text: "Each rule reads `target: prerequisites`, with its commands on the lines under it. make runs a rule's commands only when the target is missing or older than one of its prerequisites, so a second `make` in a row printed `make: 'wordcount' is up to date.` and compiled nothing.",
      },
      {
        concept: "variables",
        text: "`:=` sets a variable once, when make reads the line. `$(wildcard src/*.c)` lists the C files that exist, and `$(SRC:src/%.c=build/%.o)` turns each one into its object file's name, so `src/main.c` becomes `build/main.o`. A new .c file in src/ joins the build with no edit to the Makefile.",
      },
      {
        concept: "pattern rules",
        text: "`build/%.o: src/%.c src/count.h` is one rule for every object file, where `%` is the same name on both sides. Because the header is listed too, touching `src/count.h` recompiled both files and relinked the tool. The `| build` part is an order-only prerequisite: the folder has to exist first, but its newer time stamp never causes a rebuild.",
      },
      {
        concept: "automatic variables",
        text: "`$@` is the rule's target, `$^` all its prerequisites and `$<` the first one. So the link step ran `cc -Wall -Wextra -O2 -o wordcount build/count.o build/main.o`, and each compile got only its own .c file.",
      },
      {
        concept: "phony targets",
        text: "`test` and `clean` name jobs, not files, and `.PHONY` says so. It matters once a file with that name turns up: with the `.PHONY` line removed, a file called `test` newer than the tool made `make test` print `make: 'test' is up to date.` and skip the test.",
      },
    ],
    notes: [
      "Run with GNU Make 4.4.1 on a three-file C project, the first `make` ran `mkdir -p build`, two compiles and the link, and `make test` passed (`3 lines, 9 words, 44 characters`).",
      "Editing only `src/main.c` recompiled `main.o` and relinked, and left `count.o` alone. On a big project that is the point of make: only what changed gets built again.",
      "When the output differs, `diff` prints both lines and exits with 1, so make stops with `make: *** [Makefile:19: test] Error 1`, and a CI job running `make test` fails.",
    ],
    watchOut:
      "Each command line has to start with a tab, not spaces. With the tabs turned into four spaces, which some editors do on save, make stopped at the first command with `Makefile:10: *** missing separator.  Stop.` and built nothing.",
  },
  {
    id: "gitignore",
    fileName: ".gitignore",
    published: "2026-11-05",
    heading: ".gitignore files",
    related: ["git-diff", "git-log", "package-lock"],
    lead: "Paste a .gitignore and Vibe explains which files each line leaves out, what a leading or trailing `/` changes and why a `!` line sometimes can't bring a file back.",
    description:
      "Paste a .gitignore and get a plain English explanation, free online. The sample keeps secrets, build output and editor files out of git, with exceptions.",
    sampleSummary: "A .gitignore for a web project: dependencies, build output, logs, secrets and editor files left out, with the example settings file, one editor file and an empty folder kept in.",
    sample: `# Dependencies and build output
node_modules/
dist/
*.log

# Local settings and secrets: keep the example, never the real one
.env
.env.*
!.env.example

# Editor and OS files, but share the recommended extensions
.DS_Store
.vscode/*
!.vscode/extensions.json

# Only the build folder at the top, not src/build/
/build/

# Keep the empty uploads folder, not what people upload
uploads/*
!uploads/.gitkeep`,
    shows: [
      {
        concept: "patterns",
        text: "Each line is a pattern, and `#` starts a comment. `*` matches any run of characters except `/`, so `*.log` left out both `debug.log` at the top and `logs/today.log` one folder down: a pattern with no slash in it matches in every folder. `.env.*` caught `.env.local`.",
      },
      {
        concept: "slashes and folders",
        text: "A slash at the end, as in `dist/`, matches only folders and everything inside them: a plain file called `dist` was still listed by `git status`. A slash at the start ties the pattern to the folder the .gitignore is in, so `/build/` left out `build/out.js` but kept `src/build/helper.js`.",
      },
      {
        concept: "negation",
        text: "A line starting with `!` brings back a file an earlier line left out, and the last line that matches wins. That kept `.env.example`, `.vscode/extensions.json` and `uploads/.gitkeep` while the rest of `.env.*`, `.vscode/` and `uploads/` stayed out.",
      },
      {
        concept: "tracked files",
        text: "A .gitignore only affects files git isn't tracking yet. With `.env` already committed, adding it here changed nothing: `git status` still showed ` M .env` after an edit. `git rm --cached .env` stopped tracking it and left the file on disk, and from then on git ignored it.",
      },
    ],
    notes: [
      "Run with git 2.55.0 on a test project with 15 files besides the .gitignore, `git status` listed only `.gitignore`, `.env.example`, `.vscode/extensions.json`, `src/app.js`, `src/build/helper.js` and `uploads/.gitkeep`; everything else was left out.",
      "`git check-ignore -v <file>` prints the line that decides a file, with its line number. For a file a `!` line keeps, it prints that `!` line, so check that the pattern it names doesn't start with `!` before reading the file as ignored.",
      "Commit the .gitignore itself, so everyone working on the project gets the same rules. Rules that are only yours go in `.git/info/exclude`, which works the same way and is never shared: `notes-to-self.md` listed there was left out of `git status` in this repo only.",
    ],
    watchOut:
      "`!` can't bring back a file whose folder is left out, because git never looks inside that folder. With `logs/` and then `!logs/keep.txt`, `git status` still didn't list `logs/keep.txt`. Writing `logs/*` leaves out the folder's contents instead of the folder, and then `!logs/keep.txt` worked.",
  },
  {
    id: "sql-foreign-key",
    fileName: "nightly-import.txt",
    sampleIsOutput: true,
    published: "2026-11-29",
    heading: "SQL foreign key errors",
    title: "SQL: violates foreign key constraint, explained",
    related: ["sql", "sql-joins", "prisma-schema", "supabase-rls"],
    lead: "Paste a SQL foreign key error, such as violates foreign key constraint, and Vibe explains it in plain English: which row points at something missing, which table must fill first and why dropping the key backfires.",
    description:
      "Paste a SQL foreign key constraint error and get it explained in plain English. The sample is a nightly CSV import that loads orders before customers.",
    sampleSummary: "What PostgreSQL 19 printed for a nightly import script that copied orders.csv into orders before customers.csv into customers: each line as psql read it, the foreign key error, and the counts after the script carried on. Nothing is left out.",
    sample: `$ psql -a -f import.sql
-- nightly import from the shop's CSV exports
\\copy orders FROM 'orders.csv' WITH (FORMAT csv, HEADER)
psql:import.sql:2: ERROR:  insert or update on table "orders" violates foreign key constraint "orders_customer_id_fkey"
DETAIL:  Key (customer_id)=(1) is not present in table "customers".
\\copy customers FROM 'customers.csv' WITH (FORMAT csv, HEADER)
COPY 3
SELECT (SELECT COUNT(*) FROM customers) AS customers, (SELECT COUNT(*) FROM orders) AS orders;
 customers | orders 
-----------+--------
         3 |      0
(1 row)`,
    shows: [
      {
        concept: "the message",
        text: "`violates foreign key constraint \"orders_customer_id_fkey\"` means an order named a customer the database doesn't have: `Key (customer_id)=(1) is not present in table \"customers\"`. The whole orders copy was rejected, then psql went on, loaded customers and ended with 3 customers and 0 orders.",
      },
      {
        concept: "load order",
        text: "When the orders were copied, the customers table was still empty: a count right after the tables were recreated showed 0 customers. So the very first order, for customer 1, failed its check.",
      },
      {
        concept: "the fix that worked",
        text: "Loading the parent table first fixed it. With customers.csv copied before orders.csv, both `COPY 3` lines ran and the counts came out 3 and 3.",
      },
      {
        concept: "deleting a parent",
        text: "The key guards deletes as well. Deleting customer cho while order 102 still points at her stopped with `Key (id)=(3) is still referenced from table \"orders\"`.",
      },
    ],
    notes: [
      "Run with PostgreSQL 19.0 and psql on Linux, on one new database built from schema.sql, with both tables recreated empty before each command, in a test folder mounted at /home/dev/shop.",
      "To remove a customer together with their orders, declare the key with `ON DELETE CASCADE`: deleting cho then also removed order 102, leaving orders 101 and 103.",
    ],
    watchOut:
      "Dropping the constraint lets the import through, but nothing checks the rows anymore: an order for customer 7, who doesn't exist, loaded too. The orders table counted 4 rows while the report that joins customers showed 3, so order 104 vanished from it.",
  },
  {
    id: "go-deadlock",
    fileName: "thumbnails.txt",
    sampleIsOutput: true,
    published: "2026-11-29",
    heading: "Go deadlock errors",
    title: "Go deadlock: all goroutines are asleep, explained",
    related: ["go", "rust", "asyncio", "segmentation-fault"],
    lead: "Paste a Go deadlock error, such as all goroutines are asleep, and Vibe explains it in plain English: which goroutine waits on which, what the stack dump says and how to restructure the channel.",
    description:
      "Paste a Go all goroutines are asleep deadlock error and get it explained in plain English. The sample is a thumbnail job that waits before it reads results.",
    sampleSummary: "What Go 1.27 printed when a thumbnail job started 2 goroutines that send results on an unbuffered channel, then called wg.Wait() before reading any: the fatal error, the stack of each goroutine and go run's exit status. Nothing is left out.",
    sample: `$ go run .
fatal error: all goroutines are asleep - deadlock!

goroutine 1 [sync.WaitGroup.Wait]:
sync.runtime_SemacquireWaitGroup(0x37d03e0aa020?, 0xe0?)
	/usr/local/go/src/runtime/sema.go:114 +0x2e
sync.(*WaitGroup).Wait(0x37d03e09e020)
	/usr/local/go/src/sync/waitgroup.go:206 +0x85
main.main()
	/home/dev/thumbnails/main.go:21 +0xef

goroutine 19 [chan send]:
main.resize(0x0?, 0x37d03e09c070, 0x0?)
	/home/dev/thumbnails/main.go:10 +0x9b
created by main.main in goroutine 1
	/home/dev/thumbnails/main.go:19 +0x65

goroutine 20 [chan send]:
main.resize(0x0?, 0x37d03e09c070, 0x0?)
	/home/dev/thumbnails/main.go:10 +0x9b
created by main.main in goroutine 1
	/home/dev/thumbnails/main.go:19 +0x65
exit status 2`,
    shows: [
      {
        concept: "the message",
        text: "Go stops a program when every goroutine is blocked and none can wake another. The dump shows the standoff: goroutine 1 sits in `sync.WaitGroup.Wait` at main.go line 21, and the 2 workers sit in `chan send` at line 10, each waiting for a receiver that comes only after `Wait` returns.",
      },
      {
        concept: "unbuffered channels",
        text: "A send on an unbuffered channel finishes only when another goroutine receives it. Each worker calls `wg.Done()` after its send, so the `WaitGroup` can't reach zero while `main` is waiting on it instead of receiving.",
      },
      {
        concept: "the fix that worked",
        text: "Moving `wg.Wait()` and `close(results)` into a goroutine of their own lets `main` start receiving at once. Both photos printed as resized, then `all photos done`, exit code 0.",
      },
      {
        concept: "a channel nobody closes",
        text: "Ranging over a channel that is never closed deadlocks at the end instead: both results printed, then `main` waited for a third that would never come, `goroutine 1 [chan receive]`.",
      },
    ],
    notes: [
      "Run with Go 1.27.4 on Linux in a test folder mounted at /home/dev/thumbnails. Goroutine numbers, the pointer values in the dump and the order of the result lines change between runs.",
      "Go reports a deadlock only when every goroutine is stuck. With a ticker goroutine still running, the same mistake printed nothing and hung until `timeout` ended it after 3 seconds with status 124.",
    ],
    watchOut:
      "A buffer of 1, `make(chan string, 1)`, only moves the limit: one send fit in the buffer, the other still waited, and the run stopped with the same `all goroutines are asleep - deadlock!`.",
  },
  {
    id: "git-local-changes",
    fileName: "pull-config.txt",
    sampleIsOutput: true,
    published: "2026-11-29",
    heading: "Git local change errors",
    title: "Git: local changes would be overwritten, explained",
    related: ["git-merge-conflict", "git-rebase", "git-log", "git-diff"],
    lead: "Paste a git error, such as local changes would be overwritten by merge, and Vibe explains it in plain English: which file blocks the pull, what stash does and how to keep both edits.",
    description:
      "Paste a git error about local changes being overwritten and get it explained in plain English. The sample is a git pull blocked by an uncommitted edit.",
    sampleSummary: "What git 2.55 printed when git pull fetched a teammate's change to config.json while the same file had an uncommitted edit: the fetched branches, the error with the file it protects, and Aborting. Nothing is left out.",
    sample: `$ git pull
From /home/dev/remote/shop
   efed654..4c4420d  main       -> origin/main
 * [new branch]      release    -> origin/release
error: Your local changes to the following files would be overwritten by merge:
	config.json
Please commit your changes or stash them before you merge.
Aborting
Updating efed654..4c4420d`,
    shows: [
      {
        concept: "the message",
        text: "The fetch worked and updated `origin/main`, but the merge stopped before touching anything: config.json has local changes, and the incoming commit changes config.json too. Git aborted rather than overwrite the edit, exit code 1.",
      },
      {
        concept: "what is local",
        text: "`git status --short` marked the file, `M config.json`, and `git diff` showed the uncommitted edit: port 3000 changed to 4000. The teammate's commit changed a different line of the same file.",
      },
      {
        concept: "the fix that worked",
        text: "`git stash` put the edit aside, the pull went through, and `git stash pop` put it back on top: config.json ended with `\"port\": 4000` and the teammate's `\"taxRate\": 0.0825`.",
      },
      {
        concept: "switching branches",
        text: "Switching branches checks the same way: `git switch release` stopped with `would be overwritten by checkout`, because the release branch has its own config.json.",
      },
    ],
    notes: [
      "Run with git 2.55.0 on Linux in a test folder mounted at /home/dev, with a local remote and fixed commit dates, so commit ids are the same on every run.",
      "`git pull --autostash` does the stash and pop for you: it printed `Created autostash` and `Applied autostash.`, and the edit was still there afterwards, `1 file changed`.",
    ],
    watchOut:
      "`git pull --force` doesn't force the merge; `--force` is about fetching branches. It stopped with the same error and `Aborting`.",
  },
  {
    id: "ssh-config",
    fileName: "config",
    published: "2026-11-05",
    heading: "SSH config files",
    related: ["rsync", "bash", "chmod", "ini"],
    lead: "Paste an ~/.ssh/config and Vibe explains what each `Host` block sets, which key goes to which server and what ssh actually uses when several blocks match.",
    description:
      "Paste an SSH config file and get a plain English explanation, free online. The sample sets keys for two GitHub accounts and a server behind a jump host.",
    sampleSummary: "An ~/.ssh/config with two GitHub identities, a staging server reached through a bastion on a custom port, the bastion itself and defaults for every other host.",
    sample: `# ~/.ssh/config: shortcuts and settings for ssh, scp and git over SSH.

Host github.com
    User git
    IdentityFile ~/.ssh/id_ed25519_github
    IdentitiesOnly yes

Host work-github
    HostName github.com
    User git
    IdentityFile ~/.ssh/id_ed25519_work
    IdentitiesOnly yes

Host staging
    HostName staging.example.com
    User deploy
    Port 2222
    ProxyJump bastion

Host bastion
    HostName bastion.example.com
    User deploy

Host *
    ServerAliveInterval 60`,
    shows: [
      {
        concept: "Host and HostName",
        text: "`Host` is the name you type, and `HostName` is the real server. So `ssh staging` goes to `staging.example.com` as `deploy` on port 2222: `ssh -G staging`, which prints the settings ssh would use without connecting, showed `hostname staging.example.com`, `user deploy` and `port 2222`.",
      },
      {
        concept: "keys per host",
        text: "`IdentityFile` picks the key, and `IdentitiesOnly yes` tells ssh to offer only that one. `work-github` is a second name for github.com with the work key: `ssh -G work-github` showed `hostname github.com` and only `id_ed25519_work`. `git clone git@work-github:acme/app.git` called ssh with `git@work-github`, so the clone used the work key.",
      },
      {
        concept: "jump hosts",
        text: "`ProxyJump bastion` makes ssh connect to `bastion` first and reach `staging` through it. The bastion's own block applies to that first hop: `ssh -G bastion` showed `hostname bastion.example.com`, `user deploy` and the default port 22.",
      },
      {
        concept: "Host * and first match",
        text: "`Host *` matches every host, so `ServerAliveInterval 60` showed up for all of them, including a host with no block of its own. With it, after 60 seconds without data from the server, ssh sends a message asking for a reply; the default, 0, never does. For each setting, ssh keeps the first value it reads, which is why the catch-all block goes last.",
      },
    ],
    notes: [
      "Checked with OpenSSH 10.6 using `ssh -G -F config <host>` on a test home folder: nothing connected anywhere.",
      "A misspelled option stops ssh before it connects: with `HostNme`, ssh printed `Bad configuration option: hostnme` and `terminating, 1 bad configuration options`.",
      "Hosts without `IdentitiesOnly yes` got ssh's whole list of default key files, six of them from `~/.ssh/id_rsa` to `~/.ssh/id_mldsa44_ed25519`, and ssh can offer keys from your agent too. Each key ssh offers counts as a try, and the OpenSSH server's `MaxAuthTries` default is 6, so with many keys the right one can come too late.",
    ],
    watchOut:
      "Put `Host *` first and its values win over everything below it. With a `Host *` block holding `User nobody` at the top of the file, `ssh -G staging` showed `user nobody`, although the `staging` block says `User deploy`. Keep specific hosts at the top and the catch-all at the end.",
  },
  {
    id: "perl",
    fileName: "slow_pages.pl",
    published: "2026-11-05",
    related: ["regex", "sed", "awk", "ruby"],
    lead: "Paste Perl and Vibe explains what each regular expression captures, whether a sigil means one value, a list or a hash, and what a `sort` block compares.",
    description:
      "Paste Perl code and get a plain English explanation, free online. The sample reads a web server log, averages response times per page and counts server errors.",
    sampleSummary: "A Perl script that reads a web server log, averages each page's response time in two hashes and prints the three slowest pages and the server error count.",
    sample: `# Which pages are slow? Reads web server log lines like:
#   2026-11-05T09:14:02 GET /pricing 200 412ms
# Run: perl slow_pages.pl access.log
use strict;
use warnings;

my (%total_ms, %hits);
my $errors = 0;

while (my $line = <>) {
    next unless $line =~ m{^\\S+ (GET|POST) (\\S+) (\\d{3}) (\\d+)ms$};
    my ($path, $status, $ms) = ($2, $3, $4);
    $errors++ if $status >= 500;
    $total_ms{$path} += $ms;
    $hits{$path}++;
}

my @slowest = sort { $total_ms{$b} / $hits{$b} <=> $total_ms{$a} / $hits{$a} } keys %hits;

for my $path (@slowest[0 .. 2]) {
    last unless defined $path;
    printf "%-12s %5.0f ms average over %d requests\\n",
        $path, $total_ms{$path} / $hits{$path}, $hits{$path};
}
print "$errors server errors\\n";`,
    shows: [
      {
        concept: "scalars, arrays and hashes",
        text: "The first character says what a variable holds: `$line` is one value, `@slowest` a list and `%hits` a hash of keys and values. One entry of a hash is a single value, so it takes `$`: `$hits{$path}`. The first time a path turns up its entry is empty, and `++` starts it from 0.",
      },
      {
        concept: "regular expressions",
        text: "`m{...}` is a match written with braces in place of slashes, which helps when the text has `/` in it. Each pair of brackets captures one part into `$1` to `$4`: the method, the path, the 3-digit status and the milliseconds. `next unless` skips a line that doesn't match, so the sample log's `health check ok` line is ignored.",
      },
      {
        concept: "strict and warnings",
        text: "`use strict` makes every variable be declared with `my`. Without it, a typo such as `$hit{...}` for `$hits{...}` quietly made a second hash and the count came out as `0 paths`. With it, Perl refused to run and named `%hit`.",
      },
      {
        concept: "sort with a comparison",
        text: "`sort { ... } keys %hits` orders the paths using the block, where `$a` and `$b` are the two being compared. `<=>` compares numbers, and putting `$b` on the left sorts largest first, here by average time. `@slowest[0 .. 2]` takes the first three, and `last unless defined $path` stops early when the log has fewer pages.",
      },
    ],
    notes: [
      "Run with Perl 5.42.2 on a 9-line sample log, the script printed `/api/signup` at 925 ms average over 2 requests, `/pricing` at 396 ms and `/docs` at 92 ms, then `1 server errors` for the one 503.",
      "`<>` reads the files named on the command line a line at a time, or standard input when there are none, so `cat access.log | perl slow_pages.pl` printed the same result.",
      "With only two pages in the log, the script printed both and stopped with no warning, because of the `defined` check.",
    ],
    watchOut:
      "`==` compares numbers and `eq` compares text. `\"GET\" == \"POST\"` came out true: Perl turned both words into 0, printed `Argument \"POST\" isn't numeric in numeric eq (==)` and carried on. A log saved on Windows has a hidden `\\r` at the end of each line, so `ms$` never matched and the script printed only `0 server errors`, with no error. Adding `$line =~ s/\\r$//;` as the loop's first line fixed it.",
  },
  {
    id: "sed",
    fileName: "tidy.sed",
    published: "2026-11-05",
    heading: "sed commands",
    related: ["awk", "grep", "regex", "xargs"],
    lead: "Paste a sed command or script and Vibe explains which lines each address picks, what a `s///` swaps in and what `\\1` and `\\2` hold.",
    description:
      "Paste a sed command or script and get a plain English explanation, free online. The sample cleans up a settings file, rewrites dates and hides secret values.",
    sampleSummary: "A sed script that strips comments and blank lines from a settings file, rewrites dates, hides token and password values and keeps one section.",
    sample: `# Tidy an exported settings file before sharing it.
# Run: sed -E -f tidy.sed settings.conf > shared.conf

# Drop comment lines and blank lines.
/^[[:space:]]*#/d
/^[[:space:]]*$/d

# Trim spaces at the start and end of every line.
s/^[[:space:]]+//
s/[[:space:]]+$//

# One space around the first "=" on each line.
s/[[:space:]]*=[[:space:]]*/ = /

# Dates from 2026-11-05 to 05/11/2026.
s/([0-9]{4})-([0-9]{2})-([0-9]{2})/\\3\\/\\2\\/\\1/g

# Hide the value of any key ending in _token or _password.
s/^([a-z_]+_(token|password)) = .*/\\1 = [hidden]/

# Only keep the [server] section, up to the next [section].
/^\\[server\\]/,/^\\[/!d`,
    shows: [
      {
        concept: "addresses",
        text: "A command can start with an address that picks the lines it runs on. `/^[[:space:]]*#/d` deletes every line whose first non-space character is `#`, and `d` also stops work on that line, so a deleted line never reaches the later commands. Every other line runs through each command from the top, in order.",
      },
      {
        concept: "substitution",
        text: "`s/old/new/` replaces the first match on each line, and `g` at the end replaces every match. On a line with two dates, the script rewrote both; the same command without `g` rewrote only the first and left `2026-11-30` as it was.",
      },
      {
        concept: "capture groups",
        text: "Brackets in the pattern save what they match, and `\\1`, `\\2` and `\\3` put it back in the replacement, so the year, month and day come back in a new order. `-E` turns on extended regular expressions, where plain brackets capture and `{4}` means four times. Run without `-E`, sed stopped with `invalid reference \\3 on 's' command's RHS`.",
      },
      {
        concept: "ranges",
        text: "`/^\\[server\\]/,/^\\[/` picks every line from `[server]` to the next line that starts with `[`, and `!` turns it around, so `!d` deletes everything outside that range. When `[server]` was the last section, the range ran to the end of the file.",
      },
    ],
    notes: [
      "Run with GNU sed 4.10 on a 13-line settings file, the script printed 7 lines: `[server]`, `host = example.internal`, `port = 8080`, `api_token = [hidden]`, `db_password = [hidden]`, `started = 05/11/2026 09:14` and `[logging]`.",
      "`[logging]` is still in the output because a range includes the line that ends it. That line starts with `[`, so it closes the `[server]` range and is kept with it.",
      "`sed -i` writes the result back over the file instead of printing it, and `-i.bak` first keeps the original as `settings.conf.bak`. Run on a copy, `-i` with no suffix left no way back to the comments.",
    ],
    watchOut:
      "`[a-z_]+` and `(token|password)` only match lowercase letters, so a line written `API_TOKEN = abc` came through as `API_TOKEN = abc`, with the secret showing and no error. Adding GNU sed's `I` flag after the last slash makes the match ignore case, and then it printed `API_TOKEN = [hidden]`.",
  },
  {
    id: "grep",
    fileName: "find-problems.sh",
    published: "2026-11-05",
    heading: "grep commands",
    related: ["regex", "sed", "awk", "find"],
    lead: "Paste grep commands and Vibe explains what each one finds: what the flags change, what the pattern matches and what the command prints back.",
    description:
      "Paste grep commands and get every flag explained in plain English, free online. The sample searches an app's logs and code with -i, -n, -c, -v, -r and -E.",
    sampleSummary: "A shell script with six grep searches: errors in any case with line numbers, a count of timeouts, a whole word, every line but the health checks, files with a TODO, and just the error status codes.",
    sample: `#!/bin/sh
# Search an app's logs and code for problems.

# Lines with "error" in any case, with their line numbers.
grep -in "error" logs/app.log

# How many lines mention a timeout.
grep -c "timeout" logs/app.log

# The whole word "fail" only, not "failed" or "failure".
grep -w "fail" logs/app.log

# Every line except the health checks.
grep -v "GET /health" logs/access.log

# Search a whole folder and print only the file names.
grep -rl "TODO" src

# Extended pattern: print just the 4xx and 5xx status codes.
grep -oE " [45][0-9]{2} " logs/access.log`,
    shows: [
      {
        concept: "-i and -n",
        text: "grep prints every line that contains the pattern. `-i` ignores case and `-n` adds line numbers: on a test log it printed `2:09:00:05 ERROR could not reach database` and `5:09:02:30 Error: disk almost full`.",
      },
      {
        concept: "-c and -w",
        text: "`-c` prints how many lines matched instead of the lines: `2` for timeout. `-w` only matches the whole word, so `-w \"fail\"` printed only `WARN fail count 3` and skipped the lines with `failed` and `failure`.",
      },
      {
        concept: "-v, -r and -l",
        text: "`-v` turns the search around and prints the lines that don't match: the access log came back without its two health checks. `-r` searches every file in a folder and its subfolders, and `-l` prints only the names of files with a match: `src/cart.js` and `src/lib/retry.py`, but not `src/price.js`.",
      },
      {
        concept: "-o and -E",
        text: "`-E` allows extended patterns such as `{2}` for exactly two, and `-o` prints only the matched part. `[45][0-9]{2}` is a 4 or 5 followed by two digits, so the command printed ` 500 ` and ` 404 ` and left out the 200s.",
      },
    ],
    notes: [
      "Run with GNU grep 3.12 on a test log, access log and source folder.",
      "grep's exit code says what happened: 0 when something matched, 1 when nothing did, and 2 for an error such as `nope.log: No such file or directory`.",
      "In a script with `set -e`, a search that finds nothing ends the script. `grep -c \"panic\"` printed `0`, exited with 1, and the next line never ran.",
    ],
    watchOut:
      "A `.` in the pattern matches any character, not just a dot. `grep \"10.0.0.5\"` also matched a line with `10a0b0c5`. Use `grep -F` to search for the text exactly as written, or write `\\.` for a dot.",
  },
  {
    id: "git-diff",
    fileName: "changes.diff",
    sampleIsOutput: true,
    published: "2026-11-06",
    heading: "git diff output",
    title: "git diff output explained, line by line",
    related: ["git-log", "git-rebase", "gitignore", "bash"],
    lead: "Paste what `git diff` printed and Vibe explains each change: what the `@@` line counts, which lines a `-` or `+` marks and what a rename or `index` line is telling you.",
    description:
      "Paste git diff output and get a plain English explanation, free online. The sample is a staged change: a cart total gets tax, and a file moves into lib/.",
    sampleSummary: "The output of `git diff --staged` for a small change of the kind an AI assistant makes: a tax rate added to a cart total, items with a quantity of 0 or less skipped, and utils.js moved to lib/money.js.",
    sample: `$ git diff --staged
diff --git a/cart.js b/cart.js
index 9853b5d..97c2803 100644
--- a/cart.js
+++ b/cart.js
@@ -1,11 +1,13 @@
-const { formatPrice } = require("./utils");
+const { formatPrice } = require("./lib/money");
+const TAX = 0.08;
 
 function total(items) {
   let sum = 0;
   for (const item of items) {
+    if (item.qty <= 0) continue;
     sum += item.price * item.qty;
   }
-  return sum;
+  return Math.round(sum * (1 + TAX));
 }
 
 function receipt(items) {
diff --git a/utils.js b/lib/money.js
similarity index 100%
rename from utils.js
rename to lib/money.js`,
    shows: [
      {
        concept: "file headers",
        text: "Each file starts with `diff --git a/... b/...`, where `a/` is the old version and `b/` the new one. The `index 9853b5d..97c2803 100644` line gives short hashes of the file's contents before and after, and its mode: `100644` is an ordinary file that isn't executable (`100755` would be). Then `--- a/cart.js` and `+++ b/cart.js` say which side the `-` and `+` lines come from.",
      },
      {
        concept: "hunks",
        text: "`@@ -1,11 +1,13 @@` reads: this part starts at line 1 and covers 11 lines in the old file, and starts at line 1 and covers 13 lines in the new one. Counting the sample agrees: 11 lines are context or `-`, and 13 are context or `+`. With `-U1`, git kept 1 line of context instead of 3 and split the change into two hunks. The second header, `@@ -5,5 +6,6 @@ function total(items) {`, ends with the nearest line above the change that looks like a heading, here the function it sits in.",
      },
      {
        concept: "added and removed lines",
        text: "A `-` line was removed, a `+` line was added, and a line that starts with a space is unchanged context. An edited line shows up as both: `-  return sum;` and then `+  return Math.round(sum * (1 + TAX));`. Before the change, `receipt()` for 2 items at 1250 cents printed `Total: $25.00`; after it, `Total: $27.00`.",
      },
      {
        concept: "renames",
        text: "`similarity index 100%` with `rename from` and `rename to` means utils.js moved to lib/money.js with nothing inside it changed. `git diff --staged --name-status` printed `R100 utils.js lib/money.js`. With `--no-renames`, the same move showed as `D utils.js` and `A lib/money.js`: one file deleted and another added.",
      },
    ],
    notes: [
      "Made with git 2.55.0 in a test repo with a fixed name and date. In git's output, an unchanged blank line is a single space, and it's kept that way here.",
      "`git diff --staged --stat` summed it up as `cart.js | 6 ++++--`, `utils.js => lib/money.js | 0` and `2 files changed, 4 insertions(+), 2 deletions(-)`.",
      "`--word-diff` marks the change inside a line instead of whole lines: `return [-sum;-]{+Math.round(sum * (1 + TAX));+}`.",
      "One added line can change more than it looks. Before `if (item.qty <= 0) continue;`, an item priced 999 with `qty: -1` took 999 off the total: `total()` returned `1501` for it and 2 items at 1250. After the change, the same cart returned `2700`: the item is skipped and tax is added.",
    ],
    watchOut:
      "Plain `git diff` only shows changes you haven't staged yet. Once everything was added with `git add -A`, `git diff` printed nothing at all, and only `git diff --staged` showed the change. Before staging, plain `git diff` listed utils.js as deleted and left lib/money.js out completely, because git doesn't track a new file until it's added.",
  },
  {
    id: "react-useeffect",
    fileName: "Profile.jsx",
    published: "2026-11-06",
    title: "useEffect explained: the dependency array",
    related: ["javascript", "typescript", "tailwind", "npm-scripts"],
    lead: "Paste a React component and Vibe explains what its `useEffect` does: when it runs, what the dependency array changes and what the cleanup function stops.",
    description:
      "Paste React code with useEffect and get it explained in plain English, free online. The sample loads a user when userId changes and cancels the old request.",
    sampleSummary: "A React component that fetches a user whenever its `userId` prop changes, shows Loading... or an error, and aborts the previous request in the effect's cleanup.",
    sample: `import { useEffect, useState } from "react";

export function Profile({ userId }) {
  const [user, setUser] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    const controller = new AbortController();
    setUser(null);
    setError(null);
    fetch(\`/api/users/\${userId}\`, { signal: controller.signal })
      .then((res) => {
        if (!res.ok) throw new Error(\`HTTP \${res.status}\`);
        return res.json();
      })
      .then(setUser)
      .catch((err) => {
        if (err.name !== "AbortError") setError(err.message);
      });
    return () => controller.abort();
  }, [userId]);

  if (error) return <p>Couldn't load: {error}</p>;
  return <h2>{user ? user.name : "Loading..."}</h2>;
}`,
    shows: [
      {
        concept: "when it runs",
        text: "React runs the effect after the component is on screen, not while it renders. The first render showed `Loading...` and sent 1 request, to `/api/users/1`; when the reply came, the heading changed to `Ana`.",
      },
      {
        concept: "the dependency array",
        text: "`[userId]` tells React to run the effect again only when `userId` changes: changing it from 1 to 2 sent a second request. With `[]`, the effect ran once, so after the prop became 2 the page still showed `Ana`. With no array at all, it ran after every render. Each reply set the user, which rendered and ran the effect, and the effect's `setUser(null)` rendered and ran it once more: 5 replies led to 11 requests, and after the 5th the page showed `Loading...` again.",
      },
      {
        concept: "cleanup",
        text: "The function the effect returns runs before the effect runs again, and when the component is removed. Here it calls `controller.abort()`: switching from user 1 to 2 aborted the request for 1, and so did removing the component before the reply. An aborted `fetch` rejects with an `AbortError`, which the `catch` ignores on purpose.",
      },
      {
        concept: "StrictMode",
        text: "Inside `<StrictMode>`, React's development build ran the effect, its cleanup and then the effect again on the first render: 2 requests for user 1, the first one aborted, and the page still ended on `Ana`. React does this only in development, to show up effects that don't clean up after themselves.",
      },
    ],
    notes: [
      "Run with React 19.3.1 and react-dom 19.3.1 in jsdom 29.1.1 on Node 25.7.0, with a stand-in `fetch` whose replies were sent by hand, so the order they arrived in could be chosen.",
      "A 404 reply resolves the `fetch` like any other, so the `res.ok` check is what turns it into an error: the page showed `Couldn't load: HTTP 404`.",
      "`setUser(null)` and `setError(null)` at the start of the effect clear the last user's name or error. With user 1 loaded, switching to 2 showed `Loading...` once the effect ran, then `Sam` when 2 replied.",
    ],
    watchOut:
      "Without the cleanup, a slow reply can overwrite a newer one. With the `return () => controller.abort();` line taken out, the page switched from user 1 to 2, showed `Sam` when 2 replied, then went back to `Ana` when the late reply for 1 arrived. With the line in, request 1 was aborted and the page stayed on `Sam`.",
  },
  {
    id: "python-traceback",
    fileName: "traceback.txt",
    sampleIsOutput: true,
    published: "2026-11-06",
    heading: "Python tracebacks",
    title: "Python traceback explained: read the stack trace",
    related: ["python", "json", "requirements-txt", "pyproject-toml"],
    lead: "Paste a Python traceback, the stack trace printed when a program crashes, and Vibe explains what went wrong: which line in your code failed, how the program got there and what the error on the last line means.",
    description:
      "Paste a Python traceback, the stack trace printed on a crash, and get the error explained in plain English, free online. The sample is a KeyError in a script.",
    sampleSummary: "What Python 3.14 printed when a short script that totals orders met an item with `quantity` where the code expected `qty`: one good line of output, then a traceback ending in `KeyError: 'qty'`.",
    sample: `$ python3 report.py
A1 25.0
Traceback (most recent call last):
  File "/home/sam/shop/report.py", line 19, in <module>
    main()
    ~~~~^^
  File "/home/sam/shop/report.py", line 16, in main
    print(order["id"], order_total(order))
                       ~~~~~~~~~~~^^^^^^^
  File "/home/sam/shop/report.py", line 10, in order_total
    return sum(item["price"] * item["qty"] for item in order["items"])
  File "/home/sam/shop/report.py", line 10, in <genexpr>
    return sum(item["price"] * item["qty"] for item in order["items"])
                               ~~~~^^^^^^^
KeyError: 'qty'`,
    shows: [
      {
        concept: "reading order",
        text: "`most recent call last` means the list runs from the first call at the top to the line that failed at the bottom: `main()` on line 19 called `order_total(order)` on line 16, and line 10 failed. The error itself is on the last line, so that's the place to start reading.",
      },
      {
        concept: "frames",
        text: "Each `File \"...\", line N, in name` entry is one call that was still running, with the line it had reached. `in <module>` is the script's top level. `in <genexpr>` is the generator expression inside `sum(...)`, which Python runs as its own small function, so line 10 appears twice.",
      },
      {
        concept: "the error line",
        text: "`KeyError: 'qty'` means the code asked a dictionary for a key it doesn't have, and names the key. The `~` and `^` marks under the code point at the part that failed, `item[\"qty\"]`. In orders.json, the second order's item has `\"quantity\": 3`, not `\"qty\"`.",
      },
      {
        concept: "chained errors",
        text: "When code catches one error and raises another, Python prints both tracebacks. A plain `raise ValueError(...)` inside `except KeyError` put `During handling of the above exception, another exception occurred:` between them. With `raise ... from e`, the line read `The above exception was the direct cause of the following exception:`.",
      },
    ],
    notes: [
      "Run with Python 3.14.7 in a test folder, which is why the paths start with /home/sam/shop. On your computer they show where your own script is.",
      "`A1 25.0` was printed before the traceback: the first order was fine, and output from before a crash stays on screen. The traceback goes to a different place, stderr: with `2>/dev/null` only `A1 25.0` was left. The script ended with exit code 1.",
    ],
    watchOut:
      "A quick fix can hide the problem instead of solving it. `item.get(\"qty\")` only moved the crash, to `TypeError: unsupported operand type(s) for *: 'int' and 'NoneType'`. `item.get(\"qty\", 1)` stopped the error but printed `A2 4`, counting 3 items as 1 without a word. Reading `quantity` when `qty` is missing printed the right `A2 12`.",
  },
  {
    id: "python-modulenotfound",
    fileName: "import-error.txt",
    sampleIsOutput: true,
    published: "2026-11-29",
    heading: "Python import errors",
    title: "No module named 'requests': ModuleNotFoundError",
    related: ["python", "python-traceback", "pip-error", "requirements-txt"],
    lead: "Paste a Python ModuleNotFoundError, such as \"No module named 'requests'\", and Vibe explains it in plain English: which Python ran your script, where the package went and how a virtual environment keeps the two together.",
    description:
      "Paste ModuleNotFoundError: No module named 'requests' and get it explained in plain English, free online. The sample is a Python script crash.",
    sampleSummary: "What a terminal showed when a short weather script that imports requests ran with the system Python 3.14.7, which doesn't have requests: the traceback, then which python3 ran and what happened when pip was asked through it.",
    sample: `$ python3 weather.py
Traceback (most recent call last):
  File "/home/dev/weather/weather.py", line 1, in <module>
    import requests
ModuleNotFoundError: No module named 'requests'
$ command -v python3
/usr/bin/python3
$ python3 -m pip install requests
/usr/bin/python3: No module named pip`,
    shows: [
      {
        concept: "the message",
        text: "`ModuleNotFoundError: No module named 'requests'` means the Python that ran the script looked for a package called requests and didn't find one. The traceback has one frame, line 1, `import requests`, so nothing after it ran; the run ended with exit code 1. The name in quotes is the name in the import line, which is what Python searched for.",
      },
      {
        concept: "which Python ran",
        text: "`command -v python3` printed `/usr/bin/python3` and `sys.prefix` printed `/usr`: the system Python. On this test system it has no pip at all: `pip install requests` answered `pip: command not found` with exit code 127, and `python3 -m pip install requests` answered `/usr/bin/python3: No module named pip`. Packages for this project need a Python of their own.",
      },
      {
        concept: "a virtual environment",
        text: "`python3 -m venv .venv` made one in the project folder, and `.venv/bin/python -m pip install` with the requirements file put requests 2.34.2 in it. `.venv/bin/python weather.py` then printed the 3 days, starting `Mon 30 Nov: high 14C, cloudy`, with exit code 0. Running pip as `python -m pip` through the same Python that runs the script keeps the package and the script together.",
      },
      {
        concept: "the venv not in use",
        text: "With the venv in place, `python3 weather.py` still failed with the same error: plain `python3` was still the system one. After `. .venv/bin/activate`, `command -v python3` printed `/home/dev/weather/.venv/bin/python3` and the script printed the forecast with exit code 0. A venv only counts for the commands that use its Python.",
      },
    ],
    notes: [
      "Run with Python 3.14.7 and pip 26.2.1 on Linux in a test folder mounted at /home/dev/weather, which is why the paths start with `/home/dev/weather`. On your computer they show where your own file is. The forecast came from Python's `http.server` on the same machine.",
      "The name in the error is the import name, not always the package name. `import yaml` failed with `No module named 'yaml'`, `pip install yaml` failed with `No matching distribution found for yaml`, and installing `PyYAML` made the script print `Lisbon`.",
    ],
    watchOut:
      "Installing again doesn't help when the script names another Python. With the venv activated, pip ended with `Successfully installed` and listed requests-2.34.2, yet `./weather.py` still failed with `No module named 'requests'`, because its first line was `#!/usr/bin/python3`, the system Python. With `#!/usr/bin/env python3` as the first line, the same command printed the forecast with exit code 0.",
  },
  {
    id: "git-push-rejected",
    fileName: "push-error.txt",
    sampleIsOutput: true,
    published: "2026-11-29",
    heading: "git push errors",
    title: "git push rejected (fetch first): what it means",
    related: ["git-rebase", "git-merge-conflict", "git-log", "git-diff"],
    lead: "Paste a git push error, such as \"! [rejected] main -> main (fetch first)\", and Vibe explains it in plain English: what the remote has that your copy doesn't, and how to bring it in without deleting anyone's work.",
    description:
      "Paste a git push error like ! [rejected] main -> main (fetch first) and get it explained in plain English, free online. The sample is a rejected push.",
    sampleSummary: "What git 2.55.0 printed when a clone of a small blog pushed a new post after a second clone had already pushed a README change: the remote, the rejected branch, the error and git's hints.",
    sample: `$ git push
To /home/dev/remote/blog.git
 ! [rejected]        main -> main (fetch first)
error: failed to push some refs to '/home/dev/remote/blog.git'
hint: Updates were rejected because the remote contains work that you do not
hint: have locally. This is usually caused by another repository pushing to
hint: the same ref. If you want to integrate the remote changes, use
hint: 'git pull' before pushing again.
hint: See the 'Note about fast-forwards' in 'git push --help' for details.`,
    shows: [
      {
        concept: "the message",
        text: "`! [rejected]` with `(fetch first)` means the remote's main has a commit this copy has never seen, so git refused to replace it, and the push ended with exit code 1. The `To` line names the remote, here `/home/dev/remote/blog.git`. The hints say what to do: bring in the other work with `git pull` before pushing again.",
      },
      {
        concept: "fetch first or non-fast-forward",
        text: "`git fetch` then `git status` said `Your branch and 'origin/main' have diverged,` with 1 different commit on each side: this copy's `Add the second post` and the other clone's `Reword the README`. `git log --oneline --graph --all` drew the 2 lines splitting after `Start the blog`. Pushing again after the fetch failed with `(non-fast-forward)` instead: the same problem, now that git knows the other commit.",
      },
      {
        concept: "rebase, then push",
        text: "`git pull --rebase` put the local commit on top of the remote one and printed `Successfully rebased and updated refs/heads/main.`, then `git push` printed `2e23ad4..16d8d0d` with exit code 0. The log now shows 3 commits in a row, with `Reword the README` kept. The local commit got a new hash, `16d8d0d` instead of `3d47844`, because a rebase rewrites it.",
      },
      {
        concept: "divergent branches",
        text: "Plain `git pull` stopped with `fatal: Need to specify how to reconcile divergent branches.` and exit code 128. Its hints list 3 settings, `pull.rebase false` to merge, `pull.rebase true` to rebase and `pull.ff only`, and say `--rebase` on the command line works for one pull, which is what the fix above used.",
      },
    ],
    notes: [
      "Run with git 2.55.0 on Linux in a test folder mounted at /home/dev, with a local repository at `/home/dev/remote/blog.git` standing in for GitHub, which is why the `To` line shows that path. On your computer it shows your own remote's address.",
      "When both copies changed the same line, the push failed with the same `(fetch first)`, and `git pull --rebase` stopped with `CONFLICT (content): Merge conflict in posts/hello.md`, leaving both versions in the file between `<<<<<<< HEAD` and `>>>>>>>` lines. Git's hint says to fix the file, `git add` it and run `git rebase --continue`.",
    ],
    watchOut:
      "`git push --force` makes the error go away by deleting the other work. It printed `(forced update)` with exit code 0, and origin/main then held only `Add the second post` and `Start the blog`: the other clone's `Reword the README` commit was gone from the remote, and `git pull` in that clone failed with the divergent-branches error. When an AI tool suggests --force for this error, fetch and read the other commit first.",
  },
  {
    id: "typescript-errors",
    fileName: "tsc-errors.txt",
    sampleIsOutput: true,
    published: "2026-11-29",
    heading: "TypeScript errors",
    title: "TypeScript TS2322, TS2345, TS2339 errors explained",
    related: ["typescript", "tsconfig", "js-typeerror", "npm-scripts"],
    lead: "Paste a TypeScript error, such as \"Type 'string' is not assignable to type 'number'\", and Vibe explains it in plain English: what the error code means, which value doesn't fit and why the code still runs without the check.",
    description:
      "Paste TypeScript errors like TS2322, TS2345 and TS2339 from tsc and get them explained in plain English, free online. The sample is a failed typecheck.",
    sampleSummary: "What TypeScript 5.9.3 printed when `npm run typecheck` ran `tsc --noEmit` on a short invoice script with strict mode on: 3 errors, each with the file, line, column, error code and message.",
    sample: `$ npm run typecheck

> invoice@1.0.0 typecheck
> tsc --noEmit

src/invoice.ts(16,28): error TS2322: Type 'string' is not assignable to type 'number'.
src/invoice.ts(24,31): error TS2345: Argument of type 'number | undefined' is not assignable to parameter of type 'number'.
  Type 'undefined' is not assignable to type 'number'.
src/invoice.ts(25,36): error TS2339: Property 'total' does not exist on type 'Invoice'.`,
    shows: [
      {
        concept: "reading tsc output",
        text: "Each error line is the file, (line,column), the error code and the message: `src/invoice.ts(16,28): error TS2322` points at line 16, column 28, the `\"12000\"` price. `npm run typecheck` ran `tsc --noEmit`, which printed 3 errors and ended with exit code 2. The code, such as TS2322, names the kind of mistake; the message after it gives this case.",
      },
      {
        concept: "the 3 codes",
        text: "TS2322: a value doesn't match its declared type, here the text `\"12000\"` where LineItem says `price: number`. TS2345: an argument doesn't match the parameter; `discount?: number` can be undefined, and `money` takes only a number. TS2339: the code reads a property the type doesn't have, `invoice.total`; Invoice has only id, items and discount.",
      },
      {
        concept: "the fix that worked",
        text: "The price became the number 12000, the discount call became `money(invoice.discount ?? 0)`, and the total is now worked out as `subtotal - (invoice.discount ?? 0)` instead of read from a property that doesn't exist. tsc printed nothing, and `node src/invoice.ts` printed `Subtotal $174.00` and `Total $174.00` with exit code 0.",
      },
      {
        concept: "Node.js runs it anyway",
        text: "Node.js 25.7.0 ran the unfixed file without a word about types: `node src/invoice.ts` printed `Subtotal $12000240030.00`, `Discount $NaN` and `Total $NaN` with exit code 0. The text price was joined to the tax as text, and the next item's total was added to the end of it. Node.js runs the JavaScript and ignores the types; only tsc checks them.",
      },
    ],
    notes: [
      "Run with TypeScript 5.9.3, Node.js 25.7.0 and npm 11.10.1 on Linux in a test folder mounted at /home/dev/invoice, with `\"strict\": true` in tsconfig.json. tsc prints paths from the project folder, so yours start with your own folder names.",
      "With `--pretty`, tsc printed in color, each error as `src/invoice.ts:16:28 - error TS2322`, then the line with `~~~~~` under the value, and for TS2322 also the line where `price` is declared. It ended with `Found 3 errors in the same file, starting at: src/invoice.ts:16`.",
    ],
    watchOut:
      "Silencing the errors keeps the wrong numbers. With `\"12000\" as any`, `invoice.discount!` and a `// @ts-ignore` line, tsc printed nothing, and the run printed the same `Subtotal $12000240030.00`, `Discount $NaN` and `Total $NaN` with exit code 0. When an AI tool fixes type errors this way, run the code and read what it prints.",
  },
  {
    id: "csharp-nullreference",
    fileName: "order-labels.txt",
    sampleIsOutput: true,
    published: "2026-11-29",
    heading: "C# null references",
    title: "NullReferenceException in C#, explained",
    related: ["csharp", "java-stack-trace", "js-typeerror", "json"],
    lead: "Paste a C# null reference error, such as NullReferenceException, and Vibe explains it in plain English: which line read through a null, why that value was never set and how to handle it.",
    description:
      "Paste C#'s NullReferenceException, Object reference not set to an instance of an object, and get it explained in plain English. The sample is a dotnet run.",
    sampleSummary: "What dotnet run printed with .NET SDK 10.0.404 when the 5th order in a list had no customer: the compiler's nullable warning, the 4 lines printed before the crash, and the exception with its 2 stack frames. Nothing is left out.",
    sample: `$ dotnet run
/home/dev/orders/Program.cs(20,21): warning CS8618: Non-nullable property 'Customer' must contain a non-null value when exiting constructor. Consider adding the 'required' modifier or declaring the property as nullable. [/home/dev/orders/orders.csproj]
Order 1042: Dev Team
Order 1043: Ops Team
Order 1044: Dev Team
Order 1045: QA Team
Unhandled exception. System.NullReferenceException: Object reference not set to an instance of an object.
   at Program.<<Main>$>g__Label|0_0(Order order) in /home/dev/orders/Program.cs:line 15
   at Program.<Main>$(String[] args) in /home/dev/orders/Program.cs:line 12`,
    shows: [
      {
        concept: "the message",
        text: "`Object reference not set to an instance of an object.` means code read a member through a variable that held null. Order 1046 was created without a Customer, so `order.Customer.Name` read Name from nothing. The top frame, `Program.cs:line 15`, is where it failed, inside Label; `line 12` is the call in the loop. Exit code 134.",
      },
      {
        concept: "the warnings before it",
        text: "The compiler saw it coming. `warning CS8618` said Customer can still be null when an Order's constructor finishes, and with the property declared as `Customer?` the warning moved to the line itself: `warning CS8602: Dereference of a possibly null reference.` The build still succeeded, and the run crashed the same way.",
      },
      {
        concept: "the fix that worked",
        text: "With Customer declared as `Customer?`, `order.Customer?.Name ?? \"no customer\"` reads Name only when there is a customer and falls back otherwise. Every order printed, ending with `Order 1046: no customer`, exit code 0.",
      },
      {
        concept: "FirstOrDefault",
        text: "`FirstOrDefault` returns the type's default when nothing matches; for a class like Order that's null. Looking up order 2000 and printing `order.Id` crashed with the same exception at `Program.cs:line 8`, after the same CS8602 warning on that line. Check the result for null before using it.",
      },
    ],
    notes: [
      "Run with .NET SDK 10.0.404 (net10.0, from dotnet new console, Nullable enabled) on Linux, in a test folder mounted at /home/dev/orders, with telemetry and the first-run message turned off.",
      "Marking the property `required` moves the check to build time: `error CS9035: Required member 'Order.Customer' must be set in the object initializer` pointed at `Program.cs(7,5)`, the order with no customer, and the build failed.",
    ],
    watchOut:
      "`order.Customer!.Name` makes the warnings go away: the build reported `0 Warning(s)`. The `!` only tells the compiler to stop checking. At run time the same order crashed with the same NullReferenceException at line 15.",
  },
  {
    id: "java-classnotfound",
    fileName: "report-run.txt",
    sampleIsOutput: true,
    published: "2026-11-29",
    heading: "Java classpath errors",
    title: "ClassNotFoundException in Java, explained",
    related: ["java", "java-stack-trace", "kotlin", "sql"],
    lead: "Paste a Java class loading error, such as ClassNotFoundException, and Vibe explains it in plain English: which class Java looked for, where it looked and what to add to the classpath.",
    description:
      "Paste Java's ClassNotFoundException, NoClassDefFoundError or Could not find or load main class and get it explained in plain English. The sample loads a driver.",
    sampleSummary: "What Temurin JDK 25 printed when a report program compiled into out/ loaded the PostgreSQL JDBC driver with Class.forName and ran with only out/ on the classpath: the exception and its 7-frame stack trace, after the javac and java commands. Nothing is left out.",
    sample: `$ javac -d out $(find src -name "*.java") && java -cp out com.example.report.Main
Exception in thread "main" java.lang.ClassNotFoundException: org.postgresql.Driver
	at java.base/jdk.internal.loader.BuiltinClassLoader.loadClass(BuiltinClassLoader.java:580)
	at java.base/java.lang.ClassLoader.loadClass(ClassLoader.java:490)
	at java.base/java.lang.Class.forName0(Native Method)
	at java.base/java.lang.Class.forName(Class.java:467)
	at java.base/java.lang.Class.forName(Class.java:458)
	at com.example.report.Db.loadDriver(Db.java:5)
	at com.example.report.Main.main(Main.java:5)`,
    shows: [
      {
        concept: "the message",
        text: "`java.lang.ClassNotFoundException: org.postgresql.Driver` means Java searched the classpath for that class and didn't find it. The classpath was only `-cp out`, the program's own compiled classes, and the driver lives in a jar. The last 2 frames show who asked: `Db.loadDriver(Db.java:5)`, called from `Main.main(Main.java:5)`.",
      },
      {
        concept: "where Java looked",
        text: "The jar was right there: `ls` listed `postgresql-42.7.15.jar` in `lib`. Java doesn't look inside `lib` on its own. It reads only the paths given with `-cp`, and here that was `out`.",
      },
      {
        concept: "the fix that worked",
        text: "`-cp out:lib/postgresql-42.7.15.jar` lists both, separated by a colon (a semicolon on Windows). The driver loaded, `Loaded org.postgresql.Driver 42.7.15`, and the report printed `Total: $152.75`.",
      },
      {
        concept: "NoClassDefFoundError",
        text: "`NoClassDefFoundError: com/example/report/Money` is the same problem for a class that existed at compile time. With Money.class deleted after javac, `Main.java:6` failed when it first used Money, and the `Caused by: java.lang.ClassNotFoundException` line names the class.",
      },
    ],
    notes: [
      "Run with Eclipse Temurin JDK 25.0.5.1 on Linux, in a test folder mounted at /home/dev/report, with postgresql-42.7.15.jar from Maven Central. Nothing connected to a database.",
      "The main class needs its package: `java -cp out:lib/postgresql-42.7.15.jar Main` gave `Error: Could not find or load main class Main`, because the class is com.example.report.Main.",
    ],
    watchOut:
      "Setting `-cp` to the driver jar alone leaves out the program's own classes: `Error: Could not find or load main class com.example.report.Main`, exit code 1. List every folder and jar the program needs.",
  },
  {
    id: "python-unicodedecodeerror",
    fileName: "expenses-report.txt",
    sampleIsOutput: true,
    published: "2026-11-29",
    heading: "Python decode errors",
    title: "UnicodeDecodeError: 'utf-8' codec, explained",
    related: ["python", "python-traceback", "csv", "pip-error"],
    lead: "Paste a Python decode error, such as UnicodeDecodeError, and Vibe explains it in plain English: which byte broke the read, what encoding the file is really in and how to open it right.",
    description:
      "Paste Python's UnicodeDecodeError, 'utf-8' codec can't decode byte, and get it explained in plain English. The sample reads a CSV saved as Windows-1252.",
    sampleSummary: "What Python 3.14 printed when a script read a 4-line expenses CSV, saved as Windows-1252, with csv.DictReader and the default UTF-8: the traceback through the csv module and the error naming byte 0xe9 at position 31. Nothing is left out.",
    sample: `$ python3 report.py
Traceback (most recent call last):
  File "/home/dev/budget/report.py", line 4, in <module>
    for row in csv.DictReader(f):
               ~~~~~~~~~~~~~~^^^
  File "/usr/lib/python3.14/csv.py", line 176, in __next__
    self.fieldnames
  File "/usr/lib/python3.14/csv.py", line 163, in fieldnames
    self._fieldnames = next(self.reader)
                       ~~~~^^^^^^^^^^^^^
  File "<frozen codecs>", line 325, in decode
UnicodeDecodeError: 'utf-8' codec can't decode byte 0xe9 in position 31: invalid continuation byte`,
    shows: [
      {
        concept: "the message",
        text: "`'utf-8' codec can't decode byte 0xe9 in position 31: invalid continuation byte` means Python read the file as UTF-8, its default here, and byte 31 isn't valid UTF-8. The file was saved as Windows-1252, where 0xe9 is é, the é in Café. Your own code is the first frame: `line 4, in <module>`.",
      },
      {
        concept: "finding the encoding",
        text: "`file expenses.csv` said `CSV ISO-8859 text`, so not UTF-8, and `xxd` showed the byte in place: `Caf.`, with `66e9` for f and é. UTF-8 stores é as 2 bytes, c3 a9, so a lone e9 breaks it.",
      },
      {
        concept: "the fix that worked",
        text: "`encoding=\"cp1252\"` tells open() how the file was written. All 3 rows printed, `Café latte` and `Crème brûlée` included, exit code 0.",
      },
      {
        concept: "pandas read_csv",
        text: "`pd.read_csv` fails the same way inside pandas' C parser: `can't decode byte 0xe9 in position 3`, counted from the start of the field this time. The same `encoding=\"cp1252\"` fixed it there, and the table printed.",
      },
    ],
    notes: [
      "Run with Python 3.14.7, pandas 3.1.1 and numpy 2.5.5 on Linux with LANG=C.UTF-8, in a test folder mounted at /home/dev/budget. The CSV was written as Windows-1252.",
      "A UTF-16 file fails at the first byte: `file` said `UTF-16, little-endian text`, and Python gave `can't decode byte 0xff in position 0: invalid start byte`, 0xff being the start of the byte order mark. With `encoding=\"utf-16\"` the first row read correctly.",
    ],
    watchOut:
      "`errors=\"ignore\"` makes the error go away by dropping every byte it can't read. The script ran with exit code 0 and printed `Caf latte` and `Crme brle`: the data is quietly wrong.",
  },
  {
    id: "package-lock",
    fileName: "package-lock.json",
    sampleIsOutput: true,
    published: "2026-11-06",
    heading: "package-lock.json files",
    title: "package-lock.json explained, entry by entry",
    related: ["json", "npm-scripts", "gitignore"],
    lead: "Paste a package-lock.json and Vibe explains what it pins: the exact version of every package, where npm downloaded it, the hash that proves the file is the same, and why one package can sit inside another.",
    description:
      "Paste a package-lock.json and get it explained in plain English, free online. The sample is 3 packages from a small project's lock file, one nested.",
    sampleSummary: "Lines 15 to 35 of the package-lock.json npm 11.10.1 wrote for a project whose package.json asks for `debug` `^2.6.9` and `ms` `^2.1.1`, after `npm install ms@2.1.1`.",
    sample: `$ sed -n '15,35p' package-lock.json
    "node_modules/debug": {
      "version": "2.6.9",
      "resolved": "https://registry.npmjs.org/debug/-/debug-2.6.9.tgz",
      "integrity": "sha512-bC7ElrdJaJnPbAP+1EotYvqZsb3ecl5wi6Bfi6BJTUcNowp6cvspg0jXznRTKDjm/E7AdgFBVeAPVMNcKGsHMA==",
      "license": "MIT",
      "dependencies": {
        "ms": "2.0.0"
      }
    },
    "node_modules/debug/node_modules/ms": {
      "version": "2.0.0",
      "resolved": "https://registry.npmjs.org/ms/-/ms-2.0.0.tgz",
      "integrity": "sha512-Tpp60P6IUJDTuOq/5Z8cdskzJujfwqfOTkrwIwj7IRISpnkJnT6SyJ4PCPnGMoFjC9ddhal5KVIYtAt97ix05A==",
      "license": "MIT"
    },
    "node_modules/ms": {
      "version": "2.1.1",
      "resolved": "https://registry.npmjs.org/ms/-/ms-2.1.1.tgz",
      "integrity": "sha512-tgp+dl5cGk28utYktBsrFqA7HKgrhgPsg6Z/EfhWI4gl1Hwq8B/GmY/0oXZ6nF8hDVesS/FpnYaD/kOWhYQvyg==",
      "license": "MIT"
    }`,
    shows: [
      {
        concept: "version and resolved",
        text: "Each key is a folder npm creates, and `version` is the exact version that goes in it. package.json asks for a range, `^2.1.1`, meaning 2.1.1 or any newer 2.x. The lock pins one answer, `2.1.1`, so every `npm ci` installs that same version. `resolved` is the address the file was downloaded from.",
      },
      {
        concept: "integrity",
        text: "`integrity` is a fingerprint of the downloaded file: its SHA-512 hash, written in base64. Downloading each of the 3 `resolved` files and hashing it gave exactly these values. With one character of the `ms` hash changed and an empty npm cache, `npm ci` stopped with `EINTEGRITY` and `integrity checksum failed`.",
      },
      {
        concept: "nested packages",
        text: "`debug` 2.6.9 needs `ms` `2.0.0` exactly, but the project asked for `^2.1.1`. Both can't sit in `node_modules/ms`, so npm gave debug its own copy at `node_modules/debug/node_modules/ms`. After `npm ci`, `ms` looked up from the project resolved to 2.1.1, and from debug's folder to 2.0.0.",
      },
      {
        concept: "npm ci and npm install",
        text: "`npm ci` installs exactly what the lock says, or nothing. After `is-odd` was added to package.json but not to the lock, it stopped with `EUSAGE`, `Missing: is-odd@3.0.1 from lock file` and exit code 1. `npm install` with the same change worked out the new versions and added `node_modules/is-odd` and `node_modules/is-number` to the lock.",
      },
    ],
    notes: [
      "Run with npm 11.10.1 on Node 25.7.0, against the public npm registry. `lockfileVersion` 3, at the top of the full file, is the format npm 9 and later write.",
      "The sample leaves out the first 14 lines, which hold the project's own name and version, `lockfileVersion` and the ranges copied from package.json, and the 2 closing lines.",
    ],
    watchOut:
      "Deleting the lock to make an error go away quietly changes your versions. With the lock gone, `npm install` picked `ms` 2.1.3, the newest version in the `^2.1.1` range, not the 2.1.1 the project had been running. Commit package-lock.json, and use `npm ci` on servers and in CI so they install what you tested.",
  },
  {
    id: "eacces",
    fileName: "eacces.txt",
    sampleIsOutput: true,
    published: "2026-11-29",
    heading: "EACCES errors",
    title: "EACCES: permission denied on port 80 or a file",
    related: ["lsof", "chmod", "systemd", "npm-error"],
    lead: "Paste a Node.js EACCES error, such as \"listen EACCES: permission denied 0.0.0.0:80\", and Vibe explains it in plain English: what the program asked the system for, why the system refused and what to change instead of running it as root.",
    description:
      "Paste Error: listen EACCES: permission denied 0.0.0.0:80 and get it explained in plain English, free online. The sample is a Node.js server crash.",
    sampleSummary: "What Node.js 25.7.0 printed when a small status server, run as an ordinary user, tried to listen on port 80: the unhandled error event, the error with the address, the stack and the error's fields. Left out of the box: 6 stack lines from Node.js's own module loader, between `server.js:12:8` and `Emitted 'error' event`.",
    sample: `$ node server.js
node:events:486
      throw er; // Unhandled 'error' event
      ^

Error: listen EACCES: permission denied 0.0.0.0:80
    at Server.setupListenHandle [as _listen2] (node:net:1986:21)
    at listenInCluster (node:net:2065:12)
    at Server.listen (node:net:2170:7)
    at Object.<anonymous> (/home/dev/status-app/server.js:12:8)
Emitted 'error' event on Server instance at:
    at emitErrorNT (node:net:2044:8)
    at process.processTicksAndRejections (node:internal/process/task_queues:90:21) {
  code: 'EACCES',
  errno: -13,
  syscall: 'listen',
  address: '0.0.0.0',
  port: 80
}

Node.js v25.7.0`,
    shows: [
      {
        concept: "the message",
        text: "`Error: listen EACCES: permission denied 0.0.0.0:80` means the system refused the `listen` call: the program asked to open port 80 on every IPv4 address and wasn't allowed to. The fields at the end say the same in parts: `code: 'EACCES'`, `syscall: 'listen'` and `port: 80`. The one line from the project is `/home/dev/status-app/server.js:12:8`, the `server.listen` call; the run ended with exit code 1.",
      },
      {
        concept: "why port 80",
        text: "`id -u` printed `1000`: an ordinary user, not root. On this Linux system the lowest port an ordinary user may open is `1024`, read from `/proc/sys/net/ipv4/ip_unprivileged_port_start`. Port 80 is below that, so the listen was refused for this user.",
      },
      {
        concept: "the second EACCES",
        text: "With `PORT=8080` the server started and printed `status app on port 8080`, but the first request crashed it with another EACCES: `Error: EACCES: permission denied, open '/var/log/status-app.log'`. The folder is `drwxr-xr-x 9 root root`, so only root can create files in it. curl got `curl: (52) Empty reply from server` and the server ended with `node exit: 1`.",
      },
      {
        concept: "the fix that worked",
        text: "With `PORT=8080 LOG_FILE=./status.log`, the server printed `status app on port 8080`, curl got `status: ok`, and status.log got the request, `GET /`. Both settings come from environment variables that server.js already reads, so no code changed and nothing needed root.",
      },
    ],
    notes: [
      "Run with Node.js 25.7.0 and npm 11.10.1 on Linux as user 1000, in a test folder mounted at /home/dev/status-app, which is why the paths start with `/home/dev/status-app`. On your computer they show where your own file is. For the log runs the real /var/log was mounted writable, so the refusal came from its owner and permissions, not from a read-only test setup.",
      "`npm start` printed the same error, with the same stack, after its `> node server.js` line, and also ended with exit code 1.",
    ],
    watchOut:
      "An error handler that logs and carries on hides the crash. With `server.on('error'` printing `server error: EACCES, carrying on`, node ended with `node exit: 0` and nothing listening, and curl got `Failed to connect to 127.0.0.1:80`. A clean exit code here meant the server never started.",
  },
  {
    id: "ssl-certificate-error",
    fileName: "certificate-error.txt",
    sampleIsOutput: true,
    published: "2026-11-29",
    heading: "TLS certificate errors",
    title: "unable to get local issuer certificate, explained",
    related: ["curl", "http-headers", "env", "javascript"],
    lead: "Paste a certificate error, such as \"unable to get local issuer certificate\", and Vibe explains it in plain English: which certificate couldn't be traced to one you trust, and how to fix the trust without switching checks off.",
    description:
      "Paste unable to get local issuer certificate or CERT_HAS_EXPIRED and get it explained in plain English, free online. The sample is a failed Node.js fetch.",
    sampleSummary: "What Node.js 25.7.0 printed when a short price report fetched from a local HTTPS server whose certificate came from a private certificate authority: fetch failed, the cause, its stack and the code. The server was started first; its command is left out.",
    sample: `$ node report.mjs
node:internal/modules/run_main:107
    triggerUncaughtException(
    ^

[TypeError: fetch failed] {
  [cause]: Error: unable to get local issuer certificate
      at TLSSocket.onConnectSecure (node:internal/tls/wrap:1648:34)
      at TLSSocket.emit (node:events:508:20)
      at TLSSocket._finishInit (node:internal/tls/wrap:1094:8)
      at ssl.onhandshakedone (node:internal/tls/wrap:880:12) {
    code: 'UNABLE_TO_GET_ISSUER_CERT_LOCALLY'
  }
}

Node.js v25.7.0`,
    shows: [
      {
        concept: "the message",
        text: "`TypeError: fetch failed` only says the request didn't complete; the reason is under `[cause]`: `unable to get local issuer certificate`, code `UNABLE_TO_GET_ISSUER_CERT_LOCALLY`. Node.js couldn't trace the server's certificate back to a certificate authority it trusts, so no data came back and the run ended with exit code 1. curl failed on the same address with `curl: (60)` and `unable to get local issuer certificate (20)`.",
      },
      {
        concept: "the chain",
        text: "`openssl s_client` listed what the server sent: `0 s:CN=localhost`, issued by `Dev Proxy CA`, and `1 s:CN=Dev Proxy CA`, issued by `Dev Root CA`. Dev Root CA wasn't among the trusted roots, and openssl ended with `Verify return code: 20 (unable to get local issuer certificate)`. The server sent its own certificate and the one between; the root at the top has to be one the client already trusts.",
      },
      {
        concept: "the fix that worked",
        text: "`NODE_EXTRA_CA_CERTS=certs/root.pem` added that root to the ones Node.js trusts, and the report printed `Coffee: $3.50` and `Bagel: $2.25` with exit code 0. For curl, `--cacert certs/root.pem`, which checks against that file instead of curl's default list, worked too. Get the root certificate from whoever runs the server or proxy.",
      },
      {
        concept: "expired certificates",
        text: "With the root trusted, an expired certificate failed differently: `certificate has expired`, code `CERT_HAS_EXPIRED`, and curl said `certificate has expired (10)`. That certificate's end date was 1 Feb 2025. Trusting more roots doesn't change this one; the server needs a new certificate.",
      },
    ],
    notes: [
      "Run with Node.js 25.7.0, OpenSSL 3.6.3 and curl 8.21.0 on Linux, against a local HTTPS server in a test folder mounted at /home/dev/shop. Each run made a new private chain: Dev Root CA signed Dev Proxy CA, which signed the localhost certificate.",
      "When the server sent only its own certificate, without Dev Proxy CA, Node.js said `unable to verify the first certificate` with code `UNABLE_TO_VERIFY_LEAF_SIGNATURE`, and suggested `--use-system-ca` in case the root is installed in the system's certificate store.",
    ],
    watchOut:
      "`NODE_TLS_REJECT_UNAUTHORIZED=0` makes the error go away by turning certificate checks off for the whole process. Node.js printed a warning that this `makes TLS connections and HTTPS requests insecure`, then the prices, with exit code 0. Against the expired certificate it printed the prices too: with checks off, no certificate problem is reported at all.",
  },
  {
    id: "python-indentationerror",
    fileName: "indent-error.txt",
    sampleIsOutput: true,
    published: "2026-11-29",
    heading: "Python indent errors",
    title: "IndentationError: unexpected indent in Python",
    related: ["python-traceback", "python", "pyproject-toml", "yaml"],
    lead: "Paste a Python indentation error, such as IndentationError: unexpected indent, and Vibe explains it in plain English: which line Python stopped at, what the whitespace around it really is and how to line it up.",
    description:
      "Paste a Python IndentationError or TabError and get it explained in plain English, free online. The sample is an unexpected indent from a pasted line.",
    sampleSummary: "What Python 3.14 printed when a package's module had one pasted line indented deeper than the line above it: the import that loaded the file, the file and line, the line itself and the error.",
    sample: `$ python3 -m invoices march.csv
Traceback (most recent call last):
  File "<frozen runpy>", line 203, in _run_module_as_main
  File "<frozen runpy>", line 88, in _run_code
  File "/home/dev/billing/invoices/__main__.py", line 3, in <module>
    from invoices.totals import invoice_total
  File "/home/dev/billing/invoices/totals.py", line 9
    total += qty * float(row["price"])
IndentationError: unexpected indent`,
    shows: [
      {
        concept: "the message",
        text: "`IndentationError: unexpected indent` means a line starts further right than Python allows at that point. Python reads indentation as structure, so `line 9` of totals.py looked like the start of a new block when nothing above it opened one. The file never ran: the error came while `from invoices.totals import invoice_total` was loading it.",
      },
      {
        concept: "seeing the whitespace",
        text: "`cat -A` prints whitespace exactly, with `^I` for a tab and `$` at each line end. Line 8, `qty = int(row[\"qty\"])`, starts after 12 spaces and line 9 after 16, so line 9 sat one level deeper than line 8, which doesn't open a block.",
      },
      {
        concept: "the fix that worked",
        text: "Moving line 9 left to the same 12 spaces as line 8 put it back inside the loop, and the script printed `march.csv: total 90.00`, the sum of all 3 rows, exit code 0.",
      },
      {
        concept: "tabs and spaces",
        text: "With line 9 indented by two tabs instead, Python stopped with `TabError: inconsistent use of tabs and spaces in indentation`, and `cat -A` showed `^I^Itotal`. Python stops when a line's level would depend on how wide a tab is, so it won't mix tab and space indents in one block.",
      },
    ],
    notes: [
      "Run with Python 3.14.7 on Linux, as `python3 -m invoices march.csv` in a test folder mounted at /home/dev/billing. The two `<frozen runpy>` lines come from running a package with -m.",
      "When the pasted lines lost all their indent, Python named the line above the problem: `IndentationError: expected an indented block after 'for' statement on line 7`, reported at line 8, the first line that should have been inside the loop.",
    ],
    watchOut:
      "Replacing every tab with 4 spaces makes the TabError go away, but here the two tabs became 8 spaces, the `for` line's own level. The line moved out of the loop, no error appeared, and the script printed `march.csv: total 45.00`, only the last row, instead of 90.00.",
  },
  {
    id: "prisma-schema",
    fileName: "prisma/schema.prisma",
    published: "2026-11-06",
    title: "What is a Prisma schema? Explained with a sample",
    related: ["sql", "sqlite", "sql-joins", "env"],
    lead: "Paste a Prisma schema and Vibe explains the tables it describes: each model and field, what `?`, `@id` and `@default` do, and how two models point at each other.",
    description:
      "Paste a schema.prisma file and get it explained in plain English, free online. The sample is a small blog's schema: users and their posts.",
    sampleSummary: "A schema.prisma for a small blog, of the kind an AI assistant writes when asked for users and posts: a generator, a SQLite datasource and 2 models joined by a relation.",
    sample: `generator client {
  provider = "prisma-client"
  output   = "../src/generated/prisma"
}

datasource db {
  provider = "sqlite"
}

model User {
  id        Int      @id @default(autoincrement())
  email     String   @unique
  name      String?
  posts     Post[]
  createdAt DateTime @default(now())
}

model Post {
  id        Int     @id @default(autoincrement())
  title     String
  published Boolean @default(false)
  author    User    @relation(fields: [authorId], references: [id], onDelete: Cascade)
  authorId  Int
}`,
    shows: [
      {
        concept: "models and fields",
        text: "Each `model` becomes a table and each field a column, written as name, type, then attributes, except relation fields like `author` and `posts`, which link tables instead of storing a value. `prisma migrate diff` turned `model User` into `CREATE TABLE \"User\"`. `name String?` became `\"name\" TEXT` and a new user with no name stored `NULL`; without the `?` it became `\"name\" TEXT NOT NULL`.",
      },
      {
        concept: "attributes",
        text: "`@id` marks the primary key and `@default(autoincrement())` gives each new row the next number: the first user got id 1. `@unique` on `email` became a unique index: adding a second `ana@example.com` failed with `UNIQUE constraint failed: User.email`. `@default(now())` became `DEFAULT CURRENT_TIMESTAMP`, which filled `createdAt`, and `@default(false)` left a new post unpublished.",
      },
      {
        concept: "relations",
        text: "`author User @relation(...)` says `authorId` holds a `User`'s `id`, and became a foreign key: a post for user 99, who doesn't exist, failed with `FOREIGN KEY constraint failed`. `posts Post[]` is the other side, a list with no column of its own. Without it, `prisma validate` stopped: the relation field `author` `is missing an opposite relation field on the model User`.",
      },
      {
        concept: "the generator and datasource",
        text: "`generator client` tells `prisma generate` to write the code your app uses to query the database: it wrote client.ts and the files next to it into src/generated/prisma, the `output` folder. `datasource db` names the database type, here SQLite. In Prisma 7 the address the command line tool uses lives in prisma.config.ts, and your app passes its own connection to `new PrismaClient()`: with `url = env(\"DATABASE_URL\")` added here, `prisma validate` stopped, saying the datasource property `url` is no longer supported in schema files.",
      },
    ],
    notes: [
      "Run with Prisma 7.10.1 and SQLite 3.53.4: `prisma validate` passed, `prisma migrate diff --from-empty` printed the SQL, and that SQL was run against an empty SQLite file with foreign keys switched on.",
      "`onDelete: Cascade` made the foreign key `ON DELETE CASCADE`: deleting a user with 2 posts left 0 posts. With it taken out, Prisma wrote `ON DELETE RESTRICT` instead, and deleting a user who still had a post failed and left the user in place.",
    ],
    watchOut:
      "Changing this file doesn't change your database. The tables only change when you run a command such as `prisma migrate dev` or `prisma db push`, and your app's query code only changes when `prisma generate` runs. Before applying a migration, read the SQL it will run: making `name` required became `\"name\" TEXT NOT NULL`, which a table that already has users without a name can't hold.",
  },
  {
    id: "js-not-a-function",
    fileName: "report-error.txt",
    sampleIsOutput: true,
    published: "2026-11-29",
    heading: "“is not a function” errors",
    title: "TypeError: x is not a function in JavaScript",
    related: ["js-typeerror", "javascript", "json", "http-headers"],
    lead: "Paste a JavaScript error, such as TypeError: orders.map is not a function, and Vibe explains it in plain English: what the value really was, where it came from and why calling it failed.",
    description:
      "Paste a TypeError: x is not a function from Node.js or the browser and get it explained in plain English. The sample is .map on an API reply object.",
    sampleSummary: "What Node.js 25 printed when a report script called .map on an API reply that was an object holding an orders array: the line with a caret, the error and the stack. The test API was started first; its command is left out.",
    sample: `$ node report.js
/home/dev/orders-report/report.js:4
  return orders.map((o) => \`\${o.id}  \${o.customer.padEnd(8)} \${o.total.toFixed(2)}\`).join("\\n");
                ^

TypeError: orders.map is not a function
    at renderOrders (/home/dev/orders-report/report.js:4:17)
    at main (/home/dev/orders-report/report.js:10:15)
    at process.processTicksAndRejections (node:internal/process/task_queues:104:5)

Node.js v25.7.0`,
    shows: [
      {
        concept: "the message",
        text: "`TypeError: orders.map is not a function` means the code called `orders.map` as a function, but the value in orders had nothing called map. Arrays have one; this value wasn't an array. The caret and `report.js:4:17` mark the call. `at main (/home/dev/orders-report/report.js:10:15)` is the line that passed the value in; it came from `await res.json()` on line 9.",
      },
      {
        concept: "what arrived",
        text: "Logging the reply showed `object false [ 'page', 'total_pages', 'orders' ]`: an object, not an array, with the list one level down under orders. Paged APIs often wrap their list with page details like this.",
      },
      {
        concept: "the fix that worked",
        text: "Mapping over `body.orders` instead printed the 3 rows, starting with `A1041  Acme Co  120.50`, exit code 0.",
      },
      {
        concept: "res.json",
        text: "In a server written with plain `node:http`, `res.json(orders)` crashed with `TypeError: res.json is not a function` on the first request, and curl got `Empty reply from server`. `res.json` comes from Express; the response object in node:http doesn't have it.",
      },
    ],
    notes: [
      "Run with Node.js 25.7.0 on Linux, against Python's http.server serving api/orders.json on 127.0.0.1:8000, in a test folder mounted at /home/dev/orders-report.",
      "`const formatTotal = require(\"./format\")` on a file ending in `module.exports = { formatTotal };` gave `TypeError: formatTotal is not a function`: require returned an object holding the function, not the function itself.",
    ],
    watchOut:
      "Guarding with `Array.isArray(orders) ? orders : []` stops the crash, but the script then printed `0 orders` and an empty list, exit code 0. The 3 orders were still in the reply under orders; the guard hid them instead of reading them.",
  },
  {
    id: "npm-eresolve",
    fileName: "eresolve.txt",
    sampleIsOutput: true,
    published: "2026-11-29",
    heading: "npm ERESOLVE errors",
    title: "npm ERESOLVE unable to resolve dependency tree",
    related: ["npm-error", "package-lock", "npm-scripts", "javascript"],
    lead: "Paste an npm ERESOLVE error, such as unable to resolve dependency tree, and Vibe explains it in plain English: which package wants which version, why npm refused and what to upgrade.",
    description:
      "Paste an npm ERESOLVE peer dependency error and get it explained in plain English, free online. The sample is React 19 against a React 18 peer range.",
    sampleSummary: "What npm 11 printed when a React 19 app depended on react-helmet-async 1.3.0, whose peer range stops at React 18: what npm found, the dependency it couldn't satisfy and the flags it suggests. Nothing is left out.",
    sample: `$ npm install --no-audit --no-fund
npm error code ERESOLVE
npm error ERESOLVE unable to resolve dependency tree
npm error
npm error While resolving: storefront@1.0.0
npm error Found: react@19.3.1
npm error node_modules/react
npm error   react@"19.3.1" from the root project
npm error
npm error Could not resolve dependency:
npm error peer react@"^16.6.0 || ^17.0.0 || ^18.0.0" from react-helmet-async@1.3.0
npm error node_modules/react-helmet-async
npm error   react-helmet-async@"1.3.0" from the root project
npm error
npm error Fix the upstream dependency conflict, or retry
npm error this command with --force or --legacy-peer-deps
npm error to accept an incorrect (and potentially broken) dependency resolution.
npm error
npm error
npm error For a full report see:
npm error /home/dev/.npm/_logs/2026-11-29T11_18_17_427Z-eresolve-report.txt
npm error A complete log of this run can be found in: /home/dev/.npm/_logs/2026-11-29T11_18_17_427Z-debug-0.log`,
    shows: [
      {
        concept: "the message",
        text: "`ERESOLVE unable to resolve dependency tree` means npm couldn't find one set of versions that satisfies every package. Read it in two halves: `Found: react@19.3.1` is what the project asks for, and `peer react@\"^16.6.0 || ^17.0.0 || ^18.0.0\" from react-helmet-async@1.3.0` is what that package says it works with. 19 isn't in that range.",
      },
      {
        concept: "the peer range",
        text: "`npm view react-helmet-async@1.3.0 peerDependencies` printed the same React 18 ceiling, and asking for the latest release showed `version = '3.2.0'` with `^19.0.0` added to its peer range. The way out is a release that supports your React, not a flag.",
      },
      {
        concept: "the fix that worked",
        text: "Pinning 3.2.0 installed cleanly, `added 5 packages`, and `npm ls react` showed one react, `react@19.3.1 deduped`. One code change came with it: under React 19 the title rendered inside the html, `helmetContext.helmet` was undefined and the old line crashed with `Cannot read properties of undefined (reading 'title')`. Reading the title from the html printed `title in the html: true`, exit code 0.",
      },
      {
        concept: "npm ci in CI",
        text: "After an install with --legacy-peer-deps, a clean `npm ci` on the lockfile it wrote, the way a CI job runs it, failed with `ERESOLVE could not resolve`, the same peer range and `Conflicting peer dependency: react@18.3.1`. The flag only helped the install that used it.",
      },
    ],
    notes: [
      "Run with Node.js 25.7.0 and npm 11.10.1 on Linux, against registry.npmjs.org, in a test folder mounted at /home/dev/storefront. The two log file names at the end carry the time of the run.",
      "`npm install --force` also finished, `added 13 packages`, after printing `npm warn using --force Recommended protections disabled.` and `npm warn ERESOLVE overriding peer dependency` twice, once for react and once for react-dom.",
    ],
    watchOut:
      "`--legacy-peer-deps` makes the install pass, `added 13 packages`, and the page even rendered here. But `npm ls` then reported `invalid: react@19.3.1` with `npm error code ELSPROBLEMS`. The flag skips the check; the conflict is still there, and the next clean `npm ci` hits it.",
  },
  {
    id: "react-hydration-error",
    fileName: "hydration-error.txt",
    sampleIsOutput: true,
    published: "2026-11-29",
    heading: "React hydration errors",
    title: "Hydration failed: server and client didn't match",
    related: ["react-useeffect", "javascript", "html", "typescript"],
    lead: "Paste a React hydration error, such as \"Hydration failed because the server rendered HTML didn't match the client\", and Vibe explains it in plain English: what the server sent, what the browser rendered and which line of your component made them differ.",
    description:
      "Paste a hydration error like Hydration failed because the server rendered text didn't match and get it explained in plain English. The sample is a Next.js page.",
    sampleSummary: "What headless Chromium 159 reported when a Next.js 16 page, rendered on a server set to UTC, loaded in a browser set to New York time: React's hydration error, its list of causes and the tree with the mismatched text. Left out of the box: the test harness's `pageerror:` label before the first line, 10 lines of Next.js's own components between the first `...` and `<Home>`, and the closing `...` lines.",
    sample: `Hydration failed because the server rendered text didn't match the client. As a result this tree will be regenerated on the client. This can happen if a SSR-ed Client Component used:

- A server/client branch \`if (typeof window !== 'undefined')\`.
- Variable input such as \`Date.now()\` or \`Math.random()\` which changes each time it's called.
- Date formatting in a user's locale which doesn't match the server.
- External changing data without sending a snapshot of it along with the HTML.
- Invalid HTML tag nesting.

It can also happen if the client has a browser extension installed which messes with the HTML before React loaded.

https://react.dev/link/hydration-mismatch

  ...
                      <Home>
                        <main>
                          <h1>
                          <TimeZoneNote>
                            <p className="note">
+                             America/New_York
-                             UTC
                              ...`,
    shows: [
      {
        concept: "the message",
        text: "`Hydration failed because the server rendered text didn't match the client` means the HTML the server sent and React's first render in the browser disagreed, so React threw away that part and built it again in the browser, as `this tree will be regenerated on the client` says. The bullet list after it is React's own list of usual causes, not a diagnosis of your page.",
      },
      {
        concept: "reading the diff",
        text: "The tree at the end is the path to the mismatch. In the full message, 10 lines above `<Home>`, such as `InnerLayoutRouter`, are Next.js's own components; yours start at `<Home>`, then `<main>`, `<TimeZoneNote>` and `<p className=\"note\">`. The `+` line is what the browser rendered, America/New_York, and the `-` line is what the server sent, UTC. The server's HTML was `Times are shown in <!-- -->UTC<!-- -->.`",
      },
      {
        concept: "the fix that worked",
        text: "Reading the time zone in `useEffect` makes the first render match on both sides. The server sent `your time zone`, the browser's first render matched it, and then the effect filled in the zone: no error was printed, and the page ended with `Times are shown in America/New_York.`",
      },
      {
        concept: "the HTML form",
        text: "When the component returned nothing on the server, with `if (typeof window === \"undefined\") return null;`, the message said `server rendered HTML didn't match the client` and the diff showed an element instead of text: `<p className=\"note\">` in the browser where the server had `<ul>` next. That branch is the first cause in React's list.",
      },
    ],
    notes: [
      "Run with Next.js 16.4.6, React 19.3.1 and Node.js 25.7.0 on Linux. The server ran in a test folder mounted at /home/dev/orders with its time zone set to UTC, and the page opened in headless Chromium 159 with the browser's time zone set to America/New_York.",
      "A production build, `next build` and then `next start`, printed only `Minified React error #418` with a link to react.dev, and the page still ended with the New York time zone after React rebuilt it. The dev server gives the full message and the diff.",
    ],
    watchOut:
      "`suppressHydrationWarning` on the paragraph made the error disappear and left the wrong text: the page still said `Times are shown in UTC.` to a browser in New York, because React kept the server's text where the warning was suppressed. It hides the message, not the mismatch.",
  },
  {
    id: "js-max-call-stack",
    fileName: "breadcrumbs.txt",
    sampleIsOutput: true,
    published: "2026-11-29",
    heading: "JS call stack errors",
    title: "Maximum call stack size exceeded, explained",
    related: ["javascript", "js-typeerror", "json", "typescript"],
    lead: "Paste a JavaScript stack error, such as Maximum call stack size exceeded, and Vibe explains it in plain English: which function keeps calling itself, why it never stops and how to end the loop.",
    description:
      "Paste JavaScript's RangeError: Maximum call stack size exceeded and get it explained in plain English. The sample is a Node.js script with a category loop.",
    sampleSummary: "What Node.js 25 printed when a script built breadcrumb paths recursively from a categories file in which Sale and Clearance are each other's parent: the 3 paths it printed, the line, and the error with its 10 stack frames. Nothing is left out.",
    sample: `$ node breadcrumbs.js
Home
Home > Kitchen
Home > Kitchen > Mugs
file:///home/dev/shop/breadcrumbs.js:7
  if (!category.parent) return category.name;
                ^

RangeError: Maximum call stack size exceeded
    at path (file:///home/dev/shop/breadcrumbs.js:7:17)
    at path (file:///home/dev/shop/breadcrumbs.js:8:13)
    at path (file:///home/dev/shop/breadcrumbs.js:8:13)
    at path (file:///home/dev/shop/breadcrumbs.js:8:13)
    at path (file:///home/dev/shop/breadcrumbs.js:8:13)
    at path (file:///home/dev/shop/breadcrumbs.js:8:13)
    at path (file:///home/dev/shop/breadcrumbs.js:8:13)
    at path (file:///home/dev/shop/breadcrumbs.js:8:13)
    at path (file:///home/dev/shop/breadcrumbs.js:8:13)
    at path (file:///home/dev/shop/breadcrumbs.js:8:13)

Node.js v25.7.0`,
    shows: [
      {
        concept: "the message",
        text: "`RangeError: Maximum call stack size exceeded` usually means a function kept calling itself without returning, until Node hit its limit on nested calls. The first 3 paths printed; then `path` met Sale, whose parent Clearance has Sale as its parent, so it never reached a category without one.",
      },
      {
        concept: "reading the stack",
        text: "Every frame below the first is the same call, `at path (file:///home/dev/shop/breadcrumbs.js:8:13)`, the line that calls `path` again. Node printed only the newest 10 frames, so the start of the loop isn't shown. Following the parents by hand gives `Sale -> Clearance -> Sale -> Clearance -> Sale`.",
      },
      {
        concept: "the fix that worked",
        text: "Remembering which categories the walk has passed and stopping when one comes round again ends it: `skipped Sale: category loop at Sale (id 4)`, exit code 0, while Home, Kitchen and Mugs printed as before. The parent in the data still needs fixing.",
      },
      {
        concept: "a setter calling itself",
        text: "A setter that assigns to its own property recurses too. Inside `set price`, assigning `this.price` calls `set price` again, and the stack showed `at set price (file:///home/dev/shop/product.js:8:16)` 10 times.",
      },
    ],
    notes: [
      "Run with Node.js 25.7.0 on Linux, in a test folder mounted at /home/dev/shop, with no packages installed.",
      "Correct recursion can hit the limit too: summing 100,000 numbers with a function that calls itself once per number failed with the same RangeError, while a plain loop over the same list printed `loop: 399995`.",
    ],
    watchOut:
      "`node --stack-size=65500` gives the loop more room instead of ending it. Node crashed with no message at all, exit code 139, a segmentation fault.",
  },
  {
    id: "python-valueerror-int",
    fileName: "item-count.txt",
    sampleIsOutput: true,
    published: "2026-11-29",
    heading: "Python int() errors",
    title: "ValueError: invalid literal for int(), explained",
    related: ["python", "python-traceback", "csv", "requirements-txt"],
    lead: "Paste a Python ValueError, such as invalid literal for int(), and Vibe explains it in plain English: which text int() was given, where that text came from and how to check it first.",
    description:
      "Paste Python's ValueError: invalid literal for int() with base 10 and get it explained in plain English. The sample is a CSV report that reads its header row.",
    sampleSummary: "What Python 3.14 printed when a report summed the qty column of a 4-line orders CSV with csv.reader and int(): the traceback through item_count and the error quoting the text 'qty'. Nothing is left out.",
    sample: `$ python3 report.py
Traceback (most recent call last):
  File "/home/dev/shop/report.py", line 12, in <module>
    print(f"Items ordered: {item_count('orders.csv')}")
                            ~~~~~~~~~~^^^^^^^^^^^^^^
  File "/home/dev/shop/report.py", line 8, in item_count
    total += int(row[2])
             ~~~^^^^^^^^
ValueError: invalid literal for int() with base 10: 'qty'`,
    shows: [
      {
        concept: "the message",
        text: "`invalid literal for int() with base 10: 'qty'` means int() was given text that isn't a whole number, and the quotes show the exact text: qty. The traceback goes from the print on `line 12` into item_count, where `total += int(row[2])` failed.",
      },
      {
        concept: "where the text came from",
        text: "`csv.reader` hands over every row, the header too. The first row was `['order', 'item', 'qty']`, so the first value int() saw was the column name.",
      },
      {
        concept: "the fix that worked",
        text: "`csv.DictReader` reads the first row as column names and hands over the rest as dictionaries, so `int(row[\"qty\"])` only sees numbers. The report printed `Items ordered: 6`.",
      },
      {
        concept: "typed input",
        text: "Typed input fails the same way: `int(input())` given 2.5 raised `invalid literal for int() with base 10: '2.5'`, and an empty line raised it with `''`. int() reads only whole-number text, so check typed input before converting it.",
      },
    ],
    notes: [
      "Run with Python 3.14.7 on Linux in a test folder mounted at /home/dev/shop. The input() answers came through a pipe, so the prompt and the traceback share a line.",
      "`int()` ignores spaces and newlines around the number, so `\" 3\\n\"` gave 3, but a thousands separator isn't a digit: `int(\"3,000\")` raised `invalid literal for int() with base 10: '3,000'`.",
    ],
    watchOut:
      "`int(float(input()))` lets 2.5 through but drops the .5 without a word: the order became `Ordering 2 mugs at $12.50: $25.00`, exit code 0. Decide what 2.5 mugs should mean instead of letting int() cut it.",
  },
  {
    id: "nextjs-cant-resolve",
    fileName: "notes-page.txt",
    sampleIsOutput: true,
    published: "2026-11-29",
    heading: "Next.js import errors",
    title: "Module not found: Can't resolve, explained",
    related: ["react-useeffect", "javascript", "npm-error", "package-lock"],
    lead: "Paste a bundler import error, such as Can't resolve 'fs', and Vibe explains it in plain English: which import failed, why the browser bundle can't have it and what to change.",
    description:
      "Paste Next.js's Module not found: Can't resolve error and get it explained in plain English. The sample is a client component that imports Node's fs module.",
    sampleSummary: "What next dev 16.4.6 printed when a \"use client\" component imported readFileSync from fs: the message, a code frame at the import, the import trace from page.js and the docs link. Startup lines, 2 extra blank lines and the request line, GET / 500, are left out.",
    sample: `$ npx next dev
⨯ ./app/Notes.js:3:1
Error: Module not found: Can't resolve 'fs'
  1 | "use client";
  2 | import { useState } from "react";
> 3 | import { readFileSync } from "fs";
    | ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
  4 |
  5 | export default function Notes() {
  6 |   const [open, setOpen] = useState(false);

Import trace:
  Server Component:
    ./app/Notes.js
    ./app/page.js

https://nextjs.org/docs/messages/module-not-found`,
    shows: [
      {
        concept: "the message",
        text: "`Module not found: Can't resolve 'fs'` means the bundler found nothing to put in place of that import. `fs` is part of Node.js, and `\"use client\"` makes Notes.js browser code too, where there is no file system. The `^` marks underline the import on `./app/Notes.js:3:1`, and the page answered `GET / 500`.",
      },
      {
        concept: "the import trace",
        text: "`Import trace:` lists who imported the failing file: ./app/page.js imports ./app/Notes.js. When the bad import sits deep inside another package, the trace is how you find the file of yours that pulled it in.",
      },
      {
        concept: "the fix that worked",
        text: "Reading the file in the server page, with `readFileSync(\"notes.md\", \"utf8\")` in page.js, and passing the text to Notes as a prop fixed it: `GET / 200`, and clicking Show notes showed `## 0.4.0`.",
      },
      {
        concept: "a package not installed",
        text: "The same message for a package means it isn't in node_modules: `Can't resolve 'lucide-react'`. After `npm install lucide-react` the same page loaded with `GET / 200`.",
      },
    ],
    notes: [
      "Run with Next.js 16.4.6 (Turbopack), React 19.3.1, lucide-react 1.84.0 and Node.js 25.7.0 on Linux, with next dev in a test folder mounted at /home/dev/shop and Chromium 159 as the browser.",
      "Import paths are case-sensitive on Linux: `import Notes from \"./notes\"` with the file named Notes.js gave `Can't resolve './notes'`. macOS and Windows usually ignore case, so this can break only on a Linux build server.",
    ],
    watchOut:
      "The webpack answer found online, `config.resolve.fallback` with `fs: false` in next.config.mjs, doesn't apply to next dev's default build in Next.js 16. `next dev` runs Turbopack by default, and with that config it stopped right after starting, saying the build uses Turbopack with a webpack config and no turbopack config. The page never loaded.",
  },
  {
    id: "tailwind",
    fileName: "PlanCard.jsx",
    published: "2026-11-06",
    title: "Tailwind CSS classes explained: md:, hover:, dark:",
    related: ["css", "html", "react-useeffect"],
    lead: "Paste a component full of Tailwind classes and Vibe explains what each one does: spacing, size, color, what changes on bigger screens, on hover and in dark mode, and the CSS each class becomes.",
    description:
      "Paste Tailwind CSS classes and get them explained in plain English, free online. The sample is a React card with up to 12 utility classes on one element.",
    sampleSummary: "A React component of the kind an AI assistant writes with Tailwind CSS: a pricing card whose layout, colors and button states all come from class names.",
    sample: `export function PlanCard({ plan }) {
  return (
    <div className="mx-auto max-w-sm rounded-2xl border border-gray-200 bg-white p-6 shadow-sm md:flex md:max-w-2xl md:gap-6 dark:bg-gray-900">
      <img className="size-24 rounded-full object-cover md:size-32" src={plan.image} alt="" />
      <div className="mt-4 md:mt-0">
        <h2 className="text-lg font-semibold text-gray-900 dark:text-white">{plan.name}</h2>
        <p className="mt-1 line-clamp-2 text-sm text-gray-500">{plan.blurb}</p>
        <button className="mt-4 w-full rounded-lg bg-indigo-600 px-4 py-2 text-white hover:bg-indigo-500 disabled:opacity-50 sm:w-auto">
          Choose {plan.name}
        </button>
      </div>
    </div>
  );
}`,
    shows: [
      {
        concept: "utility classes",
        text: "Most classes set 1 or 2 CSS properties; `line-clamp-2` sets 4. Sizes count in steps of `--spacing`, 0.25rem: `p-6` became `padding: calc(var(--spacing) * 6)`, 1.5rem, and `size-24` set both width and height to 6rem. `max-w-sm` is 24rem, `rounded-2xl` 1rem, and `line-clamp-2` cuts the blurb off after 2 lines.",
      },
      {
        concept: "breakpoints",
        text: "A prefix like `md:` applies the class only from a screen width up: `md:flex` became `display: flex` inside `@media (width >= 48rem)`, 768px, and `sm:` used `40rem`. Without a prefix a class applies at every width, so the card is a column on a phone and a row on a wider screen.",
      },
      {
        concept: "states and dark mode",
        text: "`hover:bg-indigo-500` only applies under `@media (hover: hover)`, so on a touch screen that can't hover the button keeps its normal color. `disabled:opacity-50` matches `:disabled`. `dark:` followed the system setting, `prefers-color-scheme: dark`. With `@custom-variant dark (&:where(.dark, .dark *))` in the CSS, it followed a `dark` class instead.",
      },
      {
        concept: "how classes are found",
        text: "Tailwind reads your files as plain text and writes CSS only for the class names it finds. This file has 35 different classes and the build had 35 rules, one for each. A class built from a variable, `bg-${color}-500`, got no rule, because the full name `bg-red-500` never appears in the file. A typo, `md:flx`, got no rule and no warning either.",
      },
    ],
    notes: [
      "Run with Tailwind CSS 4.3.4 and its command line tool, building CSS from this one file, with `source(none)` so no other file in the folder was read.",
      "With `p-2 p-4` and with `p-4 p-2` in the same `className`, the CSS had `.p-2` first and `.p-4` after it, so `p-4` wins either way: the order classes are written in doesn't decide which one applies.",
    ],
    watchOut:
      "Classes put together from pieces silently do nothing. `bg-${color}-500` looks fine in the code and produced no CSS at all, so the element just had no background. Write the full class name for every option, for example a map from `red` to `bg-red-500`, so Tailwind can find each one.",
  },
  {
    id: "python-nonetype",
    fileName: "none-error.txt",
    sampleIsOutput: true,
    published: "2026-11-29",
    heading: "Python NoneType errors",
    title: "'NoneType' object is not subscriptable in Python",
    related: ["python-traceback", "python", "csv", "regex"],
    lead: "Paste a Python NoneType error, such as 'NoneType' object is not subscriptable, and Vibe explains it in plain English: which value was None, where the None came from and how to get the real value back.",
    description:
      "Paste a Python 'NoneType' object is not subscriptable or has no attribute error and get it explained in plain English. The sample is a missing return.",
    sampleSummary: "What Python 3.14 printed when an order report looked up prices in what load_prices returned, and load_prices had no return line: each call from main down to the lookup, `~` and `^` marks under the failing code, and the error. Nothing is left out.",
    sample: `$ python3 report.py
Traceback (most recent call last):
  File "/home/dev/shop-report/report.py", line 21, in <module>
    main()
    ~~~~^^
  File "/home/dev/shop-report/report.py", line 18, in main
    print(order["id"], order_total(order, prices))
                       ~~~~~~~~~~~^^^^^^^^^^^^^^^
  File "/home/dev/shop-report/report.py", line 12, in order_total
    return sum(prices[item["sku"]] * item["qty"] for item in order["items"])
  File "/home/dev/shop-report/report.py", line 12, in <genexpr>
    return sum(prices[item["sku"]] * item["qty"] for item in order["items"])
               ~~~~~~^^^^^^^^^^^^^
TypeError: 'NoneType' object is not subscriptable`,
    shows: [
      {
        concept: "the message",
        text: "`TypeError: 'NoneType' object is not subscriptable` means code used square brackets on None, Python's value for nothing. In the last frame the `~` marks sit under `prices` and the `^` marks under the lookup, so prices was None. Python names the None, not the reason; the reason is wherever prices came from.",
      },
      {
        concept: "where None came from",
        text: "prices came from `load_prices(\"prices.csv\")`. Listing every def and return showed `4:def load_prices(path):` with no return before the next function, and a Python function without a return gives back None. The dict it built was thrown away.",
      },
      {
        concept: "the fix that worked",
        text: "Adding `return prices` at the end of load_prices made the report print `A1041 43.0`: 2 mugs at 12.50 and a tee at 18.00, exit code 0.",
      },
      {
        concept: "no match",
        text: "`re.match` also returns None, when the line doesn't match. Here `TEE-03 x 1` had a space the pattern didn't allow, so after `MUG-01 2` printed, `m.group(1)` failed with `AttributeError: 'NoneType' object has no attribute 'group'`. Check for None and report the line that didn't match.",
      },
    ],
    notes: [
      "Run with Python 3.14.7 on Linux, in a test folder mounted at /home/dev/shop-report.",
      "`orders.sort(key=lambda o: o[1], reverse=True)` assigned to largest gave the same `TypeError: 'NoneType' object is not subscriptable` at `largest[0]`: list.sort() sorts in place and returns None, while sorted() returns a new list.",
    ],
    watchOut:
      "Guarding order_total with `if not prices:` and `return 0` stops the crash, and the report printed `A1041 0`, exit code 0: a 43.00 order totalled as nothing. The guard hides the None instead of fixing the missing return.",
  },
  {
    id: "sql-syntax-error",
    fileName: "migrate-error.txt",
    sampleIsOutput: true,
    published: "2026-11-29",
    heading: "SQL syntax errors",
    title: "SQL syntax error at or near \"user\", explained",
    related: ["sql", "sqlite", "prisma-schema", "supabase-rls"],
    lead: "Paste a SQL syntax error, such as syntax error at or near \"user\", and Vibe explains it in plain English: which word the database stopped at, why it isn't allowed there and what to change.",
    description:
      "Paste a Postgres syntax error at or near or a SQLite near: syntax error and get it explained in plain English. The sample is a node-postgres migration.",
    sampleSummary: "What node-postgres 8.23.1 printed when a migration created a table with a column named user: the error, the stack, and the fields Postgres 19 sent back, including code 42601 and the position. Left out: the 4 lines Node.js prints above the error and its version line at the end.",
    sample: `$ node migrate.js
error: syntax error at or near "user"
    at /home/dev/shop/node_modules/pg/lib/client.js:694:17
    at process.processTicksAndRejections (node:internal/process/task_queues:104:5)
    at async migrate (/home/dev/shop/migrate.js:8:5) {
  length: 93,
  severity: 'ERROR',
  code: '42601',
  detail: undefined,
  hint: undefined,
  position: '54',
  internalPosition: undefined,
  internalQuery: undefined,
  where: undefined,
  schema: undefined,
  table: undefined,
  column: undefined,
  dataType: undefined,
  constraint: undefined,
  file: 'scan.l',
  line: '1211',
  routine: 'scanner_yyerror'
}`,
    shows: [
      {
        concept: "the message",
        text: "`syntax error at or near \"user\"` means Postgres stopped reading the SQL at the word user. It is a reserved word, standing for the current database role, so it can't be a bare column name. `code: '42601'` is Postgres's code for any syntax error, and `position: '54'` counts characters from the start of the SQL to where user begins.",
      },
      {
        concept: "finding the line",
        text: "psql read the same file and showed the line instead of a character count: `LINE 3:     user text NOT NULL,` with a caret under user, exit code 3. Running a migration file through psql once shows where a driver's position points.",
      },
      {
        concept: "the fix that worked",
        text: "Renaming the column to customer and removing the comma after the last column made it run: `orders table ready`, and `\\d orders` listed customer, total and created_at.",
      },
      {
        concept: "SQLite",
        text: "SQLite words the same kind of error the other way round: `sqlite3.OperationalError: near \")\": syntax error`. There the column names were fine and the problem was the comma after the last column, so the parser met the closing bracket where it expected another column.",
      },
    ],
    notes: [
      "Run with PostgreSQL 19.0 (built from source as an ordinary user), node-postgres 8.23.1 and Node.js 25.7.0, and with Python 3.14.7 and SQLite 3.53.4, on Linux in a test folder mounted at /home/dev/shop. Each Postgres case started from a new database.",
      "With user renamed but the trailing comma left in, Postgres moved on to the next problem: `syntax error at or near \")\"` at `position: '164'`. A file with 2 mistakes reports them one at a time.",
    ],
    watchOut:
      "Quoting the name as `\"user\"` lets the table be created, but every query then has to quote it too. `SELECT user, total FROM orders` returned `postgres` on both rows, the name of the database role, not the customers; only `SELECT \"user\", total` returned `acme` and `globex`.",
  },
  {
    id: "nextjs-window-undefined",
    fileName: "next-dev.log",
    sampleIsOutput: true,
    published: "2026-11-29",
    heading: "Next.js window errors",
    title: "ReferenceError: window is not defined in Next.js",
    related: ["react-useeffect", "javascript", "html", "npm-scripts"],
    lead: "Paste a Next.js server error, such as ReferenceError: window is not defined, and Vibe explains it in plain English: why a client component renders on the server first, which line touched the browser and where to move it.",
    description:
      "Paste a Next.js ReferenceError: window is not defined or localStorage error and get it explained in plain English. The sample is a cart reading storage.",
    sampleSummary: "What next dev 16.4.6 printed when a client component read window.localStorage while rendering on the server: the error, the file and line, a code frame with a caret, and the error digest. Startup lines and request timing are left out.",
    sample: `$ npx next dev
⨯ ReferenceError: window is not defined
    at Cart (app/cart.js:4:28)
  2 |
  3 | export default function Cart() {
> 4 |   const saved = JSON.parse(window.localStorage.getItem("cart") ?? "[]");
    |                            ^
  5 |   return <p className="cart">{saved.length} items in your cart</p>;
  6 | }
  7 | {
  digest: '1959684099'
}`,
    shows: [
      {
        concept: "the message",
        text: "`ReferenceError: window is not defined` means code used window where there is none. The page came back `HTTP 500` because Next.js renders every component on the server first, including ones marked `\"use client\"`, and Node.js has no browser window. `at Cart (app/cart.js:4:28)` and the caret mark the read.",
      },
      {
        concept: "where it runs",
        text: "A `console.log` in the same component printed `Cart is rendering, window is undefined` in the next dev terminal: that render ran on the server. \"use client\" means the component also runs in the browser, not that it runs only there.",
      },
      {
        concept: "the fix that worked",
        text: "Moving the read into `useEffect`, which runs only in the browser after the page loads, gave `HTTP 200`. With 2 items saved, the browser showed `2 items in your cart` after a reload, and next dev logged no error.",
      },
      {
        concept: "ssr: false",
        text: "Loading the cart through next/dynamic with `{ ssr: false }` in the page, which is a server component, didn't compile. Next.js rejected it, ending with `Please move it into a Client Component.`, and the page returned `HTTP 500`.",
      },
    ],
    notes: [
      "Run with Next.js 16.4.6 (Turbopack), React 19.3.1 and Node.js 25.7.0 on Linux, with next dev in a test folder mounted at /home/dev/shop and Chromium 159 as the browser.",
      "Calling `localStorage.getItem` without `window.` in front gave a different error on Node.js 25: `TypeError: localStorage.getItem is not a function`, with a warning that `--localstorage-file` `was provided without a valid path`. Node.js 25 has a localStorage of its own, so this error never mentions window.",
    ],
    watchOut:
      "A `typeof window === \"undefined\"` guard stops the crash, but then the server rendered 0 items and the browser 2, so React threw `Hydration failed because the server rendered text didn't match the client` and rebuilt the tree. The page ended up right, after an error in the console.",
  },
  {
    id: "sql-joins",
    fileName: "joins.sql",
    published: "2026-11-06",
    heading: "SQL joins",
    title: "SQL joins explained with examples",
    related: ["sql", "sqlite", "supabase-rls", "prisma-schema"],
    lead: "Paste a query with JOINs and Vibe explains what each join keeps and drops: which rows match, which customers come back with nothing, and why a total can come out twice as big as it should.",
    description:
      "Paste SQL joins and get them explained in plain English, free online. The sample is 4 queries over customers, orders and refunds, one with doubled totals.",
    sampleSummary: "4 queries of the kind an AI assistant writes for a small shop's report, over 3 tables: customers, orders and refunds. Run in SQLite 3.53.4 with 3 customers, 3 orders and 2 refunds.",
    sample: `-- Tables: customers(id, name), orders(id, customer_id, total),
-- refunds(id, customer_id, amount)

-- 1. Customers with their orders
SELECT c.name, o.total
FROM customers c
JOIN orders o ON o.customer_id = c.id;

-- 2. Every customer, with or without orders
SELECT c.name, o.total
FROM customers c
LEFT JOIN orders o ON o.customer_id = c.id;

-- 3. Customers who never ordered
SELECT c.name
FROM customers c
LEFT JOIN orders o ON o.customer_id = c.id
WHERE o.id IS NULL;

-- 4. What each customer spent, and what was refunded
SELECT c.name, SUM(o.total) AS spent, SUM(r.amount) AS refunded
FROM customers c
JOIN orders o ON o.customer_id = c.id
LEFT JOIN refunds r ON r.customer_id = c.id
GROUP BY c.id;`,
    shows: [
      {
        concept: "JOIN and LEFT JOIN",
        text: "`JOIN` keeps only the rows that match on both sides: query 1 returned 3 rows, Ana twice and Ben once. `LEFT JOIN` keeps every row of the left table and fills the right side with NULL where nothing matches: query 2 returned 4 rows, the same 3 plus Cy with an empty total.",
      },
      {
        concept: "rows with no match",
        text: "Query 3 is a `LEFT JOIN` that keeps only the rows where the right side came back empty, `WHERE o.id IS NULL`, and it returned `Cy`, the one customer with no orders. The same question written with `NOT EXISTS` and a subquery also returned `Cy`.",
      },
      {
        concept: "the doubled total",
        text: "Query 4 joins orders and refunds to the same customer at once. Ana has 2 orders and 2 refunds, so the join made 4 rows for her, each order paired with each refund, and both sums counted everything twice: `spent` came out as 100.0 and `refunded` as 20.0, against 50 and 10. Ben has no refunds, so his `refunded` came back empty, NULL, not 0.",
      },
      {
        concept: "WHERE after a LEFT JOIN",
        text: "A condition like `o.total > 25` on the right-hand table in `WHERE` throws away the rows where that side came back NULL, so the `LEFT JOIN` acts like a plain `JOIN`. With `WHERE o.total > 25` added to query 2, only Ana's 30.0 came back. Moved into the join itself, `ON o.customer_id = c.id AND o.total > 25`, Ana's 30.0 came back with Ben and Cy, both with an empty total.",
      },
    ],
    notes: [
      "Run with SQLite 3.53.4 on a fresh database built from the 3 tables in the comment. `JOIN` and `LEFT JOIN` work the same way in PostgreSQL and MySQL. SQLite has accepted `FULL JOIN` since version 3.39, and here a `FULL JOIN` of orders and customers returned 4 rows; MySQL has no `FULL JOIN`.",
      "Query 2 has no `ORDER BY`, so the database can return its rows in any order: it listed Ana's 20.0 before her 30.0, the other way round from query 1.",
    ],
    watchOut:
      "A total that is too big, with no error, can come from the join, not the data. Add up each table on its own first, then join the results: with orders and refunds each summed per customer in a subquery, Ana came back as 50.0 spent and 10.0 refunded. Running the joined rows without `SUM` and `GROUP BY` shows the repeats: 4 rows for Ana.",
  },
  {
    id: "docker-no-space",
    fileName: "pull-node24.txt",
    sampleIsOutput: true,
    published: "2026-11-29",
    heading: "Docker disk space errors",
    title: "Docker no space left on device, explained",
    related: ["bash", "yaml", "npm-error", "systemd"],
    lead: "Paste a Docker no space left on device error, such as one from a failed docker pull, and Vibe explains it in plain English: what filled Docker's disk, what prune removes and which prune frees the space.",
    description:
      "Paste a Docker no space left on device error and get it explained in plain English. The sample is a docker pull on a machine whose Docker disk holds old images.",
    sampleSummary: "What Docker 29.10 printed when a machine with a 512 MB Docker disk, already holding node:22-alpine and node:20-alpine, pulled node:24-alpine: the layer progress, then the error from unpacking the node binary. Nothing is left out.",
    sample: `$ docker pull node:24-alpine
24-alpine: Pulling from library/node
86781d25d398: Pulling fs layer
7bb632bc9bd7: Pulling fs layer
881fc932939e: Pulling fs layer
7eb569707982: Pulling fs layer
881fc932939e: Already exists
7bb632bc9bd7: Download complete
2d3614ca85ae: Download complete
eb1aedd0df58: Download complete
7eb569707982: Download complete
86781d25d398: Download complete
failed to extract layer (application/vnd.oci.image.layer.v1.tar+gzip sha256:86781d25d3989ead8f09c45716da0159c1dd0be2c753a51f15b6c60f4b9a97db) to overlayfs as "extract-907753090-TY6T sha256:d99e8827fdff4ab07b5d3a5cd9f9872bc5e5c8a07de283b3e33b4943cb2d4116": mount callback failed on /var/lib/docker/containerd/daemon/tmpmounts/containerd-mount197124497: write /var/lib/docker/containerd/daemon/tmpmounts/containerd-mount197124497/usr/local/bin/node: no space left on device`,
    shows: [
      {
        concept: "the message",
        text: "The layers downloaded, then unpacking failed: writing /usr/local/bin/node under /var/lib/docker hit `no space left on device`. Here Docker kept its images and containers under /var/lib/docker, and that disk was full. On a fresh Docker 29 install, images live under /var/lib/containerd instead.",
      },
      {
        concept: "what fills it",
        text: "`docker system df` showed 2 images using `427.6MB`, nearly all of it `RECLAIMABLE` because no container used them: the node:22 and node:20 images already on the disk.",
      },
      {
        concept: "the fix that worked",
        text: "`docker image prune -a -f` removed every image no container uses, `Total reclaimed space: 427.6MB`. The pull then finished, and node:24-alpine on its own took `241.4MB`.",
      },
      {
        concept: "containers share it",
        text: "Running containers write to the same disk. With node:24-alpine in place, a container writing 400 MB stopped with `dd: error writing '/tmp/big': No space left on device`.",
      },
    ],
    notes: [
      "Run with rootless Docker 29.10.1 on Linux, with /var/lib/docker on a 512 MB disk of its own, in a test folder mounted at /home/dev/orders-api. The temporary names in the error change on every run.",
      "Once the old images were gone, the build that needed node:24-alpine worked and its container printed `orders api: 2 unpaid orders, $37.50`.",
    ],
    watchOut:
      "`docker system prune` without `-a` doesn't remove tagged images that no container uses, such as node:22-alpine. It printed `Total reclaimed space: 0B`, and the pull failed again the same way.",
  },
  {
    id: "react-invalid-hook-call",
    fileName: "checkout-click.txt",
    sampleIsOutput: true,
    published: "2026-11-29",
    heading: "React hook call errors",
    title: "Invalid hook call in React, explained",
    related: ["react-useeffect", "javascript", "typescript", "js-typeerror"],
    lead: "Paste a React Invalid hook call error, such as one thrown from a click handler, and Vibe explains it in plain English: which of the 3 listed reasons applies, where hooks may run and how to move the call.",
    description:
      "Paste a React Invalid hook call error and get it explained in plain English. The sample is a Next.js cart that calls useRouter() inside its click handler.",
    sampleSummary: "What next dev 16.4 printed in the terminal when a Checkout button's click handler called useRouter() in a Next.js 16 app with React 19: the browser's error with React's 3 reasons, the stack and the code frame. The startup lines and the GET / line before it are left out.",
    sample: `$ npx next dev --hostname localhost
[browser] Uncaught Error: Invalid hook call. Hooks can only be called inside of the body of a function component. This could happen for one of the following reasons:
1. You might have mismatching versions of React and the renderer (such as React DOM)
2. You might be breaking the Rules of Hooks
3. You might have more than one copy of React in the same app
See https://react.dev/link/invalid-hook-call for tips about how to debug and fix this problem.
    at handleCheckout (app/Cart.js:6:29)
    at button (<anonymous>)
    at Cart (app/Cart.js:13:7)
    at Page (app/page.js:7:7)
  4 | export default function Cart() {
  5 |   function handleCheckout() {
> 6 |     const router = useRouter();
    |                             ^
  7 |     router.push("/checkout");
  8 |   }
  9 |`,
    shows: [
      {
        concept: "the message",
        text: "React lists 3 possible reasons, and the code frame settles which: `const router = useRouter();` at app/Cart.js line 6 runs inside handleCheckout, which React calls on a click, not while it renders Cart. The page stayed where it was, so the button did nothing.",
      },
      {
        concept: "ruling out copies",
        text: "Reasons 1 and 3 are about the installed React packages. `npm ls react react-dom` showed one react@19.3.1 and one react-dom@19.3.1, every other mention `deduped`, which leaves reason 2: the Rules of Hooks.",
      },
      {
        concept: "the fix that worked",
        text: "Calling `useRouter()` at the top of Cart and keeping `router.push(\"/checkout\")` inside the handler fixed it. The click went to `/checkout` with no page error.",
      },
      {
        concept: "hooks inside an if",
        text: "A hook inside an if breaks the same rule with a different message. Once the click set ready to true, useRouter ran for the first time and React stopped with `Rendered more hooks than during the previous render.` The cart vanished from the page.",
      },
    ],
    notes: [
      "Run with Next.js 16.4.6 (Turbopack), React 19.3.1 and Node.js 25.7.0 on Linux: next dev in a test folder mounted at /home/dev/shop, and Chromium 159 clicking the button.",
      "The browser reports the same error as an uncaught page error. `next dev` copies it to the terminal with the `[browser]` prefix, and the terminal copy is the one with the code frame.",
    ],
    watchOut:
      "Deleting node_modules and running npm install again targets reasons 1 and 3, not this one: after the reinstall, the same click gave the same `Invalid hook call` error.",
  },
  {
    id: "docker-exec-format",
    fileName: "arm64-build.txt",
    sampleIsOutput: true,
    published: "2026-11-29",
    heading: "Docker platform errors",
    title: "Docker exec format error, explained",
    related: ["bash", "npm-error", "segmentation-fault", "yaml"],
    lead: "Paste a Docker exec format error, such as exec /bin/sh: exec format error, and Vibe explains it in plain English: which CPU the image was built for, which CPU runs it and how to make them match.",
    description:
      "Paste a Docker exec format error and get it explained in plain English. The sample is an arm64 build that fails at its first RUN step on an x86_64 machine.",
    sampleSummary: "What docker build 29.10.1 printed when an x86_64 machine with no emulation built a Node.js image with --platform linux/arm64: BuildKit's summary at the end, with the failed RUN step, the Dockerfile lines around it and the final ERROR. BuildKit's 30 progress lines before the summary are left out.",
    sample: `$ docker build --progress=plain --platform linux/arm64 -t orders-api .
------
 > [4/4] RUN npm install --omit=dev:
0.116 exec /bin/sh: exec format error
------
Dockerfile:4
--------------------
   2 |     WORKDIR /app
   3 |     COPY package.json report.js ./
   4 | >>> RUN npm install --omit=dev
   5 |     CMD ["node", "report.js"]
   6 |     
--------------------
ERROR: failed to build: failed to solve: process "/bin/sh -c npm install --omit=dev" did not complete successfully: exit code: 255`,
    shows: [
      {
        concept: "the message",
        text: "`exec /bin/sh: exec format error` came from RUN npm install, the first step that runs a program inside the image. The base image was the arm64 build of node:24-alpine, and its /bin/sh is arm64 code this x86_64 machine can't run, so the step exited with code 255.",
      },
      {
        concept: "which CPU each side is",
        text: "`uname -m` printed x86_64 for the machine, and the image built with `--platform linux/arm64` reported `linux/arm64`. With no emulation installed, one can't run the other.",
      },
      {
        concept: "the fix that worked",
        text: "Building without `--platform` used the machine's own CPU: `docker build -q -t orders-api .` and then `docker run` printed `orders api: 2 unpaid orders, $37.50`. To build for another CPU, install emulation or build on a machine of that kind.",
      },
      {
        concept: "at docker run instead",
        text: "An arm64 image with no RUN step builds and fails later. `docker run` warned `The requested image's platform (linux/arm64) does not match the detected host platform`, then stopped with `exec /usr/local/bin/docker-entrypoint.sh: exec format error`, exit code 255.",
      },
    ],
    notes: [
      "Run with rootless Docker 29.10.1 and buildx 0.39.1 on an x86_64 Linux laptop with no emulation for other CPUs, in a test folder mounted at /home/dev/orders-api. The step time before the error changes on every run.",
      "The same error has a second cause, a script with no #! line: an entrypoint start.sh without one stopped with `exec ./start.sh: exec format error`, and with #!/bin/sh as its first line it printed `starting orders api`.",
    ],
    watchOut:
      "Adding `--platform linux/amd64` to `docker run` doesn't convert an arm64 image. Docker looked for an amd64 version of orders-api:arm, found none and tried to pull one: `pull access denied for orders-api, repository does not exist`, exit code 125.",
  },
  {
    id: "supabase-rls",
    fileName: "todos.sql",
    published: "2026-11-19",
    heading: "Supabase RLS policies",
    title: "Supabase RLS policies explained",
    related: ["sql", "sql-joins", "prisma-schema", "env"],
    lead: "A policy can look finished and still show the wrong rows. Paste Supabase row level security SQL and Vibe explains who can read and change which rows: what `using` and `with check` each test, what `auth.uid()` is, and what happens to a request no policy covers.",
    description:
      "Paste Supabase RLS policies and get them explained in plain English, free online. The sample is a todos table where each user sees only their own rows.",
    sampleSummary: "SQL of the kind an AI app builder writes for a Supabase todos table: the table, row level security switched on, and 3 policies that tie each row to the signed-in user.",
    sample: `-- todos: each signed-in user sees and changes only their own rows
create table todos (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users,
  task text not null,
  done boolean not null default false
);

alter table todos enable row level security;

create policy "read own todos" on todos
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "add own todos" on todos
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "update own todos" on todos
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);`,
    shows: [
      {
        concept: "enabling RLS",
        text: "`enable row level security` makes every query from the `anon` and `authenticated` roles see only the rows a policy allows. Without that line the policies did nothing: Ana and a signed-out visitor both read every todo, hers and Sam's. With it on and no policies at all, Ana read 0 rows, and adding a todo failed with `new row violates row-level security policy`.",
      },
      {
        concept: "using and with check",
        text: "`using` decides which existing rows a query can see or touch, and `with check` decides what a new or changed row may look like. Ana read her 2 todos and Sam read his 1. Ana adding a todo with Sam's `user_id` failed the `with check` test. Her update to Sam's todo changed 0 rows, with no error, because `using` hid it from her.",
      },
      {
        concept: "auth.uid() and roles",
        text: "`auth.uid()` returns the id of the signed-in user making the request, read from their login token. `to authenticated` limits a policy to signed-in requests, so a signed-out visitor, the `anon` role, read 0 rows and couldn't add one. Supabase's docs recommend `(select auth.uid())` over a bare `auth.uid()` so Postgres works it out once per query, not once per row.",
      },
      {
        concept: "missing policies",
        text: "There is no `delete` policy, so nobody signed in can delete: Ana deleting her own todo changed 0 rows. The update policy also leans on the select policy: with the select policy taken out, Ana could still add a todo with a plain insert but read 0 rows, and marking it done changed 0 rows.",
      },
    ],
    notes: [
      "Run on PostgreSQL 18.6 through PGlite 0.5.15, with a small stand-in for Supabase's `auth` schema and its `anon` and `authenticated` roles, and `auth.uid()` copied from Supabase's own source. Each request set the role and the login token's claims in a transaction, the way Supabase's Data API does.",
      "The table's owner skips these policies, and in this run `postgres`, which owns the table and is a superuser, read all 3 todos. Supabase's `service_role` key skips them too, so it belongs on a server, never in the browser.",
      "Taking out the update policy's `with check` line didn't open a hole: Postgres then tests the changed row with `using`, so Ana giving all her todos to Sam failed. With `with check (true)` instead, the same update went through and the todo became Sam's.",
    ],
    watchOut:
      "A view can quietly skip every policy. A view over todos, created by the table owner and granted to signed-in users, showed Sam his own todo and Ana's. After `alter view ... set (security_invoker = true)`, which needs Postgres 15 or later, the view applied the policies and Sam saw only his own.",
  },
  {
    id: "java-nullpointerexception",
    fileName: "npe.txt",
    sampleIsOutput: true,
    published: "2026-11-29",
    heading: "Java null pointer errors",
    title: "Java NullPointerException: Cannot invoke, explained",
    related: ["java-stack-trace", "java", "kotlin", "csv"],
    lead: "Paste a Java NullPointerException, such as Cannot invoke \"String.length()\", and Vibe explains it in plain English: which value was null, where it came from and what to do when it's missing.",
    description:
      "Paste a Java NullPointerException with a Cannot invoke message and get it explained in plain English, free online. The sample is a Map lookup that was null.",
    sampleSummary: "What Java 25 printed when a shipping CLI looked up a country that had no entry in a Map of zones: the 2 labels printed before it, the helpful NullPointerException message, and the stack from the failing call down to main. Nothing is left out.",
    sample: `$ javac -d out $(find src -name "*.java") && java -cp out com.example.shop.Main orders.csv
A1041 US label width 18
A1042 CA label width 23
Exception in thread "main" java.lang.NullPointerException: Cannot invoke "String.length()" because "<local1>" is null
	at com.example.shop.Shipping.labelWidth(Shipping.java:10)
	at com.example.shop.Orders.lambda$printLabels$0(Orders.java:9)
	at java.base/java.lang.Iterable.forEach(Iterable.java:75)
	at com.example.shop.Orders.printLabels(Orders.java:7)
	at com.example.shop.Main.main(Main.java:10)`,
    shows: [
      {
        concept: "the message",
        text: "`Cannot invoke \"String.length()\" because \"<local1>\" is null` says exactly what failed: the code called `length()` on a String variable that held null. The first stack line, `Shipping.labelWidth(Shipping.java:10)`, is the call, and A1043, the order after the 2 printed labels, is the row that triggered it.",
      },
      {
        concept: "what <local1> means",
        text: "`<local1>` is a local variable whose name wasn't compiled in: javac leaves local names out unless you pass -g. Built with `javac -g`, the same crash said `because \"zone\" is null`, pointing at `String zone = ZONES.get(country);`. `Map.get` returns null for a key it doesn't have, here DE.",
      },
      {
        concept: "the fix that worked",
        text: "Checking `containsKey` first and skipping the row printed `A1043 DE: no shipping zone, skipped` after the 2 labels, exit code 0. An order with no shipping zone is a real case to report, not a value to make up.",
      },
      {
        concept: "unboxing",
        text: "A Map of Integer weights failed the same way with no variable to name: `int grams = GRAMS.get(sku);` gave `Cannot invoke \"java.lang.Integer.intValue()\" because the return value of \"java.util.Map.get(Object)\" is null`. Java turns an Integer into an int by calling `intValue()`, and the missing CUP-07 entry was null.",
      },
    ],
    notes: [
      "Run with Eclipse Temurin 25.0.5.1 on Linux, compiled with javac into out/, in a test folder mounted at /home/dev/shipping.",
      "Adding null to a String doesn't throw: printing `\"zone for \" + country + \": \" + zone` gave `zone for DE: null`. The exception comes when code uses the null itself, such as calling a method on it.",
    ],
    watchOut:
      "`ZONES.getOrDefault(country, \"\")` stops the crash, but DE then got `A1043 DE label width 10`, a label sized for an empty zone name, with no error. The order still has no shipping zone; the default only hid it.",
  },
  {
    id: "git-publickey",
    fileName: "git-clone.txt",
    sampleIsOutput: true,
    published: "2026-11-29",
    heading: "git SSH key errors",
    title: "Permission denied (publickey) in git, explained",
    related: ["ssh-config", "git-rebase", "git-log", "bash"],
    lead: "Paste a git SSH error, such as Permission denied (publickey), and Vibe explains it in plain English: which keys ssh offered, why the server turned them down and how to add the right one.",
    description:
      "Paste a git Permission denied (publickey) or Could not read from remote repository error and get it explained in plain English. The sample is a git clone.",
    sampleSummary: "What git 2.55 printed when a clone over SSH ran on a machine with no SSH key, against a test server that accepts only keys: the first-connection host key warning, ssh's refusal and git's own message. Nothing is left out.",
    sample: `$ git clone ssh://git@localhost:2222/home/dev/srv/shop.git shop-copy
Cloning into 'shop-copy'...
Warning: Permanently added '[localhost]:2222' (ED25519) to the list of known hosts.
git@localhost: Permission denied (publickey).
fatal: Could not read from remote repository.

Please make sure you have the correct access rights
and the repository exists.`,
    shows: [
      {
        concept: "the message",
        text: "`git@localhost: Permission denied (publickey).` comes from ssh, not git: the server accepts only key logins, and this machine offered no key it knew. `fatal: Could not read from remote repository.` is git reporting that ssh failed; the repository was fine. A `git push -u origin main` from the same machine failed with the same lines, exit code 128.",
      },
      {
        concept: "keys ssh tried",
        text: "`ssh -v` lists every key file it looks for: `Will attempt key: /home/dev/.ssh/id_rsa` through id_ed25519 and newer types, then `No more authentication methods to try.` None of those files existed, so ssh had nothing to offer.",
      },
      {
        concept: "the fix that worked",
        text: "`ssh-keygen -q -t ed25519 -N '' -C laptop -f ~/.ssh/id_ed25519` made a key pair, and adding the public half, id_ed25519.pub, to the server's list of keys let the push through: `* [new branch]      main -> main`, exit code 0. On a Git host, that list is the SSH keys page in your account settings. (`-N ''` skips the passphrase for the test; leave it out and ssh-keygen asks for one.)",
      },
      {
        concept: "a key with another name",
        text: "A key the server did know, saved as `work_ed25519`, still got `Permission denied (publickey).`: ssh offered only the default file names that `ssh -v` listed. With `IdentityFile ~/.ssh/work_ed25519` under the Host entry in ~/.ssh/config, the same push went through.",
      },
    ],
    notes: [
      "Run with OpenSSH 10.6p1 and git 2.55.0 on Linux, against a test sshd on 127.0.0.1:2222 that accepts only keys, with the project in a folder mounted at /home/dev/shop. Nothing was sent to GitHub. The `Warning: Permanently added` line is ssh saving the server's host key on a first connection; the test config set StrictHostKeyChecking accept-new, so ssh saved it without asking.",
      "A registered key with permissions 0644 was refused by ssh itself, with `WARNING: UNPROTECTED PRIVATE KEY FILE!`, `Permissions 0644 for '/home/dev/.ssh/id_ed25519' are too open.` and `This private key will be ignored.`, then the same `Permission denied (publickey).`",
    ],
    watchOut:
      "Making a new key and pushing again changes nothing: after `ssh-keygen` the push still failed with `Permission denied (publickey).`, because the server had never seen the new public key. A key only works once its public half is added to the server or Git host.",
  },
  {
    id: "python-attributeerror",
    fileName: "attribute-error.txt",
    sampleIsOutput: true,
    published: "2026-11-29",
    heading: "Python attribute errors",
    title: "AttributeError: module has no attribute in Python",
    related: ["python-traceback", "python", "requirements-txt", "json"],
    lead: "Paste a Python AttributeError, such as module 'requests' has no attribute 'get', and Vibe explains it in plain English: which object Python looked in, why the name wasn't there and what to rename or check.",
    description:
      "Paste a Python AttributeError like module has no attribute or 'str' object has no attribute and get it explained in plain English. The sample is requests.py.",
    sampleSummary: "What Python 3.14 printed when a script named requests.py imported requests: the script importing itself, the failing line with carets under requests.get, and the error with Python's rename hint. Nothing is left out.",
    sample: `$ python3 requests.py
Traceback (most recent call last):
  File "/home/dev/weather/requests.py", line 1, in <module>
    import requests
  File "/home/dev/weather/requests.py", line 3, in <module>
    reply = requests.get("http://127.0.0.1:8000/weather.json", timeout=5)
            ^^^^^^^^^^^^
AttributeError: module 'requests' has no attribute 'get' (consider renaming '/home/dev/weather/requests.py' if it has the same name as a library you intended to import)`,
    shows: [
      {
        concept: "the message",
        text: "`AttributeError: module 'requests' has no attribute 'get'` means Python found a module called requests, but not the library. The traceback shows `requests.py`, line 1, importing itself: Python looks in the script's own folder first, so `import requests` loaded this file. The hint says the same: `consider renaming '/home/dev/weather/requests.py'`.",
      },
      {
        concept: "which file was imported",
        text: "`requests.__file__` tells you which file Python imported. From the project folder the import ran the script again and failed; from /tmp it printed `/home/dev/weather/.venv/lib/python3.14/site-packages/requests/__init__.py`, the installed library.",
      },
      {
        concept: "the fix that worked",
        text: "Renaming the script to weather.py, with nothing else changed, let `import requests` find the library, and the script printed `Lisbon 18.5` from the test API, exit code 0.",
      },
      {
        concept: "the wrong type",
        text: "`AttributeError: 'str' object has no attribute 'append'` is the other common kind: the value isn't the type the code expects. The first product's tags were a list and printed `MUG-01 ['kitchen', 'spring-sale']`; the second had `\"tags\": \"clothing\"`, a string, and strings have no append.",
      },
    ],
    notes: [
      "Run with Python 3.14.7, pip 26.2.1 and requests 2.34.2 in a venv on Linux, in a test folder mounted at /home/dev/weather.",
      "A script named json.py shadows the standard library the same way: `module 'json' has no attribute 'loads'`, with a hint that it `has the same name as the standard library module named 'json'`.",
    ],
    watchOut:
      "Reinstalling the library doesn't help. `pip install -q --force-reinstall requests==2.34.2` ran without an error, and the script failed again with the same `has no attribute 'get'`: the installed copy was never the problem; the file named requests.py was.",
  },
  {
    id: "cors-error",
    fileName: "cors-error.txt",
    sampleIsOutput: true,
    published: "2026-11-19",
    heading: "CORS errors",
    title: "CORS error explained, with the fix",
    related: ["javascript", "curl", "json", "http-headers"],
    lead: "Paste a CORS error and the server code behind it and Vibe explains what the browser blocked and why: which origin asked, which header was missing, and why the fix goes on the server, so you can check a suggested fix before you accept it.",
    description:
      "Paste a CORS error and get it explained in plain English, free online. The sample is the console error a front end got from its own API, with the API's code.",
    sampleSummary: "What Chromium logged when a page on http://localhost:5173 fetched a small Node API on port 3000, then that API's code: a common setup, with the front end and the API on different ports.",
    sample: `// Browser console on http://localhost:5173
Access to fetch at 'http://localhost:3000/api/todos' from origin 'http://localhost:5173' has been blocked by CORS policy: No 'Access-Control-Allow-Origin' header is present on the requested resource.
Failed to load resource: net::ERR_FAILED

// api/server.js: the API the front end calls
const http = require("node:http");

const server = http.createServer((req, res) => {
  if (req.url === "/api/todos" && req.method === "GET") {
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify([{ id: 1, task: "Buy milk" }]));
    return;
  }
  res.writeHead(404);
  res.end();
});

server.listen(3000);`,
    shows: [
      {
        concept: "origins",
        text: "An origin is the scheme, host and port together. `http://localhost:5173` and `http://localhost:3000` differ only in the port, and that is enough to make them different origins, so the browser treats the API as another origin and applies CORS.",
      },
      {
        concept: "the missing header",
        text: "The request did reach the API: the server logged `GET /api/todos` and answered 200. The browser then kept the reply from the page because it had no `Access-Control-Allow-Origin` header, and `fetch` threw `TypeError: Failed to fetch`. A request sent from outside the browser, with the same `Origin` header, got the JSON back.",
      },
      {
        concept: "the fix",
        text: "Adding `\"Access-Control-Allow-Origin\": \"http://localhost:5173\"` to the reply's headers made the same fetch work. `*` worked too, but it lets pages from any origin read the reply. A value naming another origin, `http://localhost:3000`, failed with `has a value 'http://localhost:3000' that is not equal to the supplied origin`.",
      },
      {
        concept: "preflight",
        text: "An `Authorization` header made the browser ask first: it sent `OPTIONS /api/todos`, which this server answered with 404 and no Allow-Origin, and stopped with `Response to preflight request doesn't pass access control check: No 'Access-Control-Allow-Origin' header is present`, without sending the GET. Answering `OPTIONS` with 204, Allow-Origin and `Access-Control-Allow-Headers: Authorization` let the GET through, and the todos came back.",
      },
    ],
    notes: [
      "Run with Node 25.7.0 and Chromium 156, driven by Playwright. The 2 console lines in the sample are what Chromium logged; the page's own `catch` printed `TypeError Failed to fetch`.",
      "`mode: 'no-cors'` doesn't fix it. The request went out and the server answered 200, but the page got an empty response with status 0, and `res.json()` failed with `Unexpected end of input`.",
    ],
    watchOut:
      "CORS doesn't protect your API. It decides what pages from other origins, in a browser, can do with a reply: the plain GET reached the server and got its 200 even when the page couldn't read the answer, and a request from outside a browser read the todos although the reply had no `Access-Control-Allow-Origin` header. Keep real checks, such as who is signed in, on the server.",
  },
  {
    id: "react-key-warning",
    fileName: "key-warning.log",
    sampleIsOutput: true,
    published: "2026-11-29",
    heading: "React key warnings",
    title: "React \"unique key prop\" warning, explained",
    related: ["react-useeffect", "javascript", "json", "html"],
    lead: "Paste a React warning, such as Each child in a list should have a unique \"key\" prop, and Vibe explains it in plain English: which list it means, what a key is for and which value to use.",
    description:
      "Paste React's Each child in a list should have a unique key prop warning and get it explained in plain English. The sample is next dev output.",
    sampleSummary: "What next dev 16.4.6 printed when a client component rendered a product list with no key: the warning from the server render, the request, and the same warning sent on from the browser, marked [browser]. The startup lines above them are left out.",
    sample: `$ npx next dev
Each child in a list should have a unique "key" prop.

Check the render method of \`ProductList\`. See https://react.dev/link/warning-keys for more information.
 GET / 200 in 224ms (next.js: 137ms, application-code: 87ms)
[browser] Each child in a list should have a unique "key" prop.

Check the render method of \`ProductList\`. See https://react.dev/link/warning-keys for more information.`,
    shows: [
      {
        concept: "the message",
        text: "`Each child in a list should have a unique \"key\" prop.` means an array of elements, here from `products.map`, rendered without a key on each one. The next line names the component, ProductList. It appears twice, once from the server render and once from the browser, marked `[browser]`. The page still worked: this is a warning, not a crash.",
      },
      {
        concept: "where the key goes",
        text: "Putting `key={p.id}` on the span inside each li didn't silence it; the same warning came back. The key belongs on the outermost element that map returns, here the li.",
      },
      {
        concept: "the fix that worked",
        text: "`key={p.id}` on the li removed the warning. With 3 typed in the Mug row, sorting by price moved the box with its row: `Cap 9.00 | qty box: \"\"`, then `Mug 12.50 | qty box: \"3\"`.",
      },
      {
        concept: "duplicate keys",
        text: "Keys must also differ from each other. With `key={p.category}`, 2 products shared clothing, and React warned `Encountered two children with the same key`, naming clothing: `Keys should be unique so that components maintain their identity across updates.`",
      },
    ],
    notes: [
      "Run with Next.js 16.4.6 (Turbopack), React 19.3.1 and Node.js 25.7.0 on Linux, with next dev in a test folder mounted at /home/dev/store and Chromium 159 driven by playwright-core 1.65.1. The request times change on every run.",
      "A production build of the same list (`npx next build >/dev/null 2>&1 && npx next start`) printed no warning at all, in the server output or the browser. The check runs only in development, so a missing key can ship unnoticed.",
    ],
    watchOut:
      "`key={i}`, the array index, silences the warning but doesn't identify the product. After typing 3 in the Mug row and sorting, the 3 stayed in the first row, which was now the cap: `Cap 9.00 | qty box: \"3\"`. An index key follows the position, not the item.",
  },
  {
    id: "react-too-many-rerenders",
    fileName: "render-loop.log",
    sampleIsOutput: true,
    published: "2026-11-29",
    heading: "React render loops",
    title: "Too many re-renders in React, explained",
    related: ["react-useeffect", "javascript", "html", "json"],
    lead: "Paste a React render-loop error, such as Too many re-renders, and Vibe explains it in plain English: which line sets state while rendering, why that loops and how to hand React a function instead.",
    description:
      "Paste React's Too many re-renders or Maximum update depth exceeded error and get it explained in plain English. The sample is an onClick that runs too soon.",
    sampleSummary: "What next dev 16.4.6 printed when a client component wrote onClick={setOpen(!open)}: the error, the component and line, a code frame with a caret under the call, and the error digest. Startup lines, the request line and the browser's copy of the error are left out.",
    sample: `$ npx next dev
⨯ Error: Too many re-renders. React limits the number of renders to prevent an infinite loop.
    at CartDrawer (app/CartDrawer.js:9:24)
   7 |   return (
   8 |     <div>
>  9 |       <button onClick={setOpen(!open)}>Cart</button>
     |                        ^
  10 |       {open && <aside className="drawer">2 items in your cart</aside>}
  11 |     </div>
  12 |   ); {
  digest: '3548248150'
}`,
    shows: [
      {
        concept: "the message",
        text: "`Too many re-renders. React limits the number of renders to prevent an infinite loop.` came from `onClick={setOpen(!open)}`: the code inside the braces runs while rendering, so setOpen is called right away instead of being handed to the button. Each call changes state, which starts another render, which calls it again. React stopped the loop and the page returned `GET / 500`.",
      },
      {
        concept: "server and browser",
        text: "The caret under the call, at `app/CartDrawer.js:9:24`, marks the line. The browser hit the same error when it rendered the page, `[browser] Uncaught Error: Too many re-renders.`, so the bug is in the component, not in the server.",
      },
      {
        concept: "the fix that worked",
        text: "`onClick={() => setOpen(!open)}` passes a function for React to call on click. The page loaded with `GET / 200`, and clicking Cart opened the drawer: `aside.drawer: 2 items in your cart`.",
      },
      {
        concept: "Maximum update depth",
        text: "`Maximum update depth exceeded` is the effect version. `setViews(views + 1)` in a useEffect with no dependency list ran after every render and caused the next one. The page didn't crash: React logged the message hundreds of times while the counter climbed into the tens of thousands.",
      },
    ],
    notes: [
      "Run with Next.js 16.4.6 (Turbopack), React 19.3.1 and Node.js 25.7.0 on Linux, with next dev in a test folder mounted at /home/dev/store and Chromium 159 driven by playwright-core 1.65.1. Loop counts and view numbers change from run to run.",
      "With an empty dependency list, `}, []);`, the effect ran when the component mounted and not after its own update: the page showed `p.views: 1 views` and logged no error.",
    ],
    watchOut:
      "Adding `[views]` as the dependency list doesn't stop the loop. The effect changes views, a changed views runs the effect again, and the browser logged the same `Maximum update depth exceeded` message hundreds of times, pointing at `setViews(views + 1);`, with `}, [views]);` just below it.",
  },
  {
    id: "python-typeerror-types",
    fileName: "budget-error.txt",
    sampleIsOutput: true,
    published: "2026-11-29",
    heading: "Python type errors",
    title: "TypeError: unsupported operand type(s) in Python",
    related: ["python-traceback", "python", "csv", "json"],
    lead: "Paste a Python TypeError, such as unsupported operand type(s) for +: 'int' and 'str', and Vibe explains it in plain English: which 2 types met, where the text came from and how to convert it.",
    description:
      "Paste a Python TypeError like unsupported operand type(s) or can only concatenate str and get it explained in plain English. The sample is CSV amounts as text.",
    sampleSummary: "What Python 3.14 printed when an expense report added CSV amounts to a running total: each call from main down to the addition, a `^` under the + with `~` marks under its 2 sides, and the error naming both types. Nothing is left out.",
    sample: `$ python3 report.py
Traceback (most recent call last):
  File "/home/dev/budget/report.py", line 21, in <module>
    main()
    ~~~~^^
  File "/home/dev/budget/report.py", line 18, in main
    print("November total: " + monthly_total(rows))
                               ~~~~~~~~~~~~~^^^^^^
  File "/home/dev/budget/report.py", line 12, in monthly_total
    total = total + row["amount"]
            ~~~~~~^~~~~~~~~~~~~~~
TypeError: unsupported operand type(s) for +: 'int' and 'str'`,
    shows: [
      {
        concept: "the message",
        text: "`TypeError: unsupported operand type(s) for +: 'int' and 'str'` means + got a number on the left and text on the right, and Python won't guess whether you meant to add or to join. Under `total = total + row[\"amount\"]`, the `^` marks the + and the `~` marks cover both sides: total started as 0, and each amount arrived as text.",
      },
      {
        concept: "text from a file",
        text: "Printing one row showed `'amount': '42.50'`, in quotes: the csv module gives every field as a string, even when it looks like a number. input() does the same with whatever you type.",
      },
      {
        concept: "the fix that worked",
        text: "Converting with `float(row[\"amount\"])` and formatting the line with an f-string printed `November total: 152.75`, the 4 amounts added up, exit code 0.",
      },
      {
        concept: "joining text",
        text: "Converting the amounts alone moved the error to the print line: `TypeError: can only concatenate str (not \"float\") to str`. `\"November total: \" + monthly_total(rows)` joins text with a number; an f-string, or str() around the number, fixes that line.",
      },
    ],
    notes: [
      "Run with Python 3.14.7 on Linux, in a test folder mounted at /home/dev/budget.",
      "`int(row[\"amount\"])` doesn't work for amounts with cents: it raised `ValueError: invalid literal for int() with base 10: '42.50'`, while float() read the same values.",
    ],
    watchOut:
      "Turning both sides into strings makes the error go away and the result wrong: with `str(total) + row[\"amount\"]` the report printed `November total: 042.5018.0012.2580.00`, the amounts glued together as text, exit code 0.",
  },
  {
    id: "asyncio",
    fileName: "fetch_all.py",
    published: "2026-11-06",
    title: "Python async and await explained (asyncio)",
    related: ["python", "python-traceback", "javascript"],
    lead: "Paste async Python and Vibe explains what runs at the same time and what waits: what `async def`, `await`, `gather` and a timeout do, and which line quietly stops everything else.",
    description:
      "Paste Python asyncio code and get async and await explained in plain English, free online. The sample starts 3 stand-in page loads at once with asyncio.gather.",
    sampleSummary: "A Python script that starts 3 slow loads at once with `asyncio.gather`, each one a stand-in that sleeps, and gives the slowest a 3 second timeout.",
    sample: `# fetch_all.py: start 3 stand-in page loads at once, give up on any that take too long
import asyncio
import time

async def fetch(name, seconds):
    print(f"{time.perf_counter() - START:.1f}s start {name}")
    await asyncio.sleep(seconds)  # stands in for a network call
    print(f"{time.perf_counter() - START:.1f}s done {name}")
    return f"{name}: {seconds}s"

async def main():
    results = await asyncio.gather(
        fetch("users", 1.0),
        fetch("orders", 2.0),
        asyncio.wait_for(fetch("reports", 5.0), timeout=3.0),
        return_exceptions=True,
    )
    for r in results:
        print(repr(r))

START = time.perf_counter()
asyncio.run(main())
print(f"total {time.perf_counter() - START:.1f}s")`,
    shows: [
      {
        concept: "async def and await",
        text: "`async def` makes `fetch` a coroutine function: calling it only creates a coroutine object, and nothing inside runs until something awaits it. Called without `await`, `fetch(\"users\", 1.0)` printed nothing, and Python warned `coroutine 'fetch' was never awaited`. `await asyncio.sleep(...)` pauses this one fetch and lets the others run in the meantime.",
      },
      {
        concept: "gather",
        text: "`asyncio.gather` started all 3 at once: users, orders and reports each printed `0.0s start`. Users finished at 1.0s and orders at 2.0s, and the whole script took 3.0s. Awaiting the same 3 one after another took 6.0s, because each one started only when the one before had finished.",
      },
      {
        concept: "timeouts",
        text: "`asyncio.wait_for(..., timeout=3.0)` canceled reports at 3.0s, 2 seconds before its 5 second sleep would have ended, and its result came back as `TimeoutError()`. `return_exceptions=True` is why the other 2 results survived. Without it, `gather` raised the `TimeoutError` at 3.0s and `main` never got the users and orders results.",
      },
      {
        concept: "blocking calls",
        text: "When users used `time.sleep(1.0)` instead of `await asyncio.sleep(1.0)`, orders and reports didn't start until 1.0s, and the script took 4.0s instead of 3.0s. `time.sleep` holds the whole program, so nothing else can run until it returns. A 4 second `time.sleep` in one task held back the other task, so its 3 second timeout started at 4.0s and fired at 7.0s.",
      },
    ],
    notes: [
      "Run with Python 3.14.7. The script printed users and orders done at 1.0s and 2.0s, then `'users: 1.0s'`, `'orders: 2.0s'`, `TimeoutError()` and `total 3.0s`. Every timing above is from the same script or a variant of it, rounded to 0.1s.",
      "`asyncio.TaskGroup`, the newer way to run tasks together, stops the rest when one fails: with reports timing out at 0.5s, it canceled orders at 0.5s too and raised an `ExceptionGroup`. `gather` without `return_exceptions` did not: `main` got the error at 0.5s, and orders still finished at 2.0s.",
    ],
    watchOut:
      "One ordinary blocking call inside async code slows every task, with no error. `time.sleep`, `requests.get` or a heavy loop in an `async def` holds the program the same way `time.sleep(1.0)` held users here: the other loads waited, and a timeout couldn't fire until the call returned. In async code, use the awaitable version, such as `await asyncio.sleep` or an async HTTP client, or hand the blocking call to `asyncio.to_thread`.",
  },
  {
    id: "git-detached-head",
    fileName: "git-checkout.txt",
    sampleIsOutput: true,
    published: "2026-11-29",
    heading: "git detached HEAD",
    title: "You are in 'detached HEAD' state in git, explained",
    related: ["git-log", "git-rebase", "git-merge-conflict", "git-diff"],
    lead: "Paste a git detached HEAD message, such as You are in 'detached HEAD' state, and Vibe explains it in plain English: what HEAD points at, why commits made there sit on no branch and how to keep them.",
    description:
      "Paste git's detached HEAD message or its leaving commits behind warning and get it explained in plain English. The sample is a checkout of a v1.0 tag.",
    sampleSummary: "What git 2.55 printed when a test repository's v1.0 tag was checked out: the detached HEAD advice, the switch commands it suggests and the commit HEAD now points at. Nothing is left out.",
    sample: `$ git checkout v1.0
Note: switching to 'v1.0'.

You are in 'detached HEAD' state. You can look around, make experimental
changes and commit them, and you can discard any commits you make in this
state without impacting any branches by switching back to a branch.

If you want to create a new branch to retain commits you create, you may
do so (now or later) by using -c with the switch command. Example:

  git switch -c <new-branch-name>

Or undo this operation with:

  git switch -

Turn off this advice by setting config variable advice.detachedHead to false

HEAD is now at 328e60d Add the cart total`,
    shows: [
      {
        concept: "the message",
        text: "`You are in 'detached HEAD' state.` means HEAD, the pointer to what you have checked out, now points at a commit, `HEAD is now at 328e60d Add the cart total`, instead of at a branch. Checking out a tag, as here, or a commit hash does this. Nothing has gone wrong yet: the checkout ended with exit code 0.",
      },
      {
        concept: "commits on no branch",
        text: "A commit made here, `[detached HEAD 1252a80] Round the cart total`, moves HEAD and nothing else. `git status` then says `HEAD detached from v1.0`, and in the log only `(HEAD)` points at 1252a80 while main stays at 9aa988e.",
      },
      {
        concept: "the fix that worked",
        text: "`git switch -c round-total`, run before leaving, put a branch on the current commit: `Switched to a new branch 'round-total'`, and the log showed `(HEAD -> round-total)` on 1252a80. The commit now belongs to a branch like any other.",
      },
      {
        concept: "getting it back",
        text: "Already switched away? The commit still exists. `git reflog -4` listed `1252a80 HEAD@{1}: commit: Round the cart total`, and `git branch round-total 1252a80`, the command git's warning suggests, put a branch back on it.",
      },
    ],
    notes: [
      "Run with git 2.55.0 on Linux in a test repository at /home/dev/shop with 3 commits and a v1.0 tag on the second. Fixed commit dates keep the hashes the same on every run; yours will differ.",
      "`git push` while detached stops with `fatal: You are not currently on a branch.` and suggests `git push origin HEAD:<name-of-remote-branch>`. Filled in as `git push origin HEAD:main`, it was rejected, `HEAD -> main (non-fast-forward)`, and `git push origin HEAD:round-total` failed with `not a full refname`. `git switch -c round-total` and then `git push -u origin round-total` worked.",
    ],
    watchOut:
      "`git switch main` right after the commit looks like getting back to normal, but git printed `Warning: you are leaving 1 commit behind` and switched anyway, exit code 0. `git branch` then listed only main and `git log --oneline main` had no Round the cart total: the work was on no branch, and only its hash, or the reflog, still led to it.",
  },
  {
    id: "node-econnrefused",
    fileName: "npm-start.log",
    sampleIsOutput: true,
    published: "2026-11-29",
    heading: "Node connection errors",
    title: "connect ECONNREFUSED in Node.js, explained",
    related: ["javascript", "npm-error", "sql", "curl"],
    lead: "Paste a Node.js connection error, such as ECONNREFUSED 127.0.0.1:5432, and Vibe explains it in plain English: which address and port refused, why nothing was listening there and what to start first.",
    description:
      "Paste Node's connect ECONNREFUSED error for a database or API and get it explained in plain English. The sample is an app started before its Postgres database.",
    sampleSummary: "What npm start printed when a Node.js app using pg 8.23.1 queried PostgreSQL on 127.0.0.1:5432 before any database was running: npm's script lines, where the error was thrown, the error with its fields, and Node's version line. Nothing is left out.",
    sample: `$ npm start

> shop@1.0.0 start
> node app.js

/home/dev/shop/node_modules/pg-pool/index.js:45
    Error.captureStackTrace(err)
          ^

Error: connect ECONNREFUSED 127.0.0.1:5432
    at /home/dev/shop/node_modules/pg-pool/index.js:45:11
    at process.processTicksAndRejections (node:internal/process/task_queues:104:5)
    at async file:///home/dev/shop/app.js:6:18 {
  errno: -111,
  code: 'ECONNREFUSED',
  syscall: 'connect',
  address: '127.0.0.1',
  port: 5432
}

Node.js v25.7.0`,
    shows: [
      {
        concept: "the message",
        text: "`connect ECONNREFUSED 127.0.0.1:5432` means the connection was refused (`errno: -111`); here, nothing was listening on that address and port. The app started before its database, and its first query, at `app.js:6:18`, failed with exit code 1.",
      },
      {
        concept: "check the port",
        text: "`pg_isready -h 127.0.0.1 -p 5432` asks the same address without the app: `127.0.0.1:5432 - no response`, exit code 2. For any server the question is the same: is the program you connect to running, on that address and port?",
      },
      {
        concept: "the fix that worked",
        text: "Starting PostgreSQL first fixed it. `pg_ctl` with `-w` waits until the server is ready, `pg_isready` then printed `127.0.0.1:5432 - accepting connections`, and the app printed `Connected. Orders in the database: 3`.",
      },
      {
        concept: "localhost vs 127.0.0.1",
        text: "A database on another address gives the same error. With Postgres listening on ::1 only, the IPv6 form of localhost, the app still got `connect ECONNREFUSED 127.0.0.1:5432`, while `pg_isready -h ::1` printed `::1:5432 - accepting connections`. The host in the URL has to be an address the server listens on.",
      },
    ],
    notes: [
      "Run with Node.js 25.7.0, npm 11.10.1, pg 8.23.1 and PostgreSQL 19.0 on Linux, with the project in a test folder mounted at /home/dev/shop. Each run had a network of its own with only 127.0.0.1 and ::1, so nothing else on the machine could answer.",
      "A fetch to `http://localhost:3000/health` with no API running failed with `TypeError: fetch failed`, caused by `connect ECONNREFUSED ::1:3000` and the same for 127.0.0.1. With the API listening on 127.0.0.1, or on ::1, the same fetch got `200 ok`: Node 25 tries both addresses for localhost.",
    ],
    watchOut:
      "Swapping 127.0.0.1 for localhost doesn't help while the database is down. Node tried both addresses localhost has, and the error became `AggregateError [ECONNREFUSED]` listing `connect ECONNREFUSED ::1:5432` and `connect ECONNREFUSED 127.0.0.1:5432`: the same cause in a longer message.",
  },
  {
    id: "react-objects-child",
    fileName: "objects-child.log",
    sampleIsOutput: true,
    published: "2026-11-29",
    heading: "React child errors",
    title: "Objects are not valid as a React child, explained",
    related: ["react-useeffect", "javascript", "json", "js-typeerror"],
    lead: "Paste a React render error, such as Objects are not valid as a React child, and Vibe explains it in plain English: which value in your JSX is an object, how to find it and what to render instead.",
    description:
      "Paste React's Objects are not valid as a React child error and get it explained in plain English. The sample is a Next.js page that renders an API object.",
    sampleSummary: "What next dev 16.4.6 printed when a server component rendered {order.customer}, an object: the error with the object's keys, the error digest, the 500 response and the same error from the browser, marked [browser]. next dev's first 3 lines, which include the machine's network address, are left out.",
    sample: `$ npx next dev
✓ Ready in 193ms
✓ Running next.config took 12ms

⨯ Error: Objects are not valid as a React child (found: object with keys {name, email}). If you meant to render a collection of children, use an array instead.
    at ignore-listed frames {
  digest: '2676138308'
}
 GET / 500 in 643ms (next.js: 182ms, application-code: 461ms)
[browser] Uncaught Error: Objects are not valid as a React child (found: object with keys {name, email}). If you meant to render a collection of children, use an array instead.`,
    shows: [
      {
        concept: "the message",
        text: "`Objects are not valid as a React child (found: object with keys {name, email})` means JSX tried to show a whole object, here `{order.customer}`. React renders text, numbers, elements and arrays of those, not a plain object, so the render failed with `GET / 500` and the page showed none of its content.",
      },
      {
        concept: "finding the line",
        text: "This error came with no file or line: the stack was `at ignore-listed frames`. The keys are the clue. {name, email} is the shape of customer in what getOrder returns, so the bad spot is wherever JSX uses `order.customer` on its own.",
      },
      {
        concept: "the fix that worked",
        text: "`{order.customer.name}` renders one field of the object, a string. The page returned `GET / 200` and showed `Customer: Dev Team`.",
      },
      {
        concept: "Dates",
        text: "A Date is an object too: `{order.placedAt}` gave `(found: [object Date])`. With `toLocaleDateString(\"en-US\")` on it, the page showed `Placed: 11/28/2026`.",
      },
    ],
    notes: [
      "Run with Next.js 16.4.6 (Turbopack), React 19.3.1 and Node.js 25.7.0 on Linux, with next dev in a test folder mounted at /home/dev/shop and Chromium 159 as the browser. getOrder stands in for an API call. The ready and request times change on every run.",
      "An array of objects fails on its first item: `{order.items}` gave `(found: object with keys {item, qty})`, and for this one the browser error did point at the line, `at Page (app/page.js:10:7)`. Map the array to elements instead.",
    ],
    watchOut:
      "`{String(order.customer)}` makes the error go away, and the page returned `GET / 200`, but it showed `Customer: [object Object]`. Turning the object into a string hides the problem from React; render the field you want instead.",
  },
  {
    id: "tar",
    fileName: "backup-site.sh",
    published: "2026-11-06",
    heading: "tar commands",
    title: "tar command explained: what each letter does",
    related: ["rsync", "find", "chmod"],
    lead: "Paste tar commands and Vibe explains what each letter does: what `c`, `x`, `t`, `z`, `v` and `f` mean, where the files end up, and which mistakes the command won't stop.",
    description:
      "Paste a tar command and get its flags explained in plain English, free online. The sample packs a project into a .tar.gz, lists it and unpacks a copy.",
    sampleSummary: "A shell script that packs a small website folder into a .tar.gz without node_modules and log files, lists what's inside, unpacks a copy into another folder, then pulls out one file.",
    sample: `# backup-site.sh: pack the site into one file, check it, unpack a copy
cd ~/projects

# c = create, z = gzip it, v = list each file, f = the archive's name
tar -czvf site-backup.tar.gz --exclude='node_modules' --exclude='*.log' my-site

# t = list what's inside without unpacking
tar -tzf site-backup.tar.gz

# x = extract; -C = into this folder (it must already exist)
mkdir -p ~/restore
tar -xzvf site-backup.tar.gz -C ~/restore

# pull out one file only
tar -xzf site-backup.tar.gz -C ~/restore my-site/package.json`,
    shows: [
      {
        concept: "c, t and x",
        text: "The first letter says what tar does: `c` creates an archive, `t` lists what's in one and `x` extracts it. On a folder holding package.json, src/index.html, src/app.js, node_modules and server.log, `-tzf` listed 5 entries: `my-site/`, `my-site/package.json`, `my-site/src/`, and the 2 files in src. The listing wrote no files.",
      },
      {
        concept: "z, v and f",
        text: "`z` runs the archive through gzip, `v` prints each file as tar works, and `f` names the archive file, so the name must come straight after it. Written `tar -cfz x.tar.gz my-site`, tar took `z` as the archive's name: it made a file called `z` and failed on `x.tar.gz: Cannot stat: No such file or directory`.",
      },
      {
        concept: "-C and --exclude",
        text: "`--exclude` patterns kept node_modules and server.log out of the archive. GNU tar only applies them when they come before the folder: put after `my-site`, it said `--exclude ‘node_modules’ has no effect`, exited with code 2 and still packed node_modules. `-C ~/restore` unpacked into ~/restore, so the files landed in ~/restore/my-site. With a folder that didn't exist, GNU tar stopped with `Cannot open: No such file or directory`.",
      },
      {
        concept: "one file out",
        text: "A name after the archive extracts only that member, written exactly as `-t` lists it: `my-site/package.json`, not `package.json`. A name that wasn't in the archive gave `Not found in archive`. A pattern like `'my-site/src/*.js'` found nothing in GNU tar until `--wildcards` was added. bsdtar extracted app.js without it, and refused `--wildcards` as an option it doesn't support.",
      },
    ],
    notes: [
      "Run with GNU tar 1.35, and with bsdtar 3.8.9 from libarchive. The tar in macOS is Apple's own, older build of bsdtar (github.com/apple-oss-distributions/libarchive). Both packed the same 5 entries from the sample. GNU tar's `v` printed plain names, and bsdtar's put `a` before each file it added and `x` before each file it extracted.",
      "Where they differ: `-xzf` on a plain .tar stopped GNU tar with `gzip: stdin: not in gzip format`, while bsdtar unpacked it. Both unpacked the .tar.gz with `-xf` and no `z`, because each works out the compression itself when reading.",
    ],
    watchOut:
      "Extracting overwrites files with the same name, without asking. After package.json in ~/restore was changed, extracting the archive into ~/restore again put the archived version back, with no warning and exit code 0. Add `-k` to keep files that already exist: GNU tar then refused each one with `Cannot open: File exists`, and bsdtar skipped them silently. Unpack into an empty folder when you aren't sure what's in an archive.",
  },
  {
    id: "node-heap-out-of-memory",
    fileName: "orders-export.txt",
    sampleIsOutput: true,
    published: "2026-11-29",
    heading: "Node.js memory errors",
    title: "JavaScript heap out of memory in Node.js, explained",
    related: ["javascript", "npm-error", "js-typeerror", "typescript"],
    lead: "Paste a Node.js heap error, such as FATAL ERROR: JavaScript heap out of memory, and Vibe explains it in plain English: what filled the heap, why a bigger limit only delays it and how to hold less at once.",
    description:
      "Paste a Node.js JavaScript heap out of memory crash and get it explained in plain English. The sample is an export job that loads 3 million orders at once.",
    sampleSummary: "What Node.js 25 printed when an export job running with a 128 MB heap tried to load 3 million orders into one array before writing a CSV: its progress, V8's last garbage collection and the fatal error. The native stack trace printed below it is left out.",
    sample: `$ node export.js
loaded 500000 orders
loaded 1000000 orders

<--- Last few GCs --->

[2:0x40c87000]      603 ms: Mark-Compact (reduce) 125.1 (127.1) -> 123.6 (126.3) MB, pooled: 0.0 MB, 65.90 / 0.00 ms (+ 0.2 ms in 12 steps since start of marking, biggest step 0.1 ms, walltime since start of marking 68 ms) (average mu = 0.172, current mu 
FATAL ERROR: Ineffective mark-compacts near heap limit Allocation failed - JavaScript heap out of memory`,
    shows: [
      {
        concept: "the message",
        text: "The job got to `loaded 1000000 orders`, then V8 stopped it with `Ineffective mark-compacts near heap limit Allocation failed - JavaScript heap out of memory`, exit code 134. The last garbage collection freed almost nothing, because every order was still held in the `rows` array.",
      },
      {
        concept: "the limit",
        text: "`NODE_OPTIONS=--max-old-space-size=128` caps the heap's main space at 128\u00a0MB; the total limit came out at 320\u00a0MB with it and 4288\u00a0MB without it on this laptop. Default limits follow the machine's memory, so a job can pass on a laptop and fail in a small container.",
      },
      {
        concept: "the fix that worked",
        text: "Writing each batch of 10,000 rows as it arrives keeps one batch in memory instead of every order. Under the same 128\u00a0MB limit the job printed `wrote 3000000 orders to orders.csv`, and `wc -l` counted 3,000,000 lines.",
      },
      {
        concept: "a cache that never forgets",
        text: "Long-running servers reach the same error more slowly. A response cache that adds every URL and removes none got to `handled 500000 requests, cache holds 500000`, then died with `CALL_AND_RETRY_LAST Allocation failed - JavaScript heap out of memory`.",
      },
    ],
    notes: [
      "Run with Node.js 25.7.0 on Linux in a test folder mounted at /home/dev/orders-export, with `NODE_OPTIONS=--max-old-space-size=128`. The GC timings and addresses change on every run.",
      "Keeping the cache to its 1,000 most recent entries fixed the server: all 5 million requests went through, with `cache holds 1000` at every checkpoint.",
    ],
    watchOut:
      "Doubling the limit to 256\u00a0MB only moved the crash: the job loaded 2 million orders instead of 1 million, then failed with the same fatal error. Memory that grows with the input runs out at some size, whatever the limit.",
  },
  {
    id: "sql-group-by",
    fileName: "revenue.txt",
    sampleIsOutput: true,
    published: "2026-11-29",
    heading: "SQL GROUP BY errors",
    title: "SQL: must appear in the GROUP BY clause, explained",
    related: ["sql", "sql-joins", "sqlite", "supabase-rls"],
    lead: "Paste a SQL GROUP BY error, such as column must appear in the GROUP BY clause, and Vibe explains it in plain English: why the column could have more than one value per group and the fixes that keep your totals right.",
    description:
      "Paste a SQL GROUP BY error and get it explained in plain English. The sample is a revenue per customer report that also selects each order's status.",
    sampleSummary: "What PostgreSQL 19 printed for a report of revenue per customer that grouped by name but also selected each order's status: the query as psql read it, then the error and the column it marks. Nothing is left out.",
    sample: `$ psql -a -f revenue.sql
-- revenue per customer, with the order status
SELECT c.name, o.status, SUM(o.total) AS revenue
FROM orders o
JOIN customers c ON c.id = o.customer_id
GROUP BY c.name
ORDER BY c.name;
psql:revenue.sql:6: ERROR:  column "o.status" must appear in the GROUP BY clause or be used in an aggregate function
LINE 1: SELECT c.name, o.status, SUM(o.total) AS revenue
                       ^`,
    shows: [
      {
        concept: "the message",
        text: "`column \"o.status\" must appear in the GROUP BY clause or be used in an aggregate function` marks `o.status` on line 1. `GROUP BY c.name` folds each customer's orders into one row, and the query asks that row for a status without saying which one.",
      },
      {
        concept: "one row, many values",
        text: "Listing the orders shows the problem: customer ana has a `shipped` order and a `pending` one, so her single grouped row has no one status to show.",
      },
      {
        concept: "the fix that worked",
        text: "Ask a question about the statuses that has one answer per customer. With `COUNT(*) FILTER (WHERE o.status = 'pending') AS pending_orders` in place of `o.status`, ana got 115.00 with 1 pending order, ben 120.00 with 0 and cho 20.00 with 1.",
      },
      {
        concept: "grouping by the key",
        text: "Grouping by the customer's primary key, `GROUP BY c.id`, lets the query select `c.name` and `c.email` as well, since each id has exactly one of each. PostgreSQL accepted it and returned the same 3 totals.",
      },
    ],
    notes: [
      "Run with PostgreSQL 19.0 and psql on Linux, on one new database built from schema.sql, in a test folder mounted at /home/dev/shop. The orders table holds 5 orders from 3 customers.",
      "SQLite runs the original query without an error and picks a status for each customer on its own: ana came back as `('ana', 'shipped', 115)`, although one of her orders is pending.",
    ],
    watchOut:
      "Adding the column to GROUP BY, `GROUP BY c.name, o.status`, makes the error go away but changes the question: ana split into 2 rows, `pending` 75.00 and `shipped` 40.00, and the report gave 4 rows instead of one per customer.",
  },
  {
    id: "git-not-a-repository",
    fileName: "build-run.txt",
    sampleIsOutput: true,
    published: "2026-11-29",
    heading: "Git repository errors",
    title: "Git fatal: not a git repository, explained",
    related: ["git-log", "git-diff", "npm-scripts", "gitignore"],
    lead: "Paste a git error, such as fatal: not a git repository, and Vibe explains it in plain English: which folder git looked in, why there's no .git there and how to get a real repository.",
    description:
      "Paste a fatal: not a git repository error and get it explained in plain English. The sample is a build script run in a project downloaded as a zip.",
    sampleSummary: "What npm 11 and git 2.55 printed when npm run build, whose first step records the commit with git rev-parse, ran in a copy of the project downloaded as a zip: npm's script lines, then git's error. Nothing is left out.",
    sample: `$ npm run build

> orders-api@1.4.0 build
> npm run version && node build.js


> orders-api@1.4.0 version
> git rev-parse --short HEAD > COMMIT

fatal: not a git repository (or any of the parent directories): .git`,
    shows: [
      {
        concept: "the message",
        text: "`fatal: not a git repository (or any of the parent directories): .git` means git looked for a .git folder in the current folder and every folder above it and found none. The build stopped at the version step with exit code 128.",
      },
      {
        concept: "no .git folder",
        text: "A zip download holds the files but not the history. `ls -a` listed package.json, server.js and build.js but no .git, and `git rev-parse --is-inside-work-tree` gave the same fatal error.",
      },
      {
        concept: "the fix that worked",
        text: "Cloning the repository brings the .git folder with it: after `git clone -q remote/orders-api.git orders-api` the same build printed `built orders-api 1.4.0 (def64de)`.",
      },
      {
        concept: "the parent folder",
        text: "The right project still fails from the wrong folder. From the folder above the clone, `git log --oneline -1` gave the same not a git repository error, while `git -C orders-api log --oneline -1` printed the commit.",
      },
    ],
    notes: [
      "Run with git 2.55.0, Node.js 25.7.0 and npm 11.10.1 on Linux, in a test folder mounted at /home/dev; the repository's commit dates are fixed, so the commit id is the same on every run.",
      "The failed step still left something behind: the redirect created an empty `COMMIT` file before git failed, and `ls -a` listed it afterwards.",
    ],
    watchOut:
      "Running `git init` makes the not a git repository error go away, but the new repository has no commits yet. The build failed at the same step with a different message, `fatal: Needed a single revision`, exit code 128.",
  },
  {
    id: "rsync",
    fileName: "backup.sh",
    published: "2026-11-06",
    heading: "rsync commands",
    title: "rsync command explained: flags and trailing slash",
    related: ["tar", "ssh-config", "bash"],
    lead: "Paste rsync commands and Vibe explains what gets copied and what gets deleted: what `-avh`, `-n` and `--delete` do, and why one trailing slash changes where the files go.",
    description:
      "Paste an rsync command and get its flags explained in plain English, free online. The sample mirrors a project into a backup with a dry run first.",
    sampleSummary: "A backup script that mirrors a project folder into a backup drive: a dry run first, a prompt that stops unless you type yes, then the real run with `--delete` and `--exclude`.",
    sample: `# backup.sh: dry run first, then mirror the project into the backup drive
SRC=~/projects/my-site/      # trailing slash: copy what's inside my-site
DEST=/mnt/backup/my-site     # so the files land directly in here

# -n = dry run: list what would change, touch nothing
rsync -avhn --delete --exclude='node_modules/' --exclude='*.log' "$SRC" "$DEST"
read -rp "Check every line above. Type yes to run it for real: " ok
[ "$ok" = yes ] || exit 1

# the real run: -a keeps times and permissions, -v lists files, -h sizes in K/M
# --delete removes files from DEST that are gone from SRC
rsync -avh --delete --exclude='node_modules/' --exclude='*.log' "$SRC" "$DEST"

# without the trailing slash, rsync would copy the folder itself
# and make /mnt/backup/my-site/my-site:
# rsync -avh ~/projects/my-site "$DEST"`,
    shows: [
      {
        concept: "-a, -v and -h",
        text: "`-a` copies folders inside folders and keeps each file's times and permissions, `-v` lists every file it copies and `-h` writes sizes like `150.03K`. The first real run listed package.json, src/index.html and src/logo.png. Run again with nothing changed, it listed no files at all: rsync skips a file whose size and time already match.",
      },
      {
        concept: "the trailing slash",
        text: "`~/projects/my-site/` with the slash means what's inside my-site, so package.json landed at /mnt/backup/my-site/package.json. The commented-out last line, run on its own without the slash, copied the folder itself and made /mnt/backup/my-site/my-site, a second full copy one level down. That line has no `--exclude`, so node_modules and server.log came along too.",
      },
      {
        concept: "-n dry run",
        text: "`-n` printed the same file list as the real run and ended with `(DRY RUN)`. It even printed `created directory`, but the backup folder was still empty afterwards. The `read` line then waits: with SRC pointed at an empty folder, the dry run listed 3 `deleting` lines, and pressing Enter without typing yes stopped the script with both backup entries still there.",
      },
      {
        concept: "--delete and --exclude",
        text: "After src/index.html was deleted from the project, the next run printed `deleting src/index.html` and removed it from the backup. Without `--delete`, a file deleted from the project stayed in the backup. Excluded files are protected: a node_modules folder already in the backup survived `--delete`, and only `--delete-excluded` removed it.",
      },
    ],
    notes: [
      "Run with rsync 3.5.0 on Linux, with /mnt/backup as a local folder and a small project of package.json, src/index.html, a 150 KB src/logo.png, node_modules and server.log. The rsync in macOS is Apple's own build, which includes openrsync, a separate program (github.com/apple-oss-distributions/rsync), so its messages and options can differ from these.",
      "With a typo in the source path, `my-sit/`, rsync printed `change_dir` for that path, then `failed: No such file or directory`, exited with code 23 and deleted nothing.",
    ],
    watchOut:
      "`--delete` makes the backup match the source, even when the source is wrong. With an empty folder as the source, a `--delete` run removed every file in the backup and exited with code 0, as if all went well. Check SRC before a `--delete` run, keep the dry run and the yes prompt, and keep a second copy that the mirror never deletes from.",
  },
  {
    id: "github-actions",
    fileName: "test.yml",
    published: "2026-11-29",
    heading: "GitHub Actions",
    title: "GitHub Actions workflows explained, line by line",
    related: ["yaml", "npm-scripts", "package-lock", "bash"],
    lead: "Paste a GitHub Actions workflow and Vibe explains it in plain English: when it runs, what each job and step does, where `${{ }}` values come from and which lines can break it.",
    description:
      "Paste a GitHub Actions workflow and get it explained in plain English. The sample tests a Node.js project on 2 versions for pushes and pull requests.",
    sampleSummary: "A workflow file, .github/workflows/test.yml, that runs on pushes to main and on pull requests, and tests a small Node.js project with npm ci and npm test on Node.js 22 and 24.",
    sample: `name: CI

on:
  push:
    branches: [main]
  pull_request:

jobs:
  test:
    runs-on: ubuntu-latest
    strategy:
      matrix:
        node: [22, 24]
    steps:
      - uses: actions/checkout@v7
      - uses: actions/setup-node@v7
        with:
          node-version: \${{ matrix.node }}
          cache: npm
      - run: npm ci
      - run: npm test`,
    shows: [
      {
        concept: "triggers",
        text: "`on:` lists what starts the workflow: a push to main, and any pull request. A misspelled event doesn't stand out by eye, but actionlint stopped `pull_requests` with `unknown Webhook event \"pull_requests\"` and pointed at line 6.",
      },
      {
        concept: "the job and the matrix",
        text: "`runs-on: ubuntu-latest` picks the machine for the job, and `matrix` with `node: [22, 24]` makes 2 copies of it, one per version. `${{ matrix.node }}` reads the value for each copy. With a typo, `matrix.nodes`, actionlint said `property \"nodes\" is not defined in object type {node: number}` at line 18.",
      },
      {
        concept: "uses and run",
        text: "`uses:` runs a published action at a version tag: `actions/checkout@v7` gets the code and `actions/setup-node@v7` installs Node.js, with its settings under `with:`. `run:` steps are shell commands. The 2 here, `npm ci` and `npm test`, passed in the test folder on Node.js 25.7.0 rather than 22 and 24: the test reporter printed one dot for the 1 test, and the exit code was 0.",
      },
      {
        concept: "indentation",
        text: "YAML reads structure from spaces. With `with:` moved 2 spaces left, actionlint stopped with `could not parse as YAML: did not find expected '-' indicator` and pointed at line 14, `steps:`, not at line 17 where the change was. When a YAML error points somewhere odd, check the indentation of the lines under it.",
      },
    ],
    notes: [
      "No workflow ran on GitHub. actionlint 1.7.12, downloaded from its GitHub release and checked against the release's checksums, checked the file and printed nothing, exit code 0. In the run the file was .github/workflows/ci.yml, with the same contents. The job's commands ran with Node.js 25.7.0 and npm 11.10.1 on Linux in a test folder mounted at /home/dev/shop-api.",
      "`npm ci` needs a lock file. Without package-lock.json it stopped with `npm error code EUSAGE` and said it can only install with an existing package-lock.json, so commit the lock file along with the workflow.",
    ],
    watchOut:
      "A step that prints the pull request title looks harmless, but the title is pasted into the shell command before it runs, so whoever writes the title can add commands. With that step added before `npm ci`, actionlint flagged `\"github.event.pull_request.title\" is potentially untrusted` on line 20, the new step, and said to pass it through an environment variable instead.",
  },
  {
    id: "go-panic",
    fileName: "panic.txt",
    sampleIsOutput: true,
    published: "2026-11-29",
    heading: "Go panics",
    title: "Go panic: nil pointer dereference, explained",
    related: ["go", "segmentation-fault", "json", "java-stack-trace"],
    lead: "Paste a Go panic, such as invalid memory address or nil pointer dereference, and Vibe explains it in plain English: which value was nil, which line used it and how to read the goroutine trace that points there.",
    description:
      "Paste panic: runtime error: invalid memory address or nil pointer dereference and get it explained in plain English, free online. The sample is a Go crash.",
    sampleSummary: "What Go 1.27.4 printed when a short inventory program ignored the error from loading a store.json that didn't exist, then read a field through the nil result: the panic, the signal line, the goroutine trace and go run's exit line. Nothing is left out.",
    sample: `$ go run .
panic: runtime error: invalid memory address or nil pointer dereference
[signal SIGSEGV: segmentation violation code=0x1 addr=0x0 pc=0x521ac5]

goroutine 1 [running]:
main.main()
	/home/dev/inventory/main.go:32 +0x25
exit status 2`,
    shows: [
      {
        concept: "the message",
        text: "`invalid memory address or nil pointer dereference` means the code followed a pointer that was nil. The next line, starting `[signal SIGSEGV: segmentation violation`, says the same at the operating system's level: `addr=0x0`, address 0, is where a nil pointer points. `go run` printed `exit status 2`, the program's own exit code, and then ended with exit code 1 itself.",
      },
      {
        concept: "the goroutine trace",
        text: "`goroutine 1 [running]:` is the goroutine that crashed, here the main one, and under `main.main()` is the file and line, `/home/dev/inventory/main.go:32`: `item := store.Items[\"mug\"]`. `store` was nil because `loadStore` returned nil with an error, and `store, _ :=` threw the error away.",
      },
      {
        concept: "the fix that worked",
        text: "Checking the error first turned the panic into a message that names the problem: `load store: open store.json: no such file or directory`. With store.json in place, the same program printed `Mug: 12 in stock` with exit code 0. The fix also checks the map lookup with `item, ok :=`, because a missing key gives a nil item too.",
      },
      {
        concept: "other nil values",
        text: "With store.json present but no mug in it, the same panic pointed at `main.go:33`, the line that reads `item.Name`: the lookup returned nil. Inside a goroutine, the trace named `main.main.func1()` and added `created by main.main in goroutine 1` with the line that started it.",
      },
    ],
    notes: [
      "Run with Go 1.27.4 on Linux in a test folder mounted at /home/dev/inventory, which is why the paths start with `/home/dev/inventory`. On your computer they show where your own file is. Go was mounted at /usr/local/go, its usual install path.",
      "Built with `go build` and run directly, the program printed the same panic and trace without the `exit status 2` line, and ended with exit code 2 itself.",
    ],
    watchOut:
      "A `recover()` that prints a friendly line hides the cause. The program printed `something went wrong, please try again` with exit code 0 and no word about the missing store.json. Check the error that `loadStore` returns instead, as the fix does.",
  },
  {
    id: "rust-borrow-errors",
    fileName: "borrow-errors.txt",
    sampleIsOutput: true,
    published: "2026-11-29",
    heading: "Rust borrow errors",
    title: "Rust E0502 and E0382 borrow errors explained",
    related: ["rust", "cpp", "c", "segmentation-fault"],
    lead: "Paste a Rust borrow error, such as borrow of moved value, and Vibe explains it in plain English: which line borrowed or moved the value, which line used it afterward and which change keeps both working.",
    description:
      "Paste Rust borrow errors like E0502 and E0382, borrow of moved value, and get them explained in plain English, free online. The sample is a cargo build.",
    sampleSummary: "What cargo and rustc 1.100.1 printed for a short shopping cart program that keeps a reference across a push and uses a vector after moving it: 2 errors with labeled source lines. Left out after them: E0382's notes, which suggest borrowing or cloning, and 3 closing lines ending `could not compile`.",
    sample: `$ cargo run -q
error[E0502]: cannot borrow \`cart\` as mutable because it is also borrowed as immutable
  --> src/main.rs:23:5
   |
22 |     let first = &cart[0];
   |                  ---- immutable borrow occurs here
23 |     cart.push(Item { name: "Stickers".to_string(), cents: 300 });
   |     ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^ mutable borrow occurs here
24 |     println!("First item: {}", first.name);
   |                                ---------- immutable borrow later used here

error[E0382]: borrow of moved value: \`cart\`
  --> src/main.rs:27:48
   |
18 |     let mut cart = vec![
   |         -------- move occurs because \`cart\` has type \`Vec<Item>\`, which does not implement the \`Copy\` trait
...
26 |     apply_discount(cart, 10);
   |                    ---- value moved here
27 |     println!("Total after discount: {}", total(&cart));
   |                                                ^^^^^ value borrowed here after move`,
    shows: [
      {
        concept: "the message",
        text: "`error[E0502]` says `cart` was borrowed to change it while another borrow of it was still in use, and `error[E0382]` says `cart` was used after it had been moved away. These are compile errors: the build ended with `could not compile` and exit code 101, so nothing ran.",
      },
      {
        concept: "the 3 labels",
        text: "Each error marks the lines that matter. For E0502: line 22, `immutable borrow occurs here`, where first points into the vector; line 23, `mutable borrow occurs here`, the push, which may move the vector's items to new memory; and line 24, `immutable borrow later used here`. The first borrow has to end before the push, or not be a borrow at all.",
      },
      {
        concept: "the fix that worked",
        text: "Copying the name out with `let first_name = cart[0].name.clone();` ends the borrow before the push, and `let cart = apply_discount(cart, 10);` keeps the vector the function hands back. The program printed `First item: Mug` and `Total after discount: 2700` with exit code 0.",
      },
      {
        concept: "moved values",
        text: "E0382's labels and notes give the cause: `move occurs because` cart is a `Vec<Item>`, which isn't Copy, and apply_discount's parameter says `this parameter takes ownership of the value`. `rustc --explain E0382` starts with `A variable was used after its contents have been moved elsewhere.`",
      },
    ],
    notes: [
      "Run with rustc and cargo 1.100.1 on Linux in a test folder mounted at /home/dev/cart. cargo prints paths from the project folder, such as `src/main.rs:23:5`, so yours start with your own file names.",
      "With 2 `&mut cart` borrows in a row, rustc gave a third code, `error[E0499]`: cannot borrow cart as mutable more than once at a time, with labels on the `first mutable borrow occurs here` and the `second mutable borrow occurs here`.",
    ],
    watchOut:
      "The compiler's own note suggests cloning, and following it compiles but changes the result. With `#[derive(Clone)]` and `apply_discount(cart.clone(), 10)`, the program printed `Total after discount: 3000` instead of 2700: the discount went to the copy, and the copy was thrown away. Keep the value the function returns.",
  },
  {
    id: "git-rebase",
    fileName: "git-rebase-todo",
    sampleIsOutput: true,
    published: "2026-11-06",
    heading: "git rebase -i todo lists",
    title: "git rebase -i explained: the interactive todo list",
    related: ["git-log", "git-diff", "gitignore", "git-merge-conflict"],
    lead: "Paste the todo list from `git rebase -i` and Vibe explains what each line will do to your commits: `pick`, `fixup`, `reword` and `drop`, and why the branch needs a force push afterwards.",
    description:
      "Paste a git rebase -i todo list and get each line explained in plain English, free online. The sample folds 2 messy commits into one before a pull request.",
    sampleSummary: "The todo list `git rebase -i main` opened for a branch of 5 commits, edited to fold 2 fix-up commits into the first, reword one and drop one, with part of git's own help text kept below it.",
    sample: `pick 7b4c146 # Add discount codes
fixup c6d63af # wip
fixup 998ecaf # fix typo
reword 0c79299 # Use discount in checkout
drop 803b36d # Add gitignore

# Rebase 94f964d..803b36d onto 94f964d (5 commands)
# Commands:
# p, pick <commit> = use commit
# r, reword <commit> = use commit, but edit the commit message
# s, squash <commit> = use commit, but meld into previous commit
# f, fixup [-C | -c] <commit> = like "squash" but keep only the previous
#                    commit's log message, unless -C is used, in which case
#                    keep only this commit's message; -c is same as -C but
#                    opens the editor
# d, drop <commit> = remove commit
# These lines can be re-ordered; they are executed from top to bottom.
# If you remove a line here THAT COMMIT WILL BE LOST.
# However, if you remove everything, the rebase will be aborted.`,
    shows: [
      {
        concept: "pick, fixup and squash",
        text: "Each line is one commit, oldest first, and git runs them from the top. `pick` keeps a commit as it is. The 2 `fixup` lines folded wip and fix typo into Add discount codes and kept only that commit's message, so the debug lines wip added and fix typo took out left no trace. With `squash` for wip and the other lines left as `pick`, git opened the message editor with both messages, Add discount codes and wip, for you to combine.",
      },
      {
        concept: "reword and drop",
        text: "`reword` kept the change and stopped for a new message: Use discount in checkout became Apply discount codes at checkout. `drop` removed the Add gitignore commit, and its .gitignore file with it. The branch went from 5 commits to 2, and git printed `Successfully rebased and updated refs/heads/feature/discounts`.",
      },
      {
        concept: "new hashes and the push",
        text: "A rebase writes new commits: the 2 left were 0076ae5 and 1279aa9, and none of the old hashes was on the branch any more. The copy on the remote still pointed at the old tip, 803b36d, so a plain `git push` was rejected as `non-fast-forward`. `git push --force-with-lease` replaced it, and printed `forced update`.",
      },
      {
        concept: "reordering",
        text: "Lines can be moved, and git applies them in the new order. With fix typo moved above wip, the rebase stopped at fix typo with `The previous cherry-pick is now empty`, because the debug lines it takes out weren't there yet, and exited with code 1. `git rebase --abort` put the branch back to all 5 commits.",
      },
    ],
    notes: [
      "Run with git 2.55.0 on Linux in a test repo: main with one commit, and a feature/discounts branch of 5 commits by a test author. `GIT_SEQUENCE_EDITOR` supplied the edited todo list and `GIT_EDITOR` the new message, in place of an editor window. The todo list above is the one git wrote, with the 5 commands edited and 17 of its 30 help lines left out.",
      "Deleting every line stopped the rebase with `error: nothing to do` and left all 5 commits as they were.",
    ],
    watchOut:
      "Deleting a line drops that commit, and git doesn't ask. With the Add gitignore line deleted instead of marked `drop`, the rebase printed `Successfully rebased`, exited with code 0, and .gitignore was gone from the branch. The old commits stay in the repo for a while, and git kept the old tip in ORIG_HEAD, 803b36d here. Because the dropped commit was that tip, `git cherry-pick 803b36d` brought it back.",
  },
  {
    id: "xargs",
    fileName: "shrink-logs.sh",
    published: "2026-11-06",
    heading: "xargs commands",
    title: "xargs explained: how it works, with find",
    related: ["find", "grep", "sed"],
    lead: "Paste a `find | xargs` line and Vibe explains how file names become arguments: what `-0`, `-n`, `-P`, `-I {}` and `-r` do, and why a space in a file name breaks the plain version.",
    description:
      "Paste an xargs command and get it explained in plain English, free online. The sample gzips old logs 4 at a time and shows how a space in a name breaks a pipe.",
    sampleSummary: "A shell script that compresses log files at least 8 days old (`-mtime +7`), 4 at a time, moves the results into an archive folder, deletes temp files only if there are any, and ends with the plain `find | xargs` line that breaks.",
    sample: `# shrink-logs.sh: compress old log files, one gzip per file, 4 at a time
cd ~/app/logs || exit 1

# -print0 / -0: names end in a NUL byte, so spaces in names are safe
find . -name '*.log' -mtime +7 -print0 | xargs -0 -P 4 -n 1 gzip -v

# -I {}: put each name where {} is, one command per name
find . -maxdepth 1 -name '*.log.gz' -print0 | xargs -0 -I {} mv {} archive/

# -r: run nothing if find found nothing (without it, GNU xargs runs once)
find . -name '*.tmp' -print0 | xargs -0 -r rm -v

# the one that breaks: plain find | xargs splits "error log.log" in two
find . -name '*.log' | xargs ls -l`,
    shows: [
      {
        concept: "-print0 and -0",
        text: "xargs reads names from its input and adds them to the end of the command. `-print0` ends each name with a NUL byte and `-0` splits only there, so `jobs 2.log` stayed one name. The last line has neither, and xargs split on the space: ls got `./error` and `log.log`, printed `cannot access` for each, and xargs exited with code 123. A file named it's.log stopped plain xargs with `unmatched single quote`.",
      },
      {
        concept: "-n and -P",
        text: "`-n 1` gives each command one name, so the 5 old logs ran gzip 5 times. Without `-n`, xargs ran one gzip with all 5 names. `-P 4` runs up to 4 commands at once: 5 jobs that each sleep 1 second took 2.0 seconds with `-P 4` and 5.0 with `-P 1`. Output can mix: the `-v` lines of 4 gzips came out tangled on one line.",
      },
      {
        concept: "-I {}",
        text: "`-I {}` runs one command per name and puts the name where `{}` is, here in the middle, because `mv` needs the folder last. All 5 .log.gz files ended up in archive/, `jobs 2.log.gz` included, while the 2 newer logs stayed where they were.",
      },
      {
        concept: "-r on empty input",
        text: "With no .tmp files, find printed nothing, and GNU xargs still ran `rm -v` once with no names: rm printed `missing operand` and xargs exited with code 123. With `-r`, nothing ran and the exit code was 0, which matters in a script that stops on the first error.",
      },
    ],
    notes: [
      "Run with GNU findutils 4.11.0 (find and xargs) and gzip 1.14 on Linux, in a test logs folder of 7 files: 5 last changed 10 days ago, `jobs 2.log` among them, and 2 new ones, `error log.log` and today.log.",
      "The xargs in macOS is a BSD version. Its manual in Apple's source (github.com/apple-oss-distributions/shell_cmds, shell_cmds-329) says it doesn't run the command on empty input, and that `-r` is accepted there but does nothing.",
    ],
    watchOut:
      "Plain `find | xargs rm` can delete the wrong file. In a folder with a file named keep and a file named `keep me.tmp`, `find . -name '*.tmp' | xargs rm -v` printed `removed './keep'`, then `cannot remove 'me.tmp'`. The .tmp file was still there and keep was gone. Use `-print0` with `-0` every time a command deletes or moves files.",
  },
  {
    id: "nginx-502",
    fileName: "bad-gateway.txt",
    sampleIsOutput: true,
    published: "2026-11-29",
    heading: "nginx 502 errors",
    title: "nginx 502 Bad Gateway: connect() failed, explained",
    related: ["http-headers", "curl", "lsof", "systemd"],
    lead: "Paste an nginx error log line, such as connect() failed (111: Connection refused), and Vibe explains it in plain English: which app nginx tried to reach, why it couldn't and how a 502 differs from a 504.",
    description:
      "Paste an nginx 502 Bad Gateway error log line and get it explained in plain English, free online. The sample is connect() failed: Connection refused.",
    sampleSummary: "What a request to nginx 1.30.8 on port 8080 got when the API behind it, on port 3000, wasn't running: the status, nginx's 502 page and the line nginx wrote to its error log. The run printed all of it from one command line, with a separator line; here it is split into the 2 commands that print it.",
    sample: `$ curl -s -o /tmp/body -w "HTTP %{http_code}\\n" http://localhost:8080/; cat /tmp/body
HTTP 502
<html>
<head><title>502 Bad Gateway</title></head>
<body>
<center><h1>502 Bad Gateway</h1></center>
<hr><center>nginx/1.30.8</center>
</body>
</html>
$ cat logs/error.log
2026/11/29 03:06:21 [error] 5#0: *1 connect() failed (111: Connection refused) while connecting to upstream, client: 127.0.0.1, server: localhost, request: "GET / HTTP/1.1", upstream: "http://127.0.0.1:3000/", host: "localhost:8080"`,
    shows: [
      {
        concept: "the message",
        text: "`connect() failed (111: Connection refused) while connecting to upstream` means nginx tried to open a connection to the app behind it, the upstream, and nothing was listening there. nginx then answered the visitor with `502 Bad Gateway`. The 502 page itself says nothing about why; the reason is only in the log.",
      },
      {
        concept: "reading the line",
        text: "After the time and `[error]`, the line says who asked and for what: `client: 127.0.0.1`, `request: \"GET / HTTP/1.1\"` and, most useful, `upstream: \"http://127.0.0.1:3000/\"`, the address from `proxy_pass`. Asking that address directly, curl got `Failed to connect to 127.0.0.1:3000`, so the problem was the app, not nginx.",
      },
      {
        concept: "the fix that worked",
        text: "Starting the API, which printed `orders api on 127.0.0.1:3000`, fixed it without touching nginx.conf: the same request got `HTTP 200` and `orders api ok`, and error.log stayed empty.",
      },
      {
        concept: "502 or 504",
        text: "When the API was running but took 5 seconds to answer, with `proxy_read_timeout 2s`, nginx gave up and answered `504 Gateway Time-out`, logging `upstream timed out (110: Connection timed out) while reading response header from upstream`. A 502 with connection refused means nothing answered; here, the 504 meant the app accepted the connection but answered too slowly.",
      },
    ],
    notes: [
      "Run with nginx 1.30.8, built from nginx.org's signed source as an ordinary user, and Node.js 25.7.0 on Linux, in a test folder mounted at /home/dev/site that nginx used as its prefix, on port 8080. The date and time at the start of each log line come from the run.",
      "With `proxy_pass http://localhost:3000` and the API listening only on 127.0.0.1, the request still got `HTTP 200`, but error.log gained a refused connection to `upstream: \"http://[::1]:3000/\"`: nginx tried the IPv6 address for localhost first, then the next one.",
    ],
    watchOut:
      "Raising timeouts doesn't help a 502 like this. With `proxy_connect_timeout 300s` and `proxy_read_timeout 300s`, nginx still answered `HTTP 502` at once, with the same `Connection refused` line: a refused connection fails immediately, so there is nothing to wait for.",
  },
  {
    id: "postgres-errors",
    fileName: "psql-error.txt",
    sampleIsOutput: true,
    published: "2026-11-29",
    heading: "Postgres errors",
    title: "relation \"users\" does not exist in Postgres",
    related: ["sql", "prisma-schema", "supabase-rls", "sqlite"],
    lead: "Paste a PostgreSQL error, such as relation \"users\" does not exist, and Vibe explains it in plain English: which table or row the database means, why it refused and what has to run first.",
    description:
      "Paste a PostgreSQL error like relation \"users\" does not exist or duplicate key value and get it explained in plain English. The sample is a psql seed run.",
    sampleSummary: "What psql 19.0 printed when a seed script ran against a new database before the script that creates its table: the file and line, the error and the statement with a caret under the table name. Then the table list, which was empty. Nothing is left out.",
    sample: `$ psql -X -q -h /tmp -U postgres -d shop -v ON_ERROR_STOP=1 -f seed.sql
psql:seed.sql:3: ERROR:  relation "users" does not exist
LINE 1: INSERT INTO users (email, name) VALUES
                    ^
$ psql -X -q -h /tmp -U postgres -d shop -v ON_ERROR_STOP=1 -c '\\dt'
        List of tables
 Schema | Name | Type | Owner 
--------+------+------+-------
(0 rows)`,
    shows: [
      {
        concept: "the message",
        text: "`ERROR:  relation \"users\" does not exist` means the database has no table, view or other relation called users that this query can see. `psql:seed.sql:3:` gives the file and the line where the statement ended, and the `^` under users in `LINE 1:` marks the name it couldn't find. With `ON_ERROR_STOP=1`, psql stopped there with exit code 3.",
      },
      {
        concept: "what exists",
        text: "`\\dt` listed `(0 rows)`: the database was empty, because schema.sql, the file that creates users, hadn't run yet. Schema and seed scripts have to run in that order.",
      },
      {
        concept: "the fix that worked",
        text: "Running schema.sql first and then seed.sql worked: the SELECT listed `ana@example.com` and `ben@example.com` as rows 1 and 2, with exit code 0.",
      },
      {
        concept: "duplicate keys",
        text: "Running seed.sql a second time failed differently: `duplicate key value violates unique constraint \"users_email_key\"`, with `DETAIL:  Key (email)=(ana@example.com) already exists.` The table existed now, and the `UNIQUE` on email refused a second Ana. Postgres named the constraint users_email_key: the table, the column, then key.",
      },
    ],
    notes: [
      "Run with PostgreSQL 19.0, built from postgresql.org's source as an ordinary user, on Linux, with a new database for each case and psql reading files from a test folder mounted at /home/dev/shop.",
      "When schema.sql created the table as `\"Users\"`, with quotes and a capital U, the seed still failed with `relation \"users\" does not exist`, and `\\dt` listed `Users`. Postgres turns unquoted names to lower case, so users and \"Users\" are different tables.",
    ],
    watchOut:
      "`ON CONFLICT DO NOTHING` makes the duplicate error go away by skipping the row. With Ana's name changed to Ana Silva in the seed, psql printed `INSERT 0 0`, nothing inserted, and the table still said `Ana`. If the seed is meant to update rows that already exist, that skip loses the change.",
  },
  {
    id: "docker-build-error",
    fileName: "build.log",
    sampleIsOutput: true,
    published: "2026-11-29",
    heading: "docker build errors",
    title: "docker build error: package-lock.json not found",
    related: ["package-lock", "npm-error", "gitignore", "bash"],
    lead: "Paste a failed docker build log, such as a COPY that ends in \"/package-lock.json\": not found, and Vibe explains it in plain English: which Dockerfile line failed, what the build could see and what to change.",
    description:
      "Paste a failed docker build log and get it explained in plain English, free online: COPY not found and npm ci errors. The sample is a BuildKit COPY error.",
    sampleSummary: "What docker build 29.10.1 printed when the Dockerfile copied package-lock.json from a Node project that had never created one: the failing step, the Dockerfile lines around it and the final ERROR. BuildKit's 26 progress lines for steps #0 to #7, between the command and the summary, are left out.",
    sample: `$ docker build -t orders-api .
------
 > [3/5] COPY package.json package-lock.json ./:
------
Dockerfile:3
--------------------
   1 |     FROM node:24-alpine
   2 |     WORKDIR /app
   3 | >>> COPY package.json package-lock.json ./
   4 |     RUN npm ci --omit=dev
   5 |     COPY . .
--------------------
ERROR: failed to build: failed to solve: failed to compute cache key: failed to calculate checksum of ref 6fg6i34s4m3zhrihtimzgv4io::lsg6xvneacm06m7rskbxr2yuk: "/package-lock.json": not found`,
    shows: [
      {
        concept: "the message",
        text: "`\"/package-lock.json\": not found` means a file named in a COPY wasn't in the build context, the folder given by the `.` at the end of `docker build -t orders-api .`. The `>>>` marks the line that failed, `COPY package.json package-lock.json ./`, and the path starts with a slash because it is relative to that folder, not to your disk. The id after `failed to calculate checksum of ref` changed between builds; ignore it.",
      },
      {
        concept: "what the build sees",
        text: "Listing the project with `ls -a` showed `Dockerfile`, `index.js` and `package.json`, and no lockfile: npm install had never run in this project, so there was nothing to copy.",
      },
      {
        concept: "the fix that worked",
        text: "`npm install --package-lock-only` created package-lock.json without installing anything locally. The same Dockerfile then built, and `docker run --rm orders-api` printed `orders api: unpaid orders expire after 900000 ms`, exit code 0. Commit the lockfile so the next build has it too.",
      },
      {
        concept: "npm ci in a layer",
        text: "With a lockfile that didn't list a dependency added later, the COPY passed and `RUN npm ci --omit=dev` failed inside the build: npm said package.json and package-lock.json weren't `in sync` and printed `Missing: dotenv@17.4.2 from lock file`. Docker only reports `did not complete successfully: exit code: 1`; the reason is in the npm lines above it.",
      },
    ],
    notes: [
      "Run with Docker 29.10.1 in rootless mode, buildx 0.39.1 and the node:24-alpine image on Linux, with the docker CLI in a test folder mounted at /home/dev/orders-api. BuildKit's timings, and the order its steps print in, changed between runs.",
      "With package-lock.json in the folder but listed in .dockerignore, the build failed the same way, `\"/package-lock.json\": not found`, after a warning: `CopyIgnoredFile: Attempting to Copy file \"package-lock.json\" that is excluded by .dockerignore (line 3)`.",
    ],
    watchOut:
      "Changing the line to `COPY package*.json ./` makes the COPY pass, because a wildcard that matches only package.json isn't an error. The build then failed 1 step later: npm ci stopped with `can only install with an existing package-lock.json`. The lockfile was still missing; the wildcard only moved the error.",
  },
  {
    id: "ps-aux",
    fileName: "ps-aux.txt",
    sampleIsOutput: true,
    published: "2026-11-06",
    heading: "ps aux output",
    title: "ps aux output explained, column by column",
    related: ["bash", "grep", "awk", "lsof"],
    lead: "Paste what `ps aux` printed and Vibe explains each column: who owns a process, how much CPU and memory it uses, and what `R`, `S`, `T` and `Z` in the STAT column mean.",
    description:
      "Paste ps aux output and get every column explained in plain English, free online. The sample has a busy loop at 99% CPU, a stopped job and a zombie.",
    sampleSummary: "`ps aux` output trimmed to the header, PID 1 and 2, and a test session: a Node server, a Python loop using a full CPU core, a Python list of 60 million items, a sleeping job, a stopped job and a zombie.",
    sample: `$ ps aux   # Linux, procps-ng 4.0.7: the header, PID 1 and 2, then a test session
USER         PID %CPU %MEM    VSZ   RSS TTY      STAT START   TIME COMMAND
root           1  0.0  0.0  21516  4780 ?        Ss   Nov05   0:41 /usr/lib/systemd/systemd --switched-root --system --deserialize=56 splash
root           2  0.0  0.0      0     0 ?        S    Nov05   0:00 [kthreadd]
devuser   880085  0.1  0.3 1276360 53804 ?       SNl  21:54   0:00 node -e require("http").createServer((q,r)=>r.end("ok")).listen(4321)
devuser   880086 99.2  0.0  17632  9512 ?        R<   21:54   0:06 python3 -c while True: pass
devuser   880087  2.1  2.9 486384 478368 ?       S<   21:54   0:00 python3 -c import time; x = [0] * 60_000_000; time.sleep(600)
devuser   880088  0.0  0.0   6252  2528 ?        S<   21:54   0:00 sleep 600
devuser   880089  0.0  0.0  17632  9808 ?        S<   21:54   0:00 python3 -c import os, time if os.fork() == 0: os._exit(0) time.sleep(600)
devuser   880090  0.0  0.0   6252  2524 ?        T<   21:54   0:00 sleep 600
devuser   880109  0.0  0.0      0     0 ?        Z<   21:54   0:00 [python3] <defunct>`,
    shows: [
      {
        concept: "USER, PID and COMMAND",
        text: "Each row is one process: the account that owns it, its ID and the full command line, so `python3 -c while True: pass` tells 3 Python processes apart. PID 1 is systemd, which starts everything else. Names in square brackets like `[kthreadd]` are usually kernel threads, with 0 for VSZ and RSS; the zombie, `[python3] <defunct>`, gets brackets too. START is a clock time for recent processes and a date, `Nov05`, for older ones. TTY is `?` for a process with no terminal.",
      },
      {
        concept: "%CPU and TIME",
        text: "`99.2` means the loop kept one CPU core busy. In procps, %CPU is CPU time divided by how long the process has existed, not what it is doing right now: a process that was busy for its first 3 seconds and then slept showed 49.8 at 6 seconds and 24.9 at 12. TIME, `0:06` for the loop, is its total CPU time so far.",
      },
      {
        concept: "VSZ and RSS",
        text: "Both are in KiB. RSS is memory actually in RAM: the list of 60 million items had 478368, about 467 MiB, and %MEM showed 2.9, its share of this machine's 16 GB. VSZ is address space the process has reserved, often far bigger: the Node server's VSZ was 1276360, about 1.2 GiB, with an RSS of only 53804. When something uses too much memory, look at RSS.",
      },
      {
        concept: "STAT letters",
        text: "The first letter is the state: `R` running, `S` asleep until something happens, `T` stopped (that sleep got `kill -STOP`), `Z` a zombie, a process that has exited but whose parent hasn't collected it yet. Letters after it add detail: `s` leads a session, `l` has more than one thread, `N` runs at low priority and `<` at raised priority.",
      },
    ],
    notes: [
      "Run with ps from procps-ng 4.0.7 on Linux, on a machine with 12 logical CPUs and 16 GB of RAM. The account name in the sample is a placeholder, devuser, the same length as the real one, so the columns line up as ps printed them.",
      "`ps aux | grep` lists the grep as well, because its own command line contains the pattern: with 2 test processes running, `grep 'psgreptest'` returned 3 rows, one of them the grep. `grep '[p]sgreptest'` can't match itself, and returned only the 2.",
      "In Apple's ps manual (github.com/apple-oss-distributions/adv_cmds, adv_cmds-237), `-u` shows user, pid, %cpu, %mem, vsz, rss, tt, state, start, time and command, the same columns. There `I` marks a process asleep for more than about 20 seconds, while procps uses `I` for an idle kernel thread.",
    ],
    watchOut:
      "A zombie can't be killed: it has already exited. `kill -9` on the zombie's PID left it in state `Z`, and it went away only when its parent, the Python process that forked it, was killed. If zombies pile up, the fix is in the parent, which has to wait for its children.",
  },
  {
    id: "systemd",
    fileName: "notes-api.service",
    published: "2026-11-08",
    heading: "systemd service files",
    title: "systemd service file explained, section by section",
    related: ["bash", "env", "cron"],
    lead: "Paste a systemd unit file and Vibe explains what each line does: what `ExecStart=` runs and where, which exits `Restart=` brings back, and where the `Environment=` values come from.",
    description:
      "Paste a systemd service file and get each line explained in plain English, free online. The sample keeps a small API running and restarts it after a crash.",
    sampleSummary: "A user service file for a small Python API: the folder it runs in, its settings from `Environment=` and an optional .env file, and a restart 2 seconds after it crashes.",
    sample: `# notes-api.service: keep a small Python API running, restart it if it crashes
# install: systemctl --user link ./notes-api.service, then start notes-api
[Unit]
Description=Notes API
After=network.target

[Service]
Type=simple
WorkingDirectory=%h/apps/notes-api
Environment=APP_ENV=production PORT=8040
EnvironmentFile=-%h/apps/notes-api/.env
ExecStart=/usr/bin/python3 app.py
Restart=on-failure
RestartSec=2

[Install]
WantedBy=default.target`,
    shows: [
      {
        concept: "[Unit], [Service] and [Install]",
        text: "`[Unit]` names the service and sets its order, `[Service]` says what to run and how, and `[Install]` is ignored while the service runs: `systemctl --user enable` and `disable` read it (systemd.unit). Enabling it created a link to the file in default.target.wants, the list of what your user session starts. `systemd-analyze --user verify` printed nothing for this file and exited with code 0.",
      },
      {
        concept: "WorkingDirectory= and ExecStart=",
        text: "`ExecStart=` is the command, with the full path to the program. `%h` is your home folder, so python3 started in ~/apps/notes-api and found app.py there. With that folder missing, systemd printed `Changing to the requested working directory failed` and `Failed at step CHDIR`, then scheduled a restart because of `Restart=on-failure`, which failed the same way.",
      },
      {
        concept: "Environment= and EnvironmentFile=",
        text: "`Environment=` set APP_ENV=production and PORT=8040, and the app reported both. A .env file with `PORT=8041` won over that line: the app moved to 8041 and 8040 stopped answering. The `-` before the path makes the file optional. Without it, a missing .env stopped the start with `Failed to load environment files: No such file or directory`.",
      },
      {
        concept: "Restart= and RestartSec=",
        text: "`Restart=on-failure` brings the service back when it exits with an error. When the app exited with code 1, systemd logged `status=1/FAILURE`, then `Scheduled restart job, restart counter is at 1`, and after the 2-second `RestartSec=` wait a new process, with a new PID, answered. When the app exited with code 0, it stayed stopped, because a clean exit isn't a failure.",
      },
    ],
    notes: [
      "Run with systemd 261 and Python 3.14.7 on Linux as a user service, with no root: `systemctl --user link` pointed systemd at the file and `systemctl --user start notes-api` started it. app.py is a short test server that reports its settings and exits with code 1 or 0 on request.",
      "After an edit to the file, `systemctl --user status` warned that the unit file `changed on disk` and said to run `systemctl --user daemon-reload` to load the new version.",
      "`After=network.target` does nothing in a user service. `After=` only sets the order and doesn't start anything by itself (systemd.unit), and network.target belongs to the system service manager: it isn't in the user manager's list of units (systemd.special), and `systemctl --user show network.target` printed `LoadState=not-found`. default.target is the main target of the user service manager (systemd.special).",
    ],
    watchOut:
      "`Restart=on-failure` gives up on a service that keeps crashing. With `RestartSec=0` and the app crashing each time it came back, systemd restarted it 4 times, refused the 5th with `Start request repeated too quickly` and left it failed, with nothing on port 8040. This file doesn't set a limit, so systemd's defaults applied: 5 starts in 10 seconds (`StartLimitBurst=` and `StartLimitIntervalSec=`). After fixing the cause, `systemctl --user reset-failed notes-api` clears that state so you can start it right away.",
  },
  {
    id: "js-async-foreach",
    fileName: "send-confirmations.txt",
    sampleIsOutput: true,
    published: "2026-11-29",
    heading: "async forEach loops",
    title: "Async forEach: why the loop doesn't wait",
    related: ["javascript", "typescript", "asyncio", "js-typeerror"],
    lead: "Paste a JavaScript loop with await inside, such as forEach with an async callback, and Vibe explains it in plain English: why the loop doesn't wait, what runs first and which loop to use instead.",
    description:
      "Paste a JavaScript forEach with an async callback and get it explained in plain English. The sample is a mailer that closes before any email is sent.",
    sampleSummary: "What Node.js 25 printed when a script sent 3 order confirmations with orders.forEach(async ...) and then closed the mailer: the 3 sends starting, the count, the mailer closing, then the error from the first send that resumed. Nothing is left out.",
    sample: `$ node send-confirmations.js
Sending confirmations for 3 orders
  sending order 1042
  sending order 1043
  sending order 1044
Sent 0 of 3
mailer closed
file:///home/dev/shop/mailer.js:8
    if (this.closed) throw new Error(\`mailer is closed, could not email order \${order.id}\`);
                           ^

Error: mailer is closed, could not email order 1042
    at Mailer.send (file:///home/dev/shop/mailer.js:8:28)
    at runNextTicks (node:internal/process/task_queues:65:5)
    at listOnTimeout (node:internal/timers:567:9)
    at process.processTimers (node:internal/timers:541:7)
    at async file:///home/dev/shop/send-confirmations.js:13:3

Node.js v25.7.0`,
    shows: [
      {
        concept: "what happened",
        text: "forEach started all 3 sends, `sending order 1042` to 1044, and moved on without waiting for any of them, so the next line printed `Sent 0 of 3` and the mailer closed. 20 ms later the first send resumed, found the mailer closed and threw `mailer is closed, could not email order 1042`, exit code 1.",
      },
      {
        concept: "what forEach returns",
        text: "forEach ignores what its callback returns. An async callback returns a promise, and forEach drops it: calling forEach with an async callback gave `undefined`, while map kept the promises, `[ Promise { 1 }, Promise { 2 } ]`.",
      },
      {
        concept: "the fix that worked",
        text: "`for (const order of orders)` with `await mailer.send(order)` inside waits for each email before starting the next. Every order was emailed, then `Sent 3 of 3`, then the mailer closed, exit code 0.",
      },
      {
        concept: "all at once",
        text: "Promise.all over orders.map also waits, but starts the 3 sends together: all 3 sending lines came first, then the 3 emailed lines, then `Sent 3 of 3`. Use it when the sends don't depend on each other.",
      },
    ],
    notes: [
      "Run with Node.js 25.7.0 on Linux in a test folder mounted at /home/dev/shop. mailer.js stands in for an email API; each send waits 20 ms, so the order of events is the same on every run.",
      "Node stopped the whole process because nothing was waiting on the promise that failed. An unhandled rejection like this ends a Node.js process by default.",
    ],
    watchOut:
      "Putting await in front of orders.forEach looks like it should wait, but forEach returns undefined, and awaiting undefined finishes at once. The output was the same as before: `Sent 0 of 3`, then `mailer is closed, could not email order 1042`, exit code 1.",
  },
  {
    id: "js-nullish-coalescing",
    fileName: "checkout-total.txt",
    sampleIsOutput: true,
    published: "2026-11-29",
    heading: "JavaScript ?? vs ||",
    title: "JavaScript ?? vs ||: keeping zero and false",
    related: ["javascript", "typescript", "json", "js-typeerror"],
    lead: "Paste a JavaScript default written with ||, such as discountPercent || 10, and Vibe explains it in plain English: which values || throws away, why 0 and false count as missing and when ?? fits.",
    description:
      "Paste JavaScript code that sets defaults with || and get it explained in plain English. The sample is a checkout that turns a 0% discount into 10%.",
    sampleSummary: "What Node.js 25 printed for a checkout whose settings.json says no discount (0), no gift wrap (false) and free shipping (0), read with || defaults: the 2 cart lines and the totals. Nothing is left out.",
    sample: `$ node checkout.js
Mug  2 x  12.50
Tee  1 x  18.00
Subtotal       43.00
Discount 10%   -4.30
Gift wrap       3.00
Shipping        4.99
Total          46.69`,
    shows: [
      {
        concept: "the wrong total",
        text: "settings.json says 0% discount, no gift wrap and free shipping, yet the checkout took 10% off, added a 3.00 gift wrap fee and charged 4.99 shipping, for 46.69 instead of 43.00. Nothing failed: exit code 0.",
      },
      {
        concept: "what || keeps",
        text: "`||` takes the right side whenever the left is falsy, and 0, false and an empty string are all falsy: `0 || 10` gave 10 and `false || true` gave true. `??` steps in only for null and undefined: `0 ?? 10` gave 0 and `false ?? true` gave false.",
      },
      {
        concept: "the fix that worked",
        text: "With `??` in place of `||` in the 3 defaults, the settings stayed as written: `Discount  0%`, no gift wrap, no shipping and a total of 43.00.",
      },
      {
        concept: "defaults still work",
        text: "`??` still fills in what's missing. With discountPercent left out of settings.json, the default applied and the checkout printed `Discount 10%`, while gift wrap and shipping stayed at 0.",
      },
    ],
    notes: [
      "Run with Node.js 25.7.0 on Linux in a test folder mounted at /home/dev/shop, with no packages installed.",
      "`??` can't be mixed with || or && without parentheses. With `settings.discountPercent ?? settings.legacyDiscount || 10` in checkout.js, Node stopped before printing anything: `SyntaxError: Unexpected token '||'`. Write `(a ?? b) || c` or `a ?? (b || c)`.",
    ],
    watchOut:
      "Rewriting the defaults as ternaries, `settings.discountPercent ? settings.discountPercent : 10`, tests truthiness the same way `||` does. The output matched the bug line for line: 10% off, 3.00 gift wrap, 4.99 shipping, total 46.69.",
  },
  {
    id: "js-numeric-sort",
    fileName: "sorted-totals.txt",
    sampleIsOutput: true,
    published: "2026-11-29",
    heading: "JS number sorting",
    title: "JavaScript sort numbers: why 100 comes before 25",
    related: ["javascript", "typescript", "json", "js-typeerror"],
    lead: "Paste a JavaScript sort that puts numbers in the wrong order, such as totals.sort(), and Vibe explains it in plain English: why sort compares text, what a comparator returns and which one to write.",
    description:
      "Paste a JavaScript sort() that orders numbers wrong and get it explained in plain English. The sample is an order report where 100 sorts before 25.",
    sampleSummary: "What Node.js 25 printed for a report that sorted 5 order totals with totals.sort() and listed them smallest first: the list and the smallest and largest it picked. Nothing is left out.",
    sample: `$ node report.js
Order totals, smallest first:
  1. 100
  2. 25
  3. 250
  4. 40
  5. 9.5
Smallest: 100
Largest: 9.5`,
    shows: [
      {
        concept: "the wrong order",
        text: "The list starts at `1. 100` and ends at `5. 9.5`, so the report called 100 the smallest order and 9.5 the largest. sort() with no argument doesn't fail: it sorted, only not by size, exit code 0.",
      },
      {
        concept: "what sort compares",
        text: "Without a compare function, sort turns each value into text and orders the text. `\"100\" < \"25\"` is true because 1 comes before 2, while `100 < 25` is false, and `[100, 25, 9.5].sort()` came back as `[ 100, 25, 9.5 ]`.",
      },
      {
        concept: "the fix that worked",
        text: "`totals.sort((a, b) => a - b)` compares the numbers: a negative result puts a first, a positive one puts b first. The list ran 9.5, 25, 40, 100, 250, with `Smallest: 9.5` and `Largest: 250`.",
      },
      {
        concept: "objects and toSorted",
        text: "For objects, compare the field: `orders.toSorted((a, b) => b.total - a.total)` put order 1046, 250, first. toSorted returns a new array, so the run printed `orders[0] is still order 1042`; plain sort reorders the original array.",
      },
    ],
    notes: [
      "Run with Node.js 25.7.0 on Linux in a test folder mounted at /home/dev/shop, with the 5 totals written into report.js and no packages installed.",
      "Names with numbers in them need a numeric compare: plain toSorted gave `[ 'item1', 'item10', 'item2' ]`, and localeCompare with `{ numeric: true }` gave `[ 'item1', 'item2', 'item10' ]`.",
    ],
    watchOut:
      "A comparator that returns `a > b` gives true or false instead of a number, and sort can't order by that. The list came back in its original order, 25, 100, 9.5, 40, 250: `Smallest: 25` was wrong, while `Largest: 250` happened to look right.",
  },
  {
    id: "terraform",
    fileName: "main.tf",
    published: "2026-11-08",
    title: "Terraform code explained, block by block",
    related: ["yaml", "json", "ini"],
    lead: "Paste Terraform and Vibe explains what it will build and change: each `resource`, `variable` and `output`, what `plan` and `apply` do, and why one changed value can destroy and rebuild a resource.",
    description:
      "Paste Terraform code and get it explained in plain English, free online. The sample writes a file with a random name and runs without a cloud account.",
    sampleSummary: "A main.tf that pins 2 providers, takes an `env` variable, makes a random name and writes it into a JSON file, then prints the name as an output.",
    sample: `# main.tf: write a small config file with a random name, no cloud account needed
terraform {
  required_providers {
    local  = { source = "hashicorp/local", version = "2.9.1" }
    random = { source = "hashicorp/random", version = "3.9.1" }
  }
}

variable "env" {
  type    = string
  default = "staging"
}

resource "random_pet" "name" {
  keepers = { env = var.env }
}

resource "local_file" "config" {
  filename = "\${path.module}/out/\${var.env}.json"
  content  = jsonencode({ env = var.env, name = random_pet.name.id })
}

output "app_name" {
  value = random_pet.name.id
}`,
    shows: [
      {
        concept: "providers and init",
        text: "`required_providers` says which plugins the code needs and pins their versions. `terraform init` downloaded hashicorp/local v2.9.1 and hashicorp/random v3.9.1, printed `signed by HashiCorp` for each, and wrote .terraform.lock.hcl with those versions. Terraform's own message says to commit that lock file so later `terraform init` runs pick the same versions.",
      },
      {
        concept: "resources and references",
        text: "Each `resource` block is one thing Terraform manages. `random_pet.name.id` points at the name the first resource makes, so Terraform created random_pet first and the file second, and wrote out/staging.json with `{\"env\":\"staging\",\"name\":\"immense-dassie\"}`. A typo, `random_pet.nme.id`, stopped `terraform validate` with `Reference to undeclared resource`.",
      },
      {
        concept: "plan and apply",
        text: "`terraform plan` lists what would change and changes nothing: `Plan: 2 to add, 0 to change, 0 to destroy`. `apply` does it, but asks first: `Only 'yes' will be accepted to approve.` Answering no printed `Apply cancelled.` and created nothing, and `-auto-approve` skips the question. Run again with nothing changed, apply printed `No changes. Your infrastructure matches the configuration.`",
      },
      {
        concept: "variables and outputs",
        text: "`env` defaults to staging, and `-var env=production` changes it for one run. The `output` printed `app_name = \"immense-dassie\"` after the first apply, and `terraform output` prints it again any time. Because the name's `keepers` include `env`, changing env made a new name, powerful-giraffe, instead of keeping the old one.",
      },
    ],
    notes: [
      "Run with Terraform 1.17.1 on Linux, downloaded from releases.hashicorp.com and checked against HashiCorp's signed checksums, in a new folder holding only main.tf, with no backend, so the state stayed in a local terraform.tfstate. No cloud account or credentials were used.",
      "When out/production.json was deleted by hand, the next plan noticed and planned to write it again: `local_file.config will be created`, `Plan: 1 to add`.",
    ],
    watchOut:
      "Changing one value can destroy things, not just edit them. With `-var env=production`, the plan said `must be replaced` for both resources and ended `Plan: 2 to add, 0 to change, 2 to destroy`. Apply deleted out/staging.json and replaced the name. Read the destroy count in every plan before you type yes. The state file also keeps a copy of what it wrote: terraform.tfstate held the JSON file's full content in plain text, so never commit it.",
  },
  {
    id: "assembly",
    fileName: "sum.s",
    sampleIsOutput: true,
    published: "2026-11-08",
    title: "Assembly code explained: arm64 from a C function",
    related: ["c", "cpp", "make"],
    lead: "Paste assembly from a debugger or Compiler Explorer and Vibe explains it in plain English: which register holds which C variable, how `subs` and `b.ne` make a loop, and what changes between `-O0`, `-O1` and `-O2`.",
    description:
      "Paste assembly code and get it explained in plain English, free online. The sample is a C function that adds up an array, compiled by clang to arm64.",
    sampleSummary: "A 7-line C function that adds up an array of ints, and the arm64 assembly clang 22.1.8 made from it at `-O1` for macOS: 13 instructions, with the C on top as comments.",
    sample: `; sum.c (clang 22.1.8, -O1, arm64-apple-macos)
; int sum(const int *nums, int count) {
;     int total = 0;
;     for (int i = 0; i < count; i++) {
;         total += nums[i];
;     }
;     return total;
; }
	.globl	_sum                            ; -- Begin function sum
_sum:                                   ; @sum
	cmp	w1, #1
	b.lt	LBB0_4
	mov	w8, #0                          ; =0x0
	mov	w9, w1
LBB0_2:                                 ; =>This Inner Loop Header: Depth=1
	ldr	w10, [x0], #4
	add	w8, w10, w8
	subs	x9, x9, #1
	b.ne	LBB0_2
	mov	x0, x8
	ret
LBB0_4:
	mov	w8, #0                          ; =0x0
	mov	x0, x8
	ret`,
    shows: [
      {
        concept: "registers and arguments",
        text: "The C names are gone, and registers hold the values. Arm's calling convention, the AAPCS64, passes the first 8 integer and pointer arguments in `x0` to `x7` and returns the result in `x0`, so `nums` arrives in `x0`, `count` in `w1`, and `mov x0, x8` hands back the total. `w1` is the low 32 bits of `x1`, the size of an `int`. A caller built the same way put the array's address in `x0` and 4 in `w1`, then jumped to `_sum`.",
      },
      {
        concept: "compare and branch",
        text: "`cmp w1, #1` and `b.lt LBB0_4` skip the loop when `count` is less than 1, and LBB0_4 returns 0. The loop is the 4 instructions after LBB0_2: `ldr w10, [x0], #4` loads one int and moves `x0` 4 bytes on to the next one, `add` adds it to the total in `w8`, `subs` takes 1 off a copy of `count` in `x9`, and `b.ne` jumps back until that copy reaches 0. No register counts `i` up: the compiler counts down instead.",
      },
      {
        concept: "-O0 and -O1",
        text: "At `-O0` the same function was 25 instructions, with a loop of 16. It kept `nums`, `count`, `total` and `i` in memory on the stack and loaded them again on every pass: 13 of its instructions read or write `[sp, ...]`. At `-O1` it was 13 instructions with a loop of 4, and none of them touched the stack.",
      },
      {
        concept: "arm64 and x86-64",
        text: "The same C built for x86-64 Linux is a different instruction set: `testl` and `jle` instead of `cmp` and `b.lt`, `nums` in `rdi` and `count` in `esi`, and a loop that adds straight from memory with one `addl (%rdi,%rdx,4), %eax`. Every arm64 instruction took 4 bytes, and the x86-64 ones took 1 to 6. Linked with a test `main` and run, it returned 16 for 3, 5, -2 and 10, 0 for a count of 0 or -3, and 703 for the numbers 1 to 37.",
      },
    ],
    notes: [
      "Built with clang 22.1.8 on Linux. `clang --target=arm64-apple-macos -O1 -S` writes assembly text instead of building a program, so no Mac was needed. The sample is the `_sum` function from that output with the C added as `;` comments. Left out: `.p2align 2`, `.cfi_startproc`, `.cfi_endproc`, 3 `; %bb.N:` block comments and the output's first 2 and last 2 lines. The trimmed text still assembled to the same 13 instructions, byte for byte. The arm64 code wasn't run: the results come from x86-64 builds of the same C, run on Linux.",
      "At `-O2` the function grew to 62 instructions and 3 loops. The main loop loads 4 128-bit `q` registers per pass, adds them with `add.4s` and counts down by 16, so it takes 16 ints at a time. A second loop takes 4 at a time, and the `-O1` loop is left for the last few. The x86-64 `-O2` build still returned the same 4 results.",
      "Apple's guide Writing ARM64 code for Apple platforms (developer.apple.com) says macOS follows the 64-bit Arm standard apart from a few listed differences, such as `x18` being reserved. None of them changes the registers used here.",
    ],
    watchOut:
      "The function you're looking for may not be in the assembly at all. With `sum` and a `main` that calls it in one file, `-O1` turned `main` into 2 instructions, `mov w0, #16` and `ret`: the compiler worked out the total of 3, 5, -2 and 10 itself, and nothing calls `sum`, though it is still in the file. In the x86-64 build, a gdb breakpoint on `sum` never stopped, and the program exited with 16. At `-O0`, `main` calls `sum`.",
  },
  {
    id: "js-reduce-empty-array",
    fileName: "invoice-totals.txt",
    sampleIsOutput: true,
    published: "2026-11-29",
    heading: "JS reduce errors",
    title: "Reduce of empty array with no initial value",
    related: ["javascript", "typescript", "js-typeerror", "json"],
    lead: "Paste a JavaScript reduce error, such as Reduce of empty array with no initial value, and Vibe explains it in plain English: which array was empty, what the starting value does and how to add one.",
    description:
      "Paste a JavaScript reduce TypeError and get it explained in plain English. The sample is an invoice total that crashes on a draft with no line items.",
    sampleSummary: "What Node.js 25 printed when a billing script added up 3 invoices with map and reduce and the third, a draft, had no line items: 2 totals, then the TypeError and the line it points at. Nothing is left out.",
    sample: `$ node totals.js
INV-101: 95.00
INV-102: 120.00
file:///home/dev/billing/totals.js:10
    .reduce((sum, amount) => sum + amount);
     ^

TypeError: Reduce of empty array with no initial value
    at Array.reduce (<anonymous>)
    at file:///home/dev/billing/totals.js:10:6
    at ModuleJob.run (node:internal/modules/esm/module_job:430:25)
    at async node:internal/modules/esm/loader:639:26
    at async asyncRunEntryPointWithESMLoader (node:internal/modules/run_main:101:5)

Node.js v25.7.0`,
    shows: [
      {
        concept: "the message",
        text: "The first 2 invoices printed, then `Reduce of empty array with no initial value` at totals.js line 10, the reduce call. Draft INV-103 has no items, so map handed reduce an empty list, exit code 1.",
      },
      {
        concept: "the starting value",
        text: "Without a starting value, reduce uses the first item as the sum. `[5, 7].reduce(add)` gave 12 and `[5].reduce(add)` gave 5, but an empty list has no first item, so `[].reduce(add)` threw. `[].reduce(add, 0)` returned 0.",
      },
      {
        concept: "the fix that worked",
        text: "Passing 0 as the second argument, `.reduce((sum, amount) => sum + amount, 0)`, gives every invoice a starting total. The run printed `INV-103: 0.00`, exit code 0.",
      },
      {
        concept: "objects need it too",
        text: "Reducing the item objects directly, with no starting value, used the first item, an object, as the sum: `INV-101: [object Object]15` and `INV-102: { price: 120, qty: 1 }`, then the same crash on INV-103. The starting value also sets what type the result is.",
      },
    ],
    notes: [
      "Run with Node.js 25.7.0 on Linux in a test folder mounted at /home/dev/billing, with no packages installed.",
      "Math.max has the same blind spot without an error: `Math.max(...[])` returned `-Infinity`, which would then print as a total. Check for an empty list before using the result.",
    ],
    watchOut:
      "Optional chaining before reduce guards against items being null or undefined, not empty. An empty array still has a reduce method, and the run stopped with the same `Reduce of empty array with no initial value` after the first 2 invoices.",
  },
  {
    id: "js-shallow-copy",
    fileName: "settings-draft.txt",
    sampleIsOutput: true,
    published: "2026-11-29",
    heading: "JS shallow copies",
    title: "Spread copies are shallow: why the original changed",
    related: ["javascript", "typescript", "json", "react-useeffect"],
    lead: "Paste a JavaScript object copy that changes the original, such as a copy made with spread, and Vibe explains it in plain English: which parts spread copies, which it shares and how to copy all of it.",
    description:
      "Paste JavaScript code where editing a copy changes the original and get it explained in plain English. The sample is a settings draft built with spread.",
    sampleSummary: "What Node.js 25 printed when a settings editor copied the saved settings with { ...saved }, edited the draft and printed both before saving: each field, then whether the nested parts are shared. Nothing is left out.",
    sample: `$ node edit-settings.js
After editing the draft, before saving:
  theme                draft=dark      saved=light
  notifications.email  draft=false     saved=false
  notifications.sms    draft=false     saved=false
  tags                 draft=beta,vip  saved=beta,vip
draft.notifications === saved.notifications: true
draft.tags === saved.tags: true`,
    shows: [
      {
        concept: "what happened",
        text: "Theme kept its saved value, `saved=light`, but turning off email in the draft turned it off in saved as well, and the vip tag shows in both, `saved=beta,vip`, although nothing was saved. No error, exit code 0.",
      },
      {
        concept: "one level deep",
        text: "The spread makes a new outer object and copies each property's value. A string like theme is copied, but notifications and tags hold objects, so the copy points at the same objects: `draft.notifications === saved.notifications: true`.",
      },
      {
        concept: "the fix that worked",
        text: "`structuredClone(saved)` copied both nested parts too. Saved kept `saved=true` for email and `saved=beta` for tags, and both identity checks printed false.",
      },
      {
        concept: "nesting the spread",
        text: "Spreading notifications as well, `{ ...saved, notifications: { ...saved.notifications } }`, fixed email, `saved=true`, but tags were still shared: `draft.tags === saved.tags: true`. Every nested level needs its own copy.",
      },
    ],
    notes: [
      "Run with Node.js 25.7.0 on Linux in a test folder mounted at /home/dev/settings, with no packages installed.",
      "Copying through JSON, with JSON.stringify and then JSON.parse, turned a Date into a string: `typeof copy.updatedAt` was string, while structuredClone kept a Date.",
    ],
    watchOut:
      "`Object.assign({}, saved)` copies one level, the same as spread. The run printed the same lines as the bug: `saved=false` for email and `saved=beta,vip` for tags.",
  },
  {
    id: "js-temporal-dead-zone",
    fileName: "server-start.txt",
    sampleIsOutput: true,
    published: "2026-11-29",
    heading: "the temporal dead zone",
    title: "Cannot access before initialization, explained",
    related: ["javascript", "typescript", "js-typeerror", "npm-error"],
    lead: "Paste a JavaScript ReferenceError, such as Cannot access 'config' before initialization, and Vibe explains it in plain English: which line ran too early, why let and const work this way and how to reorder it.",
    description:
      "Paste a JavaScript Cannot access before initialization error and get it explained in plain English. The sample is a server that starts before its config exists.",
    sampleSummary: "What Node.js 25 printed when server.js called startServer() on line 1 and declared const config on line 3: the line that read config, the ReferenceError and the stack. Nothing is left out.",
    sample: `$ node server.js
file:///home/dev/orders-api/server.js:6
  console.log(\`\${config.name} listening on port \${config.port}\`);
                 ^

ReferenceError: Cannot access 'config' before initialization
    at startServer (file:///home/dev/orders-api/server.js:6:18)
    at file:///home/dev/orders-api/server.js:1:1
    at ModuleJob.run (node:internal/modules/esm/module_job:430:25)
    at async node:internal/modules/esm/loader:639:26
    at async asyncRunEntryPointWithESMLoader (node:internal/modules/run_main:101:5)

Node.js v25.7.0`,
    shows: [
      {
        concept: "the message",
        text: "`Cannot access 'config' before initialization` points at server.js line 6, inside startServer, and the stack shows the call came from line 1. The function existed already, but line 3, where config gets its value, had not run yet, exit code 1.",
      },
      {
        concept: "let, const and var",
        text: "Before its line runs, a var reads as undefined, while a let or const throws. The run printed `undefined undefined` for an undeclared name and a var, then stopped with `Cannot access 'l' before initialization` at `typeof l`, so typeof doesn't protect you here.",
      },
      {
        concept: "the fix that worked",
        text: "Moving `startServer();` to the end of the file, after the const, printed `orders-api listening on port 3000`. A function declaration can sit anywhere; the call has to run after config gets its value.",
      },
      {
        concept: "circular imports",
        text: "The same error came from 2 modules that import each other. db.js imports logger.js, so logger.js runs first and reads pool before db.js has set it: `Cannot access 'pool' before initialization` at logger.js line 3.",
      },
    ],
    notes: [
      "Run with Node.js 25.7.0 on Linux in a test folder mounted at /home/dev/orders-api, with no packages installed.",
      "Classes behave like let: `new Invoice()` above `class Invoice {}` stopped with `Cannot access 'Invoice' before initialization`.",
    ],
    watchOut:
      "Changing const to var stops the ReferenceError but not the bug. A var config exists early as undefined, so the run failed 1 step later with `Cannot read properties of undefined (reading 'name')`, exit code 1.",
  },
  {
    id: "git-merge-conflict",
    fileName: "shipping.js",
    sampleIsOutput: true,
    published: "2026-11-10",
    heading: "git merge conflicts",
    title: "git merge conflict explained: the markers",
    related: ["git-diff", "git-rebase", "git-log"],
    lead: "Paste a file with `<<<<<<<`, `=======` and `>>>>>>>` lines in it and Vibe explains which version came from which branch, what git already merged on its own, and what the fixed code should keep.",
    description:
      "Paste a git merge conflict and get the markers explained in plain English, free online. The sample is a file where 2 branches changed the same line.",
    sampleSummary: "A JavaScript file in the middle of a merge: main raised the free shipping limit to 75, the free-for-members branch added free shipping for members, and git couldn't pick between the 2 versions of that line.",
    sample: `// shipping.js: the checkout's shipping rules
export function shippingCost(order) {
<<<<<<< HEAD
  if (order.total >= 75) {
=======
  if (order.total >= 50 || order.member) {
>>>>>>> free-for-members
    return 0;
  }
  return 5.99;
}

export function deliveryDays(country) {
  return country === "US" ? 3 : 5;
}`,
    shows: [
      {
        concept: "conflict markers",
        text: "`<<<<<<< HEAD` starts your side, from the branch you're on (main here), `=======` divides the 2 sides, and `>>>>>>> free-for-members` ends the side from the branch being merged in. git stopped with `CONFLICT (content): Merge conflict in src/shipping.js` and exit code 1, and `git status` listed the file under `both modified`.",
      },
      {
        concept: "what merged by itself",
        text: "Only the line both branches changed is marked. main's new fee, `return 5.99`, and the branch's delivery change, `? 3 : 5`, each touched a line the other branch left alone, so git merged them in without asking. Run as it is, the file fails: Node.js stopped at line 3 with `SyntaxError: Unexpected token '<<'`.",
      },
      {
        concept: "--ours and --theirs",
        text: "`git checkout --ours` and `--theirs` take one side's whole file, not just the marked line. `--theirs` brought back the branch's `return 4.99` and undid main's fee change, and `--ours` kept 7 delivery days and undid the branch's 5. During a rebase the names swap: `--ours` gave main's line and `--theirs` the line from the commit being replayed.",
      },
      {
        concept: "resolving and committing",
        text: "The fix keeps both changes: `if (order.total >= 75 || order.member)`. With the markers gone, `git diff --check` printed nothing, `git add` marked the file resolved (`All conflicts fixed but you are still merging.`) and `git commit --no-edit` made the merge commit. The fixed file returned 5.99 for a 60 order, 0 for a member's 60 order and 0 for an 80 order.",
      },
    ],
    notes: [
      "Run with git 2.55.0 and Node.js 25.7.0 in a test repo with 2 branches. `git merge --abort` put main back as it was, with nothing in `git status --short`.",
      "With `merge.conflictStyle=zdiff3`, git adds a third part between `|||||||` and `=======`: the line as it was before either branch changed it, `if (order.total >= 50) {`. That shows what each side changed, not just where they ended up.",
    ],
    watchOut:
      "git doesn't stop you from committing the markers. `git add` on the file with `<<<<<<<` still in it marked the conflict resolved, and `git commit` made the merge with exit code 0. `git diff --check HEAD~1 HEAD` on that merge caught it: it printed `leftover conflict marker` for lines 3, 5 and 7 and exited with code 2. Search the file for `<<<<<<<` before you add it.",
  },
  {
    id: "npm-error",
    fileName: "npm-install.txt",
    sampleIsOutput: true,
    published: "2026-11-10",
    heading: "npm errors",
    title: "npm error code 1, ENOENT and node-gyp explained",
    related: ["npm-scripts", "package-lock", "json", "python-traceback"],
    lead: "Paste the `npm error` lines from your terminal and Vibe explains them in plain English: which package and command failed, what `code 1` or `code ENOENT` means, why a missing command exits with 127, and which line holds the real cause.",
    description:
      "Paste npm error output and get it explained in plain English, free online. The sample is an npm install that fails while a native addon builds with node-gyp.",
    sampleSummary: "`npm install` in a test project whose dependency, native-thing, compiles a C++ addon when it installs. Its source file is missing, so the build stops and npm prints its error block. 33 lines of node-gyp detail and a 2-line Node.js deprecation warning are left out.",
    sample: `$ npm install
npm error code 1
npm error path ~/notes-app/node_modules/native-thing
npm error command failed
npm error command sh -c node-gyp rebuild
npm error make: Entering directory '~/notes-app/node_modules/native-thing/build'
npm error make: Leaving directory '~/notes-app/node_modules/native-thing/build'
npm error gyp info it worked if it ends with ok
npm error gyp info using node-gyp@12.2.0
npm error gyp info using node@25.7.0 | linux | x64
npm error make: *** No rule to make target 'Release/obj.target/addon/src/addon.o', needed by 'Release/obj.target/addon.node'.  Stop.
npm error gyp ERR! build error 
npm error gyp ERR! stack Error: \`make\` failed with exit code: 2
npm error gyp ERR! cwd ~/notes-app/node_modules/native-thing
npm error gyp ERR! node -v v25.7.0
npm error gyp ERR! node-gyp -v v12.2.0
npm error gyp ERR! not ok
npm error A complete log of this run can be found in: ~/.npm/_logs/2026-11-07T09_21_02_432Z-debug-0.log`,
    shows: [
      {
        concept: "code, path and command",
        text: "`npm error code 1` comes with `command failed`: the dependency's install command exited with an error, and npm itself then exited with code 1. It isn't make's code, which was 2. `path` and `command` say where and what: the install step of native-thing inside node_modules, `sh -c node-gyp rebuild`. So the failure is in a dependency's build, not in your own files.",
      },
      {
        concept: "the line with the cause",
        text: "Most of the block is node-gyp reporting on itself. The cause is the `make: *** No rule to make target` line: make had no way to build addon.o because src/addon.cc, the addon's source file, isn't there. `gyp ERR! build error` and the `make` exit code 2 after it report that same failure.",
      },
      {
        concept: "code 127 and ENOENT",
        text: "`npm run build` with vite not installed printed `sh: line 1: vite: command not found` and exited with code 127, the shell's code for a command it can't find. `npm --prefix web run dev` with no web folder printed `npm error code ENOENT` and `Could not read package.json`, and exited with code 254.",
      },
      {
        concept: "the debug log",
        text: "The last line names a debug log in ~/.npm/_logs, a new one for each run. This one had 96 lines, including `error code 1` and `verbose exit 1`. It's the file to attach when you ask for help, after checking it for anything private.",
      },
    ],
    notes: [
      "Run with npm 11.10.1 and Node.js 25.7.0 on Linux, in a test project. native-thing is a local test package whose `install` script runs node-gyp on a binding.gyp that lists a missing src/addon.cc. It was installed with `npm install --install-links`, so the local package was copied into node_modules the way a registry package is; the sample shows the command as `npm install`. Paths are shortened to ~, and node-gyp used the headers from the local Node.js install, so nothing was downloaded.",
      "When a script itself fails, npm 11.10.1 adds no `npm error` lines: `npm run dev` with server.js throwing `Error: ENOENT: no such file or directory, open './config.json'` printed npm's `> node server.js` header, then only the Node.js error, and exited with code 1. A script that doesn't exist gives `npm error Missing script: \"test\"`.",
      "`npm uninstall native-thing` and a config.json fixed both: `npm run dev` then printed `listening on 3000`.",
    ],
    watchOut:
      "The last lines aren't the cause. Here they are `gyp ERR! not ok` and the log path, while the line that names the problem, `No rule to make target 'Release/obj.target/addon/src/addon.o'`, is line 40 of the 52 lines in the full output, after 28 lines of node-gyp detail and a 2-line Node.js deprecation warning. Search for that line, the first error from the tool that failed, not for the last line.",
  },
  {
    id: "lsof",
    fileName: "lsof.txt",
    sampleIsOutput: true,
    published: "2026-11-10",
    heading: "lsof output",
    title: "lsof command explained: find what holds a port",
    related: ["ps-aux", "curl", "bash"],
    lead: "Paste `lsof` output and Vibe explains each column and row: which process holds a port, which rows are the server and which are connections to it, and which PID to stop when a port is already in use.",
    description:
      "Paste lsof output and get it explained in plain English, free online. The sample finds what is holding port 3000 when a dev server won't start.",
    sampleSummary: "A second Node.js server fails with `EADDRINUSE` on port 3000, and lsof finds the first one: its listening row, its connection to a client, and the one PID to stop. The Node.js error is cut to its `Error:` line.",
    sample: `$ node server.mjs
Error: listen EADDRINUSE: address already in use :::3000
$ lsof -i :3000
COMMAND       PID    USER FD   TYPE   DEVICE SIZE/OFF NODE NAME
node-Main 1643167 devuser 23u  IPv6 66205412      0t0  TCP *:hbci (LISTEN)
node-Main 1643167 devuser 24u  IPv6 66204636      0t0  TCP localhost:hbci->localhost:49166 (ESTABLISHED)
python3   1643207 devuser  3u  IPv4 66209556      0t0  TCP localhost:49166->localhost:hbci (ESTABLISHED)
$ lsof -nP -i :3000 -sTCP:LISTEN
COMMAND       PID    USER FD   TYPE   DEVICE SIZE/OFF NODE NAME
node-Main 1643167 devuser 23u  IPv6 66205412      0t0  TCP *:3000 (LISTEN)
$ lsof -t -i :3000
1643167
1643207
$ lsof -t -i :3000 -sTCP:LISTEN
1643167
$ kill 1643167`,
    shows: [
      {
        concept: "COMMAND, PID, USER and FD",
        text: "Each row is one open file or network socket of one process. The Node.js server showed up as `node-Main` with PID 1643167, and USER is the account running it, shown here as devuser. FD is the file's number inside that process: `23u` is file 23, open for reading and writing.",
      },
      {
        concept: "LISTEN and ESTABLISHED",
        text: "`TCP *:hbci (LISTEN)` is the server waiting for connections on every address. The 2 ESTABLISHED rows are 1 connection seen from both ends: the server's side, `localhost:hbci->localhost:49166`, and the python3 client's side, `localhost:49166->localhost:hbci`.",
      },
      {
        concept: "-n and -P",
        text: "`hbci` is port 3000: lsof swapped the number for the name /etc/services gives it. `-P` keeps port numbers and `-n` keeps addresses as numbers, so `lsof -nP` showed `*:3000` and `127.0.0.1:3000` instead.",
      },
      {
        concept: "-t and -sTCP:LISTEN",
        text: "`-t` prints only PIDs, for use with kill. `-sTCP:LISTEN` keeps only listening sockets, so with both it printed the server's PID alone. After `kill 1643167`, a new server started on port 3000 and printed `listening on 3000`.",
      },
    ],
    notes: [
      "Run with lsof 4.99.7, Node.js 25.7.0 and Python 3.14.7 on Linux. The server is a 3-line Node.js HTTP server, and the client is a Python script that keeps 1 connection open, like a browser tab. The account name is replaced with devuser, which has the same length, so the columns stay aligned.",
      "After the server was stopped, the client's row stayed, now in state `CLOSE_WAIT`: the server's end had closed and the client hadn't closed its own yet.",
      "What `-n`, `-P`, `-t` and `u` mean is from the lsof manual. lsof also ships with macOS, where Apple publishes its source (github.com/apple-oss-distributions/lsof); this page didn't run it on a Mac.",
    ],
    watchOut:
      "`kill $(lsof -t -i :3000)` can stop more than the server. `lsof -t -i :3000` printed 2 PIDs, the server's and the client's, because the client had a connection to port 3000. If that client is your browser, kill sends it the signal too. Add `-sTCP:LISTEN` to get only the server.",
  },
  {
    id: "python-generator-exhaustion",
    fileName: "import-orders.txt",
    sampleIsOutput: true,
    published: "2026-11-29",
    heading: "Python generators",
    title: "Why a Python generator is empty the second time",
    related: ["python", "python-traceback", "csv", "asyncio"],
    lead: "Paste a Python loop that finds nothing the second time, such as a second pass over a generator, and Vibe explains it in plain English: why generators run once, what list() changes and when to keep one.",
    description:
      "Paste Python code where a generator comes back empty the second time and get it explained in plain English. The sample is an import that imports 0 orders.",
    sampleSummary: "What Python 3.14 printed when an import script read 4 orders through a generator, checked every order in one loop and imported them in a second: the 4 checks, then 0 orders imported. Nothing is left out.",
    sample: `$ python3 import_orders.py
  checked order 1042: qty 2
  checked order 1043: qty 1
  checked order 1044: qty 3
  checked order 1045: qty 1
Checked: 0 orders with a bad quantity
Importing:
Imported 0 orders, 0 units`,
    shows: [
      {
        concept: "what happened",
        text: "The check loop printed all 4 orders, then `Imported 0 orders, 0 units` with no error, exit code 0. read_orders is a generator: the first loop pulled every row out of it, and the second loop found it already finished.",
      },
      {
        concept: "one pass only",
        text: "A generator hands out each value once and keeps no copy. `list(squares)` gave `[0, 1, 4]` the first time and `[]` the second, and `next(squares, \"used up\")` returned the fallback.",
      },
      {
        concept: "the fix that worked",
        text: "`orders = list(read_orders(\"orders.csv\"))` reads the rows once into a list, which can be looped over any number of times. Both loops saw all 4 orders: `Imported 4 orders, 7 units`.",
      },
      {
        concept: "sum, then max",
        text: "The same thing happens with 2 calls on one generator expression. `sum(quantities)` used up the generator and printed `Total units: 7`, so `max(quantities)` on the next line got nothing and stopped with `max() iterable argument is empty`, exit code 1.",
      },
    ],
    notes: [
      "Run with Python 3.14.7 on Linux in a test folder mounted at /home/dev/orders-import, with no packages installed.",
      "A generator can't report its size ahead of time: `len()` on one stopped with `object of type 'generator' has no len()`. Count while looping, or make a list first.",
    ],
    watchOut:
      "Giving the generator a second name, `to_import = orders`, doesn't copy it. Both names point at the same generator, so the import loop still printed `Imported 0 orders, 0 units`.",
  },
  {
    id: "python-list-aliasing",
    fileName: "seat-map.txt",
    sampleIsOutput: true,
    published: "2026-11-29",
    heading: "Python list of lists",
    title: "Python list of lists: why every row changes",
    related: ["python", "python-traceback", "json", "csv"],
    lead: "Paste a Python grid where one change shows up in every row, such as a seat map built with *, and Vibe explains it in plain English: why the rows are one list and how to build separate ones.",
    description:
      "Paste Python code where changing one row of a list of lists changes them all and get it explained in plain English. The sample is a theater seat map.",
    sampleSummary: "What Python 3.14 printed when a box-office script built a 3 by 5 seat map with [[\".\"] * 5] * 3 and booked seat A3: the map, the booked count and how many separate row lists exist. Nothing is left out.",
    sample: `$ python3 seats.py
Seat map after booking A3:
  1 2 3 4 5
A . . X . .
B . . X . .
C . . X . .
Booked seats: 3
Different row lists: 1`,
    shows: [
      {
        concept: "what happened",
        text: "Booking A3 marked seat 3 in rows A, B and C, and the count says `Booked seats: 3`. No error, exit code 0; the last line, `Different row lists: 1`, is the clue.",
      },
      {
        concept: "one list, 3 times",
        text: "Multiplying the outer list repeats a reference to the same inner list. `rows[0] is rows[1]` printed True, and setting one item gave `[[9, 0], [9, 0], [9, 0]]`.",
      },
      {
        concept: "the fix that worked",
        text: "A comprehension, `[[\".\"] * SEATS for _ in range(ROWS)]`, builds a new row on each pass. Only A3 was booked, `Booked seats: 1`, with `Different row lists: 3`.",
      },
      {
        concept: "dict.fromkeys too",
        text: "dict.fromkeys with a list does the same: every key got one shared list, and adding ana to A's waitlist printed `{'A': ['ana'], 'B': ['ana'], 'C': ['ana']}`.",
      },
    ],
    notes: [
      "Run with Python 3.14.7 on Linux in a test folder mounted at /home/dev/box-office, with no packages installed.",
      "`[0] * 3` on its own is fine: numbers can't be changed in place, so `row[0] = 9` replaces one item and gave `[9, 0, 0]`. The trap is `*` on a list that holds lists.",
    ],
    watchOut:
      "Wrapping the row in list(), `[list([\".\"] * SEATS)] * ROWS`, looks like it makes copies, but list() runs once, before the multiplication. The map still showed X in every row and `Different row lists: 1`.",
  },
  {
    id: "python-mutable-default",
    fileName: "make-orders.txt",
    sampleIsOutput: true,
    published: "2026-11-29",
    heading: "Python mutable defaults",
    title: "Python mutable defaults: why lists carry over",
    related: ["python", "python-traceback", "pyproject-toml", "json"],
    lead: "Paste a Python function with a list default, such as items=[], and Vibe explains it in plain English: why every call shares one list, when Python creates it and the None pattern that fixes it.",
    description:
      "Paste a Python function whose list default keeps old values and get it explained in plain English. The sample is 3 orders that end up sharing one cart.",
    sampleSummary: "What Python 3.14 printed when make_orders.py built an order for 3 customers with build_order(customer, item, items=[]): each new order, then all 3 at the end. Nothing is left out.",
    sample: `$ python3 make_orders.py
new order for ana: ['mug']
new order for ben: ['mug', 'tee']
new order for cho: ['mug', 'tee', 'cap']
All orders at the end:
  ana: ['mug', 'tee', 'cap']
  ben: ['mug', 'tee', 'cap']
  cho: ['mug', 'tee', 'cap']
Same list in every order: True`,
    shows: [
      {
        concept: "what happened",
        text: "The new order for ben already held ana's mug, `['mug', 'tee']`, and by the end all 3 orders listed `['mug', 'tee', 'cap']`. `Same list in every order: True`, and nothing failed, exit code 0.",
      },
      {
        concept: "created once",
        text: "Python builds the default list once, when it runs the def line, and stores it on the function. `build_order.__defaults__` was `([],)` before 2 more calls and `(['pen', 'cup'],)` after them.",
      },
      {
        concept: "the fix that worked",
        text: "`items=None` with `if items is None:` and a new list inside creates a fresh list on every call. Each order kept only its own item, and `Same list in every order: False`.",
      },
      {
        concept: "dataclasses refuse it",
        text: "A dataclass won't accept a list default at all: `items: list = []` stopped at import with `mutable default <class 'list'> for field items is not allowed: use default_factory`. The message names the way out, default_factory.",
      },
    ],
    notes: [
      "Run with Python 3.14.7 on Linux in a test folder mounted at /home/dev/shop, with no packages installed.",
      "Every default is computed once, including a timestamp: with `at=time.time()`, a call 1.1 seconds later returned the same time, and the comparison printed True.",
    ],
    watchOut:
      "`items=list()` looks like it makes a new list per call, but list() also runs once, on the def line. The output matched the bug: every order ended with `['mug', 'tee', 'cap']`.",
  },
  {
    id: "segmentation-fault",
    fileName: "scores-crash.txt",
    sampleIsOutput: true,
    heading: "segmentation faults",
    title: "Segmentation fault (core dumped) explained, in C",
    published: "2026-11-19",
    related: ["c", "cpp", "assembly", "python-traceback"],
    lead: "Paste a segmentation fault and what your debugger printed, and Vibe explains it in plain English: which line crashed, which pointer was bad, and where that bad value came from.",
    description:
      "Paste a segmentation fault and get it explained in plain English, free online. The sample is a C program that crashes on a NULL pointer, with GDB's backtrace.",
    sampleSummary: "A C program that prints the best score from a list of players. It works for 3 players and crashes for 0, and GDB shows the line and the NULL pointer behind the crash.",
    sample: `$ clang -g -O0 -o scores scores.c
$ ./scores 3
best: player3 with 74
$ bash -c './scores 0; echo "exit code: $?"'
bash: line 1: 1755872 Segmentation fault         (core dumped) ./scores 0
exit code: 139
$ gdb -q -batch -ex run -ex bt -ex "print best" -ex "info locals" --args ./scores 0
Program received signal SIGSEGV, Segmentation fault.
0x00005555555552b8 in main (argc=2, argv=0x7fffffffe1a8) at scores.c:29
29	    printf("best: %s with %d\\n", best->name, best->score);
#0  0x00005555555552b8 in main (argc=2, argv=0x7fffffffe1a8) at scores.c:29
$1 = (struct player *) 0x0
count = 0
players = 0x555555559010
best = 0x0`,
    shows: [
      {
        concept: "Segmentation fault and exit code 139",
        text: "A segmentation fault means the program read or wrote memory it isn't allowed to touch, and the system stopped it with signal 11, SIGSEGV. The shell printed `Segmentation fault` and the exit code was 139, which is 128 plus the signal number 11. The program printed nothing of its own before it stopped.",
      },
      {
        concept: "the backtrace",
        text: "Built with `-g`, the program carries line numbers, so GDB could say where it stopped: `main` at scores.c line 29, the `printf` line. `bt` lists the calls that led there, newest first. Here there is only frame `#0`, because the crash is in `main` itself.",
      },
      {
        concept: "the NULL pointer",
        text: "`print best` showed `0x0`: `best` is NULL, so `best->score` reads from address 0x10, 16 bytes past NULL, and `best->name` would hand `printf` address 0. `info locals` shows why: `count = 0`. In scores.c, which isn't in the sample, line 28 sets `best = find_best(players, count)`, and `find_best` returns NULL when `count` is 0, because it never goes into its loop. `main` used it without checking.",
      },
      {
        concept: "-O0, -O2 and AddressSanitizer",
        text: "Built with `-O2`, the same input crashed the same way, with exit code 139. Built with `-fsanitize=address`, it printed `SEGV on unknown address 0x000000000010`, `The signal is caused by a READ memory access` and `Hint: address points to the zero page`, with the place as scores.c:29:52, the `best->score` part of the line.",
      },
    ],
    notes: [
      "Run with clang 22.1.8 and GDB 17.2 on Linux x86-64. The sample is the commands and their output from one run, with the build folder's path and 3 of GDB's 11 lines left out (2 thread-library messages and a blank line). The `bash: line 1:` line, with the process ID, is how `bash -c` reported the crash; the sample runs it that way so `echo` can print the exit code.",
      "What SIGSEGV means comes from the signal(7) manual, the 128 plus signal number exit code from the bash manual, and the order `bt` lists frames in from the GDB manual.",
      "Address 0x10 is 16 bytes past NULL: in `struct player`, `name` takes the first 16 bytes, so `score` starts at byte 16.",
      "Adding `if (best == NULL)` before the `printf` fixed it: with 0 players the program printed `no players` and exited with code 0, and with 3 it still printed `best: player3 with 74`.",
    ],
    watchOut:
      "The line that crashes isn't always the line with the bug. Line 29 only used the pointer; the NULL came from `find_best`, which returns NULL when there are no players. The fix that worked here is a NULL check before the `printf` uses `best`. GDB's `print` on each pointer in the crashing line shows which one is bad: `print best` gave `0x0`.",
  },
  {
    id: "http-headers",
    fileName: "response.txt",
    sampleIsOutput: true,
    heading: "HTTP headers",
    title: "HTTP headers explained with an example response",
    published: "2026-11-19",
    related: ["curl", "cors-error", "json"],
    lead: "Paste the headers from `curl -i` or your browser's network tab and Vibe explains each one in plain English: what the status line says, how long the response may be cached, what a cookie allows, and which site may read it.",
    description:
      "Paste HTTP response headers and get each one explained in plain English, free online. The sample is an API response with caching, an ETag and a cookie.",
    sampleSummary: "`curl -i` against a small test API: the status line, 9 headers, a blank line and a JSON body.",
    sample: `$ curl -i http://127.0.0.1:8050/notes/42
HTTP/1.1 200 OK
Server: BaseHTTP/0.6 Python/3.14.7
Date: Sat, 07 Nov 2026 09:47:53 GMT
Content-Type: application/json; charset=utf-8
Content-Length: 46
Cache-Control: private, max-age=60
ETag: "0e1a4ca84681cfe8"
Set-Cookie: session=abc123; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=3600
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin

{"id": 42, "title": "Buy milk", "done": false}`,
    shows: [
      {
        concept: "status line and body headers",
        text: "`HTTP/1.1 200 OK` is the protocol and the status: 200 means it worked. `Content-Type` says the body is JSON in UTF-8, and `Content-Length: 46` is the body's size in bytes, which matches the 46-byte JSON. A blank line ends the headers. The test server's code never set `Server` or `Date`: Python's http.server added both.",
      },
      {
        concept: "Cache-Control and ETag",
        text: "`private, max-age=60` lets the browser reuse this response for 60 seconds and tells shared caches not to keep it. `ETag` is a fingerprint of this version. Sent back as `If-None-Match: \"0e1a4ca84681cfe8\"`, it got `HTTP/1.1 304 Not Modified` with an empty body: the copy the client already has is still current.",
      },
      {
        concept: "Set-Cookie",
        text: "`Set-Cookie` asks the client to store `session=abc123` for every path (`Path=/`) for 3600 seconds (`Max-Age`). `HttpOnly` hides it from the page's JavaScript, `Secure` limits it to HTTPS, and `SameSite=Lax` keeps it off most requests started by other sites. curl stored it in its cookie file with an `#HttpOnly_` prefix and the Secure column set to TRUE, and sent it back as `Cookie: session=abc123`, even though this test ran over plain HTTP to 127.0.0.1. Check Secure cookies on the real HTTPS site.",
      },
      {
        concept: "Access-Control-Allow-Origin and Vary",
        text: "`Access-Control-Allow-Origin: http://localhost:5173` lets a page from that one origin read this response in the browser. A page from any other origin can still send the request, and it still reaches the server, but the browser blocks that page from reading the answer. `Vary: Origin` tells caches the answer depends on the `Origin` request header, so they don't hand one site's version to another.",
      },
    ],
    notes: [
      "Run with curl 8.21.0 against a test server written with Python 3.14.7's http.server on 127.0.0.1. The run used `curl -si` with the carriage returns at the ends of the header lines removed; the sample shows the command as `curl -i`. What `private`, `max-age`, `ETag`, `HttpOnly`, `Secure`, `SameSite`, `Vary` and the CORS header mean comes from the HTTP standards and MDN's header reference, not from this run. curl isn't a browser, so this shows what the server sent, not what a browser does with it.",
      "`/notes` answered `301 Moved Permanently` with `Location: /notes/42`. curl stopped there without `-L`; with `-L` it followed 1 redirect and got 200.",
    ],
    watchOut:
      "An error status doesn't make curl fail. For a missing page the server answered `HTTP/1.1 404 Not Found` and curl exited with code 0, so a script that checks only the exit code sees success. With `-f`, curl exited with code 22 on the 404.",
  },
  {
    id: "python-zip-truncation",
    fileName: "billing-run.txt",
    sampleIsOutput: true,
    published: "2026-11-29",
    heading: "Python zip lengths",
    title: "Python zip with different lengths, explained",
    related: ["python", "python-traceback", "csv", "json"],
    lead: "Paste a Python loop where zip loses items, such as zip(customers, amounts), and Vibe explains it in plain English: why zip stops at the shortest list, how strict=True catches it and what zip_longest does.",
    description:
      "Paste a Python zip loop that skips items and get it explained in plain English. The sample is a billing run that bills 3 of 4 customers without an error.",
    sampleSummary: "What Python 3.14 printed when a billing script read 4 customer names and 3 amounts and paired them with zip: the counts it read, the invoices it wrote and the total. Nothing is left out.",
    sample: `$ python3 bill.py
Reading customers.txt: 4 names
Reading amounts.txt: 3 amounts
  ana: 40.00
  ben: 15.50
  cho: 22.00
Invoices written: 3
Total billed: 77.50`,
    shows: [
      {
        concept: "what happened",
        text: "The script read `4 names` and `3 amounts`, printed `Invoices written: 3` and never mentioned dee. `zip` raised no error and the exit code was 0, so the missing invoice shows up only if you compare the counts.",
      },
      {
        concept: "shortest wins",
        text: "`zip` pairs items until the shortest input runs out and drops the rest without a word: 4 names and 3 amounts gave `[('ana', 40.0), ('ben', 15.5), ('cho', 22.0)]`.",
      },
      {
        concept: "the fix that worked",
        text: "`zip(customers, amounts, strict=True)` turns the silent drop into an error once the short list runs out: `zip() argument 2 is shorter than argument 1`, exit code 1. Then fix the data, here dee's missing line in amounts.txt.",
      },
      {
        concept: "zip_longest",
        text: "`zip_longest`, from itertools, goes on to the end of the longest input and fills the gaps with None. With a check for None, the run printed `dee: no amount, invoice not written` and still billed the other 3.",
      },
    ],
    notes: [
      "Run with Python 3.14.7 on Linux in a test folder mounted at /home/dev/billing, with no packages installed.",
      "`map` over 2 lists stops at the shortest the same way: adding [1, 2, 3] and [10, 20] item by item gave `[11, 22]`.",
    ],
    watchOut:
      "`zip_longest` on its own swaps one bug for another: dee's amount arrives as None, and formatting it stopped the run with `unsupported format string passed to NoneType.__format__` after 3 invoices.",
  },
  {
    id: "sql-count-null",
    fileName: "order-counts.txt",
    sampleIsOutput: true,
    published: "2026-11-29",
    heading: "SQL COUNT and NULL",
    title: "SQL COUNT(*) vs COUNT(column): NULLs, explained",
    related: ["sql", "sql-joins", "sqlite", "supabase-rls"],
    lead: "Paste a SQL count that looks wrong, such as COUNT(*) over a LEFT JOIN, and Vibe explains it in plain English: which rows COUNT(*) counts, which NULLs COUNT(column) skips and which one your report needs.",
    description:
      "Paste a SQL query whose COUNT looks wrong and get it explained in plain English. The sample is a LEFT JOIN report that counts 1 order for a customer with none.",
    sampleSummary: "What PostgreSQL 19 returned for a report of orders per customer using COUNT(*) over a LEFT JOIN, where dee has no orders: the 4 customers and their counts. Nothing is left out.",
    sample: `$ psql -f orders-per-customer.sql
 name | orders 
------+--------
 ana  |      3
 ben  |      1
 cho  |      1
 dee  |      1
(4 rows)`,
    shows: [
      {
        concept: "what happened",
        text: "Customer dee has no orders, yet the report gave dee 1, the same as ben and cho, with no error. The LEFT JOIN keeps dee as one row with NULL in every orders column, and COUNT(*) counts that row.",
      },
      {
        concept: "star versus column",
        text: "COUNT(*) counts rows; COUNT(column) counts rows where that column isn't NULL. On 4 customers, 2 of them without a phone, the query gave `all_rows` 4 and `with_phone` 2.",
      },
      {
        concept: "the fix that worked",
        text: "Counting a column from the joined table, `COUNT(o.id)`, skips dee's NULL row. The report gave dee 0 and kept ana at 3.",
      },
      {
        concept: "AVG skips them too",
        text: "AVG skipped the NULLs the same way. Only 2 of the 5 orders have a rating, so `AVG(rating)` gave `4.0000000000000000`, while the sum spread over all 5 orders gave `1.6000000000000000`.",
      },
    ],
    notes: [
      "Run with PostgreSQL 19.0 and psql on Linux, on one new database built from schema.sql, in a test folder mounted at /home/dev/shop.",
      "To count only some rows in PostgreSQL, `COUNT(*) FILTER (WHERE total > 20)` gave 3 of the 5 orders in the same query as the full count.",
    ],
    watchOut:
      "Wrapping it as `COALESCE(COUNT(*), 0)` changes nothing: COUNT returns a number even for dee, and the extra row is still counted, so dee stayed at 1.",
  },
  {
    id: "sql-having",
    fileName: "top-customers.txt",
    sampleIsOutput: true,
    published: "2026-11-29",
    heading: "SQL WHERE vs HAVING",
    title: "SQL WHERE vs HAVING: filtering on SUM and COUNT",
    related: ["sql", "sql-joins", "sqlite", "supabase-rls"],
    lead: "Paste a SQL error about aggregates, such as aggregate functions are not allowed in WHERE, and Vibe explains it in plain English: when WHERE runs, when HAVING runs and which filter goes where.",
    description:
      "Paste a SQL aggregate error or a WHERE vs HAVING question and get it explained in plain English. The sample filters customers by total spent in WHERE.",
    sampleSummary: "What PostgreSQL 19 printed for a query meant to list customers who spent more than 100, with SUM(total) > 100 in the WHERE clause: the query as psql read it, then the error and the position it marks. Nothing is left out.",
    sample: `$ psql -a -f top-customers.sql
-- customers who spent more than 100
SELECT customer, SUM(total) AS spent
FROM orders
WHERE SUM(total) > 100
GROUP BY customer
ORDER BY spent DESC;
psql:top-customers.sql:6: ERROR:  aggregate functions are not allowed in WHERE
LINE 3: WHERE SUM(total) > 100
              ^`,
    shows: [
      {
        concept: "the message",
        text: "`aggregate functions are not allowed in WHERE` points at line 3 of the query, `WHERE SUM(total) > 100`. WHERE looks at one order row at a time, before GROUP BY has formed the customers, so there's no SUM yet to compare.",
      },
      {
        concept: "WHERE comes first",
        text: "WHERE filters rows before grouping. With `WHERE status = 'paid'`, ben's refunded order was gone before the sum, so ben came out with 1 order and 90.00.",
      },
      {
        concept: "the fix that worked",
        text: "`HAVING SUM(total) > 100` after GROUP BY filters the groups once their sums exist. The query returned dee at 130.00, ben at 120.00 and ana at 115.00.",
      },
      {
        concept: "both together",
        text: "WHERE and HAVING can work in one query: `WHERE status = 'paid'` dropped the refund first, then HAVING kept customers over 100. The total for ben fell to 90.00, so ben left the list; dee and ana stayed.",
      },
    ],
    notes: [
      "Run with PostgreSQL 19.0 and psql on Linux, on one new database built from schema.sql, in a test folder mounted at /home/dev/shop. psql printed the error but exited 0: a script run with -f carries on past errors unless ON_ERROR_STOP is set.",
      "SQLite accepted the alias: the same `HAVING spent > 100` query returned dee, ben and ana there, so a query tested on SQLite can fail on PostgreSQL.",
    ],
    watchOut:
      "Using the alias, `HAVING spent > 100`, fails in PostgreSQL, which stopped with `column \"spent\" does not exist`. Repeat the expression, SUM(total), in HAVING.",
  },
  {
    id: "dns-records",
    fileName: "notes-app.zone",
    heading: "DNS records",
    title: "DNS records explained: A, CNAME, MX, TXT (SPF)",
    published: "2026-11-19",
    related: ["http-headers", "curl", "ssh-config"],
    lead: "Paste DNS records from your domain's settings or a zone file, and Vibe explains each one in plain English: which address the domain points to, what a CNAME does, where email goes, and what the SPF and DMARC text records say.",
    description:
      "Paste DNS records and get each one explained in plain English, free online. The sample is a zone file with A, AAAA, CNAME, MX, TXT and CAA records.",
    sampleSummary: "A zone file for a test domain, notes-app.example: the web app's addresses, 2 CNAMEs, 2 mail servers, SPF and DMARC records and a CAA record.",
    sample: `; notes-app.example: DNS records for a web app and its email
$TTL 3600
@       IN  SOA   ns1.notes-app.example. admin.notes-app.example. (
                  2026110701 7200 900 1209600 300 )
@       IN  NS    ns1.notes-app.example.
ns1     IN  A     203.0.113.53
@       IN  A     203.0.113.10
@       IN  AAAA  2001:db8::10
www     IN  CNAME notes-app.example.
api     IN  CNAME app-7f3k.hosting.example.
@       IN  MX    10 mx1.mail.example.
@       IN  MX    20 mx2.mail.example.
@       IN  TXT   "v=spf1 include:_spf.mail.example ~all"
_dmarc  IN  TXT   "v=DMARC1; p=quarantine; rua=mailto:dmarc@notes-app.example"
@       IN  CAA   0 issue "letsencrypt.org"`,
    shows: [
      {
        concept: "A, AAAA and TTL",
        text: "`@` is the domain itself. Its `A` record is the IPv4 address, 203.0.113.10, and `AAAA` the IPv6 one. `$TTL 3600` sets how many seconds a resolver may keep an answer before asking again, and dig showed 3600 on each A, AAAA, CNAME, MX, TXT and CAA answer from this file.",
      },
      {
        concept: "CNAME",
        text: "A `CNAME` makes a name an alias of another name. Asked for www, the server answered with the CNAME to notes-app.example and that name's A record, 203.0.113.10. Asked for api, it answered only with the CNAME to app-7f3k.hosting.example; that name's own A record, 198.51.100.80, came from a second query. This server only holds zones and has recursion off, so it followed the CNAME only inside notes-app.example, not into hosting.example, even though it serves that zone too; a resolver, like the one your computer normally asks, follows the CNAME for you (RFC 1034).",
      },
      {
        concept: "MX",
        text: "`MX` records say which servers take email for the domain. The number is the preference: lower comes first, so mail goes to mx1, with 10, before mx2, with 20. dig listed the 20 record first, the reverse of the file's order, but the number decides, not the order. Each MX points at a name, and that name needs its own A record: mx1.mail.example answered 198.51.100.25.",
      },
      {
        concept: "TXT: SPF and DMARC",
        text: "TXT records hold text that other systems read. `v=spf1 include:_spf.mail.example ~all` is SPF: it lists the servers allowed to send the domain's email, and `~all` marks everything else as suspicious. The record at `_dmarc` is DMARC: `p=quarantine` asks receivers to treat failing mail as spam, and `rua` is where reports go.",
      },
    ],
    notes: [
      "Run with BIND 9.20.26: `named-checkzone` loaded the file (`OK`), and named, started as a normal user on 127.0.0.1, served it to `dig` from the same release. The zone's names end in .example and the addresses are documentation ranges, all reserved for examples, so no real domain or public DNS server was involved.",
      "A name that doesn't exist got `status: NXDOMAIN` with 0 answers, plus the zone's SOA record. A CNAME can't share its name with other records: a `www` TXT record next to the CNAME, or a CNAME on the bare domain, stopped the zone loading with `CNAME and other data`. `CAA 0 issue \"letsencrypt.org\"` says only Let's Encrypt may issue certificates for the domain. What TTLs, MX preference numbers, SPF, DMARC and CAA records mean comes from their standards, not from this run.",
    ],
    watchOut:
      "The dot at the end of a name matters. With `mx1.mail.example` written without it, named-checkzone still said `OK`, with only a warning that `mx1.mail.example.notes-app.example` has no address records, but the server answered `10 mx1.mail.example.notes-app.example.`: a name without the final dot gets the zone's own domain added. In a DNS provider's web form the rules can differ, so compare what dig returns with what you meant.",
  },
  {
    id: "sql-not-in-null",
    fileName: "never-ordered.txt",
    sampleIsOutput: true,
    published: "2026-11-29",
    heading: "SQL NOT IN and NULL",
    title: "SQL NOT IN returns no rows: the NULL problem",
    related: ["sql", "sql-joins", "sqlite", "supabase-rls"],
    lead: "Paste a SQL NOT IN query that returns nothing, such as NOT IN over a subquery, and Vibe explains it in plain English: how one NULL empties the result and why NOT EXISTS doesn't have that problem.",
    description:
      "Paste a SQL NOT IN query that returns no rows and get it explained in plain English. The sample looks for customers who never ordered and finds none.",
    sampleSummary: "What PostgreSQL 19 printed for a query meant to list customers who have never ordered, using NOT IN over the orders table, where one guest order has no customer_id: the query as psql read it and the empty result. Nothing is left out.",
    sample: `$ psql -a -f never-ordered.sql
-- customers who have never placed an order
SELECT name
FROM customers
WHERE id NOT IN (SELECT customer_id FROM orders)
ORDER BY name;
 name 
------
(0 rows)`,
    shows: [
      {
        concept: "what happened",
        text: "Customers dee and eli have never ordered, yet the query returned `(0 rows)` with no error. The subquery's list of customer IDs includes the guest order's NULL, and that one NULL is enough to empty the result.",
      },
      {
        concept: "why one NULL",
        text: "NOT IN asks whether the ID differs from every value in the list. Against NULL the answer is unknown, not true, so the row is dropped: `4 NOT IN (1, 2)` was t, while `4 NOT IN (1, 2, NULL)` was NULL.",
      },
      {
        concept: "the fix that worked",
        text: "`NOT EXISTS (SELECT 1 FROM orders o WHERE o.customer_id = c.id)` checks each customer for a matching order, and the guest order never matches anyone. It returned dee and eli.",
      },
      {
        concept: "the LEFT JOIN version",
        text: "A LEFT JOIN that keeps only customers with no matching order, `WHERE o.id IS NULL`, gave the same 2 rows, dee and eli.",
      },
    ],
    notes: [
      "Run with PostgreSQL 19.0 and psql on Linux, on one new database built from schema.sql, in a test folder mounted at /home/dev/shop. Order 104, a guest checkout, is the only one with no customer_id.",
      "IN without NOT isn't affected: the same subquery with IN returned ana, ben and cho, because a match is found before the NULL matters.",
    ],
    watchOut:
      "Rewriting it as `id <> ALL (SELECT customer_id FROM orders)` reads differently but asks the same question, and the NULL still empties it: `(0 rows)`.",
  },
  {
    id: "sql-null-comparison",
    fileName: "no-phone.txt",
    sampleIsOutput: true,
    published: "2026-11-29",
    heading: "SQL NULL comparisons",
    title: "SQL = NULL vs IS NULL: why = NULL finds nothing",
    related: ["sql", "sql-joins", "sqlite", "supabase-rls"],
    lead: "Paste a SQL query that compares with NULL, such as WHERE phone = NULL, and Vibe explains it in plain English: why = NULL never matches, what IS NULL does and how <> quietly skips NULL rows.",
    description:
      "Paste a SQL query that compares a column with = NULL and get it explained in plain English. The sample looks for customers without a phone and finds none.",
    sampleSummary: "What PostgreSQL 19 printed for a query meant to list customers with no phone number, using WHERE phone = NULL, when 2 of the 4 have none: the query as psql read it and the empty result. Nothing is left out.",
    sample: `$ psql -a -f no-phone.sql
-- customers we can't call: no phone number on file
SELECT name, phone
FROM customers
WHERE phone = NULL;
 name | phone 
------+-------
(0 rows)`,
    shows: [
      {
        concept: "what happened",
        text: "Customers ben and dee have no phone, yet the query returned `(0 rows)` with no error or warning. `WHERE phone = NULL` is never true, for any row.",
      },
      {
        concept: "NULL means unknown",
        text: "NULL stands for a missing value, so comparing with it gives unknown, shown as NULL, and WHERE keeps only rows where the test is true. `NULL = NULL` and `NULL <> 1` both gave NULL; `NULL IS NULL` gave t.",
      },
      {
        concept: "the fix that worked",
        text: "`WHERE phone IS NULL` tests for a missing value directly and returned ben and dee.",
      },
      {
        concept: "not equal skips NULLs",
        text: "The same rule hides rows from `<>`: `phone <> '555-0101'` returned only cho, leaving out ben and dee. `IS DISTINCT FROM '555-0101'` treats NULL as a value and returned ben, cho and dee.",
      },
    ],
    notes: [
      "Run with PostgreSQL 19.0 and psql on Linux, on one new database built from schema.sql, in a test folder mounted at /home/dev/shop. psql shows NULL as an empty cell by default, so ben's and dee's phones look blank.",
      "SQLite behaves the same: `phone = NULL` counted 0 rows and `phone IS NULL` counted 2.",
    ],
    watchOut:
      "Searching for an empty string, `WHERE phone = ''`, looks like it should match a blank phone, but NULL and an empty string are different values. It returned `(0 rows)` as well.",
  },
  {
    id: "js-typeerror",
    fileName: "typeerror.txt",
    sampleIsOutput: true,
    published: "2026-11-28",
    heading: "JavaScript TypeErrors",
    title: "TypeError: Cannot read properties of undefined",
    related: ["javascript", "json", "python-traceback", "npm-error"],
    lead: "Paste a JavaScript TypeError, such as \"Cannot read properties of undefined\", and Vibe explains it in plain English: which value was undefined, which line of your code tried to read it and which calls led there.",
    description:
      "Paste a JavaScript TypeError like Cannot read properties of undefined and get it explained in plain English, free online. The sample is a Node.js crash.",
    sampleSummary: "What Node.js 25.7.0 printed when a short script that totals shop orders from a saved API reply met an order with no `shipping` object: one good line of output, then the failing line with a `^` under it, the error and the stack.",
    sample: `$ node report.js
A1 29.50
file:///home/sam/shop/report.js:8
  return items + order.shipping.cost;
                                ^

TypeError: Cannot read properties of undefined (reading 'cost')
    at orderTotal (file:///home/sam/shop/report.js:8:33)
    at report (file:///home/sam/shop/report.js:14:19)
    at file:///home/sam/shop/report.js:21:1

Node.js v25.7.0`,
    shows: [
      {
        concept: "the message",
        text: "`TypeError: Cannot read properties of undefined (reading 'cost')` means the code asked for `.cost` on a value that was `undefined`. The name in parentheses is the property it tried to read, not the thing that was missing. The first line of the error, `file:///home/sam/shop/report.js:8`, names the file and line, and Node.js ended the run with exit code 1.",
      },
      {
        concept: "which value was undefined",
        text: "The `^` sits under the `c` of `cost`, and the top `at` line says the same with `report.js:8:33`: line 8, column 33. The undefined value is the part right before it, `order.shipping`. In orders.json, order A2 has `\"shipping_cost\": 6` and no `shipping` object, so the run stopped at A2: A1 had already printed `A1 29.50`, and A3 was never reached.",
      },
      {
        concept: "the stack",
        text: "The `at` lines start at the line that failed and go back through the calls: `orderTotal` at line 8 was called by `report` at line 14, which was called from line 21. That last entry has no function name because line 21, `report(orders);`, is at the top level of the file. Each entry ends in line and column.",
      },
      {
        concept: "null vs undefined",
        text: "With `\"shipping\": null` for A2 instead of no `shipping` key, the same line failed with `TypeError: Cannot read properties of null (reading 'cost')`: same caret, same stack, one word changed. That word tells you which case you have: `null` when the reply had the key with no value, `undefined` when the key wasn't there.",
      },
    ],
    notes: [
      "Run with Node.js 25.7.0 on Linux in a test folder mounted at /home/sam/shop, which is why the paths start with `file:///home/sam/shop`. On your computer they show where your own file is.",
      "`A1 29.50` came before the error, and output from before a crash stays on screen. The error and the stack go to stderr: with `2>/dev/null` only `A1 29.50` was left, and with `>/dev/null` only the error block. Both runs ended with exit code 1.",
    ],
    watchOut:
      "`?.` stops the crash, not the problem. Adding `order.shipping?.cost` to the item total printed `A2 NaN` and then `revenue NaN`, with exit code 0. `order.shipping?.cost ?? 0` printed `A2 18.00` and `revenue 72.00` without a word, leaving out A2's `\"shipping_cost\": 6`. A check that skips and reports the order printed `skipped A2: no shipping object in the reply` and `revenue 54.00`.",
  },
  {
    id: "json-parse-error",
    fileName: "fetch-error.txt",
    sampleIsOutput: true,
    published: "2026-11-29",
    heading: "JSON parse errors",
    title: "Unexpected token '<' in JSON: why fetch got HTML",
    related: ["json", "js-typeerror", "http-headers", "javascript"],
    lead: "Paste a JSON parse error, such as \"Unexpected token '<'\", and Vibe explains it in plain English: what text the parser was given, why it isn't JSON and what to check in the request that fetched it.",
    description:
      "Paste a JSON parse error like Unexpected token '<' is not valid JSON and get it explained in plain English, free online. The sample is a fetch that got HTML.",
    sampleSummary: "What Node.js 25.7.0 printed when a short script asked a local test server for its orders at an address that didn't exist and passed the HTML error page that came back to `res.json()`: the start of the reply with a `^` under it, the error and the stack.",
    sample: `$ node report.js
<anonymous_script>:1
<!DOCTYPE HTML>
^

SyntaxError: Unexpected token '<', "<!DOCTYPE "... is not valid JSON
    at JSON.parse (<anonymous>)
    at parseJSONFromBytes (node:internal/deps/undici/undici:4255:19)
    at successSteps (node:internal/deps/undici/undici:6902:27)
    at readAllBytes (node:internal/deps/undici/undici:5825:13)
    at process.processTicksAndRejections (node:internal/process/task_queues:104:5)

Node.js v25.7.0`,
    shows: [
      {
        concept: "the message",
        text: "`SyntaxError: Unexpected token '<', \"<!DOCTYPE \"... is not valid JSON` means the parser was given text that starts with `<`, and it quotes the first 10 characters before the `...`. `<!DOCTYPE` is how an HTML page starts, so the reply was a web page, not JSON. The first 3 lines, `<anonymous_script>:1`, the reply's first line and a `^` under the `<`, point into that reply, not into a file of yours. The run ended with exit code 1.",
      },
      {
        concept: "the reply",
        text: "The script asked for `/api/orders`. `curl -i` on the same address showed `HTTP/1.0 404 File not found` and `Content-Type: text/html;charset=utf-8`: the test server had `/api/orders.json`, not `/api/orders`, and answered with its HTML error page. `res.json()` read that page anyway. With the address changed to `/api/orders.json`, the script printed `3 orders, revenue 90.25`.",
      },
      {
        concept: "the stack",
        text: "The `at` lines are all inside Node.js: `JSON.parse`, 3 lines from `node:internal/deps/undici`, the code behind `fetch`, and one from Node's task queue. None names report.js, so the stack won't take you to the line. Look for the `.json()` call on a fetch reply instead; here it is line 2, `const orders = await res.json();`.",
      },
      {
        concept: "other parse errors",
        text: "Other replies fail on the same line with other words. With an empty orders.json, the error was `SyntaxError: Unexpected end of JSON input`: there was nothing to parse. With a comma after the last order, it was `Unexpected token ']'`, quoting the end of the file, `42.75 },` and the `]` after it: JSON allows no comma before a closing bracket.",
      },
    ],
    notes: [
      "Run with Node.js 25.7.0 on Linux, against Python 3.14.7's `http.server` on port 8000, serving a test folder mounted at /home/dev/shop. A real API or dev server sends its own error page, so the quoted text can differ.",
      "In Chromium 156, the same fetch from a web page put `Failed to load resource: the server responded with a status of 404 (File not found)` in the console before the same `Unexpected token '<'` error. That 404 line is the reply's status, the first thing to check.",
    ],
    watchOut:
      "A `catch` that falls back to an empty list hides the problem. With `orders = []` in the catch, the script printed `0 orders, revenue 0.00` with exit code 0, for an address that didn't exist. Checking `res.ok` before `res.json()` stopped it with `Error: GET /api/orders answered 404 File not found`, which names the real problem.",
  },
  {
    id: "node-esm-require",
    fileName: "require-error.txt",
    sampleIsOutput: true,
    published: "2026-11-29",
    heading: "ES module require errors",
    title: "require is not defined in ES module scope explained",
    related: ["node-module-not-found", "npm-scripts", "javascript", "js-typeerror"],
    lead: "Paste a Node.js \"require is not defined in ES module scope\" error, and Vibe explains it in plain English: why Node.js treated the file as an ES module, and what changes if you switch to import or rename the file.",
    description:
      "Paste ReferenceError: require is not defined in ES module scope and get it explained in plain English, free online. The sample is a Node.js script crash.",
    sampleSummary: "What Node.js 25.7.0 printed when a short script that counts notes, written with `require`, ran in a folder whose package.json says `\"type\": \"module\"`: the failing line with a `^` under it, the error, why Node.js treated the file as an ES module, and the stack.",
    sample: `$ node count-notes.js
file:///home/dev/notes/count-notes.js:1
const fs = require('node:fs');
           ^

ReferenceError: require is not defined in ES module scope, you can use import instead
This file is being treated as an ES module because it has a '.js' file extension and '/home/dev/notes/package.json' contains "type": "module". To treat it as a CommonJS script, rename it to use the '.cjs' file extension.
    at file:///home/dev/notes/count-notes.js:1:12
    at ModuleJob.run (node:internal/modules/esm/module_job:430:25)
    at async node:internal/modules/esm/loader:639:26
    at async asyncRunEntryPointWithESMLoader (node:internal/modules/run_main:101:5)

Node.js v25.7.0`,
    shows: [
      {
        concept: "the message",
        text: "The `^` sits under `require` on line 1, and the top `at` line says the same with `count-notes.js:1:12`. `require` is how CommonJS files load other code, and an ES module has no `require`, so the first line failed and nothing else ran; the run ended with exit code 1. `node:fs` itself is there, built into Node.js: what's missing is the function that would load it.",
      },
      {
        concept: "why it's an ES module",
        text: "The next line gives the reason: the file ends in `.js` and `/home/dev/notes/package.json` contains `\"type\": \"module\"`. That one line in package.json makes Node.js load the `.js` files under it as ES modules; a file ending in `.mjs` is one wherever it is. `npm run count` printed the same error after its `> node count-notes.js` line.",
      },
      {
        concept: "import instead",
        text: "With lines 1 and 2 changed to `import fs from 'node:fs';` and `import path from 'node:path';`, line 1 worked and line 4 failed: `ReferenceError: __dirname is not defined in ES module scope`. `__dirname` is CommonJS too. With `import.meta.dirname` in its place, the script printed `3 notes, 2 done` with exit code 0.",
      },
      {
        concept: ".cjs instead",
        text: "Renaming the file to count-notes.cjs, with the `require` lines kept, also printed `3 notes, 2 done`, as the error suggests. But `npm run count` still ran `node count-notes.js` from package.json and failed with `Error: Cannot find module '/home/dev/notes/count-notes.js'`. A rename needs every place that names the file changed too.",
      },
    ],
    notes: [
      "Run with Node.js 25.7.0 and npm 11.10.1 on Linux in a test folder mounted at /home/dev/notes, which is why the paths start with `/home/dev/notes`. On your computer they show where your own file is.",
      "Node.js stops at the first error in a file. The import change fixed line 1 and only then showed the `__dirname` problem on line 4, so run the script again after each fix.",
    ],
    watchOut:
      "Deleting `\"type\": \"module\"` from package.json also made count-notes.js run, but it changes the other files too. list-notes.js, which uses `import`, still ran but first printed a `MODULE_TYPELESS_PACKAGE_JSON` warning asking for `\"type\": \"module\"` back in package.json. When an AI tool fixes this error by editing package.json, run the other scripts in the folder as well.",
  },
  {
    id: "node-module-not-found",
    fileName: "module-not-found.txt",
    sampleIsOutput: true,
    published: "2026-11-29",
    heading: "Cannot find module errors",
    title: "Cannot find module (ERR_MODULE_NOT_FOUND) explained",
    related: ["node-esm-require", "npm-error", "javascript", "js-typeerror"],
    lead: "Paste a Node.js \"Cannot find module\" error, and Vibe explains it in plain English: which file Node.js looked for, which file asked for it and whether the fix is a file name or a package install.",
    description:
      "Paste a Node.js Cannot find module or ERR_MODULE_NOT_FOUND error and get it explained in plain English, free online. The sample is a missing .js extension.",
    sampleSummary: "What Node.js 25.7.0 printed when a short blog build script imported its own `./lib/slugify` file without the `.js` ending: the error with the path it looked for and the file that asked, a hint, and Node.js's own loader in the stack.",
    sample: `$ node build.js
node:internal/modules/run_main:107
    triggerUncaughtException(
    ^

Error [ERR_MODULE_NOT_FOUND]: Cannot find module '/home/dev/blog/lib/slugify' imported from /home/dev/blog/build.js
Did you mean to import "./lib/slugify.js"?
    at finalizeResolution (node:internal/modules/esm/resolve:271:11)
    at moduleResolve (node:internal/modules/esm/resolve:861:10)
    at defaultResolve (node:internal/modules/esm/resolve:988:11)
    at #cachedDefaultResolve (node:internal/modules/esm/loader:697:20)
    at #resolveAndMaybeBlockOnLoaderThread (node:internal/modules/esm/loader:714:38)
    at ModuleLoader.resolveSync (node:internal/modules/esm/loader:743:52)
    at #resolve (node:internal/modules/esm/loader:679:17)
    at ModuleLoader.getOrCreateModuleJob (node:internal/modules/esm/loader:599:35)
    at ModuleJob.syncLink (node:internal/modules/esm/module_job:160:33)
    at ModuleJob.link (node:internal/modules/esm/module_job:245:17) {
  code: 'ERR_MODULE_NOT_FOUND',
  url: 'file:///home/dev/blog/lib/slugify'
}

Node.js v25.7.0`,
    shows: [
      {
        concept: "the 2 paths",
        text: "`Cannot find module '/home/dev/blog/lib/slugify' imported from /home/dev/blog/build.js` names 2 files: the one Node.js looked for, and the one that asked for it. Line 2 of build.js, `import { slugify } from './lib/slugify';`, became the first path by starting from build.js's folder. Nothing printed before the error: Node.js finds every import before it runs any line of the file. The run ended with exit code 1.",
      },
      {
        concept: "the file extension",
        text: "lib/slugify.js was there. In an ES module an import has to name the whole file, and Node.js doesn't add `.js` for you; the next line says so: `Did you mean to import \"./lib/slugify.js\"?`. With `.js` added, build.js printed `hello-world.html` and `what-i-learned-shipping-my-first-app.html`. In a CommonJS copy of the script, `require('./lib/slugify')` worked without the `.js`.",
      },
      {
        concept: "module or package",
        text: "A path that starts with `./` or `../` is a file in your project. A bare name is a package: `import matter from 'gray-matter';` with gray-matter not installed failed with `Cannot find package 'gray-matter' imported from /home/dev/blog/build.js`, and after `npm install gray-matter` the build ran. In an `import`, the word after `Cannot find` tells you which of the 2 you have. `require` says `Cannot find module` for both: `require('gray-matter')` printed `Error: Cannot find module 'gray-matter'`, so there the `./` decides.",
      },
      {
        concept: "the stack",
        text: "All 10 `at` lines point into `node:internal`, the part of Node.js that loads files, and so does the first line, `node:internal/modules/run_main:107`. None is a line of yours; the `imported from` path is where to look. The `Did you mean` hint only shows when a file with the added ending exists: with a typo, `./lib/slugfy.js`, the error named the path and gave no hint.",
      },
    ],
    notes: [
      "Run with Node.js 25.7.0 and npm 11.10.1 on Linux in a test folder mounted at /home/dev/blog, which is why the paths start with `/home/dev/blog`.",
      "With `require` in a CommonJS file, the same kind of mistake reads differently: `Error: Cannot find module './lib/slugfy'`, then `Require stack:` and the file that asked, and `code: 'MODULE_NOT_FOUND'` instead of `ERR_MODULE_NOT_FOUND`.",
    ],
    watchOut:
      "`npm install` doesn't create your own files: after it printed `up to date`, `node build.js` failed the same way. The old `--experimental-specifier-resolution=node` flag didn't help either; Node.js 25.7.0 ran with it and printed the same error. When an AI tool suggests either for a `./` path, check the file name in the import first.",
  },
  {
    id: "node-eaddrinuse",
    fileName: "eaddrinuse.txt",
    sampleIsOutput: true,
    published: "2026-11-29",
    heading: "EADDRINUSE errors",
    title: "EADDRINUSE: address already in use, explained",
    related: ["lsof", "ps-aux", "node-module-not-found", "js-typeerror"],
    lead: "Paste a Node.js EADDRINUSE error, such as \"address already in use :::3000\", and Vibe explains it in plain English: which address and port were taken, why the error stopped the server and how to find what holds the port.",
    description:
      "Paste Error: listen EADDRINUSE: address already in use and get it explained in plain English, free online. The sample is a Node.js server on port 3000.",
    sampleSummary: "What Node.js 25.7.0 printed when a small API server started on port 3000 while an older copy of it was still running there: the error with the address and port, the line in server.js that called `listen`, and the error's details.",
    sample: `$ node server.js
node:events:486
      throw er; // Unhandled 'error' event
      ^

Error: listen EADDRINUSE: address already in use :::3000
    at Server.setupListenHandle [as _listen2] (node:net:2008:16)
    at listenInCluster (node:net:2065:12)
    at Server.listen (node:net:2170:7)
    at file:///home/dev/api/server.js:11:8
    at ModuleJob.run (node:internal/modules/esm/module_job:430:25)
    at async node:internal/modules/esm/loader:639:26
    at async asyncRunEntryPointWithESMLoader (node:internal/modules/run_main:101:5)
Emitted 'error' event on Server instance at:
    at emitErrorNT (node:net:2044:8)
    at process.processTicksAndRejections (node:internal/process/task_queues:90:21) {
  code: 'EADDRINUSE',
  errno: -98,
  syscall: 'listen',
  address: '::',
  port: 3000
}

Node.js v25.7.0`,
    shows: [
      {
        concept: "the message",
        text: "`Error: listen EADDRINUSE: address already in use :::3000` means `listen` asked for port 3000 and something already had it. `:::3000` is the address `::` followed by the port, and the details at the end say the same with `address: '::'` and `port: 3000`. Your own line is in the stack, `file:///home/dev/api/server.js:11:8`: line 11 is `server.listen(PORT, () => {`. The run ended with exit code 1.",
      },
      {
        concept: "the unhandled error event",
        text: "`throw er; // Unhandled 'error' event` and `Emitted 'error' event on Server instance` mean the server reported the failure as an `error` event, and nothing in server.js listened for that event, so Node.js stopped the program. The server never started: `API version 2 listening` never printed.",
      },
      {
        concept: "who holds the port",
        text: "`lsof -nP -l -iTCP:3000 -sTCP:LISTEN` listed one process listening on `*:3000`, PID 4, and `ps -o pid,args` for that PID showed what it was: `node old-server.js`, the older copy still running. After stopping it with `kill`, `node server.js` printed `API version 2 listening on http://localhost:3000` and answered `{\"ok\":true,\"version\":\"2\"}`.",
      },
      {
        concept: "another port",
        text: "Started with `PORT=3001` in front, server.js came up too, because it reads the `PORT` environment variable, and answered on 3001 with `\"version\":\"2\"`. But port 3000 still answered `{\"ok\":true,\"version\":\"1\"}`: anything still pointed at 3000 kept talking to the old code.",
      },
    ],
    notes: [
      "Run with Node.js 25.7.0, npm 11.10.1 and lsof 4.99.7 on Linux in a test folder mounted at /home/dev/api, with a network of its own so nothing else on the machine could hold the port. old-server.js, the same server saying version 1, was started first to stand in for a copy left running in another terminal.",
      "`npm run dev` printed the same error after its `> node server.js` line. The `-l` makes lsof print a user ID in place of a login name.",
    ],
    watchOut:
      "A fix that moves to the next free port hides the old server. With an `error` handler that runs `port += 1` and listens again on `EADDRINUSE`, the new server printed `API version 2 listening on http://localhost:3001` with no warning, and `curl -s localhost:3000` still got `{\"ok\":true,\"version\":\"1\"}`. Find what holds the port and check its command before you stop it.",
  },
  {
    id: "python-unboundlocalerror",
    fileName: "unbound-local.txt",
    sampleIsOutput: true,
    published: "2026-11-29",
    heading: "Python scope errors",
    title: "UnboundLocalError: cannot access local variable",
    related: ["python-traceback", "python", "python-unpacking-error", "json"],
    lead: "Paste a Python UnboundLocalError, such as \"cannot access local variable 'total'\", and Vibe explains it in plain English: why Python treats the name as local, which line made it local and what each fix changes.",
    description:
      "Paste a Python UnboundLocalError like cannot access local variable and get it explained in plain English, free online. The sample is a sales total script.",
    sampleSummary: "What Python 3.14.7 printed when a short script that adds up sales from a JSON file used `+=` on a module-level `total` inside a function: the 2 calls that led there, the line with `^` under `total`, and the error.",
    sample: `$ python3 report.py
Traceback (most recent call last):
  File "/home/dev/sales/report.py", line 14, in <module>
    add_sale(sale)
    ~~~~~~~~^^^^^^
  File "/home/dev/sales/report.py", line 7, in add_sale
    total += sale["amount"]
    ^^^^^
UnboundLocalError: cannot access local variable 'total' where it is not associated with a value`,
    shows: [
      {
        concept: "the message",
        text: "`UnboundLocalError: cannot access local variable 'total' where it is not associated with a value` means Python looked for a `total` that belongs to `add_sale` itself and found it had no value yet. The `^^^^^` sits under `total` on line 7, `total += sale[\"amount\"]`, which line 14 called for the first sale. The run ended with exit code 1 before anything printed.",
      },
      {
        concept: "why it's local",
        text: "`total = 0` at the top of the file is a different variable. Because `add_sale` assigns to `total`, and `+=` counts as assigning, Python treats `total` as local everywhere in that function, so `+=` tries to read the local one before it has a value. The error names the local variable, not the outer one it was meant to be.",
      },
      {
        concept: "reading is fine",
        text: "A function that only reads `total` works. With `print(f\"{sale['id']}: running total so far {total}\")` in place of the `+=`, the script ran with no error and printed `S1: running total so far 0` and the same for S2 and S3, then `3 sales, total 0.00`. Assigning to the name inside the function is what makes it local.",
      },
      {
        concept: "global or return",
        text: "Adding `global total` as the first line of `add_sale` printed `3 sales, total 90.25` with exit code 0. So did passing the total in and returning it, `total = add_sale(total, sale)`, with no `global` at all. The second needs no variable from outside the function.",
      },
    ],
    notes: [
      "Run with Python 3.14.7 on Linux in a test folder mounted at /home/dev/sales, which is why the paths start with `/home/dev/sales`. sales.json holds 3 sales, S1 to S3, of 29.5, 18 and 42.75.",
      "Python 3.11.18 printed the same last line. The `~` and `^` marks under each line point at the part of it that was running.",
    ],
    watchOut:
      "Setting `total = 0` inside the function makes the error go away and the answer wrong. With `total = 0` as the first line of `add_sale`, the script printed `3 sales, total 0.00` with exit code 0: each call added to a new local `total` that was then thrown away, and the one at the top of the file stayed at 0. Check the number it prints, not only that the error is gone.",
  },
  {
    id: "python-unpacking-error",
    fileName: "unpack-error.txt",
    sampleIsOutput: true,
    published: "2026-11-29",
    heading: "Python unpacking errors",
    title: "ValueError: too many values to unpack, explained",
    related: ["csv", "python-traceback", "python", "python-unboundlocalerror"],
    lead: "Paste a Python unpacking error, such as \"too many values to unpack (expected 2, got 3)\", and Vibe explains it in plain English: which line split a value into names, how many parts it got and where the extra one came from.",
    description:
      "Paste ValueError: too many values to unpack or not enough values to unpack and get it explained in plain English, free online. The sample reads a CSV file.",
    sampleSummary: "What Python 3.14.7 printed when a short script that loads product prices from a CSV file met a product name with a comma in it: the call from the top of the file, the `for` line with `^` under `name, price`, and the error.",
    sample: `$ python3 import_prices.py
Traceback (most recent call last):
  File "/home/dev/shop/import_prices.py", line 14, in <module>
    prices = load_prices("prices.csv")
  File "/home/dev/shop/import_prices.py", line 9, in load_prices
    for name, price in reader:
        ^^^^^^^^^^^
ValueError: too many values to unpack (expected 2, got 3)`,
    shows: [
      {
        concept: "the message",
        text: "`ValueError: too many values to unpack (expected 2, got 3)` means a line wanted to split one value into 2 names and the value had 3 parts. The `^^^^^^^^^^^` under `name, price` on line 9 shows which line: `for name, price in reader:` gives each CSV row to 2 names. The traceback starts at line 14, the call to `load_prices`, and the run ended with exit code 1 before anything printed.",
      },
      {
        concept: "where the extra value came from",
        text: "Line 4 of prices.csv is `Mug, large,12.50`. The comma in the product name splits it into 3 fields, `Mug`, ` large` and `12.50`, so that row had 3 parts. The error doesn't say which row it was on; counting the fields in each line of the file finds it.",
      },
      {
        concept: "quoting the CSV",
        text: "With the name in quotes, `\"Mug, large\",12.50`, the csv module kept it as one field, and the script printed `4 products: Notebook | Pen | Mug, large | Sticker` and `cheapest 0.80`, with exit code 0. Quotes are how a CSV file keeps a comma inside a field.",
      },
      {
        concept: "not enough values",
        text: "The same line fails the other way when a row is short. With the quoted file and an empty line added before `Sticker,0.80`, it stopped with `ValueError: not enough values to unpack (expected 2, got 0)`: the csv module turned the empty line into a row with no fields.",
      },
    ],
    notes: [
      "Run with Python 3.14.7 on Linux in a test folder mounted at /home/dev/shop. prices.csv has a header line, `name,price`, and 4 products.",
      "Python 3.11.18 left the count out of the first message: `ValueError: too many values to unpack (expected 2)`, with no `got 3`. The empty-line case read the same in both versions.",
    ],
    watchOut:
      "Reshaping the unpack hides the bad row. `for name, price, *rest in reader:` moved the crash to the next line, `ValueError: could not convert string to float: ' large'`, because ` large` was now the price. Taking `row[0]` as the name and `row[-1]` as the price ran with exit code 0 and printed `4 products: Notebook | Pen | Mug | Sticker`: the product was saved as `Mug`, and ` large` was gone without a word. Fix the file's quoting, or check each row's field count and report the row.",
  },
  {
    id: "pip-error",
    fileName: "pip-install.txt",
    sampleIsOutput: true,
    published: "2026-11-28",
    heading: "pip install errors",
    title: "pip install subprocess-exited-with-error explained",
    related: ["requirements-txt", "python-traceback", "npm-error", "pyproject-toml"],
    lead: "Paste the output of a failed `pip install` and Vibe explains it in plain English: which requirement in your file failed, why pip tried to build it from source, which line in a long build log holds the cause and what \"No matching distribution found\" means.",
    description:
      "Paste pip install errors and get them explained in plain English, free online. The sample is a psycopg2 build that stops at pg_config on Python 3.14.",
    sampleSummary: "`pip install -r requirements.txt` in a fresh venv with Python 3.14, where line 2 pins `psycopg2==2.9.9`. pip downloads the source archive, tries to build it and stops because pg_config is missing. Left out of the box, counting blank lines: 18 lines of a setuptools warning and egg_info steps before the error, 5 lines on pointing the build at pg_config by hand and 4 lines linking to the install docs.",
    sample: `$ pip install -r requirements.txt
Collecting flask==3.1.0 (from -r requirements.txt (line 1))
  Downloading flask-3.1.0-py3-none-any.whl.metadata (2.7 kB)
Collecting psycopg2==2.9.9 (from -r requirements.txt (line 2))
  Downloading psycopg2-2.9.9.tar.gz (384 kB)
  Installing build dependencies: started
  Installing build dependencies: finished with status 'done'
  Getting requirements to build wheel: started
  Getting requirements to build wheel: finished with status 'error'
  error: subprocess-exited-with-error
  
  × Getting requirements to build wheel did not run successfully.
  │ exit code: 1
  ╰─> [34 lines of output]
      Error: pg_config executable not found.
      
      pg_config is required to build psycopg2 from source.  Please add the directory
      containing pg_config to the $PATH or specify the full executable path with the
      option:
      If you prefer to avoid building psycopg2 from source, please install the PyPI
      'psycopg2-binary' package instead.
      [end of output]
  
  note: This error originates from a subprocess, and is likely not a problem with pip.
ERROR: Failed to build 'psycopg2' when getting requirements to build wheel`,
    shows: [
      {
        concept: "which requirement failed",
        text: "`Collecting psycopg2==2.9.9 (from -r requirements.txt (line 2))` names the file and the line pip was on. flask's line names a `.whl` file, a ready-built wheel, but for psycopg2 pip downloaded `psycopg2-2.9.9.tar.gz`, source code that pip has to build first. The last line names the same package. Nothing was installed: `pip freeze` afterwards printed nothing, not even flask.",
      },
      {
        concept: "subprocess errors",
        text: "`error: subprocess-exited-with-error` means pip ran the package's own build step, here `Getting requirements to build wheel`, as a separate process, and it failed with `exit code: 1`. Everything between `╰─> [34 lines of output]` and `[end of output]` is that process's output, which is why pip adds `likely not a problem with pip`. pip itself then exited with code 1.",
      },
      {
        concept: "the cause in the build output",
        text: "`Error: pg_config executable not found.` is the cause: psycopg2's build needs a program called pg_config, and `which pg_config` found none on this machine. In the full output it's line 19 of the 34 in the box, after a setuptools warning about license classifiers that has nothing to do with it. The same message suggests a way out, the PyPI `'psycopg2-binary'` package.",
      },
      {
        concept: "the versions pip found",
        text: "A pin that doesn't exist fails before any build. `pip install psycopg2-binary==9.9` printed `Could not find a version that satisfies the requirement`, listed the 26 versions it did find, from `2.7.4` to `2.9.13`, then `No matching distribution found`. A misspelled `pyscopg2` got `(from versions: none)`. With `--only-binary :all:`, which stops pip from building anything, the psycopg2-binary list shrank to `2.9.11, 2.9.12, 2.9.13`, and `psycopg2==2.9.9` got `(from versions: none)`.",
      },
    ],
    notes: [
      "Run with pip 26.2.1 and Python 3.14.7 on Linux, in a fresh venv made with `python3 -m venv` in a test project. Its requirements.txt has 2 lines, `flask==3.1.0` and `psycopg2==2.9.9`. pip's output went to a file, not a terminal, so each step printed `started` and `finished with status` lines. In a terminal the same steps showed as `Installing build dependencies ... done` and `Getting requirements to build wheel ... error`.",
      "Dropping the pin didn't help: plain `psycopg2` downloaded `psycopg2-2.9.13.tar.gz` and stopped at the same `pg_config executable not found`. What worked was `psycopg2-binary==2.9.11`. pip downloaded a wheel made for Python 3.14, `psycopg2_binary-2.9.11-cp314-cp314-manylinux2014_x86_64.manylinux_2_17_x86_64.whl`, printed `Successfully installed` for flask, the 6 packages flask needs and `psycopg2-binary-2.9.11`, and exited with 0. The import name stays the same: `import psycopg2` worked and printed `2.9.11 (dt dec pq3 ext lo64)`.",
    ],
    watchOut:
      "A new package name doesn't help if the pinned version has no wheel for your Python. Switching to `psycopg2-binary==2.9.9` failed the same way: pip downloaded `psycopg2-binary-2.9.9.tar.gz`, a source archive, ran the same build and printed `Error: pg_config executable not found.` along with the advice to install 'psycopg2-binary', the package it was already installing. With `--only-binary :all:`, pip listed only `2.9.11, 2.9.12, 2.9.13` for this Python, and 2.9.9 isn't among them. Before you trust a fix, check that the `Downloading` line for that package names a `.whl` file, not a `.tar.gz`, as it did for `psycopg2-binary==2.9.11`.",
  },
  {
    id: "java-stack-trace",
    fileName: "stacktrace.txt",
    sampleIsOutput: true,
    published: "2026-11-28",
    heading: "Java stack traces",
    title: "Java stack trace explained: Caused by and ... more",
    related: ["java", "python-traceback", "js-typeerror", "csv"],
    lead: "Paste a Java stack trace, the exception and `at` lines a program prints when it crashes, and Vibe explains it in plain English: which exception stopped the program, which line of your code it came from, what `Caused by:` and `... 2 more` mean, and where the real cause is.",
    description:
      "Paste a Java stack trace and get it explained in plain English, free online. The sample is a NumberFormatException wrapped in an IllegalStateException.",
    sampleSummary: "What Java 21 printed when a small program that loads shop orders from a CSV file met a quantity with a space in front of it: the exception that stopped it and the calls that led there, then the exception under `Caused by:` that started it.",
    sample: `$ java -cp out com.example.shop.Main
Exception in thread "main" java.lang.IllegalStateException: Bad row 3 in orders.csv
	at com.example.shop.OrderLoader.load(OrderLoader.java:19)
	at com.example.shop.Main.run(Main.java:12)
	at com.example.shop.Main.main(Main.java:8)
Caused by: java.lang.NumberFormatException: For input string: " 3"
	at java.base/java.lang.NumberFormatException.forInputString(NumberFormatException.java:67)
	at java.base/java.lang.Integer.parseInt(Integer.java:648)
	at java.base/java.lang.Integer.parseInt(Integer.java:778)
	at com.example.shop.OrderLoader.parseQty(OrderLoader.java:26)
	at com.example.shop.OrderLoader.load(OrderLoader.java:16)
	... 2 more`,
    shows: [
      {
        concept: "the first line",
        text: "`Exception in thread \"main\"` means nothing caught the exception, so the main thread ended, and with no other threads running, the program stopped with exit code 1. Then come the exception's class, `java.lang.IllegalStateException`, and its message, `Bad row 3 in orders.csv`. That message is from the program's own code: inside a `catch`, line 19 of OrderLoader.java threw this exception in place of the one it caught.",
      },
      {
        concept: "frames",
        text: "Each `at` line is a method that was still running, the newest first: `OrderLoader.load` at line 19 was called by `Main.run` at line 12, which was called by `Main.main` at line 8. Frames that start with `java.base/` are inside Java's own library, like the 2 `Integer.parseInt` lines. The first frame from the program's own package, `com.example.shop`, is the place to start reading.",
      },
      {
        concept: "Caused by",
        text: "`Caused by:` is the error that started it, printed because the code passed it along when it threw the new one. `NumberFormatException: For input string: \" 3\"` means `Integer.parseInt` got text that isn't a whole number, and the quotes show the space before the 3. Row 3 of orders.csv, counting the header as row 1 the way the message does, is `A1002,TEE-M, 3`, and `split(\",\")` keeps that space. The first frame from the program in this block, `OrderLoader.parseQty` at line 26, is the line that called `parseInt`.",
      },
      {
        concept: "... N more",
        text: "`... 2 more` means the cause's last 2 frames are the same as the last 2 frames printed above it, `Main.run` and `Main.main`, so Java prints them once. The cause block ends at `OrderLoader.load(OrderLoader.java:16)`, the line inside the `try` that called `parseQty`; line 19 in the first block is where the new exception was thrown.",
      },
    ],
    notes: [
      "Run with OpenJDK 21.0.13.1 (Temurin) on Linux, in a test project with 3 files in the package com.example.shop and an orders.csv with a header line and 3 orders. Java prints file names and line numbers, not folders, so no paths appear.",
      "Removing the space from row 3 printed `3 orders, 6 units` and exited with code 0. So did keeping the space and changing line 26 to `Integer.parseInt(raw.trim())`.",
    ],
    watchOut:
      "A catch block that throws a new exception can drop the cause. With `e` taken out of `new IllegalStateException(\"Bad row \" + (i + 1) + \" in \" + file.getFileName(), e)`, the program printed only the first 4 lines of the trace: the message and 3 frames, with no `Caused by:` and nothing about `\" 3\"`. With `e` passed along, the cause and the line that failed were there. When an AI tool writes a catch that throws something new, check that the old exception is passed in.",
  },
  {
    id: "docker-compose",
    fileName: "docker-compose.yml",
    published: "2026-11-29",
    heading: "Docker Compose files",
    title: "docker-compose.yml explained, line by line",
    related: ["yaml", "env", "sql", "bash"],
    lead: "Paste the docker-compose.yml your AI wrote and Vibe explains what each service runs, where its settings come from and what starts first, so you can tell whether it does what you asked.",
    description:
      "Paste a docker-compose.yml and get a plain English explanation, free online. The sample runs a web app with Postgres, a .env password and a named volume.",
    sampleSummary: "A web app built from the folder's Dockerfile and a Postgres 16 database, sharing a password from .env, with the database's data in a named volume.",
    sample: `version: "3.8"

services:
  web:
    build: .
    ports:
      - "8000:8000"
    environment:
      DATABASE_URL: postgres://app:\${POSTGRES_PASSWORD}@db:5432/app
    depends_on:
      - db
  db:
    image: postgres:16
    environment:
      POSTGRES_USER: app
      POSTGRES_PASSWORD: \${POSTGRES_PASSWORD}
      POSTGRES_DB: app
    ports:
      - "5432:5432"
    volumes:
      - pgdata:/var/lib/postgresql/data

volumes:
  pgdata:`,
    shows: [
      {
        concept: "services",
        text: "`web` and `db` are 2 containers Compose starts together. `web` is built from the Dockerfile in the same folder (`build: .`), and `db` runs the published `postgres:16` image. Compose puts both on one network, `shop_default` for a folder called shop, where Docker's docs say each container is discoverable by its service name. That is why the URL says `@db:5432` and not `localhost`.",
      },
      {
        concept: "variable substitution",
        text: "`${POSTGRES_PASSWORD}` is filled in when Compose reads the file. With a `.env` file holding a test value next to the Compose file, `docker compose config` showed that value in both places, in `POSTGRES_PASSWORD` and inside `DATABASE_URL`.",
      },
      {
        concept: "startup order",
        text: "`depends_on:` with `- db` under it means `db` is started first, nothing more. Compose read it as `condition: service_started`, and Docker's docs say Compose waits until a container is running, not until it's ready, so `web` can try to connect before Postgres accepts connections. A `healthcheck` on `db` plus `condition: service_healthy` under `depends_on` makes `web` wait, and Compose accepted that version too.",
      },
      {
        concept: "ports",
        text: "`\"8000:8000\"` maps port 8000 on your computer to port 8000 in the container. `\"5432:5432\"` does the same for the database, and with no host address Docker's docs say it publishes on all host addresses, so other machines that can reach yours may be able to reach the database too. `web` doesn't need that mapping: containers reach `db` over the Compose network. `\"127.0.0.1:5432:5432\"` came out as `host_ip: 127.0.0.1`, and Docker's docs say that then only your own machine can reach the port (from Docker 28.0.0 on).",
      },
      {
        concept: "named volumes",
        text: "`pgdata` keeps the database's files in a Docker volume, outside the container. Its real name starts with the project name, which by default is the name of the folder that holds the Compose file: in a folder called shop it came out as `shop_pgdata`, and with `-p myproject` as `myproject_pgdata`. Put the same file in a folder with another name, or rename the folder, and the volume name changes with it, so the data saved in `shop_pgdata` isn't in the new one.",
      },
    ],
    notes: [
      "`version: \"3.8\"` does nothing in current Compose. Compose v5.0.2 warned \"the attribute `version` is obsolete, it will be ignored\" and read the rest of the file.",
      "With the `volumes:` block at the bottom taken out, Compose refused the file: `service \"db\" refers to undefined volume pgdata: invalid compose project`.",
      "With a tab in front of `db:` on line 12, Compose stopped with exit code 1 and `yaml: line 11: found a tab character that violates indentation`, naming the line above the tab. Compose files are YAML, so spaces set the nesting.",
      "Checked with `docker compose config` in Docker Compose v5.0.2 on Linux, which reads and resolves the file without starting containers. It doesn't check that the image exists or that the app starts.",
    ],
    watchOut:
      "A missing password doesn't stop Compose from reading the file. With no `.env` and nothing set in the shell, `docker compose config` printed `The \"POSTGRES_PASSWORD\" variable is not set. Defaulting to a blank string.` twice, made the URL `postgres://app:@db:5432/app` and still exited with code 0. Writing `${POSTGRES_PASSWORD:?set it in .env}` in the URL made it stop instead, with `required variable POSTGRES_PASSWORD is missing a value: set it in .env` and exit code 1.",
  },
];

/** The languages.ts entry behind a page. */
export function explainLanguage(page: ExplainPage): Language {
  const language = languages.find((entry) => entry.id === page.id);
  if (!language) throw new Error(`No language "${page.id}" in languages.ts`);
  return language;
}

/** What follows "Explain" in the page's H1, <title>, index link and card: its `heading`, or "{name} code". */
export function explainHeading(page: ExplainPage): string {
  return page.heading ?? `${explainLanguage(page).name} code`;
}

/** The pages that explain a language's or a framework's code (no `heading`), in data order. */
export const explainLanguagePages: readonly ExplainPage[] = explainPages.filter((page) => !page.heading);

/**
 * The heading as rendered on the page (H1, index link, download H2): a 2-word command at its start ("git log",
 * "ps aux") gets a no-break space so a narrow screen never breaks "Explain git / log output" (Design S-1 on #283);
 * a hyphen inside a file name or flag ("package-lock.json", "-i") gets a word joiner after it, and the space before a
 * flag becomes no-break, so neither "package- / lock.json" nor "rebase / -i" happens at 390 px (Design on heading 2).
 * SQL's 2-word operator "NOT IN" gets a no-break space too, so it never reads "SQL NOT / IN" (Design SHOULD-428b).
 * Plain-text uses (<title>, card alt, llms-full.txt) keep explainHeading().
 */
export function explainHeadingText(page: ExplainPage): string {
  return explainHeading(page)
    .replace(/\bGROUP BY\b/g, "GROUP\u00a0BY")
    .replace(/^(git|ps) /, "$1\u00a0")
    .replace(/ (-[a-z])\b/g, "\u00a0$1")
    .replace(/\bNOT IN\b/g, "NOT\u00a0IN")
    .replace(/-(\S)/g, "-\u2060$1");
}

/** The other pages a page links to: its related pages in the order given, then every remaining page in data order. */
export function explainLinks(page: ExplainPage): { related: ExplainPage[]; others: ExplainPage[] } {
  const relatedIds = page.related ?? [];
  const related = relatedIds.flatMap((id) => explainPages.filter((other) => other.id === id));
  const others = explainPages.filter(({ id }) => id !== page.id && !relatedIds.includes(id));
  return { related, others };
}

/** Every /explain URL path, index first. */
export const EXPLAIN_PATHS: readonly string[] = ["/explain", ...explainPages.map((page) => `/explain/${page.id}`)];
