import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ExplainDownload } from "@/components/paper/ExplainParts";
import { SpotQuiz } from "@/components/paper/SpotQuiz";
import { TryIt } from "@/components/paper/TryIt";
import { breadcrumbJsonLd, jsonLdScript } from "@/lib/jsonLd";
import { OG_CARDS, PAGE_CARDS, pageMetadata } from "@/lib/pageMeta";
import { findSpotPuzzle, OPTION_LETTERS, SPOT_INDEX_PATH, spotNumber, spotPath, spotPuzzles } from "@/lib/spotTheProblem";
import { explainMono } from "../../explain/mono";
import "../../explain/explain.css";
import "../spot.css";

interface Params {
  params: { n: string };
}

export const dynamicParams = false;

export function generateStaticParams(): Params["params"][] {
  return spotPuzzles.map((puzzle) => ({ n: String(spotNumber(puzzle)) }));
}

export function generateMetadata({ params }: Params): Metadata {
  const puzzle = findSpotPuzzle(params.n);
  if (!puzzle) return {};
  return pageMetadata({
    path: spotPath(puzzle),
    title: `Spot the problem in this AI code: ${puzzle.language}, puzzle ${spotNumber(puzzle)}`,
    description: `${puzzle.question} Pick one of four answers, then see what goes wrong and the fix. We ran the code to check both.`,
    // A puzzle added after the cards were made keeps the /explain card until it has its own.
    card: PAGE_CARDS[spotPath(puzzle)] ?? OG_CARDS.explain,
  });
}

/** One puzzle: the request, the code, four answers, then the answer and the fix, all in the page (no AI call). */
export default function SpotPuzzlePage({ params }: Params) {
  const puzzle = findSpotPuzzle(params.n);
  if (!puzzle) notFound();
  const number = spotNumber(puzzle);
  const others = spotPuzzles.filter((other) => other.id !== puzzle.id);

  return (
    <article className={`explain-page spot-page ${explainMono.variable}`}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: jsonLdScript(breadcrumbJsonLd([{ name: "Spot the problem", path: SPOT_INDEX_PATH }, { name: `Puzzle ${number}`, path: spotPath(puzzle) }])),
        }}
      />
      <div className="explain-head">
        <nav aria-label="Breadcrumb" className="explain-crumb">
          <Link href={SPOT_INDEX_PATH}>Spot the problem</Link> <span aria-hidden="true">/</span> Puzzle {number} of {spotPuzzles.length}
        </nav>
        <h1>Spot the problem in this AI code</h1>
        <p>
          {puzzle.language}. The task: &quot;{puzzle.prompt}.&quot; Read the code, then pick what goes wrong.
        </p>
      </div>

      <figure className="explain-card spot-code">
        <figcaption>{puzzle.fileName}</figcaption>
        <pre tabIndex={0}><code>{puzzle.code}</code></pre>
      </figure>

      <SpotQuiz question={puzzle.question} options={puzzle.options} answer={puzzle.answer}>
        <p className="spot-answer__pick">
          <b>Answer {OPTION_LETTERS[puzzle.answer]}:</b> {puzzle.options[puzzle.answer]}
        </p>
        <p>{puzzle.explanation}</p>
        <figure className="spot-code spot-code--fixed">
          <figcaption>The fix: {puzzle.fileName}</figcaption>
          <pre tabIndex={0}><code>{puzzle.fixed}</code></pre>
        </figure>
      </SpotQuiz>

      <section className="explain-card spot-try" aria-labelledby="spot-try-title">
        <h2 id="spot-try-title">Explain it at your depth</h2>
        <p>The code is already in the box below. Pick a level and press Explain it, and Vibe explains it in plain English. Free, no account.</p>
      </section>
      <section aria-label={`Try it with ${puzzle.fileName}`}>
        <TryIt sample={puzzle.code} fileName={puzzle.fileName} answerSurface="spot_answer" errorSurface="spot_try" emailHref="/beta#email-link" />
      </section>

      <ExplainDownload surface="spot" forAiCode />

      <div className="explain-card explain-more">
        <nav aria-labelledby="spot-more-title">
          <h2 id="spot-more-title">More puzzles</h2>
          <ul>
            {others.map((other) => (
              <li key={other.id}>
                <Link href={spotPath(other)}>
                  Puzzle {spotNumber(other)}: {other.language}
                </Link>
              </li>
            ))}
            <li><Link href={SPOT_INDEX_PATH}>All puzzles</Link></li>
          </ul>
        </nav>
      </div>
    </article>
  );
}
