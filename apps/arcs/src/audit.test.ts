import assert from "node:assert/strict";
import { test } from "node:test";
import { RESOURCES, type Resource, SLOTS, TYPE } from "./map.ts";

process.env.KIT = "1";
process.env.HALLS = "1";
const { CADRE, Campaign, TWISTED } = await import("./campaign.ts");
const { VAULTS_COURT } = await import("./vaults.ts");
const { CAMPAIGN_CARDS } = await import("./fates.ts");
const { describe } = await import("./describe.ts");
const { AGENT, DICE, mulberry32 } = await import("./game.ts");

type G = InstanceType<typeof Campaign>;
type Kind<K> = Extract<import("./game.ts").Choice, { kind: K }>;
const HIT = DICE.skirmish.findIndex((f) => f.hit);
const card = (id: string) => VAULTS_COURT.find((c) => c.id === id) ?? CAMPAIGN_CARDS.get(id)!;
const PLANET = (r: Resource) => TYPE.findIndex((x, s) => x === r && SLOTS[s] > 1);
const CITY = (owner: number, damaged = false) => ({ owner, kind: "city" as const, damaged });

/** Seat 0 has `fate`, on a map with no ships or buildings, and nobody holds a card or a resource. */
function start(fate: string, era: 2 | 3) {
  const g = new Campaign({ players: 3, rng: mulberry32(7), first: 0, fates: ["F2", "F3", "F6"] });
  for (let d = g.decision()!; g.stack.at(-1)!.t !== "lead"; d = g.decision()!) g.apply(d.options[0]);
  g.era = era;
  g.fate[0] = fate;
  if (era === 2) g.secondSetup(0);
  else g.thirdSetup(0);
  for (let s = 0; s < 24; s++) {
    g.fresh[s].fill(0);
    g.damaged[s].fill(0);
    g.buildings[s] = g.buildings[s].map(() => null);
  }
  for (const p of g.players) {
    p.slots.fill(null);
    [p.guild, p.extra, p.outrage] = [[], [], []];
    p.captives.fill(0);
    for (const t of p.trophies) t.fill(0);
  }
  for (const m of g.markers) m.box = null;
  g.stack = [];
  return g;
}
const kinds = (g: G) => g.decision()!.options.map((c) => c.kind);
const pick = <K extends string>(g: G, kind: K, test: (c: Kind<K>) => boolean = () => true) => {
  const c = g.decision()!.options.find((c) => c.kind === kind && test(c as Kind<K>));
  assert.ok(c, `no ${kind} in ${[...new Set(kinds(g))]}`);
  g.apply(c);
};
function turn(g: G, seat: number) {
  g.stack = [{ t: "turn", seat, card: { suit: "aggression", number: 2, pips: 2 }, suit: "aggression", pips: 2, mode: "surpass" }];
  g.played = [{ seat: 0, card: { suit: "aggression", number: 2, pips: 2 }, up: true }];
  g.decision();
}
const council = (g: G) => g.court.findIndex((c) => c.card.kind === "council");
const total = (xs: number[]) => xs.reduce((x, k) => x + k, 0);

test("CO18 Prime Council: a Regent who ransacks it takes Regents' agents as Trophies, and Abduct captures them", () => {
  // "When Secured: If you're a Regent except the Councilor, return Regent agents from here instead of taking them as Captives."
  const g = start("F25", 3);
  g.regent = [true, true, true];
  g.court[council(g)].agents = [2, 0, 1];
  assert.equal(g.shielded(1, council(g), 0), false);
  g.take(1, council(g), "trophies");
  assert.deepEqual([g.players[1].trophies[0][AGENT], g.players[1].trophies[2][AGENT], total(g.players[1].captives)], [2, 1, 0]);
});

test("CO02 Council Seat with F1502 Oath of Peace: its player can't change the Policy to War", () => {
  // F1502: "You cannot change Imperial Policy to War"
  const g = start("F25", 2);
  g.grant(0, "F1502");
  g.govern = ["peace", "war", "escalation"] as never;
  assert.deepEqual(g.permits(0), ["peace", "escalation"]);
  assert.deepEqual(g.permits(1), ["peace", "war", "escalation"]);
  g.govern = ["war", "peace", "escalation"] as never;
  assert.ok(g.permits(0).includes("war" as never));
});

test("CO13 Imperial Celebration: a Regent the Judge's Chosen beats in a tied Edenguard scores their city bonus", () => {
  // "In scoring, Regents who get second place in an ambition score their city Power bonus if a Regent got first place."
  const gained = (regime: "peace" | null) => {
    const g = start("F25", 3);
    g.regent = [true, true, true];
    g.regime = regime;
    g.chosen = 1;
    g.markers[0].box = "edenguard";
    g.fresh[PLANET("fuel")][2] = 1;
    g.fresh[PLANET("material")][1] = 1;
    assert.deepEqual([g.edenguard(0), g.edenguard(1), g.edenguard(2)], [0, 1, 1]);
    g.players[2].cities = 0;
    const [bonus, before] = [g.bonus(g.players[2]), g.players[2].power];
    assert.ok(bonus > 0);
    g.endChapter();
    return [g.players[2].power - before, bonus];
  };
  const [plain] = gained(null);
  const [celebrated, bonus] = gained("peace");
  assert.equal(celebrated - plain, bonus);
});

test("BO01 the Boss's Act II objective: Tyrant counts Weapon icons even when nobody places", () => {
  // The user: "A declared ambition that nobody qualifies for is still declared, and it still scores"
  const g = start("F28", 2);
  g.objective[0] = 20;
  g.players[0].slots[0] = "weapon";
  g.score("tyrant");
  assert.equal(g.objective[0], 20, "nobody declared it");
  g.markers[0].box = "tyrant";
  g.score("tyrant");
  assert.equal(g.objective[0], 19);
});

test("BO10 The Mighty Do What They Will with F425 Guild Supremacy: a Weapon card counts twice for Tyrant", () => {
  // F425: "When scoring, Guild cards count twice."
  const g = start("F28", 3);
  g.laws.push("F425");
  g.players[1].guild = [card("KC13")];
  assert.equal(g.count("tyrant", 1), 1);
  g.scoring = true;
  assert.equal(g.count("tyrant", 1), 2);
});

test("KC17 Psionic Auditor: a player with two Fates' copies gains 1 for each", () => {
  const g = start("F27", 2);
  g.players[1].guild = [card("KC17"), card("KC17")];
  g.stack = [{ t: "endChapter" }];
  g.declares(1, "keeper");
  assert.deepEqual(kinds(g), ["stop", "use"]);
  pick(g, "use");
  pick(g, "use");
  assert.equal(g.owned(1, "psionic"), 2);
  assert.notEqual(g.stack.at(-1)?.t, "when");
});

test("SP02 Comms Jamming: passing the initiative with Dance Caller offers both", () => {
  const g = start("F29", 2);
  g.initiative = 0;
  g.passes = 0;
  g.players[0].guild = [card("SO02")];
  g.players.forEach((p, i) => (p.hand = [{ suit: "aggression", number: 2 + i, pips: 2 }]));
  g.stack = [{ t: "endChapter" }];
  g.yields(true);
  pick(g, "jam");
  assert.ok(g.jammed && kinds(g).includes("dance"));
});

test("SP02 Comms Jamming: a Ransack can't secure the Council, and Council Insiders can't influence it", () => {
  // "This round, players cannot influence or secure the Imperial Council"
  for (const jammed of [false, true]) {
    const g = start("F29", 2);
    g.session = true;
    g.jammed = jammed;
    g.regent = [false, false, false];
    for (const c of g.court) c.agents.fill(0);
    g.court[council(g)].agents[2] = 1;
    const out = g.options({ t: "ransack", seat: 1, victim: 2 }) ?? [];
    assert.equal(
      out.some((c) => c.kind === "ransack" && c.card === council(g)),
      !jammed,
    );
    assert.equal(!!g.options({ t: "insiders", seat: 1 }), !jammed);
  }
});

test("HE11 The Warrior with L05 Hidden Harbors: the ship is fresh where a Rival controls", () => {
  // L05: "You always build ships fresh."
  const g = start("F31", 3);
  g.buildings[1][0] = { owner: 1, kind: "starport", damaged: false };
  g.fresh[1][2] = 3;
  g.players[1].lore = [...g.players[1].lore, "L05"];
  g.stack = [{ t: "heed", seat: 1, card: "HE11", done: [] }];
  g.apply({ kind: "build", system: 1, piece: "ship" });
  assert.deepEqual([g.fresh[1][1], g.damaged[1][1]], [1, 0]);
});

test("HE10 The Monarch with F1618 Feudal Courts: an empty card it influences may take a Court token", () => {
  // F1618: "When you influence an empty card in the Court except the Imperial Council, you may also place the Court token…"
  const g = start("F31", 3);
  g.laws.push("F1618");
  const s = PLANET("material");
  g.buildings[s][0] = CITY(1);
  g.seats[Math.floor(s / 4)] = [s, 0];
  assert.equal(g.tokens(1).length, 1);
  for (const c of g.court) c.agents.fill(0);
  g.players[1].agents = 9;
  g.stack = [{ t: "endChapter" }, { t: "heed", seat: 1, card: "HE10", done: [] }];
  pick(g, "heed");
  pick(g, "court");
  assert.equal(g.courts.length, 1);
  assert.notEqual(g.courts[0].card.kind, "council");
  assert.ok(!g.stack.some((t) => t.t === "court") || !g.options(g.stack.at(-1)!)?.some((c) => c.kind === "court"));
});

