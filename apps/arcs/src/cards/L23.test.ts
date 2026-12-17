import assert from "node:assert/strict";
import { test } from "node:test";
import { isDeepStrictEqual } from "node:util";
import { blank, fleet, learns, prelude, s, turn } from "../test.ts";

test("L23 Warlord's Cruelty: while Warlord is declared, a city already taxed this turn can be taxed again", () => {
  const g = blank(3);
  fleet(g);
  learns(g, 0, "L23");
  g.markers[0].box = "warlord";
  const x = s("1.1");
  g.buildings[x][0] = { owner: 0, kind: "city", damaged: false };
  turn(g, 0, "administration", 2);
  g.stack = [{ t: "act", seat: 0 }];
  g.apply({ kind: "tax", system: x, slot: 0 });
  g.decision();
  // "you may tax cities that you already taxed this turn"
  const again = g.actions(0, ["tax"]).filter((c) => c.kind === "tax" && c.system === x);
  assert.ok(again.length > 0);
});

test("L23 Warlord's Cruelty: a city already taxed can't be taxed again when Warlord is not declared", () => {
  const g = blank(3);
  fleet(g);
  learns(g, 0, "L23");
  const x = s("1.1");
  g.buildings[x][0] = { owner: 0, kind: "city", damaged: false };
  turn(g, 0, "administration", 2);
  g.stack = [{ t: "act", seat: 0 }];
  g.apply({ kind: "tax", system: x, slot: 0 });
  g.decision();
  // "While Warlord is declared": without it, the Tax Limit holds (rule 7.1.2)
  const again = g.actions(0, ["tax"]).filter((c) => c.kind === "tax" && c.system === x);
  assert.equal(again.length, 0);
});

test("L23 Warlord's Cruelty: Prelude may discard this to clear only your Weapon Outrage, and may be skipped", () => {
  const g = blank(3);
  fleet(g);
  learns(g, 0, "L23");
  g.players[0].outrage = ["weapon", "fuel"];
  g.players[0].agents = 8;
  prelude(g, 0);
  const options = g.decision()!.options;
  const clear = options.find((c) => c.kind === "prelude" && c.card === "L23" && c.clear);
  // "You may discard this to clear your Weapon Outrage": offered, and declining is possible
  assert.ok(clear);
  assert.ok(options.some((c) => c.kind === "done"));
  g.apply(clear!);
  g.decision();
  // clears Weapon Outrage only, and the card is discarded
  assert.deepEqual(g.players[0].outrage, ["fuel"]);
  assert.ok(!isDeepStrictEqual(g.players[0].lore, ["L23"]));
  assert.deepEqual(g.players[0].lore, []);
});
