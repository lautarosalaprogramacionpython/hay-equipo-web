import assert from "node:assert/strict";
import { test } from "node:test";
import { parseMatchScore } from "../src/matchScore.js";

test("match score parser normalizes sets and identifies the winner", () => {
  assert.deepEqual(parseMatchScore("6-4,6-7, 7-5"), {
    score: "6-4, 6-7, 7-5",
    winnerSide: 1,
  });
  assert.equal(parseMatchScore("4-6, 6-3, 5-7").winnerSide, 2);
});

test("match score parser rejects malformed, tied, and non-decisive results", () => {
  for (const score of ["", "6:4, 6:2", "6-6", "6-4, 4-6", "6-5", "6-4, 6-3, 6-1, 6-0", "6-4, 6-3, 5-7"]) {
    assert.throws(() => parseMatchScore(score));
  }
});
