import assert from "node:assert/strict";
import { test } from "node:test";
import { TYPE } from "../map.ts";
import { blank, fleet, kinds, learns, s, turn } from "../test.ts";

const gate = s("1.0");
const planets = [s("1.1"), s("1.2"), s("1.3")];
const city = (owner: number) => ({ owner, kind: "city" as const, damaged: false });
const gateCities = (g: ReturnType<typeof blank>, seat: number) => kinds(g, seat, "build").filter((c) => c.kind === "build" && c.system === gate && c.piece === "city");

test("L11 Gate Stations: you may build cities on gates, max 1 per gate", () => {
  const g = blank(3);
  fleet(g);
  g.fresh[gate][0] = 1;
  turn(g, 0, "construction", 1);
  // without the card, no city may be built on a gate
  assert.equal(gateCities(g, 0).length, 0);
  learns(g, 0, "L11");
  // "You may build cities on gates"
  assert.ok(gateCities(g, 0).length > 0);

  const h = blank(3);
  fleet(h);
  learns(h, 1, "L11");
  h.fresh[gate] = [1, 2, 0];
  h.buildings[gate] = [city(0)];
  turn(h, 1, "construction", 1);
  // "max 1 per gate": even a Rival's gate city blocks another one
  assert.equal(gateCities(h, 1).length, 0);
});

test("L11 Gate Stations: taxing a gate city offers 1 resource of any of the cluster's city types", () => {
  const g = blank(3);
  fleet(g);
  learns(g, 0, "L11");
  g.buildings[gate] = [city(0)];
  g.buildings[planets[0]][0] = city(1);
  g.buildings[planets[1]][0] = city(1);
  g.buildings[planets[2]][0] = city(1);
  g.fresh[gate][0] = 1;
  turn(g, 0, "administration", 1);
  const types = [...new Set(planets.map((p) => TYPE[p]))].sort();
  const offered = kinds(g, 0, "tax")
    .flatMap((c) => (c.kind === "tax" && c.system === gate && c.as ? [c.as] : []))
    .sort();
  // "Players may tax it for 1 resource of any of those cities": each type is an option, the player picks
  assert.deepEqual([...new Set(offered)], types);
});

test("L11 Gate Stations: destroying a gate city Provokes Outrage of all its cluster's city types; with no other city, none", () => {
  const g = blank(3);
  fleet(g);
  learns(g, 0, "L11");
  g.buildings[gate] = [{ owner: 0, kind: "city", damaged: true }];
  g.buildings[planets[0]][0] = city(1);
  g.buildings[planets[1]][0] = city(1);
  g.hit(gate, 0, "damaged city", 1);
  g.decision();
  // "If it is destroyed, Provoke Outrage of all those city types": the destroyer (seat 1) provokes it
  const types = [...new Set([TYPE[planets[0]], TYPE[planets[1]]])].sort();
  assert.deepEqual([...new Set(g.players[1].outrage)].sort(), types);

  const h = blank(3);
  fleet(h);
  learns(h, 0, "L11");
  h.buildings[gate] = [{ owner: 0, kind: "city", damaged: true }];
  h.fresh[gate][0] = 1;
  h.hit(gate, 0, "damaged city", 1);
  h.decision();
  // FAQ: a gate city alone in its cluster has no type, so destroying it provokes no Outrage
  assert.deepEqual(h.players[1].outrage, []);
});
