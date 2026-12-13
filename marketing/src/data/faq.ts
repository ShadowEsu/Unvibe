import { FREE_MONTHLY_ALLOWANCE, SIGNED_OUT_ALLOWANCE } from "@/lib/allowance";
import { BETA_WINDOWS_INSTALL_COMMAND } from "@/lib/betaOffer";
import { PRICING } from "@/lib/pricing";
import { proSentence } from "@/lib/proOffer";
import { SHORTCUTS } from "@/lib/shortcuts";

/**
 * FAQ content, kept short and true to the shipped app (app/src):
 * free public beta for Mac and Windows; selection based (no screen recording or OCR);
 * keys and tokens in code and diffs filtered on the device (typed questions and Ask Vibe chat too from
 * v0.1.44, not in v0.1.43); no local-only mode yet; AI explanations can be wrong.
 * Allowance numbers come only from lib/allowance.
 */

export interface FaqItem {
  id: string;
  question: string;
  answer: string;
  category: "product" | "privacy" | "platform" | "pricing";
  /** A page that answers the question in full, linked after the answer on /faq. */
  more?: { href: string; label: string };
}

export const faqCategories: Record<FaqItem["category"], string> = {
  product: "Product",
  privacy: "Privacy and data",
  platform: "Platforms",
  pricing: "Access and pricing",
};

const { mac, windows } = SHORTCUTS;

