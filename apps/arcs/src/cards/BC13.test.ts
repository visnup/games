import assert from "node:assert/strict";
import { test } from "node:test";
import { isDeepStrictEqual } from "node:util";
import type { Choice } from "../game.ts";
import { blank, dice, fleet, give, ids, prelude, s, turn } from "../test.ts";

test("BC13 Prelude: may discard to place 3 ships in a system you control, and may decline", () => {
  const g = blank();
  fleet(g);
  give(g, 0, "BC13");
  g.fresh[s("1.1")][0] = 2;
  g.fresh[s("1.2")][0] = 1;
  g.fresh[s("1.2")][1] = 2;
  prelude(g, 0);
  const options = g.decision()!.options;
  const places = options.filter((c): c is Extract<Choice, { kind: "prelude" }> => c.kind === "prelude" && c.card === "BC13" && !c.empty);
  // "a system you control": 1.1 is controlled, 1.2 is controlled by a Rival
  assert.ok(places.some((c) => c.system === s("1.1")));
  assert.ok(!places.some((c) => c.system === s("1.2")));
  // "You may": declining is always possible
  assert.ok(options.some((c) => c.kind === "done"));
  g.apply(places.find((c) => c.system === s("1.1"))!);
  g.decision();
  // "place 3 ships" and "discard this"
  assert.deepEqual([g.fresh[s("1.1")][0], ids(g.players[0]).includes("BC13")], [5, false]);
});

test("BC13 reroll limit: total Weapon icons count resources and cards, this card included", () => {
  const g = blank();
  give(g, 0, "BC13");
  g.players[0].slots = ["weapon", "weapon", null, null, null, null];
  // "your total Weapon icons from resources and cards": 2 resources + this Weapon card
  assert.equal(g.weapons(g.players[0]), 3);
});

test("BC13 reroll: after the roll you may reroll skirmish dice, but no more than your Weapon icons", () => {
  const g = blank();
  fleet(g);
  give(g, 0, "BC13");
  g.fresh[s("1.1")][0] = 3;
  g.fresh[s("1.1")][1] = 1;
  turn(g, 0);
  g.stack = [{ t: "act", seat: 0 }];
  const battle = { kind: "battle", system: s("1.1"), defender: 1, assault: 0, skirmish: 3, raid: 0 } as Choice;
  assert.ok(g.decision()!.options.some((c) => isDeepStrictEqual(c, battle)));
  g.rng = dice(3, 4, 5);
  g.apply(battle);
  const rerolls = (g.decision()?.options ?? []).filter((c): c is Extract<Choice, { kind: "reroll" }> => c.kind === "reroll");
  // "reroll a number of skirmish dice up to your total Weapon icons": only this card's 1 icon, with 3 blanks rolled
  assert.ok(rerolls.some((c) => c.blanks === 1));
  assert.ok(rerolls.every((c) => c.hits + c.blanks <= 1));
});
