import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import { NextRequest, type NextFetchEvent } from "next/server";
import { middleware } from "@/middleware";
import { dayKey } from "@/lib/siteStatsStore";
import COUNTED_PAGES from "@/lib/countedPages.json";
import { countedPagesFromSource } from "@/lib/countedPagesSource";
import {
  SITE_LOAD_SOURCES,
  SITE_LOAD_REFERRERS,
  SITE_LOAD_BROWSERS,
  isCountedLoad,
  isBotUserAgent,
  recordSiteLoad,
  siteLoadDay,
  siteLoadHour,
  siteLoadPage,
  siteLoadSource,
  siteLoadReferrer,
  siteLoadBrowser,
  siteLoadVisibility,
  type DocumentRequest,
  type SiteLoadVisibility,
} from "@/lib/siteLoads";

const CHROME = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0 Safari/537.36";

function doc(overrides: Partial<{ method: string; pathname: string; search: string; headers: Record<string, string> }> = {}): DocumentRequest {
  const headers: Record<string, string> = {
    accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
    "sec-fetch-dest": "document",
    "user-agent": CHROME,
    ...overrides.headers,
  };
  return {
    method: overrides.method ?? "GET",
    pathname: overrides.pathname ?? "/",
    search: new URLSearchParams(overrides.search ?? ""),
    header: (name) => headers[name] ?? null,
  };
}

describe("site load source (Security E1-2: utm_source only, closed list)", () => {
  it("counts a dictionary source by name, whatever its case or spacing", () => {
    assert.equal(siteLoadSource(new URLSearchParams("utm_source=instagram&utm_medium=social")), "instagram");
    assert.equal(siteLoadSource(new URLSearchParams("utm_source=%20LaunchingNext%20")), "launchingnext");
  });

  it("files a missing source as none and anything off the list as other", () => {
    assert.equal(siteLoadSource(new URLSearchParams("")), "none");
    assert.equal(siteLoadSource(new URLSearchParams("utm_source=")), "none");
    assert.equal(siteLoadSource(new URLSearchParams("utm_source=someone@example.com")), "other");
    assert.equal(siteLoadSource(new URLSearchParams("utm_source=constructor")), "other");
    assert.equal(siteLoadSource(new URLSearchParams(`utm_source=${"x".repeat(41)}`)), "other");
  });

  it("reads no other parameter, even when it carries a dictionary value", () => {
    for (const q of ["utm_content=instagram", "ref=github", "gclid=github", "utm_campaign=youtube", "src=x"]) {
      assert.equal(siteLoadSource(new URLSearchParams(q)), "none", q);
    }
  });

  it("matches the allowlist migrations 0013, 0014, 0015 and 0017 seed, so no counted source is refused by the foreign key", () => {
    const seeded = ["0013_site_load_days.sql", "0014_download_days.sql", "0015_counters_hourly_typed_links.sql", "0017_site_load_source_thanks.sql"].flatMap((file) => {
      const sql = readFileSync(path.join(process.cwd(), "supabase/migrations", file), "utf8");
      const insert = sql.slice(sql.indexOf("insert into public.site_load_sources"), sql.indexOf("on conflict (source)"));
      return Array.from(insert.matchAll(/\('([a-z0-9]+)'\)/g), (m) => m[1]);
    });
    assert.equal(new Set(seeded).size, seeded.length, "no source is seeded twice");
    assert.deepEqual(seeded.sort(), [...SITE_LOAD_SOURCES, "none", "other"].sort());
  });
});

