import type { Metadata } from "next";
import { PricingPlans } from "@/components/redesign/PricingPlans";
import { DiaMotion } from "@/site/dia/motion/DiaMotion";
import { PRICING_COPY } from "@/lib/pricingCopy";
import { OG_CARDS, pageMetadata } from "@/lib/pageMeta";

export const metadata: Metadata = pageMetadata({
  path: "/pricing",
  card: OG_CARDS.pricing,
  title: "Unvibe Pricing: Free for Everyone",
  absolute: true,
  description: PRICING_COPY.description,
});

/**
 * Direction D pricing (plan mock 10; ANIMATIONS #31): one heading, then the plan cards. Hovering or focusing the Pro
 * card fades Van Gogh's Irises in full-bleed behind the page (public domain, credited while it shows) and the heading
 * turns white over a soft scrim; leaving restores the page. Visual only: no button changes what it does.
 */
export default function PricingPage() {
  return (
    <div className="d d-page dp-page" data-d-bgswap-root="">
      <DiaMotion />
      <div className="dp__bg" data-d-bgswap="" aria-hidden="true" />
      <p className="dp__credit" data-d-bgswap="" aria-hidden="true">Irises, Vincent van Gogh, 1889 · public domain</p>
      <article className="dp" aria-labelledby="pricing-title">
        <PricingPlans />
      </article>
    </div>
  );
}
