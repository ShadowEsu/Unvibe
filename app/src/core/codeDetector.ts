/**
 * Select anywhere's gate (ledger 655): is this selected text code? Runs on this computer, on the text the accessibility
 * read returned, before anything is sent anywhere. Not code means nothing happens at all.
 *
 * It leans to "not code": explaining someone's sentence is worse than missing a one-liner, which the shortcut still
 * explains. So it wants real code syntax (statements, calls with operators, config structure, tags, stack frames,
 * shell commands with arguments) on most lines, and backs off when lines read as sentences. Pure; no network.
 * The labelled corpus and its measured error rates: core/__fixtures__/code-detector-corpus.json and
 * test/codeDetector.test.ts.
 */

export interface CodeVerdict {
  code: boolean;
  /** Why, for tests and the corpus report. Never shown, never sent. */
  reason: string;
}

const MAX_CHARS = 20_000;
/** Lines longer than this are judged only as JSON or minified code (detectCode). */
const LONG_LINE = 1_000;
const no = (reason: string): CodeVerdict => ({ code: false, reason });
const yes = (reason: string): CodeVerdict => ({ code: true, reason });

/** Words that hold English sentences together; code lines rarely carry more than one or two of them. */
const FUNCTION_WORDS = new Set(
  ('the a an and or but so of to in on at for with from by about as is are was were be been being it its this that these ' +
    'those i you he she we they me my your our their him her us them not no can could should would will just also then ' +
    'than when what which who why how if there here have has had do does did done please thanks hi hey yes ok again still ' +
    'some any all more most very really into over after before because while until get got make made see let know think')
    .split(' '),
);

