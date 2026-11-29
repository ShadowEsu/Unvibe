/**
 * The /use-cases pages: one per search intent from someone who ships code they did not write.
 * Titles and descriptions live here so the index, the sitemap and useCases.test.ts read one list;
 * each page's body is in src/app/use-cases/<slug>/page.tsx. Titles get the layout's " · Unvibe".
 */
export interface UseCase {
  slug: string;
  /** Breadcrumb and index link text. */
  name: string;
  title: string;
  description: string;
  /** One line under the link on /use-cases. */
  summary: string;
  /** The /explain/<id> page for this case's sample language: linked from the case's Read next, and back from that page. */
  explainId: string;
  /** Shorter pill text for the "Use cases with a … example" row on /explain/<id>, where `name` would wrap at 390 px (Design S-1, #320). */
  pillLabel?: string;
}

export const USE_CASES_INDEX = {
  path: "/use-cases",
  title: "Unvibe use cases: AI code, learning, inherited code",
  description:
    "Six times you need to understand code you did not write: an agent's change, code from Cursor, Copilot or ChatGPT, learning with AI, and inherited code.",
} as const;

export const useCases: readonly UseCase[] = [
  {
    slug: "review-ai-code",
    name: "Review an AI code change",
    title: "Review AI code before you accept it",
    description:
      "What to check in a diff from Cursor, Claude Code or Copilot before you accept or commit it, with a worked TypeScript example.",
    summary: "An agent just changed your code. What to check in the diff before you accept or commit it.",
    explainId: "typescript",
  },
  {
    slug: "learn-to-code-with-ai",
    name: "Learn to code with AI",
    title: "Learn to code from the code AI writes for you",
    description:
      "For students and beginners who build with AI: how to read what it wrote, a worked Python example, and explanations at the New or Beginner depth.",
    summary: "You build with AI and want to understand what it wrote, at your level.",
    explainId: "python",
  },
  {
    slug: "inherited-code",
    name: "Code you didn't write",
    title: "Understand code you didn't write",
    description:
      "How to read an unfamiliar file top-down before you change it, with a worked JavaScript example, from callers and imports to tests and git history.",
    summary: "A teammate's code, an old project or an open-source repo. How to read a file before you change it.",
    explainId: "javascript",
  },
  {
    slug: "explain-cursor-code",
    name: "Explain code Cursor wrote",
    title: "Explain the code Cursor wrote",
    description:
      "How to read what Cursor's Agent or Tab wrote before you accept it, with a worked React hook in TypeScript, explained at the depth you pick.",
    summary: "Cursor wrote it and you accepted it. How to find out what it does, line by line, before you ship it.",
    explainId: "typescript",
  },
  {
    slug: "explain-copilot-code",
    name: "Explain code GitHub Copilot wrote",
    title: "Explain the code GitHub Copilot wrote",
    description:
      "How to read what GitHub Copilot suggested before you keep it, with a worked Python function checked by running it, explained at the depth you pick.",
    summary: "Copilot suggested it and you pressed Tab. How to find out what it does, and what it gets wrong, before you ship it.",
    explainId: "python",
    pillLabel: "Code GitHub Copilot wrote",
  },
  {
    slug: "explain-chatgpt-code",
    name: "Explain code ChatGPT wrote",
    title: "Explain the code ChatGPT wrote",
    description:
      "How to read a script ChatGPT gave you before you run it, with a worked JavaScript example checked by running it, explained at the depth you pick.",
    summary: "You asked ChatGPT for a script and pasted it in. How to find out what it does, and where it breaks, before you rely on it.",
    explainId: "javascript",
  },
  {
    slug: "understand-ai-code",
    name: "Understand code your AI wrote",
    title: "How to understand code your AI wrote",
    description:
      "Say what it should do, run it once, trace one input, then try what real users send. Six steps on a Python function, every output from a real run.",
    summary: "Your AI wrote it and it seems to work. Six steps to understand what it does, each tried on a real function.",
    explainId: "python",
    pillLabel: "Understand code your AI wrote",
  },
];

export const pathForUseCase = (useCase: UseCase): string => `${USE_CASES_INDEX.path}/${useCase.slug}`;

export const USE_CASE_PATHS: readonly string[] = [USE_CASES_INDEX.path, ...useCases.map(pathForUseCase)];

export function findUseCase(slug: string): UseCase {
  const found = useCases.find((entry) => entry.slug === slug);
  if (!found) throw new Error(`No use case "${slug}"`);
  return found;
}
