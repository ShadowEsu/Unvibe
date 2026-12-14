/**
 * Page loads per Pacific day, by the utm_source of the link that brought them (E1 PR-C; Security file
 * requests/security/20261105-2342-unvibe-e1-counters-consent.md) and, from migration 0016, by which public page was
 * loaded (653 site idea 3). From migration 0018 (BOSS 679), the referrer hostname, in-app browser tag and a bot flag
 * are also recorded so the 95 % "none" source traffic splits into real origins.
 *
 * Counted server-side in the middleware on the document request the browser makes anyway, so it needs no consent:
 * no ID, IP address, full user-agent or full referrer URL is stored or logged. Only utm_source is read from the
 * query; the referrer host is mapped to a closed allowlist (never the full URL); the browser tag and bot flag are
 * derived from the user-agent in memory. Edge-safe: no Node imports.
 */
import COUNTED_PAGES from "@/lib/countedPages.json";

/**
 * The utm_source values counted by name (migrations 0013, 0014 and 0015 seed the same list into site_load_sources,
 * and a test keeps them equal). Marketing's UTM dictionary (agents/unvibe-marketing/utm-dictionary.md), the
 * launch sites from site/first-party-channels, first100's and unvibe-marketing's listing sites (row 550 kit,
 * agents/unvibe-growth/POSITIONING.md) and unvibe-pm's WEEK-100 channels. Never a per-person value.
 */
export const SITE_LOAD_SOURCES = [
  "instagram",
  "tiktok",
  "x",
  "youtube",
  "threads",
  "linkedin",
  "github",
  "slack",
  "devpost",
  "outreach",
  "consoledev",
  "reddit",
  "hackernews",
  "peerpush",
  "sideprojectors",
  "launchingnext",
  "tinylaunch",
  "startupfame",
  "fazier",
  "futuretools",
  "saashub",
  "uneed",
  "startupbase",
  "devhunt",
  "whatlaunchedtoday",
  "aidirectorysite",
  "aier",
  "aisotools",
  "aitoolboard",
  "cloudfindr",
  "devsuite",
  "dodoindex",
  "findtools",
  "oksaas",
  "phyco",
  "saaspage",
  "scriptbyai",
  "superaitools",
  "therundown",
  "todaylaunches",
  "trylaunch",
  "visalytica",
  // Migration 0014: row 550 listing sites (POSITIONING.md), sources already in live links, WEEK-100 channels.
  "microlaunch",
  "betterlaunch",
  "danielslaunches",
  "tinystartups",
  "peerless",
  "madealist",
  "althunt",
  "feedmystartup",
  "taaft",
  "toolify",
  "thenai",
  "toolpilot",
  "magicbox",
  "aitooly",
  "alternativeto",
  "stackshare",
  "g2",
  "goodfirms",
  "softwaresuggest",
  "saasworthy",
  "comparecam",
  "financesonline",
  "trustpilot",
  "indiehackers",
  "hashnode",
  "gitlab",
  "f6s",
  "crunchbase",
  "brownbook",
  "activesearchresults",
  "vsearch",
  "viesearch",
  "linkcenter",
  "linkcentre",
  "geekwire",
  "sidehunt",
  "makerhunt",
  "indiehunt",
  "earlyhunt",
  "unodirectory",
  "auraplusplus",
  "producthunt",
  "devto",
  "betalist",
  "viberank",
  "comingup",
  "vibecoding",
  "tooliq",
  "thetooldirectory",
  "prolaunch",
  "navtools",
  "macupdate",
  "geeknews",
  "foundermag",
  "flowtools",
  "firsto",
  "everyai",
  "dofollowtools",
  "devtoolsdaily",
  "buildvoyage",
  "airespo",
  "collab",
  "badge",
  "unvibe",
  "email",
  "hn",
  "grok",
  "discord",
  "dvc",
  "gdg",
  // Migration 0015: the typed short links /yt and /ig (next.config.mjs redirects), said aloud in Shorts and Reels and
  // never written in a description, caption or comment (Security MUST), so the link checker that follows every
  // description link after an upload has nothing to follow (agents/marketing/why-no-customers-20261112.md §10).
  // Not "viewers" by itself: a description that ever carried /yt would make the checker's loads typed too; the
  // hour tables separate the upload hour from the rest. The column's check allows only [a-z0-9], hence no underscore.
  "youtubetyped",
  "instagramtyped",
  // Migration 0017: the first-open panel after a download click (/beta?dl=…) links its step-by-step help pages with
  // this label, so growth's "saw install help" step can tell those loads from search ones (ledger 662).
  "thanks",
] as const;

