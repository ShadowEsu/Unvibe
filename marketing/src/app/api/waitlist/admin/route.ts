import { NextResponse } from "next/server";
import { rejectUnauthorizedAdmin, waitlistAdminOpenAccess } from "@/lib/adminAuth";
import { notifyFounder } from "@/lib/notifyWaitlist";
import {
  deleteWaitlistEntry,
  listWaitlistEntries,
  recordWaitlistNotification,
} from "@/lib/waitlistStore";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const rejected = await rejectUnauthorizedAdmin(request);
  if (rejected) return rejected;

  try {
    const entries = await listWaitlistEntries();
    return NextResponse.json(
      {
        entries,
        total: entries.length,
        generatedAt: new Date().toISOString(),
        openAccess: waitlistAdminOpenAccess(),
      },
      { headers: { "Cache-Control": "no-store, private", "X-Robots-Tag": "noindex" } }
    );
  } catch (error) {
    console.error("waitlist admin list failed", error);
    return NextResponse.json(
      { error: "Could not load waitlist" },
      { status: 500, headers: { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" } }
    );
  }
}

export async function POST(request: Request) {
  const rejected = await rejectUnauthorizedAdmin(request);
  if (rejected) return rejected;

  const body = (await request.json().catch(() => null)) as { email?: unknown } | null;
  if (typeof body?.email !== "string") {
    return NextResponse.json({ error: "Email is required" }, { status: 422 });
  }

  try {
    const entry = (await listWaitlistEntries()).find((item) => item.email === body.email);
    if (!entry) return NextResponse.json({ error: "Signup not found" }, { status: 404 });
    const notification = await notifyFounder({ ...entry, duplicate: false });
    await recordWaitlistNotification(entry.email, notification);
    return NextResponse.json(
      { notification },
      { headers: { "Cache-Control": "no-store, private", "X-Robots-Tag": "noindex" } }
    );
  } catch (error) {
    console.error("waitlist notification retry failed", error);
    return NextResponse.json({ error: "Could not retry notification" }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  const rejected = await rejectUnauthorizedAdmin(request);
  if (rejected) return rejected;

  const body = (await request.json().catch(() => null)) as { email?: unknown } | null;
  if (typeof body?.email !== "string" || !body.email.trim()) {
    return NextResponse.json({ error: "Email is required" }, { status: 422 });
  }

  try {
    const deleted = await deleteWaitlistEntry(body.email);
    if (!deleted) return NextResponse.json({ error: "Signup not found" }, { status: 404 });
    return NextResponse.json(
      { deleted: true, email: body.email.trim().toLowerCase() },
      { headers: { "Cache-Control": "no-store, private", "X-Robots-Tag": "noindex" } }
    );
  } catch (error) {
    console.error("waitlist delete failed", error);
    return NextResponse.json({ error: "Could not delete signup" }, { status: 500 });
  }
}
