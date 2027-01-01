import assert from "node:assert/strict";
import { test } from "node:test";
import { MANDATE } from "./cards.ts";
import { surplus } from "./blocks.ts";
import { describe, interest } from "./describe.ts";
import { COURT } from "./court.ts";
import { AGENT, type Choice, Game, mulberry32 } from "./game.ts";
import { blank, card, city, dice, fleet, give, ids, leads, learns, prelude, s, turn, settle } from "./test.ts";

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
  assert.deepEqual(
    d.options.map((c) => describe(g, 1, c)),
    ["Discard weapon ⚷⚷⚷", "Discard weapon ⚷"],
  );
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
  g.decision();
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

test("BC02 and BC09: Manufacture and Synthesize count the resource spent this Prelude, which a pip returns first", () => {
  // 8.1.2: "Resources spent in Prelude return to the supply at the end of your Prelude"
  for (const [id, r, kind] of [
    ["BC02", "material", "manufacture"],
    ["BC09", "fuel", "synthesize"],
  ] as const) {
    const g = blank(3);
    give(g, 0, id);
    prelude(g, 0, "construction", 1);
    g.supply[r] = 0;
    assert.ok(!g.decision()?.options.some((c) => c.kind === kind));
    g.turn!.spent = [r];
    pick(g, kind);
    assert.deepEqual([g.players[0].slots.filter((x) => x === r).length, g.supply[r]], [1, 0]);
    // the spent resource's own action comes before the Prelude's end
    const h = blank(3);
    give(h, 0, id);
    prelude(h, 0, "construction", 1);
    h.supply[r] = 0;
    h.turn!.spent = [r];
    h.stack.push({ t: "free", seat: 0, allowed: ["build"], may: true });
    assert.ok(!h.actions(0, ["build"]).some((c) => c.kind === kind));
  }
});

test("LEAD05 Committed and BC08 Gatekeepers against L12: the extra dice roll with no attacking ship left", () => {
  // "you collect 2 extra dice", which no text ties to a ship (ruling, 2026-12-28)
  for (const gate of [false, true]) {
    const g = blank(3);
    fleet(g);
    const at = gate ? s("1.0") : x;
    if (gate) give(g, 0, "BC08");
    else leads(g, 0, "LEAD05");
    learns(g, 1, "L12");
    g.damaged[at][0] = 1;
    g.fresh[at][1] = 2;
    turn(g, 0);
    g.stack = [{ t: "act", seat: 0 }];
    g.rng = dice(4, 4);
    g.apply({ kind: "battle", system: at, defender: 1, assault: 2, skirmish: 0, raid: 0 });
    pick(g, "battle", (c) => c.kind === "battle" && c.assault === 2);
    // two "hit hit" faces destroy both ships
    while (g.decision() && g.stack.at(-1)!.t === "hits") g.apply(offered(g)[0]);
    assert.deepEqual([g.damaged[at][0], g.ships(at, 1)], [0, 0], at === x ? "Committed" : "Gatekeepers");
  }
});

test("L03 Sprinter Drives: ships dropped at one gate on two passes move on together", () => {
  // FAQ: "if you dropped off two ships in the same gate, you could move those two ships again"
  const g = blank(3);
  fleet(g);
  learns(g, 0, "L03");
  const [p, a, b] = [s("3.1"), s("3.0"), s("4.0")];
  g.buildings[p][0] = { owner: 0, kind: "starport", damaged: false };
  g.fresh[p][0] = 4;
  turn(g, 0, "mobilization");
  g.stack = [{ t: "act", seat: 0 }];
  for (const [from, to, fresh] of [
    [p, a, 4],
    [a, b, 3],
    [b, a, 2],
    [a, p, 1],
  ])
    pick(g, "move", (c) => c.kind === "move" && c.from === from && c.to === to && c.fresh === fresh);
  const out = offered(g);
  assert.equal(Math.max(...out.map((c) => (c.kind === "move" && c.from === a ? c.fresh : 0))), 2);
  assert.equal(new Set(out.map((c) => JSON.stringify(c))).size, out.length);
});

test("LEAD10 Ruthless: taxing a destroyed gate city again captures nobody through the starport beside it", () => {
  // 7.1.1.3: "If you tax a Rival city, you also capture 1 agent of that Rival"
  const g = blank(3);
  fleet(g);
  const gate = s("1.0");
  leads(g, 0, "LEAD10");
  learns(g, 0, "L11");
  g.fresh[gate][0] = 3;
  g.buildings[gate] = [city(0, true), { owner: 1, kind: "starport", damaged: false }];
  g.buildings[x][0] = city(2);
  turn(g, 0, "administration");
  g.stack = [{ t: "act", seat: 0 }];
  pick(g, "tax", (c) => c.kind === "tax" && c.system === gate);
  while (g.decision() && g.stack.at(-1)!.t !== "ruthless") g.apply(offered(g)[0]);
  pick(g, "tax");
  assert.deepEqual([g.players[0].captives, g.buildings[gate].length], [[0, 0, 0], 1]);
});

