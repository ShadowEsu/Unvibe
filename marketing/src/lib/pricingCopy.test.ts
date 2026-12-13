import assert from "node:assert/strict";
import { describe, it } from "node:test";
import React, { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { PricingPlans } from "@/components/redesign/PricingPlans";
import { pricingCopy } from "./pricingCopy";

Object.assign(globalThis, { React });

/** The rendered /pricing card for one plan, from its article tag to the next. */
function planCard(id: string): string {
  const markup = renderToStaticMarkup(createElement(PricingPlans, { paymentsOpen: false }));
  const start = markup.indexOf(`<article id="${id}"`);
  assert.ok(start >= 0, `no card ${id}`);
  return markup.slice(start, markup.indexOf("</article>", start));
}

function allText(): string {
  const copy = pricingCopy();
  return [
    copy.heading.lead + copy.heading.emphasis + copy.heading.tail,
    copy.description, copy.disclosure,
    ...copy.plans.map((p) => [p.name, p.badge, p.eyebrow, p.price, p.detail, p.note ?? "", p.after ?? "", ...p.features].join(" ")),
  ].join("\n");
}

describe("pricing copy (692: free for everyone)", () => {
  const copy = pricingCopy();
  const text = allText();

  it("has no paid dollar prices ($0 is allowed)", () => {
    assert.doesNotMatch(text, /\$[1-9]/, "copy has a paid dollar price");
    const markup = renderToStaticMarkup(createElement(PricingPlans, { paymentsOpen: false }));
    assert.doesNotMatch(markup, /\$[1-9]/, "rendered pricing has a paid dollar price");
  });

  it("has no paid plan language", () => {
    assert.doesNotMatch(text, /upgrade|renew|checkout|\bbuy\b|subscribe|cancel|billing|on sale/i);
  });

  it("says free for everyone", () => {
    const heading = copy.heading.lead + copy.heading.emphasis + copy.heading.tail;
    assert.match(heading, /free for everyone/i);
    assert.match(copy.description, /free for everyone/i);
  });

  it("Pro card says free with feedback", () => {
    const pro = copy.plans.find((p) => p.id === "pro");
    assert.ok(pro, "no Pro plan");
    assert.equal(pro.price, "Free");
    assert.match(pro.badge, /feedback/i);
    assert.match(pro.detail, /feedback/i);
  });

  it("has a Teams card marked coming later", () => {
    const teams = copy.plans.find((p) => p.id === "teams");
    assert.ok(teams, "no Teams plan");
    assert.match(teams.badge, /coming later/i);
    assert.match(teams.detail, /coming later/i);
  });

  it("has no Monthly/Annual toggle", () => {
    const markup = renderToStaticMarkup(createElement(PricingPlans, { paymentsOpen: false }));
    assert.doesNotMatch(markup, /radiogroup/);
    assert.doesNotMatch(markup, /Monthly|Annual/);
  });

  it("both cards link to /beta for download", () => {
    for (const plan of copy.plans) {
      assert.equal(plan.href, "/beta");
    }
  });

  it("Free card has the right allowance numbers", () => {
    const freeCard = planCard("free");
    assert.match(freeCard, /50 explanations in your first 30 days without signing in, then 50 explanations a month when you sign in/);
  });

  it("disclosure mentions free and feedback", () => {
    assert.match(copy.disclosure, /free/i);
    assert.match(copy.disclosure, /feedback/i);
  });

  it("termsNote is null (nothing to bill)", () => {
    assert.equal(copy.termsNote, null);
  });

  it("paymentsOpen argument is ignored", () => {
    const open = pricingCopy(true);
    const closed = pricingCopy(false);
    assert.deepEqual(open, closed);
  });
});
