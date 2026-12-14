import { NextResponse } from "next/server";
import { isWaitlistAdminAuthorized } from "@/lib/adminAuth";
import { getBetaInstallCounts } from "@/lib/betaInstallStats";
import { getSiteStats } from "@/lib/siteStatsStore";
import { getPublicAnalytics } from "@/lib/publicAnalyticsStore";
import { getGrowthFunnel } from "@/lib/growthFunnel";
import { getDownloadStats } from "@/lib/downloadStats";
import { getVisibilityBreakdown } from "@/lib/visibilityStats";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const stats = await getSiteStats();
    const url = new URL(req.url);
    // Funnel and visibility aggregates are opt-in and admin-gated to avoid loading
    // waitlist/visibility storage for every dashboard refresh.
    const includeWaitlist = url.searchParams.get("include") === "waitlist";
    const includeVisibility = url.searchParams.has("visibility");
    const needsAuth = includeWaitlist || includeVisibility;
    if (needsAuth && !isWaitlistAdminAuthorized(req.headers.get("authorization"))) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401, headers: { "Cache-Control": "no-store" } });
    }
    const publicAnalytics = includeWaitlist ? await getPublicAnalytics() : undefined;
    const installs = includeWaitlist ? await getBetaInstallCounts() : undefined;
    const funnel = includeWaitlist ? await getGrowthFunnel() : undefined;
    const downloads = includeWaitlist ? await getDownloadStats() : undefined;
    const visibility = includeVisibility ? await getVisibilityBreakdown() : undefined;
    return NextResponse.json(
      { ok: true, stats, ...publicAnalytics, installs, funnel, downloads, visibility },
      {
        headers: {
          "Cache-Control": needsAuth ? "no-store, private" : "public, s-maxage=15, stale-while-revalidate=45",
        },
      },
    );
  } catch (error) {
    console.error("stats load failed", error);
    return NextResponse.json({ error: "Could not load stats" }, { status: 500 });
  }
}
