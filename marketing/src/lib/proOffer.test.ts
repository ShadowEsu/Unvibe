import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, it } from "node:test";
import React, { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { InviteFriend } from "@/components/paper/InviteFriend";
import { proSentence, proTryToday } from "./proOffer";

Object.assign(globalThis, { React });

/** Visible text: tags dropped, the apostrophe React escapes put back. */
const text = (element: React.ReactElement) =>
  renderToStaticMarkup(element).replace(/<[^>]+>/g, "").replace(/&#x27;/g, "'").replace(/\s+/g, " ");

const marketingRoot = fileURLToPath(new URL("../..", import.meta.url));

/**
 * Render the Pro surfaces in a subprocess so the AI_MAINTENANCE env var is read fresh.
 * With 692 (free for everyone) there are no paid plans; the flag state no longer matters
 * for the Pro sentence, but the surfaces still render it.
 */
function surfaces(): Record<"beta" | "pricing" | "faq" | "kit", string> {
  const script = [
    'const React = require("react");',
    'const { renderToStaticMarkup } = require("react-dom/server");',
    "Object.assign(globalThis, { React });",
    'const text = (el) => renderToStaticMarkup(el).replace(/<[^>]+>/g, " ").replace(/&#x27;/g, "\'").replace(/\\s+/g, " ");',
    'const Beta = require("@/app/beta/page").default;',
    'const { PricingPlans } = require("@/components/redesign/PricingPlans");',
    'const { faqItems } = require("@/data/faq");',
    'const { kitMarkdown } = require("@/lib/kit");',
    "process.stdout.write(JSON.stringify({",
    "  beta: text(React.createElement(Beta)),",
    "  pricing: text(React.createElement(PricingPlans, { paymentsOpen: false })),",
    '  faq: faqItems.find((item) => item.id === "pro-annual").answer,',
    "  kit: kitMarkdown(),",
    "}));",
  ].join("\n");
  const run = spawnSync(path.join(marketingRoot, "node_modules/.bin/tsx"), ["-e", script], {
    cwd: marketingRoot,
    env: { ...process.env, NEXT_PUBLIC_AI_MAINTENANCE: "" },
    encoding: "utf8",
  });
  assert.equal(run.status, 0, run.stderr);
  return JSON.parse(run.stdout);
}

const rendered = surfaces();

describe("the Pro sentence (692: free for everyone)", () => {
  it("says Pro unlocks free when you share feedback in the app", () => {
    assert.equal(proSentence(), "Pro unlocks free when you share feedback in the app.");
    assert.equal(proTryToday(), null);
  });

  it("appears on /beta, the FAQ and the kit", () => {
    for (const name of ["beta", "faq", "kit"] as const) {
      assert.ok(rendered[name].includes(proSentence()), `${name} lacks the Pro sentence`);
    }
  });

  it("no proTryToday on /pricing (returns null)", () => {
    assert.equal(proTryToday(), null);
  });

  it("no paid dollar prices on /pricing or the FAQ ($0 is allowed)", () => {
    assert.doesNotMatch(rendered.pricing, /\$[1-9]/, "pricing has a paid dollar price");
    assert.doesNotMatch(rendered.faq, /\$[1-9]/, "faq has a paid dollar price");
  });

  it("no 'on sale' or 'payments open' language anywhere", () => {
    for (const name of ["beta", "pricing", "faq", "kit"] as const) {
      assert.doesNotMatch(rendered[name], /on sale|payments open/i, `${name} has old sale language`);
    }
  });

  it("the home invite says free for everyone, not gift months", () => {
    const invite = text(createElement(InviteFriend));
    assert.match(invite, /free for everyone/i);
    assert.doesNotMatch(invite, /free month of Pro/);
    assert.doesNotMatch(invite, /gift code/);
  });
});
