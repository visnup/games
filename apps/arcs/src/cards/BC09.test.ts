import assert from "node:assert/strict";
import test from "node:test";
import { type Choice } from "../game.ts";
import { blank, fleet, give, ids, prelude, turn } from "../test.ts";

const shipping = (c: Choice) => c.kind === "prelude" && c.card === "BC09";

test("BC09 Prelude: the player picks how many Fuel to gain, up to their empty slots", () => {
  const g = blank();
  fleet(g);
  give(g, 0, "BC09");
  prelude(g, 0);
  const counts = g
    .decision()!
    .options.filter(shipping)
    .map((c) => (c as Extract<Choice, { kind: "prelude" }>).count);
  // "gain Fuel up to your number of empty resource slots": 2 open slots, so 1 and 2 are both offered, never 3
  assert.ok(counts.includes(1) && counts.includes(2) && !counts.includes(3));
  const one = g.decision()!.options.find((c) => shipping(c) && (c as Extract<Choice, { kind: "prelude" }>).count === 1)!;
  g.apply(one);
  assert.deepEqual(g.players[0].slots.filter((r) => r === "fuel").length, 1);
  assert.equal(g.supply.fuel, 4);
  // "You may discard this"
  assert.ok(!ids(g.players[0]).includes("BC09"));
  assert.ok(g.courtDiscard.some((c) => c.id === "BC09"));
});

test("BC09 Synthesize: the Build action gains 1 Fuel", () => {
  const g = blank();
  fleet(g);
  give(g, 0, "BC09");
  turn(g, 0, "construction", 1);
  // "Synthesize (Build): Gain 1 Fuel."
  assert.ok(g.actions(0, ["build"]).some((c) => c.kind === "synthesize"));
  g.act(0, { kind: "synthesize" });
  assert.equal(g.players[0].slots.filter((r) => r === "fuel").length, 1);
  assert.equal(g.supply.fuel, 4);
  assert.ok(ids(g.players[0]).includes("BC09"));
});

test("BC09 Prelude: with the Fuel supply empty, the Fuel is stolen from a Rival instead", () => {
  const g = blank();
  fleet(g);
  give(g, 0, "BC09");
  g.supply.fuel = 0;
  g.players[1].slots = ["fuel", null, null, null, null, null];
  prelude(g, 0);
  const one = g.decision()!.options.find((c) => shipping(c) && (c as Extract<Choice, { kind: "prelude" }>).count === 1)!;
  g.apply(one);
  const d = g.decision();
  // "If the Fuel supply empties, steal the Fuel instead."
  if (d?.options.some((c) => c.kind === "steal")) g.apply(d.options.find((c) => c.kind === "steal")!);
  assert.equal(g.players[0].slots.filter((r) => r === "fuel").length, 1);
  assert.equal(g.players[1].slots.filter((r) => r === "fuel").length, 0);
});

test("BC09 Prelude: it may be discarded even with no empty slot to fill", () => {
  const g = blank();
  fleet(g);
  give(g, 0, "BC09");
  g.players[0].slots = ["material", "relic", null, null, null, null];
  prelude(g, 0);
  // "Any card that says you can discard it to do something else can simply be discarded."
  assert.ok(g.decision()!.options.some(shipping));
});
