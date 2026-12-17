import assert from "node:assert/strict";
import { test } from "node:test";
import { isDeepStrictEqual } from "node:util";
import type { Choice } from "../game.ts";
import { blank, dice, kinds, learns, s, turn } from "../test.ts";

test("L02 Fire Rifles: only fresh Loyal ships collect a skirmish die, damaged ones don't", () => {
  const g = blank(3);
  learns(g, 0, "L02");
  g.fresh[s("1.1")] = [1, 0, 0];
  g.damaged[s("1.1")] = [2, 0, 0];
  g.fresh[s("1.0")] = [0, 2, 0];
  turn(g, 0);
  g.stack = [{ t: "act", seat: 0 }];
  g.rng = dice(0, 0, 0);
  // "collect skirmish dice for fresh Loyal ships there": 1 fresh ship, so 1 die and 1 hit
  g.apply({ kind: "rifles", system: s("1.1"), target: s("1.0"), defender: 1 });
  g.decision();
  assert.deepEqual([g.fresh[s("1.0")][1], g.damaged[s("1.0")][1]], [1, 1]);

  const h = blank(3);
  learns(h, 0, "L02");
  h.damaged[s("1.1")] = [2, 0, 0];
  h.fresh[s("1.0")] = [0, 1, 0];
  turn(h, 0);
  // "fresh Loyal ships there": with only damaged ships there are no dice to collect
  assert.ok(!kinds(h, 0, "battle").some((c) => c.kind === "rifles"));
});

test("L02 Fire Rifles: hits ships before buildings", () => {
  const g = blank(3);
  learns(g, 0, "L02");
  g.fresh[s("1.1")] = [1, 0, 0];
  g.fresh[s("1.2")] = [0, 1, 0];
  g.buildings[s("1.2")][0] = { owner: 1, kind: "city", damaged: false };
  turn(g, 0);
  g.stack = [{ t: "act", seat: 0 }];
  g.rng = dice(0);
  // "(Hit ships before buildings.)"
  g.apply({ kind: "rifles", system: s("1.1"), target: s("1.2"), defender: 1 });
  g.decision();
  assert.deepEqual([g.fresh[s("1.2")][1], g.damaged[s("1.2")][1], g.buildings[s("1.2")][0]!.damaged], [0, 1, false]);
});

test("L02 Fire Rifles: the player chooses the defender and the adjacent system", () => {
  const g = blank(3);
  learns(g, 0, "L02");
  g.fresh[s("1.1")] = [1, 0, 0];
  g.fresh[s("1.2")] = [0, 1, 1];
  g.fresh[s("1.0")] = [0, 0, 1];
  turn(g, 0);
  const options = kinds(g, 0, "battle");
  // "choose a defender in an adjacent system": each Rival in each adjacent system is its own option
  for (const [target, defender] of [
    [s("1.2"), 1],
    [s("1.2"), 2],
    [s("1.0"), 2],
  ]) {
    const rifles = { kind: "rifles", system: s("1.1"), target, defender } as Choice;
    assert.ok(
      options.some((c) => isDeepStrictEqual(c, rifles)),
      `defender ${defender} at ${target}`,
    );
  }
});