test("SP07 Whisperers with SP08 Finder: declaring Tyrant lets their player pick which works first", () => {
  // Rule 22.1.2: the player taking their turn picks the order.
  const board = () => {
    const g = start("F29", 2);
    g.players[1].guild = [card("SP07"), card("SP08")];
    g.courtDeck = [card("BC16"), card("BC13")];
    g.stack = [{ t: "endChapter" }];
    g.declares(1, "tyrant");
    return g;
  };
  const ids = (g: G) => g.players[1].guild.map((c) => c.id).toSorted();
  const finder = board();
  assert.deepEqual(
    finder.decision()!.options.map((c) => describe(finder, 1, c)),
    ["Use nothing", "Bury Whisperers", "Secure the bottom Guild card with Finder"],
  );
  pick(finder, "use", (c) => c.card === "SP08");
  finder.decision();
  assert.deepEqual([ids(finder), finder.courtDeck.at(-1)!.id], [["BC13", "SP08"], "SP07"]);
  const buried = board();
  pick(buried, "use", (c) => c.card === "SP07");
  pick(buried, "use", (c) => c.card === "SP08");
  buried.decision();
  assert.deepEqual(ids(buried), ["SP07", "SP08"]);
  const neither = board();
  pick(neither, "stop");
  neither.decision();
  assert.deepEqual([ids(neither), neither.courtDeck.at(-1)!.id], [["SP08"], "SP07"]);
});

/** The Radical in seat 0 with one Cadre, at a Material planet. */
function radical(era: 2 | 3) {
  const g = start("F26", era);
  g.cadres = RESOURCES.map(() => ({ at: null, worn: 0, by: null }));
  g.cadres[0].at = PLANET("material");
  g.regent.fill(false);
  return g;
}
const battle = (g: G, seat: number, hits: number) => {
  turn(g, seat);
  g.die = () => HIT;
  pick(g, "battle", (c) => c.defender === g.F && !c.assault && c.skirmish === hits && !c.raid);
};

test("RA13 Growing Discontent with RA22 Freestate Ambitions: a supply that scoring refilled isn't empty in cleanup", () => {
  // Rules FAQ: "after scoring" effects come before cleanup.
  for (const won of [false, true]) {
    const g = radical(3);
    const s = PLANET("material");
    g.buildings[s][0] = CITY(1);
    g.neutral = { tycoon: 0, tyrant: 0, warlord: 0, keeper: 0, empath: 0 };
    g.discontent = [];
    g.pledge("tycoon", "material");
    g.supply.material = 0;
    if (won) g.markers[0].box = "tycoon";
    if (won) g.players[1].slots = ["fuel", "fuel", "fuel", null, null, null];
    g.endChapter();
    if (!won && kinds(g).includes("unpledge")) pick(g, "unpledge");
    g.decision();
    assert.equal(g.supply.material, 1);
    assert.ok(!g.decision()?.options.some((c) => c.kind === "liberate"));
  }
});

test("RA14 Guild Revanchism: the Cadre counts when the city falls, though the same battle destroys it", () => {
  // "If a Regent provokes Outrage by destroying Free cities on a planet with a Cadre, they do not discard matching Guild cards."
  const g = radical(2);
  const s = PLANET("material");
  g.regent[1] = true;
  g.cadres[0].worn = 2;
  g.players[1].guild = [card("KC04")];
  g.buildings[s][0] = CITY(g.F, true);
  g.fresh[s][1] = 3;
  battle(g, 1, 3);
  pick(g, "hit", (c) => c.target === "damaged city");
  while (g.decision()?.options.some((c) => c.kind === "hit")) pick(g, "hit");
  assert.deepEqual([g.cadres[0].at, g.players[1].guild.length, g.players[1].outrage], [null, 1, ["material"]]);
});

test("RA02 Free Cadres: a Cadre Trophy can be given, taken, spent and returned", () => {
  const g = radical(2);
  g.cadres[0] = { at: null, worn: 0, by: 1 };
  assert.deepEqual(g.taken(1), [{ owner: g.F, k: CADRE, n: 1 }]);
  g.hand(1, 2, "trophy", g.F, CADRE);
  assert.deepEqual([g.taken(1), g.cadres[0].by, g.count("warlord", 2)], [[], 2, 1]);
  g.relinquish(2, g.F, CADRE);
  assert.deepEqual([g.taken(2), g.cadres[0].by], [[], null]);
});

test("RA02 Free Cadres: a lone Cadre is no Free building, so a Member may attack it and keeps their title", () => {
  // Rule 23.1.2, Building: "Cities and starports."
  const s = PLANET("material");
  for (const building of [false, true]) {
    const g = radical(2);
    g.members = [false, true, false];
    g.fresh[s][1] = 1;
    if (building) g.buildings[s][0] = CITY(g.F);
    battle(g, 1, 1);
    while (g.battle && g.decision()) g.apply(g.decision()!.options[0]);
    assert.equal(g.members[1], !building);
    g.players[1].lore = [...g.players[1].lore, "F204"];
    turn(g, 1);
    assert.equal(
      g.decision()!.options.some((c) => c.kind === "battle" && c.defender === g.F),
      !building,
    );
  }
});

test("RA05 Free States Revolt: a city at the Twisted Passage gives Psionic, and a gate city any of its cluster's types", () => {
  // F2205: "Cities in the Twisted Passage are Psionic."
  const g = radical(2);
  g.buildings[TWISTED] = [CITY(1)];
  g.stack = [{ t: "endChapter" }, { t: "song", seat: 1 }];
  g.apply({ kind: "liberate", system: TWISTED, slot: 0 });
  pick(g, "gain", (c) => c.resource === "psionic");
  assert.equal(g.owned(1, "psionic"), 1);
  const h = radical(2);
  h.buildings[0] = [CITY(1)];
  h.gateTypes = () => ["material", "fuel"];
  h.stack = [{ t: "endChapter" }, { t: "song", seat: 1 }];
  h.apply({ kind: "liberate", system: 0, slot: 0 });
  while (h.decision()!.options.some((c) => c.kind === "gain" || c.kind === "arrange")) {
    const { options } = h.decision()!;
    const next = options.find((c) => c.kind === "gain" && !h.owned(1, c.resource));
    h.apply(next ?? options.find((c) => c.kind === "stop") ?? options[0]);
  }
  assert.deepEqual([h.owned(1, "material"), h.owned(1, "fuel")], [1, 1]);
});

test("F1602 Claims of Nobility: its Crisis places the Seat in an Empire-controlled system the First Regent holds", () => {
  // F1602: "Crisis: The player holding this card must take the Claim Fief action." and "place a Seat token above a Loyal city you control in a cluster with no Seat."
  // 14.1.3: "The First Regent controls all Empire-controlled systems for the purpose of ambitions, objectives, and events"
  const g = start("F16", 2);
  g.regent = [true, true, false];
  g.first = 0;
  const s = PLANET("fuel");
  g.buildings[s][0] = CITY(0);
  SHIP(g, s, g.E, 1);
  g.turn = null;
  assert.ok(g.knows(0, "F1602") && g.holds(s, 0) && !g.controls(s, 0));
  assert.ok(g.fiefs(0, true).some((c) => c.kind === "fief" && c.system === s));
  assert.ok(!g.fiefs(0).some((c) => c.kind === "fief" && c.system === s));
});

test("F1613 Feast Day: the replaced city keeps its Seat, and the Fief keeps its Court token", () => {
  // F1613: "You may replace 1 Rival city that has a Seat token with a Loyal city, keeping its Seat."
  // F1612 errata (RULINGS.md): a Court token returns when its Seat returns. This Seat stays.
  const g = start("F16", 3);
  const s = PLANET("fuel");
  const c = Math.floor(s / 4);
  g.buildings[s][0] = CITY(0);
  g.seats = Array(6).fill(null);
  g.seats[c] = [s, 0];
  const i = g.court.findIndex((x) => x.card.kind !== "council");
  g.courts = [{ card: g.court[i].card, fief: c }];
  g.stack = [{ t: "feast", seat: 1 }];
  g.apply({ kind: "feast", cluster: c });
  assert.deepEqual([g.seats[c], g.lord(c), g.courts], [[s, 0], 1, [{ card: g.court[i].card, fief: c }]]);
});

test("F1209 Rumors Spread: its Crisis returns the agents on a Rumor that was already face up", () => {
  // F1209: "In the rolled cluster, flip all Rumor tokens face up and return all agents on them. If this flipped any Rumors, discard this card."
  const g = start("F12", 3);
  const system = PLANET("fuel");
  g.rumors = [{ system, says: "false", up: true, agents: [0, 1, 0] }];
  const r = g.rumors[0];
  const agents = g.players[1].agents--;
  g.rolled = { ...g.rolled, cluster: Math.floor(system / 4) };
  const spread = card("F1209");
  g.court[1] = { card: spread, agents: [0, 0, 0] };
  g.crisis(spread);
  assert.deepEqual([r.agents[1], g.players[1].agents, g.courtDiscard.includes(spread)], [0, agents, false]);
});

test("F1619 Lords Gain Power: its influence on an empty card may place another Fief's Court token", () => {
  // F1619: "the Fief's Lord may influence or secure that card."
  // F1618: "When you influence an empty card in the Court except the Imperial Council, you may also place the Court token from the supply for a Fief where you are a Lord or Vassal."
  const g = start("F16", 3);
  const [a, b] = [PLANET("fuel"), PLANET("material")];
  assert.notEqual(Math.floor(a / 4), Math.floor(b / 4));
  g.seats = Array(6).fill(null);
  for (const s of [a, b]) {
    g.buildings[s][0] = CITY(0);
    g.seats[Math.floor(s / 4)] = [s, 0];
  }
  const i = g.court.findIndex((x) => x.card.kind !== "council");
  g.court[i].agents.fill(0);
  g.courts = [{ card: g.court[i].card, fief: Math.floor(a / 4) }];
  g.stack = [{ t: "fealty", seat: 0, card: g.court[i].card }];
  g.apply({ kind: "influence", card: i });
  assert.deepEqual(g.decision()!.options, [{ kind: "stop" }, { kind: "court", fief: Math.floor(b / 4) }]);
});

