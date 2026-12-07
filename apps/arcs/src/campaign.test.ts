import assert from "node:assert/strict";
import { test } from "node:test";
import { Campaign } from "./campaign.ts";
import { deck, FAITHFUL, type Suit } from "./cards.ts";
import { CAMPAIGN_COURT } from "./fates.ts";
import { AGENT, CITY, type Choice, face, mulberry32, randomPolicy, SHIP, STARPORT } from "./game.ts";
import { cluster, RESOURCES, SYSTEMS, TYPE } from "./map.ts";

/** Every piece is somewhere: a supply, the map, a trophies or captives box, the Court, a Fate card or the Imperial Trust. */
function census(g: Campaign) {
  const n = g.n;
  const held = (owner: number, k: number) => g.players.reduce((x, p) => x + p.trophies[owner][k], 0);
  const map = (owner: number) => g.fresh.reduce((x, r) => x + r[owner], 0) + g.damaged.reduce((x, r) => x + r[owner], 0);
  const built = (owner: number, kind: string) => g.buildings.flat().filter((b) => b?.owner === owner && b.kind === kind).length;
  g.players.forEach((p, seat) => {
    assert.equal(p.ships + map(seat) + held(seat, SHIP), 15, `ships of ${seat}`);
    assert.equal(p.cities + built(seat, "city") + held(seat, CITY), 5, `cities of ${seat}`);
    assert.equal(p.starports + built(seat, "starport") + held(seat, STARPORT), 5, `starports of ${seat}`);
    const court = g.court.reduce((x, c) => x + c.agents[seat], 0);
    const captive = g.players.reduce((x, q) => x + q.captives[seat], 0);
    const favors = g.favors.reduce((x, f) => x + f[seat], 0);
    const agents = p.agents + court + captive + favors + held(seat, AGENT);
    assert.ok(agents <= 10 && agents + p.outrage.length >= 10, `agents of ${seat}: ${agents}`);
  });
  assert.equal(g.imperial + map(g.E) + held(g.E, SHIP), 15, "Imperial ships");
  assert.equal(g.blight + map(g.B) + held(g.B, SHIP), 24, "Blight");
  assert.equal(g.freeCities + built(g.F, "city") + held(g.F, CITY), 28, "Free cities");
  assert.equal(g.freeStarports + built(g.F, "starport") + held(g.F, STARPORT), 14, "Free starports");
  for (const r of RESOURCES) {
    const spent = g.turn?.spent.filter((x) => x === r).length ?? 0;
    const players = g.players.reduce((x, p) => x + [...p.slots, ...p.extra].filter((x) => x === r).length, 0);
    const neutral = g.neutral && !g.over ? TYPE.filter((t, s) => t === r && g.clusters.includes(cluster(s))).length : 0;
    assert.equal(spent + g.supply[r] + players + neutral + [...g.trust, ...g.league].filter((x) => x === r).length, 5, r);
  }
  const lore = g.players.reduce((x, p) => x + p.lore.length, 0);
  const guild = g.players.reduce((x, p) => x + p.guild.length, 0);
  for (const r of RESOURCES) assert.ok(g.supply[r] >= 0, r);
  assert.equal(g.court.length + g.courtDeck.length + g.courtDiscard.length + g.unions.length + g.scrapped.length + g.attachments.length + guild + lore + (g.tucked === null ? 0 : 1), 16 + n + g.issued, "Court cards");
  const cards = g.discard.length + g.played.length + g.players.reduce((x, p) => x + p.hand.length, 0);
  if (g.chapter > 1 || g.discard.length) assert.equal(cards, deck(n).length + (n === 4 ? 3 : 2) + g.joined.length - g.burned.filter((c) => !c.faithful).length, "action cards");
  const faithful = [...g.court.map((c) => c.card), ...g.attachments.map((x) => x.card), ...g.courtDeck].filter((c) => c.kind === "faithful").length;
  if (g.fate.includes("F8")) assert.equal(g.faith.length + g.joined.length + faithful + g.burned.filter((c) => c.faithful).length, 9, "Faithful cards");
  for (const x of g.golems) assert.ok((x.system === null) !== (x.seat === null), "Golems");
  g.players.forEach((p) =>
    assert.ok(
      p.slots.slice(g.open(p), 6).every((r) => !r),
      `slots of ${p.seat}`,
    ),
  );
}

