import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { consumeRateLimit, type RateLimitRule } from "./rateLimit";

function configuredToken(): string {
  return process.env.WAITLIST_ADMIN_TOKEN?.trim() ?? "";
}

/**
 * Administrative waitlist data is private. Access is denied until a production
 * token is configured, then granted only to a matching Bearer credential.
 */
export function isWaitlistAdminAuthorized(authorization: string | null): boolean {
  const token = configuredToken();
  const match = authorization?.match(/^Bearer\s+(.+)$/i);
  const suppliedToken = match?.[1]?.trim() ?? "";

  if (!token || !suppliedToken) return false;

  const expected = Buffer.from(token);
  const supplied = Buffer.from(suppliedToken);
  return expected.length === supplied.length && timingSafeEqual(expected, supplied);
}

export function waitlistAdminOpenAccess(): boolean {
  return false;
}

/**
 * Failed-attempt throttle shared by every admin route, stored in Supabase so it works across
 * serverless instances. Only consumed on auth failure; successful requests never touch it.
 */
const ADMIN_AUTH_FAIL: RateLimitRule = { name: "admin-auth-fail", windowSeconds: 300, max: 10 };

function adminClientNetwork(request: Request): string {
  return request.headers.get("x-forwarded-for")?.split(",")[0]?.trim()
    ?? request.headers.get("x-real-ip")?.trim() ?? "local";
}

/**
 * Gate for admin routes: returns null when authorized, or a 401/429 Response when not.
 * Throttles failed attempts across all admin endpoints (10 per 5 minutes per IP).
 */
export async function rejectUnauthorizedAdmin(request: Request): Promise<NextResponse | null> {
  if (isWaitlistAdminAuthorized(request.headers.get("authorization"))) return null;
  const network = adminClientNetwork(request);
  const result = await consumeRateLimit(ADMIN_AUTH_FAIL, network);
  if (result === "limited") {
    return NextResponse.json({ error: "Too many attempts. Try again later." }, { status: 429, headers: { "Cache-Control": "no-store" } });
  }
  return NextResponse.json({ error: "Unauthorized" }, { status: 401, headers: { "Cache-Control": "no-store" } });
}
