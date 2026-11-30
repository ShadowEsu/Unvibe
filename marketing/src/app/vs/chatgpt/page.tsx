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

const PATH = "/vs/chatgpt";

/**
 * The day we last read every OpenAI page in SOURCES (Pacific). The source note shows it; change it only after
 * re-reading every SOURCES page, and re-check each sentence that cites one (competitor-pages skill: every fact
 * about another product comes from its own public page, with an "as of" date).
 * Evidence: agents/unvibe-content/vs-chatgpt/competitor-facts.md (quotes, URLs, the date).
 */
const CHECKED = "29 Nov 2026";
/** CHECKED as a date, for the Article data's dateModified: change the two together. */
const CHECKED_ISO = "2026-11-29";

/** OpenAI's own pages: every sentence here about ChatGPT rests on one of these. */
const SOURCES = [
  { label: "using ChatGPT", href: "https://learn.chatgpt.com/docs/use-chatgpt" },
  { label: "code review", href: "https://learn.chatgpt.com/docs/code-review" },
  { label: "codebase onboarding", href: "https://learn.chatgpt.com/use-cases/codebase-onboarding" },
  { label: "desktop app", href: "https://help.openai.com/en/articles/20001276-moving-to-the-new-chatgpt-desktop-app" },
  { label: "appshots", href: "https://learn.chatgpt.com/docs/appshots" },
  { label: "work with apps on macOS", href: "https://help.openai.com/en/articles/10119604-work-with-apps-on-macos" },
  { label: "study mode", href: "https://help.openai.com/en/articles/11780217-using-study-mode-in-chatgpt" },
  { label: "finding your chats", href: "https://help.openai.com/en/articles/10056348-finding-your-chats-projects-and-files-in-chatgpt" },
  { label: "deleting chats", href: "https://help.openai.com/en/articles/8809935-deleting-and-archiving-chats-in-chatgpt" },
  { label: "temporary chat", href: "https://help.openai.com/en/articles/8914046-temporary-chat-in-chatgpt" },
  { label: "how your data is used", href: "https://help.openai.com/en/articles/5722486-how-your-data-is-used-to-improve-model-performance" },
  { label: "pricing", href: "https://chatgpt.com/pricing/" },
  { label: "plan prices", href: "https://learn.chatgpt.com/docs/pricing" },
] as const;

const title = "Unvibe vs ChatGPT for Explaining Code, Side by Side";
const description =
  "ChatGPT can explain code, and its desktop app can read code from other apps. What Unvibe does differently, where ChatGPT fits better, and a prompt to try.";

export const metadata: Metadata = pageMetadata({ path: PATH, title, absolute: true, description });

/** Re-read the payments status at most every 5 minutes, as /pricing does, for Unvibe's Pro price line and the Free and Pro card. */
export const revalidate = 300;

/** Questions and answers, shown on the page word for word and in its FAQPage data. */
const FAQ = [
  {
    id: "gpt-can",
    question: "Can ChatGPT explain code?",
    answer:
      "Yes. Paste the code or add the file in a chat and ask what it does, then ask follow-up questions. OpenAI's own pages describe using ChatGPT or Codex to understand code changes, and Codex to explain the modules and data flow of a codebase you don't know yet.",
  },
  {
    id: "gpt-editor",
    question: "Does ChatGPT see my editor?",
    answer:
      "It can. On a Mac, ChatGPT Classic's Work with Apps reads the last 200 lines of open panes in supported editors and terminals and focuses on the text you select. In the ChatGPT desktop app on macOS and Windows, an appshot sends the front app window to a chat: an image of it and the text the app makes available. On the web, you paste the code or add a file.",
  },
  {
    id: "gpt-wrong",
    question: "Can the explanations be wrong?",
    answer:
      "Yes, from either tool. OpenAI's guide to using ChatGPT says a response \"can still be incomplete or wrong\", and our FAQ says AI can be wrong even when it sounds sure. Check what an explanation says against what the code does.",
  },
] as const;

/** One row of the comparison: ChatGPT, then Unvibe. */
function Row({ id, heading, chatgpt, unvibe }: { id: string; heading: string; chatgpt: ReactNode; unvibe: ReactNode }) {
  return (
    <>
      <h3 id={id}>{heading}</h3>
      <dl className="vs-row">
        <div>
          <dt>ChatGPT</dt>
          <dd>{chatgpt}</dd>
        </div>
        <div>
          <dt>Unvibe</dt>
          <dd>{unvibe}</dd>
        </div>
      </dl>
    </>
  );
}

