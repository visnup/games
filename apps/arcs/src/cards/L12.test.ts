import assert from "node:assert/strict";
import { test } from "node:test";
import { blank, fleet, kinds, learns, s, turn } from "../test.ts";

const x = s("1.1");

function setup(attacker: [fresh: number, damaged: number], defender: [fresh: number, damaged: number]) {
  const g = blank(3);
  fleet(g);
  learns(g, 1, "L12");
  g.fresh[x][0] = attacker[0];
  g.damaged[x][0] = attacker[1];
  g.fresh[x][1] = defender[0];
  g.damaged[x][1] = defender[1];
  turn(g, 0);
  g.stack = [{ t: "act", seat: 0 }];
  const battle = kinds(g, 0, "battle").filter((c) => c.kind === "battle" && c.system === x && c.defender === 1);
  assert.ok(battle.length > 0, "a legal battle against the Railgun holder");
  g.apply(battle[0]);
  g.decision();
  return g;
}

test("L12 Railgun Arrays: the attacker takes 1 hit when only some defending ships are fresh", () => {
  const g = setup([2, 0], [1, 2]);
  // "they must take 1 hit if any Loyal defending ships are fresh": the attacker is hit, the defender is not
  assert.deepEqual([g.fresh[x][0], g.damaged[x][0], g.fresh[x][1], g.damaged[x][1]], [1, 1, 1, 2]);
});

test("L12 Railgun Arrays: no hit when every defending ship is damaged", () => {
  const g = setup([2, 0], [0, 2]);
  // "if any Loyal defending ships are fresh": none fresh, so no hit
  assert.deepEqual([g.fresh[x][0], g.damaged[x][0]], [2, 0]);
});

test("L12 Railgun Arrays: several fresh defending ships still cost the attacker only 1 hit", () => {
  const g = setup([3, 0], [3, 0]);
  // "must take 1 hit": one hit in total, not one per fresh defending ship
  assert.deepEqual([g.fresh[x][0], g.damaged[x][0]], [2, 1]);
});
