import assert from "node:assert/strict";
import { test } from "node:test";
import { type Artifact, CREED, ZEALOTS } from "./artifacts.ts";
import { load, save } from "./board.ts";
import { AMBITIONS, type Ambition } from "./cards.ts";
import { describe, say } from "./describe.ts";
import type { Choice } from "./game.ts";
import { AGENT, CITY, face, Game, mulberry32, SHIP } from "./game.ts";
import { RESOURCES, type Resource } from "./map.ts";
import { blank, card, city, court, fleet, give, held, ids, leads, prelude, s, turn } from "./test.ts";

// Each card's expected values come from its ruling (RULINGS.md, "The Fated Leaders").

type Side = "zeal" | "wisdom";
const artifact = (id: string, seat: number): Artifact => ({ id, seat, resources: [], tucked: [], secret: null, shown: false, adding: false, used: false, scored: [] });
const faithful = (number: number, suit: Side = "zeal") => ({ ...CREED[number - 1], suit });
const start = (players = 3, rng = mulberry32(1)) => {
  const g = blank(players, rng);
  g.leaders = [];
  g.trove = { artifacts: [], offers: [], stack: [], peeks: [] };
  fleet(g);
  return g;
};
const options = (g: Game) => g.decision()?.options ?? [];
const fits = (o: Choice, want: object) => Object.entries(want).every(([k, v]) => (o as Record<string, unknown>)[k] === v);
const find = (g: Game, want: object) => options(g).filter((o) => fits(o, want));
function pick(g: Game, want: object) {
  const [c] = find(g, want);
  assert.ok(c, `no ${JSON.stringify(want)} in ${JSON.stringify(options(g))}`);
  g.apply(c);
}

/** The Doctrine at `side`, Zeal markers on `zeal` and Wisdom on the rest, and `seat` holding the Last Testament. */
function creed(side: Side, zeal: Ambition[], seat: number | null = null) {
  const g = start();
  g.trove!.creed = { side, ideals: AMBITIONS.map((a) => (zeal.includes(a) ? "zeal" : "wisdom")), out: [] };
  if (seat !== null) g.trove!.artifacts = [artifact("KA12", seat)];
  return g;
}
function leading(g: Game, ...hand: ReturnType<typeof card>[]) {
  g.players[0].hand = hand;
  g.players[1].hand = [card("aggression", 3)];
  g.stack = [{ t: "lead" }];
}
function follow(g: Game, lead: ReturnType<typeof card>, ...hand: ReturnType<typeof card>[]) {
  g.lead = lead;
  g.leadNumber = lead.number;
  g.played = [{ seat: 0, card: lead, up: true }];
  g.players[1].hand = hand;
  g.stack = [{ t: "endRound" }, { t: "follow", seat: 1 }];
}
const declares = (g: Game, side: Side) => options(g).flatMap((c) => (c.kind === "lead" && c.card.suit === side && c.declare ? [c.declare] : []));
const plays = (g: Game) => options(g).map((c) => (c.kind === "play" ? `${c.mode} ${c.card.suit}` : c.kind));
const dealt = (leader: string, players = 3, seed = 4) => {
  const g = new Game({ players, rng: mulberry32(seed), first: 0, leaders: true, artifacts: true });
  g.trove!.offers[0].leaders = [leader, "LEAD01"];
  for (let i = 1; i < players; i++) g.trove!.offers[i].leaders = ["LEAD02", "LEAD04", "LEAD05", "LEAD06"].slice(i - 1, i).concat("LEAD07");
  for (let i = 0; i < players; i++) g.apply(g.decision()!.options[0]);
  g.decision();
  return g;
};

test("setup deals the 4 Fated Leaders with the rest", () => {
  assert.deepEqual(
    ZEALOTS.map((l) => [l.id, l.name]),
    [["LEAD23", "Lightbringer"], ["LEAD24", "Firebrand"], ["LEAD25", "Edenlord"], ["LEAD26", "Profiteer"]], // prettier-ignore
  );
  const seen = new Set<string>();
  for (let i = 0; i < 60; i++) for (const o of new Game({ players: 4, rng: mulberry32(i), leaders: true, artifacts: true }).trove!.offers) for (const l of o.leaders) seen.add(l);
  assert.equal(seen.size, 26);
});