test("F2303 Conspiracies: securing Passage Storms refills nothing, so no Guild card goes in for a Conspiracy", () => {
  // F2303: "When you secure a card, you may refill the Court with a Guild card you have to place a Conspiracy"
  // F2206: "This card remains in the Court."
  for (const id of ["BC13", "F2206"]) {
    const g = start("F23", 3);
    g.fate[1] = "F22";
    g.thirdSetup(1);
    g.players[0].guild = [card("BC01")];
    g.court[1] = { card: card(id), agents: [1, 0, 0] };
    g.players[0].agents--;
    turn(g, 0);
    g.take(0, 1, "captives");
    const asked: string[] = [];
    for (let d = g.decision(); d && g.stack.at(-1)!.t !== "act"; d = g.decision()) {
      asked.push(g.stack.at(-1)!.t);
      g.apply(d.options.find((c) => c.kind === "stop") ?? d.options[0]);
    }
    assert.equal(asked.includes("scheme"), id === "BC13", id);
  }
});

test("F1802 Vow of Survival with Tax Riots: a Tyrant win loses second place's Power", () => {
  // F1802: "In scoring, when you win any ambition, you only gain Power for second place."
  // RA07: "Tyrant scores negative Power for its ambition markers."
  // judge 195: "Vow picks which marker value pays out (second place). Tax Riots sets that value's sign (negative)."
  const g = start("F18", 3);
  assert.ok(g.knows(0, "F1802"));
  g.court[1] = { card: card("RA07"), agents: [0, 0, 0] };
  g.markers[0].box = "tyrant";
  const { second } = g.markers[0];
  g.players[0].captives[1] = 2;
  g.buildings[PLANET("fuel")][0] = CITY(0);
  const before = g.players[0].power;
  g.score("tyrant");
  assert.equal(g.players[0].power, before - second);
});

test("F1402 Witnesses and F908 Pilgrims: a token alone makes its player no defender", () => {
  // 13.5.1: "These tokens cannot be harmed unless they say otherwise." 13.4: harm "means choosing as defender in battle"
  // judge 204: "That leaves no legal defender, so the battle can't be taken."
  for (const fate of ["F14", "F9"]) {
    const g = start(fate, 2);
    outlaws(g);
    const s = PLANET("fuel");
    if (fate === "F14") g.witnesses = [s];
    else g.pilgrims = [s];
    assert.ok(g.present(s, 0), fate);
    SHIP(g, s, 1, 2);
    const battles = () => options(g, 1, "battle").some((c) => c.kind === "battle" && c.system === s && c.defender === 0);
    assert.ok(!battles(), fate);
    SHIP(g, s, 0, 1);
    assert.ok(battles(), fate);
  }
  // F1803: "Bunkers are Loyal pieces" and are harmed like buildings, so a lone Bunker still defends (RULINGS.md)
  const g = start("F18", 3);
  outlaws(g);
  g.bunkers = [PLANET("fuel")];
  g.worn = [0];
  SHIP(g, PLANET("fuel"), 1, 2);
  assert.ok(options(g, 1, "battle").some((c) => c.kind === "battle" && c.defender === 0));
});

test("F1801B Survivalist's Act III objective: Material and Fuel in Captives count as Captives", () => {
  // F1801B: "advance 1 for each Captive you have or for each Bunker on the map, whichever is lower."
  // F2001 FAQ: "Your resources in your Captives box are still Captives"
  const g = start("F18", 3);
  g.players[0].captives = g.players[0].captives.map(() => 0);
  g.hosts = [];
  g.bunkers = [PLANET("fuel"), PLANET("material")];
  g.worn = [0, 0];
  g.cells[0] = ["material", "fuel"];
  assert.equal(g.objectiveCard(0)!.won!.advance(g, 0, "tyrant", 0), 2);
});

test("RA18 Ensure Freestate Hegemony: a Rival who wins Edenguard stops it", () => {
  // F2004 calls Edenguard "a new ambition".
  const g = radical(3);
  g.markers[0].box = "edenguard";
  assert.equal(g.grand(0)[0], true);
  g.fresh[PLANET("fuel")][1] = 1;
  assert.equal(g.grand(0)[0], false);
});

const SHIP = (g: G, s: number, owner: number, fresh = 1, damaged = 0) => {
  g.fresh[s][owner] += fresh;
  g.damaged[s][owner] += damaged;
};
const options = (g: G, seat: number, action: Parameters<G["actions"]>[1][number]) => {
  g.turn = { seat, suit: "aggression", pips: 2, mode: "surpass", prelude: false, weapon: false, taxed: [], built: [], spent: [], preludes: 0, secured: [], fenced: 0, summoned: false };
  return g.actions(seat, [action]);
};
const outlaws = (g: G) => g.regent.fill(false);

test("F1803 Building Bunkers: a Bunker alone is a Loyal piece, to attack and to build beside", () => {
  // F1803: "Bunkers are Loyal pieces", and rule 7.2.1 builds "in a system with any Loyal pieces".
  const g = start("F18", 3);
  outlaws(g);
  const s = PLANET("fuel");
  g.bunkers = [s];
  assert.ok(g.present(s, 0));
  assert.ok(options(g, 0, "build").some((c) => c.kind === "build" && c.system === s));
  SHIP(g, s, 1, 2);
  assert.ok(options(g, 1, "battle").some((c) => c.kind === "battle" && c.system === s && c.defender === 0));
});

test("F2205 The Twisted Passage: Mass Uprising and Peace Dividends place a Passage gate's ships there", () => {
  const g = start("F22", 3);
  g.passages = [0];
  g.blocked[0] = true;
  assert.equal(g.spot(0), TWISTED);
  g.blocked[4] = true;
  assert.equal(g.spot(4), null);
  g.players[0].ships = 1;
  g.land(0, [TWISTED, TWISTED, 5]);
  const t = g.stack.at(-1)!;
  assert.deepEqual(g.options(t), [
    { kind: "land", system: TWISTED },
    { kind: "land", system: 5 },
  ]);
});

test("F2203 Breaking Gates & Placing Passages: the ships end their Catapult move", () => {
  // F2203: "The ships end their Catapult move."
  const g = start("F22", 3);
  const s = 9;
  g.buildings[s][0] = { owner: 0, kind: "starport", damaged: false };
  SHIP(g, s, 0, 2);
  turn(g, 0);
  g.act(0, { kind: "move", from: s, to: 8, fresh: 2, damaged: 0 }, false);
  assert.ok(g.passages.includes(8));
  assert.ok(!g.stack.some((t) => t.t === "catapult"));
});

test("F2203 Breaking Gates with F1402 Witnesses: a Witness moved along goes to the Twisted Passage too", () => {
  const g = start("F22", 3);
  const s = 9;
  g.players[0].lore.push("F1402");
  g.buildings[s][0] = { owner: 0, kind: "starport", damaged: false };
  SHIP(g, s, 0, 2);
  g.witnesses = [s];
  turn(g, 0);
  g.act(0, { kind: "move", from: s, to: 8, fresh: 2, damaged: 0 }, false);
  assert.ok(!g.stack.some((t) => t.t === "catapult"));
  assert.equal(g.stack.at(-1)!.t, "tag");
  g.apply({ kind: "tag", k: 1 });
  assert.deepEqual(g.witnesses, [TWISTED]);
});

test("RA08 Starport Strikes: fresh Rival ships in the Twisted Passage stay fresh", () => {
  // F2205: "Players cannot harm Rivals in the Twisted Passage."
  const g = start("F22", 3);
  for (const s of [TWISTED, 9]) {
    g.buildings[s][0] = { owner: 1, kind: "starport", damaged: false };
    SHIP(g, s, 1);
  }
  g.secured(0, card("RA08"), 1);
  while (g.stack.length && g.stack.at(-1)!.t !== "endChapter" && g.damaged[9][1] === 0) g.stack.pop();
  assert.deepEqual([g.damaged[9][1], g.damaged[TWISTED][1]], [1, 0]);
});

test("F506 Golem Actions: the Warrior reaches the Twisted Passage, but not with a Rival's or a Regent's Imperial ships damaged there", () => {
  const g = start("F22", 3);
  outlaws(g);
  SHIP(g, TWISTED, 0, 0, 1);
  SHIP(g, TWISTED, g.E, 0, 1);
  assert.deepEqual(g.smites(0, TWISTED), [0, g.E]);
  // "Destroy all damaged ships", so one it can't harm blocks it, as with Freedom Fighters (LederCards/cards#102)
  SHIP(g, TWISTED, 1, 0, 1);
  assert.deepEqual(g.smites(0, TWISTED), []);
  g.damaged[TWISTED][1]--;
  g.regent[0] = true;
  assert.deepEqual(g.smites(0, TWISTED), []);
});

test("L02 Galactic Rifles: not into or out of the Twisted Passage", () => {
  const g = start("F22", 3);
  outlaws(g);
  g.players[0].lore.push("L02");
  SHIP(g, TWISTED, 0);
  for (const s of g.adj[TWISTED]) SHIP(g, s, 1);
  assert.ok(!options(g, 0, "battle").some((c) => c.kind === "rifles" && (c.system === TWISTED || c.target === TWISTED)));
});

test("F1103B Breaking Worlds: Break World at a planet with no building still sets off Empathy for All", () => {
  // F1103B FAQ: "Does taking this action at all trigger Empathy for All? Yes! Even if you do not end up controlling the planet and thus breaking it."
  // F1409: "When a player harms anything at a planet that matches a resource they have, they Provoke Outrage of that planet type."
  const g = start("F11", 2);
  outlaws(g);
  const s = PLANET("fuel");
  g.players[0].lore = ["F1103", "F1104"];
  g.laws.push("F1409");
  g.hammer = s;
  g.players[0].slots[0] = "fuel";
  SHIP(g, s, 0, 1);
  SHIP(g, s, 1, 3);
  turn(g, 0);
  pick(g, "breakWorld", () => true);
  assert.deepEqual(g.players[0].outrage, ["fuel"]);
});

