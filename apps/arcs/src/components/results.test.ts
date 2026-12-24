import assert from "node:assert/strict";
import test from "node:test";
import type { Point } from "../review.ts";

test("an undo drops the results for what it took back", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  process.env.VERSIONS ??= "{}";
  const { keep, kept } = await import("./results.ts");
  const row = (n: number) => ({ n }) as Point;
  const at = (log: number[], version = "v") => kept("game", version, log).map((r) => r.n);
  for (const n of [0, 2, 3]) keep("game", "v", [5, 1, 0, 2], row(n));
  assert.deepEqual(at([5, 1, 0, 2, 7]), [0, 2, 3]);
  assert.deepEqual(at([5, 1, 0]), [0, 2]);
  assert.deepEqual(at([5, 1, 4, 2]), [0]);
  assert.deepEqual(at([5, 1, 0, 2], "newer bots"), []);
  keep("game", "v", [5, 1, 4], row(2));
  assert.deepEqual(at([5, 1, 4]), [0, 2]);
});