describe("which requests count as a page load", () => {
  it("counts a browser's GET for a page, with or without a campaign", () => {
    assert.equal(isCountedLoad(doc()), true);
    assert.equal(isCountedLoad(doc({ pathname: "/pricing", search: "utm_source=github" })), true);
    // Older browsers send no Sec-Fetch-Dest; the Accept header decides.
    const noFetchMeta = doc();
    assert.equal(isCountedLoad({ ...noFetchMeta, header: (n) => (n === "sec-fetch-dest" ? null : noFetchMeta.header(n)) }), true);
  });

  it("skips prefetches, client-side navigations, non-GET and non-document requests", () => {
    assert.equal(isCountedLoad(doc({ method: "HEAD" })), false);
    assert.equal(isCountedLoad(doc({ method: "POST" })), false);
    assert.equal(isCountedLoad(doc({ headers: { rsc: "1" } })), false);
    assert.equal(isCountedLoad(doc({ headers: { "next-router-prefetch": "1" } })), false);
    assert.equal(isCountedLoad(doc({ headers: { purpose: "prefetch" } })), false);
    assert.equal(isCountedLoad(doc({ headers: { "sec-purpose": "prefetch;prerender" } })), false);
    assert.equal(isCountedLoad(doc({ headers: { "sec-fetch-dest": "image" } })), false);
    assert.equal(isCountedLoad(doc({ headers: { accept: "*/*" } })), false);
  });

  it("skips our own ?notrack=1 visits and empty UAs, but counts bots and private pages are still skipped", () => {
    assert.equal(isCountedLoad(doc({ search: "notrack=1&utm_source=github" })), false);
    // Empty UA is dropped; bots are NOW counted (migration 0018: is_bot flag in visibility table).
    assert.equal(isCountedLoad(doc({ headers: { "user-agent": "" } })), false, "empty UA");
    for (const ua of ["Googlebot/2.1", "Mozilla/5.0 HeadlessChrome/141.0", "curl/8.7.1", "facebookexternalhit/1.1", "Chrome-Lighthouse"]) {
      assert.equal(isCountedLoad(doc({ headers: { "user-agent": ua } })), true, `bot UA should be counted: ${ua}`);
    }
    const cubot = "Mozilla/5.0 (Linux; Android 12; CUBOT X50) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0 Mobile Safari/537.36";
    assert.equal(isCountedLoad(doc({ headers: { "user-agent": cubot } })), true);
    for (const p of ["/console", "/console/users", "/stats", "/stats.html", "/waitlist", "/waitlist-admin", "/s/k3y", "/activate", "/redeem", "/survey", "/download/mac", "/download/mac-intel", "/download/windows"]) {
      assert.equal(isCountedLoad(doc({ pathname: p })), false, p);
    }
    for (const p of ["/statsig-alternatives", "/consoles", "/use-cases/s3", "/security", "/surveys-guide", "/download/thanks", "/download/macos-guide"]) {
      assert.equal(isCountedLoad(doc({ pathname: p })), true, p);
    }
  });

  it("detects stale browser versions as bots (isBotUserAgent) but still counts them in isCountedLoad", () => {
    const stale = [
      "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/116.0.0.0 Safari/537.36",
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/129.0.0.0 Safari/537.36",
      "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/129.0.6668.46 Mobile/15E148 Safari/604.1",
      "Mozilla/5.0 (iPhone; CPU iPhone OS 13_2_3 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/13.0.3 Mobile/15E148 Safari/604.1",
      "Mozilla/5.0 (iPad; CPU OS 15_8 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/15.6 Mobile/15E148 Safari/604.1",
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:119.0) Gecko/20100101 Firefox/119.0",
      "Mozilla/5.0 (Linux; Android 14; SM-S928B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/26.0 Chrome/122.0.0.0 Mobile Safari/537.36",
    ];
    for (const ua of stale) {
      assert.equal(isCountedLoad(doc({ headers: { "user-agent": ua } })), true, `should be counted: ${ua}`);
      assert.equal(isBotUserAgent(ua), true, `should be flagged as bot: ${ua}`);
    }
    const current = [
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36",
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/148.0.0.0 Safari/537.36 Edg/148.0.0.0",
      "Mozilla/5.0 (iPhone; CPU iPhone OS 16_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/16.0 Mobile/15E148 Safari/604.1",
      "Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1",
      "Mozilla/5.0 (Macintosh; Intel Mac OS X 10.15; rv:120.0) Gecko/20100101 Firefox/120.0",
      "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.1 Safari/605.1.15",
    ];
    for (const ua of current) {
      assert.equal(isCountedLoad(doc({ headers: { "user-agent": ua } })), true, ua);
      assert.equal(isBotUserAgent(ua), false, `should not be flagged as bot: ${ua}`);
    }
  });
});

