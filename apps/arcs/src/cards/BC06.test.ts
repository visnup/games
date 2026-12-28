import assert from "node:assert/strict";
import test from "node:test";
import { isDeepStrictEqual } from "node:util";
import type { Choice } from "../game.ts";
import { blank, fleet, give, ids, prelude } from "../test.ts";

const fuel = (p: { slots: (string | null)[]; extra: string[] }) => [...p.slots, ...p.extra].filter((r) => r === "fuel").length;

test("BC06 Prelude: may discard this even when there is no Fuel to steal", () => {
  const g = blank();
  fleet(g);
  give(g, 0, "BC06");
  prelude(g, 0);
  // "You may discard this to steal 1 Fuel" / FAQ: can discard even if there is nothing to steal
  assert.ok(g.decision()!.options.some((c) => isDeepStrictEqual(c, { kind: "prelude", card: "BC06", empty: true })));
});

test("BC06 Prelude: discarding steals 1 Fuel from a Rival and the card leaves your Guild cards", () => {
  const g = blank();
  fleet(g);
  give(g, 0, "BC06");
  g.players[1].slots = ["fuel", "fuel", null, null, null, null];
  prelude(g, 0);
  const steals = g.decision()!.options.filter((c): c is Extract<Choice, { kind: "prelude" }> => c.kind === "prelude" && c.card === "BC06" && !c.empty);
  // "You may discard this to steal 1 Fuel": a steal option exists besides the empty discard
  assert.ok(steals.length > 0);
  g.apply(steals[0]);
  // the thief picks between slots that cost a raid different keys (judges, 2026-12-28)
  g.apply(g.decision()!.options.find((c) => c.kind === "steal")!);
  g.decision();
  // steal exactly 1 Fuel, and discard the card
  assert.deepEqual([fuel(g.players[0]), fuel(g.players[1]), ids(g.players[0]).includes("BC06")], [1, 1, false]);
});

test("BC06 After scoring: Rivals discard all Fuel even if Tycoon wasn't scored, the holder keeps theirs", () => {
  const g = blank();
  give(g, 0, "BC06");
  g.players[0].slots = ["fuel", null, null, null, null, null];
  g.players[1].slots = ["fuel", "fuel", "material", null, null, null];
  g.players[2].slots = ["fuel", null, null, null, null, null];
  g.cartel(0, "fuel", "BC06");
  // "After scoring, Rivals discard all Fuel" / FAQ: even if Tycoon wasn't scored
  assert.deepEqual([fuel(g.players[0]), fuel(g.players[1]), fuel(g.players[2]), g.players[1].slots.includes("material")], [1, 0, 0, true]);
});

test("BC06 supply: the Fuel kept on the card counts for you but can't be stolen", () => {
  const g = blank();
  give(g, 1, "BC06");
  // "You keep the Fuel supply on here" / FAQ: the resources cannot be stolen
  assert.ok(g.owned(1, "fuel") > 0);
  assert.equal(g.stealable(1, "fuel"), false);
});
