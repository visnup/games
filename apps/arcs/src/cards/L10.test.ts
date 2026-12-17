import assert from "node:assert/strict";
import test from "node:test";
import { isDeepStrictEqual } from "node:util";
import { TYPE } from "../map.ts";
import { blank, fleet, kinds, learns, s, turn } from "../test.ts";

test("L10 Nurture: taxes only a Loyal city, not a Rival city you control or a Loyal starport", () => {
  const g = blank(3);
  fleet(g);
  learns(g, 0, "L10");
  g.buildings[s("1.1")][0] = { owner: 0, kind: "city", damaged: false };
  g.buildings[s("1.2")][0] = { owner: 1, kind: "city", damaged: false };
  g.fresh[s("1.2")][0] = 1;
  g.buildings[s("1.3")][0] = { owner: 0, kind: "starport", damaged: false };
  turn(g, 0, "construction", 1);
  const systems = kinds(g, 0, "build").flatMap((c) => (c.kind === "nurture" ? [c.system] : []));
  // "Nurture (Build): Tax a Loyal city." (a controlled Rival city or a starport doesn't qualify)
  assert.deepEqual([...new Set(systems)], [s("1.1")]);
});

test("L10 Nurture: gains the city's resource and uses up its tax for the turn", () => {
  const g = blank(3);
  fleet(g);
  learns(g, 0, "L10");
  g.buildings[s("1.1")][0] = { owner: 0, kind: "city", damaged: false };
  turn(g, 0, "construction", 2);
  g.stack = [{ t: "act", seat: 0 }];
  g.apply({ kind: "nurture", system: s("1.1"), slot: 0 });
  g.decision();
  // "Tax a Loyal city": gain 1 resource of the city's planet type
  assert.equal(g.players[0].slots[0], TYPE[s("1.1")]);
  // "You cannot tax a city more than once per turn."
  assert.ok(!kinds(g, 0, "build").some((c) => c.kind === "nurture" && c.system === s("1.1")));
});

test("L10 Prune: replaces a Loyal starport in a slot with a city, or a city with a starport", () => {
  const g = blank(3);
  fleet(g);
  learns(g, 0, "L10");
  g.buildings[s("1.1")][0] = { owner: 0, kind: "starport", damaged: false };
  g.buildings[s("1.2")][0] = { owner: 0, kind: "city", damaged: false };
  turn(g, 0, "construction", 2);
  g.stack = [{ t: "act", seat: 0 }];
  const options = kinds(g, 0, "repair");
  const toCity = { kind: "prune", system: s("1.1"), slot: 0 };
  const toPort = { kind: "prune", system: s("1.2"), slot: 0 };
  // "Replace a Loyal starport in a slot with a Loyal city or vice versa."
  assert.ok(options.some((c) => isDeepStrictEqual(c, toCity)));
  assert.ok(options.some((c) => isDeepStrictEqual(c, toPort)));
  const cities = g.players[0].cities;
  g.apply(toCity as (typeof options)[number]);
  g.decision();
  assert.equal(g.buildings[s("1.1")][0]?.kind, "city");
  assert.equal(g.players[0].cities, cities - 1);
  g.apply(toPort as (typeof options)[number]);
  g.decision();
  assert.equal(g.buildings[s("1.2")][0]?.kind, "starport");
  assert.equal(g.players[0].cities, cities);
});