describe("counted page (653 site idea 3: only the site's own public pages, else other)", () => {
  it("lists every sitemap address and every other public page route, and no private page (npm run pages:counted)", () => {
    assert.deepEqual(COUNTED_PAGES, countedPagesFromSource(), "countedPages.json is stale: run npm run pages:counted");
    for (const page of ["/", "/beta", "/explain", "/use-cases/review-ai-code", "/licenses", "/kit"]) assert.ok(COUNTED_PAGES.includes(page), page);
    for (const page of COUNTED_PAGES) assert.equal(isCountedLoad(doc({ pathname: page })), true, `${page} is listed but never counted`);
  });

  it("fits the page column's check in migration 0016, so no counted page is refused", () => {
    const sql = readFileSync(path.join(process.cwd(), "supabase/migrations/0016_site_load_pages.sql"), "utf8");
    const pattern = /check \(page = 'other' or page ~ '([^']+)'\)/.exec(sql)?.[1];
    assert.ok(pattern, "0016 has the page check");
    for (const page of COUNTED_PAGES) assert.match(page, new RegExp(pattern), page);
  });

  it("stores a listed page by its exact address and anything else as other", () => {
    assert.equal(siteLoadPage("/"), "/");
    assert.equal(siteLoadPage("/use-cases/review-ai-code"), "/use-cases/review-ai-code");
    for (const p of ["/faq/", "/FAQ", "/explain/not-a-page", "/someone@example.com", "/reset/abc123token", "", "/console", "/s/k3y", "/waitlist"]) {
      assert.equal(siteLoadPage(p), "other", p);
    }
  });
});

describe("site load day and storage", () => {
  it("uses the same Pacific day as the rest of the site's counters, across both DST changes", () => {
    for (const iso of ["2026-11-06T07:59:59Z", "2026-11-06T08:00:00Z", "2026-11-01T08:30:00Z", "2026-11-01T09:30:00Z", "2027-03-14T09:59:00Z", "2027-03-14T10:01:00Z"]) {
      assert.equal(siteLoadDay(new Date(iso)), dayKey(new Date(iso)), iso);
    }
  });

  it("gives the Pacific hour, 0 to 23, on both sides of midnight and across both DST changes", () => {
    const cases: [string, number][] = [
      ["2026-11-06T07:59:59Z", 23], // PST: 23:59 the day before
      ["2026-11-06T08:00:00Z", 0],
      ["2026-11-06T20:05:00Z", 12], // noon, not 0 (h23, no 12-hour cycle)
      ["2026-11-01T08:30:00Z", 1], // the repeated 01:xx PDT hour on fall-back day
      ["2026-11-01T09:30:00Z", 1], // the repeated 01:xx PST hour
      ["2027-03-14T09:59:00Z", 1], // 01:59 PST, before spring-forward
      ["2027-03-14T10:01:00Z", 3], // 03:01 PDT, 02:xx never happens
    ];
    for (const [iso, hour] of cases) assert.equal(siteLoadHour(new Date(iso)), hour, iso);
  });

  it("stores the day, hour, page, source, referrer, browser and bot flag, and never throws when storage fails", async () => {
    const calls: unknown[][] = [];
    const ok = async (...args: unknown[]) => {
      calls.push(args);
      return true;
    };
    const vis: SiteLoadVisibility = { referrer: "google", browser: "normal", isBot: false };
    assert.equal(await recordSiteLoad("/pricing", "youtube", vis, ok, new Date("2026-11-06T07:30:00Z")), true);
    assert.deepEqual(calls, [["2026-11-05", 23, "/pricing", "youtube", "google", "normal", false]]);
    assert.equal(await recordSiteLoad("/", "none", vis, async () => false), false);
    assert.equal(await recordSiteLoad("/", "none", vis, () => Promise.reject(new Error("network down"))), false);
    assert.equal(await recordSiteLoad("/", "none", vis, null), false);
  });
});