test("F1103B Breaking Worlds: the Truce Law and the Armistice block Break World", () => {
  // FAQ: "Do the Imperial Truce Law and Armistice block this? Yes."
  const g = start("F11", 3);
  const s = PLANET("fuel");
  g.hammer = s;
  if (!g.knows(0, "F1104")) g.players[0].lore.push("F1104");
  g.buildings[s][0] = CITY(1);
  g.regent = [true, true, false];
  const breaks = () => options(g, 0, "battle").some((c) => c.kind === "breakWorld");
  assert.ok(breaks());
  SHIP(g, s, g.E);
  assert.ok(!breaks());
  g.regent[1] = false;
  assert.ok(breaks());
});

test("F1805 Captive Release: the First Regent controls an Empire-controlled system", () => {
  // Rule 14.1.3: the First Regent controls every Empire-controlled system for events.
  const g = start("F18", 3);
  const s = PLANET("fuel");
  g.first = 1;
  g.regent[1] = true;
  SHIP(g, s, g.E);
  assert.ok(g.holds(s, 1) && !g.controls(s, 1));
});

test("F1610 Feudal Law: a Vassal who destroys the Seat's city Provokes Outrage of all the Fief's types", () => {
  // FAQ on Feudal Law: it counts "even if no hits are dealt", so choosing the Lord as defender sets it off.
  const g = start("F16", 3);
  outlaws(g);
  g.laws = g.laws.includes("F1610") ? g.laws : [...g.laws, "F1610"];
  g.buildings[1][0] = CITY(0, true);
  g.buildings[2][0] = CITY(1);
  g.buildings[3][0] = CITY(2);
  g.seats[0] = [1, 0];
  assert.deepEqual([g.lord(0), g.vassal(1, 0)], [0, true]);
  SHIP(g, 1, 1, 4);
  turn(g, 1);
  g.die = () => HIT;
  pick(g, "battle", (c) => c.system === 1 && c.defender === 0 && !c.assault && !c.raid && c.skirmish === 4);
  while (g.battle && !g.battle.razed.length && g.decision()!.options.some((c) => c.kind === "hit")) pick(g, "hit");
  g.decision();
  assert.equal(g.buildings[1][0], null);
  assert.deepEqual([...g.players[1].outrage].sort(), [TYPE[1]!, TYPE[2]!, TYPE[3]!].filter((r, i, all) => all.indexOf(r) === i).sort());
});

test("F1612 Warden's Levy: its ships take the hits on Imperial ships that attack with the Warden", () => {
  const g = start("F16", 3);
  if (!g.knows(0, "F1612")) g.players[0].lore.push("F1612");
  g.levy[1] = 1;
  SHIP(g, 1, g.E);
  g.battle = { attacker: 0, defender: 1, system: 1, roll: { hit: 0, self: 0, building: 0, key: 0, intercept: 0 }, razed: [], fresh: true, assaults: 0, assault: null, imperial: true };
  g.hit(1, 0, "imperial", 1);
  assert.deepEqual([g.scarred[1], g.fresh[1][g.E]], [1, 1]);
});

test("F1411 Reconcile with the Outraged: anyone may Forgive, and any caller may force it with a Psionic", () => {
  // F1411: "the player who called the Summit may Forgive a Rival without their consent by giving a Psionic to that Rival."
  const g = start("F14", 3);
  g.players[2].outrage = ["fuel"];
  assert.ok(g.deals(2, 1).some((d) => d.a === "forgive"));
  g.players[1].slots[0] = "psionic";
  g.stack = [{ t: "order", seat: 1, left: false, revived: false }];
  assert.ok(g.options(g.stack[0])!.some((c) => c.kind === "absolve" && c.from === 2 && c.r === "fuel"));
});

test("F1511 Peace Accords: anyone who controls 2 systems Brokers Peace alone, and a returned Favor stands in for consent", () => {
  // FAQ: "If I control two systems in a cluster, do I need the consent of other players to Broker Peace? Nope!"
  const g = start("F15", 3);
  outlaws(g);
  g.peace = Array(6).fill(false);
  SHIP(g, 1, 1);
  SHIP(g, 2, 2);
  const talks = { t: "talks", seat: 1, caller: 0, passes: 0, made: [0, 0, 0], had: [0, 0, 0] } as const;
  const brokers = () => g.options({ ...talks, made: [0, 0, 0], had: [0, 0, 0] })!.filter((c) => c.kind === "broker");
  assert.deepEqual(brokers(), []);
  g.favors[1][2] = 1;
  assert.deepEqual(brokers(), [{ kind: "broker", cluster: 0, favors: [2] }]);
  SHIP(g, 3, 1);
  assert.deepEqual(brokers(), [{ kind: "broker", cluster: 0, favors: [] }]);
  g.stack = [{ ...talks, made: [0, 0, 0], had: [0, 0, 0] }];
  pick(g, "broker");
  assert.deepEqual([g.peace[0], g.favors[1][2]], [true, 1]);
});

test("F1203 Pirate Fleet: raid dice the ordinary rule allows take anything", () => {
  // FAQ: the limit binds "if you use Pirate Fleet"; rule 7.7.1.3.1 already allows raid dice against a player with no buildings.
  const roll = (built: boolean) => {
    const g = start("F12", 3);
    outlaws(g);
    const s = PLANET("fuel");
    g.players[0].guild.push(card("F1203"));
    SHIP(g, s, 0, 3);
    SHIP(g, s, 1, 0, 1);
    if (built) g.buildings[PLANET("relic")][0] = CITY(1);
    turn(g, 0);
    pick(g, "battle", (c) => c.system === s && c.defender === 1 && c.raid === 3 && !c.assault && !c.skirmish);
    return g.battle?.fleet;
  };
  assert.deepEqual([roll(false), roll(true)], [false, true]);
});

test("F1203 Pirate Fleet: damaged Imperial ships that defend with a Regent count toward its steals", () => {
  // F1203: "If you do this, you can only steal resources, max 1 per damaged defending ship."
  // 14.3.3: "When a Regent defends in battle, they must add Imperial ships in the battle system to their defending ships."
  const g = start("F12", 3);
  outlaws(g);
  g.regent[1] = true;
  g.first = 1;
  const s = PLANET("fuel");
  g.players[0].guild.push(card("F1203"));
  g.buildings[PLANET("relic")][0] = CITY(1);
  g.players[1].slots[0] = "fuel";
  SHIP(g, s, 0, 3);
  SHIP(g, s, 1, 1);
  SHIP(g, s, g.E, 0, 2);
  turn(g, 0);
  pick(g, "battle", (c) => c.system === s && c.defender === 1 && c.raid === 3 && !c.assault && !c.skirmish);
  assert.deepEqual([g.battle!.fleet, g.battle!.guard], [true, true]);
  assert.ok(g.options({ t: "raid", keys: 6 })?.some((c) => c.kind === "steal"));
});

test("F1306 Harvest: with the type's supply empty, it still destroys the Blight", () => {
  // Rule 23.1.12: a gain from an empty supply gives nothing.
  const g = start("F13", 3);
  outlaws(g);
  const s = PLANET("weapon");
  g.players[0].guild.push(card("F1306"));
  SHIP(g, s, 0);
  SHIP(g, s, g.B, 0, 1);
  g.supply.weapon = 0;
  turn(g, 0);
  const c = g.actions(0, ["tax"]).find((c) => c.kind === "harvest" && c.system === s)!;
  assert.ok(c);
  g.act(0, c, false);
  assert.deepEqual([g.damaged[s][g.B], g.owned(0, "weapon")], [0, 0]);
});

test("F1211 Rumors of the Haven: one agent a battle, however much a Rival steals", () => {
  // F1211: "If a Rival steals anything from the Pirate in battle", once
  const g = start("F12", 3);
  g.rumors = [1, 2, 3].map((system) => ({ system, says: "cluster" as const, up: false, agents: [0, 0, 0] }));
  g.battle = { attacker: 1, defender: 0, system: 1, roll: { hit: 0, self: 0, building: 0, key: 0, intercept: 0 }, razed: [], fresh: true, assaults: 0, assault: null };
  g.stack = [];
  g.rumored(1, 0);
  g.rumored(1, 0);
  assert.equal(g.stack.filter((t) => t.t === "rumor").length, 1);
});

test("F1402 Witnesses: one Move takes any number of them from a system", () => {
  const g = start("F14", 3);
  outlaws(g);
  const s = PLANET("weapon");
  g.witnesses = [s, s];
  SHIP(g, s, 0);
  if (!g.knows(0, "F1402")) g.players[0].lore.push("F1402");
  const moves = options(g, 0, "move").filter((c) => c.kind === "witness");
  const to = g.adj[s][0];
  assert.deepEqual(
    moves.filter((c) => c.to === to).map((c) => c.k),
    [2, 1],
  );
  g.act(0, { kind: "witness", from: s, to, k: 2 }, false);
  assert.deepEqual(g.witnesses, [to, to]);
});

test("BC14 Court Enforcers: Abduct counts every Rival agent, those it can't capture included", () => {
  const g = start("F2", 3);
  g.regent = [true, true, false];
  g.session = true;
  g.players[0].guild.push(card("F708") ?? card("BC14"));
  g.players[0].slots = ["weapon", "weapon", null, null, null, null];
  const i = council(g);
  g.court[i].agents = [0, 3, 1];
  assert.ok(!options(g, 0, "battle").some((c) => c.kind === "abduct" && c.card === i));
});

test("F521 Consume Sentience: a player who scraps their last Guild card owes nothing from the Court", () => {
  const g = start("F5", 3);
  g.players[0].guild = [card("F302")];
  g.court[0].agents[1] = 1;
  const court = g.court.length;
  g.stack = [{ t: "endChapter" }, { t: "sate", seat: 0, n: 3 }];
  g.apply({ kind: "sate", card: 0 });
  assert.deepEqual([g.players[0].guild.length, g.court.length, g.stack.at(-1)!.t], [0, court, "endChapter"]);
});

test("BC04 Admin Union: an Event card isn't an Administration card", () => {
  const g = start("F2", 3);
  g.players[0].guild.push(card("BC04") ?? card("F210"));
  options(g, 0, "tax");
  const unions = () => g.preludes(0).filter((c) => c.kind === "prelude" && c.target !== undefined).length;
  g.played = [{ seat: 1, card: { suit: "administration", number: 3, pips: 3 }, up: true }];
  const lawful = unions();
  g.played = [{ seat: 1, card: { suit: "administration", number: -1, pips: 0, event: true }, up: true }];
  assert.ok(lawful > unions());
});

