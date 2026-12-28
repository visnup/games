import assert from "node:assert/strict";
import test from "node:test";
import { TYPE } from "../map.ts";
import { blank, dice, leads, s, turn } from "../test.ts";

const city = s("1.1");

function taxWith(mode: "lead" | "copy" | "pivot") {
  const g = blank(3);
  leads(g, 0, "LEAD15");
  g.buildings[city][0] = { owner: 0, kind: "city", damaged: false };
  turn(g, 0, "administration", 1);
  g.turn!.mode = mode;
  g.stack = [{ t: "act", seat: 0 }];
  g.apply({ kind: "tax", system: city, slot: 0 });
  g.decision();
  return g;
}

test("LEAD15 Firebrand: a Copy or Pivot to tax gains 1 Weapon along with the taxed resource, a lead tax does not", () => {
  // "When you Copy or Pivot in order to tax, you gain 1 Weapon along with the taxed resource."
  for (const mode of ["copy", "pivot"] as const) {
    const g = taxWith(mode);
    assert.deepEqual(g.players[0].slots.slice(0, 2), [TYPE[city], "weapon"], mode);
  }
  const lead = taxWith("lead");
  assert.deepEqual(lead.players[0].slots.slice(0, 2), [TYPE[city], null], "leading is not Copy or Pivot");
});

function intercepted(weapons: number, attackers: number, defenders: number) {
  const g = blank(3);
  leads(g, 1, "LEAD15");
  const x = s("1.1");
  g.fresh[x] = [attackers, defenders, 0];
  g.players[1].slots = [...Array(weapons).fill("weapon"), ...Array(6 - weapons).fill(null)];
  turn(g, 0);
  g.stack = [{ t: "act", seat: 0 }];
  g.rng = dice(0); // assault face 0: intercept + hit
  g.apply({ kind: "battle", system: x, defender: 1, assault: 1, skirmish: 0, raid: 0 });
  g.decision();
  return { g, x };
}

test("Agitator Irregular: an intercepted attacker takes 1 hit per Weapon icon, not 1 per fresh defending ship, then you discard 1 Weapon", () => {
  // "they do not take hits from fresh defending ships. Instead, they take 1 hit per Weapon icon you have"
  const { g, x } = intercepted(1, 3, 2);
  assert.deepEqual([g.fresh[x][0], g.damaged[x][0]], [2, 1], "1 Weapon means 1 hit, though 2 fresh defenders");
  // "then you discard 1 Weapon resource you have"
  assert.equal(g.weapons(g.players[1]), 0);
});

test("Agitator Irregular: hits follow the Weapon count and only 1 Weapon is discarded", () => {
  // "1 hit per Weapon icon you have ... then you discard 1 Weapon resource you have"
  const { g, x } = intercepted(2, 1, 1);
  assert.equal(g.ships(x, 0), 0, "2 Weapons deal 2 hits and destroy the lone ship, though 1 fresh defender would deal 1");
  g.apply(g.decision()!.options[0]);
  assert.equal(g.weapons(g.players[1]), 1);
});