describe("middleware never changes the response", () => {
  // Storage is switched off for these tests, so a machine that has the real Supabase settings never
  // writes a count from `npm test`.
  function run(url: string, headers: Record<string, string>) {
    const saved = [process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY];
    delete process.env.SUPABASE_URL;
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    try {
      const waits: Promise<unknown>[] = [];
      // A test double: the middleware only ever calls waitUntil on its event.
      const event = { waitUntil: (p: Promise<unknown>) => waits.push(p) } as unknown as NextFetchEvent;
      const res = middleware(new NextRequest(url, { headers }), event);
      return { res, waits };
    } finally {
      if (saved[0] !== undefined) process.env.SUPABASE_URL = saved[0];
      if (saved[1] !== undefined) process.env.SUPABASE_SERVICE_ROLE_KEY = saved[1];
    }
  }

  it("passes the page through untouched and counts it after the response", async () => {
    const { res, waits } = run("https://unvibe.site/?utm_source=github", { accept: "text/html", "sec-fetch-dest": "document", "user-agent": CHROME });
    assert.equal(res.status, 200);
    assert.equal(res.headers.get("x-middleware-next"), "1");
    for (const changed of ["location", "x-middleware-rewrite", "set-cookie", "content-security-policy"]) {
      assert.equal(res.headers.get(changed), null, changed);
    }
    assert.equal(waits.length, 1);
    await Promise.all(waits);
  });

  it("counts a bot (is_bot flag) but does not count a prefetch, and still passes both through", () => {
    // Bots are now counted (migration 0018: is_bot flag in visibility table).
    const botHeaders = { accept: "text/html", "user-agent": "Googlebot/2.1" };
    const botResult = run("https://unvibe.site/pricing", botHeaders);
    assert.equal(botResult.res.headers.get("x-middleware-next"), "1");
    assert.equal(botResult.waits.length, 1, "bots should be counted with is_bot=true");

    // Prefetches are still not counted.
    const prefetchHeaders = { accept: "text/html", "user-agent": CHROME, "next-router-prefetch": "1" };
    const prefetchResult = run("https://unvibe.site/pricing", prefetchHeaders);
    assert.equal(prefetchResult.res.headers.get("x-middleware-next"), "1");
    assert.equal(prefetchResult.waits.length, 0, "prefetches should not be counted");
  });
});

// ---------------------------------------------------------------------------
// Visibility: referrer host, in-app browser tag, bot flag (migration 0018)
// ---------------------------------------------------------------------------

describe("referrer host detection (migration 0018: closed allowlist, never the full URL)", () => {
  function header(referer?: string, host = "unvibe.site"): { header: (n: string) => string | null } {
    const h: Record<string, string> = { host };
    if (referer !== undefined) h["referer"] = referer;
    return { header: (n: string) => h[n] ?? null };
  }

  it("maps known search engines, including international TLDs", () => {
    assert.equal(siteLoadReferrer(header("https://www.google.com/search?q=unvibe")), "google");
    assert.equal(siteLoadReferrer(header("https://www.google.co.uk/search?q=test")), "google");
    assert.equal(siteLoadReferrer(header("https://www.bing.com/search?q=unvibe")), "bing");
    assert.equal(siteLoadReferrer(header("https://duckduckgo.com/?q=unvibe")), "duckduckgo");
    assert.equal(siteLoadReferrer(header("https://search.yahoo.com/search?p=unvibe")), "yahoo");
    assert.equal(siteLoadReferrer(header("https://www.ecosia.org/search?q=unvibe")), "ecosia");
  });

  it("maps known social and developer platforms", () => {
    assert.equal(siteLoadReferrer(header("https://l.instagram.com/redirect")), "instagram");
    assert.equal(siteLoadReferrer(header("https://www.youtube.com/watch?v=abc")), "youtube");
    assert.equal(siteLoadReferrer(header("https://www.linkedin.com/feed/")), "linkedin");
    assert.equal(siteLoadReferrer(header("https://t.co/abc123")), "x");
    assert.equal(siteLoadReferrer(header("https://x.com/someone/status/123")), "x");
    assert.equal(siteLoadReferrer(header("https://www.reddit.com/r/programming")), "reddit");
    assert.equal(siteLoadReferrer(header("https://github.com/ShadowEsu/Unvibe")), "github");
    assert.equal(siteLoadReferrer(header("https://news.ycombinator.com/item?id=123")), "hackernews");
    assert.equal(siteLoadReferrer(header("https://www.producthunt.com/posts/unvibe")), "producthunt");
  });

  it("returns direct for missing, empty or same-origin referrer", () => {
    assert.equal(siteLoadReferrer(header(undefined)), "direct");
    assert.equal(siteLoadReferrer(header("")), "direct");
    assert.equal(siteLoadReferrer(header("https://unvibe.site/pricing")), "direct");
  });

  it("returns other for unknown referrers", () => {
    assert.equal(siteLoadReferrer(header("https://example.com/")), "other");
    assert.equal(siteLoadReferrer(header("https://random-blog.dev/post/1")), "other");
  });

  it("never stores the full URL — only the label", () => {
    // The function returns a fixed label, not the hostname or URL.
    const result = siteLoadReferrer(header("https://www.google.com/search?q=secret+search+term&oq=secret"));
    assert.equal(result, "google");
    assert.equal(typeof result, "string");
    assert.ok(result.length <= 20, "label should be short");
  });
});