test("setup: 2 Imperial clusters of 8 Imperial ships, a damaged Blight in every other system, and a Free city in each other cluster", () => {
  for (const players of [2, 3, 4]) {
    const g = new Campaign({ players, rng: mulberry32(players) });
    const [a, b] = g.clusters;
    assert.equal((a + 1) % 6, b);
    for (let s = 0; s < SYSTEMS; s++) {
      const imperial = g.clusters.includes(cluster(s));
      assert.deepEqual([g.fresh[s][g.E], g.damaged[s][g.B]], imperial ? [1, 0] : [0, 1]);
    }
    assert.equal(g.buildings.flat().filter((x) => x?.owner === g.F).length, 4);
    assert.equal(g.court[0].card.id, "AID01");
    assert.equal(g.court.length, players === 2 ? 4 : 5);
    assert.equal(g.courtDeck.length, 15 - (players === 2 ? 3 : 4) + players);
  }
});

/** A 3-player campaign with these Fates, past setup, in seat 0's turn with 3 pips. */
function start(...fates: string[]) {
  const g = new Campaign({ players: 3, rng: mulberry32(7), first: 0, fates: [...fates, "F2", "F3", "F6"].slice(0, 3) });
  for (let d = g.decision()!; g.stack.at(-1)!.t !== "lead"; d = g.decision()!) g.apply(d.options[0]);
  g.stack = [{ t: "act", seat: 0 }];
  g.turn = { seat: 0, suit: "administration", pips: 3, mode: "lead", prelude: false, weapon: false, taxed: [], built: [], spent: [], preludes: 0, secured: [], fenced: false, summoned: false };
  return g;
}
/** Seat 0 wins a declared Tycoon. */
function tycoon(g: Campaign) {
  g.markers[0].box = "tycoon";
  g.players.forEach((p, seat) => (p.slots = p.slots.map((_, i) => (seat === 0 && i < 2 ? "fuel" : null))));
}
const kinds = (options: Choice[] | null) => [...new Set((options ?? []).map((c) => c.kind))];

test("Steward: the First Regent advances by the Power an ambition wins, and Imperial Authority taxes a Rival Regent's city without a Captive", () => {
  const g = start("F1");
  assert.equal(g.first, 0);
  assert.deepEqual([g.objective[0], g.knows(0, "F102"), g.has(g.players[0], "F103")], [17, true, true]);
  g.won(0, "tycoon", 5);
  assert.equal(g.objective[0], 12);
  const s = g.buildings.findIndex((bs, s) => g.fresh[s][g.E] && bs.some((b) => b?.owner === 1 && b.kind === "city"));
  const slot = g.buildings[s].findIndex((b) => b?.owner === 1);
  const tax: Choice = { kind: "tax", system: s, slot };
  assert.ok(g.actions(0, ["tax"]).some((c) => c.kind === "tax" && c.system === s && c.slot === slot));
  g.act(0, tax);
  assert.equal(g.players[0].captives[1], 0);
  g.outlaw(0);
  assert.ok(!g.knows(0, "F102") && g.courtDeck.some((c) => c.id === "F102"));
  assert.notEqual(g.first, 0);
  g.won(0, "tycoon", 5);
  assert.equal(g.objective[0], 12);
});

test("Founder: Parade Fleets places 2 ships at a Free city and may leave the Empire; an Outlaw advances 3 an ambition and 1 a system controlled", () => {
  const g = start("F2");
  g.won(0, "tycoon", 5);
  assert.equal(g.objective[0], 16);
  g.declare(0, "tycoon");
  assert.deepEqual(kinds(g.options(g.stack.at(-1)!)), ["stop", "parade"]);
  const s = g.buildings.findIndex((bs) => bs.some((b) => b?.owner === g.F));
  const before = g.fresh[s][0];
  g.apply({ kind: "parade", system: s });
  assert.equal(g.fresh[s][0], before + 2);
  g.apply({ kind: "leave" });
  assert.equal(g.regent[0], false);
  g.won(0, "tycoon", 5);
  assert.equal(g.objective[0], 13);
  const controlled = g.fresh.filter((_, s) => g.controller(s) === 0).length;
  g.chapterEnd();
  assert.equal(g.objective[0], 13 - controlled);
});

