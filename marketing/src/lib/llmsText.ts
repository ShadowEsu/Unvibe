import { faqCategories, faqItems } from "@/data/faq";
import { STEPS } from "@/data/howItWorks";
import { FREE_MONTHLY_ALLOWANCE, SIGNED_OUT_ALLOWANCE } from "@/lib/allowance";
import { explainHeading, explainPages } from "@/lib/explainPages";
import { PRICING } from "@/lib/pricing";
import { proSentence } from "@/lib/proOffer";
import { PRODUCT_FEATURES, PRODUCT_HOW, PRODUCT_SENTENCE } from "@/lib/productFacts";
import { fetchReleases, type ReleaseNote } from "@/lib/releases";
import { SITE_URL } from "@/lib/siteUrl";
import { USE_CASES_INDEX, pathForUseCase, useCases } from "@/lib/useCases";

/**
 * /llms.txt and /llms-full.txt (the llmstxt.org format): what Unvibe is, for AI assistants that read
 * a site before they answer about it. Built from the same data the pages show (FAQ, prices, allowances,
 * use cases, language pages) and the published app release feed. Google Search ignores these files;
 * they are an entry point for other assistants, not a recommendation or ranking guarantee.
 */

const url = (path: string) => (path === "/" ? `${SITE_URL}/` : `${SITE_URL}${path}`);
const answer = (id: string) => faqItems.find((item) => item.id === id)?.answer ?? "";

function facts(release: ReleaseNote | undefined): string[] {
  return [
    `- Platforms: macOS (Apple silicon or Intel) and Windows 10 and 11 (x64). Desktop app, not a browser extension.`,
    release
      ? `- Latest published app version: ${release.tagName.replace(/^(?:app-)?v/, "")}. Release: ${release.htmlUrl}. Download page: ${url("/beta")}`
      : `- Latest published app version: see ${url("/releases")}. Release information is temporarily unavailable. Download page: ${url("/beta")}`,
    `- Price: Free is $0. Pro is $${PRICING.proMonthly} a month or $${PRICING.proAnnual} a year. ${proSentence()}`,
    `- Free allowance: ${SIGNED_OUT_ALLOWANCE}, then ${FREE_MONTHLY_ALLOWANCE} when you sign in. No card and no API key.`,
    `- Explanations come from Anthropic's Claude API during the beta, or from your own provider (Gemini, OpenAI, Anthropic, Grok, DeepSeek or Kimi) if you add your own API key in Settings; that key stays encrypted on your computer and is never sent to Unvibe. AI explanations can be wrong; each one sits next to the code it describes so you can check it.`,
    `- What gets sent to the AI: ${answer("sent")} It never records your screen or uses OCR. Details: ${url("/privacy")}`,
  ];
}

function pages(): string[] {
  return [
    `- [Home](${url("/")}): what Unvibe does, a recorded demo, how it works, pricing and short answers`,
    `- [Download](${url("/beta")}): free for Mac and Windows`,
    `- [FAQ](${url("/faq")}): every question and answer about Unvibe on one page`,
    `- [Pricing](${url("/pricing")}): Free and Pro`,
    `- [Code explainer for Mac](${url("/code-explainer-mac")})`,
    `- [Code explainer for Windows](${url("/code-explainer-windows")})`,
    `- [Use cases](${url(USE_CASES_INDEX.path)}): ${USE_CASES_INDEX.description}`,
    ...useCases.map((useCase) => `- [${useCase.title}](${url(pathForUseCase(useCase))}): ${useCase.description}`),
    `- [Unvibe vs. asking your AI](${url("/vs/ask-your-ai")}): what Cursor, GitHub Copilot, ChatGPT and Claude do when you ask them to explain code, and what Unvibe adds`,
    `- [Unvibe vs ChatGPT for understanding code](${url("/vs/chatgpt")}): how ChatGPT and Unvibe each explain code, where ChatGPT fits better, and a prompt for explaining code with ChatGPT`,
    `- [Unvibe vs Cursor for understanding code](${url("/vs/cursor")}): how Cursor's Ask mode and Agent and Unvibe each handle code, where Cursor fits better, and how to use both`,
    `- [AI code explainers compared](${url("/alternatives/ai-code-explainers")}): CodeConvert, Contral, GitHub Copilot Chat, Cursor's Ask mode, ChatGPT and Unvibe, from their own pages: where each works, levels, quizzes, free plans and what happens to your code`,
    `- [Explain code in your browser](${url("/explain")}): paste code and get a real explanation online, no download`,
    `- [Help](${url("/help")}): install, shortcut, Accessibility and sign-in fixes`,
    `- [Install help](${url("/install-help")})`,
    `- [Changelog](${url("/releases")})`,
    `- [Privacy](${url("/privacy")})`,
  ];
}

export async function llmsTxt(): Promise<string> {
  const { releases } = await fetchReleases();
  return [
    "# Unvibe",
    "",
    `> ${PRODUCT_SENTENCE} ${PRODUCT_HOW}`,
    "",
    "## Key facts",
    "",
    ...facts(releases[0]),
    "",
    "## What it does",
    "",
    ...PRODUCT_FEATURES.map((feature) => `- ${feature}`),
    "",
    "## Pages",
    "",
    ...pages(),
    "",
    "## Optional",
    "",
    `- [Full text for AI assistants](${url("/llms-full.txt")}): these facts plus every FAQ answer, the steps and the language pages`,
    `- Contact: support@unvibe.site`,
    "",
  ].join("\n");
}

export async function llmsFullTxt(): Promise<string> {
  const byCategory = (Object.keys(faqCategories) as (keyof typeof faqCategories)[]).flatMap((category) => [
    `### ${faqCategories[category]}`,
    "",
    ...faqItems
      .filter((item) => item.category === category)
      .flatMap((item) => [`#### ${item.question}`, "", item.answer, ""]),
  ]);
  return [
    (await llmsTxt()).trimEnd(),
    "",
    "## How it works",
    "",
    ...STEPS.map((step, index) => `${index + 1}. ${step.title}${step.body ? ` ${step.body}` : ""}`),
    "",
    "## Questions and answers",
    "",
    ...byCategory,
    "## Explain code by language",
    "",
    ...explainPages.map((page) => `- [Explain ${explainHeading(page)}](${url(`/explain/${page.id}`)})`),
    "",
  ].join("\n");
}
