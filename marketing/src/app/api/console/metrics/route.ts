import { NextResponse } from "next/server";
import { rejectUnauthorizedAdmin } from "@/lib/adminAuth";
import { getAppUserStats } from "@/lib/appUserStats";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const HEADERS = { "Cache-Control": "no-store, private", "X-Robots-Tag": "noindex" };

/** Console-only app user counts. Requires the WAITLIST_ADMIN_TOKEN bearer. */
export async function GET(request: Request) {
  const rejected = await rejectUnauthorizedAdmin(request);
  if (rejected) return rejected;
  return NextResponse.json({ ok: true, appUsers: await getAppUserStats() }, { headers: HEADERS });
}
