import type { Metadata } from "next";
import Link from "next/link";
import { Fragment, type ReactNode } from "react";
import { UseCaseFacts } from "@/components/paper/UseCaseParts";
import { ALLOWANCE, FREE_MONTHLY_ALLOWANCE, SIGNED_OUT_ALLOWANCE, TRIAL_ALLOWANCE } from "@/lib/allowance";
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
import "../alternatives.css";

const PATH = "/alternatives/ai-code-explainers";

/**
 * The day we last read every other product's own pages for this page (Pacific). The disclosure and the source note
 * show it; change it only after re-reading every SOURCES page, and re-check each sentence that cites one
 * (competitor-pages skill: every fact about another product comes from its own public page, with an "as of" date).
 * Evidence: agents/unvibe-content/alternatives/competitor-facts.md (quotes, URLs, the date).
 */
const CHECKED = "28 Nov 2026";
/** CHECKED as a date, for the Article data's dateModified: change the two together. */
const CHECKED_ISO = "2026-11-28";

/** Their own pages, by product: every sentence here about another product rests on one of these. */
const SOURCES = [
  {
    product: "CodeConvert",
    links: [
      { label: "free code explainer", href: "https://www.codeconvert.ai/free-code-explainer" },
      { label: "pricing", href: "https://www.codeconvert.ai/pricing" },
      { label: "code privacy", href: "https://www.codeconvert.ai/code-privacy" },
    ],
  },
  {
    product: "Contral",
    links: [
      { label: "Explain This Code", href: "https://contral.ai/tools/explain-this-code" },
      { label: "extension", href: "https://contral.ai/extension" },
      { label: "pricing", href: "https://contral.ai/pricing" },
    ],
  },
  {
    product: "GitHub Copilot",
    links: [
      { label: "Chat cheat sheet (VS Code)", href: "https://docs.github.com/en/copilot/reference/chat-cheat-sheet?tool=vscode" },
      { label: "Chat cheat sheet (JetBrains)", href: "https://docs.github.com/en/copilot/reference/chat-cheat-sheet?tool=jetbrains" },
      { label: "Chat cheat sheet (Visual Studio)", href: "https://docs.github.com/en/copilot/reference/chat-cheat-sheet?tool=visualstudio" },
      { label: "Chat cheat sheet (Xcode)", href: "https://docs.github.com/en/copilot/reference/chat-cheat-sheet?tool=xcode" },
      { label: "plans", href: "https://docs.github.com/en/copilot/get-started/plans" },
      { label: "pricing", href: "https://github.com/features/copilot/plans" },
    ],
  },
  {
    product: "Cursor",
    links: [
      { label: "Ask mode", href: "https://cursor.com/help/ai-features/ask-mode.md" },
      { label: "pricing", href: "https://cursor.com/pricing" },
    ],
  },
  {
    product: "ChatGPT",
    links: [
      { label: "using ChatGPT", href: "https://learn.chatgpt.com/docs/use-chatgpt" },
      { label: "desktop app", href: "https://help.openai.com/en/articles/20001276-moving-to-the-new-chatgpt-desktop-app" },
      { label: "appshots", href: "https://learn.chatgpt.com/docs/appshots" },
      { label: "work with apps on macOS", href: "https://help.openai.com/en/articles/10119604-work-with-apps-on-macos" },
      { label: "study mode", href: "https://help.openai.com/en/articles/11780217-using-study-mode-in-chatgpt" },
      { label: "how your data is used", href: "https://help.openai.com/en/articles/5722486-how-your-data-is-used-to-improve-model-performance" },
      { label: "pricing", href: "https://chatgpt.com/pricing/" },
    ],
  },
] as const;

const title = "AI code explainers compared: 6 free ways to understand code";
const description =
  "CodeConvert, Contral, Copilot Chat, Cursor, ChatGPT and Unvibe: how each explains code, where it works and what its free plan includes.";

export const metadata: Metadata = pageMetadata({ path: PATH, title, absolute: true, description });