/** Lines of a stack trace or tool error output. */
const TRACE_LINE = [
  /^\s*at\s+(?:async\s+)?[\w$.<>[\]/\\ -]*\(?[^()\s]*:\d+(?::\d+)?\)?\s*$/, // JS frame
  /^\s*at\s+[\w$.<>]+\([\w$. ]*(?::\d+)?\)\s*$/, // Java/C# frame
  /^\s*at\s+[\w$.<>`]+\s+in\s+.+:line\s+\d+\s*$/, // .NET frame
  /^Traceback \(most recent call last\):/,
  /^\s*File ".+", line \d+(?:, in .+)?$/,
  /^goroutine \d+ \[.+\]:?$/,
  /^panic: /,
  /^\s*\S+\.go:\d+(?: \+0x[0-9a-f]+)?$/,
  /^error\[E\d{4}\]: .+/, // Rust
  /^error: (?:could not compile|aborting due to|linking with|failed to run custom build)/,
  /^warning: (?:unused|variable does not need|function `|field `|value assigned|`\w+` is never)/,
  /^\s*--> \S+:\d+:\d+/,
  /^\s*\|\s*[\^-]+/,
  /\.\w+\(\d+,\d+\): error TS\d+:/,
  /^\S+:\d+:\d+ - error TS\d+:/,
  /error TS\d{4}:/,
  /^npm (?:ERR!|error) /,
  /^Exception in thread ".+" /,
  /^\s*Caused by: [\w.$]+/,
  /^\s*\.\.\. \d+ more$/,
  /^\s*from \S+:\d+:in [`'].+'$/, // Ruby
  /^\S+:\d+:in [`'].+': .+/, // Ruby
  /^\s*[\w./-]+\.\w{1,5}:\d+:in [`']/, // Ruby frame
  /^[A-Z]\w*(?:Error|Exception) \(.+\):?$/, // Rails: NoMethodError (undefined method …):
  /^Require stack:$/,
  /^Error: (?:Cannot find module|ENOENT|EACCES|EADDRINUSE|EPERM|connect E[A-Z]+|listen E[A-Z]+|spawn \S+ E[A-Z]+)\b/,
  /^thread '.+' panicked at /, // Rust
  /^note: run with `RUST_BACKTRACE=/,
  /^\s*(?:FAIL|PASS)\s+\S+\.(?:test|spec)\.\w+/, // Jest / Vitest
  /^\s*● .+ › .+/,
  /^\s{2,}(?:Expected|Received):\s+["'[{\d-]/,
  /^\s*expect\(received\)\./,
  /^ERROR: (?:Could not find a version|No matching distribution|Could not install|Failed building wheel|pip's dependency resolver)/, // pip
  /^On branch \S+$/, // git status
  /^Your branch is (?:up to date|ahead|behind)/,
  /^(?:Changes (?:not staged for commit|to be committed)|Untracked files):$/,
  /^\s*\(use "git [^"]+" to .+\)$/,
  /^\s*(?:modified|new file|deleted|renamed):\s+[\w./-]*(?:\.\w+|\/)\S*$/,
  /^(?=[0-9a-f]*\d)(?=[0-9a-f]*[a-f])[0-9a-f]{7,40} (?:\((?:HEAD|origin|tag)[^)]*\) )?\S/, // git log --oneline
  /^\s*(?:node:)?internal\/[\w/]+(?:\.js)?:\d+/,
  /^\s*\^+\s*$/,
  /^(?:Uncaught\s+(?:\(in promise\)\s+)?)?[A-Z][A-Za-z0-9]*(?:\.[A-Z][A-Za-z0-9]*)*(?:Error|Exception|Panic|Warning)(?: \[\w+\])?: .+/, // TypeError: …
  /^\s*[a-z]+(?:\.[a-z0-9_]+)+\.[A-Z]\w*(?:Error|Exception)(?::.*)?$/, // java.lang.IllegalStateException
  /^[VDIWEF]\/[\w.]+(?:\(\s*\d+\))?: /, // Android logcat
];

/** A line that is surely code on its own. */
const STATEMENT_START = [
  /^(?:export\s+)?(?:default\s+)?(?:async\s+)?function\*?\s*[\w$]*\s*\(/,
  /^(?:export\s+)?(?:const|let|var)\s+(?:[\w$]+|\{[^}]*\}|\[[^\]]*\])\s*(?::\s*[^=]+)?=/,
  /^(?:export\s+)?(?:const|let|var)\s+[\w$]+\s*;$/,
  /^(?:export\s+)?(?:default\s+)?(?:abstract\s+)?class\s+[A-Z]\w*(?:\s*<[^>]*>)?(?:\s*(?:extends|implements|:)\s*[\w.<>, ]+)?\s*[{(:]?$/,
  /^(?:export\s+)?(?:interface|enum)\s+[A-Z]\w*(?:\s+extends\s+[\w.<>, ]+)?\s*\{?$/,
  /^(?:export\s+)?type\s+[A-Z]\w*(?:<[^>]*>)?\s*=/,
  /^import\s+(?:type\s+)?(?:[\w$]+\s*,?\s*)?(?:\{[^}]*\}|\*\s+as\s+\w+)?\s*from\s+['"][^'"]+['"];?$/,
  /^import\s+['"][^'"]+['"];?$/,
  /^import\s+[\w.]+(?:\s+as\s+\w+)?(?:\s*,\s*[\w.]+(?:\s+as\s+\w+)?)*;?$/,
  /^import\s+(?:static\s+)?[\w.]+(?:\.\*)?;$/,
  /^from\s+[\w.]+\s+import\s+(?:\(|[\w*, ]+)$/,
  /^export\s+(?:\{[^}]*\}|\*)(?:\s+from\s+['"][^'"]+['"])?;?$/,
  /^module\.exports\s*=/,
  /^(?:async\s+)?def\s+\w+\s*\(.*\)\s*(?:->\s*[\w[\], .]+)?\s*:$/,
  /^class\s+\w+(?:\(.*\))?\s*:$/,
  /^(?:if|elif|while|with)\s+.+:$/,
  /^for\s+\(?\w+(?:\s*,\s*\w+)*\)?\s+in\s+.+:$/,
  /^(?:else|try|finally)\s*:$/,
  /^except(?:\s+[\w., ()]+(?:\s+as\s+\w+)?)?\s*:$/,
  /^(?:if|while|for|switch|foreach)\s*\(.*\)\s*\{?$/,
  /^\}?\s*else(?:\s+if\s*\(.*\))?\s*\{$/,
  /^(?:try|do)\s*\{$/,
  /^\}?\s*catch\s*\([^)]*\)\s*\{$/,
  /^return(?:\s+.+)?;$/,
  /^return\s+[\w$.]+(?:\(.*\)|\[.*\])$/,
  /^(?:public|private|protected|internal)\s+(?:(?:static|final|override|async|readonly|abstract|virtual)\s+)*(?:[\w<>[\],?]+\s+){1,4}\w+\s*[({=;]/,
  /^(?:public|private|protected)\s+(?:static\s+|final\s+|abstract\s+|sealed\s+|partial\s+)*(?:class|interface|enum|record|struct)\s+\w+/,
  /^(?:static\s+)?(?:void|int|char|float|double|bool|long|short|unsigned|size_t|auto|string|String)\s*\**\s*\w+\s*(?:\(|=|;|\[)/,
  /^(?:func|fn)\s+(?:\([^)]*\)\s*)?\w+\s*(?:<[^>]*>)?\s*\(/,
  /^(?:pub(?:\([\w ]+\))?\s+)?(?:async\s+)?fn\s+\w+/,
  /^(?:pub\s+)?(?:struct|enum|trait|impl)\b.*[{;]?$/,
  /^(?:let|const)\s+(?:mut\s+)?\w+(?:\s*:\s*[^=]+)?\s*=\s*.+;$/,
  /^use\s+[\w:{}, *]+;$/,
  /^package\s+[\w.]+;?$/,
  /^#include\s*[<"][^>"]+[>"]$/,
  /^#(?:define|ifndef|ifdef|endif|pragma)\b/,
  /^using\s+(?:static\s+)?[\w.]+;$/,
  /^namespace\s+[\w.]+\s*[{;]?$/,
  /^(?:val|var)\s+\w+(?:\s*:\s*[\w<>?, ]+)?\s*=\s*.+$/,
  /^fun\s+(?:<[^>]*>\s*)?[\w.]+\s*\(/,
  /^(?:@objc\s+)?(?:override\s+)?(?:private\s+|public\s+)?func\s+\w+/,
  /^(?:guard|if)\s+let\s+\w+\s*=/,
  /^@[A-Z]\w*(?:\(.*\))?$/,
  /^(?:require|require_relative)\s*\(?['"][^'"]+['"]\)?;?$/,
  /^<\?php\b/,
  /^(?:echo|print|printf|puts|p)\s+['"$].*$/,
  /^(?:console|System\.out|fmt|std|Console|log|logger)\.[\w.]+\s*\(.*\)\s*;?$/,
  /^(?:(?:self|this)\.|@)[\w$]+(?:\.[\w$]+)*(?:\s*[+\-*/%]?=\s*\S|\(|\.\w)/,
  /^export\s+default\s+[\w$.]+;?$/,
  /^"[^"\n]+"\s*:\s*(?:"[^"]*"|-?\d[\d.]*|true|false|null|\{|\[)\s*,?$/, // a JSON key line
  /^\$[\w]+\s*=\s*.+;$/, // PHP
  /^\$[A-Za-z_]\w*\s*=\s*\S.*(?:\||\(|\$)/, // PowerShell: $services = Get-Service | …
  /^(?:sealed\s+|abstract\s+)?trait\s+[A-Z]\w*/, // Scala / Rust
  /^case\s+(?:class|object)\s+[A-Z]\w*/, // Scala
  /^def\s+\w+\s*(?:\[[^\]]*\])?\(.*\)\s*(?::\s*[\w[\], ]+)?\s*=/, // Scala
  /^[a-z]\w*'?\s*::\s*.+->.+$/, // Haskell type signature
  /^library\(\w+\)$|^require\(\w+\)$/, // R
  /^[\w.]+\s*<-\s*(?:[\w.]+\(|function\b|-?\d|["'[{])/, // R assignment
  /^(?:<{7}|>{7}) \S+$/, // merge conflict markers
  /^if\s+__name__\s*==\s*['"]__main__['"]\s*:/,
  /^SELECT\s+(?:DISTINCT\s+)?[\w*."`()]+(?:\s+AS\s+\w+)?(?:\s*,\s*[\w*."`()]+(?:\s+AS\s+\w+)?)*(?:\s+FROM\s+\w+.*|,)?$/,
  /^(?:INSERT\s+INTO\s+\w+|UPDATE\s+[\w.]+\s+SET\s|DELETE\s+FROM\s+\w+|CREATE\s+(?:OR\s+REPLACE\s+)?(?:UNIQUE\s+)?(?:TABLE|INDEX|VIEW|DATABASE|FUNCTION|TRIGGER|SCHEMA|EXTENSION|TYPE)\s+[\w."]+|ALTER\s+TABLE\s+\w+|DROP\s+(?:TABLE|INDEX|VIEW|DATABASE)\s+|WITH\s+\w+\s+AS\s*\(|TRUNCATE\s+(?:TABLE\s+)?\w+|GRANT\s+\w+|BEGIN;|COMMIT;)/,
  /^(?:select\s+(?:\*|[\w.]+(?:\s*,\s*[\w.()*]+)+)\s+from\s+\w+|insert\s+into\s+\w+\s*(?:\([^)]*\))?\s*values\b|update\s+\w+\s+set\s+\w+\s*=|delete\s+from\s+\w+\s+where\b|create\s+table\s+\w+\s*\()/,
  /^(?:FROM|RUN|CMD|COPY|ADD|WORKDIR|ENV|EXPOSE|ENTRYPOINT|ARG|LABEL|USER|VOLUME|HEALTHCHECK)\s+\S/, // Dockerfile
  /^<!DOCTYPE\s+html/i,
  /^<\/?[a-z][\w-]*(?:\s+[\w:@.-]+(?:=(?:"[^"]*"|'[^']*'|[^\s>"']+))?)*\s*\/?>/, // a tag at the line's start
  /^[\w.#:\[\]="' *>+~-]*[.#][\w-]+[\w.#:\[\]="' *>+~-]*\s*\{\s*$/, // CSS selector {
  /^(?:html|body|div|span|a|p|ul|li|h[1-6]|button|input|img|table|nav|header|footer|main|section)(?:(?:\s*[,>+~]\s*|\s+)[\w.#-]+)*\s*\{\s*$/,
  /^@(?:media|import|keyframes|font-face|tailwind|apply|layer|supports)\b/,
  /^--?[a-z][\w-]*\s*:\s*[^\s;][^;]*;$/, // CSS property / custom property
  /^[a-z-]+\s*:\s*[^\s;:$€£¥][^;:$€£¥]*;$/, // CSS property with ;
  /^[A-Z][A-Z0-9_]{2,}=\S*$/, // .env
  /^\[\[?[\w.-]+\]\]?$/, // TOML / INI section
  /^diff --git /,
  /^@@ -\d+(?:,\d+)? \+\d+(?:,\d+)? @@/,
  /^(?:---|\+\+\+) (?:a|b)\//,
  /^\.PHONY:/,
  /^#!\/(?:usr\/)?bin\//,
  /^type\s+\w+\s+(?:struct|interface)\s*\{$/, // Go
  /^(?:data\s+|sealed\s+|open\s+|abstract\s+)?class\s+\w+\s*\((?:\s*(?:val|var)\s+\w+\s*:\s*[\w<>?]+(?:\s*=\s*[^,)\s](?:[^,)]*[^,)\s])?)?\s*(?:,|(?=\))))+\)/, // Kotlin
  /^(?:class|module)\s+[A-Z][\w:]*(?:\s*<\s*[A-Z][\w:]*)?$/, // Ruby
  /^[\w.#:\[\]="' *>+~,-]+\{\s*[\w-]+\s*:[^{}]+\}(?:[\w.#:@\[\]="' *>+~,()-]*\{[^{}]*\})*\s*\}?$/, // one-line or minified CSS
  /^(?:for|while)\s+.+;\s*do$|^if\s+\[\[?\s.+\]\]?;\s*then$/, // shell control
  /^(?:for\s+\w+\s+in\s+.+|while\s+.+);\s*do\s+.+;\s*done$|^if\s+.+;\s*then\s+.+;\s*fi$/, // one-line shell loop
  /^(?:query|mutation|subscription|fragment)\s+\w+.*\{$/, // GraphQL
  /^select\s+[\w.]+\s+from\s+\w+\s+(?:where|order\s+by|group\s+by|limit|join|inner\s+join|left\s+join)\b/,
  /\[[^\]]*\bfor\s+\w+(?:\s*,\s*\w+)*\s+in\s+[^\]]+\]/, // list comprehension
];

/**
 * Lines that are code only next to other code (a lone "return home" or "end" is English): counted as statements when
 * the selection has more than one line.
 */
const CONTEXT_START = [
  /^return\b.*/,
  /^(?:end|fi|done|esac|then|else|end\)|pass|break|continue|nil|None)$/,
  /^(?:raise|throw)\s+(?:new\s+)?[\w.]+(?:\(.*\))?;?$/,
  /^yield\s+[\w.]+$/,
  /^(?:has_many|has_one|belongs_to|validates|validate|before_action|after_action|attr_accessor|attr_reader|attr_writer|resources|resource|scope|delegate)\s+:\w.*/,
  /^(?:def)\s+[\w?!.]+(?:\(.*\))?$/,
  /^(?:puts|print|p|pp|println|echo)\s+\S.*/,
  /\bdo(?:\s*\|[^|]*\|)?$/,
  /^(?:FROM|WHERE|LEFT(?:\s+OUTER)?\s+JOIN|RIGHT\s+JOIN|INNER\s+JOIN|FULL\s+JOIN|JOIN|GROUP\s+BY|ORDER\s+BY|HAVING|LIMIT|OFFSET|ON|AND|OR|VALUES|SET|RETURNING|UNION(?:\s+ALL)?)\b.*/,
  /^[\w"]+\s+(?:SERIAL|BIGSERIAL|INTEGER|INT|BIGINT|SMALLINT|TEXT|VARCHAR(?:\(\d+\))?|CHAR(?:\(\d+\))?|BOOLEAN|BOOL|TIMESTAMP(?:TZ)?|DATE|TIME|UUID|JSONB?|NUMERIC(?:\([\d, ]+\))?|DECIMAL(?:\([\d, ]+\))?|REAL|FLOAT|DOUBLE)\b.*/,
  /^[a-z_]+\s+(?:serial|bigserial|integer|int|bigint|text|varchar(?:\(\d+\))?|boolean|bool|timestamp(?:tz)?|date|uuid|jsonb?|numeric|decimal|real)\b[^.!?]*,$/,
  /^(?:PRIMARY|FOREIGN)\s+KEY\b.*/,
  /^@[a-z_][\w.]*(?:\(.*\))?$/, // Python decorator
  /^[a-z_]\w*\s*:\s*(?:int|str|float|bool|bytes|list|dict|set|tuple|Optional|List|Dict|Set|Tuple|Any|Decimal|datetime)(?:\[[^\]]*\])?(?:\s*\|\s*None)?(?:\s*=\s*.+)?$/, // typed field
  /^[A-Z]\w*\s+[\w.*[\]]+\s+`\w+:"[^"]*"`$/, // Go struct field with a tag
  /^[A-Za-z]\w*\s+(?:(?:\*|\[\])?(?:int|int64|int32|uint|string|bool|float64|float32|byte|rune|error|time\.Time)|(?:\*|\[\])[A-Z]\w*)$/, // Go field
  /^(?:set\s+-[euxo]+(?:\s+\w+)?|exit\s+\d+|local\s+\w+=.*|elif\s+\[.*|while\s+.+;\s*do)$/,
];

/** Shell commands: a known tool, then arguments that read like arguments (judged in shellLine). */
const SHELL_TOOLS = /^(?:\$\s+|>\s+|PS [A-Z]:\\[^>]*>\s*)?(?:sudo\s+)?(npm|npx|yarn|pnpm|bun|node|deno|git|gh|cd|ls|ll|cat|less|grep|rg|find|sed|awk|curl|wget|pip3?|python3?|pipx|poetry|uv|conda|ruby|gem|bundle|rails|rake|go|cargo|rustc|rustup|java|javac|mvn|gradle|dotnet|docker|docker-compose|podman|kubectl|helm|terraform|aws|gcloud|az|brew|apt|apt-get|yum|dnf|pacman|choco|winget|scoop|mkdir|rmdir|rm|cp|mv|touch|chmod|chown|ln|tar|zip|unzip|ssh|scp|rsync|export|source|echo|printf|make|cmake|gcc|g\+\+|clang|psql|mysql|sqlite3|redis-cli|mongosh|ps|kill|pkill|top|htop|lsof|netstat|ping|dig|nslookup|tail|head|wc|sort|uniq|xargs|tee|which|whoami|env|set|alias|history|code|open|xcode-select|swift|kotlinc|php|composer|artisan|flutter|dart|vercel|netlify|firebase|supabase|prisma|eslint|prettier|tsc|jest|vitest|pytest|ffmpeg|jq|systemctl|journalctl|launchctl|defaults|powershell|pwsh|Get-\w+|Set-\w+|New-\w+|Remove-\w+|Invoke-\w+)(?=\s|$)/;

function stripInlineCode(line: string): string {
  return line.replace(/`[^`\n]+`/g, ' code ');
}

/** Whole words standing alone (a word inside an identifier like user_is_admin doesn't count). */
function words(line: string): string[] {
  return line
    .split(/\s+/)
    .map((token) => token.replace(/^[("'*_]+|[)"'*_,.;:!?]+$/g, ''))
    .filter((token) => /^[A-Za-z][A-Za-z']*$/.test(token));
}

function glueCount(ws: string[]): number {
  return ws.filter((w) => FUNCTION_WORDS.has(w.toLowerCase())).length;
}

/** A line that reads as part of a sentence: several plain words, many of them English glue, few code symbols. */
function sentenceLike(line: string): boolean {
  const plain = stripInlineCode(line);
  const ws = words(plain);
  if (ws.length < 4) return false;
  const glue = glueCount(ws);
  const symbols = (plain.match(/[{}()[\];=<>|&$#@\\^~*]/g) ?? []).length;
  if (symbols / plain.length > 0.06) return false;
  return glue >= 2 || (ws.length >= 6 && /[.!?,]$/.test(plain.trim()));
}

/** A shell command line: a known tool whose arguments aren't an English clause ("git push failed for me"). */
function shellLine(line: string): boolean {
  const m = SHELL_TOOLS.exec(line);
  if (!m) return false;
  const rest = line.slice(m[0].length).trim();
  if (/[A-Za-z][.!?]$/.test(line) && !/\.\w{1,6}$/.test(line)) return false;
  // Quoted arguments (a commit message) are data, not the sentence; the first argument may be a subcommand ("get").
  const unquoted = rest.replace(/"[^"]*"|'[^']*'/g, ' ');
  const ws = words(unquoted);
  if (glueCount(ws.slice(1)) > 0 || (ws[0] && ws[0] !== rest.split(/\s+/)[0] && glueCount([ws[0]]) > 0)) return false;
  if (ws.length > 6) return false;
  // A tool whose name is no English word (kubectl, npm, systemctl) needs nothing more.
  if (!ENGLISH_TOOLS.test(m[1]!)) return true;
  return /(?:^|\s)-{1,2}[\w-]|[/~.]\w|\w[@:=]\w|[|&>]|\$\w|^\s*$/.test(rest) || /^(?:install|i|add|run|ci|init|build|test|start|clone|commit|push|pull|checkout|switch|status|log|diff|fetch|merge|rebase|stash|branch|up|down|exec|apply|get|ps|logs|create|remove|uninstall|update|upgrade|mod|vet|fmt)\b/.test(rest);
}

/** Shell tools whose names are also English words: these need argument-shaped text after them. */
const ENGLISH_TOOLS = /^(?:cd|ls|ll|cat|less|find|go|make|open|set|history|code|sort|top|head|tail|touch|kill|which|source|export|env|alias|swift|dart|bundle|defaults|tee|ping|dig|echo|printf|ps|ln|cp|mv|rm|apt|az|uv|gem|node|deno|ruby|java|php|tar|zip|ssh|helm|brew|pip|pip3|python|python3|poetry|conda|rake|rails|uniq|wc|xargs|htop|jest|Get-\w+|Set-\w+|New-\w+|Remove-\w+|Invoke-\w+)$/;

/** Code-shaped pieces inside one line (each adds weight; none is enough alone). */
function syntaxScore(line: string): number {
  let score = 0;
  if (/[;{]\s*$/.test(line) || /^\s*[}\])]+[;,)]*\s*$/.test(line)) score += 2;
  if (/(?:=>|===|!==|==|!=|&&|\|\||->|<-|::|:=|\+=|-=|\*=|\/=|\+\+|\?\?|\?\.|<<=|>>=|\*\*|%>%|\|>)/.test(line)) score += 1;
  if (/[\w$\])}]\s*\.\s*[A-Za-z_$][\w$]*\s*\(|[\w$\])]:[A-Za-z_$][\w$]*\(/.test(line)) score += 1; // obj.method( or obj:method(
  if (/\b[A-Za-z_$][\w$]*\([^()]*\)/.test(line) && !/^[A-Z][a-z]+ \(/.test(line)) score += 1; // call(
  if (/^[\w$.[\]'"]+\s*[+\-*/%|&^]?=\s*[^=\s]/.test(line)) score += 1; // assignment
  if (/[\w)\]]\[[\w'"$.-]+\]/.test(line)) score += 1; // index
  if (/^\s*(?:\/\/|\/\*|\*\/|#!)/.test(line)) score += 1; // comment
  if (/\{[^{}]*\}/.test(line) && /[:=;,]/.test(line)) score += 1;
  if (/<\/[a-z][\w-]*>/.test(line)) score += 2; // closing tag
  if (/\b[a-z]+_[a-z_]+\b|\b[a-z]+[A-Z][a-zA-Z]+\b/.test(line)) score += 1; // snake_case / camelCase identifier
  if (/[\w)\]]\.\w+[!?]?\s*(?:do\b|\{\s*\|?)/.test(line)) score += 2; // Ruby block: 5.times { … }, list.each do |x|
  return score;
}

function strongLine(line: string): boolean {
  const t = squash(line.trim());
  return STATEMENT_START.some((re) => re.test(t)) || shellLine(t);
}

/**
 * Every run of whitespace after the line's first non-space character as one space; the leading indent is kept (a Jest
 * "  Expected:" line is told apart by it). The line patterns read `\s+` and `\s*` side by side, so a line padded with
 * long runs of spaces or tabs could make them backtrack for seconds (Security FIX-402h); squashed, the same patterns
 * match the same lines in linear-ish time. A leading run meets only one quantifier (`^\s*`, `^\s{2,}`), so it stays.
 */
function squash(line: string): string {
  return line.replace(/(\S)\s+/g, '$1 ');
}

/**
 * Copied with line numbers: "1 import x" or "12. foo()" on nearly every line, or (from some web viewers) each number on
 * its own line between the code lines. Drop them when they count up.
 */
function withoutLineNumbers(lines: string[]): string[] {
  if (lines.length < 3) return lines;
  const bare = lines.filter((l) => /^\s*\d{1,4}\s*$/.test(l)).map(Number);
  if (bare.length / lines.length >= 0.4 && bare.every((n, i) => i === 0 || n > bare[i - 1]!)) return lines.filter((l) => !/^\s*\d{1,4}\s*$/.test(l));
  const numbered = lines.map((l) => /^\s*(\d{1,4})(?:[\s.:|)]\s?(.*))?$/.exec(l));
  const hits = numbered.filter(Boolean) as RegExpExecArray[];
  if (hits.length / lines.length < 0.8) return lines;
  const nums = hits.map((m) => Number(m[1]));
  const ordered = nums.every((n, i) => i === 0 || n > nums[i - 1]!);
  if (!ordered) return lines;
  return numbered.map((m, i) => (m ? m[2] ?? '' : lines[i]!)).filter((l) => l.trim() && !/^\s*\d{1,4}\s*$/.test(l));
}

function isJsonData(text: string): boolean {
  if (!/^[[{]/.test(text) || !/[\]}]$/.test(text)) return false;
  try {
    const value: unknown = JSON.parse(text);
    if (Array.isArray(value)) return value.length >= 2 || (value.length === 1 && typeof value[0] === 'object');
    return value !== null && typeof value === 'object' && Object.keys(value).length >= 1;
  } catch {
    return false;
  }
}

/** YAML: key lines with real nesting (an indented block or a "- " list under a key), not "Name: Jane" prose. */
function yamlLike(lines: string[]): boolean {
  if (lines.length < 3) return false;
  const keyLine = /^(\s*)(?:-\s+)?["']?[\w.$/-]+["']?:(?:\s+.+|\s*)$/;
  const listLine = /^\s*-\s+\S/;
  let keys = 0;
  let nested = false;
  let prose = 0;
  let prevIndent = -1;
  let prevOpensBlock = false;
  for (const line of lines) {
    const m = keyLine.exec(line);
    const indent = /^\s*/.exec(line)![0].length;
    if (m) {
      keys++;
      const key = line.trim().replace(/^-\s+/, '').split(':')[0]!;
      if (/^[A-Z][a-z]+(?: [A-Za-z]+)+$/.test(key) || / /.test(key)) prose++;
      const value = line.slice(line.indexOf(':') + 1).trim();
      if (value && sentenceLike(value)) prose++;
    } else if (!listLine.test(line) && !/^\s*#/.test(line)) {
      prose++;
    }
    if (prevOpensBlock && indent > prevIndent) nested = true;
    prevOpensBlock = Boolean(m) && /:\s*$/.test(line);
    prevIndent = indent;
  }
  return nested && keys >= 2 && prose === 0;
}

/** TOML / INI: a [section] and key = value lines. */
function tomlLike(lines: string[]): boolean {
  const sections = lines.filter((l) => /^\s*\[\[?[\w.-]+\]\]?\s*$/.test(l)).length;
  const pairs = lines.filter((l) => /^\s*[\w.-]+\s*=\s*(?:".*"|'.*'|\d[\w.:-]*|true|false|\[.*\]?|\{.*\}?)\s*(?:#.*)?$/.test(l)).length;
  return sections >= 1 && pairs >= 1 && sections + pairs + lines.filter((l) => /^\s*#/.test(l)).length === lines.length;
}

function singleToken(text: string): CodeVerdict | null {
  if (/\s/.test(text)) return null;
  if (/^(?:https?:\/\/|www\.|ftp:\/\/)\S+$/i.test(text) || /^[\w-]+(?:\.[\w-]+)+(?::\d+)?\/\S*$/.test(text)) return no('url');
  if (/^[\w.+-]+@[\w-]+(?:\.[\w-]+)+$/.test(text)) return no('email');
  if (/^[$€£¥]?[\d.,:/%+-]+[a-zA-Z%]{0,3}$/.test(text)) return no('number');
  if (/^v?\d+(?:\.\d+)+(?:[-+][\w.]+)?$/.test(text)) return no('version');
  if (/^(?:[A-Za-z]:)?[~.]?(?:[\\/][\w .@()-]+)+[\\/]?$/.test(text) || /^[\w.@-]+(?:[\\/][\w.@-]+)+$/.test(text)) return no('path');
  if (/^[A-Za-z_$][\w$]*$/.test(text)) return no('identifier');
  if (/^#[\w-]+$|^@[\w.-]+$/.test(text)) return no('tag');
  return null;
}

/**
 * A Markdown fence line (``` or ~~~ and an optional language), later a line starting with a fence, and something that
 * isn't blank between them. Line by line, so linear in the selection's length (Security SHOULD-402d: a lazy regex over
 * the whole text was quadratic on an unclosed fence).
 */
function fencedBlock(text: string): boolean {
  let open = false;
  let filled = false;
  for (const line of text.split('\n')) {
    if (!open) {
      open = /^(?:```|~~~)[\w+.#-]*[ \t]*$/.test(line);
      filled = false;
    } else if (/^(?:```|~~~)/.test(line) && filled) {
      return true;
    } else if (/\S/.test(line)) {
      filled = true;
    }
  }
  return false;
}

/**
 * The verdict. Order: size limits; a fenced block; stack traces and tool errors; JSON; config shapes; then line by line.
 */
export function detectCode(input: string): CodeVerdict {
  const text = input.replace(/\r\n?/g, '\n').replace(/\u00a0/g, ' ').trim();
  if (text.length < 4) return no('too-short');
  if (text.length > MAX_CHARS) return no('too-long');

  if (fencedBlock(text)) return yes('fenced-block');

  const token = singleToken(text);
  if (token) return token;

  let lines = text.split('\n').map((l) => l.trimEnd()).filter((l) => l.length > 0);
  lines = withoutLineNumbers(lines);
  if (lines.length === 0) return no('empty');

  // A line longer than LONG_LINE is judged only as JSON or minified code, never by the line patterns below: they cost
  // too much on a huge line, and a paragraph with no line breaks is prose.
  if (lines.some((l) => l.length > LONG_LINE)) {
    if (isJsonData(text)) return yes('json');
    return lines.filter((l) => l.length > LONG_LINE).every(minifiedLine) ? yes('minified') : no('long-line');
  }

  // An interactive session (Python's >>> and ..., IPython's In [1]:): the prompted lines are the code, the rest output.
  const prompted = lines.filter((l) => /^(?:>>>|\.\.\.)(?: |$)|^In \[\d+\]: /.test(l));
  if (prompted.some((l) => !l.startsWith('...')) && prompted.length / lines.length >= 0.3) {
    return detectCode(prompted.map((l) => l.replace(/^(?:>>>|\.\.\.) ?|^In \[\d+\]: /, '')).join('\n')).code ? yes('session') : no('quoted-prose');
  }

  // Compiler and linter output: a file with a line (and column) number, then error, warning or a message.
  if (lines.some((l) => /^\S+\.\w{1,6}(?:\(\d+,\d+\)|:\d+(?::\d+)?)(?::|\s+-)\s*(?:(?:fatal\s+)?error|warning|note)\b/.test(l.trim()) || /^\.{0,2}\/?[\w./-]+\.\w{1,6}:\d+:\d+: \S/.test(l.trim()))) {
    return yes('compiler-output');
  }

  const traceLines = lines.filter((l) => TRACE_LINE.some((re) => re.test(squash(l)))).length;
  if (traceLines >= 2 && traceLines / lines.length >= 0.4) return yes('stack-trace');
  if (lines.length === 1 && traceLines === 1 && !sentenceLike(lines[0]!.replace(/^[^:]+:/, ''))) return yes('error-line');
  if (lines.length <= 3 && traceLines >= 1 && /^(?:Traceback|panic: |goroutine |npm (?:ERR!|error) |Exception in thread)/m.test(text)) return yes('error-output');

  if (isJsonData(text)) return yes('json');
  if (yamlLike(lines)) return yes('yaml');
  if (tomlLike(lines)) return yes('toml');

  // Diffs: hunk headers, or every line marked + or - (both present) with code once the marks are gone.
  if (/^@@ -\d+(?:,\d+)? \+\d+(?:,\d+)? @@/m.test(text) || /^diff --git /m.test(text)) return yes('diff');
  if (lines.length >= 2 && lines.every((l) => /^[+-](?:[ \t]|$)/.test(l)) && lines.some((l) => l[0] === '+') && lines.some((l) => l[0] === '-')) {
    return detectCode(lines.map((l) => l.slice(1)).join('\n')).code ? yes('diff') : no('marked-prose');
  }

  if (lines.length === 1) {
    const one = oneLine(squash(lines[0]!.trim()));
    if (one) return one;
  }

  let strong = 0;
  let codeish = 0;
  let prose = 0;
  let weight = 0;
  for (const raw of lines) {
    const line = squash(raw.trim());
    const score = syntaxScore(line);
    if (strongLine(line)) {
      strong++;
      codeish++;
      weight += 3 + score;
    } else if (sentenceLike(line)) {
      prose++;
    } else if (lines.length > 1 && CONTEXT_START.some((re) => re.test(line))) {
      strong++;
      codeish++;
      weight += 3 + score;
    } else if (score >= 2 || (score >= 1 && /^\s/.test(raw))) {
      codeish++;
      weight += score;
    } else if (/^[-*+]\s|^\d+[.)]\s|^#{1,6}\s|^>\s|^\|/.test(line)) {
      prose++; // markdown list, heading, quote or table row
    }
  }

  const n = lines.length;
  if (n === 1) {
    if (prose) return no('sentence');
    if (strong) return yes('statement');
    return no('one-line-not-code');
  }
  if (prose / n > 0.34) return no('mostly-prose');
  if (strong === 0 && codeish / n < 0.75) return no('no-statement');
  if (codeish / n >= 0.6 && weight >= 6) return yes('code-lines');
  if (strong >= 2 && codeish / n >= 0.5 && prose <= 1) return yes('statements');
  if (strong >= 1 && weight >= 7 && prose === 0 && codeish / n >= 0.5) return yes('statement-with-label');
  return no('weak');
}

/** One line with no statement keyword: an expression or minified code. Null means judge it as a statement. */
function oneLine(line: string): CodeVerdict | null {
  // A regex alone is not code (lead D3 on ledger 655): /…/flags, ^…$ dense with escapes, classes and quantifiers, or an
  // unanchored pattern with an escape class, a quantifier and a group or class and no words of prose. Inside real code
  // lines a regex still counts through the normal scoring.
  if (regexAlone(line)) return no('regex');
  if (strongLine(line)) return null;
  // A Python, Ruby or Java error line: a compound class name (ValueError, NoMethodError) and its message.
  if (/^(?:Uncaught\s+)?(?:[a-z]+\.)*[A-Z][a-z]+(?:[A-Z][a-z0-9]*)*(?:Error|Exception)(?: \[\w+\])?:\s+\S/.test(line)) return yes('error-line');
  if (/^Error response from daemon: /.test(line)) return yes('error-line'); // Docker
  const plain = stripInlineCode(line);
  if (sentenceLike(line)) return no('sentence');
  // Words inside string literals are data: print(f"{name} is {age} years old") has no English around it.
  const glueOutside = glueCount(words(plain.replace(/(?:^|[^\w])[fbr]?"[^"]*"|(?:^|[^\w])[fbr]?'[^']*'/g, ' ')));
  const score = syntaxScore(line);
  // A trailing ; or { alone ("price: $5;") is not enough: something else on the line must be code too.
  const core = syntaxScore(line.replace(/[;{]\s*$/, ''));
  if (glueOutside === 0 && score >= 2 && core >= 1) return yes('expression');
  if (glueOutside <= 1 && score >= 3 && core >= 1) return yes('expression');
  // obj.method(...) or call(...) as the whole line, no space before the bracket.
  if (glueOutside === 0 && /^[A-Za-z_$][\w$.]*\(.*\)[;,]?$/.test(line)) return yes('call');
  // x += 1, i++, count--.
  if (/^[\w$.[\]]+\s*(?:\+\+|--|[+\-*/%]=\s*\S.*);?$/.test(line)) return yes('update');
  if (minifiedLine(line)) return yes('minified');
  return no('one-line-not-code');
}

function regexAlone(line: string): boolean {
  if (/^\/(?:\\.|[^/\\\n])+\/[dgimsuyv]*$/.test(line) && /[\\[\](){}+*?|^$]/.test(line.slice(1, -1))) return true;
  if (/^\^.*\$$/.test(line) && (line.match(/[\\[\](){}+*?|]/g) ?? []).length >= 3) return true;
  return glueCount(words(line)) === 0 && /\\[dwsbDWSB]/.test(line) && /[+*?]|\{\d/.test(line) && /[[(]/.test(line) && !/\s\w+\s\w+\s/.test(line);
}

/** Minified code: long, dense with ; { } and almost no spaces. Linear in the line's length. */
function minifiedLine(line: string): boolean {
  return line.length >= 80 && (line.match(/[;{}]/g) ?? []).length / line.length > 0.03 && (line.match(/\s/g) ?? []).length / line.length < 0.08;
}
