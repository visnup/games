import assert from "node:assert/strict";
import { isDeepStrictEqual } from "node:util";
import test from "node:test";
import type { Choice } from "../game.ts";
import { blank, fleet, give, ids, prelude, s } from "../test.ts";

test("BC15 Loyal Marines: Provoking Outrage keeps this card while other Weapon Guild cards go", () => {
  const g = blank();
  give(g, 0, "BC11");
  give(g, 0, "BC15");
  g.outrage(0, "weapon", null);
  // "If you Provoke Outrage, keep this card."
  assert.deepEqual(ids(g.players[0]), ["BC15"]);
});

test("BC15 Loyal Marines: any resource is spendable as a Weapon, even with Weapon Outrage", () => {
  const g = blank();
  fleet(g);
  give(g, 0, "BC15");
  g.players[0].slots = ["fuel", null, null, null, null, null];
  g.players[0].outrage = ["weapon"];
  g.fresh[s("1.1")][0] = 1;
  g.fresh[s("1.1")][1] = 1;
  prelude(g, 0, "construction");
  // "You may spend any resources as Weapons. You ignore Outrage when spending Weapons"
  const spend = { kind: "spend", slot: 0, as: "weapon" };
  assert.ok(g.decision()!.options.some((c) => isDeepStrictEqual(c, spend)));
});

test("BC15 Loyal Marines: Prelude discards it to place 3 ships, only in a system you control", () => {
  const g = blank();
  fleet(g);
  give(g, 0, "BC15");
  g.fresh[s("1.1")][0] = 2;
  g.fresh[s("2.1")][1] = 2;
  prelude(g, 0);
  const placing = g.decision()!.options.filter((c): c is Extract<Choice, { kind: "prelude" }> => c.kind === "prelude" && c.card === "BC15" && !c.empty);
  // "place 3 ships in a system you control"
  assert.deepEqual([...new Set(placing.map((c) => c.system))], [s("1.1")]);
  g.apply(placing.find((c) => c.system === s("1.1"))!);
  g.decision();
  assert.deepEqual([g.fresh[s("1.1")][0], ids(g.players[0])], [5, []]);
});
