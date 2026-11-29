import assert from "node:assert/strict";
import { describe, it } from "node:test";
import sitemap from "@/app/sitemap";
import { findSpotPuzzle, SPOT_PATHS, spotPath, spotPuzzles } from "@/lib/spotTheProblem";

describe("spot the problem puzzles", () => {
  it("each has four distinct answers and a right answer among them", () => {
    for (const puzzle of spotPuzzles) {
      assert.equal(puzzle.options.length, 4, puzzle.id);
      assert.equal(new Set(puzzle.options).size, 4, `${puzzle.id}: two answers are the same`);
      assert.ok(Number.isInteger(puzzle.answer) && puzzle.answer >= 0 && puzzle.answer < 4, `${puzzle.id}: answer ${puzzle.answer}`);
      assert.notEqual(puzzle.code, puzzle.fixed, `${puzzle.id}: the fix changes nothing`);
    }
  });

  it("gives every puzzle its own page, reachable by number and listed in the sitemap", () => {
    const paths = spotPuzzles.map(spotPath);
    assert.equal(new Set(paths).size, paths.length);
    for (const puzzle of spotPuzzles) assert.equal(findSpotPuzzle(spotPath(puzzle).split("/").pop() ?? ""), puzzle);
    const listed = new Set(sitemap().map(({ url }) => new URL(url).pathname));
    for (const path of SPOT_PATHS) assert.ok(listed.has(path), path);
  });
});
