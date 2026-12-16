import type { Metadata } from "next";
import Link from "next/link";
import { Fragment, type ReactNode } from "react";
import { UseCaseFacts } from "@/components/paper/UseCaseParts";
import { FREE_MONTHLY_ALLOWANCE, SIGNED_OUT_ALLOWANCE } from "@/lib/allowance";
import { breadcrumbJsonLd, jsonLdScript } from "@/lib/jsonLd";
import { pageMetadata } from "@/lib/pageMeta";
import { fetchPaymentsOpen } from "@/lib/paymentsStatus";
import { SHORTCUTS } from "@/lib/shortcuts";
import { D_NAV_CTA } from "@/site/dia/content";
import { DownloadCta } from "@/site/dia/DownloadCta";
import { explainMono } from "../../explain/mono";
import "../../explain/explain.css";
import "../../code-explainer.css";
import "../vs.css";

const PATH = "/vs/ask-your-ai";

/**
 * The day we last read every other product's own pages for this page (Pacific). The source note shows it; change it only
 * after re-reading every SOURCES page, and re-check each sentence that cites one (competitor-pages skill: every fact
 * about another product comes from its own public page, with an "as of" date).
 * Evidence: agents/unvibe-content/vs-ai/competitor-facts.md (quotes, URLs, the date), and for ChatGPT's desktop app
 * and appshots agents/unvibe-content/vs-chatgpt/competitor-facts.md.
 */
const CHECKED = "28 Nov 2026";

/** Their own pages, by product: every sentence here about another product rests on one of these. */
const SOURCES = [
  {
    product: "Cursor",
    links: [
      { label: "Ask mode", href: "https://cursor.com/help/ai-features/ask-mode.md" },
      { label: "code understanding", href: "https://cursor.com/for/code-understanding" },
      { label: "conversation search", href: "https://cursor.com/help/ai-features/conversation-search.md" },
      { label: "install", href: "https://cursor.com/help/getting-started/install.md" },
      { label: "pricing", href: "https://cursor.com/pricing" },
    ],
  },
  {
    product: "GitHub Copilot",
    links: [
      { label: "Chat cheat sheet", href: "https://docs.github.com/en/copilot/reference/chat-cheat-sheet" },
      { label: "Chat in your IDE", href: "https://docs.github.com/en/copilot/how-tos/copilot-in-your-ide/chat-with-copilot/chat-in-ide" },
      { label: "Chat on GitHub", href: "https://docs.github.com/en/copilot/how-tos/copilot-on-github/chat-with-copilot/chat-in-github" },
      { label: "plans", href: "https://github.com/features/copilot/plans" },
    ],
  },
  {
    product: "ChatGPT",
    links: [
      { label: "using ChatGPT", href: "https://learn.chatgpt.com/docs/use-chatgpt" },
      { label: "code blocks", href: "https://help.openai.com/en/articles/20001246-working-with-writing-blocks-and-code-blocks-in-chatgpt" },
      { label: "desktop app", href: "https://help.openai.com/en/articles/20001276-moving-to-the-new-chatgpt-desktop-app" },
      { label: "appshots", href: "https://learn.chatgpt.com/docs/appshots" },
      { label: "work with apps on macOS", href: "https://help.openai.com/en/articles/10119604-work-with-apps-on-macos" },
      { label: "browser extension", href: "https://learn.chatgpt.com/docs/chrome-extension" },
      { label: "study mode", href: "https://help.openai.com/en/articles/11780217-using-study-mode-in-chatgpt" },
      { label: "pricing", href: "https://chatgpt.com/pricing" },
    ],
  },
  {
    product: "Claude Code",
    links: [
      { label: "VS Code", href: "https://code.claude.com/docs/en/vs-code" },
      { label: "output styles", href: "https://code.claude.com/docs/en/output-styles" },
    ],
  },
  {
    product: "Claude",
    links: [
      { label: "chat search and memory", href: "https://support.claude.com/en/articles/11817273-use-claude-s-chat-search-and-memory-to-build-on-previous-context" },
      { label: "pricing", href: "https://claude.com/pricing" },
    ],
  },
] as const;

const title = "Unvibe vs. asking Cursor, Copilot, ChatGPT or Claude";
const description =
  "Cursor, Copilot, ChatGPT and Claude all explain code when you ask. What Unvibe adds: one shortcut in any app, your depth, Test me and a Library.";

export const metadata: Metadata = pageMetadata({ path: PATH, title, absolute: true, description });

