import { NextResponse } from "next/server";
import { rejectUnauthorizedAdmin } from "@/lib/adminAuth";
import { getBetaInstallCounts } from "@/lib/betaInstallStats";
import { getSiteStats } from "@/lib/siteStatsStore";
import { getPublicAnalytics } from "@/lib/publicAnalyticsStore";
import { getGrowthFunnel } from "@/lib/growthFunnel";
import { getDownloadStats } from "@/lib/downloadStats";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const stats = await getSiteStats();
    // The normal admin dashboard only needs traffic totals. Funnel aggregates
    // are opt-in to avoid loading waitlist storage for every dashboard refresh.
    const includeWaitlist = new URL(req.url).searchParams.get("include") === "waitlist";
    if (includeWaitlist) {
      const rejected = await rejectUnauthorizedAdmin(req);
      if (rejected) return rejected;
    }
    const publicAnalytics = includeWaitlist ? await getPublicAnalytics() : undefined;
    const installs = includeWaitlist ? await getBetaInstallCounts() : undefined;
    const funnel = includeWaitlist ? await getGrowthFunnel() : undefined;
    const downloads = includeWaitlist ? await getDownloadStats() : undefined;
    return NextResponse.json(
      { ok: true, stats, ...publicAnalytics, installs, funnel, downloads },
      {
        headers: {
          // The console dashboard polls this; avoid CDN serving stale install/waitlist totals.
          "Cache-Control": includeWaitlist ? "no-store, private" : "public, s-maxage=15, stale-while-revalidate=45",
        },
      },
    );
  } catch (error) {
    console.error("stats load failed", error);
    return NextResponse.json({ error: "Could not load stats" }, { status: 500 });
  }
}
