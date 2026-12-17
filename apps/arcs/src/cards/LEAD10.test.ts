import assert from "node:assert/strict";
import test from "node:test";
import { isDeepStrictEqual } from "node:util";
import { blank, fleet, leads, s, turn } from "../test.ts";

const weapons = (g: ReturnType<typeof blank>) => [...g.players[0].slots, ...g.players[0].extra].filter((r) => r === "weapon").length;

function setup(damaged: boolean) {
  const g = blank(3);
  fleet(g);
  leads(g, 0, "LEAD10");
  g.buildings[s("1.1")][0] = { owner: 0, kind: "city", damaged };
  g.players[0].cities = 4;
  turn(g, 0, "administration", 1);
  g.stack = [{ t: "act", seat: 0 }];
  return g;
}

test("LEAD10 Hated: setup scraps 2 Loyal ships and 3 Loyal agents", () => {
  const g = blank(3);
  leads(g, 0, "LEAD10");
  g.deploy();
  const p = g.players[0];
  const map = g.fresh.reduce((x, r) => x + r[0], 0) + g.damaged.reduce((x, r) => x + r[0], 0);
  // "scrap 2 Loyal ships and 3 Loyal agents"
  assert.deepEqual([p.ships + map, p.agents], [13, 7]);
});

test("LEAD10 Ruthless: after a tax you may hit the city to tax it again, without another pip, and only once per turn", () => {
  const g = setup(false);
  const tax = { kind: "tax", system: s("1.1"), slot: 0 } as const;
  g.apply(tax);
  const d = g.decision()!;
  // "you may hit the building to take that action again with it": offered, and declinable
  assert.ok(d.options.some((c) => isDeepStrictEqual(c, tax)));
  assert.ok(d.options.length >= 2);
  g.apply(tax);
  const after = g.decision()?.options ?? [];
  assert.equal(g.buildings[s("1.1")][0]!.damaged, true);
  assert.equal(weapons(g), 2);
  // "Once per turn": no second Ruthless offer for the same city
  assert.ok(!after.some((c) => isDeepStrictEqual(c, tax)));
});

test("LEAD10 Ruthless: destroying your own city Provokes Outrage first, then you gain the resource", () => {
  const g = setup(true);
  const tax = { kind: "tax", system: s("1.1"), slot: 0 } as const;
  g.apply(tax);
  g.decision();
  g.apply(tax);
  g.decision();
  // FAQ: "you first provoke outrage, then gain the resource from taxing"
  assert.ok(g.players[0].outrage.includes("weapon"));
  assert.equal(weapons(g), 1);
  assert.equal(g.buildings[s("1.1")][0], null);
});
