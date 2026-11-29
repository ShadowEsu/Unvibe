// QA only (real-device-test.yml, d5=anywhere-av / d5=auto-defender, Windows): runs the D5 harness and, every 2 minutes
// while it runs, uploads its text files (progress, report, read lists) and a machine-load log as artifact
// unvibe-windows-av-snap-<nn>. Runs 46236799620 (anywhere-av, windows-11-arm) and 44982193648 (auto-defender) lost
// their runner inside the walk and left no log or artifact; the last snapshot says how far the walk got and how loaded
// the machine was. A JavaScript action, because only actions get the artifact service's token; the harness itself never
// gets it (stripped from its environment below).
// av-load.txt, every 15 s: whole-machine CPU % (os.cpus deltas), free memory, and from `tasklist /V` the count and
// memory of powershell.exe, csc.exe, Unvibe.exe, MsMpEng.exe and chrome.exe, plus MsMpEng's CPU time.
// Env (from the step): SHOTS_DIR, UNVIBE_OS, NETLOG_DIR and the harness's own; RUNNER_TEMP/av-art holds
// @actions/artifact, RUNNER_TEMP/pw the harness.
import { execFile, spawn } from 'node:child_process';
import { appendFileSync, copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const temp = process.env.RUNNER_TEMP;
const shots = process.env.SHOTS_DIR;
const loadLog = path.join(shots, 'av-load.txt');
mkdirSync(shots, { recursive: true });

const { DefaultArtifactClient } = await import(
  pathToFileURL(path.join(temp, 'av-art', 'node_modules', '@actions', 'artifact', 'lib', 'artifact.js')).href
);
const client = new DefaultArtifactClient();

const cpuTimes = () => {
  let idle = 0;
  let total = 0;
  for (const c of os.cpus()) {
    for (const v of Object.values(c.times)) total += v;
    idle += c.times.idle;
  }
  return { idle, total };
};
let prev = cpuTimes();
const tasklist = () =>
  new Promise((resolve) =>
    execFile('tasklist', ['/V', '/FO', 'CSV', '/NH'], { timeout: 12000, windowsHide: true, maxBuffer: 16 << 20 }, (e, out) =>
      resolve(e ? `ERROR ${e.message}` : String(out)),
    ),
  );
let sampling = false;
async function sample() {
  if (sampling) return;
  sampling = true;
  const now = cpuTimes();
  const busy = 100 - (100 * (now.idle - prev.idle)) / Math.max(1, now.total - prev.total);
  prev = now;
  const out = await tasklist();
  // Image Name, PID, Session Name, Session#, Mem Usage, Status, User Name, CPU Time, Window Title
  const rows = out
    .split(/\r?\n/)
    .map((l) => [...l.matchAll(/"([^"]*)"/g)].map((m) => m[1]))
    .filter((r) => r.length >= 8);
  const of = (name) => rows.filter((r) => r[0].toLowerCase() === name);
  const mb = (r) => Number(r[4].replace(/\D/g, '')) / 1024;
  const parts = ['powershell.exe', 'csc.exe', 'unvibe.exe', 'msmpeng.exe', 'chrome.exe'].map((n) => {
    const rs = of(n);
    return `${n} ${rs.length} ${Math.round(rs.reduce((s, r) => s + mb(r), 0))} MB`;
  });
  const mp = of('msmpeng.exe')[0];
  const tail = out.startsWith('ERROR') ? `; tasklist: ${out.slice(0, 120)}` : mp ? `; MsMpEng CPU time ${mp[7]}` : '';
  appendFileSync(
    loadLog,
    `${new Date().toISOString()} cpu ${busy.toFixed(0)}% free ${Math.round(os.freemem() / 1048576)} MB; ${parts.join(', ')}${tail}\n`,
  );
  sampling = false;
}

let n = 0;
let uploading = false;
// The screen (JPEG) and every titled window with its process, taken with each snapshot: run 46258943734 lost its
// runner about 20 s into the first Chrome selection with the machine idle (CPU 40 %, 11 GB free), so what was on screen
// then is the next question (a console window sits on the windows-11-arm desktop).
const SCREEN_PS = [
  'Add-Type -AssemblyName System.Windows.Forms, System.Drawing',
  "Add-Type -MemberDefinition '[DllImport(\"user32.dll\")] public static extern bool SetProcessDPIAware();' -Name D -Namespace QaSnap",
  '[void][QaSnap.D]::SetProcessDPIAware()',
  '$b = [System.Windows.Forms.SystemInformation]::VirtualScreen',
  '$bmp = New-Object System.Drawing.Bitmap $b.Width, $b.Height',
  '$g = [System.Drawing.Graphics]::FromImage($bmp); $g.CopyFromScreen($b.Left, $b.Top, 0, 0, $bmp.Size)',
  '$bmp.Save($env:QA_SNAP_JPG, [System.Drawing.Imaging.ImageFormat]::Jpeg)',
  "Get-Process | Where-Object { $_.MainWindowTitle } | ForEach-Object { \"$($_.ProcessName)#$($_.Id) `\"$($_.MainWindowTitle)`\"\" } | Set-Content -Path $env:QA_SNAP_WINS -Encoding utf8",
].join('; ');
const screen = (dir) =>
  new Promise((resolve) =>
    execFile(
      'powershell',
      ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', SCREEN_PS],
      { timeout: 20000, windowsHide: true, env: { ...process.env, QA_SNAP_JPG: path.join(dir, 'screen.jpg'), QA_SNAP_WINS: path.join(dir, 'windows.txt') } },
      (e) => resolve(e ? e.message.slice(0, 200) : ''),
    ),
  );
async function snapshot() {
  if (uploading) return;
  uploading = true;
  n += 1;
  const name = `unvibe-windows-av-snap-${String(n).padStart(2, '0')}`;
  const dir = path.join(temp, name);
  mkdirSync(dir, { recursive: true });
  for (const f of readdirSync(shots)) if (f.endsWith('.txt')) copyFileSync(path.join(shots, f), path.join(dir, f));
  const shotErr = await screen(dir);
  if (shotErr) appendFileSync(path.join(dir, 'windows.txt'), `screen or window list failed: ${shotErr}\n`);
  try {
    const files = readdirSync(dir).map((f) => path.join(dir, f));
    if (files.length) {
      await client.uploadArtifact(name, files, dir, { retentionDays: 14 });
      console.log(`${new Date().toISOString()} snapshot ${name}: ${files.length} file(s) uploaded`);
    }
  } catch (e) {
    console.log(`${new Date().toISOString()} snapshot ${name}: upload failed: ${e.message}`);
  }
  uploading = false;
}

// The harness gets the step's environment without the runner's service tokens.
const env = { ...process.env };
for (const k of Object.keys(env)) if (/^ACTIONS_(RUNTIME_TOKEN|RESULTS_URL|ID_TOKEN_REQUEST_|CACHE_URL)/.test(k)) delete env[k];
const child = spawn('node', ['d5-button.mjs'], { cwd: path.join(temp, 'pw'), stdio: 'inherit', env });
const sampler = setInterval(() => void sample(), 15000);
const snapper = setInterval(() => void snapshot(), 45000);
const code = await new Promise((resolve) => {
  child.on('error', (e) => {
    console.log(`the harness did not start: ${e.message}`);
    resolve(1);
  });
  child.on('exit', (c, sig) => resolve(c ?? (sig ? 1 : 0)));
});
clearInterval(sampler);
clearInterval(snapper);
// As the bash walk step does: the raw net log never outlives the walk, and the report goes into the job log.
rmSync(process.env.NETLOG_DIR, { recursive: true, force: true });
const report = path.join(shots, `report-d5-${process.env.UNVIBE_OS}.txt`);
if (existsSync(report)) console.log(readFileSync(report, 'utf8'));
process.exitCode = code;