// Lightbringer

test("LEAD23 The Faithful: setup scraps 6 action cards for the 6 Faithful, and its player picks the Doctrine's side", () => {
  const g = dealt("LEAD23");
  const { creed: c, artifacts, stack } = g.trove!;
  const d = g.decision()!;
  assert.deepEqual([d.seat, d.options], [0, [{ kind: "creed", side: "zeal" }, { kind: "creed", side: "wisdom" }]]); // prettier-ignore
  assert.equal(c!.ideals.length, 5);
  assert.equal(c!.out.length, 6);
  assert.ok(c!.out.every((x) => !x.faithful));
  // it holds the artifact it drew too
  assert.deepEqual(artifacts.filter((a) => a.seat === 0).length, 2);
  assert.ok(artifacts.some((a) => a.id === "KA12" && a.seat === 0));
  assert.equal(stack.length, 2);
  pick(g, { side: "wisdom" });
  assert.equal(g.trove!.creed!.side, "wisdom");
  while (options(g).every((o) => o.kind !== "lead")) g.apply(options(g)[0]);
  const all = [...g.discard, ...g.players.flatMap((p) => p.hand)];
  assert.equal(all.length, 20);
  assert.equal(all.filter((x) => x.faithful).length, 6);
  assert.ok(!all.some((x) => c!.out.some((y) => y.suit === x.suit && y.number === x.number)));
});

test("LEAD23 The Faithful: the setup stack can hold a Faithful card", () => {
  assert.ok(Array.from({ length: 40 }, (_, i) => dealt("LEAD23", 4, i)).some((g) => g.trove!.stack.some((x) => x.faithful)));
});

test("Doctrine: a Faithful card leads on the Doctrine's side and declares the ambitions with its marker", () => {
  const g = creed("zeal", ["tycoon", "tyrant"]);
  leading(g, faithful(4), card("aggression", 4));
  assert.deepEqual(declares(g, "zeal"), ["tycoon", "tyrant"]);
  assert.deepEqual(declares(g, "wisdom"), []);
  // the Doctrine doesn't limit another card
  assert.equal(find(g, { kind: "lead", declare: "warlord" }).length, 1);
  g.apply(find(g, { kind: "lead", declare: "tyrant" })[0]);
  assert.equal(g.leadNumber, 0);
  assert.equal(g.turn?.pips ?? g.stack.findLast((t) => t.t === "turn")?.pips, 3);
});

test("Doctrine: with no marker of its side, a Faithful card declares nothing", () => {
  const g = creed("zeal", []);
  leading(g, faithful(4));
  assert.deepEqual(find(g, { kind: "lead" }).length, 1);
});

test("Doctrine: a Faithful lead's pips do any of its side's actions", () => {
  const g = creed("wisdom", []);
  leading(g, faithful(2), card("aggression", 4));
  g.buildings[s("1.1")][0] = city(0, true);
  pick(g, { kind: "lead", declare: null });
  g.decision();
  assert.deepEqual([g.turn!.suit, g.turn!.pips], ["wisdom", 4]);
  assert.equal(find(g, { kind: "repair" }).length, 1);
});

test("Faithful cards: a higher one Surpasses a Faithful lead, and other suits can't", () => {
  const g = creed("zeal", []);
  follow(g, faithful(3), faithful(5, "wisdom"), faithful(2), card("aggression", 5));
  assert.deepEqual(plays(g), ["surpass zeal", "copy zeal", "copy zeal", "copy aggression", "pivot aggression"]);
});

test("Faithful cards: one Pivots on another suit's lead, for 1 pip on the Doctrine's side", () => {
  const g = creed("wisdom", []);
  follow(g, card("aggression", 3), faithful(5), card("aggression", 2));
  g.buildings[s("1.1")][0] = city(1, true);
  assert.deepEqual(plays(g).slice(0, 2), ["copy wisdom", "pivot wisdom"]);
  pick(g, { mode: "pivot" });
  pick(g, { kind: "seize", card: null });
  g.decision();
  assert.deepEqual([g.turn!.suit, g.turn!.pips], ["wisdom", 1]);
  assert.deepEqual(g.players[1].hand, [card("aggression", 2)]);
});

