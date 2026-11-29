/**
 * "Spot the problem in this AI code" (ledger 653, site idea 5): short snippets, each with one mistake and four
 * answers. The answer is in the page itself, so nothing is sent anywhere to check it.
 *
 * The data is unvibe-content's agents/unvibe-content/spot/snippets.json, copied byte for byte into
 * src/data/spotTheProblem.json. Each snippet and its fix was run (spot/sN/run.out) to prove the wrong result and the
 * fixed one, so change a snippet only together with its run.
 */
import data from "@/data/spotTheProblem.json";

export interface SpotPuzzle {
  /** "s1" to "s7"; the page is /spot-the-problem/<number>. */
  id: string;
  language: string;
  fileName: string;
  /** The request the code answers. */
  prompt: string;
  code: string;
  question: string;
  options: readonly string[];
  /** Index into `options`. */
  answer: number;
  explanation: string;
  fixed: string;
}

export const spotPuzzles: readonly SpotPuzzle[] = data;

export const SPOT_INDEX_PATH = "/spot-the-problem";

export function spotNumber(puzzle: SpotPuzzle): number {
  return Number(puzzle.id.slice(1));
}

export function spotPath(puzzle: SpotPuzzle): string {
  return `${SPOT_INDEX_PATH}/${spotNumber(puzzle)}`;
}

export function findSpotPuzzle(number: string): SpotPuzzle | undefined {
  return spotPuzzles.find((puzzle) => String(spotNumber(puzzle)) === number);
}

/** Option letters as the page shows them. */
export const OPTION_LETTERS = ["A", "B", "C", "D"] as const;

/** Every /spot-the-problem URL path, index first (for the sitemap). */
export const SPOT_PATHS: readonly string[] = [SPOT_INDEX_PATH, ...spotPuzzles.map(spotPath)];
