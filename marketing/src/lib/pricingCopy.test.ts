import assert from "node:assert/strict";
import { describe, it } from "node:test";
import React, { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { PricingPlans } from "@/components/redesign/PricingPlans";
import { FREE_MONTHLY_ALLOWANCE, PRO_MONTHLY_ALLOWANCE, SIGNED_OUT_ALLOWANCE } from "@/lib/allowance";
import { PRICING_COPY } from "./pricingCopy";
import { PRO_SENTENCE } from "./proOffer";

Object.assign(globalThis, { React });

const markup = renderToStaticMarkup(createElement(PricingPlans));

/** The rendered /pricing card for one plan, from its article tag to the next. */
function planCard(id: string): string {
  const start = markup.indexOf(`<article id="${id}"`);
  assert.ok(start >= 0, `no card ${id}`);
  return markup.slice(start, markup.indexOf("</article>", start));
}

describe("/pricing (692: free for everyone, no payments)", () => {
  it("shows exactly two plans, Free and Pro, and no Teams", () => {
    assert.deepEqual(PRICING_COPY.plans.map((plan) => plan.id), ["free", "pro"]);
    assert.equal((markup.match(/<article /g) ?? []).length, 2);
    assert.doesNotMatch(markup, /Teams/);
  });

  it("shows no price and no paid-plan action anywhere", () => {
    assert.doesNotMatch(markup, /\$\s?\d|USD|\/month|per month|a year|annual/i);
    assert.doesNotMatch(markup, /upgrade|renew|checkout|\bbuy\b|purchase|subscri|cancel|billing|on sale|coming later|trial|donat/i);
    assert.doesNotMatch(markup, /radiogroup/, "no billing interval toggle");
  });

  it("says free for everyone, and the Pro card carries the full Pro sentence beside its short label", () => {
    assert.match(markup, /Free for <em[^>]*>everyone<\/em>\./);
    assert.match(PRICING_COPY.description, /free for everyone/i);
    assert.match(planCard("pro"), /Free with feedback/);
    assert.ok(planCard("pro").includes(PRO_SENTENCE), "the Pro card lacks the Pro sentence");
    assert.match(PRICING_COPY.disclosure, /no paid plans and no payments/);
  });

  it("every plan button is the free download", () => {
    for (const id of ["free", "pro"]) {
      const card = planCard(id);
      assert.match(card, /href="\/beta"/, `${id} button is not the download`);
      assert.match(card, />Download free</);
    }
  });

  it("states the real allowances", () => {
    assert.ok(planCard("free").includes(`${SIGNED_OUT_ALLOWANCE}, then ${FREE_MONTHLY_ALLOWANCE} when you sign in`));
    assert.ok(planCard("pro").includes(PRO_MONTHLY_ALLOWANCE));
  });
});
