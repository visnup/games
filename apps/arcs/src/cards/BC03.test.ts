import assert from "node:assert/strict";
import { test } from "node:test";
import { isDeepStrictEqual } from "node:util";
import { blank, fleet, give, prelude } from "../test.ts";

const material = (p: { slots: (string | null)[]; extra: string[] }) => [...p.slots, ...p.extra].filter((r) => r === "material").length;

test("BC03 Prelude: may discard this even when there is no Material to steal", () => {
  const g = blank();
  fleet(g);
  give(g, 0, "BC03");
  prelude(g, 0);
  // "Can I discard this even if there is nothing to steal? Yes."
  assert.ok(g.decision()!.options.some((c) => isDeepStrictEqual(c, { kind: "prelude", card: "BC03", empty: true })));
});

test("BC03 After scoring: Rivals discard all Material even if Tycoon wasn't scored, the holder keeps theirs", () => {
  const g = blank();
  give(g, 0, "BC03");
  g.players[0].slots = ["material", null, null, null, null, null];
  g.players[1].slots = ["material", "material", "fuel", null, null, null];
  g.players[2].slots = ["material", null, null, null, null, null];
  g.cartel(0, "material", "BC03");
  // "After scoring, Rivals discard all Material" / FAQ: even if Tycoon wasn't scored
  assert.deepEqual([material(g.players[0]), material(g.players[1]), material(g.players[2]), g.players[1].slots.includes("fuel")], [1, 0, 0, true]);
});

test("BC03 supply: counts for Tycoon, can't be stolen, and goes with the card when it is stolen", () => {
  const g = blank();
  give(g, 0, "BC03");
  g.supply.material = 3;
  // "You keep the Material supply on here. (You add it to Tycoon but can't spend it.)"
  assert.equal(g.count("tycoon", g.players[0]), 4);
  // FAQ: the resources cannot be stolen
  assert.equal(g.stealable(0, "material"), false);
  g.pinch(1, 0, 0);
  // "If a card holding resources is stolen, the resources on the card stay on it."
  assert.deepEqual([g.count("tycoon", g.players[1]), g.count("tycoon", g.players[0])], [4, 0]);
});
