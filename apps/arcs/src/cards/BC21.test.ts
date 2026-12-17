import assert from "node:assert/strict";
import { isDeepStrictEqual } from "node:util";
import { test } from "node:test";
import { blank, fleet, give, ids, prelude } from "../test.ts";

test("BC21 Loyal Keepers: Provoking Outrage keeps this card but still discards other Guild cards of its type", () => {
  const g = blank();
  fleet(g);
  give(g, 0, "BC21");
  give(g, 0, "BC24");
  g.outrage(0, "relic", null);
  // "If you Provoke Outrage, keep this card."
  assert.ok(ids(g.players[0]).includes("BC21"));
  // Only this card is kept; other Relic Guild cards are discarded (7.7.4.1)
  assert.ok(!ids(g.players[0]).includes("BC24"));
});

test("BC21 Loyal Keepers: any resource can be spent as a Relic in the Prelude", () => {
  const g = blank();
  fleet(g);
  give(g, 0, "BC21");
  g.players[0].slots = ["fuel", null, null, null, null, null];
  g.court[0].agents = [1, 0, 0];
  prelude(g, 0);
  const spend = { kind: "spend", slot: 0, as: "relic" };
  // "You may spend any resources as Relics."
  assert.ok(g.decision()!.options.some((c) => isDeepStrictEqual(c, spend)));
});

test("BC21 Loyal Keepers: Relic Outrage does not stop spending Relics for their Prelude action", () => {
  const spend = { kind: "spend", slot: 0, as: "relic" };
  const without = blank();
  fleet(without);
  without.players[0].slots = ["relic", null, null, null, null, null];
  without.players[0].outrage = ["relic"];
  without.court[0].agents = [1, 0, 0];
  prelude(without, 0);
  // Control: Outrage stops the Relic's Prelude action (7.7.4.1.1)
  assert.ok(!(without.decision()?.options ?? []).some((c) => isDeepStrictEqual(c, spend)));

  const g = blank();
  fleet(g);
  give(g, 0, "BC21");
  g.players[0].slots = ["relic", null, null, null, null, null];
  g.players[0].outrage = ["relic"];
  g.court[0].agents = [1, 0, 0];
  prelude(g, 0);
  // "You ignore Outrage when spending Relics for its Prelude action."
  assert.ok(g.decision()!.options.some((c) => isDeepStrictEqual(c, spend)));
});
