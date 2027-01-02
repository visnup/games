import assert from "node:assert/strict";
import test from "node:test";
import { DICE } from "./game.ts";
import { odds } from "./odds.ts";

test("odds count every way the dice can land", () => {
  const rolls = DICE.assault.flatMap((a) => DICE.skirmish.flatMap((s) => DICE.raid.map((r) => [a, s, r])));
  const shown = odds({ assault: 1, skirmish: 1, raid: 1 });
  for (const k of ["hit", "building", "key", "self"] as const) {
    const sums = rolls.map((dice) => dice.reduce((n, f) => n + f[k], 0));
    assert.equal(shown[k].length, Math.max(...sums), k);
    shown[k].forEach((p, i) => assert.ok(Math.abs(p - sums.filter((n) => n > i).length / rolls.length) < 1e-9, `${i + 1} ${k}`));
  }
  assert.equal(shown.intercept.length, 1);
  assert.ok(Math.abs(shown.intercept[0] - rolls.filter((dice) => dice.some((f) => f.intercept)).length / rolls.length) < 1e-9);
});

test("no dice have no odds", () => assert.deepEqual(odds({ assault: 0, skirmish: 0, raid: 0 }), { hit: [], building: [], key: [], self: [], intercept: [] }));
