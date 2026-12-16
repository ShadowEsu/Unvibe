import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, it } from "node:test";
import { PRO_SENTENCE } from "./proOffer";

const marketingRoot = fileURLToPath(new URL("../..", import.meta.url));

type Surface = "home" | "beta" | "pricing" | "faq" | "kit" | "llms" | "llmsFull" | "terms" | "refund" | "invite";

/**
 * Render the surfaces that talk about plans in a subprocess so the AI_MAINTENANCE env var is read fresh
 * (it changes the kit's call to action), as visible text.
 */
function surfaces(): Record<Surface, string> {
  const script = [
    'const React = require("react");',
    'const { renderToStaticMarkup } = require("react-dom/server");',
    "Object.assign(globalThis, { React });",
    'const text = (el) => renderToStaticMarkup(el).replace(/<[^>]+>/g, " ").replace(/&#x27;/g, "\'").replace(/&quot;/g, "\\"").replace(/\\s+/g, " ");',
    'const { Home } = require("@/site/dia/Home");',
    'const { PRICING_COPY } = require("@/lib/pricingCopy");',
    'const Beta = require("@/app/beta/page").default;',
    'const Terms = require("@/app/terms/page").default;',
    'const Refund = require("@/app/refund/page").default;',
    'const { PricingPlans } = require("@/components/redesign/PricingPlans");',
    'const { InviteFriend } = require("@/components/paper/InviteFriend");',
    'const { faqItems } = require("@/data/faq");',
    'const { kitMarkdown } = require("@/lib/kit");',
    'const { llmsTxt, llmsFullTxt } = require("@/lib/llmsText");',
    "process.stdout.write(JSON.stringify({",
    "  home: text(React.createElement(Home, { copy: PRICING_COPY, faq: [], explain: [] })),",
    "  beta: text(React.createElement(Beta)),",
    "  pricing: text(React.createElement(PricingPlans)),",
    '  faq: faqItems.filter((item) => item.category === "pricing" || item.id === "teams").map((item) => item.question + " " + item.answer).join("\\n"),',
    "  kit: kitMarkdown(),",
    "  llms: llmsTxt(),",
    "  llmsFull: llmsFullTxt(),",
    "  terms: text(React.createElement(Terms)),",
    "  refund: text(React.createElement(Refund)),",
    "  invite: text(React.createElement(InviteFriend)),",
    "}));",
  ].join("\n");
  const run = spawnSync(path.join(marketingRoot, "node_modules/.bin/tsx"), ["-e", script], {
    cwd: marketingRoot,
    env: { ...process.env, NEXT_PUBLIC_AI_MAINTENANCE: "" },
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
  });
  assert.equal(run.status, 0, run.stderr);
  return JSON.parse(run.stdout);
}

const rendered = surfaces();
const names = Object.keys(rendered) as Surface[];

describe("free for everyone on every plan surface (692)", () => {
  it("the home hero leads with the free banner", () => {
    assert.match(rendered.home, /Unvibe is free\. For everyone\. Pro unlocks free when you share feedback\./);
  });

  it("the Pro sentence is on /beta, the FAQ, the kit and llms.txt", () => {
    for (const name of ["beta", "faq", "kit", "llms", "llmsFull"] as const) {
      assert.ok(rendered[name].includes(PRO_SENTENCE), `${name} lacks the Pro sentence`);
    }
  });

  it("llms.txt states the price as free, with no paid plans", () => {
    assert.match(rendered.llms, /^- Price: Free for everyone\. There are no paid plans and no payments\./m);
  });

  it("no Unvibe price, paid plan, Teams plan or checkout anywhere", () => {
    for (const name of names) {
      // The kit lists startup-program support amounts, which are not Unvibe prices, so only plan wording is checked there.
      if (name !== "kit") assert.doesNotMatch(rendered[name], /\$\s?[0-9]/, `${name} shows a dollar amount`);
      assert.doesNotMatch(rendered[name], /\/month|per seat|billed|on sale|payments open|coming later|upgrade to|checkout|Stripe|donat/i, `${name} has paid-plan language`);
      assert.doesNotMatch(rendered[name], /Teams (is coming|workspace)|Teams:|private beta/i, `${name} offers Teams or a private beta`);
    }
  });

  it("stays inside the wording limits", () => {
    for (const name of names) {
      assert.doesNotMatch(rendered[name], /non-?profit|open[- ]source|\bfounder\b|\bCEO\b/i, `${name} breaks a wording limit`);
    }
  });

  it("the legal pages say there are no paid plans now", () => {
    assert.match(rendered.terms, /There are no paid plans now, and Unvibe takes no payments\./);
    assert.match(rendered.refund, /There are no paid plans now, and Unvibe takes no payments\./);
  });
});
