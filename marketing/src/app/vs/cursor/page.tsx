import type { Metadata } from "next";
import Link from "next/link";
import { Fragment, type ReactNode } from "react";
import { UseCaseFacts } from "@/components/paper/UseCaseParts";
import { FREE_MONTHLY_ALLOWANCE, SIGNED_OUT_ALLOWANCE } from "@/lib/allowance";
import { breadcrumbJsonLd, faqPageJsonLd, jsonLdScript } from "@/lib/jsonLd";
import { pageMetadata } from "@/lib/pageMeta";
import { fetchPaymentsOpen } from "@/lib/paymentsStatus";
import { PRICING } from "@/lib/pricing";
import { pricingCopy } from "@/lib/pricingCopy";
import { SHORTCUTS } from "@/lib/shortcuts";
import { SITE_URL } from "@/lib/siteUrl";
import { D_NAV_CTA } from "@/site/dia/content";
import { DownloadCta } from "@/site/dia/DownloadCta";
import { explainMono } from "../../explain/mono";
import "../../explain/explain.css";
import "../../code-explainer.css";
import "../vs.css";

const PATH = "/vs/cursor";

/**
 * The day we last read every Cursor page in SOURCES (Pacific). The source note shows it; change it only after
 * re-reading every SOURCES page, and re-check each sentence that cites one (competitor-pages skill: every fact
 * about another product comes from its own public page, with an "as of" date).
 * Evidence: agents/unvibe-content/vs-cursor/competitor-facts.md (quotes, URLs, the date).
 */
const CHECKED = "29 Nov 2026";
/** CHECKED as a date, for the Article data's dateModified: change the two together. */
const CHECKED_ISO = "2026-11-29";

/** Cursor's own pages: every sentence here about Cursor rests on one of these. */
const SOURCES = [
  { label: "docs", href: "https://cursor.com/docs" },
  { label: "VS Code migration", href: "https://cursor.com/docs/configuration/migrations/vscode" },
  { label: "download", href: "https://cursor.com/download" },
  { label: "install", href: "https://cursor.com/help/getting-started/install" },
  { label: "Ask mode", href: "https://cursor.com/help/ai-features/ask-mode" },
  { label: "Agent", href: "https://cursor.com/help/ai-features/agent" },
  { label: "context", href: "https://cursor.com/help/customization/context" },
  { label: "conversation search", href: "https://cursor.com/help/ai-features/conversation-search" },
  { label: "search", href: "https://cursor.com/docs/agent/tools/search" },
  { label: "quickstart", href: "https://cursor.com/docs/get-started/quickstart" },
  { label: "Code Tours", href: "https://cursor.com/docs/origin/code-tours" },
  { label: "Cursor Learn", href: "https://cursor.com/learn" },
  { label: "CLI", href: "https://cursor.com/docs/cli/overview" },
  { label: "JetBrains", href: "https://cursor.com/docs/integrations/jetbrains" },
  { label: "Xcode", href: "https://cursor.com/docs/integrations/xcode" },
  { label: "iOS app", href: "https://cursor.com/help/ai-features/mobile-app" },
  { label: "privacy", href: "https://cursor.com/help/security-and-privacy/privacy" },
  { label: "data use", href: "https://cursor.com/data-use" },
  { label: "plans", href: "https://cursor.com/help/account-and-billing/pricing" },
  { label: "pricing", href: "https://cursor.com/pricing" },
] as const;

const title = "Unvibe vs Cursor for Explaining Code, Side by Side";
const description =
  "Cursor answers questions about your code in Ask mode and changes it in Agent mode. What Unvibe does differently, where Cursor fits better, and how to use both.";

export const metadata: Metadata = pageMetadata({ path: PATH, title, absolute: true, description });

/** Re-read the payments status at most every 5 minutes, as /pricing does, for Unvibe's Pro price line and the Free and Pro card. */
export const revalidate = 300;

