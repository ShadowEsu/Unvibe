import { NextResponse } from "next/server";
import { referralCodeFor } from "@/lib/referralCode";
import { z } from "zod";
import { findBetaDownload, saveBetaDownload, type BetaDownloadEntry } from "@/lib/betaDownloadStore";
import { BETA_INSTALL_TAG, BETA_MAC_DOWNLOAD_URL } from "@/lib/betaInstallScript";
import { scheduleSetupReminder } from "@/lib/sendBetaDownloadEmail";
import { sendWelcomeEmail } from "@/lib/sendWelcomeEmail";
import { recordWaitlistBetaEmail, saveWaitlistEntry } from "@/lib/waitlistStore";
import { clientNetwork, DAILY_LIMIT_MESSAGE, emailCeilingRejection, rateLimitRejection, rejectCrossSitePost } from "@/lib/publicForm";
import {
  consumeRateLimit,
  GLOBAL_KEY,
  SIGNUP_EMAIL_LIMIT,
  signupEmailDailyCeiling,
  signupIpDailyRule,
  type RateLimitRule,
} from "@/lib/rateLimit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// The on-page link is the same pinned build the site's buttons and install scripts serve: no env
// override, so a stale variable can't send an older build logged as this release. The email links
// /beta instead, which picks the build for the reader's OS (a Mac .dmg can't run on Windows).
const release = BETA_INSTALL_TAG.replace(/^v/, "");
const schema = z.object({
  firstName: z.string().trim().max(80).optional().default(""),
  email: z.string().trim().email().max(240),
  // The friend's code from their ?ref= link (app gift code or legacy waitlist code). Kept for
  // attribution only: Pro months come from entering the gift code in the signed-in app.
  referredBy: z.string().trim().regex(/^([a-f0-9]{8}|[A-Za-z0-9_-]{16})?$/).optional().default(""),
  // The "Also email me one setup tip tomorrow" box. Only a literal true schedules the tip; a
  // missing field (older pages, other clients) is no, never a 422 (zod 4 makes a bare transform required).
  reminder: z.unknown().optional().transform((value) => value === true),
});

const IP_LIMIT: RateLimitRule = { name: "beta-download-ip", windowSeconds: 60, max: 6 };
const TOO_MANY = "Too many download requests. Try again shortly.";

export async function POST(request: Request) {
  const crossSite = rejectCrossSitePost(request);
  if (crossSite) return crossSite;
  const network = clientNetwork(request);
  const ipLimited = rateLimitRejection(await consumeRateLimit(IP_LIMIT, network), TOO_MANY);
  if (ipLimited) return ipLimited;
  const ipDayLimited = rateLimitRejection(await consumeRateLimit(signupIpDailyRule(), network), DAILY_LIMIT_MESSAGE);
  if (ipDayLimited) return ipDayLimited;
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Enter a valid email." }, { status: 422 });

  const email = parsed.data.email.toLowerCase();
  // Hidden founder metric rows live on the waitlist under this domain.
  if (email.endsWith("@unvibe.internal")) return NextResponse.json({ error: "Enter a valid email." }, { status: 422 });
  const emailLimited = rateLimitRejection(await consumeRateLimit(SIGNUP_EMAIL_LIMIT, email), TOO_MANY);
  if (emailLimited) return emailLimited;
  // The global send ceiling is checked after the duplicate check, only for first-time sends (F9).
  const existing = await findBetaDownload(email, release).catch(() => null);
  // Always the HMAC of the posted email (lib/referralCode.ts), never a stored code, so the answer is the same whether
  // or not the email is known (Security F1). Shown upper-case on the card, stored lower-case on the waitlist.
  const code = referralCodeFor(email).toUpperCase();
  const setupTip = parsed.data.reminder;
  const delivery = existing?.emailSentAt
    ? { sent: true, messageId: existing.emailMessageId }
    : await (async () => {
        // Check the global send ceiling before sending (F9): re-sends to known emails don't consume a slot.
        const ceiling = emailCeilingRejection(await consumeRateLimit(signupEmailDailyCeiling(), GLOBAL_KEY));
        if (ceiling) return { sent: false, error: "Daily email limit reached." };
        return sendWelcomeEmail({ email, referralCode: code.toLowerCase(), downloadUrl: "https://unvibe.site/beta", release, setupTipFollows: setupTip });
      })();
  if (setupTip && !existing?.emailSentAt && delivery.sent) await scheduleSetupReminder(email, code).catch(() => undefined);

  const entry: BetaDownloadEntry = {
    firstName: parsed.data.firstName,
    email,
    platform: "mac",
    release,
    referralCode: code,
    createdAt: existing?.createdAt || new Date().toISOString(),
    emailSentAt: existing?.emailSentAt || (delivery.sent ? new Date().toISOString() : undefined),
    emailMessageId: existing?.emailMessageId || delivery.messageId,
  };
  await saveBetaDownload(entry).catch((error) => console.error("beta download record failed", error));
  // Everyone who downloads is on the waitlist too. referred_by is attribution only; it grants nothing.
  await saveWaitlistEntry({
    firstName: parsed.data.firstName,
    lastName: "",
    email,
    referralCode: code.toLowerCase(),
    referredBy: parsed.data.referredBy || undefined,
    utmSource: "download",
    createdAt: new Date().toISOString(),
  }).catch((error) => console.error("download waitlist record failed", error));
  if (!existing?.emailSentAt) {
    await recordWaitlistBetaEmail(email, {
      status: delivery.sent ? "sent" : "failed",
      at: new Date().toISOString(),
      messageId: delivery.messageId,
      error: "error" in delivery ? delivery.error : undefined,
    }).catch(() => undefined);
  }

  // Never return the referral code in the response: it is sent in the welcome email (F8).
  return NextResponse.json({
    downloadUrl: BETA_MAC_DOWNLOAD_URL,
    emailSent: delivery.sent,
    emailNotice: delivery.sent ? "Install steps sent to your inbox." : "Your download is ready. Email delivery is temporarily unavailable.",
  }, { headers: { "Cache-Control": "no-store" } });
}