test("Faithful cards: any one Surpasses a Mandate", () => {
  const g = creed("zeal", []);
  follow(g, { suit: "mandate", number: 0, pips: 1, mandate: true }, faithful(1));
  assert.ok(plays(g).includes("surpass zeal"));
});

test("Faithful cards: a played one is shuffled back into the action deck", () => {
  const g = creed("zeal", []);
  leading(g, faithful(1));
  g.players[1].hand = [];
  while (g.chapter < 2 || !g.players[0].hand.length) g.apply(options(g).at(-1)!);
  assert.equal(g.cards().filter((x) => x.faithful).length, 6);
  assert.ok([...g.discard, ...g.players.flatMap((p) => p.hand)].some((x) => x.faithful && x.number === 1));
});

test("Last Testament: leading on the other side flips the Doctrine before declaring", () => {
  const g = creed("zeal", ["tycoon", "tyrant"], 0);
  leading(g, faithful(4), card("aggression", 4));
  assert.deepEqual(declares(g, "zeal"), ["tycoon", "tyrant"]);
  assert.deepEqual(declares(g, "wisdom"), ["warlord", "keeper", "empath"]);
  pick(g, { kind: "lead", declare: "keeper" });
  assert.equal(g.trove!.creed!.side, "wisdom");
  assert.deepEqual(g.players[0].hand, [card("aggression", 4)]);
  assert.equal(g.lead!.suit, "wisdom");
});

test("Last Testament: leading on the Doctrine's side doesn't flip it", () => {
  const g = creed("zeal", ["tycoon"], 0);
  leading(g, faithful(4));
  g.apply(options(g).find((c) => c.kind === "lead" && c.card.suit === "zeal")!);
  assert.equal(g.trove!.creed!.side, "zeal");
});

test("Last Testament: off the lead, the other side is a Pivot and doesn't flip the Doctrine", () => {
  for (const lead of [faithful(2), card("construction", 2)]) {
    const g = creed("zeal", [], 1);
    follow(g, lead, faithful(5), card("aggression", 2));
    g.buildings[s("1.1")][0] = city(1, true);
    assert.deepEqual(
      plays(g).filter((x) => x.endsWith("wisdom")),
      ["pivot wisdom"],
    );
    g.apply(options(g).find((c) => c.kind === "play" && c.card.suit === "wisdom")!);
    pick(g, { kind: "seize", card: null });
    g.decision();
    assert.deepEqual([g.turn!.suit, g.turn!.pips, g.trove!.creed!.side], ["wisdom", 1, "zeal"]);
  }
});

test("Last Testament: a raid takes it for 1 key", () => {
  const g = creed("zeal", [], 1);
  const at = s("1.1");
  g.fresh[at][0] = 3;
  g.buildings[at][0] = city(1);
  turn(g, 0);
  g.battle = { attacker: 0, defender: 1, system: at, roll: face(""), razed: [], fresh: true, assaults: 0, assault: null, ships: 3 };
  g.stack = [{ t: "fought" }, { t: "raid", keys: 1 }];
  pick(g, { kind: "pilfer", artifact: "KA12" });
  assert.equal(g.artifact("KA12")!.seat, 0);
});

test("LEAD23 True Believer: winning an ambition alone steals the Last Testament", () => {
  const scored = (mine: number, theirs: number) => {
    const g = creed("zeal", [], 1);
    leads(g, 0, "LEAD23");
    // it isn't a Guild card, so Sworn Guardians don't protect it
    give(g, 1, "BC22");
    g.players[0].trophies[2][SHIP] = mine;
    g.players[1].trophies[2][SHIP] = theirs;
    g.markers[0].box = "warlord";
    g.score("warlord");
    return g.artifact("KA12")!.seat;
  };
  assert.deepEqual([scored(2, 1), scored(2, 2), scored(1, 2), scored(0, 0)], [0, 1, 1, 1]);
});

