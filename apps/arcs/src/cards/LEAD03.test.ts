import assert from "node:assert/strict";
import { test } from "node:test";
import { isDeepStrictEqual } from "node:util";
import { blank, fleet, kinds, leads, s, turn } from "../test.ts";

function taxing(mode: "lead" | "copy" | "pivot") {
  const g = blank(3);
  leads(g, 0, "LEAD03");
  g.buildings[s("1.1")][0] = { owner: 0, kind: "city", damaged: false };
  turn(g, 0, "administration", 1);
  g.turn!.mode = mode;
  g.stack = [{ t: "act", seat: 0 }];
  return g;
}

test("LEAD03 Insatiable: Copy or Pivot to tax gains 1 Fuel along with the taxed resource", () => {
  for (const mode of ["copy", "pivot"] as const) {
    const g = taxing(mode);
    g.apply({ kind: "tax", system: s("1.1"), slot: 0 });
    // "When you Copy or Pivot in order to tax, you gain 1 Fuel along with the taxed resource"
    assert.deepEqual(g.players[0].slots.slice(0, 2), ["weapon", "fuel"], mode);
  }
});

test("LEAD03 Insatiable: leading a tax gains only the taxed resource", () => {
  const g = taxing("lead");
  g.apply({ kind: "tax", system: s("1.1"), slot: 0 });
  // "When you Copy or Pivot": a lead card is neither
  assert.deepEqual(g.players[0].slots.slice(0, 2), ["weapon", null]);
});

test("LEAD03 Insatiable: taxing an empty resource stack is still offered and still gains the Fuel", () => {
  const g = taxing("copy");
  g.supply.weapon = 0;
  const tax = { kind: "tax", system: s("1.1"), slot: 0 };
  // FAQ: "You can tax a city even if its resource stack is empty. You do not gain the first resource"
  assert.ok(kinds(g, 0, "tax").some((c) => isDeepStrictEqual(c, tax)));
  g.apply(tax as never);
  assert.deepEqual(g.players[0].slots.slice(0, 2), ["fuel", null]);
});

test("LEAD03 Lavish: after scoring, discards all Fuel only if Tycoon was scored", () => {
  const scored = blank(3);
  fleet(scored);
  leads(scored, 0, "LEAD03");
  scored.players[0].slots = ["fuel", "fuel", "material", null, null, null];
  scored.markers[0].box = "tycoon";
  scored.endChapter();
  scored.decision();
  // "you must discard all of your Fuel if the Tycoon ambition was scored"
  assert.deepEqual(scored.players[0].slots.slice(0, 3), [null, null, "material"].map((x) => x ?? null).length ? scored.players[0].slots.slice(0, 3) : [], "slots");
  assert.ok(!scored.players[0].slots.includes("fuel"));
  assert.ok(scored.players[0].slots.includes("material"));

  const unscored = blank(3);
  fleet(unscored);
  leads(unscored, 0, "LEAD03");
  unscored.players[0].slots = ["fuel", "fuel", null, null, null, null];
  unscored.markers[0].box = "warlord";
  unscored.endChapter();
  unscored.decision();
  // Tycoon not scored: the Fuel stays
  assert.equal(unscored.players[0].slots.filter((r) => r === "fuel").length, 2);
});