describe("in-app browser detection (migration 0018: UA markers)", () => {
  it("detects Instagram, YouTube, LinkedIn, X, Facebook and TikTok webviews", () => {
    assert.equal(siteLoadBrowser("Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/22B83 Instagram 358.0.0.24.106"), "instagram");
    assert.equal(siteLoadBrowser("Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 YaBrowser/24.1 Safari/537.36 YouTube/19.49.34"), "youtube");
    assert.equal(siteLoadBrowser("Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 LinkedInApp/9.30.5188"), "linkedin");
    assert.equal(siteLoadBrowser("Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 Mobile/22B83 Twitter for iPhone/10.73"), "x");
    assert.equal(siteLoadBrowser("Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 Mobile/22B83 [FBAN/FBIOS;FBAV/450.0.0.44.109]"), "facebook");
    assert.equal(siteLoadBrowser("Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36 BytedanceWebview/d8a21c6"), "tiktok");
  });

  it("returns normal for standard browsers", () => {
    assert.equal(siteLoadBrowser(CHROME), "normal");
    assert.equal(siteLoadBrowser("Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1"), "normal");
    assert.equal(siteLoadBrowser(""), "normal");
  });
});

describe("siteLoadVisibility combines referrer, browser and bot", () => {
  it("detects an Instagram webview visit from Google", () => {
    const h: Record<string, string> = {
      host: "unvibe.site",
      referer: "https://l.instagram.com/redirect",
      "user-agent": "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 Mobile/22B83 Instagram 358.0",
    };
    const vis = siteLoadVisibility({ header: (n: string) => h[n] ?? null });
    assert.equal(vis.referrer, "instagram");
    assert.equal(vis.browser, "instagram");
    assert.equal(vis.isBot, false);
  });

  it("flags a bot", () => {
    const h: Record<string, string> = { host: "unvibe.site", "user-agent": "Googlebot/2.1 (+http://www.google.com/bot.html)" };
    const vis = siteLoadVisibility({ header: (n: string) => h[n] ?? null });
    assert.equal(vis.isBot, true);
    assert.equal(vis.browser, "normal");
  });
});

describe("visibility allowlists match migration 0018", () => {
  const migrationFile = readFileSync(path.join(process.cwd(), "supabase/migrations/0018_site_load_visibility.sql"), "utf8");

  it("SITE_LOAD_REFERRERS matches the referrer values seeded in 0018", () => {
    const seeded = migrationFile
      .match(/insert into public\.site_load_referrers[\s\S]*?;/)?.[0] ?? "";
    for (const ref of SITE_LOAD_REFERRERS) {
      assert.ok(seeded.includes(`'${ref}'`), `migration 0018 must seed referrer '${ref}'`);
    }
    // 'direct' and 'other' are also seeded but not in the code array.
    assert.ok(seeded.includes("'direct'"), "migration 0018 must seed 'direct'");
    assert.ok(seeded.includes("'other'"), "migration 0018 must seed 'other'");
  });

  it("SITE_LOAD_BROWSERS matches the browser values seeded in 0018", () => {
    const seeded = migrationFile
      .match(/insert into public\.site_load_browsers[\s\S]*?;/)?.[0] ?? "";
    for (const b of SITE_LOAD_BROWSERS) {
      assert.ok(seeded.includes(`'${b}'`), `migration 0018 must seed browser '${b}'`);
    }
    assert.ok(seeded.includes("'normal'"), "migration 0018 must seed 'normal'");
  });
});