test("LEAD20 Prescient: Faithful is a suit to ask for", () => {
  const g = creed("zeal", []);
  leads(g, 0, "LEAD20");
  g.players[0].hand = [card("aggression", 2)];
  g.players[1].hand = [faithful(5, "wisdom"), card("aggression", 5), card("aggression", 3)];
  g.stack = [{ t: "endRound" }, { t: "inquire", seat: 0 }];
  pick(g, { kind: "inquire", of: 1, suit: "zeal" });
  g.decision();
  assert.ok(g.players[0].hand.some((x) => x.faithful) || g.players[1].hand.some((x) => x.faithful));
  assert.ok(g.trove!.peeks.some((x) => x.cards[0].faithful));
});

test("LEAD22 Crafty: a Faithful card that could Surpass is revealed to seize", () => {
  const g = creed("zeal", []);
  leads(g, 1, "LEAD22");
  follow(g, faithful(3), card("aggression", 2), faithful(5));
  pick(g, { mode: "pivot", card: options(g).flatMap((c) => (c.kind === "play" && c.mode === "pivot" ? [c.card] : []))[0] });
  pick(g, { kind: "seize", reveal: true });
  assert.equal(g.seized, 1);
});

test("LEAD19 Messy: a Wisdom pip isn't a Construction pip", () => {
  const g = creed("wisdom", []);
  leads(g, 0, "LEAD19");
  g.buildings[s("1.1")][0] = city(0, true);
  turn(g, 0, "wisdom", 2);
  g.stack = [{ t: "act", seat: 0 }];
  assert.equal(find(g, { kind: "repair" }).length, 1);
});

// Firebrand

const blaze = (r: Resource, stack: Resource[] = []) => {
  const g = start();
  g.trove!.seizing = { shown: r, stack };
  return g;
};

test("LEAD24 The Reach Ablaze: its player picks the first Seizing card, in public", () => {
  const g = dealt("LEAD24");
  const d = g.decision()!;
  assert.deepEqual([d.seat, d.options], [0, RESOURCES.map((resource) => ({ kind: "stoke", resource }))]);
  pick(g, { resource: "relic" });
  assert.equal(g.trove!.seizing!.shown, "relic");
  assert.equal(g.trove!.seizing!.stack.length, 4);
  assert.ok(!g.trove!.seizing!.stack.includes("relic"));
});

test("LEAD24 Fostering Outrage: every cleanup scraps the card and its player picks the next", () => {
  const g = blaze("weapon", ["fuel", "relic"]);
  leads(g, 2, "LEAD24");
  g.stack = [];
  g.wrap();
  const d = g.decision()!;
  assert.deepEqual([d.seat, d.options.map((c) => c.kind === "stoke" && c.resource)], [2, ["fuel", "relic"]]);
  pick(g, { resource: "relic" });
  assert.deepEqual(g.trove!.seizing, { shown: "relic", stack: ["fuel"] });
  assert.equal(g.chapter, 2);
});

test("Weapon Seizing: provoking Weapon Outrage seizes, with no extra card", () => {
  const g = blaze("weapon");
  follow(g, card("aggression", 3), card("mobilization", 5), card("mobilization", 2));
  g.players[1].slots[0] = "weapon";
  g.supply.weapon--;
  give(g, 1, "BC13");
  give(g, 1, "BC15");
  const agents = g.players[1].agents;
  pick(g, { mode: "pivot" });
  pick(g, { kind: "outrage", resource: "weapon" });
  assert.equal(g.seized, 1);
  assert.equal(g.players[1].hand.length, 1);
  assert.deepEqual(g.players[1].outrage, ["weapon"]);
  assert.equal(g.players[1].agents, agents - 1);
  assert.equal(held(g.players[1]), 0);
  // Loyal Marines stay
  assert.deepEqual(ids(g.players[1]), ["BC15"]);
  assert.equal(g.supply.weapon, 5);
  // before the Prelude
  g.decision();
  assert.ok(g.turn!.prelude);
});

