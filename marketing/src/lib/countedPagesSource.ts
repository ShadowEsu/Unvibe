/**
 * Where src/lib/countedPages.json comes from (Node only; the edge middleware imports the JSON, never this module):
 * every address in the sitemap, plus every other page route under src/app that takes no parameter (/licenses,
 * /kit, /rewards), minus the private pages that are never counted. `npm run pages:counted` rewrites the JSON, and
 * a test fails when the two differ, so a new page is never filed as "other".
 */
import { readdirSync } from "node:fs";
import path from "node:path";
import sitemap from "@/app/sitemap";
import { isSkippedPath } from "@/lib/siteLoads";

function pageRoutes(dir: string, route: string): string[] {
  const entries = readdirSync(dir, { withFileTypes: true });
  const here = entries.some((entry) => entry.isFile() && entry.name === "page.tsx") ? [route || "/"] : [];
  return [
    ...here,
    ...entries
      // Dynamic segments ([id], [key]) are listed by the sitemap or are private.
      .filter((entry) => entry.isDirectory() && !entry.name.startsWith("[") && !entry.name.startsWith("_"))
      .flatMap((entry) => pageRoutes(path.join(dir, entry.name), `${route}/${entry.name}`)),
  ];
}

export function countedPagesFromSource(appDir = path.join(process.cwd(), "src/app")): string[] {
  const fromSitemap = sitemap().map(({ url }) => new URL(url).pathname);
  const pages = new Set([...fromSitemap, ...pageRoutes(appDir, "")]);
  return Array.from(pages).filter((page) => !isSkippedPath(page)).sort();
}
