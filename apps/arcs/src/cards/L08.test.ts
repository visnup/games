import assert from "node:assert/strict";
import { test } from "node:test";
import { blank, kinds, learns, s, turn } from "../test.ts";

const gate = s("1.0");
const builds = (g: ReturnType<typeof blank>) => kinds(g, 0, "build").filter((c) => c.kind === "build" && c.system === gate && c.piece === "starport");

test("L08 build: may build a starport on a gate, only with the card", () => {
  const g = blank(3);
  g.fresh[gate][0] = 1;
  turn(g, 0, "construction", 1);
  g.stack = [{ t: "act", seat: 0 }];
  // without the card, no starport can be built on a gate
  assert.equal(builds(g).length, 0);
  learns(g, 0, "L08");
  // "You may build starports on gates"
  assert.ok(builds(g).length > 0);
});

test("L08 build: max 1 starport per gate, even a Rival's", () => {
  const g = blank(3);
  learns(g, 0, "L08");
  g.fresh[gate][0] = 1;
  g.buildings[gate][0] = { owner: 1, kind: "starport", damaged: false };
  turn(g, 0, "construction", 1);
  g.stack = [{ t: "act", seat: 0 }];
  // "max 1 per gate"
  assert.equal(builds(g).length, 0);
});

test("L08 capture: a Rival's ship moving into your gate with a fresh Loyal starport gives you 1 of their agents", () => {
  const g = blank(3);
  learns(g, 0, "L08");
  g.fresh[gate][0] = 2;
  g.buildings[gate][0] = { owner: 0, kind: "starport", damaged: false };
  g.fresh[s("1.1")][1] = 2;
  turn(g, 1, "mobilization", 1);
  g.stack = [{ t: "act", seat: 1 }];
  g.apply({ kind: "move", from: s("1.1"), to: gate, fresh: 1, damaged: 0 });
  g.decision();
  // "capture 1 agent of that Rival": one agent, for the move, not per ship
  assert.deepEqual([g.players[0].captives[1], g.players[1].agents], [1, 9]);
});

test("L08 capture: a damaged starport captures nothing", () => {
  const g = blank(3);
  learns(g, 0, "L08");
  g.fresh[gate][0] = 2;
  g.buildings[gate][0] = { owner: 0, kind: "starport", damaged: true };
  g.fresh[s("1.1")][1] = 1;
  turn(g, 1, "mobilization", 1);
  g.stack = [{ t: "act", seat: 1 }];
  g.apply({ kind: "move", from: s("1.1"), to: gate, fresh: 1, damaged: 0 });
  g.decision();
  // "with a fresh Loyal starport"
  assert.equal(g.players[0].captives[1], 0);
});
