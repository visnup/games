import assert from "node:assert/strict";
import { test } from "node:test";
import { MANDATE } from "./cards.ts";
import { describe } from "./describe.ts";
import { AGENT, type Choice, type Game } from "./game.ts";
import { blank, card, city, court, dice, fleet, give, has, ids, kinds, leads, learns, prelude, s, turn } from "./test.ts";

// Base game and Leaders & Lore positions from the audit of 2026-12-28.

const x = s("1.1");
const offered = (g: Game) => g.decision()!.options;
const pick = (g: Game, kind: Choice["kind"], is = (_: Choice) => true) => g.apply(offered(g).find((c) => c.kind === kind && is(c))!);

test("5 players: a player holding two Mandates plays one at a time", () => {
  const g = blank(5);
  fleet(g);
  g.players.forEach((p) => (p.hand = [card("aggression", 2)]));
  g.players[0].hand = [MANDATE, MANDATE];
  g.stack = [{ t: "lead" }];
  assert.equal(offered(g).filter((c) => c.kind === "lead" && !c.declare).length, 1);
  g.apply({ kind: "lead", card: MANDATE, declare: null });
  assert.deepEqual(g.players[0].hand, [MANDATE]);
});

test("5.2.3.1: turn order counts from the player who seized, for a tie in the same turn", () => {
  // "take the initiative marker". 23.1.32: "Starting with the player with initiative and going clockwise."
  const g = blank(3);
  assert.deepEqual(g.order(), [0, 1, 2]);
  g.seized = 1;
  assert.deepEqual(g.order(), [1, 2, 0]);
  // LEAD07 Generous: seats 0 and 2 tie for least Power
  leads(g, 1, "LEAD07");
  give(g, 1, "BC01");
  g.stack = [{ t: "give", seat: 1 }];
  g.decision();
  assert.deepEqual([ids(g.players[0]), ids(g.players[2])], [[], ["BC01"]]);
});

test("LEAD15 Irregular: the defender picks which Weapon to discard when their raid costs differ", () => {
  // "then you discard 1 Weapon resource you have"
  const g = blank(3);
  leads(g, 1, "LEAD15");
  g.fresh[x] = [3, 1, 0];
  g.players[1].cities = 3;
  g.players[1].slots = ["weapon", "weapon", null, null, null, null];
  g.supply.weapon = 3;
  turn(g, 0);
  g.stack = [{ t: "act", seat: 0 }];
  // intercept, 2 keys
  g.rng = dice(0);
  g.apply({ kind: "battle", system: x, defender: 1, assault: 0, skirmish: 0, raid: 1 });
  // both Weapons intercept first
  g.decision();
  g.apply({ kind: "hit", target: "fresh" });
  assert.equal(g.damaged[x][0], 2);
  const d = g.decision()!;
  assert.deepEqual([d.seat, d.options.map((c) => c.kind === "discard" && c.slot)], [1, [0, 1]]);
  g.apply(d.options[1]);
  assert.deepEqual([g.players[1].slots[0], g.players[1].slots[1], g.supply.weapon], ["weapon", null, 4]);
});

test("L02 Fire Rifles: the player may collect fewer dice", () => {
  // "Like in a battle, choose a system and collect skirmish dice for fresh Loyal ships there". 7.7.1.3: "For each attacking ship, you may collect 1"
  const g = blank(3);
  learns(g, 0, "L02");
  g.fresh[x] = [4, 0, 0];
  g.buildings[s("1.2")][0] = city(1);
  g.players[1].cities--;
  turn(g, 0);
  g.stack = [{ t: "act", seat: 0 }];
  g.rng = dice(0, 0, 0, 0);
  const shots = offered(g).flatMap((c) => (c.kind === "rifles" ? [c.dice ?? 4] : []));
  assert.deepEqual(shots, [4, 1, 2, 3]);
  g.apply(offered(g).find((c) => c.kind === "rifles" && c.dice === 1)!);
  g.decision();
  assert.deepEqual([g.buildings[s("1.2")][0], g.players[0].outrage], [city(1, true), []]);
});

test("7.7.1.4: the attacker picks between two like cities when one was taxed", () => {
  // "hit any of their defending buildings"
  const g = blank(3);
  g.fresh[x] = [3, 0, 0];
  g.buildings[x] = [city(1, true), city(1, true)];
  g.players[1].cities -= 2;
  turn(g, 0, "administration");
  g.stack = [{ t: "act", seat: 0 }];
  g.act(0, { kind: "tax", system: x, slot: 1 });
  g.turn!.weapon = true;
  g.stack = [{ t: "act", seat: 0 }];
  g.rng = dice(0);
  g.apply({ kind: "battle", system: x, defender: 1, assault: 0, skirmish: 1, raid: 0 });
  assert.deepEqual(offered(g), [
    { kind: "hit", target: "damaged city" },
    { kind: "hit", target: "damaged city", slot: 1 },
  ]);
  assert.deepEqual(
    offered(g).map((c) => describe(g, 0, c)),
    ["Hit the damaged city not taxed this turn", "Hit the damaged city taxed this turn"],
  );
  g.apply({ kind: "hit", target: "damaged city", slot: 1 });
  assert.deepEqual([g.buildings[x][0]?.owner, g.buildings[x][1], g.turn!.taxed], [1, null, []]);
});

