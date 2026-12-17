import assert from "node:assert/strict";
import test from "node:test";
import type { Choice } from "../game.ts";
import { TYPE } from "../map.ts";
import { blank, kinds, learns, s, turn } from "../test.ts";

const declareEmpath = (g: ReturnType<typeof blank>) => {
  g.markers[0].box = "empath";
};

test("L20 Empath's Bond: tax any city only while Empath is declared, without a Captive", () => {
  const sys = s("1.1");
  const rivalCity = () => {
    const g = blank(3);
    learns(g, 0, "L20");
    g.buildings[sys][0] = { owner: 1, kind: "city", damaged: false };
    turn(g, 0, "administration", 1);
    g.stack = [{ t: "act", seat: 0 }];
    return g;
  };
  const isTax = (c: Choice) => c.kind === "tax" && c.system === sys;

  // "While Empath is declared": not declared, no tax of an uncontrolled Rival city
  const off = rivalCity();
  assert.ok(!kinds(off, 0, "tax").some(isTax));

  // "you may tax any cities ... like they are Loyal": no control needed
  const g = rivalCity();
  declareEmpath(g);
  const tax = kinds(g, 0, "tax").find(isTax);
  assert.ok(tax);
  g.apply(tax);
  g.decision();
  // "(Don't take Captives.)"
  assert.deepEqual([g.players[0].captives[1], g.players[0].slots[0]], [0, TYPE[sys]]);
});

test("L20 Empath's Bond: build ships at any starport, damaged only where anyone else controls the system", () => {
  const sys = s("1.1");
  const setup = (rivalShips: number) => {
    const g = blank(3);
    learns(g, 0, "L20");
    declareEmpath(g);
    g.buildings[sys][0] = { owner: 1, kind: "starport", damaged: false };
    g.fresh[sys][1] = rivalShips;
    turn(g, 0, "construction", 1);
    g.stack = [{ t: "act", seat: 0 }];
    return g;
  };
  const isBuild = (c: Choice) => c.kind === "build" && c.piece === "ship" && c.system === sys;

  // "build ships ... with any starports, like they are Loyal": offered at a Rival starport
  const calm = setup(0);
  const build = kinds(calm, 0, "build").find(isBuild);
  assert.ok(build);
  calm.apply(build);
  calm.decision();
  // "Build ships damaged in systems controlled by anyone else": uncontrolled, so fresh
  assert.deepEqual([calm.fresh[sys][0], calm.damaged[sys][0]], [1, 0]);

  const held = setup(1);
  const build2 = kinds(held, 0, "build").find(isBuild);
  assert.ok(build2);
  held.apply(build2);
  held.decision();
  // Rival controls the system, so the ship is damaged
  assert.deepEqual([held.fresh[sys][0], held.damaged[sys][0]], [0, 1]);
});

test("L20 Empath's Bond: Catapult move from a Rival starport only while Empath is declared", () => {
  const sys = s("1.1");
  const g = blank(3);
  learns(g, 0, "L20");
  g.buildings[sys][0] = { owner: 1, kind: "starport", damaged: false };
  g.fresh[sys][0] = 2;
  // "While Empath is declared"
  assert.equal(g.catapults(0, sys), false);
  declareEmpath(g);
  // "Catapult move with any starports, like they are Loyal"
  assert.equal(g.catapults(0, sys), true);
});
