import assert from "node:assert/strict";
import { test } from "node:test";
import { isDeepStrictEqual } from "node:util";
import { blank, fleet, give, ids, prelude } from "../test.ts";

const has = (options: readonly object[], want: object) => options.some((c) => isDeepStrictEqual(c, want));

test("BC07 Loyal Pilots: may spend any resource as Fuel, offered as a choice and only with the card", () => {
  const g = blank();
  fleet(g);
  give(g, 0, "BC07");
  g.players[0].slots = ["relic", null, null, null, null, null];
  prelude(g, 0, "construction", 1);
  // "You may spend any resources as Fuel"
  assert.ok(has(g.decision()?.options ?? [], { kind: "spend", slot: 0, as: "fuel" }));

  const h = blank();
  fleet(h);
  h.players[0].slots = ["relic", null, null, null, null, null];
  prelude(h, 0, "construction", 1);
  // without the card a Relic can't be spent as Fuel
  assert.ok(!has(h.decision()?.options ?? [], { kind: "spend", slot: 0, as: "fuel" }));
});

test("BC07 Loyal Pilots: spending a resource as Fuel gives its Move action", () => {
  const g = blank();
  fleet(g);
  give(g, 0, "BC07");
  g.players[0].slots = ["psionic", null, null, null, null, null];
  prelude(g, 0, "construction", 1);
  g.decision();
  g.apply({ kind: "spend", slot: 0, as: "fuel" });
  // "spend any resources as Fuel": Fuel's Prelude action is a Move
  const options = g.decision()?.options ?? [];
  assert.ok(options.some((c) => c.kind === "move"));
});

test("BC07 Loyal Pilots: ignores Fuel Outrage when spending Fuel for its Prelude action", () => {
  const g = blank();
  fleet(g);
  give(g, 0, "BC07");
  g.players[0].slots = ["fuel", null, null, null, null, null];
  g.players[0].outrage = ["fuel"];
  prelude(g, 0, "construction", 1);
  // "You ignore Outrage when spending Fuel for its Prelude action"
  assert.ok(has(g.decision()?.options ?? [], { kind: "spend", slot: 0, as: "fuel" }));

  const h = blank();
  fleet(h);
  h.players[0].slots = ["fuel", null, null, null, null, null];
  h.players[0].outrage = ["fuel"];
  prelude(h, 0, "construction", 1);
  // without the card, Outraged Fuel gives no Move
  assert.ok(!has(h.decision()?.options ?? [], { kind: "spend", slot: 0, as: "fuel" }));
});

test("BC07 Loyal Pilots: kept when you Provoke Outrage, while other Fuel Guild cards are discarded", () => {
  const g = blank();
  fleet(g);
  give(g, 0, "BC07");
  give(g, 0, "BC08");
  g.outrage(0, "fuel", null);
  g.decision();
  // "If you Provoke Outrage, keep this card."
  assert.deepEqual(ids(g.players[0]), ["BC07"]);
});