/** Questions and answers, shown on the page word for word and in its FAQPage data. */
const FAQ = [
  {
    id: "cursor-can",
    question: "Can Cursor explain code?",
    answer:
      "Yes. Cursor's Ask mode is read-only and made for understanding code, with example questions such as \"What does this function do?\" and \"How does the authentication flow work?\". Cursor's quickstart starts by asking it to explain your codebase. On Premium and above, Code Tours on Origin pull requests explain each group of changes next to its code.",
  },
  {
    id: "cursor-inside",
    question: "Does Unvibe work inside Cursor?",
    answer:
      "Yes. Select code in Cursor's editor, or anywhere else you can select it, and press Control+U on a Mac or Ctrl+Alt+U on Windows. In Cursor and VS Code, the editor bridge from Unvibe's Settings, Integrations also adds Command+U on a Mac.",
  },
  {
    id: "cursor-wrong",
    question: "Can the explanations be wrong?",
    answer:
      "Yes, from either tool. Our FAQ says AI can be wrong even when it sounds sure. Check what an explanation says against what the code does, and run the code when you can.",
  },
] as const;

/** One row of the comparison: Cursor, then Unvibe. */
function Row({ id, heading, cursor, unvibe }: { id: string; heading: string; cursor: ReactNode; unvibe: ReactNode }) {
  return (
    <>
      <h3 id={id}>{heading}</h3>
      <dl className="vs-row">
        <div>
          <dt>Cursor</dt>
          <dd>{cursor}</dd>
        </div>
        <div>
          <dt>Unvibe</dt>
          <dd>{unvibe}</dd>
        </div>
      </dl>
    </>
  );
}

