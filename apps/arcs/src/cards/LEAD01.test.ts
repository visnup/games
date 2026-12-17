import assert from "node:assert/strict";
import test from "node:test";
import { isDeepStrictEqual } from "node:util";
import { AGENT } from "../game.ts";
import { blank, dice, fleet, leads, s, turn } from "../test.ts";

/** Seat 0 attacks seat 1's city at 1.2 with one skirmish die that rolls a hit. */
function battle(elder: boolean, damaged: boolean) {
  const g = blank(3);
  fleet(g);
  if (elder) leads(g, 1, "LEAD01");
  g.fresh[s("1.2")] = [1, 0, 0];
  g.buildings[s("1.2")][0] = { owner: 1, kind: "city", damaged };
  g.court[0].agents = [0, 1, 0];
  turn(g, 0);
  g.stack = [{ t: "act", seat: 0 }];
  g.rng = dice(0);
  const want = { kind: "battle", system: s("1.2"), defender: 1, assault: 0, skirmish: 1, raid: 0 };
  const pick = g.actions(0, ["battle"]).find((c) => isDeepStrictEqual(c, want));
  assert.ok(pick, "the battle is offered");
  g.apply(pick);
  return g;
}

test("LEAD01 Just: first place in Tyrant gains second place's Power, with no bonus city Power", () => {
  const g = blank(3);
  leads(g, 0, "LEAD01");
  g.markers[0].box = "tyrant";
  g.players[0].captives = [0, 2, 0];
  g.players[0].cities = 0; // all 5 cities built: a normal first place would add bonus Power
  g.endChapter();
  // "gain Power for second place if you get first place. (Don't get bonus city Power.)"
  assert.equal(g.players[0].power, g.markers[0].second);
});

test("LEAD01 Just: second place in Tyrant gains no Power", () => {
  const g = blank(3);
  leads(g, 0, "LEAD01");
  g.markers[0].box = "tyrant";
  g.players[0].captives = [0, 2, 0];
  g.players[1].captives = [0, 0, 3];
  g.endChapter();
  // "gain no Power for second place"
  assert.deepEqual([g.players[0].power, g.players[1].power], [0, g.markers[0].first]);
});

test("LEAD01 Beloved: after defending, may influence if the attacker took Trophies", () => {
  const g = battle(true, true);
  const d = g.decision();
  const opts = d?.options ?? [];
  // "After defending in battle, you may influence if the attacker took any Trophies."
  assert.equal(d?.seat, 1);
  assert.ok(opts.some((c) => c.kind === "influence"));
  // "you may": declining is possible
  assert.ok(opts.some((c) => c.kind !== "influence"));
});

test("LEAD01 Beloved: no influence when the attacker took no Trophies", () => {
  const g = battle(true, false);
  const opts = g.decision()?.options ?? [];
  // "if the attacker took any Trophies": a fresh city is only damaged
  assert.ok(!opts.some((c) => c.kind === "influence"));
});

test("LEAD01 Beloved: Rivals cannot Ransack the Court when they battle you", () => {
  const g = battle(true, true);
  g.decision();
  // "Rivals cannot Ransack the Court when they battle you."
  assert.equal(g.players[0].trophies[1][AGENT], 0);
  assert.equal(g.court[0].agents[1], 1);

  const h = battle(false, true);
  h.decision();
  // without Elder, the destroyed city ransacks
  assert.equal(h.players[0].trophies[1][AGENT], 1);
});