export const faqItems: FaqItem[] = [
  {
    id: "what-is-it",
    question: "What is Unvibe?",
    answer: `A free desktop app for Mac and Windows. Select code in any app and press ${mac.anywhere} (${windows.anywhere} on Windows). A panel beside your editor explains it at the depth you pick. Ask follow-ups, check yourself with Test me (up to 3 questions about that code), and save the lesson to your Library. The Today page sets a small daily goal: explain one piece of code and answer one question.`,
    category: "product",
  },
  {
    id: "generator",
    question: "Is Unvibe a code generator?",
    answer: "No. Your AI tools write the code. Unvibe helps you understand, review and remember it.",
    category: "product",
  },
  {
    id: "vs-cursor",
    question: "Why not ask my AI to explain the code?",
    answer:
      "You can, and often that's enough: Cursor, GitHub Copilot, ChatGPT and Claude all explain code when you ask. Unvibe works on code you select in any app with one shortcut, explains it at the depth you pick, checks you got it with Test me and keeps the lesson in your Library.",
    category: "product",
    more: { href: "/vs/ask-your-ai", label: "Unvibe vs. asking your AI" },
  },
  {
    id: "editors",
    question: "Which apps does it work with?",
    answer: `Any app where you can select code: Cursor, VS Code, Xcode, Terminal, your browser and more. In Cursor and VS Code, an optional editor bridge adds ${mac.editor} (${windows.editor} on Windows).`,
    category: "platform",
  },
  {
    id: "which-shortcut",
    question: "Which shortcut do I press?",
    answer: `${mac.anywhere} on a Mac, ${windows.anywhere} on Windows, in any app. The first time on a Mac, allow Unvibe in System Settings › Privacy & Security › Accessibility so it can copy your selection. With the editor bridge (Settings › Integrations), ${mac.editor} or ${windows.editor} also works in VS Code and Cursor. You can change the shortcut in Settings.`,
    category: "product",
  },
  {
    id: "app-or-extension",
    question: "Is it an extension or an app?",
    answer:
      "A desktop app that runs beside your editor. When you press the shortcut it copies only your selection. It sends that with its language and, when Unvibe knows them, the file's path inside your project and your project folder's name. Briefs read the git changes of a project on your computer. Unvibe checks that code for keys and tokens on your computer before it is sent, and a known key stops the request.",
    category: "product",
  },
  {
    id: "screen",
    question: "Does it read my entire screen?",
    answer:
      "No. It never records your screen or uses OCR. It only sees the code you select, or the git changes you ask a Brief about. If you turn on the Unvibe button in Settings (it's off until you do), Unvibe also watches your mouse clicks and scrolling, the pointer's shape, and which app is in front, on your computer, to notice when you select code in a code editor, and shows the button. It reads no text and sends nothing until you press it (unless you also turn on Explain automatically). With Explain automatically on, when you select code in a code editor and leave it selected for a moment, Unvibe copies the selection and sends it to the AI to explain it, without a press. The copy passes through your clipboard, so clipboard history apps may keep it. From version 0.1.57 it also reads text you select in other apps, through your computer's accessibility features, and checks on your computer whether it is code. In other apps, text that isn't code is not sent, saved or logged. It skips password fields, password managers, remote desktops and virtual machines.",
    category: "privacy",
  },
  {
    id: "sent",
    question: "What gets sent to the AI?",
    answer:
      "Only what you ask about: the selected code and its language, the file's path inside your project when Unvibe knows which file it came from (like src/lib/retry.ts), and the name of the project folder you last worked in with Unvibe. With Pro, some nearby code is added for context, and Briefs send the git changes you ask the AI to explain. Any question you type is sent too. If you turned on Quick look for the Unvibe button, pressing the button sends the selected code for a short preview. If you turned on Explain automatically, code you select in a code editor and leave selected for a moment is sent to explain it, without a press; from version 0.1.57 that works in any app, and text that isn't code is not sent. Unvibe checks the code for keys and tokens on your computer first, and from version 0.1.44 your questions and Ask Vibe chat messages too. A known key stops the request. Your repo is never uploaded. If you add your own API key in Settings, the app sends the request straight to that provider instead.",
    category: "privacy",
  },
  {
    id: "levels",
    question: "Can I choose the explanation level?",
    answer:
      "Yes. New, Beginner, Intermediate and Advanced are free. Expert is part of Pro. Switch any time and the same code is explained again at that depth.",
    category: "product",
  },
  {
    id: "repo",
    question: "Can it explain an entire repository?",
    answer:
      "Not in one go. It explains what you select, and Briefs recap git changes: your working tree, staged files, the latest commit or a branch. The whole codebase is never sent.",
    category: "product",
  },
  {
    id: "local-mode",
    question: "Is there a local-only mode?",
    answer:
      "Not yet. Explanations come from a cloud AI provider. Before anything is sent, Unvibe checks your code for keys and tokens on your computer and stops a known key.",
    category: "privacy",
  },
  {
    id: "training",
    question: "Will my code be used for training?",
    answer:
      "Unvibe doesn't build a training dataset from your code. During the beta, explanations come from Anthropic's Claude API, and Anthropic's Commercial Terms decide how it handles that data. The secret check catches common keys and tokens, but no check can promise to find every sensitive value.",
    category: "privacy",
  },
  {
    id: "free",
    question: "Is Free actually usable?",
    answer:
      `Yes. Free covers explanations at New through Advanced, follow-ups, Test me and your Library: ${SIGNED_OUT_ALLOWANCE}, then ${FREE_MONTHLY_ALLOWANCE} when you sign in. Briefs of your Git changes and “Why does this exist?” are free too and run on your computer. No card and no API key.`,
    category: "pricing",
  },
  {
    id: "pro-annual",
    question: "Is Pro cheaper annually?",
    answer: `Yes. Pro is $${PRICING.proMonthly} a month, or $${PRICING.proAnnual} a year (${PRICING.annualDiscountPercent}% off). Teams isn't on sale yet; its seats are planned at $${PRICING.teamsSeatMonthly} per seat per month, or $${PRICING.teamsSeatAnnual} per seat per year. ${proSentence()}`,
    category: "pricing",
  },
  {
    id: "cancel",
    question: "What happens if I cancel?",
    answer: "Pro stays on until the end of the billing period, then your account moves back to Free.",
    category: "pricing",
  },
  {
    id: "beta",
    question: "How do I get it?",
    answer:
      "Download it free from the Download page, for Mac (Apple silicon or Intel) or Windows 10 and 11 (x64). No card and no API key. On a phone? We can email you the link.",
    category: "pricing",
  },
  {
    id: "windows",
    question: "Is Windows supported?",
    answer: `Yes. Download the .exe from the Download page, or paste ${BETA_WINDOWS_INSTALL_COMMAND} into PowerShell. The app isn't signed yet, so SmartScreen may warn the first time. Then select code in any app and press ${windows.anywhere}.`,
    category: "platform",
  },
  {
    id: "teams",
    question: "Can educators or teams use it?",
    answer: `Teams is in early access and isn't on sale yet: one shared workspace for ${PRICING.teamsMinSeats} to ${PRICING.teamsMaxSeats} seats. Email support@unvibe.site for seats, or about Enterprise if you need more than ${PRICING.teamsMaxSeats}.`,
    category: "platform",
  },
  {
    id: "delete",
    question: "Can I delete my account and data?",
    answer:
      "Yes. You can delete your account and the learning records synced to it. Data controls explains the process.",
    category: "privacy",
  },
  {
    id: "accuracy",
    question: "Can the explanations be wrong?",
    answer:
      "Yes. AI can be wrong even when it sounds sure. Each explanation sits next to the code it describes so you can check it, and Test me helps you spot what doesn't add up.",
    category: "product",
  },
];
