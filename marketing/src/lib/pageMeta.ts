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
  "js-reduce-empty-array": "/og/og-explain-js-reduce-empty-array-89a99465.png",
  "js-shallow-copy": "/og/og-explain-js-shallow-copy-c4bb41ea.png",
  "js-temporal-dead-zone": "/og/og-explain-js-temporal-dead-zone-088aa268.png",
  sql: "/og/og-explain-sql-0d9df631.png",
  graphql: "/og/og-explain-graphql-6bd3229b.png",
  "git-log": "/og/og-explain-git-log-f7514c77.png",
  bash: "/og/og-explain-bash-f04ec8df.png",
  powershell: "/og/og-explain-powershell-c4ef5527.png",
  "python-generator-exhaustion": "/og/og-explain-python-generator-exhaustion-1985a157.png",
  "python-list-aliasing": "/og/og-explain-python-list-aliasing-bccbf880.png",
  "python-mutable-default": "/og/og-explain-python-mutable-default-452ec803.png",
  curl: "/og/og-explain-curl-11d62c17.png",
  bashrc: "/og/og-explain-bashrc-6b3bd189.png",
  chmod: "/og/og-explain-chmod-8b08365a.png",
  "python-zip-truncation": "/og/og-explain-python-zip-truncation-173695e0.png",
  "sql-count-null": "/og/og-explain-sql-count-null-a47e1462.png",
  "sql-having": "/og/og-explain-sql-having-fc92c470.png",
  find: "/og/og-explain-find-00cd4952.png",
  c: "/og/og-explain-c-fbf7085c.png",
  cpp: "/og/og-explain-cpp-91334837.png",
  "sql-not-in-null": "/og/og-explain-sql-not-in-null-d73ee399.png",
  "sql-null-comparison": "/og/og-explain-sql-null-comparison-33f20a41.png",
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
  "sql-foreign-key": "/og/og-explain-sql-foreign-key-ce06cfac.png",
  "go-deadlock": "/og/og-explain-go-deadlock-5bcbf4b8.png",
  "git-local-changes": "/og/og-explain-git-local-changes-298f03cb.png",
  "ssh-config": "/og/og-explain-ssh-config-2349065e.png",
  perl: "/og/og-explain-perl-6a375c1e.png",
  sed: "/og/og-explain-sed-02b252d7.png",
  grep: "/og/og-explain-grep-74d25ef4.png",
  "git-diff": "/og/og-explain-git-diff-dffb3d0b.png",
  "react-useeffect": "/og/og-explain-react-useeffect-7ff74901.png",
  "python-traceback": "/og/og-explain-python-traceback-23ee8426.png",
  "python-modulenotfound": "/og/og-explain-python-modulenotfound-e4f68568.png",
  "git-push-rejected": "/og/og-explain-git-push-rejected-e7701f0f.png",
  "typescript-errors": "/og/og-explain-typescript-errors-65a2fe44.png",
  "csharp-nullreference": "/og/og-explain-csharp-nullreference-73d84bc7.png",
  "java-classnotfound": "/og/og-explain-java-classnotfound-3e2724e8.png",
  "python-unicodedecodeerror": "/og/og-explain-python-unicodedecodeerror-91e11d0b.png",
  "package-lock": "/og/og-explain-package-lock-6053b94c.png",
  "prisma-schema": "/og/og-explain-prisma-schema-43ac14a3.png",
  eacces: "/og/og-explain-eacces-5a001e56.png",
  "ssl-certificate-error": "/og/og-explain-ssl-certificate-error-43eb7666.png",
  "python-indentationerror": "/og/og-explain-python-indentationerror-1a45d90c.png",
  "js-max-call-stack": "/og/og-explain-js-max-call-stack-78f2503f.png",
  "python-valueerror-int": "/og/og-explain-python-valueerror-int-dcb3c0db.png",
  "nextjs-cant-resolve": "/og/og-explain-nextjs-cant-resolve-48f14959.png",
  tailwind: "/og/og-explain-tailwind-ee327891.png",
  "sql-joins": "/og/og-explain-sql-joins-8012078b.png",
  "js-not-a-function": "/og/og-explain-js-not-a-function-2f2b35f0.png",
  "npm-eresolve": "/og/og-explain-npm-eresolve-2e3294ed.png",
  "react-hydration-error": "/og/og-explain-react-hydration-error-2adb9bae.png",
  "docker-no-space": "/og/og-explain-docker-no-space-97adda5d.png",
  "react-invalid-hook-call": "/og/og-explain-react-invalid-hook-call-e36bcb15.png",
  "docker-exec-format": "/og/og-explain-docker-exec-format-9c17948d.png",
  "supabase-rls": "/og/og-explain-supabase-rls-4a1e14b2.png",
  "cors-error": "/og/og-explain-cors-error-01a55b96.png",
  "python-nonetype": "/og/og-explain-python-nonetype-8eb9ac63.png",
  "sql-syntax-error": "/og/og-explain-sql-syntax-error-5d0adabf.png",
  "nextjs-window-undefined": "/og/og-explain-nextjs-window-undefined-65f8c8d6.png",
  asyncio: "/og/og-explain-asyncio-fb6e0e21.png",
  tar: "/og/og-explain-tar-23d3706e.png",
  "java-nullpointerexception": "/og/og-explain-java-nullpointerexception-5b062eca.png",
  "git-publickey": "/og/og-explain-git-publickey-b92ad194.png",
  "python-attributeerror": "/og/og-explain-python-attributeerror-f03d6949.png",
  rsync: "/og/og-explain-rsync-2ea55e58.png",
  "git-rebase": "/og/og-explain-git-rebase-eb569594.png",
  "react-key-warning": "/og/og-explain-react-key-warning-191650a8.png",
  "react-too-many-rerenders": "/og/og-explain-react-too-many-rerenders-02381a0d.png",
  "python-typeerror-types": "/og/og-explain-python-typeerror-types-8c751576.png",
  xargs: "/og/og-explain-xargs-a473ab7a.png",
  "ps-aux": "/og/og-explain-ps-aux-2801e138.png",
  "node-heap-out-of-memory": "/og/og-explain-node-heap-out-of-memory-64b2d962.png",
  "sql-group-by": "/og/og-explain-sql-group-by-64862ccc.png",
  "git-not-a-repository": "/og/og-explain-git-not-a-repository-f54d3efc.png",
  systemd: "/og/og-explain-systemd-4b299104.png",
  terraform: "/og/og-explain-terraform-65e898b5.png",
  "git-detached-head": "/og/og-explain-git-detached-head-332b9698.png",
  "node-econnrefused": "/og/og-explain-node-econnrefused-55b1266b.png",
  "react-objects-child": "/og/og-explain-react-objects-child-b02c1b04.png",
  assembly: "/og/og-explain-assembly-c80056c7.png",
  "git-merge-conflict": "/og/og-explain-git-merge-conflict-ef5769f1.png",
  "npm-error": "/og/og-explain-npm-error-c9a33fdc.png",
  lsof: "/og/og-explain-lsof-0d8347e2.png",
  "github-actions": "/og/og-explain-github-actions-543d6845.png",
  "go-panic": "/og/og-explain-go-panic-d9b076aa.png",
  "rust-borrow-errors": "/og/og-explain-rust-borrow-errors-7b9d36cb.png",
  "segmentation-fault": "/og/og-explain-segmentation-fault-8bf27563.png",
  "http-headers": "/og/og-explain-http-headers-bdd9d71e.png",
  "dns-records": "/og/og-explain-dns-records-a6acf223.png",
  "nginx-502": "/og/og-explain-nginx-502-a17bc7c6.png",
  "postgres-errors": "/og/og-explain-postgres-errors-651e89d7.png",
  "docker-build-error": "/og/og-explain-docker-build-error-835bbb00.png",
  "js-typeerror": "/og/og-explain-js-typeerror-21d23b17.png",
  "json-parse-error": "/og/og-explain-json-parse-error-065eb20f.png",
  "node-esm-require": "/og/og-explain-node-esm-require-63207fca.png",
  "node-module-not-found": "/og/og-explain-node-module-not-found-f6e0322d.png",
  "node-eaddrinuse": "/og/og-explain-node-eaddrinuse-4ec5b7fe.png",
  "python-unboundlocalerror": "/og/og-explain-python-unboundlocalerror-db57a8c0.png",
  "python-unpacking-error": "/og/og-explain-python-unpacking-error-3be7a078.png",
  "pip-error": "/og/og-explain-pip-error-32264f92.png",
  "js-async-foreach": "/og/og-explain-js-async-foreach-9c26f0d2.png",
  "js-nullish-coalescing": "/og/og-explain-js-nullish-coalescing-52e9b97c.png",
  "js-numeric-sort": "/og/og-explain-js-numeric-sort-9192cd64.png",
  "java-stack-trace": "/og/og-explain-java-stack-trace-69279ef8.png",
  "docker-compose": "/og/og-explain-docker-compose-b5313e94.png",
};

