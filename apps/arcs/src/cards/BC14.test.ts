import assert from "node:assert/strict";
import { test } from "node:test";
import type { Choice } from "../game.ts";
import { blank, fleet, give, ids, prelude, s, turn } from "../test.ts";

test("BC14 Abduct: captures all Rival agents from the card, from every Rival, and leaves Loyal agents", () => {
  const g = blank();
  give(g, 0, "BC14");
  g.players[0].slots = ["weapon", "weapon", "weapon", null, null, null];
  g.court[0].agents = [1, 2, 1];
  turn(g, 0);
  // "Capture all Rival agents from a card": 3 Rival agents, 4 Weapon icons (3 resources + this card)
  assert.ok(g.actions(0, ["battle"]).some((c) => c.kind === "abduct" && c.card === 0));
  g.act(0, { kind: "abduct", card: 0 });
  assert.deepEqual([g.players[0].captives[1], g.players[0].captives[2], g.court[0].agents], [2, 1, [1, 0, 0]]);
});

test("BC14 Abduct: only cards with fewer Rival agents than your Weapon icons, counting this card, and at least one agent", () => {
  const g = blank();
  give(g, 0, "BC14");
  g.players[0].slots = ["weapon", null, null, null, null, null];
  g.court[0].agents = [0, 1, 0];
  g.court[1].agents = [0, 1, 1];
  g.court[2].agents = [0, 2, 1];
  g.court[3].agents = [3, 0, 0];
  turn(g, 0);
  // "fewer Rival agents than your total Weapon icons from resources and cards": 1 resource + this card = 2
  const abducts = g.actions(0, ["battle"]).filter((c) => c.kind === "abduct");
  assert.deepEqual(abducts, [{ kind: "abduct", card: 0 }]);
});

test("BC14 Prelude: may discard to place 3 ships only in a system you control, and may decline", () => {
  const g = blank();
  fleet(g);
  give(g, 0, "BC14");
  g.fresh[s("1.1")][0] = 2;
  prelude(g, 0);
  const options = g.decision()!.options;
  const places = options.filter((c): c is Extract<Choice, { kind: "prelude" }> => c.kind === "prelude" && c.card === "BC14" && !c.empty);
  // "place 3 ships in a system you control": 1.1 is the only system with more of your fresh ships than each Rival
  assert.deepEqual([...new Set(places.map((c) => c.system))], [s("1.1")]);
  // "You may": declining is possible
  assert.ok(options.some((c) => c.kind === "done"));
  g.apply(places[0]);
  g.decision();
  assert.deepEqual([g.fresh[s("1.1")][0], ids(g.players[0]).includes("BC14")], [5, false]);
});
