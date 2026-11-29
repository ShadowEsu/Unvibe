import type { Metadata } from "next";
import { explainHeading, type ExplainPage } from "@/lib/explainPages";

/**
 * Link-preview cards: static 1200x630 PNGs in public/og. The home card (also every page's default) is the live
 * hero's look, ledger 570 option B: bubbles, the H1, the free pill and the shortcuts inside a 600x600 centre box so
 * square and 2:1 crops keep them; the real debounce sample and the real 0.1.49 panel explaining it bleed off the
 * edges (render script and checks: boss-handoff agents/unvibe-site/og-570). The other
 * product cards are Design's option B "Flow" (27 Oct; agents/design/unvibe-link-preview-2026-10-27/final-b).
 * Names carry the first 8 hex of the file's sha256, so a new card never hides behind a cached one.
 * A card shows a panel only next to the exact code it explains: language cards show only their
 * page's own sample.
 */
export const OG_CARD_SIZE = { width: 1200, height: 630 } as const;

export type OgCard = { file: string; alt: string };

const FREE = "Free for Mac and Windows.";

export const OG_CARDS = {
  home: { file: "/og/og-home-14aee211.png", alt: `Understand the code your AI writes. ${FREE}` },
  beta: { file: "/og/og-beta-7d194b93.png", alt: `Download Unvibe. ${FREE}` },
  pricing: { file: "/og/og-pricing-9f940be2.png", alt: `Start free. No card needed. ${FREE}` },
  mac: { file: "/og/og-mac-c241a9bf.png", alt: `A code explainer for your Mac. ${FREE}` },
  windows: { file: "/og/og-windows-1d3f1db8.png", alt: `A code explainer for Windows. ${FREE}` },
  explain: { file: "/og/og-explain-8fbfbcab.png", alt: `Explain code in plain English. ${FREE}` },
} as const satisfies Record<string, OgCard>;