test("Weapon Seizing: works with no Weapons and on the last card, for anyone without that Outrage", () => {
  const g = blaze("weapon");
  leads(g, 1, "LEAD24");
  follow(g, card("aggression", 3), card("mobilization", 5));
  pick(g, { mode: "pivot" });
  assert.deepEqual(options(g), [
    { kind: "seize", card: null },
    { kind: "outrage", resource: "weapon" },
  ]);
  const h = blaze("weapon");
  h.players[1].outrage = ["weapon"];
  follow(h, card("aggression", 3), card("mobilization", 5), card("mobilization", 2));
  pick(h, { mode: "pivot" });
  assert.equal(find(h, { kind: "outrage" }).length, 0);
});

test("Weapon Seizing: not after someone has seized", () => {
  const g = blaze("weapon");
  g.seized = 2;
  follow(g, card("aggression", 3), card("mobilization", 5));
  pick(g, { mode: "pivot" });
  assert.equal(find(g, { kind: "outrage" }).length, 0);
});

test("Weapon Seizing: sets off what happens when you seize, and Bliss Monger can stop the Outrage", () => {
  const g = blaze("weapon");
  g.vaults = true;
  give(g, 1, "KC19");
  give(g, 1, "KC02");
  follow(g, card("aggression", 3), card("mobilization", 5));
  pick(g, { mode: "pivot" });
  pick(g, { kind: "outrage" });
  const kinds: string[] = [];
  for (let i = 0; i < 2; i++) {
    const uses = find(g, { kind: "use" }).map((c) => c.kind === "use" && c.card);
    kinds.push(...(uses as string[]));
    pick(g, uses.includes("KC19") ? { kind: "use", card: "KC19" } : { kind: "stop" });
  }
  assert.ok(kinds.includes("KC19") && kinds.includes("KC02"));
  assert.deepEqual([g.seized, g.players[1].outrage, ids(g.players[1])], [1, [], ["KC02"]]);
});

// Edenlord

const eden = (...boxes: Resource[][]) => {
  const g = start();
  leads(g, 0, "LEAD25");
  g.trove!.crates = g.players.map((_, i) => boxes[i] ?? []);
  for (const r of boxes.flat()) g.supply[r]--;
  return g;
};
const holds = (g: Game, seat: number, ...rs: Resource[]) =>
  rs.forEach((r, i) => {
    g.players[seat].slots[i] = r;
    g.supply[r]--;
  });

test("LEAD25 Ecological Dominance: choosing it puts Evergreen Vaults into play for everyone", () => {
  const g = dealt("LEAD25");
  assert.deepEqual(g.trove!.crates, [[], [], []]);
});

test("Evergreen Vaults: any declaration lets its player put Material and Fuel in their Captives", () => {
  const g = eden();
  Object.assign(g.players[1], { cities: 2 });
  holds(g, 1, "material", "material", "fuel", "relic");
  // Outrage doesn't stop it
  g.players[1].outrage = ["material"];
  g.stack = [{ t: "endRound" }];
  g.declare(1, "keeper");
  assert.equal(g.markers.filter((m) => m.box === "keeper").length, 1);
  // one Material may be either copy (the user ruled 2026-12-28)
  assert.equal(find(g, { kind: "use", card: "FL14" }).length, 7);
  pick(g, { kind: "use", card: "FL14", count: 2, fuel: 1 });
  g.decision();
  assert.deepEqual(g.trove!.crates![1].toSorted(), ["fuel", "material", "material"]);
  assert.deepEqual(
    g.players[1].slots.filter((r) => r),
    ["relic"],
  );
  assert.equal(g.supply.material, 3);
});

test("Evergreen Vaults: the player picks which copy goes when their raid costs differ", () => {
  // the user ruled on 2026-12-28 that the player picks the copy for every payment
  const g = eden();
  Object.assign(g.players[1], { cities: 2 });
  holds(g, 1, "material", "material");
  g.stack = [{ t: "endRound" }];
  g.declare(1, "keeper");
  const uses = find(g, { kind: "use", card: "FL14" });
  // either Material, or both
  assert.deepEqual(
    uses.map((c) => (c as { slots?: number[] }).slots),
    [[1], [0], undefined],
  );
  assert.equal(new Set(uses.map((c) => describe(g, 1, c))).size, 3);
  g.apply(uses[1]);
  assert.deepEqual([g.players[1].slots.slice(0, 2), g.trove!.crates![1]], [[null, "material"], ["material"]]);
});

