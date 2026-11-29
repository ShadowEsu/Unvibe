// Rewrites src/lib/countedPages.json, the public pages counted by name (src/lib/countedPagesSource.ts).
// Run after adding or removing a page: npm run pages:counted
import { writeFileSync } from "node:fs";
import path from "node:path";
import { countedPagesFromSource } from "../src/lib/countedPagesSource";

const pages = countedPagesFromSource();
writeFileSync(path.join(process.cwd(), "src/lib/countedPages.json"), `${JSON.stringify(pages, null, 2)}\n`);
console.log(`${pages.length} pages`);
