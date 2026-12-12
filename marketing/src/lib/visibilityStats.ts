/**
 * Visibility breakdown: referrer host, in-app browser, and bot counts from the new tables
 * added in migration 0018. Only queried via /api/stats when the caller asks for it and is
 * admin-authenticated. Same privacy shape: aggregate counts, no per-visitor data.
 */
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

let cachedClient: SupabaseClient | null = null;

function supabase(): SupabaseClient | null {
  const url = process.env.SUPABASE_URL?.trim();
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!url || !key) return null;
  cachedClient ??= createClient(url, key, {
    auth: { autoRefreshToken: false, persistSession: false },
    global: { fetch: (input, init) => fetch(input, { ...init, cache: "no-store" }) },
  });
  return cachedClient;
}

interface VisibilityRow {
  day: string;
  referrer: string;
  browser: string;
  is_bot: boolean;
  count: number;
}

interface DownloadVisibilityRow {
  day: string;
  asset: string;
  referrer: string;
  browser: string;
  is_bot: boolean;
  count: number;
}

export interface VisibilityBreakdown {
  loads: {
    byReferrer: Record<string, number>;
    byBrowser: Record<string, number>;
    botCount: number;
    humanCount: number;
    total: number;
  };
  downloads: {
    byReferrer: Record<string, number>;
    byBrowser: Record<string, number>;
    botCount: number;
    humanCount: number;
    total: number;
  };
  /** UTC date range included. */
  since: string;
}

function sumBy<T>(rows: T[], keyFn: (row: T) => string, countFn: (row: T) => number): Record<string, number> {
  const result: Record<string, number> = {};
  for (const row of rows) {
    const key = keyFn(row);
    result[key] = (result[key] ?? 0) + countFn(row);
  }
  return result;
}

/** Last 30 days of visibility data from the site_load_visibility and download_visibility tables. */
export async function getVisibilityBreakdown(): Promise<VisibilityBreakdown | null> {
  const client = supabase();
  if (!client) return null;

  const since = new Date();
  since.setUTCDate(since.getUTCDate() - 30);
  const sinceStr = since.toISOString().slice(0, 10);

  const [loadResult, downloadResult] = await Promise.all([
    client
      .from("site_load_visibility")
      .select("day,referrer,browser,is_bot,count")
      .gte("day", sinceStr)
      .limit(10_000),
    client
      .from("download_visibility")
      .select("day,asset,referrer,browser,is_bot,count")
      .gte("day", sinceStr)
      .limit(10_000),
  ]);

  if (loadResult.error) throw new Error(`visibility load query failed: ${loadResult.error.message}`);
  if (downloadResult.error) throw new Error(`visibility download query failed: ${downloadResult.error.message}`);

  const loads = (loadResult.data ?? []) as VisibilityRow[];
  const downloads = (downloadResult.data ?? []) as DownloadVisibilityRow[];

  const loadTotal = loads.reduce((sum, r) => sum + r.count, 0);
  const loadBots = loads.filter((r) => r.is_bot).reduce((sum, r) => sum + r.count, 0);

  const dlTotal = downloads.reduce((sum, r) => sum + r.count, 0);
  const dlBots = downloads.filter((r) => r.is_bot).reduce((sum, r) => sum + r.count, 0);

  return {
    loads: {
      byReferrer: sumBy(loads, (r) => r.referrer, (r) => r.count),
      byBrowser: sumBy(loads, (r) => r.browser, (r) => r.count),
      botCount: loadBots,
      humanCount: loadTotal - loadBots,
      total: loadTotal,
    },
    downloads: {
      byReferrer: sumBy(downloads, (r) => r.referrer, (r) => r.count),
      byBrowser: sumBy(downloads, (r) => r.browser, (r) => r.count),
      botCount: dlBots,
      humanCount: dlTotal - dlBots,
      total: dlTotal,
    },
    since: sinceStr,
  };
}