test("F706 Rogue Admirals: the First Regent takes a Regent's ships lost to the Empire too", () => {
  // the designer on GitHub (LederCards/cards#106), on rule 14.4.1.1: "Yeah, I will errata this to cover cases for Rogue Admirals, etc."
  const g = start("F2", 3);
  g.first = 1;
  g.regent = [true, true, false];
  const s = 1;
  const trophies = () => total(g.players[1].trophies.flat());
  SHIP(g, s, 0, 0, 1);
  g.hit(s, 0, "damaged", g.E);
  assert.equal(trophies(), 1);
  SHIP(g, s, 2, 0, 1);
  g.hit(s, 2, "damaged", g.E);
  assert.equal(trophies(), 2);
});

test("F706 Rogue Admirals: a Regent may choose the Empire outside battle too", () => {
  // "You ignore the Empire's Presence, Movement, and Truce Laws."
  const g = start("F2", 3);
  g.regent = [true, true, false];
  const s = 1;
  SHIP(g, s, g.E, 1, 1);
  assert.ok(!g.targets(0, s).includes(g.E) && !g.smites(0, s).includes(g.E));
  g.players[0].guild.push(card("F706"));
  assert.ok(g.targets(0, s).includes(g.E) && g.smites(0, s).includes(g.E));
});

/** Seats 0 and 1 are Regents, and 0 has Rogue Admirals, 2 ships and the lead in system 1. Seat 1 has a ship there, and the Empire 2 fresh ships and 1 damaged. */
function rogues() {
  const g = start("F2", 3);
  g.regent = [true, true, false];
  g.first = 1;
  g.players[0].guild.push(card("F706"));
  SHIP(g, 1, 0, 2);
  SHIP(g, 1, 1, 1);
  SHIP(g, 1, g.E, 2, 1);
  turn(g, 0);
  return g;
}
const at = (c: Kind<"battle">, defender: number, escort?: [number, number]) => c.system === 1 && c.defender === defender && JSON.stringify(c.escort) === JSON.stringify(escort);

test("F706 Rogue Admirals: against a Regent, any number of the Imperial ships attack", () => {
  // FAQ: "The attacker can add any number of Imperial ships in the system to their attacking ships. Remaining Imperial ships are defending ships."
  const g = rogues();
  const battles = g.decision()!.options.filter((c) => c.kind === "battle");
  const most = (defender: number, escort?: [number, number]) => Math.max(...battles.filter((c) => at(c, defender, escort)).map((c) => c.assault + c.skirmish + c.raid));
  for (const f of [0, 1, 2]) for (const d of [0, 1]) assert.equal(most(1, f || d ? [f, d] : undefined), 2 + f + d, `${f} fresh and ${d} damaged`);
  assert.ok(battles.every((c) => !c.escort || (c.imperial && c.defender === 1)));
  // "the Empire defends with all Imperial ships in the battle system"
  assert.ok(battles.some((c) => c.defender === g.E) && battles.every((c) => c.defender !== g.E || !c.imperial));
  assert.match(
    describe(
      g,
      0,
      battles.find((c) => at(c, 1, [1, 1]))!,
    ),
    / with 1 Imperial ship and 1 damaged Imperial ship: /,
  );
});

test("F706 Rogue Admirals: the Imperial ships that don't attack defend", () => {
  const g = rogues();
  pick(g, "battle", (c) => at(c, 1, [1, 1]) && c.skirmish === 4);
  const b = g.battle!;
  // an intercept counts seat 1's ship and the 1 fresh Imperial ship that stayed
  assert.equal(g.interception(), 2);
  assert.equal(g.raiders(), 4);
  assert.equal(b.fresh, false);
  const targets = (on: "attacker" | "ships") => g.options({ t: "hits", on, n: 1 })!.map((c) => c.kind === "hit" && c.target);
  assert.deepEqual(targets("attacker"), ["fresh", "imperial", "damaged imperial"]);
  assert.deepEqual(targets("ships"), ["fresh", "imperial"]);
  const hit = (on: "attacker" | "ships", target: "imperial" | "damaged imperial") => {
    g.stack.push({ t: "hits", on, n: 1 });
    g.apply({ kind: "hit", target });
  };
  // a hit on either side stays on that side
  hit("ships", "imperial");
  assert.deepEqual(
    [b.escort, targets("ships")],
    [
      [1, 1],
      ["fresh", "damaged imperial"],
    ],
  );
  hit("attacker", "damaged imperial");
  assert.deepEqual(
    [b.escort, targets("attacker")],
    [
      [1, 0],
      ["fresh", "imperial"],
    ],
  );
  hit("attacker", "imperial");
  assert.deepEqual(
    [b.escort, targets("ships")],
    [
      [0, 1],
      ["fresh", "damaged imperial"],
    ],
  );
  hit("ships", "damaged imperial");
  assert.deepEqual([b.escort, targets("attacker"), targets("ships")], [[0, 1], ["fresh", "damaged imperial"], ["fresh"]]);
  assert.deepEqual([g.fresh[1][g.E], g.damaged[1][g.E]], [0, 1]);
});

test("F706 Rogue Admirals: all of the Imperial ships may attack, or none", () => {
  const all = rogues();
  pick(all, "battle", (c) => at(c, 1, [2, 1]));
  assert.equal(all.interception(), 1);
  const none = rogues();
  pick(none, "battle", (c) => at(c, 1));
  assert.equal(none.interception(), 3);
  assert.equal(none.raiders(), 2);
});

test("F706 Rogue Admirals and L12 Railgun Arrays: the hit takes a die, and the same Imperial ships attack", () => {
  // "before the attacker collects dice"
  const g = rogues();
  g.players[1].lore = ["L12"];
  pick(g, "battle", (c) => at(c, 1, [0, 1]));
  pick(g, "hit", (c) => c.target === "damaged imperial");
  const dice = g.decision()!.options.filter((c) => c.kind === "battle");
  assert.ok(dice.length && dice.every((c) => !c.imperial && c.defender === 1 && c.assault + c.skirmish + c.raid <= 2));
  const h = rogues();
  h.players[1].lore = ["L12"];
  pick(h, "battle", (c) => at(c, 1, [1, 0]));
  pick(h, "hit", (c) => c.target === "imperial");
  const left = h.decision()!.options.filter((c) => c.kind === "battle");
  assert.ok(left.length && left.every((c) => at(c, 1, [0, 1])));
});

test("F706 Rogue Admirals: Imperial ships that Imperial Defectors replaces mid-battle don't raid", () => {
  const g = rogues();
  pick(g, "battle", (c) => at(c, 1, [2, 1]));
  g.fresh[1][0] = 0;
  assert.equal(g.raiders(), 3);
  g.defect(0);
  assert.equal(g.fleet(1), 0);
  assert.equal(g.raiders(), 0);
});

test("F215 Armistice and F513 Librarians: a card with an attached card takes another only once every card has one", () => {
  // Rule 13.2.1: "place above a card in the Court that does not have an attached card".
  const g = start("F2", 3);
  g.attachments = [{ under: g.court[0].card, card: card("F302") }];
  assert.deepEqual(g.bare(), g.court.map((_, i) => i).slice(1));
  g.attachments = g.court.map(({ card: under }) => ({ under, card: card("F302") }));
  assert.equal(g.bare().length, g.court.length);
});

test("F102 Imperial Authority: a gate city pays any of its cluster's types", () => {
  const g = start("F1", 3);
  g.regent[0] = true;
  if (!g.knows(0, "F102")) g.players[0].lore.push("F102");
  g.buildings[0] = [CITY(1)];
  g.gateTypes = (s) => (s === 0 ? ["material", "fuel"] : []);
  SHIP(g, 0, g.E);
  const as = options(g, 0, "tax").flatMap((c) => (c.kind === "tax" && c.system === 0 ? [c.as] : []));
  assert.deepEqual(as, ["material", "fuel"]);
});

test("F1202 the Pirate Hoard: a proposal that gives two of its resources gives both", () => {
  // the second's place moved when the first left (seed 110197)
  const g = start("F12", 3);
  g.hoard = ["material", "weapon", "fuel"];
  g.stack = [];
  g.exchange(0, 1, { give: { a: "resource", slot: 8 }, get: null, also: { give: [{ a: "resource", slot: 10 }], get: [] } });
  assert.deepEqual(g.hoard, ["weapon"]);
  assert.deepEqual([g.owned(1, "material") + g.players[1].extra.filter((r) => r === "material").length, g.players[1].slots.includes(undefined as never)], [1, false]);
});

test("KC10 Elite Pilots: a Flagship moves with any of the fresh ships, and damaged Imperial ships stay", () => {
  // "you may move fresh ships once from the battle system"
  const g = start("F9", 3);
  const s = 5;
  g.regent = [true, true, false];
  g.players[0].guild.push(card("KC10"));
  SHIP(g, s, 0, 2);
  SHIP(g, s, g.E, 0, 1);
  g.vaults = true;
  const f = g.flagship[0];
  if (f) f.system = s;
  g.stack = [{ t: "lead" }, { t: "when", seat: 0, on: "battle", done: [], system: s }];
  const moves = g.options(g.stack[1])!.filter((c) => c.kind === "move" && c.to === g.adj[s][0]) as Kind<"move">[];
  assert.ok(moves.every((c) => !c.imperial?.[1]));
  assert.ok(moves.some((c) => c.fresh === 2));
});

const PORT = (owner: number, damaged = false) => ({ owner, kind: "starport" as const, damaged });