/** Re-read the payments status at most every 5 minutes, as /pricing does, for Unvibe's Pro line and Free and Pro. */
export const revalidate = 300;

/** Questions and answers, shown on the page word for word and in its FAQPage data. */
const FAQ = [
  {
    id: "alt-wrong",
    question: "Can AI code explainers be wrong?",
    answer:
      "Yes. Contral's FAQ says its explanations \"can be wrong, especially about subtle edge cases\", OpenAI's guide to using ChatGPT says a response \"can still be incomplete or wrong\", and our FAQ says Unvibe's explanations can be wrong too. Check what an explanation says against what the code does.",
  },
  {
    id: "alt-free",
    question: "Which ones are free?",
    answer: `All 6 have a free way in. CodeConvert gives up to 2 a day without an account, Contral's web tool a limited number a day, and GitHub Copilot, Cursor and ChatGPT each have a Free plan with limits. Unvibe gives ${SIGNED_OUT_ALLOWANCE}, then ${FREE_MONTHLY_ALLOWANCE} when you sign in.`,
  },
  {
    id: "alt-account",
    question: "Do I need an account?",
    answer: `Not for CodeConvert's 2 a day, Contral's web tool or Unvibe's first ${ALLOWANCE.trialExplanations} explanations in ${ALLOWANCE.trialDays} days. Whether a Free plan needs an account is not listed on the GitHub Copilot, Cursor and ChatGPT pages in Sources below (as of ${CHECKED}).`,
  },
] as const;

