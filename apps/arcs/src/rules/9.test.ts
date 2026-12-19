import assert from "node:assert/strict";
import { test } from "node:test";
import { isDeepStrictEqual } from "node:util";
import { blank, court, fleet, give, prelude, s } from "../test.ts";

test("9.1 Prelude: any number and mix of resources may be spent, each optionally", () => {
  const g = blank();
  fleet(g);
  g.players[0].slots = ["fuel", "relic", null, null, null, null];
  g.fresh[s("1.1")][0] = 1;
  g.court[0].agents = [1, 0, 0];
  prelude(g, 0, "administration", 1);
  const fuel = { kind: "spend", slot: 0, as: "fuel" };
  const relic = { kind: "spend", slot: 1, as: "relic" };
  const options = g.decision()!.options;
  // "you may spend any number and mix of your resource tokens to optionally use their actions"
  assert.ok(options.some((c) => isDeepStrictEqual(c, fuel)));
  assert.ok(options.some((c) => isDeepStrictEqual(c, relic)));
  assert.ok(
    options.some((c) => c.kind === "done"),
    "spending is optional",
  );
  g.apply(fuel as never);
  g.apply(g.decision()!.options.find((c) => c.kind === "move")!);
  const after = g.decision()!.options;
  // "any number and mix": spending one doesn't end the Prelude
  assert.ok(after.some((c) => isDeepStrictEqual(c, relic)));
});

test("9.1 Prelude: each resource grants its own action", () => {
  const g = blank();
  const kinds = (r: Parameters<typeof g.grants>[0]) => [...g.grants(r)].sort();
  // "Material: Take a Build or Repair action."
  assert.deepEqual(kinds("material"), ["build", "repair"]);
  // "Fuel: Take a Move action."
  assert.deepEqual(kinds("fuel"), ["move"]);
  // "Relic: Take a Secure action."
  assert.deepEqual(kinds("relic"), ["secure"]);
});

test("9.1 Weapon: spending one lets action pips take Battle actions this turn", () => {
  const g = blank();
  fleet(g);
  g.players[0].slots = ["weapon", null, null, null, null, null];
  g.fresh[s("1.1")][0] = 2;
  g.fresh[s("1.1")][1] = 1;
  prelude(g, 0, "construction", 1);
  const weapon = { kind: "spend", slot: 0, as: "weapon" };
  assert.ok(g.decision()!.options.some((c) => isDeepStrictEqual(c, weapon)));
  g.apply(weapon as never);
  g.decision();
  // "This turn, you may spend any action pips from your card play to take Battle actions"
  assert.equal(g.turn!.weapon, true);
});

test("9.2.1 Placing: after taking a resource you may rearrange your slots", () => {
  const g = blank();
  fleet(g);
  g.players[0].slots = ["material", null, null, null, null, null];
  g.hold(0, "fuel");
  const options = g.decision()!.options;
  // "At this time, you may rearrange any resources in your resource slots"
  const arranges = options.filter((c) => c.kind === "arrange");
  assert.ok(
    arranges.some((c) => c.kind === "arrange" && c.slots[0] === "material"),
    "keeping the order is offered",
  );
  assert.ok(
    arranges.some((c) => c.kind === "arrange" && c.slots[0] === "fuel"),
    "swapping is offered",
  );
});

test("9.2.1 Placing: you must discard resources you cannot hold, and choose which", () => {
  const g = blank();
  fleet(g);
  g.players[0].slots = ["material", "fuel", null, null, null, null];
  g.hold(0, "weapon");
  const options = g.decision()!.options;
  // "you must discard resources you cannot hold": the player picks which one
  const discards = options.flatMap((c) => (c.kind === "discard" ? [c.resource] : [])).sort();
  assert.deepEqual(discards, ["fuel", "material", "weapon"]);
});

test("9.3.1 Access: resources on a card can't be stolen and go with the card when it is stolen", () => {
  const g = blank();
  give(g, 1, "BC06");
  const held = g.owned(1, "fuel");
  assert.ok(held > 0);
  // "they cannot be stolen in battle unless explicitly allowed"
  assert.equal(g.stealable(1, "fuel"), false);
  g.pinch(2, 1, 0);
  // "If a card holding resources is stolen, the resources on the card stay on it"
  assert.equal(g.owned(2, "fuel"), held);
  assert.equal(g.owned(1, "fuel"), 0);
});

test("9.3.1 Access: resources on a discarded card return to the supply", () => {
  const g = blank();
  give(g, 0, "BC06");
  assert.ok(g.owned(0, "fuel") > 0);
  g.drop(0, "BC06");
  // "If it is buried, discarded, or scrapped, the resources on it return to the supply"
  assert.equal(g.owned(0, "fuel"), 0);
  assert.ok(g.courtDiscard.some((c) => c.id === court("BC06").id));
});