type KnownSource = (typeof SITE_LOAD_SOURCES)[number];

/** A load with no utm_source is "none"; one whose utm_source isn't on the list is "other". */
export type SiteLoadSource = KnownSource | "none" | "other";

const UTM_MAX = 40;
const KNOWN_SOURCES: readonly string[] = SITE_LOAD_SOURCES;

function isKnownSource(value: string): value is KnownSource {
  return KNOWN_SOURCES.includes(value);
}

/** The counted source for a page address's query string. Only utm_source is read. */
export function siteLoadSource(search: URLSearchParams): SiteLoadSource {
  const raw = search.get("utm_source")?.trim().toLowerCase() ?? "";
  if (!raw) return "none";
  return raw.length <= UTM_MAX && isKnownSource(raw) ? raw : "other";
}

/**
 * Pages that are never counted: the same private pages that start no analytics (PRIVATE_PATH in
 * analyticsPrivacy.ts: admin, waitlist admin, private stats links /s/<key>, sign-in, redeem and the
 * survey, whose GET must store nothing), plus /stats and the download redirects (/download/mac etc.,
 * counted as downloads instead: downloadCounter.ts).
 */
const SKIPPED_PATH = /^\/(?:console|stats|waitlist|waitlist-admin|s|activate|redeem|survey|download\/(?:mac|mac-intel|windows))(?:[/.]|$)/i;

export function isSkippedPath(pathname: string): boolean {
  return SKIPPED_PATH.test(pathname);
}

const PAGES: ReadonlySet<string> = new Set(COUNTED_PAGES);

/**
 * The counted page: the address's path when it is exactly one of the site's own public pages (countedPages.json,
 * from the sitemap and the page routes), else "other". So a mistyped or made-up address, which could carry
 * anything a person typed, is never stored.
 */
export function siteLoadPage(pathname: string): string {
  return PAGES.has(pathname) ? pathname : "other";
}

/**
 * Crawlers, link unfurlers, monitors and headless browsers, checked in memory only and never stored.
 * `bot` skips CUBOT phones' model name.
 */
const BOT_UA =
  /(?<!cu)bot|crawl|spider|slurp|preview|facebookexternalhit|embedly|whatsapp|mastodon|headless|lighthouse|pagespeed|gtmetrix|pingdom|uptime|monitor|curl|wget|python|node-fetch|axios|go-http|java\/|okhttp|httpclient|playwright|puppeteer|selenium|phantom/i;

/**
 * Browser versions two or more years old (iOS 16 shipped Sep 2022, Firefox 120 Nov 2023, Chrome 130 Oct 2024).
 * Most people's browsers update themselves past these; scanners keep sending the old strings. On 22-28 Nov 2026
 * these cuts dropped 1,698 of 4,188 browser-looking page GETs, 443 of them one "iPhone OS 13_2_3" string. A few
 * real visitors on devices stuck on an old OS (iPhone 6s/7 on iOS 15, Windows 7 on Chrome 109) are dropped too,
 * so the counts are a floor. Edge, Opera and Samsung Internet carry a Chrome/ token too, and iOS 26 Safari still
 * says 18_x, so current versions of all of them pass.
 */
const STALE_UA: ReadonlyArray<readonly [RegExp, number]> = [
  [/(?:Chrome|Chromium|CriOS)\/(\d+)/, 130],
  [/(?:iPhone|CPU) OS (\d+)_/, 16],
  [/Firefox\/(\d+)/, 120],
];