test("L13 Ancient Holdings: an arrangement names the resource in the 4-key slot", () => {
  const g = blank(3);
  assert.equal(describe(g, 0, { kind: "arrange", slots: ["relic", null, null, null, null, null, "fuel"] }), "Arrange fuel ⚷⚷⚷⚷; relic ⚷⚷⚷");
});

test("8.2: an action a card grants can't become a new action", () => {
  // "When you would take the standard action by spending an action pip or resource, you may instead take the new action."
  const paired = (leader: string, suit: "aggression" | "mobilization") => {
    const g = blank(3);
    fleet(g);
    leads(g, 0, leader);
    learns(g, 0, "L16", "L18", "L24");
    give(g, 0, "BC12");
    g.players[0].captives[1] = 1;
    g.players[1].agents--;
    g.fresh[x][0] = 2;
    g.fresh[x][1] = 1;
    g.buildings[x][0] = { owner: 0, kind: "starport", damaged: false };
    g.court[0].agents[0] = 1;
    turn(g, 0, suit, 1);
    g.turn!.mode = "copy";
    g.stack = [{ t: "act", seat: 0 }];
    return g;
  };
  const kinds = (g: Game) => new Set(offered(g).map((c) => c.kind));

  const warrior = paired("LEAD06", "aggression");
  assert.ok(kinds(warrior).has("guide"), "a pip still pays for Guide");
  pick(warrior, "first");
  assert.deepEqual([...kinds(warrior)], ["move"]);

  const noble = paired("LEAD12", "mobilization");
  assert.ok(kinds(noble).has("execute"), "a pip still pays for Execute");
  pick(noble, "influence");
  assert.deepEqual([...kinds(noble)].sort(), ["influence", "stop"]);

  const terror = paired("LEAD01", "aggression");
  terror.markers[0].box = "warlord";
  terror.players[0].trophies[2][0] = 1;
  terror.turn!.prelude = true;
  pick(terror, "prelude", (c) => c.kind === "prelude" && c.card === "L24");
  assert.deepEqual([...kinds(terror)], ["influence"]);
});

test("LEAD09 Learned: with 2 players, the Archivist picks lore before the hands are dealt and the mulligan", () => {
  // Rules FAQ: "Perform the setup steps given by Leader cards after drafting everything. (For example, the Archivist prompts you to gain lore cards.)" 11.1.6 puts them before the hands
  const g = new Game({ players: 2, rng: mulberry32(3), leaders: true });
  g.leaders![0] = "LEAD09";
  const asked: string[] = [];
  for (let d = g.decision()!; g.stack.at(-1)!.t !== "lead"; d = g.decision()!) {
    const { t } = g.stack.at(-1)!;
    if (t === "mulligan" || t === "learned") {
      asked.push(t);
      assert.deepEqual(
        g.players.map((p) => p.hand.length),
        t === "mulligan" ? [6, 6] : [0, 0],
      );
    }
    g.apply(d.options.find((c) => c.kind === "draft" && c.card === "LEAD09") ?? d.options[0]);
  }
  assert.deepEqual(asked, ["learned", "learned", "mulligan"]);
});

test("LEAD14 Mythic: with full slots, the tax's gain forces a discard first", () => {
  // 9.2.1: "At this time, … you must discard resources you cannot hold"
  const g = blank(3);
  fleet(g);
  leads(g, 0, "LEAD14");
  g.buildings[x][0] = city(0);
  const p = g.players[0];
  p.cities = 4;
  p.slots = ["relic", "psionic", "fuel", null, null, null];
  turn(g, 0, "administration");
  g.stack = [{ t: "act", seat: 0 }];
  g.apply({ kind: "tax", system: x, slot: 0 });
  for (const c of offered(g)) assert.equal(c.kind, "discard");
  pick(g, "discard", (c) => c.kind === "discard" && c.resource === "fuel");
  settle(g);
  assert.deepEqual(new Set(offered(g).flatMap((c) => (c.kind === "mythic" ? [c.resource] : []))), new Set(["relic", "psionic", "weapon"]));
});

