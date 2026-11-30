import type { Metadata } from "next";
import Link from "next/link";
import { TryIt } from "@/components/paper/TryIt";
import { ExplainDownload } from "@/components/paper/ExplainParts";
import { explainHeadingText, explainPages } from "@/lib/explainPages";
import { breadcrumbJsonLd, faqPageJsonLd, jsonLdScript } from "@/lib/jsonLd";
import { OG_CARDS, pageMetadata } from "@/lib/pageMeta";
import { explainMono } from "./mono";
import "./explain.css";

/** "code explainer" leads the title: 8 of the top 10 for "code explainer free" have it (sol-seo rank audit 1129, fix 2). */
const title = "Free code explainer: explain code in plain English";
const description =
  "Paste code your AI wrote and Vibe explains what it does in plain English, so you can question it before you accept it. Free online, no account.";

export const metadata: Metadata = pageMetadata({ path: "/explain", title, description, card: OG_CARDS.explain });

/**
 * What people ask about the box before they paste (rank audit 1129, fix 4), answered from what the site and the API do:
 * TryIt.tsx (1,500 characters, the 2 consent boxes), web/src/lib/tryDemo.ts (6 an hour per network, 500 a day in all,
 * common key formats refused), /beta ("fewer when it's busy") and /privacy (what is kept). The JSON-LD is this text.
 */
const EXPLAIN_FAQ = [
  {
    question: "Is the code explainer free?",
    answer: "Yes. The box on this page costs nothing and asks for no card. The Unvibe app for Mac and Windows is free to download too.",
  },
  {
    question: "Do I need an account?",
    answer: "No. Paste your code, tick the 2 boxes (send it to Anthropic's Claude API, and you're 18 or older), pick a depth and press \"Explain it\".",
  },
  {
    question: "How much code can I paste?",
    answer: "Up to 1,500 characters, about 60 lines. The box explains up to 6 snippets an hour on each network, fewer when it's busy. The app takes whole files.",
  },
  {
    question: "Which languages does it explain?",
    answer: "The box doesn't ask you to pick a language, so you can paste any code. The pages below each start from a real sample in one language or tool, from Python and JavaScript to SQL and Bash.",
  },
  {
    question: "Does Unvibe keep my code?",
    answer: "No. The code goes to Unvibe's server, which refuses common key formats, and then to Anthropic's Claude API to write the explanation; Anthropic's Commercial Terms decide how it handles that data. To limit how often the box is used, Unvibe keeps the time of each request and a hash of your IP address, not the code. Don't paste keys or passwords.",
  },
  {
    question: "Can the explanation be wrong?",
    answer: "Yes. Vibe adds a \"Not sure:\" line when part of the answer depends on code it can't see or is a guess. Check what matters by running the code.",
  },
] as const;

export default function ExplainIndexPage() {
  return (
    <article className={`explain-page ${explainMono.variable}`}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLdScript(breadcrumbJsonLd([{ name: "Home", path: "/" }, { name: "Explain code", path: "/explain" }])) }}
      />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdScript(faqPageJsonLd(EXPLAIN_FAQ)) }} />
      <div className="explain-head">
        <h1>Explain code in plain English</h1>
        <p>Your AI wrote it. You decide whether to accept it. Paste a snippet, pick a depth and Vibe tells you what the code does, and adds a &quot;Not sure:&quot; line when it&apos;s guessing. Free, no account.</p>
      </div>

      <section aria-label="Try it">
        <TryIt answerSurface="explain_answer" errorSurface="explain_try" emailHref="/beta#email-link" />
      </section>

      <section className="explain-card" aria-labelledby="explain-faq-title">
        <h2 id="explain-faq-title">Questions about the free code explainer</h2>
        <dl className="explain-shows">
          {EXPLAIN_FAQ.map(({ question, answer }) => (
            <div key={question}>
              <dt>{question}</dt>
              <dd>{answer}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="explain-card" aria-labelledby="explain-langs-title">
        <h2 id="explain-langs-title">Explain code by language</h2>
        <p>Each page starts with a real sample to explain, then what it shows and one thing to check before you trust code like it, found when we tried the sample.</p>
        <ul className="explain-langs">
          {explainPages.map((page) => (
            <li key={page.id}>
              <Link href={`/explain/${page.id}`}>Explain {explainHeadingText(page)}</Link>
              <span>{page.sampleSummary}</span>
            </li>
          ))}
        </ul>
      </section>

      <ExplainDownload />
    </article>
  );
}
