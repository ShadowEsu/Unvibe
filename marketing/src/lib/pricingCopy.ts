import { FREE_MONTHLY_ALLOWANCE, PRO_MONTHLY_ALLOWANCE, SIGNED_OUT_ALLOWANCE } from "@/lib/allowance";

/**
 * Pricing copy (692: "Unvibe is free for everyone"). There are no paid plans and no payments.
 * Two plans: Free, and Pro, which unlocks free when you share feedback in the app.
 * No prices, no Teams. Allowance numbers come only from lib/allowance.
 */

export type PlanCopy = {
  id: "free" | "pro";
  name: string;
  badge: string;
  eyebrow: string;
  price: string;
  detail: string;
  features: readonly string[];
  cta: string;
  featured: boolean;
  primary: boolean;
};

export type PricingCopy = {
  heading: { lead: string; emphasis: string; tail: string };
  description: string;
  plans: readonly PlanCopy[];
  disclosure: string;
};

const FEATURES = {
  free: ["Explain code you select in any app", "New, Beginner, Intermediate and Advanced depths", "Follow-ups and Test me", "Lessons saved to your Library", "Briefs of your Git changes, made on your computer", "\u201CWhy does this exist?\u201D from your Git history", "Your code checked for keys and tokens on your device"],
  pro: ["Everything in Free", "Expert depth", "AI explanations of Git diffs and change Briefs", "Answers that use nearby files", PRO_MONTHLY_ALLOWANCE],
} as const;

export const PRICING_COPY: PricingCopy = {
  heading: { lead: "Free for ", emphasis: "everyone", tail: "." },
  description: "Unvibe is free for everyone. Pro unlocks free when you share feedback in the app. No card, no paid plans.",
  plans: [
    {
      id: "free",
      name: "Free",
      badge: "No card needed",
      eyebrow: "Understand the code in front of you.",
      price: "Free",
      detail: `${SIGNED_OUT_ALLOWANCE}, then ${FREE_MONTHLY_ALLOWANCE} when you sign in. No card and no separate API key.`,
      features: FEATURES.free,
      cta: "Download free",
      featured: false,
      primary: true,
    },
    {
      id: "pro",
      name: "Pro",
      badge: "Free with feedback",
      eyebrow: "Go deeper and keep the context.",
      price: "Free",
      detail: "Sign in and share feedback in the app to unlock Pro.",
      features: FEATURES.pro,
      cta: "Download free",
      featured: true,
      primary: false,
    },
  ],
  disclosure: "Unvibe is free. There are no paid plans and no payments. Pro unlocks free when you share feedback in the app.",
};