test("LEAD06 Tactical: after 30 hops, a Catapult takes the shortest way to a battle", () => {
  const g = blank(3);
  leads(g, 0, "LEAD06");
  g.buildings[s("2.1")][0] = { owner: 0, kind: "starport", damaged: false };
  g.fresh[s("2.1")] = [3, 0, 0];
  g.fresh[s("4.2")] = [0, 1, 0];
  turn(g, 0, "aggression", 1);
  g.turn!.mode = "copy";
  g.stack = [{ t: "act", seat: 0 }];
  pick(g, "first");
  let hops = 0;
  for (; g.decision() && !["free", "act"].includes(g.stack.at(-1)!.t) && hops < 60; hops++) g.apply(offered(g).find((c) => c.kind === "move" && [s("2.0"), s("3.0")].includes(c.to) && c.fresh === 3) ?? offered(g)[0]);
  assert.ok(hops < 40, `${hops} hops`);
});

test("at 5 players, a Weapon spent under a Mandate lead has no effect", () => {
  const g = blank(5);
  fleet(g);
  g.fresh[x][0] = g.fresh[x][1] = 1;
  g.players[0].slots[0] = "weapon";
  prelude(g, 0, "mandate", 1);
  const spend = offered(g).find((c) => c.kind === "spend");
  assert.ok(spend?.kind === "spend" && spend.empty);
});

test("BC24 Relic Fence: with no Relic to gain, the player picks which copy goes", () => {
  // 9.2.1's FAQ: "Can I rearrange resources when I lose a resource? No, only when gaining."
  const g = blank(3);
  give(g, 0, "BC24");
  g.players[0].slots = ["fuel", null, "fuel", "fuel", null, null];
  g.supply.relic = 0;
  prelude(g, 0);
  const slots = offered(g).flatMap((c) => (c.kind === "prelude" && c.card === "BC24" ? [c.slot] : []));
  assert.deepEqual(slots, [0, 2, 3]);
});

test("LEAD12 Connected: with an empty Court deck there is no card for Pragmatic Politics to replace", () => {
  // Pragmatic Politics: "When a player would secure a card, they may instead secure"
  const g = blank(3);
  leads(g, 0, "LEAD12");
  g.politics = "pragmatic";
  g.courtDeck = [];
  assert.equal(g.options({ t: "connected", seat: 0 }), null);
});

test("an Interest's counts stop at what the supply and unguarded Rivals have", () => {
  const g = blank(3);
  give(g, 0, "BC09");
  give(g, 1, "BC22");
  g.players[1].slots = ["fuel", "fuel", null, null, null, null];
  g.players[2].slots = ["fuel", null, null, null, null, null];
  g.supply.fuel = 2;
  g.players[0].cities = 0;
  const uses = (count: number): Choice => ({ kind: "prelude", card: "BC09", count });
  const who = (k: number) => `seat ${k}`;
  assert.deepEqual(interest(g, 0, "BC09"), { r: "fuel", got: 2, stolen: 1, scarce: true });
  assert.deepEqual(
    [2, 3, 4].map((k) => surplus(g, 0, uses(k))),
    [false, false, true],
  );
  assert.deepEqual(
    [2, 3, 6].map((k) => describe(g, 0, uses(k), who)),
    ["Use Shipping Interest to gain 2 fuel", "Use Shipping Interest to gain 3 fuel (steal 1)", "Use Shipping Interest to gain 3 fuel (steal 1)"],
  );
  g.supply.fuel = 0;
  g.players[2].slots[0] = null;
  assert.deepEqual(
    [1, 2].map((k) => surplus(g, 0, uses(k))),
    [true, true],
  );
  g.supply.weapon = 1;
  assert.deepEqual(interest(g, 0, "F1506"), { r: "weapon", got: 1, stolen: 0, scarce: true }, "Arms Interest");
});

test("L21 Keeper's Trust: a Cartel and Silver-Tongues with nothing left to steal aren't offered", () => {
  // L21: "Rivals cannot steal resources from you that are the same as resources they have already"
  const g = blank(3);
  const p = g.players[0];
  p.guild = ["BC03", "BC20"].map((id) => COURT.find((c) => c.id === id)!);
  learns(g, 1, "L21");
  g.players[1].slots[0] = "material";
  g.markers[0].box = "keeper";
  turn(g, 0, "administration");
  g.stack = [{ t: "act", seat: 0 }];
  g.turn!.prelude = true;
  const uses = () => g.preludes(0).flatMap((c) => (c.kind === "prelude" && !c.empty ? [c.card] : []));
  // the Cartel's own supply goes before it steals (rule 9.3.1), so seat 0 has no Material by then
  assert.deepEqual(uses(), ["BC03"]);
  p.slots[0] = "material";
  assert.deepEqual(uses(), []);
  g.players[2].slots[0] = "material";
  assert.deepEqual(uses(), ["BC03", "BC20"]);
  assert.deepEqual(
    p.guild.map((c) => c.id),
    ["BC03", "BC20"],
  );
});