export default async function VsChatGptPage() {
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
                { name: "Unvibe vs ChatGPT", path: PATH },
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
              headline: "Unvibe vs ChatGPT for understanding code",
              dateModified: CHECKED_ISO,
              mainEntityOfPage: `${SITE_URL}${PATH}`,
            }),
          }}
        />
        <nav aria-label="Breadcrumb" className="explain-crumb">
          <Link href="/">Home</Link> <span aria-hidden="true">/</span> Unvibe vs ChatGPT
        </nav>
        <h1>Unvibe vs ChatGPT for understanding code</h1>
        <p>
          ChatGPT explains code well enough that many people need nothing else, and its desktop apps can read code from
          your editor and other apps. Unvibe is ours. It explains the code you select, at a depth you set with one control,
          then Test me checks you on that exact code and the Library keeps the lesson.
        </p>
      </div>

      <section className="explain-card" aria-labelledby="vs-short">
        <h2 id="vs-short">The short answer</h2>
        <p>
          ChatGPT is a general assistant: it explains code when you ask, and on a Mac it can also edit code in your IDE.
          Unvibe is a desktop app for Mac and Windows: select code in any app, press {mac.anywhere} ({windows.anywhere} on
          Windows), and read it at your depth beside your editor. Choose ChatGPT if you want one assistant for code, writing
          and research, including changes to your code. Choose Unvibe if you want to learn the code you select and check that you did.
          Many people will use both.
        </p>
      </section>

      <section className="explain-card vs-compare" aria-labelledby="vs-compare">
        <h2 id="vs-compare">Side by side</h2>
        <Row
          id="vs-give"
          heading="How you give it code"
          chatgpt={
            <>
              Paste it or add a file in a chat. In the desktop app on macOS and Windows, an appshot sends the front app
              window to a chat: an image of it and the text the app makes available. On a Mac, Option+Space opens ChatGPT
              Classic&apos;s chat bar, and Work with Apps reads the last 200 lines of open panes in Xcode, VS Code, Cursor,
              Windsurf, JetBrains IDEs, Terminal, iTerm, Warp and other apps it lists. When you select text, it focuses on
              the selection. Most apps need the macOS Accessibility permission, and VS Code needs a VS Code extension.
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
          id="vs-depth"
          heading="How deep the explanation goes"
          chatgpt={
            <>
              As deep as you ask in your prompt. Study mode suggests telling it your level, such as beginner or advanced,
              and can start with a basic explanation, then add more detail when you are ready.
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
          chatgpt={
            <>
              You can ask it to quiz you. Study mode can quiz you one question at a time, wait for your answer and explain
              what to review next.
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
          chatgpt={
            <>
              Chats stay saved in your account until you delete them, and signed-in search on the web, iOS and Android
              finds words in a chat&apos;s title or messages.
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
          id="vs-sent"
          heading="What gets sent and kept"
          chatgpt={
            <>
              Content that Work with Apps reads becomes part of your chat history, saved in your account until you delete
              it; OpenAI says deleted chats are removed from its systems within 30 days, with exceptions for security or
              legal reasons and for chats already de-identified. On Free, Plus and Pro, OpenAI may use your content to
              train its models, and you can opt out by turning off Improve the model for everyone in Settings &gt; Data
              controls or in OpenAI&apos;s Privacy Portal. A temporary chat isn&apos;t saved to your
              account or used for training, though OpenAI may keep a copy for up to 30 days for safety.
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
          id="vs-edit"
          heading="Changing the code"
          chatgpt={
            <>
              In IDEs, Work with Apps can edit open files: ChatGPT shows a diff to review and apply, with an option to apply
              edits automatically.
            </>
          }
          unvibe={<>Unvibe explains code. It doesn&apos;t write or edit your files.</>}
        />
        <Row
          id="vs-price"
          heading="Price"
          chatgpt={
            <>
              Free is $0, with unlimited text chats, subject to abuse guardrails, and limited messages with uploads. Go is $8 a month,
              Plus $20 a month and Pro from $100 a month.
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
        <h2 id="vs-better">When ChatGPT is the better choice</h2>
        <ul className="explain-notes">
          <li>You want one assistant for code, writing and research, in one chat history.</li>
          <li>
            You want the code changed, not only explained. On a Mac, ChatGPT Classic can edit open files in your IDE; Unvibe
            doesn&apos;t write or edit your files.
          </li>
          <li>
            The question is about a whole repository. OpenAI describes using Codex to explain the modules and data flow of a
            codebase. Unvibe explains what you select, not a whole repository in one go.
          </li>
          <li>You work on Linux or a phone. ChatGPT is on the web, iOS and Android; Unvibe runs on Mac and Windows only.</li>
          <li>
            You don&apos;t want another app. Unvibe is a separate desktop app, and it isn&apos;t notarized by Apple or
            signed for Windows yet, so the first open takes an extra step.
          </li>
        </ul>
      </section>

      <section className="explain-card" aria-labelledby="vs-prompt">
        <h2 id="vs-prompt">A prompt for explaining code with ChatGPT</h2>
        <p>
          If you stay with ChatGPT, a prompt that sets the order and your level gets you closer to a lesson than
          &quot;explain this&quot;. This is our suggestion, not OpenAI&apos;s. Fill in the brackets and paste your code
          under it.
        </p>
        <pre className="os-cmd">{`Explain this code to me. I'm a [beginner / intermediate] [language] developer.
1. In 2 sentences, what does it do?
2. Then go line by line in plain English, at my level.
3. Pick the line that matters most and tell me what would break if I changed it. Then do the same for this line: [paste one line]
4. Ask me 3 questions to check I understood. Wait for my answers before you show yours.

[paste the code here]`}</pre>
        <p>
          Step 4 is what turns reading into checking. Answer before you look, and ask about anything you got wrong.
        </p>
      </section>

      <section className="explain-card" aria-labelledby="vs-both">
        <h2 id="vs-both">Using both</h2>
        <p>
          Ask ChatGPT for the change. Before you accept it, select the part you wouldn&apos;t have written yourself, press{" "}
          {mac.anywhere} ({windows.anywhere} on Windows) and read it at your depth. If it&apos;s code you will keep working
          on, take Test me. A worked example:{" "}
          <Link className="paper-text-link" href="/use-cases/explain-chatgpt-code">explain the code ChatGPT wrote</Link>. All
          the tools side by side: <Link className="paper-text-link" href="/vs/ask-your-ai">Unvibe vs. asking your AI</Link>.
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
        <h2 id="vs-get">Try it on the next thing ChatGPT writes</h2>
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
        <p>Details about ChatGPT come from OpenAI&apos;s own pages, checked {CHECKED}:</p>
        <ul className="explain-notes">
          <li>
            ChatGPT:{" "}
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
          ChatGPT is a trademark of its owner. Unvibe is not affiliated with, sponsored by or endorsed by OpenAI or ChatGPT.
        </p>
      </section>
    </article>
  );
}