/** One tool: its heading, what it is, then the same labeled facts in the same order as every other tool. */
function Tool({ id, name, intro, facts }: { id: string; name: string; intro: ReactNode; facts: readonly [string, ReactNode][] }) {
  return (
    <section className="explain-card" aria-labelledby={id}>
      <h2 id={id}>{name}</h2>
      <p>{intro}</p>
      <dl className="alt-facts">
        {facts.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

export default async function AlternativesAiCodeExplainersPage() {
  const paymentsOpen = await fetchPaymentsOpen();
  const pro = pricingCopy(paymentsOpen).plans.find((plan) => plan.id === "pro");
  const { mac, windows } = SHORTCUTS;
  const notListed = (vendor: string) => <>not listed on the {vendor} pages in Sources below (as of {CHECKED}).</>;
  return (
    <article className={`explain-page ${explainMono.variable}`}>
      <div className="explain-head">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: jsonLdScript(
              breadcrumbJsonLd([
                { name: "Home", path: "/" },
                { name: "AI code explainers compared", path: PATH },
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
              headline: "AI code explainers compared",
              dateModified: CHECKED_ISO,
              mainEntityOfPage: `${SITE_URL}${PATH}`,
            }),
          }}
        />
        <nav aria-label="Breadcrumb" className="explain-crumb">
          <Link href="/">Home</Link> <span aria-hidden="true">/</span> AI code explainers compared
        </nav>
        <h1>AI code explainers compared</h1>
        <p>
          Unvibe is ours. Everything about the other tools comes from their own pages, linked below, checked {CHECKED}.
        </p>
      </div>

      <section className="explain-card" aria-labelledby="alt-short">
        <h2 id="alt-short">The short answer</h2>
        <p>
          Paste-box tools such as CodeConvert and Contral&apos;s free web tool are the quickest way to explain a one-off
          snippet in your browser. GitHub Copilot Chat answers in the editors and apps GitHub lists for it, and Cursor&apos;s
          Ask mode in the Cursor editor. ChatGPT answers in a chat; its desktop app on macOS and Windows can send it the
          front window, and, on a Mac, ChatGPT Classic can read code in supported editors and terminals. Unvibe explains code
          you select in any app on Mac or Windows, at the depth you pick, and Test me can check you.
        </p>
      </section>

      <section className="explain-card" aria-labelledby="alt-pick">
        <h2 id="alt-pick">How to pick</h2>
        <ul className="explain-notes">
          <li>Where the code is: a browser tab, one editor, or any app.</li>
          <li>Whether you want a check that you understood it, not only an explanation.</li>
          <li>How much the free plan allows, and what it costs after that.</li>
          <li>What happens to your code once you send it.</li>
        </ul>
        <p>Each tool below answers the same questions in the same order.</p>
      </section>

      <Tool
        id="alt-codeconvert"
        name="CodeConvert"
        intro={
          <>
            CodeConvert&apos;s free code explainer is a web page: &quot;Paste your code and get a clear, line-by-line
            explanation instantly.&quot; It lists over 50 languages and takes anything from a short snippet to a complete
            program.
          </>
        }
        facts={[
          ["Where it runs", <>In your browser.</>],
          ["How you give it code", <>Type, paste or upload code into the box on the page.</>],
          ["Levels", <>Its page says it adapts the level of detail to the code. A level you pick is {notListed("CodeConvert")}</>],
          ["A check you understood", <>A quiz is {notListed("CodeConvert")}</>],
          [
            "Free",
            <>
              Up to 2 a day without an account. Signing in for free gives 5 credits, with up to 25,000 characters of
              code per explanation; each completed explanation uses a credit.
            </>,
          ],
          ["Paid", <>Pro is $10 a month and Premium $20 a month, both billed yearly ($120 and $240).</>],
          [
            "Your code",
            <>
              Its code privacy page says code goes to third-party AI providers through Vercel AI Gateway, with zero data
              retention by default. Before you log in, it stores your input and the result so a share link works, and a
              &quot;Delete my data&quot; button removes them.
            </>,
          ],
          ["Good for", <>A one-off snippet or a whole program in your browser, in many languages, with no account for 2 a day.</>],
        ]}
      />

      <Tool
        id="alt-contral"
        name="Contral"
        intro={
          <>
            Contral calls itself &quot;The teaching layer for any AI coding agent.&quot; Its free Explain This Code page
            takes pasted code and returns a plain-English summary, a line-by-line walkthrough, the concepts the code uses
            and &quot;potential bugs and risks&quot;, then a 3-question quiz.
          </>
        }
        facts={[
          [
            "Where it runs",
            <>In your browser, with no account. Its extension works in VS Code, Cursor, Windsurf and other VS Code-based editors, and there is a Contral IDE.</>,
          ],
          [
            "How you give it code",
            <>
              Paste up to 6,000 characters into the web tool (about 150 to 200 lines, by their count). In the extension,
              right-click code and choose Contral: Explain selection; when an AI agent edits a file, it shows a card on
              what changed and why.
            </>,
          ],
          ["Levels", <>Beginner, Intermediate and Advanced.</>],
          [
            "A check you understood",
            <>3 multiple-choice questions about your code after each explanation; answering shows the right option and a one-line reason.</>,
          ],
          [
            "Free",
            <>
              The web tool is free, with a limited number of explanations a day for each visitor. The extension&apos;s
              Free plan includes 5 code explanations a day, and quiz rounds count toward them.
            </>,
          ],
          [
            "Paid",
            <>
              Pro is $14.99 a month, or $9.99 a month billed yearly, which their pricing page shows as a launch offer.
              Their pages also show a one-time AppSumo deal from $79.
            </>,
          ],
          [
            "Your code",
            <>
              The web tool says it doesn&apos;t save your code, which goes to NVIDIA NIM only to write the explanation.
              For the extension, telemetry is opt-in and code is never used to train models.
            </>,
          ],
          ["Good for", <>A quiz and a list of risks in a free web tool, and explanations of AI agent edits in VS Code-family editors.</>],
        ]}
      />

      <Tool
        id="alt-copilot"
        name="GitHub Copilot Chat"
        intro={
          <>
            GitHub calls Copilot &quot;an AI coding agent that helps you write, understand, and ship software.&quot; In
            Copilot Chat, <code>/explain</code> explains how the code in your active editor works.
          </>
        }
        facts={[
          [
            "Where it runs",
            <>
              GitHub says Copilot is available in VS Code, Visual Studio, JetBrains IDEs, Xcode, Vim, Neovim, Zed and
              Eclipse, and also in the terminal, a desktop app, the web, mobile, Slack and Teams. Its Chat cheat sheet
              lists <code>/explain</code> for VS Code, JetBrains IDEs, Visual Studio and Xcode.
            </>,
          ],
          [
            "How you give it code",
            <>
              <code>/explain</code> works on the code in your active editor in VS Code, JetBrains IDEs and Visual Studio,
              and on the selected code in Xcode. In VS Code, <code>#selection</code> adds the selected text to a question.
            </>,
          ],
          ["Levels", <>A depth setting is {notListed("GitHub Copilot")}</>],
          ["A check you understood", <>A quiz is {notListed("GitHub Copilot")}</>],
          [
            "Free",
            <>
              Copilot Free is $0 with no card, for people who don&apos;t get Copilot through an organization. Chat is
              limited and uses AI credits; a number of free chat messages is {notListed("GitHub Copilot")} Verified
              students get Copilot Student free.
            </>,
          ],
          ["Paid", <>Copilot Pro is $10 a month, free for some users.</>],
          [
            "Your code",
            <>
              Prompts and their context are sent to Copilot&apos;s AI. On individual plans, GitHub may use prompts,
              suggestions and code snippets generated during Copilot sessions to train models, and you can opt out in
              your Copilot settings.
            </>,
          ],
          ["Good for", <>An explanation inside the editor you already use, especially if you already have Copilot.</>],
        ]}
      />

      <Tool
        id="alt-cursor"
        name="Cursor Ask mode"
        intro={
          <>
            Cursor&apos;s Ask mode is &quot;a read-only mode for understanding your codebase&quot;: the agent answers
            questions and explores code without editing it, for example &quot;What does this function do?&quot;
          </>
        }
        facts={[
          ["Where it runs", <>In the Cursor editor, from the Agent panel.</>],
          ["How you give it code", <>Switch the Agent panel to Ask mode and type a question; the agent explores the codebase to answer it.</>],
          ["Levels", <>A depth setting is {notListed("Cursor")}</>],
          ["A check you understood", <>A quiz is {notListed("Cursor")}</>],
          ["Free", <>Cursor&apos;s pricing page lists a Free plan at $0 with limited agent and chat requests, refreshed weekly.</>],
          ["Paid", <>Paid plans are on Cursor&apos;s pricing page.</>],
          ["Your code", <>With Privacy Mode on, Cursor says code isn&apos;t used for training by it or its model providers.</>],
          ["Good for", <>Questions about a whole codebase, not only one snippet.</>],
        ]}
      />

      <Tool
        id="alt-chatgpt"
        name="ChatGPT"
        intro={
          <>
            OpenAI describes ChatGPT as &quot;an AI agent that you communicate with in natural language.&quot; You can
            paste code or add a file, ask what it does, and ask follow-up questions in the same chat.
          </>
        }
        facts={[
          [
            "Where it runs",
            <>
              On the web, iOS and Android, and in a desktop app for macOS and Windows. On a Mac, ChatGPT Classic&apos;s Work
              with Apps can read code in Xcode, VS Code, Cursor, Windsurf, JetBrains IDEs and terminals such as Terminal, iTerm
              and Warp.
            </>,
          ],
          [
            "How you give it code",
            <>
              Paste it or add a file in a chat. In the desktop app, an appshot sends the front app window to a chat: an image
              of it and the text the app makes available. With Work with Apps, it reads the last 200 lines of open panes, and
              when you select text it focuses on the selection; VS Code needs an extension for this.
            </>,
          ],
          ["Levels", <>Study mode suggests telling it your level, such as beginner or advanced, and goes deeper when you ask.</>],
          ["A check you understood", <>Study mode can quiz you one question at a time when you ask it to.</>],
          [
            "Free",
            <>
              Free is $0, with unlimited text chats within abuse limits and limited messages with uploads. Its pricing page
              lists study mode and code edits on macOS on the Free plan.
            </>,
          ],
          ["Paid", <>Go is $8 a month, Plus $20 a month, and Pro from $100 a month.</>],
          [
            "Your code",
            <>
              On Free, Go, Plus and Pro, OpenAI may use your content to train its models unless you turn off Improve the model
              for everyone in Settings. Code read from your Mac apps is saved in your chat history until you delete it.
            </>,
          ],
          ["Good for", <>One assistant for everything, with follow-ups in the same chat, and it can change the code too.</>],
        ]}
      />

      <Tool
        id="alt-unvibe"
        name="Unvibe (ours)"
        intro={
          <>
            A free desktop app for Mac and Windows that explains code you select in any app, in a panel beside your editor.
          </>
        }
        facts={[
          [
            "Where it runs",
            <>Any app where you can select code on a Mac or a Windows PC: Cursor, VS Code, Xcode, Terminal, a pull request in your browser. Not on Linux or phones.</>,
          ],
          ["How you give it code", <>Select code and press {mac.anywhere} ({windows.anywhere} on Windows). There is nothing to paste.</>],
          ["Levels", <>5 depths: New, Beginner, Intermediate and Advanced are free, and Expert is part of Pro.</>],
          [
            "A check you understood",
            <>Test me asks up to 3 questions about the exact code you selected, and &quot;Question it&quot; offers 3 follow-up questions.</>,
          ],
          ["Free", <>{TRIAL_ALLOWANCE} without signing in, then {FREE_MONTHLY_ALLOWANCE} when you sign in, with no card and no API key.</>],
          [
            "Paid",
            <>
              Pro is ${PRICING.proMonthly} a month or ${PRICING.proAnnual} a year{pro?.note ? `; ${pro.note.toLowerCase()}` : ""}.
            </>,
          ],
          [
            "Your code",
            <>
              Checked for keys and tokens on your computer first, then sent to a cloud AI model to write the explanation.
              Your code, explanations and notes stay on your computer; signed in, a record of each explanation, without
              the code, syncs to our backend. Details under What leaves your computer below.
            </>,
          ],
          [
            "Good for",
            <>
              Code you need to understand, not only accept, in any app, at your level, with a check that you got it. It
              explains what you select, not a whole repository in one go, and it isn&apos;t notarized by Apple or signed for
              Windows yet, so the first open takes an extra step.
            </>,
          ],
        ]}
      />

      <section className="explain-card alt-faq" aria-labelledby="alt-faq">
        <h2 id="alt-faq">Questions</h2>
        {FAQ.map(({ id, question, answer }) => (
          <Fragment key={id}>
            <h3 id={id}>{question}</h3>
            <p>{answer}</p>
          </Fragment>
        ))}
      </section>

      <UseCaseFacts paymentsOpen={paymentsOpen} />

      <section className="explain-card" aria-labelledby="alt-next">
        <h2 id="alt-next">Read next</h2>
        <ul className="explain-notes">
          <li><Link className="paper-text-link" href="/vs/ask-your-ai">Unvibe vs. asking your AI</Link></li>
          <li><Link className="paper-text-link" href="/use-cases/explain-copilot-code">Explain the code GitHub Copilot wrote</Link></li>
          <li><Link className="paper-text-link" href="/use-cases/explain-cursor-code">Explain the code Cursor wrote</Link></li>
          <li><Link className="paper-text-link" href="/use-cases/explain-chatgpt-code">Explain the code ChatGPT wrote</Link></li>
          <li><Link className="paper-text-link" href="/use-cases/review-ai-code">Review AI code before you accept it</Link></li>
          <li>
            <Link className="paper-text-link" href="/code-explainer-mac">Code explainer for Mac</Link> and{" "}
            <Link className="paper-text-link" href="/code-explainer-windows">for Windows</Link>
          </li>
        </ul>
      </section>

      <section className="explain-card explain-get" aria-labelledby="alt-get">
        <h2 id="alt-get">Try Unvibe on the next thing your AI writes</h2>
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

      <section className="explain-card alt-sources" aria-labelledby="alt-sources">
        <h2 id="alt-sources">Sources</h2>
        <p>Details about CodeConvert, Contral, GitHub Copilot, Cursor and ChatGPT come from their own pages, checked {CHECKED}:</p>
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
