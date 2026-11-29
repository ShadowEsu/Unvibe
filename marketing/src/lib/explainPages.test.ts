import assert from "node:assert/strict";
import { describe, it } from "node:test";
import React, { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import sitemap from "@/app/sitemap";
import { TryIt } from "@/components/paper/TryIt";
import { EXPLAIN_PATHS, explainHeadingText, explainLanguage, explainLinks, explainPages } from "./explainPages";
import { languages } from "./languages";
// The API's own check (marketing can't import web through "@/"; this file only needs node:crypto).
import { looksSecret } from "../../../web/src/lib/tryDemo";

// tsx compiles the components' JSX to React.createElement (tsconfig has jsx: preserve for Next),
// so rendering them here needs React in scope.
Object.assign(globalThis, { React });

// What the home page has always preloaded. If this fails, the home Try it box changed.
const HOME_SAMPLE = `function debounce(fn, ms) {
  let timer;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), ms);
  };
}`;

const ENTITIES: Record<string, string> = { "&lt;": "<", "&gt;": ">", "&quot;": '"', "&#x27;": "'", "&amp;": "&" };

/** The text a rendered Try it box opens with, as the visitor sees it. */
function textareaText(html: string): string | undefined {
  return /<textarea[^>]*>([\s\S]*?)<\/textarea>/.exec(html)?.[1]?.replace(/&(lt|gt|quot|#x27|amp);/g, (entity) => ENTITIES[entity] ?? entity);
}

describe("explain pages", () => {
  it("each has a unique id that is a language in languages.ts", () => {
    const ids = explainPages.map((page) => page.id);
    assert.equal(new Set(ids).size, ids.length, `duplicate ids: ${ids.join(", ")}`);
    for (const page of explainPages) {
      assert.match(page.id, /^[a-z0-9-]+$/, page.id);
      assert.ok(languages.some((language) => language.id === page.id), `${page.id} is not in languages.ts`);
    }
  });

  it("each sample fits the Try it box and the public demo's limits", () => {
    const limit = Number(/<textarea[^>]*maxLength="(\d+)"/i.exec(renderToStaticMarkup(createElement(TryIt)))?.[1]);
    assert.equal(limit, 1500);
    for (const page of explainPages) {
      const lines = page.sample.split("\n");
      assert.ok(page.sample.trim().length > 0, `${page.id}: empty sample`);
      assert.ok(page.sample.length <= limit, `${page.id}: ${page.sample.length} characters, the box takes ${limit}`);
      assert.ok(lines.length >= 8 && lines.length <= 25, `${page.id}: ${lines.length} lines, want 8 to 25 (the demo takes up to 60)`);
      assert.equal(page.sample, page.sample.trim(), `${page.id}: leading or trailing blank lines`);
    }
  });

  it("each meta description fits a search result: 120 to 160 characters (growth's rank plan #4)", () => {
    for (const page of explainPages) {
      const n = page.description.length;
      assert.ok(n >= 120 && n <= 160, `${page.id}: description is ${n} characters, want 120 to 160`);
    }
  });

  it("are not near copies of each other", () => {
    for (const field of ["sample", "lead", "description", "sampleSummary", "fileName", "watchOut"] as const) {
      const values = explainPages.map((page) => page[field]);
      assert.equal(new Set(values).size, values.length, `two pages share a ${field}`);
    }
    const notes = explainPages.flatMap((page) => [...page.notes, ...page.shows.map((shown) => shown.text)]);
    assert.equal(new Set(notes).size, notes.length, "two pages share a note");
  });

  it("only claim concepts the language lists, at least two per page", () => {
    for (const page of explainPages) {
      const { concepts } = explainLanguage(page);
      assert.ok(page.shows.length >= 2, `${page.id}: shows ${page.shows.length} concepts`);
      for (const { concept } of page.shows) assert.ok(concepts.includes(concept), `${page.id}: "${concept}" is not in its concepts`);
    }
  });

  it("close every `code` span in the copy", () => {
    for (const page of explainPages) {
      for (const text of [page.lead, page.description, page.sampleSummary, page.watchOut, ...page.notes, ...page.shows.map((shown) => shown.text)]) {
        assert.equal(text.split("`").length % 2, 1, `${page.id}: unbalanced backtick in "${text}"`);
      }
    }
  });

  it("keep each `code` span in the lead short enough to fit unbroken at 320 px", () => {
    // explain.css keeps lead code on one line (white-space: nowrap), so a long span pushes the hero past the screen
    for (const page of explainPages) {
      for (const span of page.lead.split("`").filter((_, i) => i % 2 === 1)) {
        assert.ok(span.length <= 14, `${page.id}: lead code "${span}" is ${span.length} characters, at most 14 fit at 320 px`);
      }
    }
  });

  it("only list related pages that exist, never themselves, each once and at most 4", () => {
    const ids = new Set(explainPages.map((page) => page.id));
    for (const { id, related = [] } of explainPages) {
      assert.ok(related.length <= 4, `${id}: ${related.length} related pages, the row fits 4`);
      assert.equal(new Set(related).size, related.length, `${id}: a related page twice`);
      for (const other of related) {
        assert.notEqual(other, id, `${id} lists itself as related`);
        assert.ok(ids.has(other), `${id}: related page "${other}" has no /explain page`);
      }
    }
  });

  it("keeps commands, flags and hyphenated names whole on a narrow screen, breaking a long file name only before its extension", () => {
    const text = (id: string) => explainHeadingText(explainPages.find((page) => page.id === id)!);
    assert.equal(text("git-rebase"), "git\u00a0rebase\u00a0-\u2060i todo lists");
    assert.equal(text("package-lock"), "package-\u2060lock\u200b.json files");
    assert.equal(text("docker-compose"), "docker-\u2060compose\u200b.yml files");
    assert.equal(text("env"), ".env files");
    assert.equal(text("ps-aux"), "ps\u00a0aux output");
    assert.equal(text("python"), "Python code");
  });

  it("search titles are at most 60 characters with the site suffix and are unique", () => {
    const seen = new Set<string>();
    for (const { id, title } of explainPages) {
      if (!title) continue;
      assert.ok(`${title} · Unvibe`.length <= 60, `${id}: title "${title}" runs past 60 with " · Unvibe"`);
      assert.ok(!seen.has(title.toLowerCase()), `${id}: title "${title}" is used twice`);
      seen.add(title.toLowerCase());
    }
  });

  it("each carries the day it went live, as YYYY-MM-DD, no earlier than the /explain route and not in the future", () => {
    const today = new Date().toISOString().slice(0, 10);
    for (const { id, published } of explainPages) {
      assert.match(published, /^\d{4}-\d{2}-\d{2}$/, `${id}: published "${published}" is not YYYY-MM-DD`);
      assert.ok(published >= "2026-10-26" && published <= today, `${id}: published "${published}" is outside 2026-10-26..${today}`);
    }
  });

  it("link every other page exactly once: related first, then the rest", () => {
    for (const page of explainPages) {
      const { related, others } = explainLinks(page);
      assert.deepEqual(related.map(({ id }) => id), [...(page.related ?? [])], `${page.id}: related row out of order`);
      const linked = [...related, ...others].map(({ id }) => id);
      const expected = explainPages.filter(({ id }) => id !== page.id).map(({ id }) => id);
      assert.deepEqual([...linked].sort(), [...expected].sort(), `${page.id}: a page linked twice, missed or linking itself`);
    }
  });

  it("are all in the sitemap, once each", () => {
    const urls = sitemap().map((entry) => new URL(entry.url).pathname);
    assert.deepEqual(EXPLAIN_PATHS, ["/explain", ...explainPages.map((page) => `/explain/${page.id}`)]);
    for (const path of EXPLAIN_PATHS) assert.equal(urls.filter((url) => url === path).length, 1, `${path} in the sitemap`);
  });
});

describe("the Try it box", () => {
  it("still opens on the home page's debounce sample with no props", () => {
    const html = renderToStaticMarkup(createElement(TryIt));
    assert.equal(textareaText(html), HOME_SAMPLE);
    assert.match(html, /<span>your-code\.js<\/span>/);
  });

  it("opens on the sample and file name a page passes", () => {
    for (const page of explainPages) {
      const html = renderToStaticMarkup(createElement(TryIt, { sample: page.sample, fileName: page.fileName }));
      assert.equal(textareaText(html), page.sample, page.id);
      assert.ok(html.includes(`<span>${page.fileName}</span>`), page.id);
    }
  });

  it("never preloads a sample the API would refuse as a secret", () => {
    // A refused sample breaks that page's one-click Explain: the visitor sees "looks like it has a key".
    assert.equal(looksSecret(HOME_SAMPLE), false, "home");
    for (const page of explainPages) assert.equal(looksSecret(page.sample), false, page.id);
  });
});