export function isBotUserAgent(ua: string): boolean {
  if (BOT_UA.test(ua)) return true;
  return STALE_UA.some(([version, oldest]) => {
    const m = version.exec(ua);
    return m !== null && Number(m[1]) < oldest;
  });
}

// ---------------------------------------------------------------------------
// Visibility: referrer host, in-app browser tag, bot flag (migration 0018, BOSS 679)
// ---------------------------------------------------------------------------

/**
 * Referrer hosts we recognise (migration 0018 seeds the same list into site_load_referrers, and a test
 * keeps them equal). The Referer header's hostname is mapped here; anything not on the list becomes
 * "other"; an empty or same-origin referrer becomes "direct". Never the full URL.
 */
export const SITE_LOAD_REFERRERS = [
  "google", "bing", "duckduckgo", "yahoo", "baidu", "yandex", "ecosia",
  "instagram", "youtube", "linkedin", "x", "facebook", "threads", "tiktok",
  "reddit", "pinterest", "whatsapp", "telegram", "discord", "mastodon",
  "github", "stackoverflow", "medium", "devto", "hackernews", "producthunt",
] as const;

export type SiteLoadReferrer = (typeof SITE_LOAD_REFERRERS)[number] | "direct" | "other";

/** Map a hostname (lowercase, no port) to a known referrer label. */
const HOST_TO_REFERRER: ReadonlyMap<string, SiteLoadReferrer> = (() => {
  const m = new Map<string, SiteLoadReferrer>();
  // Search engines: match any subdomain (www.google.com, www.google.co.uk, etc.)
  const searchEngines: Array<[string[], SiteLoadReferrer]> = [
    [["google"], "google"], [["bing"], "bing"], [["duckduckgo"], "duckduckgo"],
    [["yahoo"], "yahoo"], [["baidu"], "baidu"], [["yandex"], "yandex"], [["ecosia"], "ecosia"],
  ];
  for (const [keywords, label] of searchEngines) {
    for (const kw of keywords) m.set(kw, label);
  }
  // Social and developer: exact domains and common subdomains.
  const exact: Array<[string[], SiteLoadReferrer]> = [
    [["instagram.com", "l.instagram.com", "www.instagram.com"], "instagram"],
    [["youtube.com", "www.youtube.com", "m.youtube.com", "youtu.be"], "youtube"],
    [["linkedin.com", "www.linkedin.com", "lnkd.in"], "linkedin"],
    [["x.com", "www.x.com", "twitter.com", "www.twitter.com", "t.co"], "x"],
    [["facebook.com", "www.facebook.com", "m.facebook.com", "l.facebook.com", "lm.facebook.com"], "facebook"],
    [["threads.net", "www.threads.net"], "threads"],
    [["tiktok.com", "www.tiktok.com", "vm.tiktok.com"], "tiktok"],
    [["reddit.com", "www.reddit.com", "old.reddit.com"], "reddit"],
    [["pinterest.com", "www.pinterest.com"], "pinterest"],
    [["web.whatsapp.com", "whatsapp.com"], "whatsapp"],
    [["web.telegram.org", "t.me", "telegram.org"], "telegram"],
    [["discord.com", "discordapp.com"], "discord"],
    [["mastodon.social"], "mastodon"],
    [["github.com", "www.github.com"], "github"],
    [["stackoverflow.com", "www.stackoverflow.com"], "stackoverflow"],
    [["medium.com"], "medium"],
    [["dev.to"], "devto"],
    [["news.ycombinator.com"], "hackernews"],
    [["producthunt.com", "www.producthunt.com"], "producthunt"],
  ];
  for (const [hosts, label] of exact) {
    for (const h of hosts) m.set(h, label);
  }
  return m;
})();