/** Re-read the payments status at most every 5 minutes, as /pricing does, for the Free and Pro card. */
export const revalidate = 300;

/** One row of the comparison: how asking your AI handles it, then Unvibe. */
function Row({ id, heading, ai, unvibe }: { id: string; heading: string; ai: ReactNode; unvibe: ReactNode }) {
  return (
    <>
      <h3 id={id}>{heading}</h3>
      <dl className="vs-row">
        <div>
          <dt>Asking your AI</dt>
          <dd>{ai}</dd>
        </div>
        <div>
          <dt>Unvibe</dt>
          <dd>{unvibe}</dd>
        </div>
      </dl>
    </>
  );
}

export default async function VsAskYourAiPage() {
  const paymentsOpen = await fetchPaymentsOpen();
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
                { name: "Unvibe vs. asking your AI", path: PATH },
              ]),
            ),
          }}
        />
        <nav aria-label="Breadcrumb" className="explain-crumb">
          <Link href="/">Home</Link> <span aria-hidden="true">/</span> Unvibe vs. asking your AI
        </nav>
        <h1>Unvibe vs. asking your AI</h1>
        <p>
          Cursor, GitHub Copilot, ChatGPT and Claude all explain code when you ask, and often their answer is enough.
          Keep using them. Unvibe is for the code you need to understand, not only accept: one shortcut on code in any
          app, the depth you pick, and Test me to check that you got it.
        </p>
      </div>

      <section className="explain-card" aria-labelledby="vs-short">
        <h2 id="vs-short">The short answer</h2>
        <p>
          Ask your AI when you are already in its chat and a quick answer will do, or when you want it to change the
          code. Use Unvibe when you want the explanation at your level, want to check that you understood it, or want
          to keep the lesson. You can use both: the AI writes the change, and Unvibe helps you read it before you
          accept it.
        </p>
      </section>

      <section className="explain-card vs-compare" aria-labelledby="vs-compare">
        <h2 id="vs-compare">Side by side</h2>
        <Row
          id="vs-explains"
          heading="Explaining code"
          ai={
            <>
              All 4 explain code. Cursor&apos;s Ask mode answers questions about your code without editing it.
              Copilot Chat&apos;s <code>/explain</code> explains how the code in your editor works. ChatGPT explains
              what you ask it to and works with the code you share in a chat, and Claude Code explains how code works
              when you ask.
            </>
          }
          unvibe={
            <>
              Select code and press {mac.anywhere} ({windows.anywhere} on Windows). A panel beside the code explains
              it in plain English, and you can ask follow-up questions about it.
            </>
          }
        />
        <Row
          id="vs-where"
          heading="Where it works"
          ai={
            <>
              Each works in the editors, terminals, chat apps or websites it supports. GitHub Copilot, for example,
              works in VS Code, Visual Studio, JetBrains IDEs, Xcode and other editors, and in its own CLI and apps.
              Some reach further. ChatGPT&apos;s desktop app on macOS and Windows can send the front app window to a chat
              as an appshot, ChatGPT Classic for macOS can read code you select in editors such as VS Code and Xcode and
              in Terminal, and ChatGPT&apos;s browser extension brings text you highlight on a web page into a chat.
              Copilot Chat is available from any page on GitHub, and Claude Code sees the code you highlight in VS
              Code.
            </>
          }
          unvibe={
            <>
              Any app where you can select code: Cursor, VS Code, Xcode, Terminal, a pull request in your browser.
              There is nothing to paste. Unvibe is a desktop app for Mac and Windows only.
            </>
          }
        />
        <Row
          id="vs-depth"
          heading="Your level"
          ai={
            <>
              You say it in your own words, for example &quot;explain it like I&apos;m new to Python,&quot; and ask
              follow-ups to go deeper. ChatGPT&apos;s study mode suggests telling it your level, and Claude Code&apos;s
              Explanatory style adds notes on the choices behind the code it writes. A depth setting is not listed on
              the Cursor and Copilot pages in Sources below (as of {CHECKED}).
            </>
          }
          unvibe={
            <>
              5 depths you switch between: New, Beginner, Intermediate and Advanced are free, and Expert is part of
              Pro. Switch and the same code is explained again at that depth.
            </>
          }
        />
        <Row
          id="vs-check"
          heading="Checking that you understood"
          ai={
            <>
              ChatGPT&apos;s study mode can quiz you one question at a time when you ask it to. Claude Code&apos;s
              Learning style leaves small pieces of code for you to write. A quiz on code they explained is not listed
              on the Cursor and Copilot pages in Sources below (as of {CHECKED}).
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
          heading="Keeping the answer"
          ai={
            <>
              ChatGPT and Claude keep your chats in your history, Cursor lets you search past conversations, Copilot in
              VS Code keeps each session as a conversation you can resume, and Copilot Chat on github.com keeps
              messages for 28 days.
            </>
          }
          unvibe={<>Lessons you keep are saved to your Library on your computer, so you can come back to them later.</>}
        />
        <Row
          id="vs-cost"
          heading="Cost"
          ai={
            <>
              Each has a free plan, and their pricing pages list what it includes and its limits. Claude Code is part
              of Claude&apos;s paid plans.
            </>
          }
          unvibe={
            <>
              Free, with no card and no API key: {SIGNED_OUT_ALLOWANCE}, then {FREE_MONTHLY_ALLOWANCE} when you sign
              in.
            </>
          }
        />
      </section>

      <section className="explain-card" aria-labelledby="vs-better">
        <h2 id="vs-better">When asking your AI is the better choice</h2>
        <ul className="explain-notes">
          <li>You want the code changed, not only explained. Unvibe doesn&apos;t write or edit code.</li>
          <li>
            The question is about the whole project. Cursor&apos;s Ask mode explores your codebase. Unvibe explains what
            you select and never sends the whole codebase; answers that use nearby files are part of Pro.
          </li>
          <li>You work on Linux or a phone. Unvibe runs on Mac and Windows.</li>
          <li>
            You don&apos;t want another app. Unvibe is a separate desktop app, and it isn&apos;t notarized by Apple or
            signed for Windows yet, so the first open takes an extra step.
          </li>
        </ul>
        <p>
          Unvibe can be wrong too, like any AI. Each explanation sits next to the code it describes, so you can check
          it against the code.
        </p>
      </section>

      <section className="explain-card" aria-labelledby="vs-both">
        <h2 id="vs-both">Using both</h2>
        <p>
          Let your AI write the change. Before you accept it, select the part you wouldn&apos;t have written yourself,
          press {mac.anywhere} ({windows.anywhere} on Windows) and read it at your depth. If it&apos;s code you will
          have to keep working on, take Test me. Then go back to your AI with a sharper question.
        </p>
        <p>
          Walkthroughs with a worked example:{" "}
          <Link className="paper-text-link" href="/use-cases/explain-cursor-code">code Cursor wrote</Link>,{" "}
          <Link className="paper-text-link" href="/use-cases/explain-copilot-code">code GitHub Copilot wrote</Link> and{" "}
          <Link className="paper-text-link" href="/use-cases/explain-chatgpt-code">code ChatGPT wrote</Link>.
        </p>
      </section>

      <UseCaseFacts paymentsOpen={paymentsOpen} />

      <section className="explain-card explain-get" aria-labelledby="vs-get">
        <h2 id="vs-get">Try it on the next thing your AI writes</h2>
        <p>
          Unvibe is a free app for Mac and Windows. Select code in any app and press {mac.anywhere} ({windows.anywhere}{" "}
          on Windows). Want to see an explanation first?{" "}
          <Link className="paper-text-link" href="/explain">Explain code in your browser</Link>.
        </p>
        <p className="uc-end">
          <DownloadCta surface="compare" className="d-cta d-btn d-btn--lg">{D_NAV_CTA}</DownloadCta>
          <small>No account and no API key to start.</small>
        </p>
      </section>

      <section className="explain-card vs-sources" aria-labelledby="vs-sources">
        <h2 id="vs-sources">Sources</h2>
        <p>Details about Cursor, GitHub Copilot, ChatGPT and Claude come from their own pages, checked {CHECKED}:</p>
        <ul className="explain-notes">
          {SOURCES.map((group) => (
            <li key={group.product}>
              {group.product}:{" "}
              {group.links.map((link, i) => (
                <Fragment key={link.href}>
                  {/* the no-break space keeps each "·" at the end of a line, never the start of the next */}
                  {i > 0 ? "\u00a0· " : null}
                  <a className="paper-text-link" href={link.href} rel="noopener">{link.label}</a>
                </Fragment>
              ))}
            </li>
          ))}
        </ul>
        <p>
          Products change; if something here is out of date, tell us at{" "}
          <a className="paper-text-link" href="mailto:support@unvibe.site">support@unvibe.site</a> and we&apos;ll review it.
          Product names are trademarks of their respective owners. Unvibe is not affiliated with, sponsored by or
          endorsed by any of them.
        </p>
      </section>
    </article>
  );
}
