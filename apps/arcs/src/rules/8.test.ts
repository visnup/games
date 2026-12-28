import assert from "node:assert/strict";
import { test } from "node:test";
import { isDeepStrictEqual } from "node:util";
import type { Choice } from "../game.ts";
import { blank, court, fleet, give, ids, prelude, s, turn } from "../test.ts";

test("8.1.2 limits: a Guild card secured in this Prelude gives no Prelude action, but its other actions work", () => {
  const g = blank();
  fleet(g);
  g.court[0] = { card: court("BC02"), agents: [1, 0, 0] };
  g.courtDeck = g.courtDeck.filter((c) => c.id !== "BC02");
  g.fresh[s("1.1")][0] = 1;
  g.players[0].slots = ["relic", null, null, null, null, null];
  prelude(g, 0, "construction", 1);
  g.apply({ kind: "spend", slot: 0, as: "relic" });
  // taking the action is optional (9.1: "to optionally use their actions")
  g.apply(g.decision()!.options.find((c) => c.kind === "secure")!);
  const d = g.decision()!;
  assert.deepEqual(ids(g.players[0]), ["BC02"]);
  // "You cannot use Prelude actions on cards that you secured from the Court in the same Prelude"
  assert.ok(!d.options.some((c) => c.kind === "prelude"));
  // FAQ: non-Prelude actions on a card secured in this Prelude can be used
  assert.ok(g.actions(0, ["build"]).some((c) => isDeepStrictEqual(c, { kind: "manufacture" })));
});

test("8.1.2 limits: resources spent in Prelude stay out of the supply until the Prelude ends", () => {
  const g = blank();
  fleet(g);
  g.fresh[s("1.1")][0] = 1;
  g.players[0].slots = ["fuel", null, null, null, null, null];
  g.supply.fuel = 4;
  prelude(g, 0, "construction", 1);
  g.apply({ kind: "spend", slot: 0, as: "fuel" });
  // "Resources spent in Prelude return to the supply at the end of your Prelude, so you cannot regain them until then"
  assert.equal(g.supply.fuel, 4);
  assert.deepEqual(g.turn!.spent, ["fuel"]);
  g.endPrelude();
  assert.equal(g.supply.fuel, 5);
  assert.deepEqual(g.turn!.spent, []);
});

test("8.1.1 timing: no Prelude actions are offered once the Prelude has ended", () => {
  const g = blank();
  fleet(g);
  give(g, 0, "BC06");
  g.players[0].slots = ["fuel", null, null, null, null, null];
  g.fresh[s("1.1")][0] = 1;
  turn(g, 0, "mobilization", 3);
  g.stack = [{ t: "act", seat: 0 }];
  // "Your Prelude ... ends once you spend an action pip": turn() starts past the Prelude
  const options = g.decision()!.options;
  assert.ok(!options.some((c) => c.kind === "prelude" || c.kind === "spend"));
});

test("8.1.3 discarding cards: a Guild card discarded in Prelude goes to the Court discard pile", () => {
  const g = blank();
  fleet(g);
  give(g, 0, "BC02");
  prelude(g, 0, "construction", 1);
  g.decision();
  g.apply({ kind: "prelude", card: "BC02", empty: true } as Choice);
  g.decision();
  // "Place it in a face-up Court discard pile near the Court deck"
  assert.equal(g.courtDiscard.at(-1)!.id, "BC02");
  assert.ok(!ids(g.players[0]).includes("BC02"));
});

test("8.2 new actions: a new action is offered besides the standard action, which is not replaced", () => {
  const g = blank();
  fleet(g);
  give(g, 0, "BC02");
  g.fresh[s("1.1")][0] = 1;
  turn(g, 0, "construction", 1);
  g.stack = [{ t: "act", seat: 0 }];
  const options = g.actions(0, ["build"]);
  // "When you would take the standard action ... you may instead take the new action"
  assert.ok(options.some((c) => isDeepStrictEqual(c, { kind: "manufacture" })));
  assert.ok(options.some((c) => c.kind === "build"));
});