test("Magnate: Merchant League gains 2 resources on a declare and loses them in a Crisis; a Rival's resource in Negotiations and discarding 3 each advance 2", () => {
  const g = start("F3");
  const relic = g.supply.relic;
  g.declare(0, "tycoon");
  g.apply({ kind: "gain", resource: "relic" });
  g.apply({ kind: "gain", resource: "relic" });
  assert.deepEqual(g.league, ["relic", "relic"]);
  assert.equal(g.count("keeper", g.players[0]), 2 + g.players[0].slots.filter((r) => r === "relic").length);
  assert.notEqual(g.stack.at(-1)!.t, "league");
  assert.ok(g.deals(0, 1).some((d) => d.a === "league"));
  g.fateCrises();
  assert.deepEqual([g.league, g.supply.relic], [[], relic]);
  g.players[1].slots[0] = "fuel";
  g.supply.fuel--;
  g.lent = [0, 0, 0];
  g.stack = [{ t: "answer", seat: 1, from: 0, give: null, get: { a: "resource", slot: 0 } }];
  g.apply({ kind: "answer", accept: true });
  assert.equal(g.objective[0], 8);
  g.players[0].slots = ["fuel", "fuel", "fuel", null, null, null];
  g.supply.fuel = 2;
  g.stack = [{ t: "talks", seat: 0, passes: 0, made: [0, 0, 0] }];
  const out = g.options(g.stack[0])!.find((c) => c.kind === "export")!;
  g.apply(out);
  assert.deepEqual([g.objective[0], g.supply.fuel], [6, 5]);
});

test("Advocate: Guild Overseers allows Guild actions only in first or second place; Recover attaches a discarded Guild card, and a secure takes both", () => {
  const g = start("F4");
  const mining = g.courtDeck.find((c) => c.kind === "guild")!;
  g.courtDeck = g.courtDeck.filter((c) => c !== mining);
  g.courtDiscard.push(mining);
  g.players[0].guild.push(CAMPAIGN_COURT.find((c) => c.name === "Mining Interest")!);
  assert.ok(!g.actions(0, ["move"]).some((c) => c.kind === "recover"));
  assert.ok(!g.actions(0, ["build"]).some((c) => c.kind === "manufacture"));
  tycoon(g);
  assert.ok(g.actions(0, ["build"]).some((c) => c.kind === "manufacture"));
  const i = g.court.findIndex((c) => c.card.kind === "guild");
  const under = g.court[i].card;
  g.act(0, { kind: "recover", card: i });
  assert.deepEqual([g.objective[0], g.attachments.length, g.courtDiscard.length], [16, 1, 0]);
  g.court[i].agents[0] = 1;
  g.players[0].agents--;
  g.act(0, { kind: "secure", card: i });
  assert.ok(g.has(g.players[0], under.id) && g.has(g.players[0], mining.id));
  assert.equal(g.attachments.length, 0);
});

test("Partisan: seizing Provokes Outrage instead of discarding a card; getting the initiative advances 1, and an ambition won without its Outrage 2", () => {
  const g = start("F6");
  g.initiative = 1;
  g.stack = [{ t: "seize", seat: 0 }];
  assert.deepEqual(kinds(g.options(g.stack[0])), ["seize", "outrage"]);
  g.apply({ kind: "outrage", resource: "weapon" });
  assert.deepEqual([g.seized, g.players[0].outrage], [0, ["weapon"]]);
  g.stack = [];
  g.endRound();
  assert.deepEqual([g.initiative, g.objective[0]], [0, 10]);
  g.won(0, "warlord", 3);
  assert.equal(g.objective[0], 10);
  g.won(0, "tycoon", 3);
  assert.equal(g.objective[0], 8);
});

test("Partisan: Informants trades highest action cards with a Rival, once a turn; a tie is the giver's choice, and Events don't count", () => {
  const g = start("F6");
  const card = (number: number, suit: Suit = "construction") => ({ suit, number, pips: 2 });
  const event = { suit: "administration" as const, number: -1, pips: 0, event: true as const };
  g.players[0].hand = [card(2), card(5), event];
  g.players[1].hand = [card(6), card(6, "mobilization"), card(3)];
  g.players[0].agents = 0;
  assert.deepEqual(g.actions(0, ["influence"]), [
    { kind: "spy", to: 1, card: card(5) },
    { kind: "spy", to: 2, card: card(5) },
  ]);
  g.act(0, { kind: "spy", to: 1, card: card(5) });
  assert.deepEqual(g.decision(), { seat: 1, options: [card(6), card(6, "mobilization")].map((c) => ({ kind: "hand", card: c })) });
  g.apply({ kind: "hand", card: card(6, "mobilization") });
  assert.deepEqual(g.players[0].hand, [card(2), event, card(6, "mobilization")]);
  assert.deepEqual(g.players[1].hand, [card(6), card(3), card(5)]);
  assert.deepEqual(g.actions(0, ["influence"]), []);
  g.spied = false;
  g.players[0].hand = [event];
  assert.deepEqual(g.actions(0, ["influence"]), []);
});

