'use client';

import { useEffect, useRef } from 'react';
import { track } from '@/lib/analytics';
import { pricingCopy } from '@/lib/pricingCopy';
import { AI_MAINTENANCE, AI_MAINTENANCE_NOTE } from '@/lib/aiMaintenance';
import { DownloadCta } from '@/site/dia/DownloadCta';
import { BtnDot } from '@/site/dia/effects';

/** A plan button click. The download buttons are DownloadCta's one-click download, which sends download_cta_clicked. */
export function trackPlanCta(plan: { id: string }): void {
  track('plan_cta_clicked', { plan: plan.id });
}

/**
 * 692: free for everyone. No billing toggle, no prices, no Teams. Two cards: Free and Pro (free with feedback).
 * `paymentsOpen` is kept in the signature for callsite compatibility but ignored (there are no paid plans).
 */
export function PricingPlans({ paymentsOpen: _paymentsOpen }: { paymentsOpen: boolean }) {
  const trackedView = useRef(false);
  const copy = pricingCopy();
  useEffect(() => {
    if (!trackedView.current) {
      trackedView.current = true;
      track('pricing_viewed');
    }
  }, []);

  return (
    <div className="pricing-plans">
      <div className="pricing-plans__intro">
        <h1 id="pricing-title" className="d-serif">{copy.heading.lead}<em className="d-hl">{copy.heading.emphasis}</em>{copy.heading.tail}</h1>
        <p>Free needs no card and no API key.</p>
      </div>
      <h2 className="sr-only">Plans</h2>
      <div className="marketing-plan-grid marketing-plan-grid--core">
        {copy.plans.map((plan) => (
          <article key={plan.id} id={plan.id} className={`marketing-plan-card${plan.featured ? ' featured' : ''}`} {...(plan.id === 'pro' ? { 'data-d-bgswap-trigger': '' } : {})}>
            <span className="plan-badge">{plan.badge}</span>
            <h3>{plan.name}</h3>
            <p className="plan-kicker">{plan.eyebrow}</p>
            <strong className="marketing-plan-price">{plan.price}</strong>
            {plan.note ? <p className="plan-note">{plan.note}</p> : null}
            <small>{plan.detail}</small>
            <ul>{plan.features.map((feature) => <li key={feature}>{feature}</li>)}</ul>
            {plan.after ? <p className="plan-after">{plan.after}</p> : null}
            {plan.href === '/beta' ? (
              <DownloadCta surface="pricing" className={plan.primary ? 'pricing-button d-btn' : 'pricing-button pricing-button--quiet d-btn'} onClick={() => trackPlanCta(plan)}>
                {plan.cta}
              </DownloadCta>
            ) : (
              <a href={plan.href} className="pricing-button pricing-button--quiet d-btn" onClick={() => trackPlanCta(plan)}>
                {plan.cta}
                <BtnDot />
              </a>
            )}
          </article>
        ))}
      </div>
      {AI_MAINTENANCE ? <p className="pricing-disclosure" role="status">{AI_MAINTENANCE_NOTE}</p> : null}
      <p className="pricing-disclosure">{copy.disclosure}</p>
    </div>
  );
}
