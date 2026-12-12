import { NextResponse } from "next/server";
import { referralCodeFor } from "@/lib/referralCode";
import { waitlistSchema } from "@/lib/waitlistSchema";
import { notifyFounder } from "@/lib/notifyWaitlist";
import { sendWelcomeEmail } from "@/lib/sendWelcomeEmail";
import { NEWSLETTER_CONSENT_VERSION } from "@/lib/newsletterConsent";
import { publicWaitlistFailure } from "@/lib/waitlistErrors";
import {
  recordWaitlistBetaEmail,
  recordWaitlistNotification,
  saveWaitlistEntry,
  type WaitlistEntry,
} from "@/lib/waitlistStore";
import { captureMixpanelServerEvent } from "@/lib/mixpanelServer";
import { isProbeWaitlistEmail } from "@/lib/waitlistProbes";
import { recordGrowthFunnelEvent } from "@/lib/growthFunnelStore";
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

const IP_LIMIT: RateLimitRule = { name: "waitlist-ip", windowSeconds: 60, max: 8 };
const TOO_MANY = "Too many requests. Please try again shortly.";

export async function POST(req: Request) {
  const crossSite = rejectCrossSitePost(req);
  if (crossSite) return crossSite;
  const network = clientNetwork(req);
  const ipLimited = rateLimitRejection(await consumeRateLimit(IP_LIMIT, network), TOO_MANY);
  if (ipLimited) return ipLimited;
  const ipDayLimited = rateLimitRejection(await consumeRateLimit(signupIpDailyRule(), network), DAILY_LIMIT_MESSAGE);
  if (ipDayLimited) return ipDayLimited;

  const parsed = waitlistSchema.safeParse(withNameDefaults(await req.json().catch(() => null)));
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", issues: parsed.error.flatten().fieldErrors },
      { status: 422 }
    );
  }

  const email = parsed.data.email.trim().toLowerCase();
  if (isProbeWaitlistEmail(email, `${parsed.data.firstName} ${parsed.data.lastName}`)) {
    return NextResponse.json({ error: "That email cannot be added to the waitlist." }, { status: 422 });
  }
  const emailLimited = rateLimitRejection(await consumeRateLimit(SIGNUP_EMAIL_LIMIT, email), TOO_MANY);
  if (emailLimited) return emailLimited;
  // The global send ceiling is checked after the save, only for non-duplicate signups that send an email (F9).
  // Duplicates and newsletter-only signups never consume it, so throwaway re-submissions can't exhaust it.
  // Always the HMAC of the posted email, never the stored code: the answer is then the same for a listed and an
  // unlisted email, so it tells nothing about membership (Security F1). A member from before the HMAC change who
  // posts again sees a new code; their old ?ref= link still attributes (referredBy is stored as given).
  const referralCode = referralCodeFor(email);
  const referralInput = parsed.data.referredBy?.trim();
  // Stored as the friend's code, for attribution only (it grants nothing). A typed email becomes that email's code
  // by the same function, with no store read, so what is stored does not depend on whether the friend is listed
  // (Security F1): the friend's code is the HMAC of their email whether they joined before or after this request.
  const referredBy = referralInput?.includes("@") ? referralCodeFor(referralInput) : referralInput?.toLowerCase() || undefined;
  const promoCode = parsed.data.promoCode?.trim().toUpperCase();
  const createdAt = new Date().toISOString();
  const entry: WaitlistEntry = {
    firstName: parsed.data.firstName,
    lastName: parsed.data.lastName,
    email,
    referredBy,
    // Keep every submitted code visible to the founder in admin/CSV. Eligibility
    // for a particular offer is evaluated later, rather than silently discarding
    // a code a waitlist member typed.
    promoCode: promoCode || undefined,
    referralCode,
    utmSource: parsed.data.utmSource || undefined,
    utmMedium: parsed.data.utmMedium || undefined,
    utmCampaign: parsed.data.utmCampaign || undefined,
    createdAt,
    // The schema already refused a newsletter post without `consent: true`.
    newsletterConsent: parsed.data.source === "newsletter"
      ? { source: "newsletter", consentVersion: NEWSLETTER_CONSENT_VERSION, at: createdAt }
      : undefined,
    // Stored only when this request creates the entry; beta invites skip newsletter-created entries.
    signupSource: parsed.data.source,
  };

  try {
    // Records the newsletter consent on an existing entry too.
    const stored = await saveWaitlistEntry(entry);
    if (!stored.duplicate) {
      const notification = await notifyFounder({ ...entry, duplicate: false });
      await recordWaitlistNotification(email, notification).catch((error) => {
        console.error("waitlist notification status write failed", error);
      });
      // Newsletter signups get no email until the newsletter has a postal address (CAN-SPAM).
      if (!entry.newsletterConsent) {
        // Check the global send ceiling before sending (F9): only non-duplicate sends consume a slot.
        const ceiling = emailCeilingRejection(await consumeRateLimit(signupEmailDailyCeiling(), GLOBAL_KEY));
        if (!ceiling) {
          const welcome = await sendWelcomeEmail({ email, referralCode });
          await recordWaitlistBetaEmail(email, {
            status: welcome.sent ? "sent" : "failed",
            at: new Date().toISOString(),
            messageId: welcome.messageId,
            error: welcome.error,
          }).catch((error) => console.error("welcome email status write failed", error));
        }
      }
    }
    // Counted only when this browser allowed analytics (Security U-L1); otherwise nothing about the
    // signup leaves for Mixpanel, and the funnel doesn't record it.
    if (parsed.data.analytics) {
      const completionProps = {
        duplicate: stored.duplicate,
        storage: stored.storage,
        has_referral: Boolean(referredBy),
        has_utm: Boolean(entry.utmSource || entry.utmMedium || entry.utmCampaign),
      };
      // Await so Vercel does not freeze the isolate before the capture request leaves. The funnel counts a person
      // once, at their first join (the Mixpanel event carries `duplicate` for the rest).
      await Promise.all([
        captureMixpanelServerEvent("waitlist_completed", referralCode, completionProps),
        stored.duplicate ? undefined : recordGrowthFunnelEvent("waitlist_completed", referralCode),
      ]);
    }
    // Never return the referral code in the response: it is sent in the welcome email (F8).
    return NextResponse.json({ saved: true });
  } catch (error) {
    console.error("waitlist signup failed", error);
    const failure = publicWaitlistFailure(error);
    return NextResponse.json(failure, { status: failure.status });
  }
}

/** Joining only needs an email; older clients may still send names. */
function withNameDefaults(body: unknown): unknown {
  if (!body || typeof body !== "object") return body;
  return { firstName: "", lastName: "", ...(body as Record<string, unknown>) };
}