test("Evergreen Vaults: with no Material or Fuel in slots, it asks nothing", () => {
  const g = eden();
  g.stack = [{ t: "endRound" }];
  g.declare(1, "tyrant");
  assert.equal(find(g, { card: "FL14" }).length, 0);
});

test("Evergreen Vaults: Material and Fuel in Captives count for Tycoon and Tyrant", () => {
  const g = eden([], ["material", "material"]);
  holds(g, 1, "fuel");
  g.players[1].captives[2] = 1;
  assert.deepEqual([g.count("tycoon", g.players[1]), g.count("tyrant", g.players[1])], [3, 3]);
});

test("Evergreen Vaults: Tyrant's cleanup returns them to the supply, and Tycoon's doesn't", () => {
  for (const [a, left] of [
    ["tyrant", 0],
    ["tycoon", 2],
  ] as const) {
    const g = eden([], ["material", "fuel"]);
    g.stack = [];
    g.markers[0].box = a;
    g.wrap();
    assert.equal(g.trove!.crates![1].length, left);
    assert.equal(g.supply.material, left ? 4 : 5);
  }
});

test("Evergreen Vaults: Outrage spares them, and a card's 'discard all' doesn't", () => {
  const g = eden([], ["material", "fuel"]);
  g.outrage(1, "material", null);
  assert.deepEqual(g.trove!.crates![1], ["material", "fuel"]);
  g.cartel(0, "material", "BC03");
  assert.deepEqual([g.trove!.crates![1], g.supply.material], [["fuel"], 5]);
});

test("Evergreen Vaults: a raid can't take them, and a steal outside battle can", () => {
  const g = eden([], ["material"]);
  const at = s("1.1");
  g.fresh[at][0] = 3;
  g.buildings[at][0] = city(1);
  turn(g, 0);
  g.battle = { attacker: 0, defender: 1, system: at, roll: face(""), razed: [], fresh: true, assaults: 0, assault: null, ships: 3 };
  assert.equal(g.options({ t: "raid", keys: 9 }), null);
  g.battle = null;
  give(g, 0, "BC03");
  prelude(g, 0);
  pick(g, { kind: "prelude", card: "BC03", empty: undefined });
  g.decision();
  assert.deepEqual([g.trove!.crates![1], held(g.players[0], "material")], [[], 1]);
});

test("Evergreen Vaults: they can't be spent in the Prelude or for Tyrant's Ego", () => {
  const g = eden(["material", "material"]);
  g.players[0].lore = ["L25"];
  g.markers[0].box = "tyrant";
  g.court[0].agents[0] = 1;
  prelude(g, 0);
  assert.equal(find(g, { kind: "spend" }).length, 0);
  assert.equal(find(g, { kind: "prelude", card: "L25" }).filter((c) => c.kind === "prelude" && !c.clear).length, 0);
});

test("LEAD25 Righteous Fury: destroying a Material or Fuel city ransacks and provokes nothing", () => {
  for (const [at, provokes] of [
    ["1.2", []],
    ["1.1", ["weapon"]],
  ] as const) {
    const g = eden();
    const sys = s(at);
    g.buildings[sys][0] = city(1, true);
    g.players[1].cities--;
    g.court[0].agents[1] = 1;
    g.fresh[sys][0] = 3;
    turn(g, 0);
    g.battle = { attacker: 0, defender: 1, system: sys, roll: face(""), razed: [], fresh: true, assaults: 0, assault: null };
    g.stack = [{ t: "fought" }, { t: "outrage" }];
    g.hit(sys, 1, "damaged city", 0);
    g.decision();
    assert.deepEqual([g.players[0].outrage, g.players[0].trophies[1][CITY]], [provokes, 1]);
    assert.equal(g.players[0].trophies[1][AGENT], 1);
  }
});

