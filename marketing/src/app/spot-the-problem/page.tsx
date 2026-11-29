import type { Metadata } from "next";
import Link from "next/link";
import { ExplainDownload } from "@/components/paper/ExplainParts";
import { OG_CARDS, pageMetadata } from "@/lib/pageMeta";
import { SPOT_INDEX_PATH, spotNumber, spotPath, spotPuzzles } from "@/lib/spotTheProblem";
import { explainMono } from "../explain/mono";
import "../explain/explain.css";
import "./spot.css";

const title = "Spot the problem in this AI code";
const description = `${spotPuzzles.length} short puzzles, each a short piece of AI-written code with one mistake left in on purpose. Pick an answer, then see what goes wrong and the fix. Free, no account.`;

export const metadata: Metadata = pageMetadata({ path: SPOT_INDEX_PATH, title, description, card: OG_CARDS.explain });

export default function SpotIndexPage() {
  return (
    <article className={`explain-page spot-page ${explainMono.variable}`}>
      <div className="explain-head">
        <h1>{title}</h1>
        <p>
          {spotPuzzles.length} short snippets, each with one mistake that is easy to miss when you accept code without reading it. Pick an
          answer and the page shows what goes wrong and the fix. Each snippet was written with an AI tool for this page, with one mistake
          left in on purpose. We ran every snippet and every fix to check them.
        </p>
      </div>

      <section className="explain-card" aria-labelledby="spot-list-title">
        <h2 id="spot-list-title">The puzzles</h2>
        <ul className="explain-langs">
          {spotPuzzles.map((puzzle) => (
            <li key={puzzle.id}>
              <Link href={spotPath(puzzle)}>
                Puzzle {spotNumber(puzzle)}: {puzzle.language}
              </Link>
              <span>{puzzle.prompt}</span>
            </li>
          ))}
        </ul>
      </section>

      <ExplainDownload surface="spot" forAiCode />
    </article>
  );
}
