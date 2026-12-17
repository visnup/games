import assert from "node:assert/strict";
import { test } from "node:test";
import { blank, fleet, leads, s, turn } from "../test.ts";
import { dice } from "../test.ts";

test("LEAD16 Greedy: starts with an agent on the Material Outrage slot", () => {
  const g = blank(3);
  leads(g, 0, "LEAD16");
  g.deploy();
  // "In setup, place an agent on your Material Outrage slot."
  assert.deepEqual(g.players[0].outrage, ["material"]);
  assert.equal(g.players[0].agents, 9);
});

test("LEAD16 Resilient: attacking repairs 1 ship per controlled starport, Rival ones too, not uncontrolled ones", () => {
  const g = blank(3);
  fleet(g);
  leads(g, 0, "LEAD16");
  const x = s("1.1");
  g.fresh[x] = [2, 1, 0];
  g.damaged[x] = [2, 0, 0];
  g.buildings[x][0] = { owner: 0, kind: "starport", damaged: false };
  // a Rival's starport that seat 0 controls
  g.buildings[s("4.1")][0] = { owner: 2, kind: "starport", damaged: false };
  g.fresh[s("4.1")][0] = 1;
  // a Rival's starport nobody controls
  g.buildings[s("5.1")][0] = { owner: 2, kind: "starport", damaged: false };
  turn(g, 0);
  g.stack = [{ t: "act", seat: 0 }];
  g.rng = dice(3);
  g.apply({ kind: "battle", system: x, defender: 1, assault: 0, skirmish: 1, raid: 0 });
  g.decision();
  // "repair 1 Loyal ship in the battle system per starport on the map you control. (Even Rival ones!)"
  assert.deepEqual([g.damaged[x][0], g.fresh[x][0]], [0, 4]);
});

test("LEAD16 Resilient: also repairs after a battle where the Quartermaster defends", () => {
  const g = blank(3);
  fleet(g);
  leads(g, 0, "LEAD16");
  const x = s("1.1");
  g.fresh[x] = [2, 1, 0];
  g.damaged[x] = [1, 0, 0];
  g.buildings[x][0] = { owner: 0, kind: "starport", damaged: false };
  turn(g, 1);
  g.stack = [{ t: "act", seat: 1 }];
  g.rng = dice(3);
  g.apply({ kind: "battle", system: x, defender: 0, assault: 0, skirmish: 1, raid: 0 });
  g.decision();
  // "After any battle with you"
  assert.deepEqual([g.damaged[x][0], g.fresh[x][0]], [0, 3]);
});