test("Admiral: Imperial Officers ignores the Presence and Movement Laws; Imperial ships placed while winning and Trophies taken with them advance", () => {
  const g = start("F7");
  assert.equal(g.first, 0);
  const s = g.fresh.findIndex((_, s) => g.fresh[s][g.E] && !g.present(s, 0));
  assert.ok(g.controls(s, 0));
  assert.ok(g.actions(0, ["move"]).some((c) => c.kind === "move" && c.from === s && !c.fresh && c.imperial?.[0] === 1));
  const port = g.buildings.findIndex((bs) => bs.some((b) => b?.owner === 0));
  g.buildings[port].find((b) => b?.owner === 0)!.kind = "starport";
  g.stack = g.fateEdicts();
  assert.ok(g.options(g.stack[0])!.some((c) => c.kind === "foundry" && c.system === port));
  const [loyal, imperial] = [g.fresh[port][0], g.fresh[port][g.E]];
  g.apply({ kind: "foundry", system: port, piece: "fresh" });
  assert.deepEqual([g.fresh[port][0], g.fresh[port][g.E], g.objective[0]], [loyal - 1, imperial + 1, 13]);
  assert.ok(!g.options(g.stack[0])?.some((c) => c.kind === "foundry" && c.system === port));
  tycoon(g);
  g.placed(2);
  assert.equal(g.objective[0], 11);
  g.battle = { attacker: 0, defender: g.B, system: port, roll: face(""), razed: [], kept: [], fresh: true, assaults: 0, assault: null, imperial: true };
  g.trophy(0, g.B, SHIP);
  assert.equal(g.objective[0], 10);
  const i = g.court.findIndex((c) => c.card.kind === "guild");
  g.court[i].agents[1] = 2;
  g.players[1].agents -= 2;
  g.take(0, i, "trophies");
  assert.deepEqual([g.objective[0], g.players[0].trophies[1][AGENT]], [8, 2]);
  g.outlaw(0);
  assert.ok(!g.has(g.players[0], "F702") && !g.controls(s, 0));
});

test("random campaigns play Act I to its intermission, and every piece stays accounted for", () => {
  for (let seed = 0; seed < 300; seed++) {
    const players = 2 + (seed % 3);
    const g = new Campaign({ players, rng: mulberry32(seed), policies: randomPolicy });
    for (let d = g.decision(); d; d = g.decision()) {
      g.apply(d.options[Math.floor(g.rng() * d.options.length)] as Choice);
      if (g.steps % 50 === 0) census(g);
    }
    census(g);
    assert.ok(g.over && g.chapter === 4, `seed ${seed}`);
  }
});

test("Caretaker: Golem Beacon takes Golems from controlled systems; a spent Golem advances 2, acts, and goes to a Rival's empty slot; a raid takes it back", () => {
  const g = start("F5");
  assert.deepEqual(
    g.golems.map((x) => [x.awake, g.clusters.includes(cluster(x.system!)), x.system! % 4]),
    Array(4).fill([false, false, 0]),
  );
  g.fresh[g.golems[0].system!][0] = 3;
  assert.ok(g.actions(0, ["influence"]).some((c) => c.kind === "awaken"));
  g.act(0, { kind: "awaken" });
  assert.deepEqual(g.golems[0], { awake: false, system: null, seat: 0 });
  tycoon(g);
  g.fresh[g.golems[1].system!][0] = 3;
  g.act(0, { kind: "awaken" });
  assert.deepEqual(g.golems[1], { awake: true, system: null, seat: 0 });
  g.won(0, "tycoon", 5);
  assert.equal(g.objective[0], 14);
  g.fateCrises();
  assert.ok(g.golems[0].awake);

  g.turn!.prelude = true;
  assert.ok(g.preludes(0).some((c) => c.kind === "golem" && c.golem === 0));
  const s = g.golems[2].system!;
  g.damaged[s][1] = 2;
  g.apply({ kind: "golem", golem: 0 });
  assert.equal(g.objective[0], 12);
  g.apply({ kind: "smite", system: s });
  assert.deepEqual([g.damaged[s][1], g.players[0].trophies[1][SHIP]], [0, 2]);
  const open = g.open(g.players[1]);
  g.apply({ kind: "lodge", to: 1 });
  assert.deepEqual([g.golems[0], g.open(g.players[1])], [{ awake: false, system: null, seat: 1 }, open - 1]);

  g.battle = { attacker: 0, defender: 1, system: s, roll: face(""), razed: [], kept: [], fresh: true, assaults: 0, assault: null };
  g.fresh[s][0] = 1;
  g.stack = [{ t: "raid", keys: 3 }];
  assert.ok(g.options(g.stack[0])!.some((c) => c.kind === "snatch" && c.golem === 0));
  g.apply({ kind: "snatch", golem: 0 });
  assert.deepEqual([g.golems[0].seat, g.open(g.players[1])], [0, open]);
});