export default async function VsCursorPage() {
  const paymentsOpen = await fetchPaymentsOpen();
  const pro = pricingCopy(paymentsOpen).plans.find((plan) => plan.id === "pro");
  const { mac, windows } = SHORTCUTS;
  return (
    <article className={`explain-page ${explainMono.variable}`}>
      <div className="explain-head">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: jsonLdScript(
              breadcrumbJsonLd([
                { name: "Home", path: "/" },
                { name: "Unvibe vs Cursor", path: PATH },
              ]),
            ),
          }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: jsonLdScript(faqPageJsonLd(FAQ.map(({ question, answer }) => ({ question, answer })))) }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: jsonLdScript({
              "@context": "https://schema.org",
              "@type": "Article",
              headline: "Unvibe vs Cursor for understanding code",
              dateModified: CHECKED_ISO,
              mainEntityOfPage: `${SITE_URL}${PATH}`,
            }),
          }}
        />
        <nav aria-label="Breadcrumb" className="explain-crumb">
          <Link href="/">Home</Link> <span aria-hidden="true">/</span> Unvibe vs Cursor
        </nav>
        <h1>Unvibe vs Cursor for understanding code</h1>
        <p>
          Cursor is a coding agent and editor built on the VS Code codebase. Its Ask mode answers questions about your
          code without changing it, and its Agent writes and edits the code. Unvibe is ours. It explains the code you
          select, at a depth you set with one control, then Test me checks you on that exact code and the Library keeps
          the lesson.
        </p>
      </div>

      <section className="explain-card" aria-labelledby="vs-short">
        <h2 id="vs-short">The short answer</h2>
        <p>
          Cursor is where the code gets written: Agent searches your project, edits files and runs commands, and Ask mode
          answers questions about the whole codebase. Unvibe doesn&apos;t write code. It is a desktop app for Mac and
          Windows: select code in Cursor or any other app, press {mac.anywhere} ({windows.anywhere} on Windows), and read
          it at your depth beside your editor. Choose Cursor to build and change code, and to ask how a project fits
          together. Choose Unvibe to learn the code you select and check that you did. You can use both.
        </p>
      </section>

      <section className="explain-card vs-compare" aria-labelledby="vs-compare">
        <h2 id="vs-compare">Side by side</h2>
        <Row
          id="vs-where"
          heading="Where it runs"
          cursor={
            <>
              A desktop app for macOS, Windows and Linux; Cursor&apos;s install guide asks for a Cursor account. Cursor also lists a CLI
              that runs agents in a terminal with the same modes as the editor, its agent in JetBrains IDEs and in Xcode
              projects on a paid plan, cloud agents you start from a browser on Premium and above, and an iOS app that
              controls agents.
            </>
          }
          unvibe={
            <>
              A desktop app for Mac and Windows. It explains code you select in any app: Cursor, VS Code, Xcode, Terminal
              or a browser. No account to start. It isn&apos;t notarized by Apple or signed for Windows yet, so the first
              open takes an extra step.
            </>
          }
        />
        <Row
          id="vs-give"
          heading="How you give it code"
          cursor={
            <>
              Select code and press Cmd+L or Cmd+K on a Mac (Ctrl+L or Ctrl+K on Windows and Linux), and Agent opens with
              those lines in its input. Type <code>@</code> to attach files or folders, or skip it and Agent finds the
              files through its own search. Cursor says its Instant Grep search builds its index on your machine.
            </>
          }
          unvibe={
            <>
              Select code in any app and press {mac.anywhere} ({windows.anywhere} on Windows). Unvibe copies only your
              selection and opens a panel beside your editor. On a Mac it needs the Accessibility permission once to copy
              the selection.
            </>
          }
        />
        <Row
          id="vs-ask"
          heading="Asking about code"
          cursor={
            <>
              Ask mode (Cmd+I or Ctrl+I opens the Agent panel, then Shift+Tab switches modes) answers questions and
              explores code without making any edits. Cursor&apos;s examples include &quot;What does this function
              do?&quot; and &quot;Explain the relationship between these two modules&quot;. The questions can span the
              whole project.
            </>
          }
          unvibe={
            <>
              Explains what you select, not a whole repository in one go; your repo is never uploaded. On Pro, some
              nearby code is added for context.
            </>
          }
        />
        <Row
          id="vs-depth"
          heading="How deep the explanation goes"
          cursor={
            <>
              As deep as you ask in your question. A setting for explanation depth is not listed on Cursor&apos;s Ask
              mode or Agent pages; Code Tours on Origin pull requests let you set a tour&apos;s depth.
            </>
          }
          unvibe={
            <>
              5 depths: New, Beginner, Intermediate and Advanced are free, and Expert is part of Pro. Switch and the same
              code is explained again at that depth.
            </>
          }
        />
        <Row
          id="vs-check"
          heading="Checking that you understood"
          cursor={
            <>
              A quiz on your own code is not listed on Cursor&apos;s Ask mode, Agent or Cursor Learn pages. Cursor Learn
              is a course of official tutorials on AI foundations, coding with agents, and reviewing and testing code.
            </>
          }
          unvibe={
            <>
              Test me asks up to 3 questions about the exact code you selected. When an explanation finishes,
              &quot;Question it&quot; offers &quot;Why this way?&quot;, &quot;What breaks if I remove it?&quot; and
              &quot;What would a reviewer flag?&quot;
            </>
          }
        />
        <Row
          id="vs-keep"
          heading="Keeping what you learned"
          cursor={
            <>
              Past agent conversations can be searched from the Agents Window, and Cursor builds a local search index for
              them.
            </>
          }
          unvibe={
            <>
              Lessons you keep are saved to your Library on your computer. Signed in, a record of each explanation, without
              the code, syncs to our backend.
            </>
          }
        />
        <Row
          id="vs-edit"
          heading="Changing the code"
          cursor={
            <>
              Agent searches your codebase, edits multiple files, runs terminal commands and fixes errors on its own. Its
              edits are applied as it works, and you review them in the diff view and reject what you don&apos;t want.
              Ask mode makes no edits.
            </>
          }
          unvibe={
            <>
              Unvibe explains code. It doesn&apos;t write or edit your files. When Agent changes many files, Briefs list
              what changed in your working tree, made on your computer for free; the AI explanation of a change is Pro.
            </>
          }
        />
        <Row
          id="vs-sent"
          heading="What gets sent and kept"
          cursor={
            <>
              Cursor says AI features send prompts and code context to model providers. With Privacy Mode on, Cursor says
              your code is never used for training by Cursor or the model providers, and it is on by default for teams.
              With it off, Cursor&apos;s data-use page says it may use and store codebase data, prompts and code snippets
              to improve its AI features and train its models.
            </>
          }
          unvibe={
            <>
              Only what you ask about: the code you select and its language, the file&apos;s path in your project when
              Unvibe knows it, your project folder&apos;s name and any question you type, plus some nearby code or the git
              changes you ask about on Pro. Keys and tokens are checked for on your computer first. Your repo is never
              uploaded, and your Library keeps the code, the explanations and your notes on your computer. Unvibe
              doesn&apos;t build a training dataset from your code. The full list is in our{" "}
              <Link className="paper-text-link" href="/faq">FAQ</Link>.
            </>
          }
        />
        <Row
          id="vs-price"
          heading="Price"
          cursor={
            <>
              New plans are part of The X Subscription, one subscription for Grok, Cursor and X, with a weekly usage pool
              shared across Cursor and Grok. Free is $0 with limited agent and Chat requests. Plus is $8 a month, and
              Cursor&apos;s pricing page says only Grok models are available on it. Premium is $30 a month, Super $100 and
              Ultra $200; third-party models are billed separately at API list price.
            </>
          }
          unvibe={
            <>
              Free, with no card and no API key: {SIGNED_OUT_ALLOWANCE}, then {FREE_MONTHLY_ALLOWANCE} when you sign in.
              Pro is ${PRICING.proMonthly} a month or ${PRICING.proAnnual} a year{pro?.note ? `; ${pro.note.toLowerCase()}` : ""}.
            </>
          }
        />
      </section>

      <section className="explain-card" aria-labelledby="vs-better">
        <h2 id="vs-better">When Cursor is the better choice</h2>
        <ul className="explain-notes">
          <li>You want the code written or changed. Agent edits files and runs commands; Unvibe doesn&apos;t write or edit your files.</li>
          <li>
            The question is about the whole project, such as where the database connection is configured or how 2
            modules relate. Ask mode explores the codebase; Unvibe explains what you select.
          </li>
          <li>You work on Linux, or want an agent in a terminal or a JetBrains IDE. Unvibe runs on Mac and Windows only.</li>
          <li>
            You want one app. Unvibe is a separate desktop app, and it isn&apos;t notarized by Apple or signed for
            Windows yet, so the first open takes an extra step.
          </li>
        </ul>
      </section>

      <section className="explain-card" aria-labelledby="vs-both">
        <h2 id="vs-both">Using both</h2>
        <p>
          Let Cursor&apos;s Agent make the change. While you review it in the diff view, select the part you wouldn&apos;t
          have written yourself, press {mac.anywhere} ({windows.anywhere} on Windows) and read it at your depth. For a
          question that spans files, switch Cursor to Ask mode. If it&apos;s code you will keep working on, take Test me. A
          worked example: <Link className="paper-text-link" href="/use-cases/explain-cursor-code">explain the code Cursor
          wrote</Link>. All the tools side by side:{" "}
          <Link className="paper-text-link" href="/vs/ask-your-ai">Unvibe vs. asking your AI</Link>.
        </p>
      </section>

      <section className="explain-card vs-faq" aria-labelledby="vs-faq">
        <h2 id="vs-faq">Questions</h2>
        {FAQ.map(({ id, question, answer }) => (
          <Fragment key={id}>
            <h3 id={id}>{question}</h3>
            <p>{answer}</p>
          </Fragment>
        ))}
      </section>

      <UseCaseFacts paymentsOpen={paymentsOpen} />

      <section className="explain-card explain-get" aria-labelledby="vs-get">
        <h2 id="vs-get">Try it on the next thing Cursor writes</h2>
        <p>
          Unvibe is a free app for Mac and Windows: <Link className="paper-text-link" href="/code-explainer-mac">for Mac</Link>{" "}
          and <Link className="paper-text-link" href="/code-explainer-windows">for Windows</Link>. Want to see an explanation
          first? <Link className="paper-text-link" href="/explain">Explain code in your browser</Link>.
        </p>
        <p className="uc-end">
          <DownloadCta surface="compare" className="d-cta d-btn d-btn--lg">{D_NAV_CTA}</DownloadCta>
          <small>No account and no API key to start.</small>
        </p>
      </section>

      <section className="explain-card vs-sources" aria-labelledby="vs-sources">
        <h2 id="vs-sources">Sources</h2>
        <p>Details about Cursor come from Cursor&apos;s own pages, checked {CHECKED}:</p>
        <ul className="explain-notes">
          <li>
            Cursor:{" "}
            {SOURCES.map((link, i) => (
              <Fragment key={link.href}>
                {/* the no-break space keeps each "·" at the end of a line, never the start of the next */}
                {i > 0 ? "\u00a0· " : null}
                <a className="paper-text-link" href={link.href} rel="noopener">{link.label}</a>
              </Fragment>
            ))}
          </li>
        </ul>
        <p>
          Products change; if something here is out of date, tell us at{" "}
          <a className="paper-text-link" href="mailto:support@unvibe.site">support@unvibe.site</a> and we&apos;ll review it.
          Cursor is a trademark of its owner. Unvibe is not affiliated with, sponsored by or endorsed by Cursor.
        </p>
      </section>
    </article>
  );
}
