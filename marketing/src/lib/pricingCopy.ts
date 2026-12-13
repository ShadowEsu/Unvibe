import { FREE_MONTHLY_ALLOWANCE, PRO_MONTHLY_ALLOWANCE, SIGNED_OUT_ALLOWANCE } from "@/lib/allowance";
import { proTryToday } from "@/lib/proOffer";

/**
 * Pricing copy (692: "Unvibe is free for everyone"). There are no paid plans. Free is $0.
 * Pro unlocks free when you share feedback. Teams is hidden ("coming later").
 * No dollar prices appear anywhere. Allowance numbers come only from lib/allowance.
 */

export type PlanCopy = {
  id: "free" | "pro" | "teams";
  name: string;
  badge: string;
  eyebrow: string;
  price: string;
  detail: string;
  features: readonly string[];
  cta: string;
  href: string;
  note?: string;
  after?: string;
  featured: boolean;
  primary: boolean;
};

export type PricingCopy = {
  heading: { lead: string; emphasis: string; tail: string };
  description: string;
  plans: readonly PlanCopy[];
  disclosure: string;
  termsNote: string | null;
};

const FEATURES = {
  free: ["Explain code you select in any app", "New, Beginner, Intermediate and Advanced depths", "Follow-ups and Test me", "Lessons saved to your Library", "Briefs of your Git changes, made on your computer", "\u201CWhy does this exist?\u201D from your Git history", "Your code checked for keys and tokens on your device"],
  pro: ["Everything in Free", "Expert depth", "AI explanations of Git diffs and change Briefs", "Answers that use nearby files", PRO_MONTHLY_ALLOWANCE],
} as const;

const free: PlanCopy = {
  id: "free",
  name: "Free",
  badge: "No card needed",
  eyebrow: "Understand the code in front of you.",
  price: "$0",
  detail: `${SIGNED_OUT_ALLOWANCE}, then ${FREE_MONTHLY_ALLOWANCE} when you sign in. No card and no separate API key.`,
  features: FEATURES.free,
  cta: "Download free",
  href: "/beta",
  featured: false,
  primary: true,
};

const FREE_FOR_EVERYONE: PricingCopy = {
  heading: { lead: "Free for ", emphasis: "everyone", tail: "." },
  description: "Unvibe is free for everyone. Pro unlocks when you share feedback in the app. No card, no paid plans.",
  plans: [
    free,
    { id: "pro", name: "Pro", badge: "Free with feedback", eyebrow: "Go deeper and keep the context.", price: "Free", note: "Share feedback to unlock", detail: "Share feedback in the app to unlock Pro.", features: FEATURES.pro, after: proTryToday() ?? undefined, cta: "Download free", href: "/beta", featured: true, primary: false },
    { id: "teams", name: "Teams", badge: "Coming later", eyebrow: "Share a workspace and see who reviewed what.", price: "", note: "Coming later", detail: "Teams workspace for your group. Coming later.", features: ["One shared workspace", "Invites for your team", "Who reviewed what (metadata only)"], cta: "Download free", href: "/beta", featured: false, primary: false },
  ],
  disclosure: "Unvibe is free. Pro unlocks when you share feedback in the app.",
  termsNote: null,
};

export function pricingCopy(_paymentsOpen?: boolean): PricingCopy {
  return FREE_FOR_EVERYONE;
}