test("L08 Gate Ports: moving the Judge's ships captures the Judge's agent, and Imperial ships capture nobody's", () => {
  // F2404 FAQ: "The Judge's agent is captured, since it is their ship."
  const g = start("F24", 3);
  g.players[1].lore.push("L08");
  g.buildings[0] = [PORT(1)];
  g.judge = (seat) => (seat === 2 ? 0 : -1);
  SHIP(g, 0, 1);
  SHIP(g, 1, 2, 2);
  SHIP(g, 1, 0, 2);
  SHIP(g, 1, g.E, 2);
  const jailed = () => g.players[1].captives.slice(0, 3);
  g.hop(2, { kind: "move", from: 1, to: 0, fresh: 0, damaged: 0, judged: [1, 0] } as never, false, 0);
  assert.deepEqual(jailed(), [1, 0, 0]);
  g.hop(2, { kind: "move", from: 1, to: 0, fresh: 0, damaged: 0, imperial: [1, 0] } as never, false, 0);
  assert.deepEqual(jailed(), [1, 0, 0]);
  g.fresh[0].fill(0);
  SHIP(g, 0, 1);
  g.hop(2, { kind: "move", from: 1, to: 0, fresh: 1, damaged: 0, judged: [1, 0] } as never, false, 0);
  assert.deepEqual(jailed(), [2, 0, 1]);
});

test("L03 Sprinter Drives: the second move leaves Imperial ships", () => {
  // FAQ: "only ships that are both fresh and Loyal, and that just moved"
  const g = start("F2", 3);
  g.regent = [true, true, true];
  g.players[0].lore.push("L03");
  SHIP(g, 1, 0);
  SHIP(g, 1, g.E);
  const moves = g.options({ t: "sprint", seat: 0, moved: [[1, 1]] })!;
  assert.ok(moves.length > 1 && moves.every((c) => c.kind !== "move" || !c.imperial));
});

test("L02 Galactic Rifles: a Flagship rolls a die per fresh starport", () => {
  // 20.6.4: "let your Flagship collect 1 die per fresh starport on your Flagship board"
  const g = start("F9", 3);
  const f = (g.flagship[0] = { system: 1, upgrades: Array(5).fill(null), armor: Array(5).fill(null) });
  g.fresh[1][0] = 1;
  assert.equal(g.shots(0, 1), 0);
  f.upgrades[0] = PORT(0) as never;
  f.upgrades[1] = PORT(0) as never;
  g.fresh[1][0] = 3;
  assert.equal(g.shots(0, 1), 4);
});

test("L19 Empath's Vision rerolls a Clash, Blight Fury's Anger and Spore Guides' Seed", () => {
  // "if you roll any dice (even outside battle), you may reroll any number of them once"
  const g = start("F28", 2);
  g.players[0].lore.push("L19");
  g.markers[0].box = "empath";
  g.court[0].agents = [1, 1, 0];
  g.clash(0, 0);
  const t = g.stack.at(-1) as { t: string; hits: number; blanks: number };
  assert.deepEqual([t.t, t.hits + t.blanks], ["clashed", 2]);
  g.die = () => HIT;
  pick(g, "reroll", (c) => c.hits === t.hits && c.blanks === t.blanks);
  assert.equal((g.stack.at(-1) as { hits: number }).hits, 2);
  for (const kind of ["seed", "anger"] as const) {
    g.stack = [{ t: kind, seat: 0, rolled: 3 }];
    pick(g, "reroll");
    assert.ok(!g.options(g.stack[0])!.some((c) => c.kind === "reroll"), "once");
  }
});

test("L24 Warlord's Terror and L25 Tyrant's Ego spend Banners and captive ships too", () => {
  const g = start("F10", 3);
  g.players[1].lore.push("L24", "L25");
  g.markers[0].box = "warlord";
  g.markers[1].box = "tyrant";
  g.spoils[1] = 1;
  g.hosts[1] = [1, 0, 0];
  g.court[0].agents = [0, 2, 0];
  turn(g, 1);
  g.turn!.prelude = true;
  const spends = (id: string) => g.preludes(1).filter((c) => c.kind === "prelude" && c.card === id && !c.clear) as Kind<"prelude">[];
  assert.deepEqual([spends("L24").length, spends("L25").length], [1, 1]);
  const ships = g.players[0].ships;
  g.stack = [{ t: "act", seat: 1 }];
  g.apply(spends("L25")[0]);
  assert.deepEqual([g.hosts[1][0], g.players[0].ships], [0, ships + 1]);
});

test("F2203 Breaking Gates with L20 Empath's Bond: the Rival starport it used returns", () => {
  // "Return the building you used to Catapult"
  const g = start("F22", 3);
  g.players[0].lore.push("L20");
  g.buildings[1][0] = PORT(1);
  assert.deepEqual(g.launchers(0, 1), []);
  g.markers[0].box = "empath";
  assert.deepEqual(g.launchers(0, 1), [0]);
});

test("L23 Warlord's Cruelty: Imperial Authority may tax a Free city again", () => {
  const g = start("F1", 3);
  g.regent[0] = true;
  if (!g.knows(0, "F102")) g.players[0].lore.push("F102");
  g.players[0].lore.push("L23");
  const s = PLANET("fuel");
  g.buildings[s][0] = CITY(g.F);
  SHIP(g, s, g.E);
  const again = () => {
    turn(g, 0);
    g.turn!.taxed = [`${s}.0`];
    return g.actions(0, ["tax"]).filter((c) => c.kind === "tax" && c.system === s).length;
  };
  assert.equal(again(), 0);
  g.markers[0].box = "warlord";
  assert.equal(again(), 1);
});

test("L16 Force Beams: a starport in the Twisted Passage guides ships in, and none out", () => {
  // FAQ: "You can use Force Beams to Guide ships into the Twisted Passage, but not out of it."
  const g = start("F22", 3);
  g.breach(0);
  g.players[0].lore.push("L16");
  g.buildings[TWISTED][0] = PORT(0);
  const from = g.adj[TWISTED][0];
  SHIP(g, from, 1);
  SHIP(g, TWISTED, 1);
  const guides = options(g, 0, "move").filter((c) => c.kind === "guide");
  assert.deepEqual(guides, [{ kind: "guide", from, to: TWISTED }]);
});

test("F1610 Feudal Law: Galactic Rifles at a Vassal in the Fief provoke Outrage", () => {
  const g = start("F16", 3);
  g.feud = () => ["weapon", "fuel"];
  SHIP(g, 1, 0, 2);
  SHIP(g, 2, 1);
  turn(g, 0);
  g.stack = [];
  g.act(0, { kind: "rifles", system: 1, target: 2, defender: 1 });
  assert.deepEqual(g.battle!.feud, ["weapon", "fuel"]);
});

test("F2206 Passage Storms attached to the Council stays in the Court when the Council is secured", () => {
  // "This card remains in the Court."
  const g = start("F22", 3);
  const storms = card("F2206");
  g.courtDeck = g.courtDeck.filter((c) => c !== storms);
  g.court = g.court.filter((c) => c.card !== storms);
  g.attachments = [{ under: g.court[council(g)].card, card: storms }];
  g.court[council(g)].agents = [2, 0, 0];
  turn(g, 0);
  g.stack = [];
  g.take(0, council(g), "captives");
  while (g.stack.length) {
    const d = g.decision();
    if (!d) break;
    g.apply(d.options[0]);
  }
  assert.ok(g.court.some((c) => c.card === storms));
});

test("F2103 Spore Guides: the Naturalist may return more agents than the roll needs", () => {
  // F2103: "For each Loyal agent you choose to return from the Court, change the roll by 1—“6” wraps to “1” and vice versa."
  const g = start("F21", 3);
  g.court[0].agents[0] = 3;
  g.players[0].agents -= 3;
  g.stack = [{ t: "seed", seat: 0, rolled: 0 }];
  const system = g.options(g.stack[0])!.flatMap((c) => (c.kind === "seeded" && Math.floor(c.system / 4) === 1 ? [c.system] : []))[0];
  const more = { kind: "seeded" as const, system, agents: 3 };
  assert.ok(g.options(g.stack[0])!.some((c) => c.kind === "seeded" && c.system === system && c.agents === 3));
  assert.match(describe(g, 0, more), /, returning 3 agents$/);
  const agents = g.players[0].agents;
  g.apply(more);
  for (let d = g.decision(); d && g.stack.at(-1)?.t === "spores"; d = g.decision()) g.apply(d.options[0]);
  assert.deepEqual([g.players[0].agents, g.court[0].agents[0], g.damaged[system][g.B]], [agents + 3, 0, 1]);
});

test("F2103 Spore Guides: Seed skips a Twisted Passage that already has Blight", () => {
  // "in a system with no Blight"
  const g = start("F22", 3);
  g.breach(0);
  const seeds = () => g.options({ t: "seed", seat: 0, rolled: 0 })?.some((c) => c.kind === "seeded" && c.system === 0);
  assert.ok(seeds());
  g.fresh[TWISTED][g.B] = 1;
  assert.ok(!seeds());
});

// The designer's answers on GitHub, by issue: `rules/github.yml`.

test("LederCards/cards#82: self-hits aren't harm, so they Provoke the defender no Outrage under Empathy for All", () => {
  // "Yes, self-hits should not be defined as harm"
  const outrage = (self?: true) => {
    const g = start("F14", 3);
    g.laws.push("F1409");
    const s = PLANET("fuel");
    SHIP(g, s, 0, 3);
    SHIP(g, s, 1, 1);
    g.players[1].slots[0] = "fuel";
    g.battle = { attacker: 0, defender: 1, system: s, razed: [] } as never;
    g.hit(s, 0, "fresh", 1, self);
    return g.players[1].outrage;
  };
  assert.deepEqual([outrage(true), outrage()], [[], ["fuel"]]);
});

test("LederCards/cards#61: when a Court card with two attached leaves, the first slides in and the second stays attached to it", () => {
  // "slide down the first attached card in the queue. It becomes the new base card."
  const g = start("F2", 2);
  const under = g.court[1].card;
  const [a, b] = g.courtDeck.splice(0, 2);
  g.attachments.push({ under, card: a }, { under, card: b });
  g.remove(1);
  assert.deepEqual([g.court[1].card, g.attachments], [a, [{ under: a, card: b }]]);
});