test("LEAD10 Ruthless: hits the city it taxed, not another like it", () => {
  // "you may hit the building to take that action again with it"
  const g = blank(3);
  leads(g, 0, "LEAD10");
  g.fresh[x] = [3, 0, 0];
  g.buildings[x] = [city(1, true), city(1, true)];
  g.players[1].cities -= 2;
  turn(g, 0, "administration");
  g.stack = [{ t: "act", seat: 0 }];
  g.apply({ kind: "tax", system: x, slot: 1 });
  while (g.stack.at(-1)!.t !== "ruthless") g.apply(offered(g)[0]);
  pick(g, "tax");
  assert.deepEqual([g.buildings[x][0]?.owner, g.buildings[x][1], g.players[0].captives[1]], [1, null, 2]);
});

test("9.2.1.1 Returning Cities: a city that covers a slot lets its owner rearrange", () => {
  // "If a city returns to your player board and covers a resource slot, rearrange and discard resources"
  const g = blank(3);
  const p = g.players[0];
  p.cities = 3;
  p.slots = ["fuel", null, "relic", "psionic", null, null];
  g.restore(0, 1);
  const d = g.decision()!;
  assert.deepEqual([d.seat, d.options[0].kind], [0, "arrange"]);
  g.apply(d.options.find((c) => c.kind === "arrange" && c.slots[0] === "psionic")!);
  assert.equal(p.slots[0], "psionic");

  // no room: the discard first, then the arrangement
  const h = blank(3);
  h.players[0].cities = 3;
  h.players[0].slots = ["fuel", "weapon", "relic", "psionic", null, null];
  h.restore(0, 1);
  pick(h, "discard");
  assert.equal(offered(h)[0].kind, "arrange");
});

test("BC24 Relic Fence: a Relic can be the resource it discards", () => {
  // "Once per turn, you may discard 1 resource to gain 1 Relic."
  const g = blank(3);
  fleet(g);
  give(g, 0, "BC24");
  g.players[0].slots = ["relic", null, null, null, null, null];
  g.supply.relic = 4;
  prelude(g, 0);
  assert.ok(offered(g).some((c) => c.kind === "prelude" && c.card === "BC24"));
});

test("L11 Gate Stations: destroying a gate city with no type still ransacks the Court", () => {
  // 7.7.4, step 2: "Secure any card that has any number of the defender's agents". The FAQ only says "Destroying it provokes no Outrage."
  const g = blank(3);
  const gate = s("1.0");
  learns(g, 1, "L11");
  g.fresh[gate] = [3, 0, 0];
  g.buildings[gate] = [city(1, true)];
  g.players[1].cities--;
  g.court[0].agents = [0, 1, 0];
  turn(g, 0);
  g.stack = [{ t: "act", seat: 0 }];
  g.rng = dice(0);
  g.apply({ kind: "battle", system: gate, defender: 1, assault: 0, skirmish: 1, raid: 0 });
  assert.deepEqual([offered(g).some((c) => c.kind === "ransack") || g.players[0].trophies[1][AGENT] > 0, g.players[0].outrage], [true, []]);
});

test("LEAD10 Ruthless: Outrage takes the resource still waiting for a slot", () => {
  // 7.7.4.1: "Discard all resources … you have of that city's planet type." FAQ: "you first provoke outrage, then gain the resource from taxing."
  const g = blank(3);
  const [p] = g.players;
  p.slots = ["relic", "relic", null, null, null, null];
  p.extra = ["fuel"];
  g.outrage(0, "fuel", null);
  assert.deepEqual([p.extra, p.outrage], [[], ["fuel"]]);
});

test("LEAD06 Tactical: a Catapult or Sprinter Drives may pass through empty systems on the way to its battle", () => {
  // FAQ: "You must perform a legal Battle action after moving". 7.3.2: "keep moving the ships as much as you want"
  const at = (rival: string, lore: string[], port: boolean) => {
    const g = blank(3);
    leads(g, 0, "LEAD06");
    learns(g, 0, ...lore);
    if (port) g.buildings[s("2.1")][0] = { owner: 0, kind: "starport", damaged: false };
    g.fresh[s("2.1")] = [3, 0, 0];
    g.fresh[s(rival)] = [0, 1, 0];
    turn(g, 0, "aggression", 1);
    g.turn!.mode = "copy";
    g.stack = [{ t: "act", seat: 0 }];
    return g;
  };
  const moves = (g: Game) => offered(g).filter((c) => c.kind === "move");
  const go = (g: Game, to: string) => pick(g, "move", (c) => c.kind === "move" && c.to === s(to) && c.fresh === 3);
  const g = at("4.2", [], true);
  pick(g, "first");
  go(g, "2.0");
  assert.ok(!offered(g).some((c) => c.kind === "stop"), "stopping at gate 2 leaves no battle");
  go(g, "3.0");
  go(g, "4.0");
  go(g, "4.2");
  assert.ok(offered(g).every((c) => c.kind === "battle"));

  const h = at("2.3", ["L03"], false);
  pick(h, "first");
  go(h, "2.2");
  assert.deepEqual([...new Set(moves(h).map((c) => c.kind === "move" && c.to))], [s("2.3")]);
  assert.ok(!offered(h).some((c) => c.kind === "stop"));

  // one hop short, with neither
  assert.ok(!offered(at("2.3", [], false)).some((c) => c.kind === "first"));
});
