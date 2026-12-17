import assert from "node:assert/strict";
import { test } from "node:test";
import { isDeepStrictEqual } from "node:util";
import type { Choice } from "../game.ts";
import { blank, dice, fleet, learns, s, turn } from "../test.ts";

/** Seat 0 attacks seat 1 in 1.1 with 2 fresh ships against 1 fresh defending ship. */
function fight(owner: number, assault: number, skirmish: number) {
  const g = blank(3);
  fleet(g);
  learns(g, owner, "L04");
  const x = s("1.1");
  g.fresh[x] = [2, 1, 0];
  turn(g, 0);
  g.stack = [{ t: "act", seat: 0 }];
  const battle = { kind: "battle", system: x, defender: 1, assault, skirmish, raid: 0 } as Choice;
  assert.ok(g.actions(0, ["battle"]).some((c) => isDeepStrictEqual(c, battle)));
  // every die rolls a blank face
  g.rng = dice(5, 5);
  g.apply(battle);
  g.decision();
  return { g, x };
}

test("L04 Mirror Plating: an assault die adds an intercept, so the fresh defending ship hits the attacker", () => {
  const { g, x } = fight(1, 1, 0);
  // "add 1 intercept to the attacker's roll if they rolled any number of assault dice" (rolled blank, so only the added intercept hits)
  assert.deepEqual([g.damaged[x][0], g.fresh[x][0]], [1, 1]);
});

test("L04 Mirror Plating: no intercept is added when the attacker rolled no assault dice", () => {
  const { g, x } = fight(1, 0, 1);
  // "if they rolled any number of assault dice": only a skirmish die was rolled
  assert.deepEqual([g.damaged[x][0], g.fresh[x][0]], [0, 2]);
});

test("L04 Mirror Plating: it works only when you defend, not when you attack", () => {
  const { g, x } = fight(0, 1, 0);
  // "When you defend in battle": the attacker holding it gains nothing
  assert.deepEqual([g.damaged[x][0], g.fresh[x][0]], [0, 2]);
});