/** Each language page's own card, by page id. */
export const EXPLAIN_CARD_FILES: Readonly<Record<string, string>> = {
  python: "/og/og-explain-python-674f8424.png",
  "pyproject-toml": "/og/og-explain-pyproject-toml-6a573cab.png",
  "requirements-txt": "/og/og-explain-requirements-txt-bcb59934.png",
  javascript: "/og/og-explain-javascript-f8878f58.png",
  typescript: "/og/og-explain-typescript-9328f8c2.png",
  sql: "/og/og-explain-sql-0d9df631.png",
  graphql: "/og/og-explain-graphql-6bd3229b.png",
  "git-log": "/og/og-explain-git-log-f7514c77.png",
  bash: "/og/og-explain-bash-f04ec8df.png",
  powershell: "/og/og-explain-powershell-c4ef5527.png",
  curl: "/og/og-explain-curl-11d62c17.png",
  bashrc: "/og/og-explain-bashrc-6b3bd189.png",
  chmod: "/og/og-explain-chmod-8b08365a.png",
  find: "/og/og-explain-find-00cd4952.png",
  c: "/og/og-explain-c-fbf7085c.png",
  cpp: "/og/og-explain-cpp-91334837.png",
  swift: "/og/og-explain-swift-4c89d84c.png",
  ruby: "/og/og-explain-ruby-6ea2946f.png",
  sqlite: "/og/og-explain-sqlite-816164d8.png",
  java: "/og/og-explain-java-dbded452.png",
  cron: "/og/og-explain-cron-8b612e9c.png",
  html: "/og/og-explain-html-2d46f438.png",
  css: "/og/og-explain-css-a1736dc1.png",
  xml: "/og/og-explain-xml-789f5b88.png",
  markdown: "/og/og-explain-markdown-263d3173.png",
  go: "/og/og-explain-go-cf95e359.png",
  jquery: "/og/og-explain-jquery-ff3aa78e.png",
  rust: "/og/og-explain-rust-42bddce3.png",
  csharp: "/og/og-explain-csharp-9e33a411.png",
  kotlin: "/og/og-explain-kotlin-8d6079b3.png",
  tsconfig: "/og/og-explain-tsconfig-9d46dac8.png",
  "npm-scripts": "/og/og-explain-npm-scripts-ee42c61a.png",
  "eslint-config": "/og/og-explain-eslint-config-cbc7b3a5.png",
  regex: "/og/og-explain-regex-e2b5aa62.png",
  dart: "/og/og-explain-dart-b66aa93c.png",
  zshrc: "/og/og-explain-zshrc-d869c370.png",
  lua: "/og/og-explain-lua-a54ac404.png",
  yaml: "/og/og-explain-yaml-a1a67fe9.png",
  ini: "/og/og-explain-ini-656bd490.png",
  json: "/og/og-explain-json-995efaed.png",
  csv: "/og/og-explain-csv-d8831867.png",
  env: "/og/og-explain-env-0b0a2398.png",
  awk: "/og/og-explain-awk-2360d439.png",
  fish: "/og/og-explain-fish-1d1104c2.png",
  make: "/og/og-explain-make-3940ee6c.png",
  gitignore: "/og/og-explain-gitignore-338835c9.png",
  "ssh-config": "/og/og-explain-ssh-config-2349065e.png",
  perl: "/og/og-explain-perl-6a375c1e.png",
  sed: "/og/og-explain-sed-02b252d7.png",
  grep: "/og/og-explain-grep-74d25ef4.png",
  "git-diff": "/og/og-explain-git-diff-dffb3d0b.png",
  "react-useeffect": "/og/og-explain-react-useeffect-7ff74901.png",
  "python-traceback": "/og/og-explain-python-traceback-23ee8426.png",
  "package-lock": "/og/og-explain-package-lock-6053b94c.png",
  "prisma-schema": "/og/og-explain-prisma-schema-43ac14a3.png",
  tailwind: "/og/og-explain-tailwind-ee327891.png",
  "sql-joins": "/og/og-explain-sql-joins-8012078b.png",
  "supabase-rls": "/og/og-explain-supabase-rls-4a1e14b2.png",
  "cors-error": "/og/og-explain-cors-error-01a55b96.png",
  asyncio: "/og/og-explain-asyncio-fb6e0e21.png",
  tar: "/og/og-explain-tar-23d3706e.png",
  rsync: "/og/og-explain-rsync-2ea55e58.png",
  "git-rebase": "/og/og-explain-git-rebase-eb569594.png",
  xargs: "/og/og-explain-xargs-a473ab7a.png",
  "ps-aux": "/og/og-explain-ps-aux-2801e138.png",
  systemd: "/og/og-explain-systemd-4b299104.png",
  terraform: "/og/og-explain-terraform-65e898b5.png",
  assembly: "/og/og-explain-assembly-c80056c7.png",
  "git-merge-conflict": "/og/og-explain-git-merge-conflict-ef5769f1.png",
  "npm-error": "/og/og-explain-npm-error-c9a33fdc.png",
  lsof: "/og/og-explain-lsof-0d8347e2.png",
  "segmentation-fault": "/og/og-explain-segmentation-fault-8bf27563.png",
  "http-headers": "/og/og-explain-http-headers-bdd9d71e.png",
  "dns-records": "/og/og-explain-dns-records-a6acf223.png",
  "js-typeerror": "/og/og-explain-js-typeerror-21d23b17.png",
  "pip-error": "/og/og-explain-pip-error-32264f92.png",
  "java-stack-trace": "/og/og-explain-java-stack-trace-69279ef8.png",
};

/** The card for /explain/<id>: that language's own sample, or the generic /explain card if it has none yet. */
export function explainCard(page: ExplainPage): OgCard {
  const file = EXPLAIN_CARD_FILES[page.id];
  if (!file) return OG_CARDS.explain;
  return { file, alt: `Explain ${explainHeading(page)} in plain English. ${FREE}` };
}

/**
 * A page's search and link-preview tags from one place: canonical, og:url, og:image and the
 * Twitter/X large card always agree, and all of them are paths on metadataBase (SITE_URL, a
 * build-time constant), never anything taken from the request.
 *
 * `title` is the page's own title; `absolute` skips the layout's "%s · Unvibe" template, and the
 * preview title follows the same rule so it matches the browser tab.
 */
export function pageMetadata({
  path,
  title,
  absolute = false,
  description,
  card = OG_CARDS.home,
}: {
  path: string;
  title: string;
  absolute?: boolean;
  description: string;
  card?: OgCard;
}): Metadata {
  const shownTitle = absolute ? title : `${title} · Unvibe`;
  return {
    title: absolute ? { absolute: title } : title,
    description,
    alternates: { canonical: path },
    openGraph: {
      type: "website",
      url: path,
      title: shownTitle,
      description,
      siteName: "Unvibe",
      locale: "en_US",
      images: [{ url: card.file, ...OG_CARD_SIZE, alt: card.alt }],
    },
    twitter: {
      card: "summary_large_image",
      title: shownTitle,
      description,
      images: [{ url: card.file, alt: card.alt }],
    },
  };
}