test("LEAD25 Righteous Fury: outside battle too, but not for another way to provoke Outrage", () => {
  const g = eden();
  const sys = s("1.2");
  g.buildings[sys][0] = city(1, true);
  g.players[1].cities--;
  turn(g, 0);
  g.stack = [{ t: "endRound" }];
  g.hit(sys, 1, "damaged city", 0);
  assert.deepEqual(g.players[0].outrage, []);
  g.trove!.seizing = { shown: "fuel", stack: [] };
  g.initiative = 1;
  g.lead = card("aggression", 3);
  g.stack.push({ t: "seize", seat: 0 });
  pick(g, { kind: "outrage", resource: "fuel" });
  assert.deepEqual(g.players[0].outrage, ["fuel"]);
});

// Profiteer

const market = (seat: number | null = null) => {
  const g = start();
  g.trove!.profit = true;
  if (seat !== null) g.players[seat].guild.push(court("KC32"));
  return g;
};

test("LEAD26 Market for War: the Weapon Cartel is one of the Court deck's top 5 cards", () => {
  const spots = new Set<number>();
  for (let seed = 0; seed < 60; seed++) {
    const g = dealt("LEAD26", 3, seed);
    assert.ok(g.trove!.profit);
    assert.ok(!g.court.some((c) => c.card.id === "KC32"));
    spots.add(g.courtDeck.findIndex((c) => c.id === "KC32"));
  }
  assert.deepEqual([...spots].sort(), [0, 1, 2, 3, 4]);
});

test("War Profiteering: Warlord counts everyone's Trophies and Weapon icons, and cleanup returns only Trophies", () => {
  const g = market();
  g.players[1].trophies[2][SHIP] = 2;
  holds(g, 1, "weapon");
  holds(g, 2, "weapon");
  give(g, 1, "BC13");
  assert.deepEqual([g.count("warlord", g.players[1]), g.count("warlord", g.players[2])], [4, 1]);
  assert.deepEqual(g.places("warlord").slice(0, 3), [0, 1, 2]);
  g.stack = [];
  g.markers[0].box = "warlord";
  g.wrap();
  assert.deepEqual([g.players[1].trophies[2][SHIP], held(g.players[1], "weapon"), ids(g.players[1])], [0, 1, ["BC13"]]);
});

test("Weapon Cartel: its supply counts for Warlord with its own icon, and Tycoon doesn't count it", () => {
  const g = market(1);
  assert.deepEqual([g.count("warlord", g.players[1]), g.count("tycoon", g.players[1])], [6, 0]);
  // a gain still draws from the supply on it
  g.gain(2, "weapon");
  assert.deepEqual([g.count("warlord", g.players[1]), g.count("warlord", g.players[2])], [5, 1]);
});

test("Weapon Cartel: after scoring, Rivals discard Weapon resources and keep Weapon cards", () => {
  const g = market(1);
  holds(g, 1, "weapon");
  holds(g, 2, "weapon");
  give(g, 2, "BC13");
  g.stack = [];
  g.wrap();
  assert.deepEqual([held(g.players[1], "weapon"), held(g.players[2], "weapon"), ids(g.players[2])], [1, 0, ["BC13"]]);
});

test("Weapon Cartel: the Prelude steals a Weapon, and it can be discarded for nothing", () => {
  const g = market(0);
  prelude(g, 0);
  assert.deepEqual(find(g, { card: "KC32" }), [{ kind: "prelude", card: "KC32", empty: true }]);
  holds(g, 1, "weapon");
  pick(g, { card: "KC32", empty: undefined });
  g.decision();
  assert.deepEqual([held(g.players[0], "weapon"), held(g.players[1], "weapon"), ids(g.players[0])], [1, 0, []]);
});

test("LEAD26 Calculating: seizing lets it discard any Guild card for 3 of its suit", () => {
  const g = market();
  leads(g, 1, "LEAD26");
  give(g, 1, "BC01");
  give(g, 1, "BC09");
  g.players[1].cities = 4;
  g.supply.fuel = 2;
  // Outrage doesn't stop it
  g.players[1].outrage = ["fuel"];
  follow(g, card("aggression", 3), card("mobilization", 5), card("mobilization", 2));
  pick(g, { mode: "pivot" });
  pick(g, { kind: "seize", card: card("mobilization", 2) });
  assert.deepEqual(
    find(g, { card: "LEAD26" }).map((c) => c.kind === "use" && c.target),
    [0, 1],
  );
  pick(g, { card: "LEAD26", target: 1 });
  while (options(g).every((c) => c.kind === "arrange" || c.kind === "discard")) g.apply(options(g)[0]);
  assert.deepEqual([held(g.players[1], "fuel"), g.supply.fuel, ids(g.players[1])], [2, 0, ["BC01"]]);
  assert.equal(find(g, { card: "LEAD26" }).length, 0);
});