/** Keywords matched anywhere in the hostname for search engines (google.co.uk, yandex.ru, etc.). */
const SEARCH_KEYWORDS: ReadonlyArray<readonly [string, SiteLoadReferrer]> = [
  ["google", "google"], ["bing", "bing"], ["duckduckgo", "duckduckgo"],
  ["yahoo", "yahoo"], ["baidu", "baidu"], ["yandex", "yandex"], ["ecosia", "ecosia"],
];

function referrerFromHost(host: string): SiteLoadReferrer {
  const direct = HOST_TO_REFERRER.get(host);
  if (direct) return direct;
  for (const [keyword, label] of SEARCH_KEYWORDS) {
    if (host.includes(keyword)) return label;
  }
  return "other";
}

/**
 * The referrer label for a request. Reads the Referer header; if it is missing or same-origin, returns
 * "direct". The full URL is never stored — only the mapped label from the closed allowlist.
 */
export function siteLoadReferrer(req: { header: (name: string) => string | null }): SiteLoadReferrer {
  const referer = req.header("referer");
  if (!referer) return "direct";
  try {
    const url = new URL(referer);
    const host = url.hostname.toLowerCase();
    // Same-origin referrer (e.g. navigating between pages on unvibe.site) is "direct".
    const ownHost = (req.header("x-forwarded-host") ?? req.header("host"))?.split(",")[0].trim().toLowerCase();
    if (ownHost && host === ownHost) return "direct";
    return referrerFromHost(host);
  } catch {
    return "other";
  }
}

/**
 * In-app browser webview markers (migration 0018 seeds the same list into site_load_browsers, and a test
 * keeps them equal). Detected from the user-agent string, never stored as the full UA.
 */
export const SITE_LOAD_BROWSERS = [
  "instagram", "youtube", "linkedin", "x", "facebook", "tiktok",
] as const;

export type SiteLoadBrowser = (typeof SITE_LOAD_BROWSERS)[number] | "normal";

/** UA substrings that identify in-app webviews. Order matters: first match wins. */
const BROWSER_UA_MARKERS: ReadonlyArray<readonly [RegExp, SiteLoadBrowser]> = [
  [/Instagram/i, "instagram"],
  [/\bYouTube\b/i, "youtube"],       // YouTube's in-app browser
  [/LinkedInApp/i, "linkedin"],
  [/\bTwitter\b/i, "x"],             // X/Twitter in-app browser still says "Twitter"
  [/\bFBAN\b|\bFBAV\b|FB_IAB/i, "facebook"],
  [/musical_ly|BytedanceWebview|TikTok/i, "tiktok"],
];

/** The in-app browser tag for a user-agent string. */
export function siteLoadBrowser(ua: string): SiteLoadBrowser {
  for (const [pattern, tag] of BROWSER_UA_MARKERS) {
    if (pattern.test(ua)) return tag;
  }
  return "normal";
}

/** Visibility metadata extracted from a request's headers. */
export interface SiteLoadVisibility {
  referrer: SiteLoadReferrer;
  browser: SiteLoadBrowser;
  isBot: boolean;
}

/** Extract all visibility fields from a request. */
export function siteLoadVisibility(req: { header: (name: string) => string | null }): SiteLoadVisibility {
  const ua = req.header("user-agent") ?? "";
  return {
    referrer: siteLoadReferrer(req),
    browser: siteLoadBrowser(ua),
    isBot: isBotUserAgent(ua),
  };
}

export interface DocumentRequest {
  method: string;
  pathname: string;
  search: URLSearchParams;
  header: (name: string) => string | null;
}

/**
 * Whether this request is a page load to count: a GET for an HTML document from a browser, not a
 * prefetch or client-side navigation, not our own `?notrack=1` visit, not a skipped page. Bots are no
 * longer dropped here (migration 0018): they are counted with `is_bot = true` in the visibility table,
 * and the existing source/page counters still skip them (the middleware checks `isBot` before posting
 * to those). The only loads still dropped are non-document requests, RSC navigations and prefetches.
 */