/** The card for /explain/<id>: that language's own sample, or the generic /explain card if it has none yet. */
export function explainCard(page: ExplainPage): OgCard {
  const file = EXPLAIN_CARD_FILES[page.id];
  if (!file) return OG_CARDS.explain;
  return { file, alt: `Explain ${explainHeading(page)} in plain English. ${FREE}` };
}

/**
 * Cards for pages that would otherwise share the home or /explain card: each says that page's own title on the home
 * card's bubble background, everything inside the centre 600x600 so square crops keep it whole (unvibe-marketing
 * batch 01 round 2, Design's ledger-570 template, 28 Nov; sources and checks in boss-handoff
 * agents/sol/sol-images/og.noindex). pageMetadata picks a page's card here by its path unless the page passes its own.
 */
export const PAGE_CARDS: Readonly<Record<string, OgCard>> = {
  "/use-cases": { file: "/og/og-use-cases-4174dd91.png", alt: "Read the code you did not write. Unvibe, free for Mac and Windows." },
  "/use-cases/review-ai-code": { file: "/og/og-use-cases-review-ai-code-e394c301.png", alt: "Review AI code before you accept it. Unvibe, free for Mac and Windows." },
  "/use-cases/learn-to-code-with-ai": { file: "/og/og-use-cases-learn-to-code-with-ai-f04f1472.png", alt: "Learn from the code AI writes. Unvibe, free for Mac and Windows." },
  "/use-cases/inherited-code": { file: "/og/og-use-cases-inherited-code-5ac72d68.png", alt: "Understand unfamiliar code. Unvibe, free for Mac and Windows." },
  "/use-cases/explain-cursor-code": { file: "/og/og-use-cases-explain-cursor-code-4940a1e2.png", alt: "Explain the code Cursor wrote. Unvibe, free for Mac and Windows." },
  "/use-cases/explain-copilot-code": { file: "/og/og-use-cases-explain-copilot-code-3d94ef01.png", alt: "Explain the code Copilot wrote. Unvibe, free for Mac and Windows." },
  "/use-cases/explain-chatgpt-code": { file: "/og/og-use-cases-explain-chatgpt-code-2512a779.png", alt: "Explain the code ChatGPT wrote. Unvibe, free for Mac and Windows." },
  "/vs/ask-your-ai": { file: "/og/og-vs-ask-your-ai-30a188ea.png", alt: "Unvibe vs. asking your AI. Unvibe, free for Mac and Windows." },
  "/faq": { file: "/og/og-faq-a52154d4.png", alt: "Questions about Unvibe. Unvibe, free for Mac and Windows." },
  "/resources": { file: "/og/og-resources-46d8937d.png", alt: "The Unvibe guide. Unvibe, free for Mac and Windows." },
  "/build": { file: "/og/og-build-27011af8.png", alt: "How Unvibe is being built. Unvibe, free for Mac and Windows." },
  "/releases": { file: "/og/og-releases-7346aaf1.png", alt: "What shipped in Unvibe. Unvibe, free for Mac and Windows." },
  "/install-help": { file: "/og/og-install-help-30a9c113.png", alt: "Opening Unvibe the first time. Unvibe, free for Mac and Windows." },
  "/help": { file: "/og/og-help-f3e1b830.png", alt: "Stuck with Unvibe? Unvibe, free for Mac and Windows." },
  "/help/shortcut": { file: "/og/og-help-shortcut-178635fe.png", alt: "Control+U does nothing? Unvibe, free for Mac and Windows." },
  "/help/accessibility": { file: "/og/og-help-accessibility-6327695e.png", alt: "Unvibe and Mac Accessibility. Unvibe, free for Mac and Windows." },
  "/help/apple-could-not-verify": { file: "/og/og-help-apple-could-not-verify-5e9ad7e2.png", alt: "“Apple could not verify ‘Unvibe.’” Unvibe, free for Mac and Windows." },
  "/help/windows-protected-your-pc": { file: "/og/og-help-windows-protected-your-pc-3dd0a51a.png", alt: "“Windows protected your PC.” Unvibe, free for Mac and Windows." },
  "/investors": { file: "/og/og-investors-4d0cb6ac.png", alt: "Unvibe, on one page. Unvibe, free for Mac and Windows." },
  "/about": { file: "/og/og-about-13208ee2.png", alt: "Why Unvibe exists. Unvibe, free for Mac and Windows." },
  "/why": { file: "/og/og-why-609ca0f9.png", alt: "Nobody read the code. Unvibe, free for Mac and Windows." },
  "/privacy": { file: "/og/og-privacy-5f507161.png", alt: "Unvibe privacy. Unvibe, free for Mac and Windows." },
  "/terms": { file: "/og/og-terms-c49db1f6.png", alt: "Unvibe terms of use. Unvibe, free for Mac and Windows." },
  "/refund": { file: "/og/og-refund-d6149623.png", alt: "Unvibe refund policy. Unvibe, free for Mac and Windows." },
  "/data-controls": { file: "/og/og-data-controls-0c74fc2f.png", alt: "Your data controls. Unvibe, free for Mac and Windows." },
  "/account-deletion": { file: "/og/og-account-deletion-79da11b1.png", alt: "Deleting your Unvibe account. Unvibe, free for Mac and Windows." },
  "/listed-on": { file: "/og/og-listed-on-f738c664.png", alt: "Where Unvibe is listed. Unvibe, free for Mac and Windows." },
  "/spot-the-problem": { file: "/og/og-spot-the-problem-8be4fd4b.png", alt: "Spot the problem in this AI code. Unvibe, free for Mac and Windows." },
  "/spot-the-problem/1": { file: "/og/og-spot-the-problem-1-06e7b864.png", alt: "What goes wrong with totalOrders? Unvibe, free for Mac and Windows." },
  "/spot-the-problem/2": { file: "/og/og-spot-the-problem-2-b03ba1f3.png", alt: "What goes wrong with dueDateLabel? Unvibe, free for Mac and Windows." },
  "/spot-the-problem/3": { file: "/og/og-spot-the-problem-3-a8dbbfce.png", alt: "What goes wrong with new_cart? Unvibe, free for Mac and Windows." },
  "/spot-the-problem/4": { file: "/og/og-spot-the-problem-4-b99d603a.png", alt: "What goes wrong with this SQL query? Unvibe, free for Mac and Windows." },
  "/spot-the-problem/5": { file: "/og/og-spot-the-problem-5-bd6a066e.png", alt: "What goes wrong with this backup script? Unvibe, free for Mac and Windows." },
  "/spot-the-problem/6": { file: "/og/og-spot-the-problem-6-ad99a92f.png", alt: "What goes wrong with topScores? Unvibe, free for Mac and Windows." },
  "/spot-the-problem/7": { file: "/og/og-spot-the-problem-7-09031ce0.png", alt: "What goes wrong with make_batches? Unvibe, free for Mac and Windows." },
};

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
  card = PAGE_CARDS[path] ?? OG_CARDS.home,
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