test("LEAD26 Calculating: 3 gained past its slots are kept or discarded as it likes", () => {
  const g = market();
  leads(g, 1, "LEAD26");
  give(g, 1, "BC09");
  holds(g, 1, "relic", "psionic");
  g.lead = card("aggression", 3);
  g.stack = [{ t: "endRound" }];
  g.seizes(1);
  pick(g, { card: "LEAD26" });
  assert.deepEqual(new Set(find(g, { kind: "discard" }).map((c) => c.kind === "discard" && c.resource)), new Set(["relic", "psionic", "fuel"]));
});

// All four

test("a clone and a saved board keep the Fated Leaders' state", () => {
  const g = creed("zeal", ["tycoon"], 1);
  g.trove!.seizing = { shown: "fuel", stack: ["relic"] };
  g.trove!.crates = [["fuel"], [], []];
  g.trove!.profit = true;
  g.players[0].guild.push(court("KC32"));
  const c = g.clone();
  c.trove!.creed!.side = "wisdom";
  c.trove!.seizing!.stack.pop();
  c.trove!.crates![0].pop();
  assert.deepEqual([g.trove!.creed!.side, g.trove!.seizing!.stack, g.trove!.crates![0]], ["zeal", ["relic"], ["fuel"]]);
  const back = load(blank(), save(g));
  assert.deepEqual(back.trove, g.trove);
  assert.equal(back.players[0].guild[0], g.players[0].guild[0]);
});

test("random games with all four end with every resource and action card accounted for", () => {
  for (let seed = 0; seed < 120; seed++) {
    const players = 2 + (seed % 4);
    const rng = mulberry32(seed);
    const g = new Game({ players, rng, leaders: true, artifacts: true, vaults: seed % 3 === 1, ...(seed % 5 === 2 && { politics: "random" }), ...(seed % 7 === 3 && { feature: "random" }) });
    g.trove!.offers.forEach((o, i) => (o.leaders = [ZEALOTS[(seed + i) % 4].id, i === 4 ? "LEAD01" : ZEALOTS[(seed + i) % 4].id]));
    if (players === 5) g.trove!.offers[4].leaders = ["LEAD01", "LEAD02"];
    const total = players === 2 || g.politics === "corrupt" ? null : 5;
    for (let d = g.decision(); d; d = g.decision()) {
      for (const r of RESOURCES) {
        const held = g.players.reduce((k, p) => k + [...p.slots, ...p.extra].filter((x) => x === r).length, 0);
        const kept = [...g.trove!.artifacts.flatMap((a) => a.resources), ...(g.trove!.crates ?? []).flat(), ...(g.turn?.spent ?? [])].filter((x) => x === r).length;
        assert.ok(g.supply[r] >= 0);
        // Jade Box's thief scraps, and Mythic keeps
        if (total && !g.players.some((p) => p.leader === "LEAD14")) assert.ok(g.supply[r] + held + kept <= total, `${r} in game ${seed}`);
      }
      g.apply(d.options[Math.floor(rng() * d.options.length)]);
    }
    const all = [...g.discard, ...g.faceup, ...g.players.flatMap((p) => p.hand), ...g.played.map((x) => x.card)].filter((x) => !x.mandate);
    assert.equal(all.length, g.cards().length);
    assert.equal(new Set(all.map((c) => (c.faithful ? `F${c.number}` : `${c.suit} ${c.number}`))).size, all.length);
  }
});

test("the log names a Faithful card by its side", () => {
  assert.deepEqual(
    ["1 reveals 5Wis", "1 reveals 2Zea", "1 reveals 3Agg"].map((l) => say(l, (s) => `P${s}`)),
    ["P1 reveals 5 wisdom", "P1 reveals 2 zeal", "P1 reveals 3 aggression"],
  );
});
