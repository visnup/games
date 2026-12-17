import assert from "node:assert/strict";
import { test } from "node:test";
import { isDeepStrictEqual } from "node:util";
import { blank, fleet, give, ids, prelude, s } from "../test.ts";

const asMaterial = { kind: "spend", slot: 0, as: "material" };
const offers = (g: ReturnType<typeof blank>) => (g.decision()?.options ?? []).some((c) => isDeepStrictEqual(c, asMaterial));

function setup(withCard: boolean) {
  const g = blank();
  fleet(g);
  if (withCard) give(g, 0, "BC01");
  // a Loyal starport so Material's Build has something to do on a Mobilization turn
  g.buildings[s("1.1")][0] = { owner: 0, kind: "starport", damaged: false };
  g.fresh[s("1.1")][0] = 1;
  return g;
}

test("BC01 Loyal Engineers: may spend any resource as Material", () => {
  const g = setup(true);
  g.players[0].slots = ["fuel", null, null, null, null, null];
  prelude(g, 0, "mobilization", 1);
  // "You may spend any resources as Material": a Fuel can be spent as Material
  assert.ok(offers(g));
  const h = setup(false);
  h.players[0].slots = ["fuel", null, null, null, null, null];
  prelude(h, 0, "mobilization", 1);
  // without the card a Fuel can't be spent as Material
  assert.ok(!offers(h));
});

test("BC01 Loyal Engineers: ignores Material Outrage when spending Material for its Prelude action", () => {
  const g = setup(true);
  g.players[0].slots = ["material", null, null, null, null, null];
  g.players[0].outrage = ["material"];
  prelude(g, 0, "mobilization", 1);
  // "You ignore Outrage when spending Material for its Prelude action"
  assert.ok(offers(g));
  const h = setup(false);
  h.players[0].slots = ["material", null, null, null, null, null];
  h.players[0].outrage = ["material"];
  prelude(h, 0, "mobilization", 1);
  // without the card, Outraged Material can't be spent for its action
  assert.ok(!offers(h));
});

test("BC01 Loyal Engineers: keeps this card when you Provoke Outrage, other Material Guild cards are discarded", () => {
  const g = blank();
  fleet(g);
  give(g, 0, "BC01");
  give(g, 0, "BC02");
  g.outrage(0, "material", null);
  g.decision();
  // "If you Provoke Outrage, keep this card": Loyal Engineers stays, Mining Interest goes
  assert.deepEqual(ids(g.players[0]), ["BC01"]);
});
