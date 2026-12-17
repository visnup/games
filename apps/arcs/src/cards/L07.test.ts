import assert from "node:assert/strict";
import test from "node:test";
import { blank, dice, fleet, kinds, learns, s, turn } from "../test.ts";

test("L07 Repair Drones: repairs exactly 1 Loyal attacking ship after you battle as the attacker", () => {
  const g = blank(3);
  fleet(g);
  learns(g, 0, "L07");
  const x = s("1.1");
  g.fresh[x] = [3, 1, 0];
  g.damaged[x] = [2, 0, 0];
  turn(g, 0);
  g.stack = [{ t: "act", seat: 0 }];
  const fight = kinds(g, 0, "battle").find((c) => c.kind === "battle" && c.system === x && c.defender === 1 && c.assault === 0 && c.skirmish === 1 && c.raid === 0);
  assert.ok(fight);
  g.rng = dice(3);
  g.apply(fight);
  g.decision();
  // "repair 1 Loyal attacking ship": one of the 2 damaged ships stands up, not both
  assert.deepEqual([g.fresh[x][0], g.damaged[x][0]], [4, 1]);
});

test("L07 Repair Drones: the defender repairs nothing after a battle", () => {
  const g = blank(3);
  fleet(g);
  learns(g, 1, "L07");
  const x = s("1.1");
  g.fresh[x] = [2, 1, 0];
  g.damaged[x] = [0, 1, 0];
  turn(g, 0);
  g.stack = [{ t: "act", seat: 0 }];
  const fight = kinds(g, 0, "battle").find((c) => c.kind === "battle" && c.system === x && c.defender === 1 && c.assault === 0 && c.skirmish === 1 && c.raid === 0);
  assert.ok(fight);
  g.rng = dice(3);
  g.apply(fight);
  g.decision();
  // "After you battle as the attacker": defending in the battle gives no repair
  assert.deepEqual([g.fresh[x][1], g.damaged[x][1]], [1, 1]);
});
