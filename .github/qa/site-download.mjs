// QA (qa-first-open.yml): the site's own one-click download, in the real Google Chrome on this runner's OS, the way a
// visitor gets Unvibe (Show HN, unvibe-pm Fri 6 Nov). Opens the home page, says No thanks to analytics, presses the
// first visible "Download" button (#228's DownloadCta: picks the file from the OS, Chrome's architecture hint and the
// WebGL renderer), and records:
//   the pick and the browser hints behind it; the file that downloads (name, URL, size, sha256 vs the release's
//   SHA256SUMS); the thank-you page (/beta?dl=<key>#thanks) and the first-open steps it shows for this OS.
// Env: SITE (http://127.0.0.1:3000 for a local build of a PR, or https://unvibe.site), OUT, EXPECT (mac-arm |
// mac-intel | windows); the release is the one the site's file names. Writes OUT/site-report.txt, OUT/pick.json, OUT/dl-file.txt (the saved
// file's path, for the install row) and pictures. No analytics: ?notrack=1, and the site sends nothing from
// automated browsers. Exit 1 on any FAIL.
import { chromium } from "playwright";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync, appendFileSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

const { SITE, OUT, EXPECT } = process.env;
// The file each pick should start; the release version is read from the file the site hands out (0.1.49 today).
const files = { "mac-arm": "-mac-arm64.dmg", "mac-intel": "-mac-x64.dmg", windows: "-win-x64-portable.exe" };
// The other Mac build's link on the card: the GitHub file (as at #228's head) or, since #235 (7 Nov), the counted
// first-party redirect /download/<file>.
const other = {
  "mac-arm": ['a[href$="-mac-x64.dmg"]:visible', 'a[href*="/download/mac-intel"]:visible'],
  "mac-intel": ['a[href$="-mac-arm64.dmg"]:visible', 'a[href$="/download/mac"]:visible', 'a[href*="/download/mac?"]:visible'],
};
// What the thank-you card (section#thanks, #228's Download.tsx) must say for each pick: its heading names the build
// (D_THANKS.file with downloadPick's label), and the steps are InstallBox's first-open steps for that OS. The card's
// "Unvibe Not Opened" is a picture, so the Mac check reads the step words; the rest of /beta (the full install guide
// for both systems, below the card) doesn't count.
const card = {
  "mac-arm": { label: "for Mac (Apple silicon).", os: "mac" },
  "mac-intel": { label: "for Mac (Intel).", os: "mac" },
  windows: { label: "for Windows.", os: "windows" },
};
const steps = {
  mac: { want: ["Your download has started.", "Applications", "Privacy & Security", "Open Anyway"], not: ["Run anyway"] },
  windows: { want: ["Your download has started.", "Run anyway"], not: ["Open Anyway", "Privacy & Security"] },
};
mkdirSync(OUT, { recursive: true });
const report = join(OUT, "site-report.txt");
writeFileSync(report, "");
const r = (s) => { console.log(s); appendFileSync(report, s + "\n"); };
let fails = 0;
const check = (ok, name, detail = "") => { if (!ok) fails++; r(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? "  " + detail : ""}`); return ok; };

const dl = join(homedir(), "Downloads");
mkdirSync(dl, { recursive: true });
// CHANNEL: "chrome" (default, the installed Google Chrome) or "" for Playwright's own Chromium (a local smoke run).
const channel = process.env.CHANNEL ?? "chrome";
const browser = await chromium.launch({ ...(channel ? { channel } : {}), headless: process.env.HEADLESS === "1" ? true : false, downloadsPath: dl });
const context = await browser.newContext({ acceptDownloads: true, viewport: { width: 1440, height: 900 } });
// Local smoke against a protected preview only: BYPASS_FILE's secret goes to the SITE origin and nowhere else.
if (process.env.BYPASS_FILE) {
  const secret = readFileSync(process.env.BYPASS_FILE, "utf8").trim();
  await context.route((u) => u.origin === new URL(SITE).origin, (route) =>
    route.continue({ headers: { ...route.request().headers(), "x-vercel-protection-bypass": secret } }));
}
const page = await context.newPage();
const pick = { site: SITE, expect: EXPECT };
try {
  // STRANGER=1 (qa-first-open.yml "[stranger]", growth 662): the plain home page, as a stranger opens it, no ?notrack=1.
  const home = process.env.STRANGER === "1" ? `${SITE}/` : `${SITE}/?notrack=1`;
  r(`site ${SITE}, Chrome ${browser.version()}, expect ${EXPECT} (${files[EXPECT]}); page ${home}; start ${new Date().toISOString()}`);
  const res = await page.goto(home, { waitUntil: "load", timeout: 90000 });
  check(res?.status() === 200, "home page loads", `status ${res?.status()}`);
  const no = page.getByRole("button", { name: "No thanks" });
  if (await no.isVisible().catch(() => false)) { await no.click(); r("analytics bar: pressed No thanks"); }
  pick.hints = await page.evaluate(async () => {
    const ua = navigator.userAgentData;
    const he = ua?.getHighEntropyValues ? await ua.getHighEntropyValues(["architecture", "bitness", "platform", "platformVersion"]) : null;
    let gl = null;
    try {
      const c = document.createElement("canvas").getContext("webgl");
      const i = c?.getExtension("WEBGL_debug_renderer_info");
      gl = c && i ? c.getParameter(i.UNMASKED_RENDERER_WEBGL) : null;
    } catch {}
    return { userAgent: navigator.userAgent, uaCh: he, webglRenderer: gl, maxTouchPoints: navigator.maxTouchPoints };
  });
  r(`browser hints: architecture ${pick.hints.uaCh?.architecture ?? "none"}, platform ${pick.hints.uaCh?.platform ?? "?"} ${pick.hints.uaCh?.platformVersion ?? ""}, WebGL '${pick.hints.webglRenderer ?? "none"}'`);
  await page.waitForTimeout(1500); // the button reads the architecture hint asynchronously after hydration
  await page.screenshot({ path: join(OUT, "site-1-home.png") });

  const cta = page.locator("a[data-dl]:visible").first();
  pick.button = (await cta.innerText().catch(() => "")).replace(/\s+/g, " ").trim();
  r(`pressing the first visible download button: '${pick.button}'`);
  const t0 = Date.now();
  const [download] = await Promise.all([page.waitForEvent("download", { timeout: 90000 }), cta.click()]);
  // GitHub's CDN URL carries a short-lived signature (sig=, jwt=): keep only its host and path in the evidence.
  pick.url = ((u) => `${u.origin}${u.pathname}`)(new URL(download.url()));
  pick.file = download.suggestedFilename();
  pick.secondsToStart = (Date.now() - t0) / 1000;
  const key = Object.keys(files).find((k) => new RegExp(`^Unvibe-[0-9.]+${files[k].replace(/\./g, "\\.")}$`).test(pick.file)) ?? "unknown";
  pick.key = key;
  pick.version = (pick.file.match(/^Unvibe-([0-9.]+)-/) || [])[1] ?? "";
  check(key === EXPECT, `the site picks the right file for this computer`, `${pick.file} (${key}), want Unvibe-<v>${files[EXPECT]}; started ${pick.secondsToStart.toFixed(1)} s after the press, from ${pick.url}`);
  await page.waitForURL(/\/beta\?dl=/, { timeout: 30000 }).catch(() => {});
  pick.thanksUrl = page.url();
  check(pick.thanksUrl.includes(`/beta?dl=${EXPECT}`) && pick.thanksUrl.endsWith("#thanks"), "the thank-you page opens for that file", pick.thanksUrl);

  const saved = join(dl, pick.file);
  await download.saveAs(saved);
  const failure = await download.failure();
  const bytes = readFileSync(saved);
  pick.size = statSync(saved).size;
  pick.sha256 = createHash("sha256").update(bytes).digest("hex");
  const sumsName = EXPECT === "windows" ? "SHA256SUMS-windows.txt" : "SHA256SUMS-mac.txt";
  // GitHub can drop one request (run 42342630427, Intel: "fetch failed"), so the checksum file gets three tries.
  let sums = "";
  for (let i = 0; i < 3 && !sums; i++) {
    try { sums = await (await fetch(`https://github.com/ShadowEsu/Unvibe/releases/download/v${pick.version}/${sumsName}`)).text(); }
    catch (e) { r(`NOTE  ${sumsName} fetch try ${i + 1}: ${String(e).slice(0, 80)}`); await new Promise((res) => setTimeout(res, 5000)); }
  }
  const want = sums.split("\n").map((l) => l.trim().split(/\s+\*?/)).find(([, n]) => n === pick.file)?.[0] ?? "";
  check(!failure && want && pick.sha256 === want, "the download completes and matches the release's checksum",
    `${pick.size.toLocaleString("en-US")} B, sha256 ${pick.sha256.slice(0, 16)}…, ${sumsName} says ${want ? want.slice(0, 16) + "…" : "NOT LISTED"}${failure ? `, failure ${failure}` : ""}`);
  // What the browser marked the file with (macOS quarantine / Windows Mark of the Web), on Chrome's own file and on
  // the saved copy the install row opens (it keeps a mark that is there, and adds one only if none is).
  const mark = (f) => {
    try {
      return process.platform === "darwin"
        ? execFileSync("xattr", ["-p", "com.apple.quarantine", f], { encoding: "utf8" }).trim()
        : readFileSync(`${f}:Zone.Identifier`, "utf8").replace(/\s+/g, " ").trim();
    } catch { return null; }
  };
  pick.markChrome = mark(await download.path());
  // Playwright's saveAs copy drops the mark; put Chrome's own mark back, so the install row opens what a visitor has.
  if (pick.markChrome) {
    if (process.platform === "darwin") execFileSync("xattr", ["-w", "com.apple.quarantine", pick.markChrome, saved]);
    else writeFileSync(`${saved}:Zone.Identifier`, readFileSync(`${await download.path()}:Zone.Identifier`));
  }
  pick.mark = mark(saved);
  r(`browser's mark: on Chrome's file ${pick.markChrome ?? "none"}; on the copy the install row opens ${pick.mark ?? "none"}`);
  writeFileSync(join(OUT, "dl-file.txt"), saved);

  // The thank-you card: its OS, the build it names, and the first-open steps in it (visible text of the card only).
  const thanks = page.locator("section#thanks");
  await thanks.scrollIntoViewIfNeeded({ timeout: 15000 }).catch(() => {});
  await page.waitForTimeout(1000);
  const text = (await thanks.innerText().catch(() => "")).replace(/\s+/g, " ");
  const exp = card[EXPECT];
  pick.cardOs = await thanks.getAttribute("data-os").catch(() => null);
  pick.cardText = text.slice(0, 1200);
  const missing = steps[exp.os].want.filter((s) => !text.includes(s));
  const wrong = steps[exp.os].not.filter((s) => text.includes(s));
  // The label is styled uppercase, and innerText returns it that way (run 42338399554: 'UNVIBE 0.1.49 FOR WINDOWS.').
  const named = (text.match(/unvibe [0-9.]+ for [^.]+\./i) || [""])[0];
  check(pick.cardOs === exp.os && named.toLowerCase().endsWith(exp.label.toLowerCase()), "the thank-you card is for this computer's build",
    `data-os ${pick.cardOs}, names '${named || "?"}', want '${exp.label}'`);
  check(missing.length === 0 && wrong.length === 0, `the thank-you card shows the ${exp.os === "mac" ? "Mac" : "Windows"} first-open steps`,
    `missing ${missing.length ? missing.join(", ") : "none"}; other system's words: ${wrong.length ? wrong.join(", ") : "none"}`);
  // Anything covering the card's steps or links at this size (the setup-email pop-up, the feedback button).
  pick.overlaps = await page.evaluate(() => {
    const card = document.querySelector("section#thanks")?.getBoundingClientRect();
    if (!card) return [];
    return [...document.querySelectorAll("body *")].filter((el) => {
      const s = getComputedStyle(el);
      if (!["fixed", "sticky"].includes(s.position) || s.visibility === "hidden" || s.display === "none" || Number(s.opacity) === 0) return false;
      const b = el.getBoundingClientRect();
      if (b.width < 40 || b.height < 30 || el.closest("header, nav")) return false;
      return b.left < card.right && b.right > card.left && b.top < card.bottom && b.bottom > card.top;
    }).filter((el, _, all) => !all.some((o) => o !== el && o.contains(el)))
      .map((el) => { const b = el.getBoundingClientRect(); return `${el.tagName.toLowerCase()}.${String(el.className).split(" ")[0]} '${el.innerText.replace(/\s+/g, " ").slice(0, 50)}' at ${Math.round(b.left)},${Math.round(b.top)} ${Math.round(b.width)}x${Math.round(b.height)}`; });
  });
  r(`NOTE  fixed layers over the card at 1440x900: ${pick.overlaps.length ? pick.overlaps.join(" | ") : "none"}`);
  // #240 (7 Nov): the setup-email ask moves into the card ([data-remind-inline]); the floating toast (.remind without
  // --inline) must then stay closed, including one opened by the download click before the jump to /beta. Before
  // #240 there is no in-card ask, and the floating toast is the only one (a NOTE above).
  pick.ask = await page.evaluate(() => {
    const shown = (el) => { const b = el.getBoundingClientRect(); const s = getComputedStyle(el); return b.width > 0 && b.height > 0 && s.visibility !== "hidden" && s.display !== "none"; };
    const inline = [...document.querySelectorAll("[data-remind-inline]")].filter(shown);
    const floating = [...document.querySelectorAll(".remind:not(.remind--inline)")].filter(shown);
    const ask = inline.find((el) => el.closest("section#thanks"));
    // Security (7 Nov): the tip box starts unticked, and "No thanks" overlaps nothing else in the ask.
    const box = ask?.querySelector('input[type="checkbox"]');
    const no = [...(ask?.querySelectorAll("button") ?? [])].find((b) => b.textContent.trim() === "No thanks");
    const nb = no?.getBoundingClientRect();
    const hits = nb ? [...ask.querySelectorAll("*")].filter((el) => el !== no && !no.contains(el) && !el.contains(no) && shown(el) && el.children.length === 0)
      .filter((el) => { const b = el.getBoundingClientRect(); return b.left < nb.right - 1 && b.right > nb.left + 1 && b.top < nb.bottom - 1 && b.bottom > nb.top + 1; })
      .map((el) => `${el.tagName.toLowerCase()} '${(el.textContent || el.getAttribute("placeholder") || "").trim().slice(0, 30)}'`) : [];
    return { inline: inline.length, inCard: inline.filter((el) => el.closest("section#thanks")).length, floating: floating.length,
      // The setup-email asks' own email boxes (the footer's newsletter box is a different form, far below the card).
      emailBoxes: [...document.querySelectorAll('.remind input[type="email"]')].filter(shown).length,
      tipBox: box ? (box.checked ? "ticked" : "unticked") : "none", noThanks: nb ? `${Math.round(nb.width)}x${Math.round(nb.height)}` : "none", noThanksOverlaps: hits };
  });
  if (pick.ask.inline > 0) {
    check(pick.ask.inCard === 1 && pick.ask.floating === 0 && pick.ask.emailBoxes === 1, "one setup-email ask, in the card, nothing floating over it (#240)",
      `in card ${pick.ask.inCard}, floating toasts ${pick.ask.floating}, email boxes on screen ${pick.ask.emailBoxes}`);
    check(pick.ask.tipBox === "unticked", "the 'Also email me one setup tip tomorrow' box starts unticked", pick.ask.tipBox);
    check(pick.ask.noThanks !== "none" && pick.ask.noThanksOverlaps.length === 0, "'No thanks' is shown and overlaps nothing in the ask",
      `No thanks ${pick.ask.noThanks}; overlapping: ${pick.ask.noThanksOverlaps.join(", ") || "none"}`);
  } else r(`NOTE  no in-card setup-email ask on this page (before #240); floating toasts ${pick.ask.floating}`);
  await page.screenshot({ path: join(OUT, "site-2-thanks.png") });
  await page.screenshot({ path: join(OUT, "site-3-thanks-full.png"), fullPage: true });
  if (other[EXPECT]) {
    const alt = thanks.locator(other[EXPECT].join(", "));
    const hrefs = await alt.evaluateAll((els) => els.map((e) => e.getAttribute("href")));
    check(hrefs.length > 0, "the other Mac build is one click away on the thank-you card", `${hrefs.length} visible link(s): ${hrefs.join(", ") || "none"}`);
  }
} catch (e) {
  check(false, "site download flow", String(e).slice(0, 300));
  await page.screenshot({ path: join(OUT, "site-error.png") }).catch(() => {});
} finally {
  writeFileSync(join(OUT, "pick.json"), JSON.stringify(pick, null, 2));
  await browser.close();
}
r(`site download: ${fails} FAIL`);
process.exit(fails ? 1 : 0);
