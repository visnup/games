import assert from "node:assert/strict";
import { test } from "node:test";
import { isDeepStrictEqual } from "node:util";
import type { Choice } from "../game.ts";
import { blank, fleet, give, ids, prelude, turn } from "../test.ts";

const material = (p: { slots: (string | null)[]; extra: string[] }) => [...p.slots, ...p.extra].filter((r) => r === "material").length;
const interest = (c: Choice): c is Extract<Choice, { kind: "prelude" }> => c.kind === "prelude" && c.card === "BC02";

test("BC02 Manufacture: the new action in place of a Build gains 1 Material", () => {
  const g = blank();
  fleet(g);
  give(g, 0, "BC02");
  turn(g, 0, "construction", 1);
  // "Manufacture (Build): Gain 1 Material."
  assert.ok(g.actions(0, ["build"]).some((c) => isDeepStrictEqual(c, { kind: "manufacture" })));
  g.act(0, { kind: "manufacture" });
  assert.equal(material(g.players[0]), 1);
});

test("BC02 Prelude: may discard this even with no empty slot, gaining nothing", () => {
  const g = blank();
  fleet(g);
  give(g, 0, "BC02");
  g.players[0].slots = ["fuel", "weapon", null, null, null, null];
  prelude(g, 0);
  // "You may discard this to gain Material up to your number of empty resource slots" / FAQ: can discard with nothing to gain
  assert.ok(g.decision()!.options.some((c) => isDeepStrictEqual(c, { kind: "prelude", card: "BC02", empty: true })));
});

test("BC02 Prelude: gains Material up to the empty slots, as many as the player picks, and discards the card", () => {
  const g = blank();
  fleet(g);
  give(g, 0, "BC02");
  g.players[0].slots = ["fuel", null, null, null, null, null];
  prelude(g, 0);
  const gains = g.decision()!.options.filter((c) => interest(c) && !c.empty) as Extract<Choice, { kind: "prelude" }>[];
  // "gain Material up to your number of empty resource slots": 1 slot is empty, so 1 at most
  assert.deepEqual([...new Set(gains.map((c) => c.count))].sort(), [1]);
  g.apply(gains[0]);
  g.decision();
  assert.deepEqual([material(g.players[0]), ids(g.players[0]).includes("BC02")], [1, false]);
});
