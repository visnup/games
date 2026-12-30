import assert from "node:assert/strict";
import { test } from "node:test";
import type { Ambition } from "../cards.ts";
import { blank, give } from "../test.ts";

test("10.2.1 suit: Material and Fuel cards add to Tycoon, Relic cards to Keeper, Psionic cards to Empath", () => {
  const g = blank();
  give(g, 0, "BC01");
  give(g, 0, "BC07");
  give(g, 0, "BC21");
  give(g, 0, "BC19");
  const p = g.players[0];
  // "Material and Fuel cards add to the Tycoon ambition"
  assert.equal(g.count("tycoon", p.seat), 2);
  // "Relic cards add to the Keeper ambition"
  assert.equal(g.count("keeper", p.seat), 1);
  // "Psionic cards add to the Empath ambition"
  assert.equal(g.count("empath", p.seat), 1);
});

test("10.2.1 suit: Weapon cards do not add to any ambitions", () => {
  const g = blank();
  give(g, 0, "BC13");
  give(g, 0, "BC14");
  const p = g.players[0];
  const all: Ambition[] = ["tycoon", "tyrant", "warlord", "keeper", "empath"];
  // "Weapon cards do not add to any ambitions"
  assert.deepEqual(
    all.map((a) => g.count(a, p.seat)),
    [0, 0, 0, 0, 0],
  );
});