test("LederCards/cards#113: the player with initiative may reroll the event dice with Empath's Vision", () => {
  // "I think it's fun to let players use Empath's Vision to affect the event die"
  const g = start("F2", 2);
  g.initiative = 1;
  g.players[1].lore = ["L19"];
  g.stack = [{ t: "dice", seat: 0 }];
  g.decision();
  assert.notEqual(g.stack.at(-1)?.t, "omen", "Empath isn't declared");
  g.markers[0].box = "empath";
  g.stack = [{ t: "dice", seat: 0 }];
  assert.deepEqual([g.decision()!.seat, kinds(g)], [1, ["stop", "omen", "omen", "omen"]]);
  const { symbol, edict } = g.rolled;
  const { cluster } = g.rolled;
  g.rng = () => ((cluster + 1) % 6) / 6 + 0.01;
  pick(g, "omen", (c) => !c.event && !!c.number);
  assert.deepEqual(g.rolled, { symbol, edict, cluster: (cluster + 1) % 6 });
});

test("LederCards/cards#111: the Pirate Hoard has no limit on what the Pirate steals", () => {
  // "it has unlimited slots for the purpose of stealing, so you could clean out the Trust"
  const g = start("F12", 2);
  g.players[0].slots.fill("relic");
  g.first = 1;
  g.trust = ["fuel", "fuel"];
  assert.ok(g.options({ t: "loot", seat: 0 })!.some((c) => c.kind === "loot"));
  g.supply.fuel = 0;
  g.players[1].slots = ["fuel", "fuel", null, null, null, null];
  assert.equal(g.capacity(0, "fuel"), 4, "2 on the board and 2 in the Trust");
  g.supply.fuel = 5;
  assert.equal(g.capacity(0, "fuel"), 0, "the supply doesn't run out");
});

test("LederCards/cards#85 and #185: agents from the Armistice and Empire Falls can't go on a Decided Council", () => {
  const g = start("F2", 2);
  const cards = () =>
    [g.options({ t: "agents", seat: 0, n: 1 })!, g.options({ t: "scatter", seat: 0, agents: [1, 0, 0] } as never)!].map((out) => out.some((c) => (c.kind === "place" || c.kind === "scatter") && c.card === council(g)));
  g.session = true;
  assert.deepEqual(cards(), [true, true]);
  g.session = false;
  assert.deepEqual(cards(), [false, false]);
});

test("LederCards/cards#97: a Rival who breaks a world with a Bunker scraps one of the Survivalist's Captives", () => {
  // F1804: "When a Rival destroys a Bunker"; the designer: "they … are destroyed when buildings are destroyed"
  const g = start("F18", 3);
  const s = PLANET("fuel");
  g.bunkers = [s];
  g.worn = [0];
  g.hammer = s;
  g.players[0].captives[1] = 2;
  g.shatter(1);
  assert.deepEqual([g.bunkers, g.players[0].captives[1]], [[], 1]);
});

test("LederCards/cards#59: a Faithful card's declaration puts an Ideal on Edenguard, up to the 5 there are", () => {
  // F830: "If the ambition box has no Ideal marker, place an Ideal marker showing the Doctrine in the box."
  const declared = (ideals: G["ideals"]) => {
    const g = start("F8", 3);
    g.laws.push("F2004");
    [g.ideals, g.doctrine] = [ideals, "zeal"];
    turn(g, 0);
    g.played = [{ seat: 0, card: { suit: "zeal", number: 2, pips: 2, faithful: true } as never, up: true }];
    g.follow(0, "edenguard", false);
    return g.ideal("edenguard");
  };
  assert.equal(declared([null, "zeal", "zeal", "zeal", "zeal", null, null]), "zeal");
  assert.equal(declared(["zeal", "zeal", "zeal", "zeal", "zeal", null, null]), null);
  const g = start("F8", 3);
  g.laws.push("F2004");
  [g.ideals, g.doctrine] = [["wisdom", null, null, null, null, null, null], "zeal"];
  assert.equal(g.barred(0, "tycoon", true), false, "Edenguard has no Ideal");
  g.ideals[5] = "wisdom";
  assert.equal(g.barred(0, "tycoon", true), true);
});

test("LederCards/cards#147: a Favor given may be the giver's own agent or a Rival's Favor they hold", () => {
  const g = start("F2", 2);
  g.favors[1][2] = 1;
  g.stack = [];
  g.boons([{ from: 1, to: 0, by: 1 }]);
  pick(g, "boon", (c) => c.of === 2);
  assert.deepEqual([g.favors[0][2], g.favors[1][2]], [1, 0]);
  // a player with no agents gives the Favor they hold, and one of the taker's own goes home
  g.players[1].agents = 0;
  g.favors[1] = [1, 0, 0];
  const { agents } = g.players[0];
  g.stack = [];
  g.boons([{ from: 1, to: 0, by: 1 }]);
  assert.deepEqual([g.favors[1][0], g.players[0].agents], [0, agents + 1]);
});

test("LederCards/cards#162: Tool-Priests summon at a Flagship's city in a system they control", () => {
  // "Yes, you control the contents of the system, including cities on a Flagship."
  const g = start("F9", 3);
  g.players[1].lore = ["L01"];
  const s = 5;
  g.flagship[0] = { ...g.flagship[0]!, system: s, upgrades: [CITY(0), null, null, null, null, null], armor: Array(6).fill(null) } as never;
  SHIP(g, s, 1, 3);
  const summons = () => options(g, 1, "build").filter((c) => c.kind === "build" && c.summon && c.system === s).length;
  assert.equal(summons(), 1);
  (g.flagship[0] as unknown as { upgrades: null[] }).upgrades = Array(6).fill(null);
  assert.equal(summons(), 0);
});

test("LederCards/cards#176: a First Regent who takes a resource for the Trust may rearrange their slots", () => {
  // "The intended rearrange window is when you take a resource in any way"
  const g = start("F2", 2);
  g.first = 0;
  g.govern = ["peace", "war", "escalation"];
  g.players[0].slots = ["fuel", "relic", null, null, null, null];
  g.players[1].slots[0] = "relic";
  g.stack = [{ t: "demand", seat: 0, from: 1 } as never];
  g.apply({ kind: "demand", resource: "relic" } as never);
  assert.ok(g.stack.some((t) => t.t === "arrange" && t.seat === 0));
});

test("F1511 Peace Accords: a Favor returned to Broker Peace never leaves the caller a Favor short", () => {
  // Campaign Kit One: the caller can't force with a Favor gained in this Summit
  const g = start("F15", 3);
  g.laws.push("F1511");
  const summit = (favors: number[][], had: number[]) => {
    g.favors = favors.map((x) => [...x]);
    g.stack = [{ t: "talks", seat: 0, passes: 0, made: [0, 0, 0], caller: 0, had }];
  };
  const forced = () => g.options(g.stack.at(-1)!)!.filter((c) => c.kind === "force" && c.from === 2).length;
  const talks = () => g.stack.at(-1) as unknown as { seat: number; had: number[] };
  // a Rival brokers with theirs: the caller's old Favor still forces
  summit(
    [
      [0, 0, 1],
      [0, 0, 1],
      [0, 0, 0],
    ],
    [0, 0, 1],
  );
  talks().seat = 1;
  g.apply({ kind: "broker", cluster: 2, favors: [2] });
  assert.deepEqual(
    [g.favors, talks().had],
    [
      [
        [0, 0, 1],
        [0, 0, 0],
        [0, 0, 0],
      ],
      [0, 0, 1],
    ],
  );
  // the caller brokers with one gained in this Summit
  summit(
    [
      [0, 0, 1],
      [0, 0, 0],
      [0, 0, 0],
    ],
    [0, 0, 0],
  );
  g.apply({ kind: "broker", cluster: 2, favors: [2] });
  assert.deepEqual([g.favors[0][2], talks().had, forced()], [0, [0, 0, 0], 0]);
  // with an old one and a new one, the new one goes
  summit(
    [
      [0, 0, 2],
      [0, 0, 0],
      [0, 0, 0],
    ],
    [0, 0, 1],
  );
  g.apply({ kind: "broker", cluster: 2, favors: [2] });
  assert.equal(g.returnable(0, 2), 1);
});

test("L19 Empath's Vision with SP03 Spies: a player who exposes a Rival may reroll the dice", () => {
  // "if you roll any dice (even outside battle), you may reroll any number of them once"
  const g = start("F25", 3);
  g.players[0].lore = ["L19"];
  g.markers[0].box = "empath";
  const spied = (id: string) => ({ ...card(id), spy: 1, bare: card(id) });
  g.players[0].guild = [spied("BC13"), spied("BC09")];
  g.spies = 2;
  g.stack = [{ t: "expose", seat: 0 }];
  const MISS = DICE.skirmish.findIndex((f) => !f.hit);
  g.die = () => MISS;
  pick(g, "expose");
  assert.equal(kinds(g).length, 3, "0, 1 or 2 blanks");
  g.die = () => HIT;
  pick(g, "reroll", (c) => c.blanks === 1);
  assert.deepEqual([g.players[0].trophies[1][AGENT], g.players[0].captives[1], g.spies], [1, 1, 0]);
});

test("rule 18.2: the Blight acts once when a Crisis closes a Flagship's resource slots", () => {
  const g = start("F9", 2);
  const s = PLANET("fuel");
  g.flagship[0] = { system: s, upgrades: [CITY(0, true), null, null, null, null, null], armor: Array(6).fill(null) } as never;
  SHIP(g, s, 0, 1);
  g.fresh[s][g.B] = 1;
  g.players[0].cities = 2;
  g.players[0].slots = ["fuel", "fuel", "relic", "relic", "weapon", "psionic"];
  let acts = 0;
  const { blights } = g;
  g.blights = (...a) => (acts++, blights.apply(g, a));
  g.stack = [{ t: "crises", seat: 0, rolled: true }];
  g.decision();
  assert.deepEqual([acts, g.stack.some((t) => t.t === "overflow")], [1, true]);
});

