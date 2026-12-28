import assert from "node:assert/strict";
import test from "node:test";
import { isDeepStrictEqual } from "node:util";
import { place } from "../describe.ts";
import type { Choice } from "../game.ts";
import { RESOURCES, TYPE } from "../map.ts";
import { blank, fleet, leads, s, settle, turn } from "../test.ts";

function taxed() {
  const g = blank(3);
  fleet(g);
  leads(g, 0, "LEAD14");
  const sys = s("1.1");
  g.buildings[sys][0] = { owner: 0, kind: "city", damaged: false };
  g.fresh[sys][0] = 1;
  const type = TYPE[sys];
  const other = RESOURCES.find((r) => r !== type)!;
  g.players[0].slots = [null, other, null, null, null, null];
  turn(g, 0, "administration", 1);
  g.stack = [{ t: "act", seat: 0 }];
  g.apply({ kind: "tax", system: sys, slot: 0 });
  // 9.2.1: "At this time, you may rearrange", before "After you tax a city"
  settle(g);
  return { g, sys, type, other };
}

test("LEAD14 Mythic: after a tax the player may place a resource they have, and may decline", () => {
  const { g, other } = taxed();
  const options = g.decision()?.options ?? [];
  // "you may place 1 resource you have": the player picks which resource, and may decline
  const place = { kind: "mythic", resource: other } as Choice;
  assert.ok(options.some((c) => isDeepStrictEqual(c, place)));
  assert.ok(options.some((c) => c.kind !== "mythic"));
});

test("LEAD14 Mythic: the placed resource becomes the planet's type", () => {
  const { g, sys, other } = taxed();
  g.decision();
  g.apply({ kind: "mythic", resource: other });
  g.decision();
  // "From now on, its planet type is the placed resource"
  assert.equal(g.planet(sys), other);
  assert.equal(place(sys, g), `1 ${other}`);
});

test("LEAD14 Mythic: a planet's type cannot be changed again with Mythic", () => {
  const { g, sys, other } = taxed();
  g.decision();
  g.apply({ kind: "mythic", resource: other });
  g.decision();
  turn(g, 0, "administration", 1);
  g.stack = [{ t: "act", seat: 0 }];
  g.apply({ kind: "tax", system: sys, slot: 0 });
  settle(g);
  // "its planet type cannot be changed again with Mythic"
  const options = g.decision()?.options ?? [];
  assert.ok(!options.some((c) => c.kind === "mythic"));
});

test("LEAD14 Ancient: cannot Catapult from a starport, but can from a gate", () => {
  const g = blank(3);
  fleet(g);
  leads(g, 0, "LEAD14");
  const port = s("1.1");
  g.buildings[port][0] = { owner: 0, kind: "starport", damaged: false };
  g.fresh[port][0] = 2;
  g.fresh[s("1.0")][0] = 2;
  // "You cannot Catapult move from starports, but you can Catapult move from gates"
  assert.equal(g.catapults(0, port), false);
  assert.equal(g.catapults(0, s("1.0")), true);
});
