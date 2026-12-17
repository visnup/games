import assert from "node:assert/strict";
import test from "node:test";
import type { Choice, Of } from "../game.ts";
import { blank, dice, learns, s, turn } from "../test.ts";

function attack(attackerLore: boolean, defenderLore: boolean, fresh: number, damaged: number) {
  const g = blank(3);
  if (attackerLore) learns(g, 0, "L14");
  if (defenderLore) learns(g, 1, "L14");
  const x = s("1.1");
  g.fresh[x] = [fresh, 3, 0];
  g.damaged[x] = [damaged, 0, 0];
  turn(g, 0);
  g.stack = [{ t: "act", seat: 0 }];
  // three assault dice, each showing "hit hit": no self hits, so every attacker stays as it was
  g.rng = dice(4, 4, 4);
  g.apply({ kind: "battle", system: x, defender: 1, assault: fresh + damaged, skirmish: 0, raid: 0 });
  return g;
}
const torpedoes = (options: Choice[]) => options.filter((c): c is Of<"torpedo"> => c.kind === "torpedo");

test("L14 Seeker Torpedoes: the reroll is a may, offered after the roll alongside other options", () => {
  const g = attack(true, false, 3, 0);
  const options = g.decision()?.options ?? [];
  // "you may reroll": offered after rolling dice, and declining stays possible
  assert.ok(torpedoes(options).length > 0);
  assert.ok(options.length > 1);
});

test("L14 Seeker Torpedoes: rerolls up to 1 assault die per fresh Loyal attacking ship, damaged ships add none", () => {
  const g = attack(true, false, 2, 1);
  const options = torpedoes(g.decision()?.options ?? []);
  // "up to 1 assault die for each fresh Loyal attacking ship": 2 fresh ships and 1 damaged one, 3 assault dice rolled
  assert.equal(Math.max(...options.map((c) => c.dice.reduce((x, n) => x + n, 0))), 2);
});

test("L14 Seeker Torpedoes: not offered to the defender", () => {
  const g = attack(false, true, 3, 0);
  // "When attacking in battle": the lore holder's Rival attacked, so the defender gets no reroll
  assert.equal(torpedoes(g.decision()?.options ?? []).length, 0);
});