export function isCountedLoad(req: DocumentRequest): boolean {
  if (req.method !== "GET") return false;
  if (isSkippedPath(req.pathname)) return false;
  if (req.search.get("notrack") === "1") return false;
  const dest = req.header("sec-fetch-dest");
  if (dest !== null && dest !== "document") return false;
  if (!(req.header("accept") ?? "").includes("text/html")) return false;
  if (req.header("rsc") !== null || req.header("next-router-prefetch") !== null) return false;
  const purpose = req.header("purpose") ?? req.header("sec-purpose") ?? "";
  if (purpose.includes("prefetch")) return false;
  const ua = req.header("user-agent") ?? "";
  if (!ua) return false;
  return true;
}

function pacificParts(now: Date): (type: Intl.DateTimeFormatPartTypes) => string {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Los_Angeles",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    hourCycle: "h23",
  }).formatToParts(now);
  return (type) => parts.find((p) => p.type === type)?.value ?? "";
}

/**
 * Calendar day key in Pacific time (YYYY-MM-DD). The same day as `dayKey()` in siteStatsStore (a test
 * checks it), kept here because that module imports Node APIs the edge middleware can't load.
 */
export function siteLoadDay(now = new Date()): string {
  const part = pacificParts(now);
  return `${part("year")}-${part("month")}-${part("day")}`;
}

/**
 * Hour of that Pacific day, 0 to 23 (migration 0015: counts per hour, so a burst after an upload can be matched).
 * On fall-back day hour 1 holds two real hours (01:xx PDT, then 01:xx PST).
 */
export function siteLoadHour(now = new Date()): number {
  return Number(pacificParts(now)("hour"));
}

/** Posts one increment. Injected in tests; in production a PostgREST RPC call with the service role. */
export type SiteLoadPost = (
  day: string, hour: number, page: string, source: SiteLoadSource,
  referrer: SiteLoadReferrer, browser: SiteLoadBrowser, isBot: boolean,
) => Promise<boolean>;

export function usableEnv(value: string | undefined): string | undefined {
  const trimmed = value?.trim();
  if (!trimmed || trimmed === "[SENSITIVE]" || trimmed.toLowerCase() === "sensitive") return undefined;
  return trimmed;
}

/** The service-role RPC call (`record_site_load`, migrations 0013, 0015, 0016 and 0018), or null when storage isn't configured. */
export function supabaseSiteLoadPost(): SiteLoadPost | null {
  const url = usableEnv(process.env.SUPABASE_URL);
  const key = usableEnv(process.env.SUPABASE_SERVICE_ROLE_KEY);
  if (!url || !key) return null;
  return async (day, hour, page, source, referrer, browser, isBot) => {
    const res = await fetch(`${url}/rest/v1/rpc/record_site_load`, {
      method: "POST",
      headers: { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        p_day: day, p_hour: hour, p_page: page, p_source: source,
        p_referrer: referrer, p_browser: browser, p_is_bot: isBot,
      }),
      cache: "no-store",
    });
    return res.ok;
  };
}

/**
 * Count one page load. Never throws; logs only a fixed string (Security E1-4). Runs inside
 * `event.waitUntil`, after the response is on its way, so it never delays or changes the page.
 *
 * When `visibility.isBot` is true the existing source/page/hour counters are still written (the 7-parameter
 * RPC writes all four tables), so bot traffic is visible everywhere. If Security later wants bots excluded
 * from the legacy counters, the RPC can gate on `p_is_bot` without a site deploy.
 */
export async function recordSiteLoad(
  page: string,
  source: SiteLoadSource,
  visibility: SiteLoadVisibility,
  post: SiteLoadPost | null = supabaseSiteLoadPost(),
  now = new Date(),
): Promise<boolean> {
  if (!post) return false;
  try {
    if (await post(
      siteLoadDay(now), siteLoadHour(now), page, source,
      visibility.referrer, visibility.browser, visibility.isBot,
    )) return true;
  } catch {
    // Fall through to the fixed log line.
  }
  console.error("site load count failed");
  return false;
}