test("Caretaker: Stone-Speakers ends the turn on a declare, takes Rivals' Golems and rolls the event die", () => {
  const g = start("F5");
  g.golems[3] = { awake: true, system: null, seat: 2 };
  g.declare(0, "keeper");
  assert.deepEqual(kinds(g.options(g.stack.at(-1)!)), ["stop", "hush"]);
  g.apply({ kind: "hush" });
  assert.deepEqual([g.turn!.pips, g.golems[3].seat], [0, 0]);
  assert.equal(g.stack.at(-1)!.t, g.rolled.edict ? "act" : "crises");
});

test("Believer: Teach attaches the top Faithful card to a Guild card of a Loyal city's suit and scraps an action card; a secure draws it", () => {
  const g = start("F8");
  assert.deepEqual([g.objective[0], g.faith.length], [9, 9]);
  g.won(0, "tycoon", 5);
  assert.equal(g.objective[0], 8);
  const type = TYPE[g.buildings.findIndex((bs) => bs.some((b) => b?.owner === 0 && b.kind === "city"))]!;
  const guild = { ...CAMPAIGN_COURT[0], suit: type };
  g.court[1] = { card: guild, agents: [0, 0, 0] };
  const three = { suit: "construction" as const, number: 3, pips: 3 };
  g.discard = [{ suit: "administration", number: -1, pips: 0, event: true }, three];
  assert.ok(g.actions(0, ["influence"]).some((c) => c.kind === "teach" && c.card === 1));
  g.act(0, { kind: "teach", card: 1 });
  assert.deepEqual([g.faith.at(-1), g.attachments[0].card.id, g.burned, g.discard.length], [8, "FAITH9", [three], 1]);
  assert.ok(!g.cards().some((c) => c.suit === "construction" && c.number === 3));
  g.won(0, "tycoon", 5);
  assert.equal(g.objective[0], 7);
  g.court[1].agents[0] = 1;
  g.players[0].hand = [];
  g.act(0, { kind: "secure", card: 1 });
  assert.deepEqual([g.players[0].hand, g.joined, g.attachments], [[FAITHFUL[8]], [9], []]);
  assert.ok(g.cards().some((c) => c.faithful && c.number === 9));
});

test("Believer: a Faithful card leads on either side and declares any ambition; Faithful Disciples adds a pip; only the same side Surpasses, and a 7 doesn't seize", () => {
  const g = start("F8");
  tycoon(g);
  g.markers.forEach((m) => (m.box = null));
  g.turn = null;
  g.initiative = 0;
  g.players[0].hand = [FAITHFUL[2]];
  g.stack = [{ t: "lead" }];
  const leads = g.options(g.stack[0])!;
  assert.equal(leads.length, 2 * 6 + 1);
  const wisdom = { ...FAITHFUL[2], suit: "wisdom" as const };
  g.apply({ kind: "lead", card: wisdom, declare: "tycoon" });
  assert.deepEqual([g.players[0].hand, g.lead], [[], wisdom]);
  assert.deepEqual(
    g.stack.findLast((t) => t.t === "turn"),
    { t: "turn", seat: 0, card: wisdom, suit: "wisdom", pips: 4, mode: "lead" },
  );

  g.leadNumber = 3;
  g.players[1].hand = [FAITHFUL[6], FAITHFUL[1]];
  const follow = g.options({ t: "follow", seat: 1 })!;
  const zeal7 = FAITHFUL[6];
  const wisdom7 = { ...zeal7, suit: "wisdom" as const };
  assert.deepEqual(
    follow.filter((c) => c.kind === "play" && c.card.number === 7),
    [
      { kind: "play", card: zeal7, mode: "copy" },
      { kind: "play", card: zeal7, mode: "pivot" },
      { kind: "play", card: wisdom7, mode: "surpass" },
    ],
  );
  g.stack = [{ t: "follow", seat: 1 }];
  g.apply({ kind: "play", card: wisdom7, mode: "surpass" });
  assert.deepEqual([g.seized, g.stack.at(-1)], [null, { t: "seize", seat: 1 }]);
  assert.deepEqual(g.players[1].hand, [FAITHFUL[1]]);
});