test("LederCards/cards#186: an Interest steals past Keeper's Trust in a campaign too", () => {
  // "The intention is you can mass-steal before Keeper's Trust kicks in."
  const g = start("F2", 2);
  g.markers[0].box = "keeper";
  g.players[1].lore = ["L21"];
  g.players[1].slots = ["fuel", "fuel", "fuel", null, null, null];
  g.supply.fuel = 1;
  g.interest(0, "fuel", 3);
  for (let d = g.decision(); d?.options[0].kind === "steal"; d = g.decision()) g.apply(d.options[0]);
  assert.equal(g.players[1].slots.filter(Boolean).length, 1);
});

test("F830 Dominant Faith: a lead with a non-Faithful card can't declare the box with an Ideal, tile or not", () => {
  // "When you play a non-Faithful card, you cannot declare an ambition with an Ideal this turn."
  const offered = (ideals: G["ideals"]) => {
    const g = start("F8", 3);
    g.laws.push("F2004");
    [g.ideals, g.doctrine, g.initiative, g.played] = [ideals, "zeal", 0, []];
    g.players[0].hand = [{ suit: "administration", number: 2, pips: 3 }];
    g.players[1].hand = [{ suit: "mobilization", number: 2, pips: 3 }];
    g.stack = [{ t: "lead" }];
    pick(g, "lead", (c) => c.declare === "tycoon");
    assert.equal(g.stack.at(-1)!.t, "alt");
    return g.options(g.stack.at(-1)!)!.map((c) => c.kind);
  };
  const open = Array(7).fill(null) as G["ideals"];
  assert.deepEqual([offered(open), offered(open.with(0, "zeal")), offered(open.with(5, "zeal"))], [["stop", "alt"], ["alt"], ["stop"]]);
});

test("LederCards/cards#111: the Pirate's Interest reaches the Imperial Trust and every resource on a card", () => {
  // "it has unlimited slots for the purpose of stealing, so you could clean out the Trust"
  const g = start("F12", 2);
  g.players[0].slots.fill("relic");
  g.first = 1;
  g.trust = ["fuel", "fuel", "fuel"];
  g.supply.fuel = 0;
  assert.equal(g.capacity(0, "fuel"), 3);
});

test("F124 Govern with Authority: with Campaign Kit One, leaving a Regent with no agents alone takes no Favor", () => {
  // "If they have no agents, the First Regent may make them an Outlaw."
  const g = start("F1", 3);
  g.kit = true;
  g.laws.push("F124");
  g.first = 0;
  g.regent = [true, true, false];
  g.players[1].agents = 0;
  g.stack = [{ t: "demand", seat: 0, from: 1 }];
  assert.deepEqual(kinds(g), ["stop", "exile"]);
  assert.ok(!describe(g, 0, { kind: "stop" }).includes("Favor"));
  pick(g, "stop");
  assert.deepEqual([g.players[1].agents, g.favors[0][1]], [0, 0]);
});

test("Rebuke of the Empaths: a Psionic discarded back to the supply after everyone has gained one offers nobody", () => {
  const g = start("F1", 3);
  g.supply.psionic = 1;
  g.stack = [{ t: "lead" }, { t: "rebuke", seat: 0, to: [] }];
  assert.ok(!kinds(g).includes("rebuke"));
  assert.ok(kinds(g).length);
});

test("L16 Force Beams: the Movement Law limits the Imperial ships a Regent guides", () => {
  // Josh Yearsley, LederCards/cards#123: "the Movement Law restricts the movement of Imperial ships via Force Beams."
  const setup = () => {
    const g = start("F1", 3);
    g.regent = [true, true, true];
    for (const s of [0, 1]) (g.fresh[s].fill(0), g.damaged[s].fill(0));
    g.fresh[1][g.E] = 4;
    g.fresh[1][0] = 1;
    g.damaged[1][0] = 1;
    g.fresh[1][1] = 1;
    turn(g, 0);
    return g;
  };
  // the most Imperial ships offered after guiding `fresh` and `damaged` Loyal ships and the Rival's
  const most = (g: ReturnType<typeof setup>, fresh: number, damaged: number) => {
    g.stack = [{ t: "guide", seat: 0, from: 1, to: 0, owner: 0 }];
    g.apply({ kind: "guide", from: 1, to: 0, owner: 0, fresh, damaged });
    g.apply({ kind: "guide", from: 1, to: 0, owner: 1, fresh: 1, damaged: 0 });
    const t = g.stack.at(-1)!;
    const out = t.t === "guide" ? (g.options(t) ?? []) : [];
    return Math.max(0, ...out.map((c) => (c.kind === "guide" ? c.fresh! + c.damaged! : 0)));
  };
  assert.equal(most(setup(), 1, 1), 2);
  assert.equal(most(setup(), 0, 1), 1);
  assert.equal(most(setup(), 0, 0), 0);
  // "Regents follow the Movement Law"
  const outlaw = setup();
  outlaw.regent[0] = false;
  assert.equal(most(outlaw, 0, 0), 4);
  // F702: "You ignore the Empire's Presence and Movement Laws."
  const officers = setup();
  officers.players[0].guild.push(card("F702"));
  assert.equal(most(officers, 0, 0), 4);
  // F720: "You cannot Command the Imperial Fleet."
  const martial = setup();
  martial.laws.push("F720");
  assert.equal(most(martial, 1, 1), 0);
});

test("L16 Force Beams: a Regent with only Imperial ships to guide isn't offered a Guide", () => {
  const g = start("F1", 3);
  g.regent = [true, true, true];
  g.players[0].lore.push("L16");
  g.buildings[1][0] = PORT(0);
  for (const s of [1, ...g.adj[1]]) (g.fresh[s].fill(0), g.damaged[s].fill(0));
  g.fresh[1][g.E] = 2;
  const guides = () => options(g, 0, "move").filter((c) => c.kind === "guide" && c.from === 1);
  assert.equal(guides().length, 0);
  g.regent[0] = false;
  assert.ok(guides().length);
});

for (const [fate, id, era] of [
  ["F1", "F103", 1],
  ["F4", "F403", 1],
  ["F5", "F504", 1],
  ["F12", "F1203", 2],
  ["F15", "F1503", 2],
] as const)
  test(`${id}: a failed Resolution takes "your" card only from its own player`, () => {
    // Josh Yearsley, LederCards/cards#144: "Yes, I will errata this to add "your"."
    for (const holder of [0, 1]) {
      const g = start(fate, 3);
      g.objective[0] = 5;
      for (const p of g.players) p.guild = p.guild.filter((c) => c.id !== id);
      g.players[holder].guild.push(card(id));
      if (id === "F1503") [g.arsenal, g.supply.weapon] = [1, g.supply.weapon - 1];
      if (era === 1) g.resolve(0);
      else g.conclude(0);
      assert.deepEqual([g.has(holder, id), g.courtDeck.some((c) => c.id === id)], holder ? [true, false] : [false, true]);
      if (id === "F1503") assert.equal(g.arsenal, holder);
    }
  });

test("F816 The Young Light: beside any face-up Faithful card, and only its player's own facedown one", () => {
  // "Even one that's face down!" The user ruled 2026-12-28 that a Rival's facedown card stays secret
  const g = start("F8", 3);
  g.players[0].guild.push(card("F816"));
  g.players[0].hand = [{ suit: "aggression", number: 2, pips: 3 }];
  const faithful = (number: number) => ({ suit: "zeal", number, pips: 2, faithful: true }) as unknown as (typeof g.played)[number]["card"];
  g.played = [
    { seat: 1, card: faithful(1), up: true },
    { seat: 2, card: faithful(2), up: false },
    { seat: 0, card: faithful(3), up: false },
  ];
  g.turn = { seat: 0, suit: "aggression", pips: 2, mode: "surpass", prelude: true, weapon: false, taxed: [], built: [], spent: [], preludes: 0, secured: [], fenced: 0, summoned: false };
  const targets = g.preludes(0).flatMap((c) => (c.kind === "prelude" && c.card === "F816" ? [c.target] : []));
  assert.deepEqual(targets, [0, 2]);
});

test("L17 Raider Exosuits and L05 Hidden Harbors in a campaign: the raid dice an attacker may collect", () => {
  // L17: "if there are no defending buildings, you may collect up to 1 raid die."
  // L05: "the attacker cannot collect raid dice if you have a fresh defending starport."
  const most = (set: (g: G, s: number) => void, raid?: number) => {
    const g = start("F12", 3);
    outlaws(g);
    const s = PLANET("fuel");
    SHIP(g, s, 0, 3);
    SHIP(g, s, 1, 1);
    g.buildings[PLANET("relic")][0] = CITY(1);
    set(g, s);
    turn(g, 0);
    const raids = g.decision()!.options.flatMap((c) => (c.kind === "battle" && c.system === s && c.defender === 1 ? [c.raid] : []));
    if (raid === undefined) return Math.max(...raids);
    pick(g, "battle", (c) => c.system === s && c.defender === 1 && c.raid === raid && !c.assault && c.skirmish === 3 - raid);
    return g.battle!.fleet;
  };
  const port = (g: G, s: number) => (g.buildings[s][0] = { owner: 1, kind: "starport", damaged: false });
  const exo = (g: G) => g.players[0].lore.push("L17");
  const harbor = (g: G) => g.players[1].lore.push("L05");
  assert.deepEqual(
    [
      most(() => {}),
      most(exo),
      most(port),
      most((g, s) => (port(g, s), harbor(g))),
      most((g, s) => (port(g, s), harbor(g), exo(g))),
      most((g, s) => ((g.buildings[s][0] = { owner: 1, kind: "starport", damaged: true }), harbor(g))),
    ],
    [0, 1, 3, 0, 0, 3],
  );
  // Pirate Fleet's limit binds past the die that Raider Exosuits allows
  const pirate = (g: G) => (exo(g), g.players[0].guild.push(card("F1203")));
  assert.deepEqual([most(pirate), most(pirate, 1), most(pirate, 2)], [3, false, true]);
});
