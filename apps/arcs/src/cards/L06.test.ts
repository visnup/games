import assert from "node:assert/strict";
import { test } from "node:test";
import type { Choice } from "../game.ts";
import { blank, dice, kinds, learns, s, turn } from "../test.ts";

const x = s("1.1");

function attack(g: ReturnType<typeof blank>) {
  turn(g, 0);
  g.stack = [{ t: "act", seat: 0 }];
  const b = kinds(g, 0, "battle").find((c): c is Extract<Choice, { kind: "battle" }> => c.kind === "battle" && c.system === x && c.defender === 1 && c.assault === 1 && c.skirmish === 0 && c.raid === 0)!;
  assert.ok(b, "the battle option exists");
  g.apply(b);
  g.decision();
}

test("L06 Signal Breaker: ignores a rolled intercept when all attacking ships are fresh", () => {
  const g = blank(3);
  learns(g, 0, "L06");
  g.fresh[x] = [1, 1, 0];
  g.rng = dice(0); // assault face 0: intercept + hit
  attack(g);
  // "if all attacking ships are fresh at the start of the battle, you ignore 1 intercept you roll"
  assert.deepEqual([g.fresh[x][0], g.damaged[x][0]], [1, 0]);
});

test("L06 Signal Breaker: no ignore when an attacking ship is damaged at the start (all Loyal ships in the system attack)", () => {
  const g = blank(3);
  learns(g, 0, "L06");
  g.damaged[x] = [1, 0, 0];
  g.fresh[x] = [0, 1, 0];
  g.rng = dice(0);
  attack(g);
  // FAQ: "all Loyal ships in the battle system must be fresh at the start of battle to use Signal Breaker"
  assert.deepEqual([g.fresh[x][0], g.damaged[x][0]], [0, 0]);
});

test("L06 Signal Breaker: can't ignore the intercept Mirror Plating adds, since it isn't rolled", () => {
  const g = blank(3);
  learns(g, 0, "L06");
  learns(g, 1, "L04");
  g.fresh[x] = [1, 1, 0];
  g.rng = dice(5); // assault face 5: blank, so nothing is rolled that intercepts
  attack(g);
  // FAQ: "this cannot ignore the intercept added by Mirror Plating, because it is not rolled"
  assert.deepEqual([g.fresh[x][0], g.damaged[x][0]], [0, 1]);
});
