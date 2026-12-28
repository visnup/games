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
  assert.equal(g.count("tyrant", g.players[1]), 1);
  g.scoring = true;
  assert.equal(g.count("tyrant", g.players[1]), 2);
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
  g.answer({ t: "heed", seat: 1, card: "HE11", done: [] }, 1);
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
    ["Use nothing", "Secure the bottom Guild card with Finder", "Bury Whisperers"],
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
  assert.deepEqual([g.taken(1), g.cadres[0].by, g.count("warlord", g.players[2])], [[], 2, 1]);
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

test("RA18 Ensure Freestate Hegemony: a Rival who wins Edenguard stops it", () => {
  // F2004 calls Edenguard "a new ambition".
  const g = radical(3);
  g.markers[0].box = "edenguard";
  assert.equal(g.grand(0)[0], true);
  g.fresh[PLANET("fuel")][1] = 1;
  assert.equal(g.grand(0)[0], false);
});
