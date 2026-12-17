import assert from "node:assert/strict";
import { test } from "node:test";
import { isDeepStrictEqual } from "node:util";
import { RESOURCES, type Resource, TYPE } from "../map.ts";
import { blank, fleet, give, ids, prelude, s, turn } from "../test.ts";

const count = (p: { slots: (string | null)[]; extra: string[] }, r: string) => [...p.slots, ...p.extra].filter((x) => x === r).length;

/** Player 0 holds BC23 and controls a Rival (seat 1) city; seat 1 holds only `theirs`, seat 0 only `mine`. */
function trading(mine: Resource[], theirs: Resource[], guardians = false) {
  const g = blank();
  fleet(g);
  give(g, 0, "BC23");
  if (guardians) give(g, 1, "BC22");
  const sys = s("1.1");
  g.buildings[sys][0] = { owner: 1, kind: "city", damaged: false };
  g.fresh[sys][0] = 2;
  g.players[0].cities = 2;
  g.players[1].cities = 2;
  g.players[0].slots = Array.from({ length: 6 }, (_, i) => mine[i] ?? null);
  g.players[1].slots = Array.from({ length: 6 }, (_, i) => theirs[i] ?? null);
  turn(g, 0, "administration", 1);
  return { g, sys };
}

test("BC23 Prelude: may discard this to gain 1 Material, 1 Fuel and 1 Weapon", () => {
  const g = blank();
  fleet(g);
  give(g, 0, "BC23");
  g.players[0].cities = 2;
  prelude(g, 0);
  const options = g.decision()!.options;
  // "You may discard this": declining stays possible, and the card is offered
  assert.ok(options.some((c) => c.kind === "done"));
  assert.ok(options.some((c) => isDeepStrictEqual(c, { kind: "prelude", card: "BC23" })));
  g.apply({ kind: "prelude", card: "BC23" });
  g.decision();
  // "gain 1 Material, 1 Fuel, and 1 Weapon": one of each, and the card is discarded
  assert.deepEqual([count(g.players[0], "material"), count(g.players[0], "fuel"), count(g.players[0], "weapon"), ids(g.players[0]).includes("BC23")], [1, 1, 1, false]);
});

test("BC23 Trade: not blocked by Sworn Guardians", () => {
  const t = TYPE[s("1.1")]!;
  const other = RESOURCES.find((r) => r !== t)!;
  const { g, sys } = trading([other], [t], true);
  // FAQ: "The Trade action is not stealing and is not blocked by Sworn Guardians."
  assert.ok(g.actions(0, ["tax"]).some((c) => isDeepStrictEqual(c, { kind: "trade", system: sys, slot: 0, give: other })));
});

test("BC23 Trade: needs a resource to give that the Rival doesn't have", () => {
  const t = TYPE[s("1.1")]!;
  const other = RESOURCES.find((r) => r !== t)!;
  // Rival has both the city type and `other`; I only hold `other`
  const { g } = trading([other], [t, other]);
  // "give them a resource they don't have": no Trade when they already have everything I hold
  assert.deepEqual(
    g.actions(0, ["tax"]).filter((c) => c.kind === "trade"),
    [],
  );
});
