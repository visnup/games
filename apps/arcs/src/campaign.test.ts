import assert from "node:assert/strict";
import { test } from "node:test";
import { ARSENAL, BUNKER, Campaign, CELLS, type Deal, EDICTS, GOLEMS, HOARD, proposal, SYMPATHY, TRUST, TWISTED, VAULT, WELL } from "./campaign.ts";
import { TRY } from "./fated.ts";
import { AMBITIONS, deck, FAITHFUL, type Suit } from "./cards.ts";
import { COURT } from "./court.ts";
import { ACT_ENDS, asks, describe, ended, faceDown, prints, row, say, SCORED, unsaid } from "./describe.ts";
import { ALL_FATES, CAMPAIGN_CARDS, CAMPAIGN_COURT, dealtIn, FAITH, FATE_CARDS, LIAISONS, LORE_COURT, lores, REFUGEES } from "./fates.ts";
import { AGENT, CITY, type Choice, face, Game, mulberry32, type Of, PIECE, RAID, randomPolicy, SHIP, STARPORT } from "./game.ts";
import { HALLS_CARDS } from "./halls.ts";
import { LEADERS, LORE } from "./leaders.ts";
import { cluster, isGate, type Resource, RESOURCES, SYSTEMS, TYPE } from "./map.ts";
import { campaignCensus as census, card, court, turn } from "./test.ts";

/** Every Fate's Edicts at once, as if none changed what the next one does. */
const fateEdicts = (g: Campaign) => EDICTS.filter((k) => k > 3).flatMap((k) => g.edict(k));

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
  g.turn = { seat: 0, suit: "administration", pips: 3, mode: "lead", prelude: false, weapon: false, taxed: [], built: [], spent: [], preludes: 0, secured: [], fenced: 0, summoned: false };
  return g;
}
/** Card `id`'s Crisis, as if it were in the Court. */
function crisis(g: Campaign, id: string) {
  const card = CAMPAIGN_CARDS.get(id)!;
  g.court.push({ card, agents: g.players.map(() => 0) });
  g.crisis(card);
  if (g.court.at(-1)!.card === card) g.court.pop();
}
/** What `seat` would count for `a` without their lore. */
function loreless(g: Campaign, a: (typeof AMBITIONS)[number], seat: number) {
  const p = g.players[seat];
  const { lore } = p;
  p.lore = [];
  const k = g.count(a, seat);
  p.lore = lore;
  return k;
}
/** Seat 0 wins a declared Tycoon. */
function tycoon(g: Campaign) {
  g.markers[0].box = "tycoon";
  g.players.forEach((p, seat) => (p.slots = p.slots.map((_, i) => (seat === 0 && i < 2 ? "fuel" : null))));
}
/** Returns `owner`'s ships in `s` to their supply. */
const lift = (g: Campaign, s: number, owner: number) => (g.restore(owner, SHIP, g.ships(s, owner)), (g.fresh[s][owner] = g.damaged[s][owner] = 0));
const kinds = (options: Choice[] | null) => [...new Set((options ?? []).map((c) => c.kind))];

test("Fates: each player chooses secretly, and the choices reveal together", () => {
  const g = new Campaign({ players: 3, rng: mulberry32(7), first: 0 });
  while (g.stack.at(-1)!.t !== "fate") g.apply(g.decision()!.options[0]);
  g.apply(g.decision()!.options[0]);
  assert.deepEqual(g.fate, [null, null, null]);
  while (g.stack.some((t) => t.t === "fate")) g.apply(g.decision()!.options[0]);
  assert.ok(g.fate.every(Boolean));
});

test("Steward: the First Regent advances by the Power an ambition wins, and Imperial Authority taxes a Rival Regent's city without a Captive", () => {
  const g = start("F1");
  assert.equal(g.first, 0);
  assert.deepEqual([g.objective[0], g.knows(0, "F102"), g.has(0, "F103")], [17, true, true]);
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

test("CC10 Trade: a Regent may Trade with a Rival Regent at Imperial ships, where the Truce Law stops a tax", () => {
  // the user ruled 2026-12-28: "you're not taxing nor stealing"
  const g = start("F1");
  const s = TYPE.indexOf("weapon");
  g.regent.fill(true);
  for (const x of [g.fresh, g.damaged]) x[s].fill(0);
  g.buildings[s] = [{ owner: 1, kind: "city", damaged: false }];
  [g.fresh[s][0], g.fresh[s][g.E]] = [1, 1];
  g.players[0].lore = [];
  g.players[0].guild = [court("BC23")];
  g.players[0].slots = ["relic", null, null, null, null, null];
  g.players[1].slots = ["weapon", null, null, null, null, null];
  turn(g, 0);
  const there = () => g.actions(0, ["tax"]).flatMap((c) => ((c.kind === "tax" || c.kind === "trade") && c.system === s ? [c.kind] : []));
  assert.deepEqual(there(), ["trade"]);
  g.regent[1] = false;
  assert.deepEqual(there(), ["tax", "trade"]);
});

test("F102 Imperial Authority", () => {
  // Rules FAQ on 23.1.15: "like they are Loyal" means "you do not need to control the buildings' and in the case of taxing 'you don't take a Captive.'"
  const g = start("F1");
  const s = g.buildings.findIndex((bs, s) => g.fresh[s][g.E] && bs.some((b) => b?.kind === "city"));
  const slot = g.buildings[s].findIndex((b) => b?.kind === "city");
  g.buildings[s][slot]!.owner = 1;
  g.regent[1] = false;
  g.fresh[s][0] = 5;
  assert.ok(g.controls(s, 0));
  g.act(0, { kind: "tax", system: s, slot });
  assert.equal(g.players[0].captives[1], 0);
});

test("AID10A Control Array", () => {
  // AID10A: "you may tax any citires in its cluster like they are Loyal. (Don't take Captives.)"
  const g = start();
  const s = g.buildings.findIndex((bs, s) => !g.fresh[s][g.E] && bs.some((b) => b?.kind === "city"));
  const slot = g.buildings[s].findIndex((b) => b?.kind === "city");
  g.buildings[s][slot]!.owner = 1;
  const gate = s - (s % 4);
  g.flagship[0] = { system: gate, upgrades: [null, null, { kind: "city", damaged: false }, null, null, null], armor: Array(6).fill(null) };
  g.fresh[gate][0]++;
  g.fresh[s] = g.fresh[s].map(() => 0);
  g.fresh[s][0] = 3;
  assert.ok(g.controls(s, 0));
  g.act(0, { kind: "tax", system: s, slot });
  assert.equal(g.players[0].captives[1], 0);
});

test("F505 Golems", () => {
  // 9.2.1: "you may rearrange any resources in your resource slots, but you must discard resources you cannot hold." F505: "Golems fill resource slots and can be discarded, rearranged, and spent for actions like resources."
  const g = fated("F5");
  const [p, q] = g.players;
  g.golems.forEach((x) => Object.assign(x, { system: null, seat: null, slot: null }));
  p.cities = 4;
  p.slots = ["fuel", "material", null, null, null, null];
  g.supply.fuel--;
  g.supply.material--;
  g.golems[0] = { kind: 0, awake: true, system: null, seat: 0, slot: 2 };
  q.slots = q.slots.map(() => null);
  g.stack = [];
  p.cities++;
  g.fit(0);
  const d = g.decision()!;
  assert.ok(d.options.length > 1);
  g.apply(d.options.find((c) => c.kind === "shed")!);
  const lodge = g.decision()!;
  g.apply(lodge.options.find((c) => c.kind === "lodge" && c.to === 1)!);
  assert.deepEqual([g.golems[0].seat, g.golems[0].awake, [...p.slots, ...p.extra].filter(Boolean).sort()], [1, false, ["fuel", "material"]]);
});

test("F505 Golems: a Golem past the open slots is discarded to a Rival's empty slot, or onto its holder's Hearth", () => {
  // 9.2.1.1: "rearrange and discard resources as described in 9.2.1". F505: "When a Golem is spent or discarded, flip it to Sleeping and place it in a Rival's empty resource slot."
  const g = fated("F5");
  const [p, q] = g.players;
  g.golems.forEach((x) => Object.assign(x, { system: null, seat: null, slot: null }));
  p.cities = 3;
  p.slots = p.slots.map(() => null);
  g.golems[0] = { kind: 0, awake: true, system: null, seat: 0, slot: 2 };
  g.golems[1] = { kind: 1, awake: true, system: null, seat: 0, slot: 3 };
  g.golems[2] = { kind: 2, awake: true, system: null, seat: 0, slot: 0 };
  g.golems[3] = { kind: 3, awake: true, system: null, seat: 0, slot: 1 };
  q.slots = q.slots.map(() => null);
  g.stack = [];
  p.cities++;
  g.fit(0);
  const d = g.decision()!;
  assert.deepEqual(d.options.map((c) => c.kind === "shed" && c.golem).sort(), [0, 1, 2, 3]);
  g.apply({ kind: "shed", golem: 1 });
  g.apply(g.decision()!.options.find((c) => c.kind === "lodge" && c.to === 1)!);
  assert.deepEqual([g.golems[1].seat, g.golems[1].awake, g.decision()], [1, false, null]);
  assert.ok(g.golems.filter((x) => x.seat === 0).every((x) => x.slot! < g.open(p)));

  const h = fated("F5");
  h.golems.forEach((x) => Object.assign(x, { system: null, seat: null, slot: null }));
  h.players[0].cities = 3;
  h.players[0].slots = h.players[0].slots.map(() => null);
  h.players[0].lore.push("F503");
  for (let k = 0; k < 4; k++) h.golems[k] = { kind: k, awake: true, system: null, seat: 0, slot: k };
  h.stack = [];
  h.players[0].cities++;
  h.fit(0);
  assert.deepEqual([h.decision(), h.golems[3].seat, h.golems[3].slot], [null, 0, null]);
});

test("F505 Golems in setup", () => {
  // F505, a Law: "In Act II/III setup, Golems flip to Awake." 21.7.2.5: "Keep all of the cards in the rules booklet."
  const g = start("F5");
  g.fate[0] = "F2";
  g.golems.forEach((x) => Object.assign(x, { awake: false, system: null, seat: null, slot: null }));
  g.golems[0] = { kind: 0, awake: false, system: null, seat: 1, slot: 0 };
  g.next();
  assert.equal(g.golems[0].awake, true);
  g.golems[0].awake = false;
  g.next();
  assert.equal(g.golems[0].awake, true);
});

test("F506 Protector", () => {
  // F506: "Protector: Repair any ships of your choice." No number, no owner.
  const g = start("F5");
  g.golems.forEach((x) => Object.assign(x, { system: null, seat: null, slot: null }));
  g.golems[1] = { kind: 1, awake: true, system: null, seat: 0, slot: null };
  g.damaged = g.damaged.map((r) => r.map(() => 0));
  const [a, b] = [1, 2];
  g.damaged[a][0] = 1;
  g.damaged[b][0] = 1;
  g.damaged[a][1] = 3;
  g.damaged[b][g.E] = 1;
  g.turn!.prelude = true;
  g.apply({ kind: "golem", golem: 1 });
  g.apply({ kind: "salve", owner: 0, system: a });
  g.apply({ kind: "salve", owner: 1, system: a });
  g.apply({ kind: "salve", owner: 1, system: a });
  g.apply({ kind: "salve", owner: g.E, system: b });
  g.apply({ kind: "stop" });
  assert.deepEqual([g.damaged[a][0], g.damaged[b][0], g.damaged[a][1], g.damaged[b][g.E]], [0, 1, 1, 0]);
});

test("R28.b Flagship build", () => {
  // 7.2.2: "When you build anything in a system that is controlled by anyone other than you, place the piece damaged."
  const g = start();
  const s = g.fresh.findIndex((r, s) => isGate(s) && !r[g.E] && s < 24);
  g.fresh[s] = g.fresh[s].map(() => 0);
  g.damaged[s] = g.damaged[s].map(() => 0);
  g.flagship[0] = { system: s, upgrades: Array(6).fill(null), armor: Array(6).fill(null) };
  g.fresh[s][0] = 1;
  for (const [rival, damaged] of [
    [2, 1],
    [1, 0],
  ]) {
    g.fresh[s][1] = rival;
    g.damaged[s][0] = 0;
    g.craned = 0;
    g.act(0, { kind: "build", system: s, piece: "ship", flagship: true });
    assert.equal(g.damaged[s][0], damaged);
  }
  g.fresh[s][1] = 0;
  g.fresh[s][g.E] = 1;
  g.regent[0] = false;
  g.damaged[s][0] = 0;
  g.craned = 0;
  g.act(0, { kind: "build", system: s, piece: "ship", flagship: true });
  assert.equal(g.damaged[s][0], 1);
});

test("R33.a Flagship with no ships", () => {
  // Rules FAQ on 20.1.1: "Place 3 ships in any gate". 20.1.1: "Place a Loyal Flagship piece in a system with Loyal pieces."
  const g = start();
  g.fresh = g.fresh.map((r) => r.with(0, 0));
  g.damaged = g.damaged.map((r) => r.with(0, 0));
  g.players[0].ships = 15;
  const home = g.buildings.findIndex((bs) => bs.some((b) => b?.owner === 0));
  const gate = home < 20 ? 20 : 0;
  g.stack = [{ t: "flagship", seat: 0 }];
  g.apply({ kind: "flagship", system: gate });
  assert.equal(g.fresh[gate][0], 3);
  assert.ok(g.options(g.stack.at(-1)!)!.some((c) => c.kind === "flagship" && c.system === home));
  g.apply({ kind: "flagship", system: home });
  assert.deepEqual([g.flagship[0]!.system, g.fresh[home][0], g.fresh[gate][0]], [home, 1, 3]);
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
  // Imperial ships keep a system from an Outlaw
  const controlled = g.fresh.filter((_, s) => g.holds(s, 0)).length;
  assert.ok(controlled < g.fresh.filter((_, s) => g.controller(s) === 0).length);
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
  assert.equal(g.count("keeper", 0), 2 + g.players[0].slots.filter((r) => r === "relic").length);
  // "The intended rearrange window is when you take a resource in any way" (LederCards/cards#176)
  assert.deepEqual(g.stack.at(-1), { t: "arrange", seat: 0 });
  assert.ok(g.deals(0, 1).some((d) => d.a === "league"));
  g.fateCrises();
  assert.deepEqual([g.league, g.supply.relic], [[], relic]);
  g.players[1].slots[0] = "fuel";
  g.supply.fuel--;
  g.lent = [[], ["relic"], []];
  g.stack = [{ t: "answer", seat: 1, from: 0, give: null, get: { a: "resource", slot: 0 } }];
  g.apply({ kind: "answer", accept: true });
  assert.deepEqual([g.objective[0], g.lent[1]], [8, ["relic"]]);
  // a returned Relic the Magnate gave doesn't advance
  g.players[1].slots[1] = "relic";
  g.supply.relic--;
  g.stack = [{ t: "answer", seat: 1, from: 0, give: null, get: { a: "resource", slot: 1 } }];
  g.apply({ kind: "answer", accept: true });
  assert.deepEqual([g.objective[0], g.lent[1]], [8, []]);
  g.players[0].slots = ["fuel", "fuel", "fuel", null, null, null];
  g.supply.fuel = 2;
  g.stack = [{ t: "talks", seat: 0, passes: 0, made: [0, 0, 0] }];
  const out = g.options(g.stack[0])!.find((c) => c.kind === "export")!;
  g.apply(out);
  assert.deepEqual([g.objective[0], g.supply.fuel], [6, 5]);
});

test("Summit: the talks remember each refused proposal", () => {
  const g = start("F3");
  const get = { a: "resource", slot: 0 } as const;
  g.stack = [
    { t: "talks", seat: 1, passes: 0, made: [1, 0, 0] },
    { t: "answer", seat: 1, from: 0, give: { a: "favor" }, get },
  ];
  g.apply({ kind: "answer", accept: false });
  assert.deepEqual((g.stack[0] as { refused?: string[] }).refused, [proposal(0, 1, { a: "favor" }, get)]);
});

test("Magnate bot: in a Summit, offers a Favor for the resource it holds most of, and asks for it", () => {
  const g = start("F3", "F2", "F6");
  g.players[0].slots = ["fuel", "fuel", null, null, null, null];
  g.players[1].slots = ["material", null, null, null, null, null];
  g.players[2].slots = ["relic", "fuel", null, null, null, null];
  g.stack = [{ t: "talks", seat: 0, passes: 0, made: [0, 0, 0] }];
  const d = g.decision()!;
  const offer = d.options[TRY.monopoly(g, d)!];
  assert.deepEqual(offer, { kind: "offer", to: 2, deal: { a: "favor" } });
  g.apply(offer);
  const e = g.decision()!;
  assert.deepEqual(e.options[TRY.monopoly(g, e)!], { kind: "ask", deal: { a: "resource", slot: 1 } });
  // refused, it doesn't offer again
  g.stack = [{ t: "talks", seat: 0, passes: 0, made: [1, 0, 0], refused: [proposal(0, 2, { a: "favor" }, { a: "resource", slot: 1 })] }];
  assert.equal(TRY.monopoly(g, g.decision()!), undefined);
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
  const council = g.court.findIndex((c) => c.card.kind === "council");
  g.court[council].agents.fill(0);
  g.session = false;
  // the rules FAQ on 13.2 lets a card attach to the Council on its Decided side (both judges, 2026-12-28)
  assert.ok(g.actions(0, ["move"]).some((c) => c.kind === "recover" && c.card === council));
  g.session = true;
  assert.ok(g.actions(0, ["move"]).some((c) => c.kind === "recover" && c.card === council));
  const i = g.court.findIndex((c) => c.card.kind === "guild");
  const under = g.court[i].card;
  g.act(0, { kind: "recover", card: i });
  assert.deepEqual([g.objective[0], g.attachments.length, g.courtDiscard.length], [16, 1, 0]);
  g.court[i].agents[0] = 1;
  g.players[0].agents--;
  g.act(0, { kind: "secure", card: i });
  assert.ok(g.has(0, under.id) && g.has(0, mining.id));
  assert.equal(g.attachments.length, 0);
});

test("Advocate: a Guild card whose Prelude discards it may be discarded with no effect, which advances 3 with Guild Overseers", () => {
  const g = start("F4");
  const mining = CAMPAIGN_COURT.find((c) => c.name === "Mining Interest")!;
  g.players[0].guild.push(mining);
  tycoon(g);
  g.turn = { seat: 0, suit: "administration", pips: 3, mode: "lead", prelude: true, weapon: false, taxed: [], built: [], spent: [], preludes: 0, secured: [], fenced: 0, summoned: false };
  const empty = g.preludes(0).filter((c) => c.kind === "prelude" && c.empty);
  assert.deepEqual(empty, [{ kind: "prelude", card: mining.id, empty: true }]);
  const before = g.objective[0];
  g.prelude(0, empty[0] as Of<"prelude">);
  assert.deepEqual([g.objective[0], g.has(0, mining.id), g.courtDiscard.at(-1)?.id], [before - 3, false, mining.id]);
  // "a Guild card that discards itself" (F401B): a Union does at the round's end, and a Liaison attaches
  g.played = [{ seat: 0, card: { suit: "construction", number: 4, pips: 3 }, up: true, mode: "lead" } as unknown as (typeof g.played)[number]];
  g.players[0].guild.push(CAMPAIGN_COURT.find((c) => c.name === "Construction Union")!);
  g.prelude(0, { kind: "prelude", card: g.players[0].guild.at(-1)!.id, target: 0 });
  assert.equal(g.objective[0], before - 6);
  g.players[0].guild.push(CAMPAIGN_CARDS.get("F405")!);
  g.court[0].agents.fill(0);
  g.prelude(0, { kind: "prelude", card: "F405", target: 0 });
  assert.deepEqual([g.objective[0], g.attachments.at(-1)?.card.id], [before - 6, "F405"]);
});

test("Peacekeeper Act III: the Ceasefires come in turn order with the C Fates' Resettle", () => {
  // 3.3.6: "If player setups affect each other, resolve them in turn order." (LederCards/cards#64)
  for (const first of [0, 1]) {
    const g = start();
    [g.era, g.fate, g.initiative, g.regent, g.first] = [2, ["F24", "F15", "F16"], first, [false, false, false], null];
    for (const m of [g.fresh, g.damaged]) for (const row of m) row.fill(0);
    g.buildings = g.buildings.map((bs) => bs.map(() => null));
    for (const p of g.players) [p.ships, p.cities, p.starports] = [15, 5, 5];
    const at = 4 * g.blocked.findIndex((_, c) => !g.blocked[4 * c]) + 1;
    const away = (at + 8) % 24;
    [g.fresh[at][1], g.fresh[away][0], g.players[1].ships, g.players[0].ships] = [1, 1, 14, 14];
    g.flagship[0] = { system: away, upgrades: Array(6).fill(null), armor: Array(6).fill(null) };
    g.stack = [];
    g.next();
    for (let d = g.decision()!; g.stack.at(-1)!.t !== "lead"; d = g.decision()!) g.apply(d.options.find((c) => c.kind === "uproot" || ("system" in c && c.system === at)) ?? d.options[0]);
    assert.ok(!g.holds(at, 1), "the Judge took it");
    assert.equal(g.peace[cluster(at)], first === 1);
  }
});
test("Overlord Act III: the ships they place for Outrage come in turn order with the Ceasefires", () => {
  // 3.3.6: "If player setups affect each other, resolve them in turn order."
  for (const first of [0, 1]) {
    const g = start();
    [g.era, g.fate, g.initiative, g.regent, g.first] = [2, ["F17", "F15", "F16"], first, [false, false, false], null];
    for (const m of [g.fresh, g.damaged]) for (const row of m) row.fill(0);
    g.buildings = g.buildings.map((bs) => bs.map(() => null));
    for (const p of g.players) [p.ships, p.cities, p.starports, p.outrage] = [15, 5, 5, []];
    const at = 4 * g.blocked.findIndex((_, c) => !g.blocked[4 * c]) + 1;
    [g.fresh[at][1], g.players[1].ships] = [1, 14];
    g.stack = [];
    g.next();
    for (let d = g.decision()!; g.stack.at(-1)!.t !== "lead"; d = g.decision()!) g.apply(d.options.find((c) => c.kind === "dread" && c.system === at) ?? d.options[0]);
    assert.ok(g.holds(at, 0), "the Overlord took it");
    assert.equal(g.peace[cluster(at)], first === 1);
  }
});

test("Guild Envoys Depart refills a 2-player Court to 4", () => {
  const g = new Campaign({ players: 2, rng: mulberry32(3), first: 0, fates: ["F2", "F3"] });
  for (let d = g.decision()!; g.stack.at(-1)!.t !== "lead"; d = g.decision()!) g.apply(d.options[0]);
  g.court.forEach((c) => c.agents.fill(0));
  g.stack = [{ t: "envoys" }];
  g.decision();
  assert.equal(g.court.length, 4);
});

test("Guild Overseers bars every Guild card's action outside first or second place, and Guild Investigators recovers without it", () => {
  const g = start();
  const p = g.players[0];
  g.court.forEach((c) => c.agents.fill(0));
  const mining = g.courtDeck.findIndex((c) => c.kind === "guild");
  g.courtDiscard.push(...g.courtDeck.splice(mining, 1));
  p.guild.push(FATE_CARDS.F402);
  assert.ok(g.actions(0, ["move"]).some((c) => c.kind === "recover"));
  p.guild.push(FATE_CARDS.F403, FATE_CARDS.F602, FATE_CARDS.F227);
  const s = g.buildings.findIndex((bs, s) => !g.fresh[s][g.E] && bs.some((b) => b?.owner === g.F && b.kind === "city" && !b.damaged));
  g.damaged[s][1]++;
  g.players[1].ships--;
  const guild = () => g.actions(0, ["move", "influence", "battle"]).filter((c) => ["recover", "spy", "revolt"].includes(c.kind));
  assert.deepEqual(guild(), []);
  tycoon(g);
  assert.deepEqual(kinds(guild()).sort(), ["recover", "revolt", "spy"]);
});

test("Freedom Fighters: under an Armistice, a Member can't Incite Revolt against Members", () => {
  const g = start();
  g.players[0].guild.push(FATE_CARDS.F227);
  const s = g.buildings.findIndex((bs, s) => !g.fresh[s][g.E] && bs.some((b) => b?.owner === g.F && b.kind === "city" && !b.damaged));
  g.damaged[s][1]++;
  g.players[1].ships--;
  g.members = [true, true, false];
  g.attachments.push({ under: g.court[0].card, card: FATE_CARDS.F216 });
  const revolts = () => g.actions(0, ["battle"]).filter((c) => c.kind === "revolt" && c.system === s);
  assert.deepEqual(revolts(), []);
  g.damaged[s][2]++;
  g.players[2].ships--;
  // "When Armistice is in court, can I use this if it would destroy a ship of a Commonwealth member? A: No" (LederCards/cards#102)
  assert.deepEqual(revolts(), []);
  g.damaged[s][1]--;
  g.players[1].ships++;
  assert.equal(revolts().length, 1);
});

test("Knowledge Set Free transfers any lore card, and the Golems on the Golem Hearth go with it", () => {
  const g = start();
  g.laws.push("F514");
  const [p, q] = g.players;
  p.lore = [...p.lore, "F503", "F2002"];
  g.golems[0] = { kind: 0, awake: true, system: null, seat: 0, slot: null };
  const lore = g.deals(0, 1).flatMap((d) => (d.a === "lore" ? [d.id] : []));
  assert.ok(lore.includes("F503") && lore.includes("F2002"));
  g.deal(0, 1, { a: "lore", id: "F503" });
  assert.deepEqual([q.lore.includes("F503"), p.lore.includes("F503"), g.golems[0].seat, g.golems[0].slot, g.hearth()], [true, false, 1, null, 1]);
});

test("Edenguard and Blightkin wins are ambition wins: Vow of Survival pays second place, and Keep the People Safe advances", () => {
  const g = start();
  g.era = 3;
  g.fate[0] = "F18";
  g.thirdSetup(0);
  const p = g.players[0];
  for (let s = 0; s < 24; s++) for (let o = 0; o <= g.E; o++) lift(g, s, o);
  const land = TYPE.findIndex((r) => r === "material" || r === "fuel");
  g.fresh[land][0] = 1;
  p.ships--;
  g.markers.forEach((m) => (m.box = null));
  g.markers[0].box = "edenguard";
  g.bunkers = [land];
  g.worn = [0];
  p.captives[1] = 2;
  g.players[1].agents -= 2;
  const [power, objective] = [p.power, g.objective[0]];
  g.chapter = 1;
  g.endChapter();
  assert.deepEqual([p.power - power, g.objective[0], g.eden], [g.markers[0].second, objective - 1, [true, 0]]);
});

test("Balance the Reach counts a tie for first in Edenguard", () => {
  const g = start();
  g.era = 3;
  g.fate[0] = "F24";
  g.thirdSetup(0);
  for (let s = 0; s < 24; s++) for (let o = 0; o <= g.E; o++) lift(g, s, o);
  const lands = TYPE.flatMap((r, s) => (r === "material" || r === "fuel" ? [s] : []));
  for (const seat of [1, 2]) ((g.fresh[lands[seat]][seat] = 1), g.players[seat].ships--);
  g.markers.forEach((m) => (m.box = null));
  g.markers[0].box = "edenguard";
  g.objective[0] = 10;
  g.chapter = 1;
  g.endChapter();
  assert.deepEqual([g.eden, g.objective[0]], [[true, null], 9]);
});

test("Vow of Survival: the Survivalist chooses which Captives the Bunkers keep", () => {
  const g = start();
  g.era = 3;
  g.fate[0] = "F18";
  g.thirdSetup(0);
  const p = g.players[0];
  g.bunkers = [TYPE.findIndex(Boolean)];
  g.worn = [0];
  g.markers.forEach((m) => (m.box = null));
  g.markers[0].box = "tyrant";
  for (const o of [1, 2]) {
    p.captives[o] = 1;
    g.players[o].agents--;
  }
  g.chapter = 1;
  g.endChapter();
  const vow = g.stack.findLast((t) => t.t === "vow")!;
  assert.deepEqual([vow, p.captives], [{ t: "vow", seat: 0, left: 1, safe: [0, 1, 1] }, [0, 0, 0]]);
  g.stack = [vow];
  assert.deepEqual(g.options(vow), [
    { kind: "claim", what: "captive", of: 1, k: AGENT },
    { kind: "claim", what: "captive", of: 2, k: AGENT },
  ]);
  const agents = g.players[2].agents;
  g.apply({ kind: "claim", what: "captive", of: 2, k: AGENT });
  g.decision();
  assert.deepEqual([p.captives, g.players[2].agents, g.stack], [[0, 0, 1], agents - 1, []]);
});

test("Passage Storms attached to a Court card resolves its Crisis before its host's, and goes under the Court deck's top card", () => {
  const g = start();
  g.era = 3;
  g.fate[0] = "F22";
  g.thirdSetup(0);
  g.court = [{ card: FATE_CARDS.F905, agents: [0, 0, 0] }, ...g.court];
  g.attachments.push({ under: FATE_CARDS.F905, card: FATE_CARDS.F2206 });
  g.stack = [{ t: "crises", seat: 0, rolled: true, asked: true, cast: true }];
  g.auto(g.stack[0]);
  const vox = g.stack.toReversed().flatMap((t) => (t.t === "vox" ? [t.card.id] : []));
  assert.deepEqual(vox.slice(0, 2), ["F2206", "F905"]);
  g.crisis(FATE_CARDS.F2206);
  assert.deepEqual([g.attachments.some((x) => x.card.id === "F2206"), g.courtDeck[1].id], [false, "F2206"]);
});

test("Passage Storms: When Drawn, the player with initiative attaches it to a Court card, and the slot draws again", () => {
  const g = start();
  g.courtDeck.unshift(FATE_CARDS.F2206);
  const [k, next] = [g.court.length, g.courtDeck[1]];
  g.stack = [];
  g.refill(k);
  assert.deepEqual([g.court.length, g.court[k].card, g.attachments.at(-1)!.card.id, g.stack], [k + 1, next, "F2206", [{ t: "storms", seat: g.initiative, cause: "F2206" }]]);
  const options = g.options(g.stack[0])!;
  assert.ok(options.length === k + 1 - g.attachments.filter((x) => x.card.id !== "F2206").length && options.every((c) => c.kind === "shelf"));
  g.apply({ kind: "shelf", card: 0 });
  assert.deepEqual([g.attachments.at(-1)!.under, g.stack], [g.court[0].card, []]);
});

test("F2206 Passage Storms: drawn in a round that a Rival seized, the seizer attaches it", () => {
  // F2206: "The player with initiative attaches this to a card in the Court."
  // 5.2.3.1: "To seize the initiative, take the initiative marker and lay it down to show it is seized."
  const g = start();
  g.initiative = 0;
  g.lead = { suit: "administration", number: 3, pips: 3 };
  g.seizes(2);
  g.courtDeck.unshift(FATE_CARDS.F2206);
  g.stack = [];
  g.refill(g.court.length);
  assert.deepEqual(g.stack, [{ t: "storms", seat: 2, cause: "F2206" }]);
});

test("a seize between rounds moves the initiative marker at once: the seizer leads next, and a Rival may seize in that round", () => {
  // 5.2.3.1: "To seize the initiative, take the initiative marker and lay it down to show it is seized. For the rest of this round, players cannot seize the initiative."
  // No round is under way while an Edict resolves. Lords Gain Power (F1619) lets a Lord secure Song of Freedom there, which may seize.
  const g = start();
  g.initiative = 2;
  g.lead = null;
  g.stack = [{ t: "lead" }, { t: "initiative", seat: 0 }];
  g.decision();
  g.apply({ kind: "initiative" });
  assert.deepEqual([g.initiative, g.seized], [0, null]);
  assert.deepEqual([g.decision()!.seat, g.stack.at(-1)!.t], [0, "lead"]);
  assert.deepEqual([g.canSeize(0), g.canSeize(1)], [false, true]);
  // after a chapter's last round too
  g.stack = [{ t: "endChapter" }, { t: "initiative", seat: 1 }];
  g.decision();
  g.apply({ kind: "initiative" });
  assert.deepEqual([g.initiative, g.seized], [1, null]);
});

test("Green Vault and Arsenal Keepers take from a Demand for the Imperial Trust", () => {
  const g = start();
  const [p, q] = g.players;
  p.lore = [...p.lore, "F2002"];
  p.guild.push(FATE_CARDS.F1503);
  q.slots = ["fuel", "weapon", null, null, null, null];
  g.supply.fuel--;
  g.supply.weapon--;
  g.trust = [];
  g.govern = ["escalation", "war", "peace"];
  g.stack = [{ t: "demand", seat: 0, from: 1 }];
  g.apply({ kind: "demand", resource: "fuel" });
  const freeze = g.stack.at(-1)!;
  assert.deepEqual([freeze, g.options(freeze)], [{ t: "freeze", seat: 0, r: "fuel", trust: true }, [{ kind: "stop" }, { kind: "freeze" }]]);
  g.apply({ kind: "freeze" });
  assert.deepEqual([g.vault, g.trust], [["fuel"], []]);
  const arsenal = g.arsenal;
  g.stack = [{ t: "demand", seat: 0, from: 1 }];
  g.apply({ kind: "demand", resource: "weapon" });
  // F1503: "When you take a Weapon, you may place it here instead."
  assert.deepEqual(g.options(g.stack.at(-1)!)!.length, 2);
  g.apply({ kind: "stow", card: true });
  assert.deepEqual([g.arsenal, g.trust, q.slots[1]], [arsenal + 1, [], null]);
});

test("Shatter the Relics and a Rival's Relic Cartel are simultaneous, so the initiative holder picks the order", () => {
  const g = start();
  g.era = 3;
  g.fate[0] = "F19";
  g.thirdSetup(0);
  const p = g.players[0];
  g.called = [false, false, false, false, false];
  g.victors = [true];
  for (const r of p.slots) if (r) g.supply[r]++;
  p.slots = p.slots.map((_, i) => (i < 2 ? "relic" : null));
  g.supply.relic -= 2;
  g.hire(1, CAMPAIGN_CARDS.get("F311")!);
  g.initiative = 1;
  g.chapter = 1;
  g.stack = [];
  g.endChapter();
  const d = g.decision()!;
  assert.deepEqual(
    [d.seat, d.options],
    [
      1,
      [
        { kind: "precede", cartel: true },
        { kind: "precede", cartel: false },
      ],
    ],
  );
  g.apply({ kind: "precede", cartel: false });
  assert.deepEqual(
    g.options(g.stack.at(-1)!),
    // two copies at different raid costs, so the Redeemer picks which goes (the user ruled 2026-12-28)
    [
      { kind: "relics", k: 0 },
      { kind: "relics", k: 1, slots: [1] },
      { kind: "relics", k: 1, slots: [0] },
      { kind: "relics", k: 2 },
    ],
  );
  g.apply({ kind: "relics", k: 1 });
  g.decision();
  assert.ok(!p.slots.includes("relic"));
  census(g);
  // the Cartel reaches the Pirate Hoard too (RULINGS.md)
  g.grant(0, "F1202");
  g.hoard = ["relic"];
  g.supply.relic--;
  g.victors = [true];
  g.stack = [];
  g.endChapter();
  assert.deepEqual(kinds(g.decision()!.options), ["precede"]);
});

test("Shatter the Relics scraps Relics from the Trust too", () => {
  const g = start();
  const p = g.players[0];
  g.first = 0;
  g.trust = ["relic"];
  p.slots = ["relic", null, null, null, null, null];
  g.supply.relic -= 2;
  const removed = g.removed[RESOURCES.indexOf("relic")];
  g.stack = [{ t: "relics", seat: 0 }];
  // F1901B: "You may scrap any number of Relics you have", so the Redeemer picks which
  assert.equal(g.options(g.stack[0])!.length, 4);
  g.apply({ kind: "relics", k: 1, from: [1, 0, 0, 0, 0] });
  assert.deepEqual([g.trust, p.slots[0], g.removed[RESOURCES.indexOf("relic")]], [[], "relic", removed + 1]);
});

test("Shatter the Relics: the Redeemer picks which copy goes when their raid costs differ", () => {
  // the user ruled on 2026-12-28 that the player picks the copy for every payment
  const g = start();
  const p = g.players[0];
  g.first = null;
  p.slots = ["relic", "relic", null, null, null, null];
  g.supply.relic -= 2;
  g.stack = [{ t: "relics", seat: 0 }];
  const ways = g.options(g.stack[0])!.filter((c) => c.kind === "relics");
  assert.deepEqual(
    ways.map((c) => [c.k, c.slots]),
    [
      [0, undefined],
      [1, [1]],
      [1, [0]],
      [2, undefined],
    ],
  );
  assert.equal(new Set(ways.map((c) => describe(g, 0, c))).size, 4);
  g.apply(ways[2]);
  assert.deepEqual(p.slots.slice(0, 2), [null, "relic"]);
});

test("F402 Recover: a Guild card attaches to the Council tucked under a played card, and nothing slides out until it's secured again", () => {
  // the FAQ on 13.2: "It's technically still there" (judged 2026-12-29)
  const g = start("F4");
  const mining = g.courtDeck.find((c) => c.kind === "guild")!;
  g.courtDeck = g.courtDeck.filter((c) => c !== mining);
  g.courtDiscard.push(mining);
  g.players[0].guild.push(CAMPAIGN_COURT.find((c) => c.name === "Mining Interest")!);
  const [{ card: council }] = g.court.splice(
    g.court.findIndex((c) => c.card.kind === "council"),
    1,
  );
  [g.session, g.tucked] = [false, 1];
  const tucked = () => g.actions(0, ["move"]).find((c) => c.kind === "recover" && c.card === -1);
  tycoon(g); // Guild Overseers
  const c = tucked()!;
  assert.equal(describe(g, 0, c), "Recover a Guild card under Imperial Council");
  g.act(0, c);
  assert.deepEqual(g.attachments, [{ under: council, card: mining }]);
  assert.equal(tucked(), undefined);
  // a refill meanwhile draws from the deck
  const top = g.courtDeck[0];
  g.court.splice(0, 1);
  g.refill(0);
  assert.equal(g.court[0].card, top);
  g.convene();
  assert.ok(g.attachments.some((x) => x.under === g.court[0].card && x.card === mining));
});

test("Judge Sets Agenda declares through declare: the chosen marker, and Edenguard's offer", () => {
  const g = start();
  g.laws.push("F2004");
  g.markers.forEach((m) => (m.box = null));
  const marker = g.markers.findIndex((m, i) => g.markers.some((x, j) => j !== i && x.first > m.first));
  g.declared = false;
  g.stack = [{ t: "agenda", seat: 0 }];
  g.apply({ kind: "agenda", ambition: "tycoon", marker });
  assert.deepEqual([g.markers.map((m) => m.box).filter(Boolean), g.markers[marker].box, g.declared, g.stack.find((t) => t.t === "alt")], [["tycoon"], "tycoon", false, { t: "alt", seat: 0, marker }]);
});

test("Council Insiders and Librarians don't trigger on their own secure (card FAQ)", () => {
  const g = start();
  const p = g.players[0];
  const guild = CAMPAIGN_COURT.find((c) => c.name === "Mining Interest")!;
  g.court[1] = { card: CAMPAIGN_CARDS.get("F116")!, agents: [1, 0, 0] };
  g.attachments.push({ under: g.court[1].card, card: FATE_CARDS.F513 });
  p.agents--;
  g.stack = [];
  g.take(0, 1, "captives");
  assert.ok(g.has(p.seat, "F116") && g.has(p.seat, "F513") && !g.stack.some((t) => t.t === "insiders" || t.t === "librarians"));
  g.court[1] = { card: guild, agents: [1, 0, 0] };
  p.agents--;
  g.take(0, 1, "captives");
  assert.ok(g.stack.some((t) => t.t === "insiders") && g.stack.some((t) => t.t === "librarians"));
});

test("Plot to Kidnap attaches The Prophet", () => {
  const g = start();
  g.players[1].guild.push(FATE_CARDS.F825);
  const plot = CAMPAIGN_CARDS.get("F817")!;
  g.court[1] = { card: plot, agents: [0, 0, 0] };
  g.crisis(plot);
  assert.deepEqual([g.has(1, "F825"), g.attachments.at(-1)], [false, { under: plot, card: FATE_CARDS.F825 }]);
});

test("Plot to Kidnap attaches The Young Light from the card play area", () => {
  // F817 FAQ: "It *does* work if the card is in the card play area."
  const g = start();
  g.unions.push({ seat: 1, card: FATE_CARDS.F816, target: 0 });
  const plot = CAMPAIGN_CARDS.get("F817")!;
  g.court[1] = { card: plot, agents: [0, 0, 0] };
  g.crisis(plot);
  assert.deepEqual([g.unions, g.attachments.at(-1)], [[], { under: plot, card: FATE_CARDS.F816 }]);
});

test("Passage Storms destroys a damaged building in the Twisted Passage, and damages a fresh one", () => {
  // F2206: "Hit each piece in the Twisted Passage." RULINGS.md: "Nobody takes Trophies."
  const g = start();
  g.era = 3;
  g.fate[0] = "F22";
  g.thirdSetup(0);
  g.buildings[TWISTED] = [
    { owner: 1, kind: "city", damaged: true },
    { owner: 2, kind: "starport", damaged: false },
  ];
  g.players[1].cities--;
  g.players[2].starports--;
  const [cities, trophies] = [g.players[1].cities, JSON.stringify(g.players.map((p) => p.trophies))];
  g.court[0] = { card: FATE_CARDS.F2206, agents: [0, 0, 0] };
  g.crisis(FATE_CARDS.F2206);
  assert.deepEqual([g.buildings[TWISTED].filter(Boolean), g.players[1].cities], [[{ owner: 2, kind: "starport", damaged: true }], cities + 1]);
  assert.equal(JSON.stringify(g.players.map((p) => p.trophies)), trophies);
});

test("Act III setup turns the Doctrine to the Ideal with more markers whoever holds it", () => {
  const g = start();
  g.doctrine = "zeal";
  g.ideals = ["wisdom", "wisdom", "zeal", null, null];
  g.era = 3;
  g.fate[0] = "F24";
  g.thirdSetup(0);
  assert.equal(g.doctrine, "wisdom");
});

test("F318 Gain Monopolies: scrapped resources aren't in play", () => {
  // F318: "if they have more than half of the total resources of its type in play. ... Some Fates add resources or scrap them, removing them from play."
  const g = fated("F3");
  const i = RESOURCES.indexOf("relic");
  for (const p of g.players) p.slots = p.slots.map(() => null);
  g.monopolies.fill(null);
  // the Redeemer scrapped 2 Relics
  g.removed[i] = 2;
  g.supply.relic = 1;
  g.players[1].slots[0] = g.players[1].slots[1] = "relic";
  g.monopolize();
  assert.equal(g.monopolies[i], 1, "2 of the 3 in play");
});

test("F319 Monopoly Consent: a returned Favor forces the holder's consent to one Transfer in the Call to Order", () => {
  // F319: "In the Call to Order, the player who called the Summit may force the Monopoly holder's consent by returning 1 Favor of theirs to them."
  // judge 200: "One returned Favor forces consent for one Transfer, the one the caller is forcing in the Call to Order. It does not carry into Negotiations"
  const g = fated("F3");
  for (const p of g.players) p.slots = p.slots.map(() => null);
  g.monopolies = [1, null, null, null, null];
  // the cheapest slots, 1 key each
  g.players[2].slots[1] = g.players[2].slots[2] = "material";
  g.favors = [
    [0, 2, 2],
    [0, 0, 0],
    [0, 0, 0],
  ];
  g.forced = [];
  g.stack = [{ t: "endChapter" }, { t: "talks", seat: 0, passes: 0, made: [0, 0, 0] }, { t: "order", seat: 0, left: false, revived: false }];
  const force = (slot: number): Choice => ({ kind: "force", from: 2, deal: { a: "resource", slot } });
  g.apply({ kind: "compel", holder: 1 });
  g.apply(force(2));
  g.stack = g.stack.filter((t) => t.t !== "arrange");
  assert.deepEqual([g.stack.at(-1)!.t, g.players[2].slots[2], g.forced, g.favors[0]], ["order", null, [], [0, 1, 1]]);
  // the second Transfer needs another Favor of the holder's
  const offered = () => g.options(g.stack.at(-1)!)!.some((c) => c.kind === "force" && c.from === 2 && c.deal.a === "resource" && c.deal.slot === 1);
  assert.ok(!offered());
  g.apply({ kind: "compel", holder: 1 });
  assert.ok(offered());
  // a consent forced and unused doesn't carry into the Negotiations
  g.apply({ kind: "stop" });
  assert.deepEqual([g.stack.at(-1)!.t, g.forced, g.consents(2, 0, { a: "resource", slot: 1 }, null)], ["talks", [], [1]]);
});

test("Content with Your Riches: the Magnate chooses the Monopoly to scrap, with its resources in the Trust", () => {
  const g = start();
  const p = g.players[0];
  g.fate[0] = "F3";
  g.first = 0;
  g.monopolies = [0, 0, null, null, null];
  p.slots = ["fuel", "material", null, null, null, null];
  g.trust = ["fuel", "material"];
  g.supply.fuel -= 2;
  g.supply.material -= 2;
  g.stack = [{ t: "riches", seat: 0 }];
  assert.deepEqual(g.options(g.stack[0]), [
    { kind: "demand", resource: "material" },
    { kind: "demand", resource: "fuel" },
  ]);
  const removed = g.removed[1];
  const supply = g.supply.fuel;
  g.apply({ kind: "demand", resource: "fuel" });
  assert.deepEqual([g.monopolies, p.slots.slice(0, 2), g.trust, g.supply.fuel, g.removed[1]], [[0, null, null, null, null], [null, "material"], ["material"], 0, removed + supply + 2]);
});

test("Weapons resources and cards count the Trust: Court Enforcers' Abduct and Hunter Squads", () => {
  const g = start();
  const p = g.players[0];
  p.slots = p.slots.map(() => null);
  p.guild.push(COURT.find((c) => c.id === "BC14")!);
  g.court[1].agents = [0, 2, 0];
  const abduct = () => g.actions(0, ["battle"]).some((c) => c.kind === "abduct" && c.card === 1);
  assert.ok(!abduct());
  g.first = 0;
  g.trust = ["weapon", "weapon"];
  assert.ok(abduct());
  p.guild.push(CAMPAIGN_CARDS.get("F107")!);
  g.battle = { defender: 1 } as Campaign["battle"];
  g.regent[1] = false;
  assert.equal(g.print("F107")!.rerolls!.max(g, 0), 4);
});

test("Terror Strike destroys damaged Flagship Armor and Upgrades at planets of matching Outrage (card FAQ)", () => {
  const g = start();
  const s = TYPE.indexOf("fuel");
  g.players[1].outrage = ["fuel"];
  const piece = (kind: "city" | "starport", damaged: boolean) => ({ kind, damaged });
  g.flagship[0] = { system: s, upgrades: [piece("city", true), piece("starport", true), piece("city", true), null, null, null], armor: [piece("city", true), null, piece("starport", false), null, null, null] };
  const [cities, starports] = [g.players[0].cities, g.players[0].starports];
  g.terror(null);
  const f = g.flagship[0]!;
  // the user ruled on 2026-12-28: "Destroy all damaged pieces" is one event, and "While an Upgrade has Armor, the Upgrade cannot be hit or destroyed" (20.3)
  assert.deepEqual(
    [f.upgrades.slice(0, 3), f.armor.slice(0, 3), g.players[0].cities - cities, g.players[0].starports - starports],
    [[piece("city", true), null, piece("city", true)], [null, null, piece("starport", false)], 1, 1],
  );
});

test("Advocate's Demand: a protected Guild card's holder gives a Favor (card FAQ)", () => {
  const g = start();
  const card = { ...CAMPAIGN_COURT.find((c) => c.kind === "guild")!, keys: 0 };
  g.players[1].guild.push(card);
  const task = { t: "comply" as const, seat: 1, to: 0, card };
  assert.deepEqual(g.options(task), [{ kind: "comply", give: false }]);
  g.players[1].agents = 0;
  g.stack = [task];
  g.decision();
  assert.ok(g.has(1, card.id) && !g.has(0, card.id));
});

test("The Steward's Imperial Defectors resolves in any cluster, then is buried or discarded", () => {
  const g = start();
  const card = CAMPAIGN_CARDS.get("F118")!;
  assert.ok(card.text.endsWith("You may resolve the Crisis in a cluster of your choice. Bury or discard this card."));
  g.stack = [{ t: "defectors", seat: 0, card }];
  g.apply({ kind: "cluster", cluster: 2 });
  assert.deepEqual(g.options(g.stack.at(-1)!), [
    { kind: "inter", bury: true },
    { kind: "inter", bury: false },
  ]);
  g.apply({ kind: "inter", bury: false });
  assert.equal(g.courtDiscard.at(-1), card);
  g.stack = [{ t: "defectors", seat: 0, card }];
  g.apply({ kind: "stop" });
  g.apply({ kind: "inter", bury: true });
  assert.equal(g.courtDeck.at(-1), card);
});

test("Extortion counts the play area and discards off the board, not from frozen piles", () => {
  const g = start();
  g.players.forEach((p) => (p.slots = p.slots.map(() => null)));
  g.players[0].slots[0] = "weapon";
  g.players[1].slots[0] = "weapon";
  g.first = 1;
  g.trust = ["weapon"];
  const card = CAMPAIGN_CARDS.get("F323")!;
  g.court[1] = { card, agents: [0, 0, 0] };
  g.crisis(card);
  g.decision();
  assert.deepEqual([g.players[0].slots[0], g.players[1].slots[0], g.trust], ["weapon", null, ["weapon"]]);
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

test("Sower of Division: a Partisan who gets the initiative by Surpassing places an agent on a Rival's empty Outrage slot, which returns to them when the Rival clears it", () => {
  const g = start();
  g.era = 3;
  g.fate[0] = "F6";
  g.thirdSetup(0);
  const [p, q] = g.players;
  const [agents, theirs] = [p.agents, q.agents];
  g.initiative = 1;
  g.surpass = [0, 7];
  g.stack = [];
  g.endRound();
  const sows = g.options(g.stack.at(-1)!)!;
  assert.ok(sows.some((c) => c.kind === "sow" && c.rival === 1 && c.resource === "fuel") && !sows.some((c) => c.kind === "sow" && c.rival === 0));
  g.apply({ kind: "sow", rival: 1, resource: "fuel" });
  assert.deepEqual([p.agents, q.agents, q.outrage], [agents - 1, theirs, ["fuel"]]);
  census(g);
  g.calm(1);
  assert.deepEqual([p.agents, q.agents, q.outrage, g.sown], [agents, theirs, [], []]);
  // keeping the initiative isn't getting it
  g.surpass = [0, 7];
  g.stack = [];
  g.endRound();
  assert.ok(!g.stack.some((t) => t.t === "sow"));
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
  g.stack = fateEdicts(g);
  assert.ok(g.options(g.stack[0])!.some((c) => c.kind === "foundry" && c.system === port));
  const [loyal, imperial] = [g.fresh[port][0], g.fresh[port][g.E]];
  g.apply({ kind: "foundry", system: port, piece: "fresh" });
  assert.deepEqual([g.fresh[port][0], g.fresh[port][g.E], g.objective[0]], [loyal - 1, imperial + 1, 13]);
  assert.ok(!g.options(g.stack[0])?.some((c) => c.kind === "foundry" && c.system === port));
  tycoon(g);
  g.placed(2, 0);
  assert.equal(g.objective[0], 11);
  g.battle = { attacker: 0, defender: g.B, system: port, roll: face(""), razed: [], fresh: true, assaults: 0, assault: null, imperial: true };
  g.trophy(0, g.B, SHIP);
  assert.equal(g.objective[0], 10);
  const i = g.court.findIndex((c) => c.card.kind === "guild");
  g.court[i].agents[1] = 2;
  g.players[1].agents -= 2;
  g.take(0, i, "trophies");
  assert.deepEqual([g.objective[0], g.players[0].trophies[1][AGENT]], [8, 2]);
  g.outlaw(0);
  assert.ok(!g.has(0, "F702") && !g.controls(s, 0));
});

test("F830 Dominant Faith: a declaration no ambition is open to is skipped", () => {
  const g = new Campaign({ players: 3, rng: mulberry32(1), first: 0 });
  g.laws.push("F830");
  g.ideals = Array(5).fill("zeal");
  const task = () => (g.stack = [{ t: "lead", seat: 0 } as never, { t: "declare", seat: 0, ambitions: ["tycoon", "tyrant"], must: true } as never]);
  // "When you play a non-Faithful card, you cannot declare an ambition with an Ideal this turn": with none played, nothing bars it
  task();
  assert.equal((g.decision(), g.stack.at(-1)!.t), "declare");
  g.turn = { ...start().turn!, seat: 0 };
  g.played = [{ seat: 0, card: { suit: "aggression", number: 2, pips: 3 }, up: true }];
  task();
  assert.ok(g.decision()!.options.length);
  assert.notEqual(g.stack.at(-1)!.t, "declare");
});

test("L16 Force Beams: guiding every fresh ship of a player guides their Flagship too", () => {
  const g = new Campaign({ players: 3, rng: mulberry32(1), first: 0 });
  for (const row of [g.fresh[0], g.fresh[1]]) row.fill(0);
  g.fresh[1][2] = 2;
  g.flagship[2] = { system: 1, upgrades: Array(6).fill(null), armor: Array(6).fill(null) };
  const guide = (fresh: number, flagship?: true) => {
    g.stack = [{ t: "guide", seat: 0, from: 1, to: 0, owner: 0 }];
    g.apply({ kind: "guide", from: 1, to: 0, owner: 2, fresh, damaged: 0, ...(flagship && { flagship }) });
    return g.flagship[2]!.system;
  };
  assert.equal(guide(1), 1);
  assert.equal(guide(1, true), 0);
  // "any number of any ships": with some staying, the Flagship can be one that goes
  g.fresh[1][2] = 3;
  g.flagship[2].system = 1;
  g.stack = [{ t: "guide", seat: 0, from: 1, to: 0, owner: 0 }];
  const options = g.decision()!.options.flatMap((c) => (c.kind === "guide" ? [[c.fresh, !!c.flagship]] : []));
  assert.deepEqual(options, [
    [0, false],
    [1, false],
    [2, false],
    [1, true],
    [2, true],
    [3, true],
  ]);
  g.apply(g.decision()!.options.find((c) => c.kind === "guide" && c.fresh === 1 && c.flagship)!);
  assert.deepEqual([g.flagship[2].system, g.fresh[1][2]], [0, 2]);
});

test("random campaigns play all three Acts, and every piece stays accounted for", () => {
  for (let seed = 0; seed < 300; seed++) {
    const players = 2 + (seed % 3);
    const g = new Campaign({ players, rng: mulberry32(seed), policies: randomPolicy });
    for (let d = g.decision(); d; d = g.decision()) {
      g.apply(d.options[Math.floor(g.rng() * d.options.length)] as Choice);
      if (g.steps % 50 === 0) census(g);
    }
    census(g);
    assert.ok(g.over && g.era === 3 && g.chapter <= 5 && g.winner !== null, `seed ${seed}`);
  }
});

test("Intermission: a completed objective draws 1 B Fate and a failed one 2; switching returns Favors; Act II flips the lowest marker, deals the Court and places Blight", () => {
  const g = start();
  g.objective = [0, 5, 5];
  g.favors[1][0] = 2;
  g.players[0].agents -= 2;
  g.chapter = 4;
  g.turn = null;
  g.stack = [{ t: "intermission" }];
  for (let d = g.decision()!; g.stack.at(-1)!.t === "fate"; d = g.decision()!) {
    assert.equal(d.options.length, 2);
    assert.equal(d.options.filter((c) => c.kind === "fate" && +c.fate.slice(1) > 8).length, d.seat ? 2 : 1);
    g.apply(d.options[d.seat ? 1 : 0]);
  }
  assert.deepEqual([g.fate[0], g.favors[1], g.players[0].agents], ["F2", [0, 0, 0], 10]);
  for (let d = g.decision()!; g.stack.at(-1)!.t !== "lead"; d = g.decision()!) g.apply(d.options[0]);
  census(g);
  assert.deepEqual([g.era, g.chapter, g.objective[0], g.session], [2, 1, 14, true]);
  assert.ok(g.objective.every(Boolean));
  assert.deepEqual(
    g.markers.map((m) => [m.first, m.second]),
    [
      [5, 3],
      [3, 2],
      [4, 2],
    ],
  );
  assert.equal(g.court.length, 5);
  for (let s = 0; s < SYSTEMS; s += 4) assert.ok(g.fresh[s].some(Boolean) || g.damaged[s].some(Boolean), `gate ${s}`);
  for (let c = 0; c < SYSTEMS; c += 4)
    assert.ok(
      [1, 2, 3].some((k) => g.ships(c + k, g.B)),
      `cluster ${c}`,
    );
  g.players.forEach((_, seat) => assert.equal(!!g.flagship[seat], ["F9", "F10", "F11", "F12"].includes(g.fate[seat]!)));
});

// 21.6.2.1: "Scrap the rest of your Fate Set that is not in play. Don't scrap anything that is in play." The rules booklet's cards are in play (RULINGS.md).
test("Switching Fates keeps the old Fate's laws in the rules booklet", () => {
  const g = start();
  const old = g.fate[0]!;
  const law = `${old}08`;
  g.laws = [law];
  g.objective = [0, 5, 5];
  g.chapter = 4;
  g.turn = null;
  g.stack = [{ t: "intermission" }];
  for (let d = g.decision()!; g.stack.at(-1)!.t === "fate"; d = g.decision()!) g.apply(d.options.find((c) => c.kind === "fate" && c.fate !== old) ?? d.options[0]);
  assert.notEqual(g.fate[0], old);
  assert.ok(!g.fate.includes(old));
  assert.ok(g.laws.includes(law));
});

/** `start()` with a Flagship for `seat`, in a system they have a building in. */
function embark(seat: number) {
  const g = start();
  const home = g.buildings.findIndex((bs) => bs.some((b) => b?.owner === seat));
  g.stack.push({ t: "flagship", seat });
  g.apply({ kind: "flagship", system: home });
  return [g, g.flagship[seat]!, home] as const;
}
const port = () => ({ kind: "starport" as const, damaged: false });

test("Flagship: Loyal buildings become Free; an Upgrade builds at its planet type and Armor above a fresh Upgrade; the Flagship builds 1 ship a turn, 2 with a Ship Crane", () => {
  const [g, f, home] = embark(0);
  const p = g.players[0];
  census(g);
  assert.ok(!g.buildings.flat().some((b) => b?.owner === 0));
  assert.deepEqual([p.cities, p.starports, g.fresh[home][0]], [5, 5, g.loose(home, 0) + 1]);
  const slot = ["fuel", "relic", "psionic", "weapon", "material"].indexOf(TYPE[home]!);
  const upgrades = () => g.actions(0, ["build"]).flatMap((c) => (c.kind === "upgrade" ? [[c.slot, c.armor]] : []));
  assert.ok(!g.actions(0, ["build"]).some((c) => c.kind === "build" && c.piece !== "ship"));
  assert.deepEqual(
    upgrades(),
    [slot, slot, 5, 5].map((i) => [i, false]),
  );
  g.act(0, { kind: "upgrade", slot, armor: false, piece: "starport" });
  g.act(0, { kind: "upgrade", slot: 5, armor: false, piece: "city" });
  assert.deepEqual([f.upgrades[slot], p.starports, p.cities, g.open(p)], [port(), 4, 4, 3]);
  assert.deepEqual(upgrades(), [
    [5, true],
    [5, true],
  ]);
  f.upgrades[5]!.damaged = true;
  assert.deepEqual(upgrades(), []);
  assert.deepEqual(
    g.actions(0, ["repair"]).filter((c) => c.kind === "refit"),
    [{ kind: "refit", slot: 5, armor: false }],
  );

  const ship: Choice = { kind: "build", system: home, piece: "ship", flagship: true };
  const ships = () => g.actions(0, ["build"]).some((c) => c.kind === "build" && c.flagship);
  f.upgrades[4] = null;
  assert.ok(ships());
  g.act(0, ship);
  assert.deepEqual([ships(), g.loose(home, 0)], [false, 4]);
  f.upgrades[4] = port();
  assert.ok(ships());
  g.act(0, ship);
  assert.ok(!ships());
});

test("Flagship: it collects a die per fresh starport, is hit on Armor before Upgrades, and intercepts only with a Defense Array; a Tractor Beam stops raid dice", () => {
  const [g, f, s] = embark(1);
  g.fresh[s] = [2, 1, 0, 0, 0, 0];
  g.damaged[s].fill(0);
  const dice = (seat: number, key: "raid" | "assault") => Math.max(...g.actions(seat, ["battle"]).map((c) => (c.kind === "battle" && c.system === s && c.defender === 1 - seat ? c[key] : 0)));
  assert.deepEqual([dice(0, "raid"), dice(1, "assault")], [2, 0]);
  f.upgrades[1] = { kind: "city", damaged: false };
  f.upgrades[5] = port();
  f.armor[5] = { kind: "city", damaged: false };
  assert.deepEqual([dice(0, "raid"), dice(1, "assault")], [0, 1]);

  g.battle = { attacker: 0, defender: 1, system: s, roll: face(""), razed: [], fresh: true, assaults: 0, assault: null };
  g.stack = [{ t: "hits", on: "ships", n: 3 }];
  assert.deepEqual(
    g.options(g.stack[0])!.map((c) => c.kind === "hit" && c.target),
    ["flagship 1", "flagship 5"],
  );
  g.apply({ kind: "hit", target: "flagship 5" });
  assert.deepEqual([f.armor[5]!.damaged, f.upgrades[5]!.damaged], [true, false]);
  g.apply({ kind: "hit", target: "flagship 5" });
  g.apply({ kind: "hit", target: "flagship 5" });
  assert.deepEqual([f.armor[5], f.upgrades[5]!.damaged, g.players[0].trophies[1][CITY], g.players[0].outrage], [null, true, 1, []]);

  g.stack = [{ t: "intercept", rolled: true }];
  g.auto(g.stack[0]);
  assert.deepEqual(g.stack, []);
  f.upgrades[3] = port();
  g.stack = [{ t: "intercept", rolled: true }];
  g.auto(g.stack[0]);
  assert.deepEqual(g.stack, [{ t: "hits", on: "attacker", n: 1 }]);
});

test("Flagship: it moves as a ship; Slipstream Drive Catapults it once a turn in the Prelude; a Crisis hits it after other fresh ships, on its rightmost Armor", () => {
  const [g, f, home] = embark(0);
  const to = g.adj[home][0];
  const moves = g.actions(0, ["move"]).filter((c) => c.kind === "move" && c.from === home && c.to === to && !c.imperial);
  assert.equal(moves.filter((c) => c.kind === "move" && c.flagship).length, g.fresh[home][0]);
  assert.ok(!moves.some((c) => c.kind === "move" && !c.flagship && c.fresh === g.fresh[home][0]));
  g.act(0, { kind: "move", from: home, to, fresh: 1, damaged: 0, flagship: true });
  assert.deepEqual([f.system, g.loose(to, 0), g.rode], [to, g.fresh[to][0] - 1, true]);

  g.stack = [{ t: "act", seat: 0 }];
  g.turn!.prelude = true;
  f.upgrades[0] = port();
  const slips = g.preludes(0).filter((c) => c.kind === "slipstream");
  assert.ok(slips.some((c) => c.kind === "slipstream" && c.flagship && c.to === home));
  g.apply({ kind: "slipstream", to: home, fresh: 1, damaged: 0, flagship: true });
  assert.deepEqual([f.system, g.slipped, g.preludes(0).filter((c) => c.kind === "slipstream")], [home, true, []]);
  // a Regent's other ships take Imperial ships along, 1 for each Loyal ship
  g.slipped = false;
  g.regent[0] = true;
  g.fresh[home][0] = 2;
  g.fresh[home][g.E] = 2;
  const away = g.adj[home][0];
  const imperial = g.preludes(0).flatMap((c) => (c.kind === "slipstream" && c.to === away && c.fresh === 1 && !c.damaged && c.imperial ? [c.imperial] : []));
  assert.ok(imperial.some(([a, b]) => a === 1 && !b) && !imperial.some(([a]) => a === 2));
  const before = [g.fresh[away][0], g.fresh[away][g.E]];
  g.apply({ kind: "slipstream", to: away, fresh: 1, damaged: 0, flagship: false, imperial: [1, 0] });
  assert.deepEqual([g.fresh[away][0], g.fresh[away][g.E], g.fresh[home][g.E]], [before[0] + 1, before[1] + 1, 1]);
  g.stack = [{ t: "act", seat: 0 }];

  g.fresh[home][0] = 2;
  g.damaged[home][0] = 0;
  g.fresh[home][g.E] = 0;
  g.fresh[home][g.B] = 1;
  f.armor[0] = port();
  f.upgrades[5] = port();
  g.blights();
  assert.deepEqual([g.fresh[home][0], g.damaged[home][0], f.armor[0], f.upgrades[5], f.upgrades[0]], [1, 1, null, port(), port()]);
});

test("Caretaker: Golem Beacon takes Golems from controlled systems; a spent Golem advances 2, acts, and goes to a Rival's empty slot; a raid takes it back", () => {
  const g = start("F5");
  assert.deepEqual(
    g.golems.map((x) => [x.awake, g.clusters.includes(cluster(x.system!)), x.system! % 4]),
    Array(4).fill([false, false, 0]),
  );
  assert.deepEqual(g.golems.map((x) => x.kind).sort(), [0, 1, 2, 3]);
  g.golems.forEach((x, i) => (x.kind = i));
  g.fresh[g.golems[0].system!][0] = 3;
  assert.ok(g.actions(0, ["influence"]).some((c) => c.kind === "awaken"));
  g.act(0, { kind: "awaken" });
  assert.deepEqual(g.golems[0], { kind: 0, awake: false, system: null, seat: 0, slot: null });
  tycoon(g);
  g.fresh[g.golems[1].system!][0] = 3;
  g.act(0, { kind: "awaken" });
  assert.deepEqual(g.golems[1], { kind: 1, awake: true, system: null, seat: 0, slot: null });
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
  // LederCards/cards#54: a spent Golem doesn't wait, so it leaves before its action (ruling, 2026-12-28)
  const q = g.players[1];
  const empty = g.empty(q);
  const slot = g.rooms(q)[0];
  assert.ok(g.options(g.stack.at(-1)!)!.some((c) => c.kind === "lodge" && c.to === 1 && c.slot === slot));
  g.apply({ kind: "lodge", to: 1, slot });
  assert.deepEqual([g.golems[0], g.empty(q)], [{ kind: 0, awake: false, system: null, seat: 1, slot }, empty - 1]);
  g.apply({ kind: "smite", system: s });
  assert.deepEqual([g.damaged[s][1], g.players[0].trophies[1][SHIP]], [0, 2]);

  g.battle = { attacker: 0, defender: 1, system: s, roll: face(""), razed: [], fresh: true, assaults: 0, assault: null };
  g.fresh[s][0] = 1;
  g.stack = [{ t: "raid", keys: RAID[slot] - 1 }];
  assert.ok(!g.options(g.stack[0])?.some((c) => c.kind === "snatch"));
  g.stack = [{ t: "raid", keys: RAID[slot] }];
  assert.ok(g.options(g.stack[0])!.some((c) => c.kind === "snatch" && c.golem === 0));
  g.apply({ kind: "snatch", golem: 0 });
  assert.deepEqual([g.golems[0].seat, g.golems[0].slot, g.empty(q)], [0, null, empty]);

  // a raider with full slots takes a Golem anyway, and discards
  g.receive(1, 0, slot);
  const r = g.players[2];
  for (let i = 0; i < g.open(r); i++) {
    if (r.slots[i]) continue;
    const x = RESOURCES.find((y) => g.supply[y])!;
    g.supply[x]--;
    r.slots[i] = x;
  }
  g.battle = { attacker: 2, defender: 1, system: s, roll: face(""), razed: [], fresh: true, assaults: 0, assault: null };
  g.fresh[s][2] = 1;
  r.ships--;
  g.stack = [{ t: "raid", keys: RAID[slot] }];
  assert.ok(g.options(g.stack[0])!.some((c) => c.kind === "snatch" && c.golem === 0));
  g.apply({ kind: "snatch", golem: 0 });
  assert.deepEqual([g.golems[0].seat, r.extra.length, g.stack.some((t) => t.t === "overflow" && t.seat === 2)], [2, 1, true]);
});

test("Caretaker: a Rival rearranges a Golem among their slots like a resource, and discards it to keep one", () => {
  const g = start("F5");
  const q = g.players[1];
  q.cities = 2;
  q.slots = ["fuel", null, null, null, null, null];
  g.golems[0] = { kind: 0, awake: true, system: null, seat: 1, slot: 5 };
  g.stack = [{ t: "arrange", seat: 1 }];
  const ways = g.options(g.stack[0])!.map((c) => (c.kind === "arrange" ? [c.golems![0], c.slots.indexOf("fuel")] : []));
  assert.deepEqual(ways, [
    [0, 5],
    [3, 0],
    [1, 0],
  ]);
  g.apply({ kind: "arrange", slots: [null, null, null, null, null, "fuel"], golems: [0] });
  assert.deepEqual([g.golems[0].slot, q.slots[5], g.ransom(0)], [0, "fuel", 3]);

  q.slots = [null, "fuel", "fuel", "fuel", "fuel", "fuel"];
  q.extra = ["relic"];
  g.stack = [{ t: "overflow", seat: 1 }];
  assert.ok(g.options(g.stack[0])!.some((c) => c.kind === "shed" && c.golem === 0));
  g.apply({ kind: "shed", golem: 0 });
  assert.deepEqual([q.slots[0], q.extra, g.stack.at(-1)], ["relic", [], { t: "lodge", seat: 1, golem: 0 }]);
  g.apply({ kind: "lodge", to: 0 });
  assert.deepEqual(g.golems[0], { kind: 0, awake: false, system: null, seat: 0, slot: null });
});

test("Caretaker: a Sleeping Golem on the map hides its kind, in words and in a search's redeals; a player's Golem shows it", async () => {
  const { redeal } = await import("./search.ts");
  const g = start("F5");
  const s = g.golems[1].system!;
  g.golems[0] = { ...g.golems[0], awake: false, system: null, seat: 1, slot: null };
  assert.match(describe(g, 0, { kind: "idol", golem: 1 }), /^Wake the sleeping Golem at /);
  assert.match(describe(g, 0, { kind: "idol", golem: 0 }), new RegExp(`^Wake the ${GOLEMS[g.golems[0].kind]} Golem$`));
  const kinds = new Set<string>();
  for (let seed = 1; seed <= 20; seed++) {
    const c = redeal(g, 0, seed) as Campaign;
    assert.equal(c.golems[0].kind, g.golems[0].kind);
    assert.equal(c.golems[1].system, s);
    kinds.add(c.golems.map((x) => x.kind).join());
  }
  assert.ok(kinds.size > 1);
});

test("F103 Dealmakers: Bargain may choose a card that a Rival could secure only with Spirit of Freedom", () => {
  // F103: "Choose a Court card that a Rival could secure. They secure it but return agents they would capture."
  // F224: "You may secure cards from the Court where you are tied for most agents (but not zero) with a Rival who is not a Commonwealth Member."
  // judge 202: "Spirit of Freedom gives the Rival that capability."
  const g = start("F1");
  g.members = [false, false, false];
  g.grant(1, "F224");
  const i = g.court.findIndex((c) => c.card.kind === "guild");
  const theirs = g.court[i].card;
  g.court[i].agents = [0, 2, 2];
  g.players[1].agents -= 2;
  g.players[2].agents -= 2;
  const bargain: Choice = { kind: "bargain", card: i, rival: 1 };
  assert.deepEqual(
    g.actions(0, ["secure"]).filter((c) => c.kind === "bargain"),
    [bargain],
  );
  g.apply(bargain);
  assert.ok(g.has(1, theirs.id));
  assert.deepEqual([g.players[1].captives, g.players[1].agents, g.players[2].agents], [[0, 0, 0], 10, 10]);
  assert.ok(g.stack.some((t) => t.t === "bargain" && t.n === 2));
});

test("F103 Dealmakers with F1618 Feudal Courts: the Rival who secures must be the Lord or Vassal", () => {
  // F103: "Choose a Court card that a Rival could secure." F1618: "To influence or secure a card that has a Court token, you must be a Lord or Vassal in the respective Fief." (judge 228)
  const offered = (lord: number) => {
    const g = start("F1");
    g.laws.push("F1618");
    const s = TYPE.indexOf("material");
    g.buildings[s][0] = { owner: lord, kind: "city", damaged: false };
    g.seats[Math.floor(s / 4)] = [s, 0];
    const i = g.court.findIndex((c) => c.card.kind === "guild");
    g.court[i].agents = [0, 2, 0];
    g.courts.push({ card: g.court[i].card, fief: Math.floor(s / 4) });
    return g.actions(0, ["secure"]).some((c) => c.kind === "bargain");
  };
  assert.deepEqual([offered(0), offered(1)], [false, true]);
});

test("F1618 Feudal Courts: each influence of Bargain and Command Chaos on an empty card may place a Court token", () => {
  // F1618: "When you influence an empty card in the Court except the Imperial Council, you may also place the Court token…"
  for (const task of [
    { t: "bargain", seat: 0, n: 1 },
    { t: "sway", seat: 0 },
  ] as const) {
    const g = start("F1");
    g.laws.push("F1618");
    const s = TYPE.indexOf("material");
    g.buildings[s][0] = { owner: 0, kind: "city", damaged: false };
    g.seats[Math.floor(s / 4)] = [s, 0];
    g.stack.push({ ...task });
    const i = g.court.findIndex((c) => c.card.kind === "guild");
    g.apply({ kind: "influence", card: i });
    assert.deepEqual([g.court[i].agents[0], g.stack.at(-1)!.t], [1, "court"]);
  }
});

test("Steward: Dealmakers' Bargain has a Rival secure a card without Captives, then influences once for each of their agents and secures", () => {
  const g = start("F1");
  const i = g.court.findIndex((c) => c.card.kind === "guild");
  const [theirs, mine] = g.court.filter((c) => c.card.kind === "guild").map((c) => c.card);
  g.court[i].agents = [0, 2, 1];
  g.players[1].agents -= 2;
  g.players[2].agents -= 1;
  const bargain: Choice = { kind: "bargain", card: i, rival: 1 };
  assert.deepEqual(
    g.actions(0, ["secure"]).filter((c) => c.kind === "bargain"),
    [bargain],
  );
  g.apply(bargain);
  assert.ok(g.has(1, theirs.id));
  assert.deepEqual([g.players[1].captives, g.players[1].agents, g.players[2].agents, g.turn!.pips], [[0, 0, 0], 10, 10, 2]);
  const d = g.decision()!;
  assert.deepEqual([d.seat, kinds(d.options), g.court.length], [0, ["influence"], 5]);
  const card = () => g.court.findIndex((c) => c.card === mine);
  g.apply({ kind: "influence", card: card() });
  g.apply({ kind: "influence", card: card() });
  g.decision();
  assert.ok(g.has(0, mine.id));
  assert.deepEqual([g.players[0].agents, g.turn!.pips, g.stack.some((t) => t.t === "bargain")], [10, 2, false]);
});

/** Plays the Intermission after Act I into Act II's first lead. Each player keeps their Fate if they may. */
function second(g: Campaign) {
  g.chapter = 4;
  g.turn = null;
  g.stack = [{ t: "intermission" }];
  // The new Fates come from a shuffle: take a Fate's own first, and never the Banners' F10, whose law the tests don't expect
  for (let d = g.decision()!; g.stack.at(-1)!.t !== "lead"; d = g.decision()!) {
    const own = d.options.find((c) => c.kind === "fate" && c.fate === g.fate[(g.stack.at(-1) as { seat: number }).seat]);
    g.apply(own ?? d.options.find((c) => c.kind !== "fate" || c.fate !== "F10") ?? d.options[0]);
  }
  return g;
}

test("Steward's Resolution: a completed objective adds Council Intrigue, Tax Collectors, Hunter Squads and Imperial Protectors; a failed one adds Empire Falls, 2 Lesser Regents and Dealmakers", () => {
  const g = start("F1");
  g.objective[0] = 0;
  g.resolve(0);
  assert.deepEqual(
    g.courtDeck.slice(-3).map((c) => c.print ?? c.id),
    ["F105", "F106", "F107"],
  );
  assert.ok(g.has(0, "F103"));
  // Imperial Protectors
  const s = g.fresh.findIndex((x) => x[g.E]);
  g.fresh[s][g.B]++;
  g.blight--;
  const h = g.clone();
  h.laws = [];
  h.blights();
  g.blights();
  assert.deepEqual([g.fresh[s][g.E], h.fresh[s][g.E]], [1, 0]);

  const [collectors, squads] = g.courtDeck.slice(-2);
  const p = g.players[0];
  p.guild.push(collectors, squads);
  g.regent[1] = false;
  // Tax Collectors
  p.lore = p.lore.filter((x) => x !== "F102");
  const at = g.buildings.findIndex((bs) => bs.some((b) => b?.owner === 1 && b.kind === "city"));
  const r = TYPE[at]!;
  g.players[1].slots[0] = r;
  g.act(0, { kind: "tax", system: at, slot: g.buildings[at].findIndex((b) => b?.owner === 1) });
  assert.deepEqual(g.options(g.stack.at(-1)!), [
    { kind: "collect", board: false },
    { kind: "collect", board: true },
  ]);
  g.apply({ kind: "collect", board: true });
  assert.deepEqual([g.players[1].slots[0], p.slots.includes(r), p.captives[1]], [null, true, 1]);
  // Hunter Squads
  p.slots = ["weapon", null, null, null, null, null];
  g.battle = { attacker: 0, defender: 1, system: at, roll: face(""), razed: [], fresh: true, assaults: 0, assault: null };
  assert.equal(g.print("F107")!.rerolls!.max(g, 0), 2);
  g.fresh[at][0] = 3;
  g.roll({ kind: "battle", system: at, defender: 1, assault: 3, skirmish: 0, raid: 0 });
  assert.deepEqual(g.stack.at(-1), { t: "torpedo", seat: 0, max: 2 });
  g.battle.defender = 2;
  assert.equal(g.print("F107")!.rerolls!.max(g, 0), 0);
  g.turn!.prelude = true;
  assert.ok(g.preludes(0).some((c) => c.kind === "prelude" && c.card === "F107" && c.system !== undefined));
  g.outlaw(0);
  assert.ok(!g.has(p.seat, "F106") && g.has(p.seat, "F107") && g.courtDeck.includes(collectors));

  const f = start("F1");
  f.resolve(0);
  assert.deepEqual(
    f.courtDeck.slice(-4).map((c) => c.id),
    ["F109", "F110", "F111", "F103"],
  );
  assert.ok(!f.has(0, "F103") && !f.laws.length);
  const [falls, lesser] = f.courtDeck.slice(-4);
  // Empire Falls
  f.court.push({ card: falls, agents: [0, 0, 0] });
  f.rolled.symbol = 2;
  f.crisis(falls);
  assert.ok(f.regent.every(Boolean));
  f.rolled.symbol = 1;
  f.crisis(falls);
  assert.ok(!f.regent.some(Boolean) && f.courtDiscard.includes(falls));
  assert.ok(f.fresh.every((x) => !x[f.E]) && f.damaged.reduce((k, x) => k + x[f.E], 0) === 8);
  // Lesser Regent
  f.players[0].guild.push(lesser);
  f.turn!.prelude = true;
  f.apply({ kind: "prelude", card: "F110" });
  assert.deepEqual([f.stack.at(-1)!.t, f.has(0, "F110")], ["declare", false]);
});

test("Steward's Act II: Imperial Quorum splits Edict 03 among the First Regent and the Regents with the most starports and cities; the objective advances for Empire clusters and the Imperial Trust", () => {
  const g = start("F1");
  g.objective = [0, 5, 5];
  second(g);
  assert.deepEqual([g.fate[0], g.objective[0], g.laws], ["F1", 22, ["F108", "F113"]]);
  g.won(0, "tycoon", 5);
  assert.equal(g.objective[0], 22);

  g.regent = [true, true, false];
  g.first = 0;
  g.govern = ["escalation", "war", "peace"];
  while (g.most("starport") !== 1) {
    const s = g.buildings.findIndex((bs) => bs.includes(null));
    g.buildings[s][g.buildings[s].indexOf(null)] = { owner: 1, kind: "starport", damaged: false };
  }
  const cities = g.most("city");
  const imperial = g.imperial;
  g.stack = [{ t: "edicts" }];
  let d = g.decision()!;
  for (; g.stack.at(-1)!.t === "demand"; d = g.decision()!) g.apply(d.options[0]);
  assert.deepEqual([d.seat, kinds(d.options)], [1, ["stop", "enforce"]]);
  g.apply({ kind: "enforce" });
  d = g.decision()!;
  assert.deepEqual([d.seat, kinds(d.options)], [1, ["requisition"]]);
  g.apply(d.options[0]);
  assert.equal(g.imperial, imperial - 2);
  if (cities !== null) {
    d = g.decision()!;
    assert.deepEqual([d.seat, kinds(d.options)], [cities, ["stop", "policy"]]);
    g.apply(d.options[1]);
    assert.equal(g.govern[0], "war");
  }
  assert.equal(g.decision(), null);

  const clusters = [0, 4, 8, 12, 16, 20].filter((c) => [0, 1, 2, 3].some((k) => g.fresh[c + k][g.E])).length;
  g.trust = ["fuel", "fuel"];
  g.chapterEnd();
  assert.equal(g.objective[0], 20 - clusters);
  g.first = 1;
  g.chapterEnd();
  assert.equal(g.objective[0], 18 - clusters);
});

test("Partisan's Resolution and Act II: a completed objective adds the Loyal cards and gains Galactic Bards; a failed one scraps Partisan Seizing and clears Outrage; in Act II everyone seizes by Provoking Outrage, leading advances 1, and People's Hero clears an Outrage", () => {
  const f = start("F6");
  const p = f.players[0];
  p.outrage = ["fuel", "relic"];
  p.agents -= 2;
  f.resolve(0);
  assert.deepEqual([p.outrage, p.agents, p.lore.includes("F603")], [[], 10, false]);
  assert.deepEqual(
    f.courtDeck.slice(-5).map((c) => c.print),
    ["F610", "F611", "F612", "F613", "F614"],
  );
  // Outrage Spreads
  const spreads = f.courtDeck.pop()!;
  f.court.push({ card: spreads, agents: [0, 0, 0] });
  f.rolled = { symbol: 1, edict: false, cluster: 0 };
  f.crisis(spreads);
  assert.ok(f.players.every((q) => q.outrage.includes(TYPE[1]!)) && f.courtDiscard.includes(spreads));
  census(f);

  const g = start("F6");
  g.objective = [0, 5, 5];
  second(g);
  const q = g.players[0];
  assert.deepEqual([g.objective[0], g.laws, q.lore.includes("F617"), g.has(q.seat, "BC25")], [12 + 2, ["F616"], true, true]);
  assert.deepEqual(
    g.courtDeck
      .concat(g.court.map((c) => c.card))
      .filter((c) => c.print?.startsWith("F60"))
      .map((c) => c.print)
      .sort(),
    ["F605", "F606", "F607", "F608", "F609"],
  );
  census(g);
  // Partisan Seizing
  g.initiative = 0;
  g.seized = null;
  assert.deepEqual(kinds(g.options({ t: "seize", seat: 1 })), ["seize", "outrage"]);
  // leading
  g.stack = [{ t: "lead" }];
  g.apply(g.decision()!.options.find((c) => c.kind === "lead")!);
  assert.equal(g.objective[0], 13);
  // People's Hero
  q.outrage = ["relic", "fuel"];
  q.agents -= 2;
  g.stack.push({ t: "hero", seat: 0 });
  assert.deepEqual(g.options(g.stack.at(-1)!), [{ kind: "stop" }, { kind: "calm", resource: "relic" }]);
  g.apply({ kind: "calm", resource: "relic" });
  assert.deepEqual([q.outrage, g.objective[0]], [["fuel"], 13 - q.guild.length]);
});

test("Admiral's Resolution and Act II: a completed objective gains Honor Guard and adds Rogue Admirals and Court Enforcers; a failed one scraps Use Imperial Foundries and adds Imperial Defectors; Command Chaos attaches Imperial Officers; the objective advances for Empire planets, Outlaw Trophies and Regent Captives", () => {
  const f = start("F7");
  f.resolve(0);
  assert.deepEqual(
    f.courtDeck.slice(-4).map((c) => c.print ?? c.id),
    ["F708", "F709", "F710", "F711"],
  );
  assert.deepEqual([f.laws, fateEdicts(f)], [[], []]);
  // Imperial Defectors
  const defectors = f.courtDeck.pop()!;
  f.court.push({ card: defectors, agents: [0, 0, 0] });
  f.regent = [true, false, false];
  const c = f.clusters[0];
  f.rolled.cluster = c;
  const [ships, imperial] = [f.players[1].ships, f.imperial];
  f.crisis(defectors);
  for (let s = c * 4; s < c * 4 + 4; s++) assert.equal(f.fresh[s][f.E], 0);
  assert.deepEqual([f.players[1].ships, f.imperial, f.courtDeck.at(-1)], [ships - 4, imperial + 4, defectors]);
  f.secured(0, f.courtDeck.pop()!, 0);
  assert.equal(f.options(f.stack.at(-1)!)!.length, 7);
  f.apply({ kind: "stop" });
  // errata: "Bury or discard this card."
  assert.equal(f.stack.at(-1)!.t, "inter");
  f.apply({ kind: "inter", bury: false });
  assert.ok(f.courtDiscard.includes(defectors));
  census(f);

  const g = start("F7");
  g.objective = [0, 5, 5];
  second(g);
  const p = g.players[0];
  assert.deepEqual([g.objective[0], g.laws, g.has(p.seat, "F705")], [30, ["F703"], true]);
  census(g);
  // Honor Guard
  p.guild = p.guild.filter((x) => x.suit === "weapon");
  const arms = [...g.courtDeck, ...g.court.map((x) => x.card)].find((x) => x.kind === "guild" && x.suit === "weapon" && x.keys)!;
  p.guild.push(arms);
  p.slots = p.slots.map((_, i) => (i ? null : "weapon"));
  const takes = () => (g.options({ t: "rob", seat: 1, what: "guild", n: 1, optional: false }) ?? []).filter((x) => x.kind === "take" && x.from === 0).length;
  assert.equal(takes(), 0);
  p.slots[0] = null;
  // Honor Guard and Imperial Officers are protected
  assert.equal(takes(), 1);
  p.guild.splice(p.guild.indexOf(arms), 1);
  // Rogue Admirals
  const rogue = [...g.courtDeck, ...g.court.map((x) => x.card)].find((x) => x.id === "F706")!;
  g.regent = [true, true, false];
  g.players[1].guild.push(rogue);
  assert.ok(g.ignores(1, "truce") && !g.ignores(0, "truce"));
  g.turn = { seat: 1, suit: "administration", pips: 3, mode: "lead", prelude: true, weapon: false, taxed: [], built: [], spent: [], preludes: 0, secured: [], fenced: 0, summoned: false };
  const muster = g.preludes(1).find((x) => x.kind === "prelude" && x.card === "F706" && !x.empty)!;
  const before = g.imperial;
  g.prelude(1, muster as Of<"prelude">);
  assert.deepEqual([g.imperial, g.has(1, "F706")], [before - 3, false]);
  // Command Chaos
  const chaos = [...g.courtDeck, ...g.court.map((x) => x.card)].find((x) => x.id === "F713")!;
  if (!g.court.some((x) => x.card === chaos)) g.court.push({ card: g.courtDeck.splice(g.courtDeck.indexOf(chaos), 1)[0], agents: [0, 0, 0] });
  g.crisis(chaos);
  assert.ok(!g.has(p.seat, "F702") && g.attachments.some((x) => x.under === chaos && x.card.id === "F702"));
  // the objective
  const planets = g.fresh.filter((x, s) => s % 4 && x[g.E]).length;
  g.chapterEnd();
  assert.equal(g.objective[0], 30 - planets);
  g.objective[0] = 30;
  g.battle = { attacker: 0, defender: 2, system: 1, roll: face(""), razed: [], fresh: true, assaults: 0, assault: null };
  g.trophy(0, 2, SHIP);
  g.trophy(0, 1, SHIP);
  g.capture(0, 1);
  g.capture(0, 2);
  assert.equal(g.objective[0], 26);
});

test("Admiral's Act II: Court Enforcers' Abduct captures Regent agents", () => {
  const g = start("F7");
  g.era = 2;
  g.objective[0] = 30;
  g.regent = [true, true, true];
  const p = g.players[0];
  p.guild.push(COURT.find((c) => c.id === "BC14")!);
  p.slots = p.slots.map((_, i) => (i < 3 ? "weapon" : null));
  g.court[1].agents = [0, 2, 0];
  g.apply({ kind: "abduct", card: 1 });
  assert.deepEqual([p.captives, g.objective[0]], [[0, 2, 0], 26]);
});

test("F712B Dominate Rival Regents", () => {
  // F712B: "advance 2 for each Regent agent you capture." 23.1.4 Capture: "Place the prompted piece in the Captives box"
  const g = start("F7");
  g.era = 2;
  g.objective[0] = 10;
  g.regent = [true, true, false];
  g.court[1].agents = [1, 2, 1];
  g.take(0, 1, "captives");
  assert.deepEqual([g.players[0].captives, g.objective[0]], [[0, 2, 1], 6]);
  g.capture(0, 1);
  assert.equal(g.objective[0], 4);
});

test("Honor Guard keeps Weapon Guild cards from a battle's raid and the Guildmasters' steal while its holder has Weapons", () => {
  const g = start("F7");
  const q = g.players[1];
  q.guild.push(
    FATE_CARDS.F705,
    COURT.find((c) => c.id === "BC14")!,
  );
  q.slots = q.slots.map((_, i) => (i === 0 ? "weapon" : null));
  const card = q.guild.length - 1;
  const takes = (options: Choice[] | null) => (options ?? []).filter((c) => c.kind === "take" && c.from === 1 && c.card === card).length;
  g.battle = { attacker: 0, defender: 1, system: 5, roll: face(""), razed: [], fresh: true, assaults: 0, assault: null };
  g.fresh[5][0] = 2;
  assert.equal(takes(g.options({ t: "raid", keys: 6 })), 0);
  assert.equal(takes(g.options({ t: "guildmaster", seat: 0, suit: "weapon" })), 0);
  q.slots[0] = null;
  assert.equal(takes(g.options({ t: "raid", keys: 6 })), 1);
  assert.equal(takes(g.options({ t: "guildmaster", seat: 0, suit: "weapon" })), 1);
});

test("Admiral's Act II: an Outlaw's agents ransacked and an Outlaw Hegemon's Banner are Trophies taken in battle", () => {
  const g = start("F7");
  g.era = 2;
  g.objective[0] = 30;
  g.regent = [true, false, true];
  g.battle = { attacker: 0, defender: 1, system: 1, roll: face(""), razed: [], fresh: true, assaults: 0, assault: null };
  g.court[1].agents = [0, 2, 0];
  g.take(0, 1, "trophies");
  assert.equal(g.objective[0], 26);
  g.herald = 1;
  g.banners = [1];
  g.tattered = [1];
  g.hit(1, 1, "banner", 0);
  assert.equal(g.objective[0], 24);
});

test("Magnate's Resolution and Act II: a completed objective adds Elder Broker, Relic Fence and Prison Wardens; a failed one adds the 5 Cartels; Gain Monopolies gives a Monopoly for more than half a type's resources, its supply counts for its ambition, and a third party's Transfer Asset needs its holder's consent", () => {
  const f = start("F2", "F3");
  f.resolve(1);
  assert.deepEqual(
    f.courtDeck.slice(-5).map((c) => c.print ?? c.id),
    ["F307", "F308", "F309", "F310", "F311"],
  );
  // Weapon Cartel
  const p = f.players[0];
  p.guild.push(f.courtDeck[f.courtDeck.length - 3]);
  // the setup's weapons: the Cartel's owner holds 2, and the supply the other 3
  for (const q of f.players) q.slots = q.slots.map((r) => (r === "weapon" ? null : r));
  f.supply.weapon = 3;
  p.slots[p.slots.findIndex((r) => !r)] = "weapon";
  p.slots[p.slots.findIndex((r) => !r)] = "weapon";
  const { weapon } = f.supply;
  // F320: "The Warlord ambition now counts the total of Trophies and Weapons". Without War Profiteering, Warlord counts Trophies
  assert.equal(f.count("warlord", p.seat), 0);
  // a player has the resources on Cartel cards (card FAQ, Keeper's Trust)
  assert.equal(f.owned(0, "weapon"), p.slots.filter((r) => r === "weapon").length + f.supply.weapon);
  f.players[1].slots[0] = "weapon";
  f.supply.weapon--;
  f.turn!.prelude = true;
  assert.ok(f.preludes(0).some((c) => c.kind === "prelude" && c.card === "F309"));
  f.endChapter();
  assert.deepEqual([f.players[1].slots[0], f.supply.weapon], [null, weapon]);

  const g = start("F3");
  g.objective = [0, 5, 5];
  g.courtDiscard.push(g.courtDeck.splice(0, 1)[0], { ...CAMPAIGN_COURT[0] });
  g.issued++;
  second(g);
  const q = g.players[0];
  assert.deepEqual([g.objective[0], g.monopolies, g.laws], [12, [null, null, null, null, null], ["F318", "F319", "F320"]]);
  assert.ok([...g.courtDeck, ...g.court.map((c) => c.card)].some((c) => c.id === "BC02"));
  for (const print of ["F304", "F305", "F306"]) assert.ok([...g.courtDeck, ...g.court.map((c) => c.card)].some((c) => c.print === print));
  // Gain Monopolies
  for (const x of g.players) x.slots = x.slots.map(() => null);
  g.supply = { material: 2, fuel: 5, weapon: 5, relic: 5, psionic: 5 };
  q.slots = ["material", "material", "material", null, null, null];
  g.stack = [{ t: "monopolies" }];
  g.decision();
  assert.deepEqual([g.monopolies, g.objective[0]], [[0, null, null, null, null], 11]);
  assert.equal(g.count("tycoon", q.seat), 5 + q.guild.filter((c) => c.suit === "material" || c.suit === "fuel").length);
  // War Profiteering
  q.slots[3] = "weapon";
  assert.equal(g.count("warlord", q.seat), 1 + q.guild.filter((c) => c.suit === "weapon").length);
  g.chapterEnd();
  assert.equal(g.objective[0], 10);
  // a Rival with 3 of the 5 takes it, though the holder has the supply
  g.players[1].slots = ["material", "material", "material", null, null, null];
  q.slots = ["material", null, null, null, null, null];
  g.supply.material = 1;
  g.monopolize();
  assert.deepEqual([g.monopolies[0], g.objective[0]], [1, 10]);
  // Monopoly Consent
  g.players[2].slots[0] = "material";
  g.players[1].slots[2] = null;
  assert.deepEqual(g.consents(2, 0, { a: "resource", slot: 0 }, null), [1]);
  assert.deepEqual(g.consents(1, 0, { a: "resource", slot: 0 }, null), []);
  g.stack = [{ t: "answer", seat: 0, from: 2, give: { a: "resource", slot: 0 }, get: null }];
  g.apply({ kind: "answer", accept: true });
  assert.deepEqual([g.stack.at(-1)!.t, g.decision()!.seat, g.players[2].slots[0]], ["consent", 1, "material"]);
  g.apply({ kind: "answer", accept: true });
  assert.deepEqual([g.players[2].slots[0], q.slots.filter((r) => r === "material").length], [null, 2]);
  g.forced = [1];
  assert.deepEqual(g.consents(2, 0, { a: "resource", slot: 0 }, null), []);
});

test("Caretaker's Resolution and Act II: a completed objective takes the map's Golems and adds lore and the Unstable cards; a failed one scraps the map's Golems and adds Stone-Speakers; Librarians attaches lore to the card that refills the Court; lore advances the objective", () => {
  const f = start("F5");
  f.golems.forEach((x, i) => (x.kind = i));
  f.receive(0, 3);
  f.resolve(0);
  assert.deepEqual(
    f.golems.map((x) => [x.system, x.seat]),
    [
      [null, null],
      [null, null],
      [null, null],
      [null, 0],
    ],
  );
  assert.deepEqual(
    f.courtDeck.slice(-2).map((c) => c.id),
    ["F504", "F508"],
  );
  assert.ok(!f.knows(0, "F502") && !f.has(0, "F504"));
  census(f);
  // Unstable Harvester
  const harvester = f.courtDeck.pop()!;
  f.court.push({ card: harvester, agents: [0, 0, 0] });
  f.players[0].slots[0] = "fuel";
  f.supply.fuel--;
  f.crisis(harvester);
  assert.deepEqual([f.players[0].slots[0], f.court.some((c) => c.card === harvester)], [null, true]);
  f.golems[3].awake = false;
  f.take(1, f.court.length - 1, "captives");
  assert.deepEqual([f.golems[3].seat, f.golems[3].awake, f.courtDiscard.includes(harvester)], [1, true, true]);

  const g = start("F5");
  g.objective = [0, 5, 5];
  second(g);
  const p = g.players[0];
  assert.deepEqual([g.objective[0], g.laws, g.has(p.seat, "F513"), g.knows(0, "F502")], [8, ["F514", "F515"], true, false]);
  assert.ok(g.golems.every((x) => x.seat === 0 && x.slot === null));
  assert.equal([...g.courtDeck, ...g.court.map((c) => c.card)].filter((c) => c.kind === "lore").length, 6);
  assert.equal(g.cards().filter((c) => c.event).length, 3);
  census(g);
  // Unstable Warrior and Seeker
  g.damaged[1][0] = 2;
  p.ships -= 2;
  crisis(g, "F511");
  assert.equal(g.damaged[1][0], 0);
  g.rolled = { symbol: 2, edict: false, cluster: 3 };
  const there = g.fresh.reduce((k, x, s) => k + (s % 4 === 2 ? x[0] : 0), 0);
  const gate = g.fresh[12][0];
  crisis(g, "F509");
  assert.equal(g.fresh[12][0], gate + there);
  census(g);
  // Librarians
  const i = g.court.length;
  g.court.push({
    card: g.courtDeck.splice(
      g.courtDeck.findIndex((c) => c.kind === "guild"),
      1,
    )[0],
    agents: [1, 0, 0],
  });
  p.agents--;
  g.stack = [{ t: "act", seat: 0 }];
  g.take(0, i, "captives");
  let d = g.decision()!;
  assert.deepEqual(kinds(d.options), ["stop", "shelve"]);
  g.apply({ kind: "shelve" });
  const under = g.court[i].card;
  assert.ok(g.attachments.some((x) => x.under === under && x.card.kind === "lore"));
  census(g);
  // securing lore advances 2, also as an attachment
  g.court[i].agents[0] = 1;
  p.agents--;
  g.take(0, i, "captives");
  assert.equal(g.objective[0], under.kind === "lore" ? 4 : 6);
  g.stack = [{ t: "act", seat: 0 }];
  // more lore than each Rival
  const lore = lores(p.lore);
  const before = g.objective[0];
  g.chapterEnd();
  assert.equal(g.objective[0], before - g.players.filter((q) => lores(q.lore) < lore).length);
  // Transfer Lore and Transfer Golem
  const id = p.lore.find((x) => x.startsWith("L") && x !== "L13");
  if (id) assert.ok(g.deals(0, 1).some((x) => x.a === "lore" && x.id === id));
  g.players[1].slots = g.players[1].slots.map(() => null);
  assert.equal(g.deals(0, 1).filter((x) => x.a === "golem").length, 4);
  g.deal(0, 1, { a: "golem", golem: 2 });
  assert.equal(g.golems[2].seat, 1);
  // Librarians' Crisis
  g.stack = [...g.fateCrises()];
  d = g.decision()!;
  assert.deepEqual([d.seat, kinds(d.options)], [0, ["shelf"]]);
  g.apply(d.options[0]);
  assert.ok(!g.has(p.seat, "F513") && g.attachments.some((x) => x.card.id === "F513"));
});

test("Caretaker's grand ambitions: with a Golem, scrapping a lore card other than the Golem Hearth fulfills one, and scrapping a Golem the other", () => {
  const g = start("F5");
  const p = g.players[0];
  for (const golem of g.golems) [golem.system, golem.seat, golem.slot] = [null, null, null];
  assert.deepEqual(g.grand(0), [false, false]);
  g.receive(0, 1);
  const lore = p.lore.filter((x) => x !== "F503");
  assert.ok(lore.length > 0 && p.lore.includes("F503"));
  g.stack = [{ t: "feed", seat: 0, lore: true }];
  g.apply(g.decision()!.options[0]);
  g.apply(g.decision()!.options[0]);
  assert.deepEqual(g.grand(0), [true, true]);
  assert.deepEqual([p.lore.length, p.lore.includes("F503"), g.golems[1].seat], [lore.length, true, null]);
  census(g);
});

test("Caretaker's grand ambitions are choices: at a chapter's end they may scrap a lore card, then may scrap a Golem", () => {
  // F5: "At the end of a chapter, you have a Golem and choose to scrap 1 lore card you have except the Golem Hearth."
  // "At the end of a chapter, you choose to scrap 1 Golem you have." "You may scrap the Golem after scrapping the lore card."
  const g = start("F5");
  g.era = 3;
  const p = g.players[0];
  for (const golem of g.golems) [golem.system, golem.seat, golem.slot] = [null, null, null];
  g.receive(0, 1);
  const lore = p.lore.filter((x) => x !== "F503");
  g.stack = [{ t: "endChapter" }];
  assert.deepEqual(g.decision()!.options, [...lore.toReversed().map((x) => ({ kind: "feed", lore: x })), { kind: "stop" }]);
  g.apply({ kind: "stop" });
  assert.deepEqual(g.decision()!.options, [{ kind: "feed", golem: 1 }, { kind: "stop" }]);
  g.apply({ kind: "feed", golem: 1 });
  assert.deepEqual(g.grand(0), [false, true]);
  assert.deepEqual([p.lore.length, g.golems[1].seat], [lore.length + 1, null]);
  census(g);
});

test("F405 Material Liaisons", () => {
  // F405: "When you Copy to build, you may gain 1 Material."
  const g = start();
  const p = g.players[0];
  p.guild.push(LIAISONS[0]);
  p.slots = p.slots.map(() => null);
  g.turn!.suit = "construction";
  const home = g.buildings.findIndex((bs) => bs.some((b) => b?.owner === 0));
  g.buildings[home][g.buildings[home].findIndex((b) => b?.owner === 0)]!.kind = "starport";
  const build = g.actions(0, ["build"]).find((c) => c.kind === "build")!;
  g.turn!.mode = "copy";
  g.act(0, build);
  const d = g.decision()!;
  assert.deepEqual(kinds(d.options), ["gain", "stop"]);
  g.apply({ kind: "stop" });
  assert.ok(!p.slots.includes("material"));
});

test("F405 Liaison attach targets", () => {
  // 13.2.1: "place above a card in the Court that does not have an attached card."
  const g = start();
  g.players[0].guild.push(LIAISONS[0]);
  g.court.forEach((c) => c.agents.fill(0));
  g.attachments.push({ under: g.court[2].card, card: LIAISONS[1] });
  g.issued++;
  g.turn!.prelude = true;
  const targets = g.preludes(0).flatMap((c) => (c.kind === "prelude" && c.card === LIAISONS[0].id ? [c.target] : []));
  assert.deepEqual(targets, [0, 1, 3, 4]);
});

test("13.2.2 Securing: with a When Secured on the card and on its attached card, the player picks which comes first", () => {
  // 13.2.2: "When you secure a card, also secure its attached card. If both have When Secured actions, resolve them in either order."
  // F403: "When Secured: Search the Court deck and discard pile to take any 1 Guild card."
  // F613 Outrage Spreads prints BC28's words and has its id
  for (const first of ["F403", "BC28"]) {
    const g = start("F4");
    for (const p of g.players) p.guild = p.guild.filter((c) => c.id !== "F403");
    g.court[1] = { card: CAMPAIGN_CARDS.get("F613")!, agents: [2, 0, 0] };
    g.players[0].agents -= 2;
    g.attachments = [{ under: g.court[1].card, card: CAMPAIGN_CARDS.get("F403")! }];
    g.stack = [{ t: "act", seat: 0 }];
    g.take(0, 1, "captives");
    const d = g.decision()!;
    assert.deepEqual(d.options, [
      { kind: "resolve", what: "secured", card: "BC28" },
      { kind: "resolve", what: "secured", card: "F403" },
    ]);
    assert.equal(describe(g, 0, d.options[0]), "Resolve Outrage Spreads' When Secured first");
    assert.equal(describe(g, 0, d.options[1]), "Resolve Guild Overseers' When Secured first");
    g.apply({ kind: "resolve", what: "secured", card: first });
    const order: string[] = [];
    for (let e = g.decision(); e && g.stack.at(-1)!.t !== "act"; e = g.decision()) {
      order.push(g.stack.at(-1)!.t);
      g.apply(e.options.find((c) => c.kind === "search") ?? e.options[0]);
    }
    assert.deepEqual(
      order.filter((t) => t === "search" || t === "spreads"),
      first === "F403" ? ["search", "spreads"] : ["spreads", "search"],
    );
    assert.ok(g.has(0, "F403"));
  }
});

test("F504 Stone-Speakers: ending the turn on a Bards declaration made before seizing also ends the chance to seize", () => {
  // F504: "When you declare an ambition, you may end your turn immediately."
  // F610 FAQ: "In what order do you choose to seize the initiative and declare an ambition? Either order."
  const g = start("F5");
  assert.ok(g.has(0, "F504"));
  g.players[0].guild.push(CAMPAIGN_CARDS.get("BC25")!);
  g.lead = card("construction", 2);
  g.leadNumber = 2;
  g.declared = false;
  g.initiative = 1;
  g.seized = null;
  const c = card("construction", 4);
  g.players[0].hand = [c, card("mobilization", 2)];
  g.stack = [{ t: "endRound" }, { t: "follow", seat: 2 }, { t: "follow", seat: 0 }];
  g.apply({ kind: "play", card: c, mode: "surpass" });
  g.apply(g.decision()!.options.find((x) => x.kind === "declare")!);
  g.apply(g.decision()!.options.find((x) => x.kind === "hush")!);
  for (let d = g.decision()!; d.seat === 0; d = g.decision()!) {
    assert.notEqual(g.stack.at(-1)!.t, "seize");
    g.apply(d.options[0]);
  }
  assert.deepEqual([g.seized, g.stack.at(-1)], [null, { t: "follow", seat: 2 }]);
});

test("F405 Liaisons: the Prelude may attach to the Council tucked under a played card", () => {
  // F405: "You may attach this to a Court card with no agents to declare the Tycoon ambition."
  // the FAQ on 13.2: "It's technically still there" (RULINGS.md, judged 2026-12-29)
  const g = start();
  g.players[0].guild.push(LIAISONS[0]);
  const [{ card: council }] = g.court.splice(
    g.court.findIndex((c) => c.card.kind === "council"),
    1,
  );
  [g.session, g.tucked] = [false, 1];
  g.turn!.prelude = true;
  const tucked = () => g.preludes(0).find((c) => c.kind === "prelude" && c.card === LIAISONS[0].id && c.target === -1);
  const c = tucked()!;
  assert.equal(describe(g, 0, c), "Use Material Liaisons on Imperial Council");
  g.stack = [{ t: "act", seat: 0 }];
  g.apply(c);
  assert.deepEqual([g.attachments, g.markers.some((m) => m.box === "tycoon")], [[{ under: council, card: LIAISONS[0] }], true]);
  g.players[0].guild.push(LIAISONS[1]);
  assert.ok(!g.preludes(0).some((c) => c.kind === "prelude" && c.target === -1));
});

test("Advocate's Resolution and Act II: Guild Overseers goes to the Court deck with the Liaisons or Guild Struggle; a Liaison gains on a Copy and attaches to declare; the Advocate's Demand takes a Guild card for a Favor; the objective counts suits and Rivals with fewer Guild cards", () => {
  const f = start("F4");
  const p = f.players[0];
  f.resolve(0);
  // Guild Overseers leaves first, so the Advocate leads only Psionic, with Guild Investigators
  assert.deepEqual(
    f.courtDeck.slice(-3).map((c) => c.id),
    ["F411", "F403", "F409"],
  );
  assert.ok(!f.has(p.seat, "F403"));
  census(f);
  // Guild Struggle
  const struggle = f.courtDeck.splice(-3, 1)[0];
  f.court.push({ card: struggle, agents: [0, 0, 0] });
  const [relic, psionic] = [LIAISONS[3], f.courtDeck.pop()!];
  f.players[2].guild.push(relic);
  f.stack = [];
  f.crisis(struggle);
  for (let d = f.decision(); d; d = f.decision()) {
    assert.ok(kinds(d.options).every((k) => k === "gift"));
    f.apply(d.options[0]);
  }
  // 13.1.1: "Protected Guild cards cannot be removed from the holder's play area". So seat 0 keeps Guild Investigators, 1 keeps Parade Fleets and 2 keeps Merchant League
  assert.deepEqual(
    f.players.map((q) => q.guild.map((c) => c.id)),
    [["F402", "F408"], ["F202"], ["F302"]],
  );
  assert.ok(f.courtDeck.includes(struggle));
  // Liaisons
  p.guild.push(psionic);
  f.stack = [{ t: "act", seat: 0 }];
  f.turn!.mode = "copy";
  const i = f.court.findIndex((c) => c.card.kind !== "council");
  f.act(0, { kind: "influence", card: i });
  // F409: "When you Copy to influence, you may gain 1 Psionic."
  f.apply({ kind: "gain", resource: "psionic" });
  assert.ok(p.slots.includes("psionic"));
  p.slots = p.slots.map(() => null);
  f.court.forEach((c) => c.agents.fill(0));
  f.turn!.prelude = true;
  const attach = f.preludes(0).filter((c) => c.kind === "prelude" && c.card === "F408");
  assert.equal(attach.length, f.court.length);
  f.prelude(0, attach[1] as Of<"prelude">);
  assert.ok(f.markers.some((m) => m.box === "keeper") && f.attachments.some((x) => x.card.id === "F408" && x.under === f.court[1].card));

  const g = start("F4");
  g.objective = [0, 5, 5];
  second(g);
  const q = g.players[0];
  assert.deepEqual([g.objective[0], g.laws, g.has(q.seat, "F403")], [12, ["F413", "F414"], false]);
  assert.equal([...g.courtDeck, ...g.court.map((c) => c.card)].filter((c) => /^F40[3-9]$/.test(c.id) || c.print === "F410").length, 7);
  census(g);
  // Guild Overseers' When Secured
  g.stack = [{ t: "search", seat: 1 }];
  const found = g.decision()!.options[0] as Of<"search">;
  const card = g.courtDeck[found.card];
  g.apply(found);
  assert.ok(g.players[1].guild.includes(card) && !g.courtDeck.includes(card));
  // Advocate's Demand
  q.guild = q.guild.filter((c) => c.suit !== card.suit);
  g.players[1].guild = [card];
  g.players[2].guild = [];
  g.stack = [...fateEdicts(g)];
  let d = g.decision()!;
  assert.deepEqual([d.seat, d.options], [0, [{ kind: "stop" }, { kind: "summon", from: 1, card: 0 }]]);
  g.apply(d.options[1]);
  d = g.decision()!;
  assert.deepEqual([d.seat, kinds(d.options)], [1, ["comply"]]);
  const agents = q.agents;
  g.apply({ kind: "comply", give: true });
  assert.deepEqual([q.guild.includes(card), g.favors[1][0], q.agents], [true, 1, agents - 1]);
  // Guild Negotiations
  // the rules FAQ on 17.2.1.4: "Can I give away frozen resources or protected Guild cards? No."
  assert.equal(g.deals(0, 1).filter((x) => x.a === "guild").length, q.guild.filter((c) => c.keys !== 0).length);
  assert.deepEqual(g.consents(1, 2, { a: "guild", card: 0 }, null), [0]);
  // the objective
  const before = g.objective[0];
  g.chapterEnd();
  assert.equal(g.objective[0], Math.max(0, before - new Set(q.guild.map((c) => c.suit)).size - 2));
});

test("Believer's Resolution and Act II: the Faithful stack joins the Court deck with Plot to Kidnap or The Prodigal One and Secret Order; The Young Light draws a played Faithful card back; the Doctrine sets the side, bars other Ideals and places its own; the objective counts Power from ambitions with Ideals", () => {
  const f = start("F8");
  const p = f.players[0];
  f.objective[0] = 0;
  f.resolve(0);
  assert.deepEqual(
    f.courtDeck.slice(-10).map((c) => c.id),
    ["F817", ...FAITHFUL.map((c) => `FAITH${c.number}`)],
  );
  assert.deepEqual([f.has(p.seat, "F816"), f.knows(0, "F803"), f.faith], [true, false, []]);
  census(f);
  const h = start("F8");
  h.resolve(0);
  assert.deepEqual(
    h.courtDeck.slice(-11).map((c) => c.print ?? c.id),
    ["F818", "F819", ...FAITHFUL.map((c) => `FAITH${c.number}`)],
  );
  assert.ok(!h.has(0, "F816"));
  census(h);
  // The Young Light
  const [spare, event] = [p.hand[0], { ...p.hand[0], event: true as const }];
  p.hand = [event, spare];
  f.played = [{ seat: 1, card: FAITHFUL[8], up: true }];
  f.turn!.prelude = true;
  const light = f.preludes(0).filter((c) => c.kind === "prelude" && c.card === "F816");
  assert.deepEqual(light, [{ kind: "prelude", card: "F816", target: 0, slot: 1 }]);
  f.prelude(0, light[0] as Of<"prelude">);
  assert.deepEqual([p.hand, f.discard.at(-1), f.has(p.seat, "F816")], [[event], spare, false]);
  f.endRound();
  assert.deepEqual([p.hand, f.has(p.seat, "F816"), f.courtDiscard.some((c) => c.id === "F816")], [[event, FAITHFUL[8]], true, false]);
  // Plot to Kidnap
  const plot = f.courtDeck.splice(-10, 1)[0];
  f.court.push({ card: plot, agents: [0, 0, 1] });
  f.players[1].hand = [FAITHFUL[4], FAITHFUL[6]];
  p.hand = [];
  f.stack = [];
  f.crisis(plot);
  assert.deepEqual([f.players[1].hand, f.discard.includes(FAITHFUL[6]), f.attachments.map((x) => [x.under, x.card.id])], [[FAITHFUL[4]], true, [[plot, "F816"]]]);
  f.take(2, f.court.length - 1, "captives");
  assert.deepEqual([f.players[2].hand.includes(FAITHFUL[6]), f.has(2, "F816"), f.courtDiscard.includes(plot)], [true, true, true]);

  const g = start("F8");
  g.objective = [0, 5, 5];
  second(g);
  const q = g.players[0];
  assert.deepEqual([g.objective[0], g.doctrine, g.ideals, g.has(q.seat, "F816")], [18, g.initiative === 0 ? "zeal" : "wisdom", [null, null, null, null, null], true]);
  census(g);
  // Set Doctrine
  g.doctrine = "wisdom";
  g.stack = [...fateEdicts(g)];
  const d = g.decision()!;
  assert.deepEqual([d.seat, d.options], [0, [{ kind: "stop" }, { kind: "doctrine" }]]);
  g.apply(d.options[1]);
  assert.equal(g.doctrine, "zeal");
  // Doctrinal Faith
  g.ideals[0] = "wisdom";
  g.markers.forEach((m) => (m.box = null));
  g.turn = null;
  g.initiative = 0;
  q.hand = [{ ...FAITHFUL[2], suit: "wisdom" }];
  g.stack = [{ t: "lead" }];
  const leads = g.options(g.stack[0])!.filter((c) => c.kind === "lead");
  assert.deepEqual(
    leads.map((c) => [c.card.suit, c.declare]),
    [
      ["zeal", null],
      ["zeal", "tyrant"],
      ["zeal", "warlord"],
      ["zeal", "keeper"],
      ["zeal", "empath"],
    ],
  );
  g.apply(leads[2]);
  assert.deepEqual(g.ideals, ["wisdom", null, "zeal", null, null]);
  // the objective
  g.won(0, "keeper", 5);
  assert.equal(g.objective[0], 18);
  g.won(0, "warlord", 7);
  assert.equal(g.objective[0], 11);
});

test("F216 Armistice When Secured", () => {
  // F216: "You must place all agents from here and the card to which it's attached onto any other Court cards."
  const g = fated("F2");
  g.stack = [{ t: "armistice", seat: 0 }];
  g.apply({ kind: "armistice", card: 1 });
  g.court[1].agents = [2, 1, 0];
  g.players[0].agents -= 2;
  g.players[1].agents--;
  const [agents, captives] = [g.players[0].agents, g.players[0].captives.slice()];
  g.take(0, 1, "captives");
  for (let x = g.decision(); x?.options[0].kind === "scatter"; x = g.decision()) g.apply(x.options[0]);
  assert.deepEqual([g.players[0].agents, g.players[0].captives, g.court.reduce((k, c) => k + c.agents[0] + c.agents[1], 0)], [agents, captives, 3]);
});

test("Founder's Resolution and Act II: Book of Liberation builds Free buildings and Political Intrigue moves Favors, or the Unions join the Court deck; Members tax Free cities and keep the Armistice; the Commonwealth shares its ambition; the objective counts Members and Free cities", () => {
  const f = start("F2");
  const p = f.players[0];
  f.objective[0] = 0;
  f.resolve(0);
  assert.deepEqual([f.knows(0, "F204"), f.courtDeck.slice(-3).map((c) => c.id)], [true, ["F205", "F206", "F207"]]);
  census(f);
  const h = start("F2");
  h.resolve(0);
  assert.deepEqual(
    h.courtDeck.slice(-4).map((c) => [c.name, c.print]),
    [
      ["Construction Union", "F208"],
      ["Construction Union", "F209"],
      ["Admin Union", "F210"],
      ["Admin Union", "F211"],
    ],
  );
  // Book of Liberation
  const s = f.buildings.findIndex((bs, s) => bs.some((b) => b?.owner === f.F) && bs.includes(null) && !f.fresh[s][f.E]);
  f.fresh[s][0]++;
  p.ships--;
  p.outrage = [TYPE[s]!];
  p.agents--;
  assert.ok(!f.actions(0, ["battle"]).some((c) => c.kind === "battle" && c.defender === f.F));
  const raise = f.actions(0, ["build"]).filter((c) => c.kind === "raise" && c.system === s);
  assert.deepEqual(raise, [
    { kind: "raise", system: s, piece: "city" },
    { kind: "raise", system: s, piece: "starport" },
  ]);
  f.act(0, raise[0], false);
  assert.deepEqual([f.buildings[s].filter((b) => b?.owner === f.F).length, p.outrage], [2, []]);
  census(f);
  // Political Intrigue
  const [crisis, secured] = f.courtDeck.splice(-2);
  f.court.push({ card: crisis, agents: [0, 0, 0] });
  f.rolled.symbol = 1;
  f.stack = [];
  // each gives their own agent, not the Favor they were just given (the designer on GitHub, LederCards/cards#147: "C is correct", either one works)
  const own = () => {
    for (let t = f.stack.at(-1); t?.t === "boon"; t = f.stack.at(-1)) f.apply({ kind: "boon", of: t.from });
  };
  f.crisis(crisis);
  own();
  assert.deepEqual([f.favors[1][0], f.favors[2][1], f.favors[0][2], f.courtDeck.includes(crisis)], [1, 1, 1, true]);
  f.secured(0, secured, 1);
  own();
  assert.deepEqual([f.favors[0], f.courtDiscard.includes(secured)], [[0, 1, 2], true]);

  const g = start("F2");
  g.objective = [0, 5, 5];
  second(g);
  const q = g.players[0];
  assert.deepEqual([g.objective[0], g.members, g.armistices, g.laws], [14, [true, true, true], 2, ["F214", "F215", "F222"]]);
  census(g);
  // Commonwealth Membership
  const city = g.buildings.findIndex((bs, s) => bs.some((b) => b?.owner === g.F && b.kind === "city") && !g.fresh[s][0]);
  g.imperial += g.fresh[city][g.E];
  g.fresh[city][g.E] = 0;
  g.turn = { seat: 0, suit: "administration", pips: 3, mode: "lead", prelude: false, weapon: false, taxed: [], built: [], spent: [], preludes: 0, secured: [], fenced: 0, summoned: false };
  assert.ok(g.actions(0, ["tax"]).some((c) => c.kind === "tax" && c.system === city));
  // Call for Armistice
  g.players.forEach((x, seat) => (x.power = 2 * seat));
  g.stack = [...fateEdicts(g)];
  const d = g.decision()!;
  assert.deepEqual([d.seat, kinds(d.options)], [0, ["stop", "armistice"]]);
  g.apply({ kind: "armistice", card: 0 });
  assert.deepEqual([g.armistices, g.armistice()], [1, true]);
  census(g);
  g.fresh[city][0]++;
  g.fresh[city][1]++;
  const fights = () => g.actions(0, ["battle"]).filter((c) => c.kind === "battle" && c.system === city);
  assert.deepEqual(fights(), []);
  g.members[1] = false;
  assert.deepEqual([...new Set(fights().map((c) => c.kind === "battle" && c.defender))], [1]);
  g.fresh[city][0]--;
  g.fresh[city][1]--;
  // securing the Armistice places the agents on other cards
  g.court[0].agents = [2, 1, 0];
  q.agents -= 2;
  g.players[1].agents--;
  g.take(0, 0, "captives");
  for (let x = g.decision(); x?.options[0].kind === "scatter"; x = g.decision()) g.apply(x.options[0]);
  assert.deepEqual([g.armistices, g.armistice(), q.captives[1], g.court.reduce((k, c) => k + c.agents[0] + c.agents[1], 0)], [2, false, 0, 3]);
  // the Commonwealth Ambition
  g.stack = [];
  g.declare(0, "tycoon");
  assert.ok(g.stack.some((t) => t.t === "commonwealth"));
  g.commonwealth = "tycoon";
  g.members = [true, true, false];
  g.markers.forEach((m, i) => (m.box = i ? null : "tycoon"));
  const total = g.markers[0].first + g.markers[0].second;
  g.players.forEach((x, seat) => (x.slots = x.slots.map((_, i) => (i < [1, 1, 1][seat] ? "fuel" : null))));
  const before = g.players.map((x) => x.power);
  g.share("tycoon", before);
  assert.deepEqual([g.players.map((x, i) => x.power - before[i]), g.objective[0]], [[Math.floor(total / 2), Math.floor(total / 2), 0], 10]);
  g.players[1].slots.fill(null);
  g.players[2].slots = g.players[2].slots.map((_, i) => (i < 3 ? "fuel" : null));
  g.share("tycoon", before);
  assert.deepEqual(
    g.players.map((x, i) => x.power - before[i]),
    [0, 0, 2 * total + g.bonus(g.players[2])],
  );
  // the objective
  const free = g.buildings.reduce((k, bs, s) => k + (g.fresh[s][g.E] ? 0 : bs.filter((b) => b?.owner === g.F && b.kind === "city").length), 0);
  g.chapterEnd();
  assert.equal(g.objective[0], Math.max(0, 10 - free));
});

test("F610 Galactic Bards: under Partisan Seizing, declaring may come before the choice to seize", () => {
  // F610 FAQ: "In what order do you choose to seize the initiative and declare an ambition? Either order."
  // F603: "you may seize the initiative by Provoking Outrage". Relic Outrage discards the Bards, a Relic card.
  const g = fated("F6");
  const seat = 1;
  g.players[seat].guild.push(CAMPAIGN_CARDS.get("BC25")!);
  g.laws.push("F616");
  g.lead = card("aggression", 2);
  g.leadNumber = 2;
  g.declared = false;
  g.initiative = 0;
  g.seized = null;
  const c = card("construction", 4);
  g.players[seat].hand = [c, card("mobilization", 2)];
  g.stack = [{ t: "endRound" }, { t: "follow", seat }];
  g.apply({ kind: "play", card: c, mode: "pivot" });
  const options = g.decision()!.options;
  assert.ok(options.some((o) => o.kind === "outrage" && o.resource === "relic"));
  const declare = options.find((o) => o.kind === "declare")!;
  assert.ok(declare);
  g.apply(declare);
  assert.ok(g.declared);
  while (g.stack.at(-1)!.t !== "seize") g.apply({ kind: "stop" });
  g.apply({ kind: "outrage", resource: "relic" });
  assert.deepEqual([g.seized, g.has(seat, "BC25")], [seat, false]);
});

test("F513 Librarians: the lore goes on the card that refilled the Court when the secure also returns the Council", () => {
  // F513: "After you secure a card, you may draw 1 lore card from the lore deck and attach it to the card that refilled the Court."
  // 16.3: "If it flips while tucked under a card, return it to the Court."
  const g = fated("F5");
  const p = g.players[0];
  p.guild.push(CAMPAIGN_CARDS.get("F116")!);
  g.court.splice(
    g.court.findIndex((c) => c.card.kind === "council"),
    1,
  );
  g.tucked = 1;
  g.session = false;
  const i = 1;
  g.court[i] = {
    card: g.courtDeck.splice(
      g.courtDeck.findLastIndex((c) => c.kind === "guild"),
      1,
    )[0],
    agents: [1, 0, 0],
  };
  p.agents--;
  const before = new Set(g.court.map((c) => c.card));
  g.stack = [{ t: "act", seat: 0 }];
  g.take(0, i, "captives");
  for (let d = g.decision()!; g.stack.at(-1)!.t !== "act"; d = g.decision()!) g.apply(d.options.find((c) => c.kind === "shelve" || c.kind === "insiders") ?? d.options[0]);
  assert.equal(g.court[0].card.kind, "council");
  const refill = g.court.find((c) => !before.has(c.card) && c.card.kind !== "council")!;
  assert.deepEqual(
    g.attachments.filter((x) => x.card.kind === "lore").map((x) => x.under.id),
    [refill.card.id],
  );
});

test("F216 Armistice: on its own in the Court it still protects, and securing it scatters its agents and tucks it", () => {
  // F216: "While this is in the Court, Members of the Commonwealth cannot harm each other or Free buildings."
  // "When Secured: You must place all agents from here and the card to which it's attached onto any other Court cards. Tuck this card behind Edict 25."
  // FAQ: "When it is secured in a future Act, it will again return to behind Edict 25."
  const g = fated("F2");
  const i = g.court.findIndex((c) => c.card.kind !== "council");
  g.armistices--;
  g.issued++;
  g.court[i] = { card: FATE_CARDS.F216, agents: [1, 1, 0] };
  g.players[0].agents--;
  g.players[1].agents--;
  assert.deepEqual([g.armistice(), g.spares(0, 1), g.spares(0, g.F)], [true, true, true]);
  const deck = g.courtDeck.length;
  g.stack = [{ t: "act", seat: 0 }];
  g.take(0, i, "captives");
  for (let d = g.decision()!; g.stack.at(-1)!.t === "scatter"; d = g.decision()!) g.apply(d.options[0]);
  assert.deepEqual([g.armistices, g.armistice(), g.players[0].captives[1], g.courtDeck.includes(FATE_CARDS.F216), g.courtDeck.length], [2, false, 0, false, deck - 1]);
  assert.equal(
    g.court.reduce((k, c) => k + c.agents[0] + c.agents[1], 0),
    2,
  );
});

test("F213 Founder of the Commonwealth: the title and the marker stay with a Founder who takes a new Fate", () => {
  // judge 198: "Only the failed branch of F223 scraps F213 and the marker. Completion therefore keeps them." 21.6.2.1: "Don't scrap anything that is in play"
  for (const done of [true, false]) {
    const g = fated("F2");
    g.objective = [done ? 0 : 5, 0, 0];
    g.turn = null;
    g.stack = [{ t: "intermission" }];
    for (let d = g.decision()!; g.stack.at(-1)!.t !== "lead"; d = g.decision()!) g.apply(d.options.find((c) => c.kind === "fate" && c.fate !== "F2") ?? d.options[0]);
    assert.notEqual(g.fate[0], "F2");
    g.stack = [];
    g.declare(0, "tycoon");
    assert.equal(
      g.stack.some((t) => t.t === "commonwealth" && t.seat === 0),
      done,
    );
  }
});

test("F213 Founder of the Commonwealth: the marker may go on Edenguard or Blightkin, which then scores as F214 says", () => {
  // F213: "When you declare an ambition, you may also place the Commonwealth Ambition marker from your Fate card onto the declared ambition box."
  // judge 199: "Declaring Edenguard or Blightkin is declaring an ambition, so the Founder may also place the Commonwealth Ambition marker on its box."
  const g = fated("F2");
  g.laws.push("F2004");
  g.stack = [];
  g.declare(0, "tycoon");
  assert.equal(g.stack.at(-1)!.t, "alt");
  g.apply({ kind: "alt" });
  assert.deepEqual(
    g.stack.filter((t) => t.t === "commonwealth"),
    [{ t: "commonwealth", seat: 0, ambition: "edenguard" }],
  );
  g.stack = g.stack.filter((t) => t.t === "commonwealth");
  g.apply({ kind: "commonwealth" });
  assert.equal(g.commonwealth, "edenguard");
  // F214: "If the Commonwealth wins, evenly divide the total Power of first and second place among Members. Ignore bonus city Power and Power remainders."
  g.members = [true, true, false];
  const m = g.markers.find((x) => x.box === "edenguard")!;
  g.edenguard = (seat) => [1, 1, 1][seat];
  const before = g.players.map((p) => p.power);
  g.stack = [];
  g.endChapter();
  const half = Math.floor((m.first + m.second) / 2);
  assert.deepEqual([g.players.map((p, i) => p.power - before[i]), g.commonwealth], [[half, half, 0], null]);
});

/** `start()` in Act II with seat 0 on the B Fate `fate`, after its setup card. */
function fated(fate: string) {
  const g = start();
  g.era = 2;
  g.fate[0] = fate;
  g.secondSetup(0);
  return g;
}

test("Pathfinder: the Flagship starts with a Slipstream Drive and a Hull; a Clue costs a resource the cluster lacks, a Check advances 1 short of the end and the Portal advances 8", () => {
  const g = fated("F9");
  const p = g.players[0];
  const home = g.buildings.findIndex((bs) => bs.some((b) => b?.owner === 0));
  g.stack.push({ t: "flagship", seat: 0 });
  g.apply({ kind: "flagship", system: home });
  const f = g.flagship[0]!;
  assert.deepEqual([g.objective[0], g.knows(0, "F902"), f.upgrades.map((x) => x?.kind ?? null)], [8, true, ["starport", null, null, null, null, "city"]]);
  // the player to the right hides the Portal on a planet
  assert.deepEqual([g.stack.at(-1), g.options(g.stack.at(-1)!)!.length], [{ t: "hide", seat: g.n - 1 }, 3 * g.blocked.filter((b, s) => !b && s % 4 === 0).length]);
  g.apply({ kind: "portal", system: 7 });
  assert.equal(g.portal, 7);
  census(g);
  const go = (s: number) => {
    g.fresh[f.system][0]--;
    g.fresh[s][0]++;
    f.system = s;
    const types = [1, 2, 3].map((k) => TYPE[s - (s % 4) + k]);
    p.slots = p.slots.map((_, i) => (i ? null : RESOURCES.find((r) => !types.includes(r))!));
    g.turn!.prelude = true;
    return g.preludes(0).filter((c) => c.kind === "clue");
  };
  g.portal = 7;
  // another cluster and another symbol
  assert.deepEqual(go(10), [{ kind: "clue", slot: 0 }]);
  // "treat these 'spend as' resource as literally the new resource" (LederCards/cards#84)
  const [spare] = p.slots;
  p.slots[0] = TYPE[9];
  const uncovers = () => g.preludes(0).filter((c) => c.kind === "clue");
  assert.deepEqual(uncovers(), []);
  p.guild.push(COURT.find((c) => c.id === { material: "BC01", fuel: "BC07", weapon: "BC15", psionic: "BC19", relic: "BC21" }[spare!])!);
  assert.deepEqual(uncovers(), [{ kind: "clue", slot: 0 }]);
  assert.equal(describe(g, 0, uncovers()[0]).replace(/ ⚷+/, ""), `Uncover a clue with ${TYPE[9]} as ${spare}`);
  p.guild.pop();
  p.slots[0] = spare;
  g.apply({ kind: "clue", slot: 0 });
  assert.deepEqual([g.clues, g.objective[0], go(10)], [[{ system: 10, check: false }], 8, []]);
  // the Portal's symbol
  go(11);
  g.apply({ kind: "clue", slot: 0 });
  assert.deepEqual([g.clues.at(-1), g.objective[0]], [{ system: 11, check: true }, 7]);
  // the Portal's cluster
  g.objective[0] = 1;
  go(6);
  g.apply({ kind: "clue", slot: 0 });
  assert.deepEqual([g.clues.length, g.objective[0]], [3, 1]);
  // the Portal: a resource for each city there and 2 ships for each starport
  go(7);
  g.buildings[7].forEach((b) => b && g.restore(b.owner, PIECE[b.kind]));
  g.buildings[7] = g.buildings[7].map(() => null);
  g.free(7, "city");
  g.free(7, "starport");
  const [supply, ships] = [g.supply[TYPE[7]!], p.ships];
  g.apply({ kind: "clue", slot: 0 });
  assert.deepEqual([g.opened, g.clues, g.objective[0], g.knows(0, "F902"), g.supply[TYPE[7]!], p.ships], [true, [], 0, false, supply - 1, ships - 2]);
});

test("F903 Clues to the Portal", () => {
  // F903: "If you have none in your supply, take it from the map." F901A gives "6 Clue tokens".
  const g = fated("F9");
  g.flagship[0] = { system: 10, upgrades: Array(6).fill(null), armor: Array(6).fill(null) };
  g.fresh[10][0]++;
  g.buildings[10] = g.buildings[10].map(() => null);
  g.knows = () => true;
  g.portal = 7;
  const map = [1, 2, 3, 5, 6, 9].map((system) => ({ system, check: false }));
  g.clues = map.slice(0, 2);
  const p = g.players[0];
  const types = [1, 2, 3].map((k) => TYPE[8 + k]);
  const give = () => (p.slots = p.slots.map((_, i) => (i ? null : RESOURCES.find((r) => !types.includes(r))!)));
  give();
  g.turn!.prelude = true;
  g.apply({ kind: "clue", slot: 0 });
  assert.deepEqual(
    g.clues.map((x) => x.system),
    [1, 2, 10],
  );
  g.clues = map.slice();
  give();
  g.apply({ kind: "clue", slot: 0 });
  const d = g.decision()!;
  assert.equal(d.seat, g.n - 1);
  g.apply(d.options[2]);
  assert.deepEqual(
    g.clues.map((x) => x.system),
    [1, 2, 5, 6, 9, 10],
  );
});

test("Hegemon: the fleet refills to 6 and scraps 4; a Banner goes where only Loyal pieces are; Song of the Banner moves between Banners, gains 2 resources and places 2 ships; Banners advance, twice after a won ambition", () => {
  const g = fated("F10");
  const p = g.players[0];
  const home = g.buildings.findIndex((bs) => bs.some((b) => b?.owner === 0));
  g.stack.push({ t: "flagship", seat: 0 });
  g.apply({ kind: "flagship", system: home });
  for (let k = 0; k < 4; k++) g.apply({ kind: "scrapShip", system: -1 });
  const f = g.flagship[0]!;
  const loyal = g.fresh.reduce((x, r, s) => x + r[0] + g.damaged[s][0], 0);
  assert.deepEqual([g.objective[0], f.upgrades.map((x) => x?.kind ?? null), loyal >= 7, g.scuttled[0]], [14, ["starport", null, null, "starport", null, null], true, 4]);
  census(g);
  // Planting Banners
  g.turn!.prelude = true;
  assert.ok(!g.preludes(0).some((c) => c.kind === "banner"));
  g.buildings[home].forEach((b) => b && g.restore(b.owner, PIECE[b.kind]));
  g.buildings[home] = g.buildings[home].map(() => null);
  for (const o of [1, 2, g.E, g.B]) lift(g, home, o);
  // Blight is neither ships nor buildings, so it doesn't stop a Banner
  const blighted = g.damaged.findIndex((r) => r[g.B] > 0);
  g.damaged[blighted][g.B]--;
  g.damaged[home][g.B]++;
  assert.ok(g.preludes(0).some((c) => c.kind === "banner"));
  g.apply({ kind: "banner" });
  assert.deepEqual([g.banners, g.preludes(0).some((c) => c.kind === "banner")], [[home], false]);
  // Song of the Banner
  const far = [...Array(SYSTEMS).keys()].find((s) => TYPE[s] && s !== home && !g.adj[home].includes(s))!;
  g.banners.push(far);
  assert.ok(g.actions(0, ["move"]).some((c) => c.kind === "move" && c.from === home && c.to === far));
  const [supply, ships, there] = [g.supply[TYPE[far]!], p.ships, g.fresh[far][0]];
  g.act(
    0,
    g.actions(0, ["tax"]).find((c) => c.kind === "spirits" && c.system === far)!,
    false,
  );
  g.act(
    0,
    g.actions(0, ["build"]).find((c) => c.kind === "bodies" && c.system === far)!,
    false,
  );
  assert.deepEqual([g.supply[TYPE[far]!], p.ships, g.fresh[far][0]], [supply - 2, ships - 2, there + 2]);
  assert.ok(!g.actions(0, ["tax", "build"]).some((c) => c.kind === "spirits" || c.kind === "bodies"));
  // the objective
  g.chapterEnd();
  assert.equal(g.objective[0], 12);
  g.won(0, "tycoon", 5);
  g.chapterEnd();
  assert.equal(g.objective[0], 8);
});

test("Planet Breaker: Fragments lie on the rolled symbol's planets; Repair Hammer takes one for a ship; 6 give the Planet Hammer; Break World harms the buildings, lets Rivals battle, then breaks the planet; Sycophants stays and places ships; Refugees resettle", () => {
  const g = fated("F11");
  const p = g.players[0];
  const home = g.buildings.findIndex((bs) => bs.some((b) => b?.owner === 0));
  g.stack.push({ t: "flagship", seat: 0 });
  g.apply({ kind: "flagship", system: home });
  assert.deepEqual([g.objective[0], g.fragments.length, new Set(g.fragments.map((s) => s % 4)).size, g.has(p.seat, "F1102"), g.flagship[0]!.upgrades[0]?.kind], [12, 6, 1, true, "starport"]);
  census(g);
  // Repair Hammer
  const own = (s: number) => {
    for (const o of [1, 2, g.E, g.B]) lift(g, s, o);
    if (!g.fresh[s][0]) {
      g.fresh[s][0]++;
      p.ships--;
    }
  };
  for (const s of g.fragments.slice()) {
    own(s);
    const ships = g.fresh[s][0];
    g.act(
      0,
      g.actions(0, ["repair"]).find((c) => c.kind === "fragment" && c.system === s)!,
      false,
    );
    assert.equal(g.fresh[s][0], ships + 1);
    if (s !== home) [g.fresh[s][0], p.ships] = [0, p.ships + g.fresh[s][0]];
  }
  assert.deepEqual([g.objective[0], g.fragments, g.knows(0, "F1104")], [6, [], true]);
  census(g);
  // Prepare, then Break World on a later turn
  const s = [...Array(SYSTEMS).keys()].find((s) => g.buildings[s].some((b) => b?.owner === g.F && b.kind === "city"))!;
  own(s);
  g.act(
    0,
    g.actions(0, ["build"]).find((c) => c.kind === "prepare" && c.system === s)!,
    false,
  );
  assert.ok(!g.actions(0, ["battle"]).some((c) => c.kind === "breakWorld"));
  g.prepared = false;
  const r = TYPE[s]!;
  const slot = g.court.find((c) => c.card.kind === "guild")!;
  const card = (slot.card = { ...slot.card, suit: r });
  g.fresh[s][1] = 1;
  g.players[1].ships--;
  g.players.forEach((x) => (x.outrage = []));
  g.stack = [];
  const before = JSON.stringify(g.buildings[s]);
  g.act(0, { kind: "breakWorld" }, false);
  // harm with no hits: nothing is damaged, and Disgrace ends the Planet Breaker's membership
  assert.deepEqual([JSON.stringify(g.buildings[s]), g.members[0]], [before, false]);
  let d = g.decision()!;
  assert.deepEqual([d.seat, kinds(d.options)], [1, ["stop", "battle"]]);
  g.apply({ kind: "stop" });
  for (d = g.decision()!; d; d = g.decision()!) g.apply(d.options[0]);
  // seat 1's ship keeps control from the Planet Breaker
  assert.deepEqual([g.broken, g.hammer], [[], s]);
  own(s);
  g.buildings[s].forEach((b) => b && (b.damaged = false));
  g.stack = [];
  g.act(0, { kind: "breakWorld" }, false);
  for (d = g.decision()!; d; d = g.decision()!) g.apply(d.options[0]);
  assert.deepEqual([g.broken, g.hammer, g.buildings[s], g.objective[0], g.players.map((x) => x.outrage.includes(r))], [[s], null, [], 0, [true, true, true]]);
  assert.deepEqual([g.scrapped.includes(card), g.rubble.length > 0, g.has(p.seat, "F1102")], [true, true, true]);
  assert.ok([...g.courtDeck, ...g.court.map((c) => c.card)].some((c) => c.name.endsWith("Refugees") && c.suit === r));
  census(g);
  // F1104: "Place a Hammer token at a planet you control." A Broken World is one.
  {
    const h = g.clone();
    h.stack = [];
    const again = h.actions(0, ["build"]).find((c) => c.kind === "prepare" && c.system === s);
    assert.ok(again);
    h.act(0, again, false);
    h.prepared = false;
    h.objective[0] = 12;
    h.banners.push(s);
    h.flags++;
    const refugees = h.issued;
    h.act(0, { kind: "breakWorld" }, false);
    for (let e = h.decision(); e && h.hammer !== null; e = h.decision()) h.apply(e.options[0]);
    assert.deepEqual([h.broken, h.hammer, h.objective[0], h.banners.includes(s), h.issued], [[s, s], null, 6, false, refugees]);
  }
  // Book of Liberation spares Free buildings from Break World
  {
    const h = start();
    const t = h.buildings.findIndex((bs, s) => TYPE[s] && bs.length > 1 && !bs.some(Boolean));
    h.buildings[t][0] = { owner: h.F, kind: "city", damaged: false };
    h.freeCities--;
    h.hammer = t;
    h.players[0].lore = [...h.players[0].lore, "F204"];
    h.stack = [];
    h.act(0, { kind: "breakWorld" }, false);
    assert.deepEqual(h.buildings[t][0], { owner: h.F, kind: "city", damaged: false });
    assert.deepEqual([h.spares(1, h.F), h.spares(0, h.F), h.spares(0, 1)], [false, true, false]);
  }
  // Sycophants
  g.stack = [];
  g.outrage(0, "weapon", null);
  d = g.decision()!;
  assert.deepEqual([d.seat, kinds(d.options)], [0, ["stop", "fawn"]]);
  const ships = p.ships;
  g.apply(d.options[1]);
  assert.deepEqual([p.ships, g.has(p.seat, "F1102"), g.fawned], [ships - 2, true, ["F1102"]]);
  // Refugees
  const q = g.players[1];
  const t = [...Array(SYSTEMS).keys()].find((x) => TYPE[x] === r && g.buildings[x].includes(null))!;
  g.fresh[t] = g.fresh[t].map((_, o) => (o === 1 ? 1 : 0));
  g.damaged[t].fill(0);
  const at = g.courtDeck.indexOf(REFUGEES[r]);
  if (at >= 0) g.courtDeck.splice(at, 1);
  else
    g.court.splice(
      g.court.findIndex((c) => c.card === REFUGEES[r]),
      1,
    );
  q.guild.push(REFUGEES[r]);
  q.slots.fill(null);
  const resettle = g.actions(1, ["build"]).filter((c) => c.kind === "resettle");
  assert.deepEqual(resettle, [{ kind: "resettle", card: REFUGEES[r].id, system: t }]);
  assert.deepEqual(g.untucked, [r]);
  g.act(1, resettle[0], false);
  // tucked back under Breaking Worlds, not scrapped
  assert.deepEqual(
    [g.buildings[t].some((b) => b?.owner === g.F), q.outrage.includes(r), g.scrapped.includes(REFUGEES[r]), q.guild.includes(REFUGEES[r]), g.untucked, q.extra.length + q.slots.filter(Boolean).length > 0],
    [true, false, false, false, [], true],
  );
  // breaking a second planet of the type untucks it again
  g.hammer = [...Array(SYSTEMS).keys()].find((x) => TYPE[x] === r && x !== s)!;
  g.shatter();
  assert.deepEqual([[...g.courtDeck, ...g.court.map((c) => c.card)].includes(REFUGEES[r]), g.untucked], [true, [r]]);
});

test("Pirate: a ship goes to each cluster without one; stolen resources go to the Hoard, count for ambitions and cost 2 keys; Pirate Fleet raids ships for 1 resource a damaged ship; the Hoard advances the objective", () => {
  const g = fated("F12");
  const p = g.players[0];
  const home = g.buildings.findIndex((bs) => bs.some((b) => b?.owner === 0));
  g.stack.push({ t: "flagship", seat: 0 });
  g.apply({ kind: "flagship", system: home });
  const f = g.flagship[0]!;
  assert.deepEqual([g.objective[0], f.upgrades.map((x) => x?.kind ?? null), g.knows(0, "F1202"), g.has(p.seat, "F1203")], [21, [null, "starport", null, "starport", null, null], true, true]);
  for (let gate = 0; gate < SYSTEMS; gate += 4) assert.ok([0, 1, 2, 3].some((k) => g.ships(gate + k, 0) > 0));
  census(g);
  // Pirate Fleet: seat 1 has ships and no building where the Flagship is
  const q = g.players[1];
  g.buildings[home].forEach((b) => b?.owner === 1 && (b.owner = 2));
  g.fresh[home][1] = 0;
  g.damaged[home][1] = 1;
  q.slots = q.slots.map((_, i) => (i < 2 ? "fuel" : null));
  q.guild.push(REFUGEES.fuel);
  g.regent[0] = false;
  assert.ok(g.actions(0, ["battle"]).some((c) => c.kind === "battle" && c.system === home && c.defender === 1 && c.raid > 0));
  g.looted = 0;
  g.battle = { attacker: 0, defender: 1, system: home, roll: face(""), razed: [], fresh: true, assaults: 0, assault: null, imperial: false, guard: false, fleet: true };
  const raid = { t: "raid" as const, keys: 6 };
  assert.deepEqual(kinds(g.options(raid)), ["stop", "steal"]);
  g.steal(0, 1, 0);
  // F1202: "You may place resources you steal here."
  g.apply({ kind: "stow", card: true });
  assert.deepEqual([g.hoard, q.slots.filter(Boolean).length, g.options(raid), g.count("tycoon", p.seat)], [["fuel"], 1, null, 1 + loreless(g, "tycoon", p.seat)]);
  // a Rival raids the Hoard for 2 keys
  g.battle = { ...g.battle, attacker: 1, defender: 0, fleet: false };
  assert.ok(!g.options({ t: "raid", keys: 1 })?.some((c) => c.kind === "steal" && c.slot >= 8));
  assert.ok(g.options(raid)!.some((c) => c.kind === "steal" && c.slot === 8));
  g.battle = null;
  // the objective: 1 a resource, and 2 a type the Hoard has more of than each Rival
  g.players.forEach((x, seat) => seat && x.slots.fill(null));
  g.hoard = ["fuel", "fuel", "relic"];
  g.players[2].slots[0] = "relic";
  g.chapterEnd();
  assert.equal(g.objective[0], 21 - 3 - 2);
});

test("Blight Speaker: 2 ships are scrapped and the fleet refills to 8, a ship a system; Spawn damages a Blight to place another and advances; a won ambition advances by the Blight beside Loyal ships; Blight doesn't end a Catapult", () => {
  const g = fated("F13");
  const p = g.players[0];
  assert.deepEqual([g.objective[0], g.has(p.seat, "F1302")], [16, true]);
  const loyal = () => g.fresh.reduce((x, r, s) => x + r[0] + g.damaged[s][0], 0);
  const [supply, map] = [p.ships, loyal()];
  g.stack = [
    { t: "scrapShip", seat: 0, supply: true },
    { t: "scrapShip", seat: 0, supply: true },
  ];
  let d = g.decision()!;
  assert.ok(d.options.some((o) => o.kind === "scrapShip" && o.system < 0) && d.options.some((o) => o.kind === "scrapShip" && o.system >= 0));
  g.apply(d.options.find((o) => o.kind === "scrapShip" && o.system < 0)!);
  d = g.decision()!;
  g.apply(d.options.find((o) => o.kind === "scrapShip" && o.system >= 0)!);
  assert.deepEqual([p.ships, loyal(), g.scuttled[0]], [supply - 1, map - 1, 2]);
  g.stack = [{ t: "replenish", seat: 0, placed: [] }];
  const before = loyal();
  const seen = new Set<number>();
  for (let d = g.decision(); d; d = g.decision()) {
    const c = d.options[0] as Of<"station">;
    assert.ok(!seen.has(c.system));
    seen.add(c.system);
    g.apply(c);
  }
  assert.deepEqual([loyal(), seen.size], [8, 8 - before]);
  census(g);
  // Spawn
  const s = g.fresh.findIndex((r) => r[0]);
  for (const o of [1, 2, g.E]) lift(g, s, o);
  g.blight -= 1 - g.fresh[s][g.B];
  g.fresh[s][g.B] = 1;
  g.blight += g.damaged[s][g.B];
  g.damaged[s][g.B] = 0;
  g.stack = [{ t: "act", seat: 0 }];
  g.act(
    0,
    g.actions(0, ["build"]).find((c) => c.kind === "spawn" && c.system === s)!,
    false,
  );
  assert.deepEqual([g.fresh[s][g.B], g.damaged[s][g.B], g.objective[0]], [0, 2, 15]);
  census(g);
  // the objective
  let blight = 0;
  for (let x = 0; x < SYSTEMS; x++) if (g.ships(x, 0)) blight += g.ships(x, g.B);
  g.won(0, "tycoon", 5);
  assert.equal(g.objective[0], Math.max(0, 15 - blight));
  // Spore Ships
  assert.deepEqual([g.halts(0, s, null), g.halts(1, s, null)], [false, true]);
});

test("Pacifist: Outrage clears and a Witness sits on each Weapon planet; a Witness moves, and flips to a Psionic on a Psionic planet to declare Empath; the Well holds Psionic, returns a defender's Trophies and costs 2 keys; spent Psionic and empty boxes advance", () => {
  const f = start();
  f.era = 2;
  f.fate[0] = "F14";
  f.players[0].outrage = ["fuel"];
  f.players[0].agents--;
  f.secondSetup(0);
  assert.deepEqual([f.players[0].outrage, f.players[0].agents], [[], 10]);
  const g = fated("F14");
  const p = g.players[0];
  assert.deepEqual([g.objective[0], g.witnesses.map((s) => TYPE[s]), g.knows(0, "F1402"), g.knows(0, "F1403")], [14, ["weapon", "weapon", "weapon", "weapon"], true, true]);
  census(g);
  // a Witness moves from a system the Pacifist controls
  const own = (s: number) => {
    for (const o of [1, 2, g.E, g.B]) lift(g, s, o);
    if (!g.fresh[s][0]) {
      g.fresh[s][0]++;
      p.ships--;
    }
  };
  const from = g.witnesses[0];
  own(from);
  const move = g.actions(0, ["move"]).filter((c) => c.kind === "witness" && c.from === from);
  assert.deepEqual(
    move.map((c) => c.kind === "witness" && c.to),
    g.adj[from],
  );
  g.act(0, move[0], false);
  assert.ok(!g.witnesses.includes(from) && g.present(g.adj[from][0], 0));
  // a Witness rides along with a move of Loyal ships
  const to = g.adj[from][0];
  g.witnesses[0] = from;
  g.stack = [];
  g.act(0, { kind: "move", from, to, fresh: 1, damaged: 0 }, false);
  assert.deepEqual(g.options(g.stack.at(-1)!), [
    { kind: "tag", k: 0 },
    { kind: "tag", k: 1 },
  ]);
  g.apply({ kind: "tag", k: 1 });
  assert.equal(g.witnesses[0], to);
  // a Witness on a Psionic planet
  const psi = TYPE.indexOf("psionic");
  g.witnesses[0] = psi;
  own(psi);
  g.markers.forEach((m) => (m.box = null));
  g.turn!.prelude = true;
  assert.ok(g.preludes(0).some((c) => c.kind === "flip" && c.system === psi));
  g.apply({ kind: "flip", system: psi });
  assert.deepEqual([g.witnesses.length, g.well, g.minted, kinds(g.options(g.stack.at(-1)!))], [3, 1, 1, ["stop", "declare"]]);
  g.apply({ kind: "declare", ambition: "empath" });
  assert.equal(g.count("empath", p.seat), 1 + loreless(g, "empath", p.seat));
  census(g);
  // spending Psionic while Empath is declared
  g.lead = deck(3)[0];
  const spend = g.preludes(0).find((c) => c.kind === "spend" && c.slot === 7)!;
  g.apply(spend);
  assert.deepEqual([g.well, g.objective[0]], [0, 13]);
  // Loyal Empaths: another resource spent as Psionic advances it too (card FAQ)
  g.turn!.secured = [];
  p.guild.push({ ...COURT.find((c) => c.id === "BC19")! });
  p.slots[0] = "material";
  const empaths = g.preludes(0).find((c) => c.kind === "spend" && c.slot === 0 && c.as === "psionic")!;
  g.apply(empaths);
  assert.equal(g.objective[0], 12);
  // Well of Empathy: a defender's Trophies come back as Psionic
  g.battle = { attacker: 1, defender: 0, system: psi, roll: face(""), razed: [], fresh: true, assaults: 0, assault: null, imperial: false, guard: false };
  g.damaged[psi][1]++;
  g.players[1].ships--;
  const supply = g.supply.psionic;
  g.hit(psi, 1, "damaged", 0);
  // Rules FAQ on 9.3.1: "These cards that "hold" or let you "place" resources on them effectively “have resource slots” reserved only for those resources."
  g.apply({ kind: "stow", card: true });
  assert.deepEqual([p.trophies[1][SHIP], g.well, g.supply.psionic], [0, 1, supply - 1]);
  assert.ok(!g.options({ t: "raid", keys: 1 })?.some((c) => c.kind === "steal" && c.slot === 7));
  g.fresh[psi][1]++;
  g.players[1].ships--;
  assert.ok(g.options({ t: "raid", keys: 2 })!.some((c) => c.kind === "steal" && c.slot === 7));
  g.battle = null;
  // the objective
  g.chapterEnd();
  assert.equal(g.objective[0], 9);
  p.captives[1] = 1;
  g.chapterEnd();
  assert.equal(g.objective[0], 7);
});

test("L18 Survival Overrides: Martyr can't destroy a Flagship, its own or a Rival's", () => {
  // 20.2.1: "Your Flagship is a fresh Loyal ship that cannot be removed from the map."
  const g = fated("F9");
  const s = g.buildings.findIndex((bs) => bs.some((b) => b?.owner === 0));
  g.players[0].lore.push("L18");
  g.stack.push({ t: "flagship", seat: 0 });
  g.apply({ kind: "flagship", system: s });
  const at = (seat: number) => g.actions(seat, ["move"]).filter((c) => c.kind === "martyr" && c.system === s);
  g.fresh[s] = g.fresh[s].map((_, o) => (o < 2 ? 1 : 0));
  g.damaged[s] = g.damaged[s].map(() => 0);
  assert.deepEqual(at(0), []);
  g.fresh[s][0] = 2;
  assert.deepEqual(at(0), [
    { kind: "martyr", system: s },
    { kind: "martyr", system: s, owner: 1 },
  ]);
  g.players[1].lore.push("L18");
  g.fresh[s][0] = 1;
  assert.deepEqual(at(1), [{ kind: "martyr", system: s }]);
});

test("F1202 Pirate Hoard", () => {
  // F1202: "You may place resources you steal here."
  const g = fated("F12");
  const [p, q] = g.players;
  p.slots = p.slots.map(() => null);
  q.slots = q.slots.map((_, i) => (i < 2 ? "fuel" : null));
  g.supply.fuel -= 2;
  g.hoard = [];
  g.steal(0, 1, 0);
  assert.deepEqual(kinds(g.decision()!.options), ["stow"]);
  g.apply({ kind: "stow", card: false });
  g.steal(0, 1, 1);
  g.apply({ kind: "stow", card: true });
  assert.deepEqual([g.hoard, p.slots.filter(Boolean)], [["fuel"], ["fuel"]]);
});

test("F1403 Well of Empathy", () => {
  // Rules FAQ on 9.3.1: "These cards that "hold" or let you "place" resources on them effectively “have resource slots” reserved only for those resources."
  const g = fated("F14");
  const p = g.players[0];
  p.slots = p.slots.map(() => null);
  const well = g.well;
  g.gain(0, "psionic");
  g.apply({ kind: "stow", card: false });
  g.gain(0, "psionic");
  g.apply({ kind: "stow", card: true });
  assert.deepEqual([g.well, p.slots.filter(Boolean)], [well + 1, ["psionic"]]);
});

test("F1503 Arsenal Keepers", () => {
  // F1503: "When you take a Weapon, you may place it here instead."
  const g = fated("F15");
  const p = g.players[0];
  p.slots = p.slots.map(() => null);
  g.gain(0, "weapon");
  g.apply({ kind: "stow", card: false });
  g.gain(0, "weapon");
  g.apply({ kind: "stow", card: true });
  assert.deepEqual([g.arsenal, p.slots.filter(Boolean)], [1, ["weapon"]]);
});

test("Peacekeeper: Weapon Outrage, Oath of Peace and Arsenal Keepers; Weapons go to the Arsenal and cost 2 keys; Trophies return; Warlord scores nothing; no War policy; Weapons and Weapon planets advance", () => {
  const g = fated("F15");
  const p = g.players[0];
  assert.deepEqual([g.objective[0], p.outrage, g.knows(0, "F1502"), g.has(p.seat, "F1503")], [16, ["weapon"], true, true]);
  // Arsenal Keepers
  g.gain(0, "weapon");
  // F1503: "When you take a Weapon, you may place it here instead."
  g.apply({ kind: "stow", card: true });
  assert.deepEqual([g.arsenal, p.slots.includes("weapon"), p.extra], [1, false, []]);
  census(g);
  const s = g.fresh.findIndex((r) => r[0]);
  g.battle = { attacker: 1, defender: 0, system: s, roll: face(""), razed: [], fresh: true, assaults: 0, assault: null, imperial: false, guard: false };
  g.fresh[s][1]++;
  g.players[1].ships--;
  assert.ok(!g.options({ t: "raid", keys: 1 })?.some((c) => c.kind === "steal" && c.slot === 99));
  assert.ok(g.options({ t: "raid", keys: 2 })!.some((c) => c.kind === "steal" && c.slot === 99));
  // Oath of Peace: Trophies return
  g.battle = { ...g.battle, attacker: 0, defender: 1 };
  const ships = g.players[1].ships;
  g.hit(s, 1, "fresh", 0);
  g.hit(s, 1, "damaged", 0);
  assert.deepEqual([p.trophies[1][SHIP], g.players[1].ships], [0, ships + 1]);
  g.battle = null;
  // no Warlord
  assert.deepEqual([g.barred(0, "warlord", false), g.barred(0, "tycoon", false), g.barred(1, "warlord", false)], [true, false, false]);
  // the objective
  for (let x = 0; x < SYSTEMS; x++) if (TYPE[x] === "weapon") g.buildings[x].forEach((b) => b && (b.owner = 1));
  for (let x = 0; x < SYSTEMS; x++) if (TYPE[x] === "weapon") for (const o of [0, 1, 2, g.E, g.B]) lift(g, x, o);
  const w = TYPE.indexOf("weapon");
  g.fresh[w][0]++;
  p.ships--;
  g.regent[0] = false;
  g.chapterEnd();
  assert.equal(g.objective[0], 16 - 2);
});

test("Peacekeeper: Arsenal Keepers' Weapons return to the supply with the card", () => {
  const g = fated("F15");
  g.gain(0, "weapon");
  // F1503: "When you take a Weapon, you may place it here instead."
  g.apply({ kind: "stow", card: true });
  const supply = g.supply.weapon;
  g.outrage(0, "weapon", null);
  assert.ok(!g.has(0, "F1503"));
  g.decision();
  assert.deepEqual([g.arsenal, g.supply.weapon], [0, supply + 1]);
});

test("F503 Golem Hearth: a Summit that costs a player slots and brings them the Hearth leaves no Golem to discard", () => {
  const g = fated("F5");
  const p = g.players[1];
  p.lore = p.lore.filter((x) => x !== "F503");
  if (g.hearth() < 0) g.players[0].lore.push("F503");
  p.cities = 5;
  p.slots = p.slots.map(() => null);
  g.golems = [0, 1, 2, 3].map((kind) => ({ kind, awake: false, system: null, seat: kind < 3 ? 1 : 0, slot: kind < 3 ? kind : null }));
  g.stack = [{ t: "act", seat: 0 }];
  g.turn = { seat: 0, suit: "administration", pips: 3, mode: "lead", prelude: false, weapon: false, taxed: [], built: [], spent: [], preludes: 0, secured: [], fenced: 0, summoned: false };
  g.fit(1);
  assert.equal(g.stack.at(-1)!.t, "shed");
  g.deal(0, 1, { a: "lore", id: "F503" });
  assert.ok(g.golems.every((x) => x.seat === 1 && x.slot === null));
  const d = g.decision()!;
  assert.deepEqual([d.seat, g.stack.at(-1)!.t], [0, "act"]);
  assert.ok(d.options.length);
});

test("Arsenal Keepers' Weapons are in the supply for the very next choice", () => {
  const g = fated("F15");
  g.arsenal = 1;
  g.supply.weapon--;
  const supply = g.supply.weapon;
  g.battle = { attacker: 0, defender: 1, system: 0, roll: face(""), razed: [["weapon"]], fresh: true, assaults: 0, assault: null };
  g.stack = [{ t: "act", seat: 0 }, { t: "outrage" }];
  g.turn = { seat: 0, suit: "administration", pips: 3, mode: "lead", prelude: false, weapon: false, taxed: [], built: [], spent: [], preludes: 0, secured: [], fenced: 0, summoned: false };
  assert.ok(g.decision());
  assert.ok(!g.has(0, "F1503"));
  assert.deepEqual([g.arsenal, g.supply.weapon], [0, supply + 1]);
});

test("Warden: Claim Fief attaches Claims of Nobility and places a Seat; the Lord taxes any city in the Fief; Feudal Law's Outrage; a Crisis makes the holder claim; a razed city returns its Seat; Seats and Fief cities advance", () => {
  const g = fated("F16");
  const p = g.players[0];
  assert.deepEqual([g.objective[0], g.knows(0, "F1602")], [22, true]);
  census(g);
  const s = g.buildings.findIndex((bs, x) => TYPE[x] && bs.some((b) => b?.owner === 0 && b.kind === "city"));
  const c = Math.floor(s / 4);
  const slot = g.buildings[s].findIndex((b) => b?.owner === 0 && b.kind === "city");
  for (let x = 4 * c; x < 4 * c + 4; x++) for (const o of [1, 2, g.E, g.B]) lift(g, x, o);
  if (!g.fresh[s][0]) {
    g.fresh[s][0]++;
    p.ships--;
  }
  g.stack = [{ t: "act", seat: 0 }];
  const claim = g.actions(0, ["tax"]).find((x) => x.kind === "fief" && x.system === s && x.slot === slot)!;
  // the Seat is mandatory with a city for it, and only cards with no attached card take the claim
  assert.ok(!g.actions(0, ["tax"]).some((x) => x.kind === "fief" && x.system === undefined));
  g.attachments.push({ under: g.court[0].card, card: g.court[1].card });
  assert.ok(!g.actions(0, ["tax"]).some((x) => x.kind === "fief" && x.card === 0));
  g.attachments.pop();
  g.act(0, claim, false);
  assert.deepEqual([g.lord(c), g.knows(0, "F1602"), g.attachments.at(-1)!.card.id, g.seats[c]], [0, false, "F1602", [s, slot]]);
  census(g);
  // a Rival's city in the Fief makes them a Vassal, and the Lord taxes it
  const other = [1, 2, 3].map((i) => 4 * c + i).find((x) => x !== s)!;
  g.buildings[other][0] = { owner: 1, kind: "city", damaged: false };
  assert.deepEqual([g.vassal(1, c), g.vassal(0, c), g.vassal(1, (c + 1) % 6)], [true, false, false]);
  assert.ok(g.actions(0, ["tax"]).some((x) => x.kind === "tax" && x.system === other && x.slot === 0));
  // Feudal Law
  g.fresh[s][1]++;
  g.players[1].ships--;
  g.hit(s, 1, "fresh", 0);
  assert.deepEqual(
    [...p.outrage].sort(),
    [1, 2, 3]
      .map((i) => 4 * c + i)
      .filter((x) => g.buildings[x].some((b) => b?.kind === "city"))
      .map((x) => TYPE[x]!)
      .sort(),
  );
  assert.ok(p.outrage.includes(TYPE[other]!));
  g.fresh[other][2]++;
  g.players[2].ships--;
  g.hit(other, 2, "fresh", 1);
  assert.deepEqual(g.players[1].outrage, []);
  // the objective: 2 for the Seat, 1 a city in the Fief
  let cities = 0;
  for (let x = 4 * c; x < 4 * c + 4; x++) cities += g.buildings[x].filter((b) => b?.kind === "city").length;
  for (const o of [1, 2]) lift(g, s, o);
  g.regent[0] = false;
  g.chapterEnd();
  assert.equal(g.objective[0], 22 - 2 - cities);
  // a Crisis: whoever holds Claims of Nobility claims
  g.attachments = g.attachments.filter((x) => x.card.id !== "F1602");
  g.players[1].lore = [...g.players[1].lore, "F1602"];
  const fief = g.fateCrises().find((t) => t.t === "fief")!;
  assert.deepEqual(fief, { t: "fief", seat: 1 });
  g.stack = [fief];
  assert.ok(g.options(fief)!.every((x) => x.kind === "fief"));
  g.apply(g.options(fief)![0]);
  assert.deepEqual([g.stack.length, g.knows(1, "F1602")], [0, false]);
  // a destroyed city returns its Seat
  g.raze(s, slot);
  assert.deepEqual([g.seats[c], g.lord(c)], [null, null]);
});

test("Caretaker: Stone-Speakers ends the turn on a declare, takes Rivals' Golems and rolls the event die", () => {
  const g = start("F5");
  g.golems[3] = { kind: 3, awake: true, system: null, seat: 2, slot: 0 };
  g.declare(0, "keeper");
  assert.deepEqual(kinds(g.options(g.stack.at(-1)!)), ["stop", "hush"]);
  g.apply({ kind: "hush" });
  assert.deepEqual([g.turn!.pips, g.golems[3].seat], [0, 0]);
  g.auto(g.stack.at(-1)!);
  assert.equal(g.stack.at(-1)!.t, g.rolled.edict ? "act" : "crises");
});

test("F504 Stone-Speakers", () => {
  // F504: "take any Golems from Rivals". The plural names no number.
  const g = start("F5");
  g.golems.forEach((x) => Object.assign(x, { system: null, seat: null, slot: null }));
  g.golems[0] = { kind: 0, awake: true, system: null, seat: 1, slot: 0 };
  g.golems[1] = { kind: 1, awake: true, system: null, seat: 1, slot: 1 };
  g.golems[2] = { kind: 2, awake: true, system: null, seat: 2, slot: 0 };
  g.declare(0, "keeper");
  const hush = g.options(g.stack.at(-1)!)!.find((c) => c.kind === "hush" && c.golems?.join() === "0,1");
  assert.ok(hush);
  g.apply(hush);
  assert.deepEqual(
    g.golems.slice(0, 3).map((x) => x.seat),
    [0, 0, 2],
  );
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

test("Act II Resolutions: the cards a completed or failed objective adds, and what each Fate scraps", () => {
  const ids = (g: Campaign, k: number) => g.courtDeck.slice(-k).map((c) => c.print ?? c.id);
  const fail = (fate: string) => {
    const g = fated(fate);
    const before = g.issued;
    g.conclude(0);
    return [g, g.issued - before] as const;
  };
  const pass = (fate: string) => {
    const g = fated(fate);
    g.objective[0] = 0;
    const before = g.issued;
    g.conclude(0);
    return [g, g.issued - before] as const;
  };
  assert.deepEqual(ids(pass("F1")[0], 1), ["F117"]);
  assert.deepEqual(ids(fail("F1")[0], 4), ["F118", "F119", "F120", "F121"]);
  assert.deepEqual(ids(fail("F2")[0], 4), ["F208", "F209", "F210", "F211"]);
  assert.ok(!fail("F2")[0].laws.includes("F214"));
  assert.deepEqual(ids(pass("F7")[0], 2), ["F717", "F718"]);
  assert.deepEqual(ids(fail("F7")[0], 2), ["F715", "F716"]);
  assert.deepEqual(ids(fail("F6")[0], 2), ["F622", "F623"]);
  assert.deepEqual(ids(fail("F16")[0], 2), ["F1615", "F1616"]);
  // the Magnate: unheld Monopolies leave, and their Cartels join the Court deck
  {
    const g = fated("F3");
    g.monopolies[0] = 0;
    g.conclude(0);
    assert.deepEqual([g.retired, g.courtDeck.slice(-4).map((c) => c.suit)], [[1, 2, 3, 4], RESOURCES.slice(1)]);
    g.monopolies[1] = null;
    g.players[1].slots = g.players[1].slots.map(() => RESOURCES[1]);
    g.monopolize();
    assert.equal(g.monopolies[1], null);
  }
  // the Pathfinder: the Portal token goes on the map
  {
    const [g, issued] = fail("F9");
    assert.deepEqual([g.opened, g.knows(0, "F902"), issued], [true, false, 0]);
  }
  // the Pirate: the Hoard empties, and a failed Pirate's Fleet goes to the Court deck
  {
    const g = fated("F12");
    g.hoard = ["fuel"];
    g.supply.fuel--;
    g.conclude(0);
    assert.deepEqual([g.hoard, g.has(0, "F1203"), ids(g, 4)], [[], false, ["F1203", "F1206", "F1207", "F1205"]]);
    census(g);
  }
  // a completed Pathfinder builds an Upgrade or Armor on their Flagship at any planet
  {
    const g = fated("F9");
    const home = g.buildings.findIndex((bs) => bs.some((b) => b?.owner === 0));
    g.stack.push({ t: "flagship", seat: 0 });
    g.apply({ kind: "flagship", system: home });
    g.objective[0] = 0;
    g.stack = [];
    g.conclude(0);
    const d = g.decision()!;
    assert.ok(d.options.length && d.options.every((c) => c.kind === "outfit"));
    assert.ok(d.options.some((c) => c.kind === "outfit" && c.slot === 1 && !c.armor));
    const cities = g.players[0].cities;
    g.apply({ kind: "outfit", slot: 1, armor: false, piece: "city" });
    assert.deepEqual([g.flagship[0]!.upgrades[1], g.players[0].cities, g.stack], [{ kind: "city", damaged: false }, cities - 1, []]);
    census(g);
  }
  // a completed Pirate places Hoard resources on their board and returns the rest
  {
    const [g] = pass("F12");
    const p = g.players[0];
    for (const x of p.slots) if (x) g.supply[x]++;
    p.slots = p.slots.map((_, i) => (i ? null : "material"));
    g.supply.material--;
    g.hoard = ["fuel", "fuel", "relic"];
    g.supply.fuel -= 2;
    g.supply.relic--;
    g.stack = [{ t: "stash", seat: 0 }];
    // F1204: "You may spend Fuel, Material, and Relics on your Pirate Hoard for their Prelude actions"
    assert.deepEqual(g.options(g.stack[0]), [{ kind: "stop" }, { kind: "stash", r: "fuel" }, { kind: "stash", r: "relic" }, { kind: "spend", slot: HOARD, as: "fuel" }, { kind: "spend", slot: HOARD + 2, as: "relic" }]);
    g.apply({ kind: "spend", slot: HOARD, as: "fuel" });
    assert.equal(g.stack.at(-1)!.t, "free");
    assert.ok(g.decision()!.options.every((o) => o.kind === "move" || o.kind === "stop"));
    g.apply(g.decision()!.options[1]);
    while (g.stack.at(-1)!.t !== "stash") g.apply(g.decision()!.options[0]);
    assert.deepEqual(g.hoard, ["fuel", "relic"]);
    g.apply({ kind: "stash", r: "relic" });
    while (g.stack.at(-1)!.t !== "stash") g.apply(g.decision()!.options[0]);
    g.apply({ kind: "stop" });
    assert.deepEqual([g.hoard, p.slots.includes("relic"), p.slots.includes("fuel"), g.stack, g.turn], [[], true, false, [], null]);
    census(g);
  }
  // the Pacifist: Witnesses become Psionic in the supply, or leave
  {
    const [g] = pass("F14");
    assert.deepEqual([g.witnesses, g.minted, g.knows(0, "F1402")], [[], 4, false]);
    census(g);
    const [f] = fail("F14");
    assert.deepEqual([f.witnesses, f.minted, ids(f, 3)], [[], 0, ["F1405", "F1406", "F1407"]]);
    // Itinerant Empaths
    const p = f.players[1];
    const empty = f.empty(p);
    const supply = f.supply.psionic;
    f.secured(1, f.courtDeck.at(-1)!, 1);
    assert.equal(p.slots.filter((r) => r === "psionic").length + p.extra.length, Math.min(empty, supply));
  }
  // the Peacekeeper: Oath of Peace leaves, and Arsenal Keepers goes to the Court deck
  {
    const g = fated("F15");
    g.gain(0, "weapon");
    g.conclude(0);
    assert.deepEqual([g.knows(0, "F1502"), g.arsenal, ids(g, 1)], [false, 0, ["F1503"]]);
    census(g);
  }
  // the Warden: Claims of Nobility leaves
  {
    const [g, issued] = fail("F16");
    assert.deepEqual([g.knows(0, "F1602"), issued], [false, 1]);
  }
});

test("Steward's Act II Resolution cards: Navy Reprisal hits an Outlaw's ships, fresh first, or the Imperial ships in a cluster; Council Insiders flips the Council or influences it", () => {
  const g = fated("F1");
  g.objective[0] = 0;
  g.conclude(0);
  const [reprisal, insiders] = g.courtDeck.slice(-3);
  assert.deepEqual([reprisal.id, insiders.id], ["F115", "F116"]);
  // the Crisis: 2 Imperial ships hit an Outlaw's 1 fresh and 1 damaged ship
  const s = 1;
  for (const o of [0, 1, 2, g.E, g.B]) lift(g, s, o);
  g.fresh[s][g.E] = 2;
  g.imperial -= 2;
  g.fresh[s][1] = g.damaged[s][1] = 1;
  g.players[1].ships -= 2;
  g.fresh[s][2] = 1;
  g.players[2].ships--;
  g.regent = [true, false, true];
  g.first = 0;
  g.reprisal(0, SYSTEMS);
  // 14.4.1.1 gives the First Regent Trophies "if the Empire is defending". Nobody defends in a Crisis
  assert.deepEqual([g.fresh[s][1], g.damaged[s][1], g.fresh[s][2], g.players[0].trophies[1][SHIP]], [0, 1, 1, 0]);
  census(g);
  // When Secured: hit the Imperial ships of a cluster
  g.damaged[s][g.E] = 1;
  g.fresh[s][g.E] = 1;
  g.courtDeck.splice(g.courtDeck.indexOf(reprisal), 1);
  g.stack = [{ t: "reprisal", seat: 1, card: reprisal }];
  assert.equal(g.options(g.stack[0])!.length, 13);
  g.apply({ kind: "reprisal", cluster: 0, imperial: true });
  assert.deepEqual([g.fresh[s][g.E], g.damaged[s][g.E], g.players[1].trophies[g.E][SHIP], g.stack.length, g.courtDeck.at(-1)], [0, 1, 1, 0, reprisal]);
  census(g);
  // Council Insiders
  g.session = false;
  g.stack = [{ t: "insiders", seat: 0 }];
  assert.deepEqual(kinds(g.options(g.stack[0])), ["stop", "insiders"]);
  g.apply({ kind: "insiders" });
  assert.deepEqual([g.session, g.stack.length], [true, 0]);
  const agents = g.players[0].agents;
  g.stack = [{ t: "insiders", seat: 0 }];
  g.apply({ kind: "insiders" });
  assert.deepEqual([g.court.find((c) => c.card.kind === "council")!.agents[0], g.players[0].agents], [1, agents - 1]);
  g.stack = [{ t: "insiders", seat: 0 }];
  g.apply({ kind: "stop" });
  assert.equal(g.stack.length, 0);
});

test("Steward's Act III: the First Regent sets the Policy; Govern with Authority demands from an Outlaw the Empire holds, places 4 ships, doubles Peace and grants a resource in War; Imperial Sponsor pays a declarer", () => {
  const g = fated("F1");
  g.era = 3;
  g.thirdSetup(0);
  assert.deepEqual([g.objective[0], g.laws.includes("F123"), g.laws.includes("F124")], [0, true, true]);
  g.regent = [true, false, true];
  g.first = 0;
  // an Outlaw with a city under Imperial ships owes the Demand
  const s = g.buildings.findIndex((bs) => bs.some((b) => b?.owner === 1 && b.kind === "city"));
  g.govern = ["peace", "war", "escalation"];
  const owe = () =>
    g
      .demands(0)
      .map((t) => t.t === "demand" && t.from)
      .sort();
  for (let x = 0; x < SYSTEMS; x++) {
    g.imperial += g.fresh[x][g.E];
    g.fresh[x][g.E] = 0;
  }
  assert.deepEqual(owe(), [0, 2]);
  g.fresh[s][g.E] = 1;
  g.imperial--;
  assert.deepEqual(owe(), [0, 1, 2]);
  // Peace doubles the city bonus
  g.players[0].cities = 0;
  g.players.forEach((p) => (p.power = 0));
  g.stack = [{ t: "imperial", seat: 0 }];
  g.decision();
  assert.equal(g.players[0].power, 10);
  // Escalation places 4
  const imperial = g.imperial;
  g.stack = [{ t: "requisition", seat: 0 }];
  g.apply({ kind: "requisition", system: s });
  assert.equal(g.imperial, imperial - 4);
  // War grants a Weapon and any 1 resource
  g.govern = ["war", "peace", "escalation"];
  g.players[2].slots.fill(null);
  g.stack = [{ t: "imperial", seat: 0 }];
  for (let d = g.decision(); d && g.stack.at(-1)!.t !== "grant"; d = g.decision()) g.apply(d.options[0]);
  const grant = g.stack.findLast((t) => t.t === "grant" && t.to === 2)!;
  g.stack = [grant];
  g.apply({ kind: "grant", resource: "relic" });
  assert.ok([...g.players[2].slots, ...g.players[2].extra].includes("relic"));
  // the First Regent chooses the top Policy
  g.stack = [{ t: "decree", seat: 0 }];
  g.apply({ kind: "policy", policy: "escalation" });
  assert.equal(g.govern[0], "escalation");
  // Imperial Sponsor
  g.stack = [];
  g.markers.forEach((m) => (m.box = null));
  const edicts = fateEdicts(g).map((t) => t.t);
  assert.ok(edicts.includes("sponsor") && edicts.includes("endow"));
  g.stack = [{ t: "sponsor", seat: 0 }];
  g.apply({ kind: "sponsor", ambition: "keeper" });
  g.players[0].slots[0] = "fuel";
  g.stack = [{ t: "endow", seat: 0 }];
  g.trust = [];
  g.apply({ kind: "endow", resource: "fuel" });
  assert.deepEqual([g.sponsored, g.trust], ["keeper", ["fuel"]]);
  g.players[1].power = 0;
  g.stack = [];
  const second = Math.max(...g.markers.map((m) => m.first)) === g.markers[0].first ? g.markers[0].second : g.markers.toSorted((a, b) => b.first - a.first)[0].second;
  g.declare(1, "keeper");
  assert.deepEqual([g.players[1].power, g.regent[1], g.sponsored, g.stack.some((t) => t.t === "stipend")], [second, true, null, true]);
  g.stack = [{ t: "stipend", seat: 1 }];
  g.apply({ kind: "stipend", resource: "fuel" });
  assert.deepEqual(g.trust, []);
});

test("F512B Caretaker's Act II objective: a lore card the Caretaker gave one Rival counts when another Rival gives it", () => {
  // F512B: "advance 1 each time a Rival gives you a lore card using Transfer Lore, unless you gave them that lore card during the same Summit."
  const g = fated("F5");
  g.stack = [{ t: "endChapter" }, { t: "talks", seat: 0, passes: 0, made: [0, 0, 0] }];
  g.shared = [];
  g.talking = true;
  g.players[0].lore = [...g.players[0].lore, "L01"];
  const gains = (f: () => void) => {
    const before = g.objective[0];
    f();
    return before - g.objective[0];
  };
  g.deal(0, 1, { a: "lore", id: "L01" });
  g.deal(1, 2, { a: "lore", id: "L01" });
  assert.equal(
    gains(() => g.deal(2, 0, { a: "lore", id: "L01" })),
    1,
  );
  g.deal(0, 1, { a: "lore", id: "L01" });
  assert.equal(
    gains(() => g.deal(1, 0, { a: "lore", id: "L01" })),
    0,
  );
});

test("F225B Founder's Act III objective: nobody won a Commonwealth ambition that a Crisis undeclared", () => {
  // F225B: "The Commonwealth won the Commonwealth ambition and..."
  // F214 FAQ: "It returns during scoring even if the ambition did not score any points."
  const g = fated("F2");
  g.objective[0] = 0;
  g.conclude(0);
  g.era = 3;
  g.thirdSetup(0);
  g.members = [true, false, false];
  g.markers.forEach((m) => (m.box = null));
  g.markers[0].box = "warlord";
  g.commonwealth = "warlord";
  g.players[0].trophies[g.B][0] = 3;
  const s = g.buildings.findIndex((_, k) => TYPE[k] && !g.blocked[k]);
  g.buildings[s] = [1, 2, 3].map(() => ({ owner: g.F, kind: "city" as const, damaged: false }));
  g.fresh[s].fill(0);
  g.damaged[s].fill(0);
  assert.ok(g.grand(0)[0]);
  g.markers[0].box = null;
  assert.deepEqual(g.grand(0), [false, false]);
});

test("Founder's Act III: Spirit of Freedom secures on a tie with a non-Member; the Founder calls an Armistice after the least Member; Freedom Fighters destroys damaged ships beside a fresh Free city", () => {
  const g = fated("F2");
  g.objective[0] = 0;
  g.conclude(0);
  g.era = 3;
  g.thirdSetup(0);
  const p = g.players[0];
  assert.deepEqual([g.knows(0, "F224"), g.laws.includes("F226"), g.has(p.seat, "F227")], [true, true, true]);
  census(g);
  // Spirit of Freedom
  g.stack = [{ t: "act", seat: 0 }];
  const card = g.court.findIndex((c) => c.card.kind !== "council");
  g.court.forEach((c) => c.agents.fill(0));
  g.court[card].agents[0] = g.court[card].agents[1] = 1;
  g.members = [true, false, false];
  const secures = () => g.actions(0, ["secure"]).some((c) => c.kind === "secure" && c.card === card);
  assert.ok(secures());
  g.members[1] = true;
  assert.ok(!secures());
  g.court[card].agents.fill(0);
  // Mass Call for Armistice
  g.members = [true, true, false];
  g.players.forEach((q, seat) => (q.power = seat));
  assert.deepEqual(
    fateEdicts(g).filter((t) => t.t === "armistice"),
    [
      { t: "armistice", seat: 0 },
      { t: "armistice", seat: 0 },
    ],
  );
  // Incite Revolt
  const s = g.buildings.findIndex((bs) => bs.some((b) => b?.owner === g.F && b.kind === "city" && !b.damaged));
  g.damaged[s][1] += 2;
  g.players[1].ships -= 2;
  const ships = g.players[1].ships;
  const revolt = g.actions(0, ["battle"]).find((c) => c.kind === "revolt" && c.system === s)!;
  g.act(0, revolt, false);
  assert.deepEqual([g.damaged[s][1], g.players[1].ships, p.trophies[1][SHIP]], [0, ships + 2, 0]);
  census(g);
});

test("Magnate's Act III: Prospectors builds a city on any planet without its Monopoly; Extortion takes 1 from whoever has the most; a Closed Economy stops Regents' taxes and an Open one repeats them; a grand ambition scraps a Monopoly and its resources", () => {
  const g = fated("F3");
  g.objective[0] = 0;
  g.conclude(0);
  g.era = 3;
  g.thirdSetup(0);
  const p = g.players[0];
  assert.deepEqual([g.has(p.seat, "F322"), g.laws.includes("F327")], [true, true]);
  // Prospectors
  g.stack = [{ t: "act", seat: 0 }];
  const far = Array.from({ length: SYSTEMS }, (_, s) => s).find((s) => TYPE[s] && g.buildings[s].includes(null) && !g.present(s, 0))!;
  const builds = () => g.actions(0, ["build"]).some((c) => c.kind === "build" && c.system === far && c.piece === "city");
  assert.ok(builds());
  g.monopolies[RESOURCES.indexOf(TYPE[far]!)] = 0;
  assert.ok(!builds());
  g.monopolies.fill(null);
  // Extortion's Crisis
  g.players.forEach((q) => q.slots.fill(null));
  g.supply = { material: 5, fuel: 5, weapon: 5, relic: 5, psionic: 5 };
  g.trust = [];
  g.boxed = [];
  g.players[0].slots[0] = g.players[1].slots[0] = "fuel";
  g.players[2].slots[0] = g.players[2].slots[1] = "relic";
  g.supply.fuel -= 2;
  g.supply.relic -= 2;
  const extortion = { card: g.courtDeck.find((c) => c.id === "F115") ?? CAMPAIGN_COURT[0], agents: [0, 0, 0] };
  extortion.card = { ...extortion.card, id: "F323" };
  g.court.push(extortion);
  g.issued++;
  g.crisis(extortion.card);
  g.apply(g.decision()!.options[0]);
  assert.deepEqual([g.players[0].slots[0], g.players[1].slots[0], g.players[2].slots.filter(Boolean).length], [null, null, 1]);
  // a Closed Economy: a Regent without the Monopoly can't tax an Empire-controlled city
  g.regent = [true, true, false];
  g.first = 0;
  g.turn!.seat = 1;
  g.turn!.taxed = [];
  const s = g.buildings.findIndex((bs, x) => TYPE[x] && bs.some((b) => b?.owner === 1 && b.kind === "city"));
  const slot = g.buildings[s].findIndex((b) => b?.owner === 1 && b.kind === "city");
  for (const o of [0, 2, g.B]) lift(g, s, o);
  if (!g.fresh[s][1]) {
    g.fresh[s][1]++;
    g.players[1].ships--;
  }
  if (!g.fresh[s][g.E]) {
    g.fresh[s][g.E]++;
    g.imperial--;
  }
  const taxes = () => g.actions(1, ["tax"]).some((c) => c.kind === "tax" && c.system === s && c.slot === slot);
  assert.ok(!taxes());
  g.monopolies[RESOURCES.indexOf(TYPE[s]!)] = 1;
  assert.ok(taxes());
  // an Open Economy: a Loyal city taxes twice
  g.monopolies.fill(null);
  g.regent[0] = false;
  g.first = 1;
  g.turn!.taxed = [`${s}.${slot}`];
  assert.ok(taxes());
  // the grand ambition scraps a Monopoly and its resources
  g.monopolies[1] = 0;
  g.players.forEach((q) => q.slots.fill(null));
  g.supply.fuel = 3;
  p.slots[0] = p.slots[1] = "fuel";
  g.fate[0] = "F3";
  g.markers.forEach((m) => (m.box = null));
  g.stack = [];
  g.endChapter();
  assert.deepEqual([g.monopolies[1], g.retired.includes(1), g.removed[1], g.supply.fuel, p.slots.includes("fuel"), p.power >= 2], [null, true, 5, 0, false, true]);
});

test("Advocate's Act III: Guild Fair secures every Guild card a player leads; a Guildmaster steals a card of its suit on a declare; Guilds Withdraw buries a Guild card; Guild Loyalty keeps cards through Outrage; Guild Supremacy counts them twice", () => {
  const g = fated("F4");
  g.objective[0] = 0;
  g.conclude(0);
  assert.deepEqual(
    g.courtDeck.slice(-6).map((c) => c.id),
    ["F416", "F417", "F418", "F419", "F420", "F421"],
  );
  g.era = 3;
  g.thirdSetup(0);
  const p = g.players[0];
  assert.deepEqual([g.knows(0, "F424"), g.laws.includes("F425")], [true, true]);
  census(g);
  // Guild Fair's Crisis
  const fair = g.courtDeck.splice(g.courtDeck.length - 6, 1)[0];
  g.court.push({ card: fair, agents: [0, 0, 0] });
  const guild = g.court.find((c) => c.card.kind === "guild")!;
  g.court.forEach((c) => c.agents.fill(0));
  guild.agents[1] = 1;
  g.players[1].agents--;
  g.stack = [];
  const before = g.players[1].guild.length;
  g.crisis(fair);
  assert.deepEqual([g.players[1].guild.length, g.players[1].guild.includes(guild.card), g.courtDeck.at(-1)], [before + 1, true, fair]);
  for (let d = g.decision(); d && g.stack.length; d = g.decision()) g.apply(d.options[0]);
  census(g);
  // a Guildmaster
  p.guild.push(
    ...g.courtDeck.splice(
      g.courtDeck.findIndex((c) => c.id === "F420"),
      1,
    ),
  );
  g.players[2].guild = [REFUGEES.relic, REFUGEES.fuel];
  g.issued += 2;
  g.stack = [];
  g.markers.forEach((m) => (m.box = null));
  g.declare(0, "keeper");
  const task = g.stack.find((t) => t.t === "guildmaster")!;
  assert.deepEqual(task, { t: "guildmaster", seat: 0, suit: "relic" });
  g.stack = [task];
  const takes = g.options(task)!.filter((c) => c.kind === "take");
  assert.deepEqual(takes, [{ kind: "take", from: 2, card: 0 }]);
  g.apply(takes[0]);
  assert.deepEqual([p.guild.includes(REFUGEES.relic), g.stack.length], [true, 0]);
  // Guild Supremacy
  g.laws = g.laws.filter((x) => x !== "F425");
  const once = g.count("keeper", p.seat);
  g.laws.push("F425");
  assert.equal(g.count("keeper", p.seat), once);
  g.scoring = true;
  assert.equal(g.count("keeper", p.seat), once + p.guild.filter((c) => c.suit === "relic").length);
  // Weapon Guild cards under War Profiteering count twice too
  const weapon = CAMPAIGN_COURT.find((c) => c.kind === "guild" && c.suit === "weapon")!;
  p.guild.push(weapon);
  const plain = g.count("warlord", p.seat);
  g.laws.push("F320");
  assert.equal(g.count("warlord", p.seat), plain + g.weapons(p) + 1);
  g.laws = g.laws.filter((x) => x !== "F320");
  p.guild.pop();
  g.scoring = false;
  // Guild Loyalty
  const cards = p.guild.slice();
  g.outrage(0, "relic", null);
  assert.deepEqual([p.guild, p.outrage.includes("relic")], [cards, true]);
  // Guilds Withdraw
  g.stack = [{ t: "withdraw", seat: 0 }];
  g.apply({ kind: "withdraw", card: 0 });
  assert.deepEqual([p.guild.length, g.courtDeck.at(-1)], [cards.length - 1, cards[0]]);
});

test("Caretaker's Act III: Golem Worship returns a city of each Golem holder, or takes a Golem awake; Golems Sate Their Appetite scraps a Guild card an Awake Golem, or a Court card and its agents", () => {
  const g = fated("F5");
  g.objective[0] = 0;
  g.conclude(0);
  assert.deepEqual(
    g.courtDeck.slice(-3).map((c) => c.id),
    ["F517", "F518", "F519"],
  );
  g.era = 3;
  g.thirdSetup(0);
  assert.ok(g.laws.includes("F521"));
  const p = g.players[1];
  // the Crisis
  g.golems[0] = { kind: 0, awake: false, system: null, seat: 1, slot: 0 };
  const worship = g.courtDeck.pop()!;
  g.court.push({ card: worship, agents: [0, 0, 0] });
  g.stack = [];
  g.crisis(worship);
  const task = g.stack.find((t) => t.t === "worship")!;
  assert.deepEqual(task, { t: "worship", seat: 1 });
  g.stack = [task];
  const cities = p.cities;
  g.apply(g.options(task)![0]);
  assert.equal(p.cities, cities + 1);
  // a Flagship's city or city Armor counts, but not an Upgrade under Armor
  const [city, port] = (["city", "starport"] as const).map((kind) => ({ kind, damaged: false }));
  const none = Array(4).fill(null);
  g.flagship[1] = { system: 5, upgrades: [city, port, ...none], armor: [null, { ...city }, ...none] };
  g.buildings = g.buildings.map((bs) => bs.map((b) => (b?.owner === 1 ? null : b)));
  assert.deepEqual(g.options(task), [
    { kind: "dismantle", slot: 1, armor: true },
    { kind: "dismantle", slot: 0, armor: false },
  ]);
  g.stack = [task];
  g.apply({ kind: "dismantle", slot: 1, armor: true });
  assert.deepEqual([g.flagship[1]!.armor[1], p.cities], [null, cities + 2]);
  g.flagship[1] = null;
  // When Secured
  g.golems[1] = { kind: 1, awake: false, system: 5, seat: null, slot: null };
  g.stack = [{ t: "idol", seat: 0 }];
  g.apply({ kind: "idol", golem: 1 });
  assert.deepEqual([g.golems[1].seat, g.golems[1].system, g.golems[1].awake], [0, null, true]);
  // the Edict: 1 Guild card an Awake Golem
  g.golems[0].awake = true;
  p.guild = [REFUGEES.fuel, REFUGEES.relic];
  g.players[0].guild = [];
  g.issued += 2;
  const edicts = fateEdicts(g).filter((t) => t.t === "sate");
  assert.deepEqual(edicts, [
    { t: "sate", seat: 0, n: 1 },
    { t: "sate", seat: 1, n: 1 },
  ]);
  assert.ok(g.golems.every((x) => x.awake));
  g.stack = [edicts[1]];
  g.apply({ kind: "sate", card: 0 });
  assert.deepEqual([p.guild, g.stack.length, g.scrapped.at(-1)], [[REFUGEES.relic], 0, REFUGEES.fuel]);
  // no Guild card: the leftmost Court Guild card with agents, and its agents
  const court = g.court.find((c) => c.card.kind === "guild")!;
  g.court.forEach((c) => c.agents.fill(0));
  court.agents[2] = 1;
  g.players[2].agents--;
  g.stack = [edicts[0]];
  g.decision();
  assert.deepEqual([g.eaten[2], g.scrapped.at(-1), g.court.includes(court)], [1, court.card, false]);
});

test("Partisan's Act II Resolution cards: Terror Strike destroys damaged pieces at Outrage planets, sparing its securer's; Guilds Decry Terror attaches Diplomatic Fiasco to the Council", () => {
  const g = fated("F6");
  g.objective[0] = 0;
  g.conclude(0);
  assert.deepEqual([g.laws.includes("F619"), g.courtDeck.slice(-2).map((c) => c.id)], [true, ["F620", "F621"]]);
  const s = TYPE.indexOf("relic");
  g.players[2].outrage = ["relic"];
  g.players[2].agents--;
  for (const o of [0, 1]) {
    g.damaged[s][o]++;
    g.players[o].ships--;
  }
  const ships = [g.players[0].ships, g.players[1].ships];
  const strike = g.courtDeck.pop()!;
  g.secured(0, strike, 1);
  assert.deepEqual([g.damaged[s][0], g.damaged[s][1], g.players[1].ships, g.players[1].trophies[0][SHIP], g.courtDeck.includes(strike)], [1, 0, ships[1] + 1, 0, true]);
  g.terror(null);
  assert.deepEqual([g.damaged[s][0], g.players[0].ships], [0, ships[0] + 1]);
  census(g);
  // Guilds Decry Terror
  g.court = g.court.filter((c) => c.card.id !== "CC13");
  g.courtDiscard = g.courtDiscard.filter((c) => c.id !== "CC13");
  if (!g.courtDeck.some((c) => c.id === "CC13")) g.courtDeck.push(CAMPAIGN_COURT.find((c) => c.id === "CC13")!);
  g.session = false;
  fateEdicts(g);
  const council = g.court.find((c) => c.card.kind === "council")!;
  assert.deepEqual([g.session, g.attachments.some((x) => x.under === council.card && x.card.id === "CC13"), g.courtDeck.some((c) => c.id === "CC13")], [true, true, false]);
});

test("F619 Guilds Decry Terror: the Court deck is shuffled, and with no Diplomatic Fiasco to find the Council still flips", () => {
  // F619, as corrected by the errata: "If Diplomatic Fiasco is not in the Court, search the Court deck for it, attach it to the Imperial Council card, and flip the Imperial Council to its In Session side. Shuffle the Court deck."
  const fiasco = CAMPAIGN_COURT.find((c) => c.id === "CC13")!;
  const law = (where: "deck" | "discard" | "court" | "attached") => {
    const g = fated("F6");
    g.laws.push("F619");
    g.court = g.court.filter((c) => c.card.id !== "CC13");
    g.courtDiscard = g.courtDiscard.filter((c) => c.id !== "CC13");
    g.courtDeck = g.courtDeck.filter((c) => c.id !== "CC13");
    if (where === "deck") g.courtDeck.splice(3, 0, fiasco);
    if (where === "discard") g.courtDiscard.push(fiasco);
    if (where === "court") g.court.push({ card: fiasco, agents: g.players.map(() => 0) });
    if (where === "attached") g.attachments.push({ under: g.court[0].card, card: fiasco });
    g.session = false;
    const deck = g.courtDeck.filter((c) => c !== fiasco).map((c) => c.id);
    fateEdicts(g);
    return {
      g,
      shuffled:
        g.courtDeck
          .filter((c) => c !== fiasco)
          .map((c) => c.id)
          .join() !== deck.join(),
    };
  };
  const found = law("deck");
  assert.deepEqual([found.g.session, found.g.attachments.some((x) => x.card === fiasco), found.shuffled], [true, true, true]);
  // judge 201: "Nothing attaches, but the Imperial Council still flips to In Session (returning to the Court if it was tucked), and the Court deck is shuffled."
  const none = law("discard");
  assert.deepEqual([none.g.session, none.g.attachments.length, none.g.courtDiscard.includes(fiasco), none.shuffled], [true, 0, true, true]);
  // "Shuffle the Court deck." is a sentence of its own (judge 227)
  const there = law("court");
  assert.deepEqual([there.g.session, there.shuffled], [false, true]);
  // "all the attached cards are considered to be in the Court" (LederCards/cards#61)
  const attached = law("attached");
  assert.deepEqual([attached.g.session, attached.g.attachments.length, attached.shuffled], [false, 1, true]);
});

test("Admiral's Act III: Martial Law takes the Imperial Fleet from Regents without Imperial Officers or Rogue Admirals", () => {
  const g = fated("F7");
  g.era = 3;
  g.thirdSetup(0);
  g.regent = [true, true, false];
  g.first = 1;
  assert.deepEqual([g.martial(0), g.martial(1), g.martial(2)], [false, true, false]);
  const s = g.fresh.findIndex((r) => r[g.E]);
  g.fresh[s][1]++;
  g.players[1].ships--;
  g.fresh[s][0]++;
  g.players[0].ships--;
  assert.deepEqual([g.commands(0, s), g.commands(1, s), g.holds(s, 1), g.halts(1, s, null), g.halts(0, s, null)], [true, false, false, true, false]);
  g.players[1].guild.push({ ...REFUGEES.fuel, id: "F706" });
  assert.deepEqual([g.martial(1), g.commands(1, s), g.holds(s, 1)], [false, true, true]);
});

test("Pathfinder's Act III: Pilgrims walk into controlled systems, Use the Portal delivers them and untucks Seek the Portal, which scraps ships for Power", () => {
  const g = fated("F9");
  g.objective[0] = 0;
  g.conclude(0);
  assert.equal(g.courtDeck.at(-1)!.id, "F905");
  g.era = 3;
  g.thirdSetup(0);
  assert.deepEqual([g.pilgrims.length, g.seeks], [6, 3]);
  g.untuck();
  assert.deepEqual([g.courtDeck[0].id, g.seeks], ["F909", 2]);
  const from = g.pilgrims[0];
  const to = g.adj[from][0];
  for (let s = 0; s < 24; s++) for (let o = 0; o <= g.E; o++) g.fresh[s][o] = g.damaged[s][o] = 0;
  g.fresh[to][0] = 2;
  g.fresh[to][1] = 1;
  g.portal = to;
  g.opened = true;
  g.stack = [];
  assert.ok(g.preludes(0).some((c) => c.kind === "pilgrim" && c.token === 0 && c.to === to));
  g.apply({ kind: "pilgrim", token: 0, to });
  assert.ok(!g.preludes(0).some((c) => c.kind === "pilgrim" && c.token === 0));
  assert.ok(g.actions(0, ["move"]).some((c) => c.kind === "deliver"));
  g.act(0, { kind: "deliver" }, false);
  assert.deepEqual([g.delivered, g.pilgrims.length, g.courtDeck[0].id, g.seeks], [1, 5, "F910", 1]);
  g.chapter = 1;
  assert.deepEqual(g.grand(0), [true, false]);
  // Seek the Portal
  const task = { t: "seek" as const, seat: 0, card: g.courtDeck.shift()! };
  g.stack = [task];
  const power = g.players[0].power;
  g.damaged[to][1]++;
  g.players[1].ships--;
  assert.deepEqual(g.options(task), [{ kind: "stop" }, { kind: "seek", owner: 0, damaged: false }, { kind: "seek", owner: 1, damaged: false }, { kind: "seek", owner: 1, damaged: true }]);
  g.apply({ kind: "seek", owner: 1, damaged: false });
  assert.deepEqual([g.players[0].power - power, g.fresh[to][1], g.damaged[to][1], g.scuttled[1]], [2, 0, 1, 1]);
  g.apply({ kind: "stop" });
  assert.ok(g.courtDeck.some((c) => c.id === "F910"));
});

test("Hegemon's Act III: Mind Managers swaps cards with a Captive's owner, Against Hegemony gives a Rival the Banners they control, and Happy Hosts captures damaged ships and keeps a Captive per Banner", () => {
  const g = fated("F10");
  g.objective[0] = 0;
  g.conclude(0);
  assert.ok(g.has(0, "F1006"));
  g.era = 3;
  g.thirdSetup(0);
  const p = g.players[0];
  // Mind Managers
  p.captives[1] = 1;
  g.players[1].agents--;
  const [mine, theirs] = [p.hand[0], g.players[1].hand[1]];
  // "Peek at their hand, take 1 card from it, then give any card from your hand", so the peek comes first
  assert.deepEqual(
    g.actions(0, ["influence"]).filter((c) => c.kind === "manipulate"),
    [{ kind: "manipulate", rival: 1 }],
  );
  g.stack = [{ t: "free", seat: 0, allowed: ["influence"] }];
  g.apply(g.decision()!.options.find((c) => c.kind === "manipulate")!);
  assert.deepEqual(g.glimpsed.at(-1), { by: 0, of: 1, cards: g.players[1].hand });
  // giving back the card taken is one option, whichever it was
  const ways = g.options(g.stack.at(-1)!)!;
  assert.equal(ways.length, g.players[1].hand.length * p.hand.length + 1);
  assert.equal(new Set(ways.map((c) => describe(g, 0, c))).size, ways.length);
  g.apply({ kind: "manipulate", rival: 1, take: 1, give: 0 });
  assert.deepEqual([p.hand.at(-1), g.players[1].hand.at(-1), g.stack], [theirs, mine, []]);
  assert.deepEqual(g.glimpsed.slice(-2), [
    { by: 0, of: 1, cards: [mine] },
    { by: 1, of: 0, cards: [theirs] },
  ]);
  // with an empty hand they still see the Rival's cards, and only then give one back
  const hand = p.hand.splice(0);
  g.stack = [{ t: "manage", seat: 0, rival: 1 }];
  assert.deepEqual(g.decision()!.options, [{ kind: "manipulate", rival: 1, take: 0, give: 0 }]);
  assert.match(
    asks(g, (s) => `P${s}`)!,
    /^P1's hand: \w/,
  );
  g.stack = [];
  p.hand.push(...hand);
  // a new chapter deals new hands, so nobody knows them
  assert.ok(g.glimpsed.length);
  const later = g.clone();
  later.stack = [{ t: "chapter" }];
  later.decision();
  assert.deepEqual(later.glimpsed, []);
  // Happy Hosts
  for (let s = 0; s < 24; s++) for (let o = 0; o <= g.E; o++) if (!g.aboard(s, o) && o !== g.B) lift(g, s, o);
  const s = 1;
  g.fresh[s][0] = 1;
  p.ships--;
  g.damaged[s][1] = 2;
  g.players[1].ships -= 2;
  g.damaged[s][g.E] = 1;
  g.imperial--;
  g.stack = [];
  assert.ok(g.actions(0, ["secure"]).some((c) => c.kind === "pacify"));
  g.act(0, { kind: "pacify" }, false);
  assert.deepEqual([g.hosts[0][1], g.hosts[0][g.E], g.count("tyrant", p.seat)], [2, 1, 4]);
  census(g);
  g.banners = [s];
  g.markers[0].box = "tyrant";
  g.chapter = 1;
  g.endChapter();
  const d = g.decision()!;
  assert.deepEqual(
    [d.seat, d.options],
    [0, [{ kind: "stop" }, { kind: "claim", what: "captive", of: 1, k: SHIP }, { kind: "claim", what: "captive", of: g.E, k: SHIP }, { kind: "claim", what: "captive", of: 1, k: AGENT }]],
  );
  g.apply({ kind: "claim", what: "captive", of: g.E, k: SHIP });
  assert.deepEqual([g.hosts[0][1], g.hosts[0][g.E], p.captives[1]], [0, 1, 0]);
  census(g);
  // Against Hegemony
  const h = fated("F10");
  h.conclude(0);
  assert.deepEqual([h.courtDeck.slice(-2).map((c) => c.id), h.flags], [["F1009", "F1010"], 0]);
  h.banners = [s];
  h.herald = 0;
  for (let o = 0; o <= h.E; o++) h.fresh[s][o] = 0;
  h.fresh[s][1] = 1;
  h.stack = [];
  h.secured(1, h.courtDeck.pop()!, 1);
  assert.deepEqual(h.options(h.stack.at(-1)!), [{ kind: "stop" }, { kind: "colors", system: s }]);
  h.apply({ kind: "colors", system: s });
  assert.deepEqual([h.banners, h.spoils[1], h.count("warlord", 1), h.options(h.stack.at(-1)!)], [[], 1, 1, null]);
  // a Banner is harmed and repaired like a building, and destroyed it's a Trophy
  h.banners = [s];
  h.battle = { attacker: 2, defender: 0, system: s, roll: face(""), razed: [], fresh: true, assaults: 0, assault: null };
  assert.ok(h.options({ t: "hits", on: "buildings", n: 1 })!.some((c) => c.kind === "hit" && c.target === "banner"));
  h.hit(s, 0, "banner", 2);
  assert.deepEqual([h.banners, h.tattered], [[s], [s]]);
  h.battle = null;
  h.fresh[s][0] = 1;
  h.players[0].ships--;
  h.turn = { seat: 0, suit: "administration", pips: 3, mode: "lead", prelude: true, weapon: false, taxed: [], built: [], spent: [], preludes: 0, secured: [], fenced: 0, summoned: false };
  assert.ok(h.actions(0, ["repair"]).some((c) => c.kind === "repair" && c.piece === "banner" && c.system === s));
  h.act(0, { kind: "repair", system: s, piece: "banner" });
  assert.deepEqual(h.tattered, []);
  h.hit(s, 0, "banner", 2);
  h.hit(s, 0, "banner", 2);
  assert.deepEqual([h.banners, h.tattered, h.spoils[2]], [[], [], 1]);
  h.secured(1, h.courtDeck.pop()!, 1);
  assert.equal(h.scrapped.at(-1)!.id, "F1009");
});

test("Planet Breaker's Act III: a failed Planet Breaker leaves Planet-Eater Loose, which breaks the rolled planet on a matching reroll and stays in the Court short of 3 hits", () => {
  const g = fated("F11");
  g.conclude(0);
  assert.deepEqual([g.courtDeck.at(-1)!.id, g.knows(0, "F1103"), g.fragments], ["F1111", false, []]);
  const card = g.courtDeck.pop()!;
  g.court.push({ card, agents: [0, 0, 0] });
  let broke = 0;
  for (let k = 0; k < 40 && g.broken.length < 6; k++) {
    g.dice();
    const before = g.broken.length;
    const rolled = { ...g.rolled };
    g.crisis(card);
    // only the event die rerolls, and the Crisis roll's planet breaks
    assert.deepEqual(g.rolled, rolled);
    if (g.broken.length > before) {
      broke++;
      assert.equal(g.broken.at(-1), rolled.cluster * 4 + rolled.symbol);
      assert.ok(g.players.every((p) => p.outrage.includes(TYPE[g.broken.at(-1)!]!)));
    }
  }
  assert.ok(broke > 0);
  census(g);
  // F1111: "If you roll the same symbol, place a Broken World token on the rolled planet", broken already or not
  {
    const h = g.clone();
    const s = h.broken[0];
    h.broken = [s];
    h.rolled = { ...h.rolled, cluster: Math.floor(s / 4), symbol: s % 4 };
    h.rng = () => (s % 4) / 6 - 0.01;
    h.crisis(card);
    assert.deepEqual(h.broken, [s, s]);
  }
  // 1 agent can't roll 3 hits
  const before = g.court.length;
  g.court.at(-1)!.agents[0] = 1;
  g.players[0].agents--;
  g.take(0, before - 1, "captives");
  assert.deepEqual([g.court.length, g.court.at(-1)!.agents], [before, [1, 0, 0]]);
});

test("Pirate's Act III: a search's redeals draw the unseen Rumors' truth with the Haven, and keep a seen Rumor's", async () => {
  const { redeal } = await import("./search.ts");
  const g = fated("F12");
  g.objective[0] = 0;
  g.conclude(0);
  g.era = 3;
  g.thirdSetup(0);
  g.stack.push({ t: "rumors", seat: 0 });
  g.apply({ kind: "haven", system: 6 });
  g.apply({ kind: "spread", system: 5, says: "cluster" });
  g.apply({ kind: "spread", system: 10, says: "symbol" });
  g.apply({ kind: "spread", system: 13, says: "false" });
  g.apply({ kind: "spread", system: 21, says: "false" });
  g.rumors[2].agents[1] = 1;
  const truths = new Set<string>();
  for (let seed = 0; seed < 40; seed++) {
    const c = redeal(g, 1, seed) as typeof g;
    assert.deepEqual(c.rumors.map((r) => r.says).sort(), ["cluster", "false", "false", "symbol"]);
    assert.equal(c.rumors[2].says, "false");
    for (const r of c.rumors) assert.ok(r.says === "cluster" ? Math.floor(r.system / 4) === Math.floor(c.haven! / 4) : r.says === "symbol" ? r.system % 4 === c.haven! % 4 : true);
    truths.add(c.rumors.map((r) => r.says).join());
  }
  assert.ok(truths.size > 1);
  assert.deepEqual(
    (redeal(g, 0, 1) as typeof g).rumors.map((r) => r.says),
    ["cluster", "symbol", "false", "false"],
  );
});

test("Pirate's Act III: Rumors point at the Haven, Rumors Spread flips a cluster's, a Rival who sees both True Rumors and controls the Haven takes 10 Power, and Smugglers tax without a Captive", () => {
  const g = fated("F12");
  g.objective[0] = 0;
  g.conclude(0);
  const p = g.players[0];
  assert.ok(g.has(p.seat, "F1205"));
  g.era = 3;
  g.thirdSetup(0);
  g.stack.push({ t: "rumors", seat: 0 });
  const top = () => g.stack.at(-1)!;
  assert.deepEqual([g.haven, g.options(top())!.length], [null, g.blocked.filter((b, s) => !b && s % 4).length]);
  g.apply({ kind: "haven", system: 6 });
  assert.deepEqual(new Set(g.options(top())!.map((c) => c.kind === "spread" && Math.floor(c.system / 4))), new Set([1]));
  g.apply({ kind: "spread", system: 5, says: "cluster" });
  assert.deepEqual(new Set(g.options(top())!.map((c) => c.kind === "spread" && c.system % 4)), new Set([2]));
  g.apply({ kind: "spread", system: 10, says: "symbol" });
  g.apply({ kind: "spread", system: 13, says: "false" });
  g.apply({ kind: "spread", system: 21, says: "false" });
  assert.notEqual(top().t, "rumors");
  const haven = g.haven!;
  assert.deepEqual([haven, new Set(g.rumors.map((r) => r.system)).size], [6, 4]);
  const [a, b] = g.rumors;
  // the objective
  for (let s = 0; s < 24; s++) for (let o = 0; o <= g.E; o++) g.fresh[s][o] = g.damaged[s][o] = 0;
  g.buildings[haven] = g.buildings[haven].map(() => null);
  g.hoard = ["fuel", "relic"];
  assert.deepEqual(g.grand(0), [true, false]);
  g.fresh[haven][1] = 1;
  assert.deepEqual(g.grand(0), [false, false]);
  // Rumors Spread
  const card = g.courtDeck.find((c) => c.id === "F1209")!;
  g.courtDeck = g.courtDeck.filter((c) => c !== card);
  g.stack = [];
  g.secured(1, card, 1);
  const task = g.stack.at(-1)!;
  assert.deepEqual(
    g.options(task)!.filter((c) => c.kind === "rumor"),
    g.rumors.flatMap((r, token) => (g.present(r.system, 1) ? [{ kind: "rumor", token }] : [])),
  );
  a.agents[1] = 1;
  g.players[1].agents--;
  const other = g.courtDeck.find((c) => c.id === "F1210")!;
  g.courtDeck = g.courtDeck.filter((c) => c !== other);
  g.court.push({ card: other, agents: [0, 0, 0] });
  g.rolled = { ...g.rolled, cluster: Math.floor(a.system / 4) };
  const agents = g.players[1].agents;
  g.crisis(other);
  assert.deepEqual([a.up, a.agents[1], g.players[1].agents - agents, g.courtDiscard.includes(other)], [true, 0, 1, true]);
  // Sharing Rumors: Rival 1 lets Rival 2 onto a Rumor they're on, and the Pirate can't take part
  b.agents[1] = 1;
  g.players[1].agents--;
  const share = g.deals(1, 2).find((d) => d.a === "share" && d.token === g.rumors.indexOf(b))!;
  assert.ok(share && !g.deals(1, 0).some((d) => d.a === "share") && !g.deals(2, 1).some((d) => d.a === "share" && d.token === g.rumors.indexOf(b)));
  g.deal(1, 2, share);
  assert.equal(b.agents[2], 1);
  // the Haven
  b.up = true;
  const power = [p.power, g.players[1].power];
  g.stack = [];
  g.finish([0, 1, 2]);
  assert.deepEqual(
    g.stack.map((t) => t.t),
    ["finish", "guess", "guess"],
  );
  for (let d = g.decision(); d; d = g.decision()) g.apply(d.seat === 1 ? { kind: "guess", system: haven } : d.options[0]);
  assert.deepEqual([g.over, p.power, g.players[1].power - power[1], g.haven], [true, power[0] - 10, 10, null]);
});

test("Blight Speaker's Act III: Anger shifts the rolled cluster for Psionic and its Blight Crisis feeds Blight Hunger, Reapers harvest damaged Blight, and Blight Purge pays 2 Power a Trophy", () => {
  const g = fated("F13");
  g.objective[0] = 0;
  g.conclude(0);
  assert.deepEqual([g.knows(0, "F1304"), g.courtDeck.slice(-5).map((c) => c.id)], [true, ["F1305", "F1306", "F1307", "F1308", "F1309"]]);
  g.era = 3;
  g.thirdSetup(0);
  const p = g.players[0];
  // Anger
  for (let s = 0; s < 24; s++) for (let o = 0; o <= g.B; o++) lift(g, s, o);
  g.fresh[5][g.B] = 1;
  g.blight--;
  g.damaged[5][1] = 1;
  g.fresh[5][1] = 1;
  g.players[1].ships -= 2;
  for (const r of p.slots) if (r) g.supply[r]++;
  p.slots = p.slots.map((_, i) => (i ? null : "psionic"));
  g.supply.psionic--;
  const task = { t: "anger" as const, seat: 0, rolled: 0 };
  g.stack = [task];
  assert.deepEqual(
    g.options(task)!.map((c) => c.kind === "angered" && c.cluster),
    [0, 1, 5],
  );
  g.apply({ kind: "angered", cluster: 1 });
  assert.equal(g.decision(), null);
  assert.deepEqual([p.slots.includes("psionic"), g.hunger[1], g.damaged[5][1], g.fresh[5][1]], [false, [2, 0, 0, 0], 0, 0]);
  census(g);
  g.chapter = 2;
  assert.deepEqual(g.grand(0), [true, false]);
  g.chapter = 1;
  assert.deepEqual(g.grand(0), [true, true]);
  // Blight Reapers
  p.guild.push(
    g.courtDeck.splice(
      g.courtDeck.findIndex((c) => c.id === "F1306"),
      1,
    )[0],
  );
  g.fresh[5][g.B] = 0;
  g.damaged[5][g.B] = 1;
  g.fresh[5][0] = 1;
  p.ships--;
  p.slots = p.slots.map(() => null);
  g.turn = { ...g.turn!, seat: 0, taxed: [] };
  assert.deepEqual(
    g.actions(0, ["tax"]).filter((c) => c.kind === "harvest"),
    [{ kind: "harvest", system: 5, as: TYPE[5] }],
  );
  g.act(0, { kind: "harvest", system: 5, as: TYPE[5]! }, false);
  assert.deepEqual([g.damaged[5][g.B], p.slots.includes(TYPE[5]!)], [0, true]);
  census(g);
  // Blight Purge
  p.trophies[g.B][SHIP] = 2;
  g.players[1].trophies[g.B][SHIP] = 1;
  g.blight -= 3;
  const power = p.power;
  g.secured(
    0,
    g.courtDeck.splice(
      g.courtDeck.findIndex((c) => c.id === "F1307"),
      1,
    )[0],
    1,
  );
  assert.deepEqual([p.power - power, g.players[1].trophies[g.B][SHIP]], [4, 0]);
  census(g);
});

test("Pacifist's Act III: Empathy for All Outrages whoever harms at a planet whose resource they hold, Forgive turns Outrage into a Favor, and Rebuke of the Empaths discards Outraged resources", () => {
  const g = fated("F14");
  g.era = 3;
  g.thirdSetup(0);
  const s = 1;
  const r = TYPE[s]!;
  const q = g.players[1];
  for (const x of q.slots) if (x) g.supply[x]++;
  q.slots = q.slots.map((_, i) => (i ? null : r));
  g.supply[r]--;
  q.outrage = [];
  g.fresh[s][2]++;
  g.players[2].ships--;
  g.hit(s, 2, "fresh", 1);
  assert.deepEqual([q.outrage, q.slots.includes(r)], [[r], false]);
  // Forgive
  assert.ok(g.deals(1, 0).some((d) => d.a === "forgive" && d.r === r));
  // F1411 is a Summit card for everyone (both judges, 2026-12-28)
  assert.ok(g.deals(1, 2).some((d) => d.a === "forgive"));
  g.deal(1, 0, { a: "forgive", r });
  assert.deepEqual([q.outrage, g.favors[0][1]], [[], 1]);
  // the Call to Order: the Pacifist forces a Forgive by giving a Psionic
  q.outrage = [r];
  q.agents--;
  const p = g.players[0];
  const slot = p.slots.indexOf(null);
  p.slots[slot] = "psionic";
  g.supply.psionic--;
  g.stack = [{ t: "order", seat: 0, left: false, revived: false }];
  const absolve = g.options(g.stack[0])!.filter((c) => c.kind === "absolve");
  assert.deepEqual(absolve, [{ kind: "absolve", from: 1, r, slot }]);
  g.apply(absolve[0]);
  assert.deepEqual([q.outrage, g.favors[0][1], p.slots[slot], q.slots.includes("psionic")], [[], 2, null, true]);
  census(g);
  // Rebuke of the Empaths
  q.outrage = ["psionic"];
  g.supply.psionic--;
  q.slots[0] = "psionic";
  g.markers[0].box = "empath";
  const task = fateEdicts(g).find((t) => t.t === "edict")!;
  g.stack = [task];
  const before = g.players[2].slots.filter((x) => x === "psionic").length;
  g.auto(task);
  assert.deepEqual([q.slots.includes("psionic"), g.players[2].slots.filter((x) => x === "psionic").length - before], [false, g.empty(g.players[2]) || before ? 1 : 0]);
});

test("R8.a Return Favors forcing Promise Favor", () => {
  // 17.1.1: "Return a Rival's Favors to their supply to force them to take Negotiation actions ... you choose, targeting you"
  const g = start("F1");
  g.favors[0][1] = 1;
  g.players[1].agents = 0;
  g.stack = [{ t: "order", seat: 0, left: false, revived: false }];
  const force = g.options(g.stack[0])!.find((c) => c.kind === "force" && c.from === 1 && c.deal.a === "favor");
  assert.ok(force);
  g.apply(force);
  assert.deepEqual([g.favors[0][1], g.players[1].agents], [1, 0]);
});

test("Peacekeeper's Act III: a battle in a cluster at Peace costs a Weapon and flips it to War, Broker Peace flips it back, and Peace Dividends pay 2 Power a system", () => {
  const g = fated("F15");
  g.objective[0] = 0;
  g.conclude(0);
  assert.deepEqual(
    g.courtDeck.slice(-2).map((c) => c.id),
    ["F1505", "F1506"],
  );
  for (let s = 0; s < 24; s++) for (let o = 0; o <= g.B; o++) lift(g, s, o);
  g.fresh[1][0] = 2;
  g.fresh[2][0] = 1;
  g.players[0].ships -= 3;
  g.fresh[1][1] = 1;
  g.players[1].ships -= 1;
  g.era = 3;
  g.thirdSetup(0);
  g.auto({ t: "ceasefires", seat: 0 });
  assert.deepEqual(
    [g.peace, g.grand(0)],
    [
      [true, false, false, false, false, false],
      [false, false],
    ],
  );
  // Ceasefires
  const q = g.players[1];
  for (const x of q.slots) if (x) g.supply[x]++;
  q.slots = q.slots.map(() => null);
  const fights = () => {
    const out: Choice[] = [];
    g.battles(1, out);
    return out.filter((c) => c.kind === "battle" && c.system === 1);
  };
  assert.equal(fights().length, 0);
  q.slots[0] = "weapon";
  g.supply.weapon--;
  const [fight] = fights();
  assert.ok(fight);
  g.turn = { ...g.turn!, seat: 1 };
  g.act(1, fight, false);
  assert.deepEqual([g.peace[0], q.slots[0]], [false, null]);
  // Broker Peace
  g.battle = null;
  g.stack = [];
  assert.ok(g.deals(0, 1).some((d) => d.a === "peace" && d.cluster === 0));
  g.deal(0, 1, { a: "peace", cluster: 0 });
  // Peace Dividends
  g.fresh[1][1] = g.damaged[1][1] = 0;
  const power = g.players[0].power;
  const task = { t: "edict" as const, id: "F1510" as const };
  g.stack = [task];
  g.auto(task);
  assert.equal(g.players[0].power - power, 4);
});

test("Warden's Act III: the Levy takes a Vassal's ship and soaks an attacking Warden's hit, Feast Day bars battles between players in Fiefs and hands over a Seat's city, and Lords Gain Power", () => {
  const g = fated("F16");
  g.objective[0] = 0;
  g.conclude(0);
  assert.deepEqual([g.knows(0, "F1612"), g.courtDeck.slice(-2).map((c) => c.id)], [true, ["F1613", "F1614"]]);
  g.era = 3;
  g.thirdSetup(0);
  const p = g.players[0];
  const s = g.buildings.findIndex((bs, x) => TYPE[x] && bs.some((b) => b?.owner === 0 && b.kind === "city"));
  const c = Math.floor(s / 4);
  const slot = g.buildings[s].findIndex((b) => b?.owner === 0 && b.kind === "city");
  g.seats[c] = [s, slot];
  const other = [1, 2, 3].map((k) => 4 * c + k).find((x) => x !== s)!;
  for (const x of [s, other]) for (const o of [0, 1, 2, g.E, g.B]) lift(g, x, o);
  const old = g.buildings[other][0];
  if (old) g.restore(old.owner, PIECE[old.kind]);
  g.buildings[other][0] = { owner: 1, kind: "city", damaged: false };
  g.players[1].cities--;
  g.fresh[other][0] = 1;
  g.fresh[other][1] = 1;
  p.ships--;
  g.players[1].ships--;
  g.turn = { ...g.turn!, seat: 0, taxed: [] };
  // Warden's Levy
  const levies = () => g.actions(0, ["tax"]).some((x) => x.kind === "levy" && x.vassal === 1);
  assert.ok(levies());
  g.act(0, { kind: "levy", vassal: 1 }, false);
  assert.ok(!levies());
  census(g);
  g.battle = { ...g.battle!, attacker: 0 };
  const ships = g.players[1].ships;
  g.hit(other, 0, "fresh", 1);
  assert.deepEqual([g.levy[1], g.scarred[1], g.players[1].ships - ships], [1, 1, 0]);
  g.hit(other, 0, "fresh", 1);
  assert.deepEqual([g.levy[1], g.scarred[1], g.players[1].ships - ships, g.fresh[other][0]], [0, 0, 1, 1]);
  g.battle = null;
  // Feast Day
  const fights = (seat: number) => {
    const out: Choice[] = [];
    g.battles(seat, out);
    return out.filter((x) => x.kind === "battle" && x.system === other).length;
  };
  assert.ok(fights(1) > 0);
  const feast = g.courtDeck.pop()!;
  g.court.push({ card: feast, agents: [0, 0, 0] });
  assert.equal(fights(1), 0);
  g.court.pop();
  g.stack = [];
  g.secured(1, feast, 1);
  const task = g.stack.at(-1)!;
  assert.deepEqual(g.options(task), [{ kind: "stop" }, { kind: "feast", cluster: c }]);
  g.apply({ kind: "feast", cluster: c });
  assert.equal(g.lord(c), 1);
  census(g);
  // Lords Gain Power
  const power = g.players[1].power;
  g.stack = fateEdicts(g).filter((t) => t.t === "lords");
  assert.equal(g.decision(), null);
  assert.equal(g.players[1].power - power, 3);
  // Feudal Courts: the Lord places a Court token on an empty card, and only the Fief's Lord and Vassals may influence it
  if (!g.vassal(0, c)) {
    const x = [1, 2, 3].map((k) => 4 * c + k).find((x) => x !== s && x !== other)!;
    const was = g.buildings[x][0];
    if (was) g.restore(was.owner, PIECE[was.kind]);
    g.buildings[x][0] = { owner: 0, kind: "city", damaged: false };
    p.cities--;
  }
  for (let x = 4 * c; x < 4 * c + 4; x++)
    g.buildings[x].forEach((b, i) => {
      if (b?.owner !== 2) return;
      g.restore(2, PIECE[b.kind]);
      g.buildings[x][i] = null;
    });
  assert.deepEqual([g.lord(c), g.vassal(0, c), g.vassal(2, c)], [1, true, false]);
  const j = g.court.findIndex((x) => x.card.kind === "guild" && !x.agents.some(Boolean));
  g.turn = { ...g.turn!, seat: 1 };
  g.stack = [];
  g.act(1, { kind: "influence", card: j });
  g.apply({ kind: "court", fief: c });
  assert.deepEqual(g.courts, [{ card: g.court[j].card, fief: c }]);
  assert.ok(!g.actions(2, ["influence"]).some((x) => x.kind === "influence" && x.card === j) && g.actions(0, ["influence"]).some((x) => x.kind === "influence" && x.card === j));
  // Lords Gain Power: then the Lord may influence or secure the card with the Fief's Court token
  {
    const before = g.players[1].power;
    g.stack = [{ t: "lords", cluster: c }];
    const d = g.decision()!;
    assert.deepEqual([d.seat, d.options, g.players[1].power - before], [1, [{ kind: "secure", card: j }, { kind: "influence", card: j }, { kind: "stop" }], 3]);
    g.apply({ kind: "influence", card: j });
    assert.deepEqual([g.court[j].agents[1], g.stack], [2, []]);
    census(g);
  }
  // the Lord secures it: the token and the Vassal's agent go home
  g.court[j].agents[0] = 1;
  p.agents--;
  const agents = p.agents;
  g.stack = [];
  g.take(1, j, "captives");
  assert.deepEqual([g.courts, p.agents, g.players[1].captives[0]], [[], agents + 1, 0]);
  census(g);
  // a Vassal secures one: the token stays on the refilled card
  const k = g.court.findIndex((x) => x.card.kind === "guild");
  g.courts = [{ card: g.court[k].card, fief: c }];
  g.court[k].agents[0] += 2;
  p.agents -= 2;
  g.stack = [];
  g.take(0, k, "captives");
  const refill = g.stack.find((t) => t.t === "refill")!;
  g.stack = [];
  g.refill((refill as { i: number }).i);
  assert.deepEqual(g.courts, [{ card: g.court[k].card, fief: c }]);
  census(g);
});

test("F1702 Sycophants: the Overlord gains it in Act III's setup, whose own Outrage it doesn't answer, and it answers the next", () => {
  for (const r of RESOURCES)
    for (const outraged of [false, true]) {
      const g = start("F2", "F3", "F6");
      g.era = 2;
      g.fate[0] = "F17";
      g.players[0].outrage = outraged ? [r] : [];
      g.stack = [];
      g.next();
      let asked = 0;
      for (let d = g.decision()!; g.stack.at(-1)!.t !== "lead"; d = g.decision()!) {
        const t = g.stack.at(-1)!.t as string;
        assert.notEqual(t, "sycophants", "Do not also trigger Sycophants.");
        if (t !== "dread") {
          g.apply(d.options[0]);
          continue;
        }
        asked++;
        const [ships, out] = [g.players[0].ships, d.options.filter((c) => c.kind === "dread")];
        assert.deepEqual(
          out.map((c) => c.system),
          TYPE.flatMap((x, s) => (x && !g.blocked[s] ? [s] : [])),
        );
        const c = out.find((c) => c.resource === r)!;
        const there = g.fresh[c.system][0];
        g.apply(c);
        assert.deepEqual([g.players[0].outrage, g.players[0].ships, g.fresh[c.system][0], g.fawned], [[r], ships - 2, there + 2, []]);
      }
      // "If you have no Outrage"
      assert.equal(asked, outraged ? 0 : 1);
      assert.deepEqual(
        g.players[0].guild.filter((c) => c.id === "F1102").map((c) => c.print),
        ["F1702"],
      );
      g.stack = [{ t: "act", seat: 0 }];
      turn(g, 0);
      g.outrage(0, r, null);
      assert.equal(g.stack.at(-1)!.t, "sycophants");
      census(g);
    }
});

test("Overlord and Redeemer: Reach Rejects Overlord takes Power for Outrage; the Redeemer can't declare Keeper, advances 3 when it isn't declared and 2 a Relic scrapped after a win, and loses Power to Rebuke of the Keepers", () => {
  const third = (fate: string) => {
    const g = start();
    g.era = 3;
    g.fate[0] = fate;
    g.thirdSetup(0);
    return g;
  };
  const o = third("F17");
  assert.ok(o.has(0, "F1102"));
  // setup step 4: Provoke Outrage once to place 2 ships at a planet of its type, without Sycophants
  const fuel = TYPE.indexOf("fuel");
  const [ships, there] = [o.players[0].ships, o.fresh[fuel][0]];
  o.stack = [{ t: "dread", seat: 0 }];
  o.apply({ kind: "dread", resource: "fuel", system: fuel });
  assert.deepEqual([o.players[0].outrage, o.players[0].ships, o.fresh[fuel][0], o.stack.length], [["fuel"], ships - 2, there + 2, 0]);
  census(o);
  o.players[0].outrage = ["fuel", "relic", "weapon"];
  o.players[0].power = 7;
  fateEdicts(o);
  assert.equal(o.players[0].power, 1);

  const g = third("F19");
  const p = g.players[0];
  assert.deepEqual([p.outrage, g.barred(0, "keeper", false), g.barred(1, "keeper", false), g.objective[0]], [["relic"], true, false, 14]);
  census(g);
  // Subdue the Keepers and Shatter the Relics
  g.called = [false, false, false, false, false];
  g.victors = [true];
  for (const r of p.slots) if (r) g.supply[r]++;
  p.slots = p.slots.map((_, i) => (i < 2 ? "relic" : null));
  g.supply.relic -= 2;
  g.stack = [];
  g.chapterEnd();
  g.finale();
  assert.deepEqual(
    g.options(g.stack.at(-1)!),
    // two copies at different raid costs, so the Redeemer picks which goes (the user ruled 2026-12-28)
    [
      { kind: "relics", k: 0 },
      { kind: "relics", k: 1, slots: [1] },
      { kind: "relics", k: 1, slots: [0] },
      { kind: "relics", k: 2 },
    ],
  );
  g.apply({ kind: "relics", k: 2 });
  assert.equal(g.decision(), null);
  assert.deepEqual([g.objective[0], p.slots.includes("relic"), g.stack], [14 - 3 - 4, false, []]);
  census(g);
  // Rebuke of the Keepers
  g.markers[0].box = "keeper";
  for (const q of g.players.slice(1)) q.slots = q.slots.map(() => null);
  g.players[1].slots[0] = "relic";
  p.power = 9;
  assert.ok(!fateEdicts(g).some((t) => t.t === "declare"));
  assert.equal(p.power, 9 - g.markers[0].first);
  // with Keeper undeclared, the Rival with the most Relics may declare it
  g.markers[0].box = null;
  assert.ok(fateEdicts(g).some((t) => t.t === "declare" && t.seat === 1 && t.ambitions.join() === "keeper"));
  g.players[2].slots[0] = "relic";
  assert.ok(!fateEdicts(g).some((t) => t.t === "declare"));
});

test("Conspirator at 2 players: a Conspiracy in a color nobody plays is wrong, even when the neutral leads", () => {
  const g = new Campaign({ players: 2, rng: mulberry32(7), first: 0, fates: ["F2", "F3"] });
  g.era = 3;
  g.fate = ["F23", "F2"];
  g.objective[0] = 5;
  for (const p of g.players) {
    for (const r of p.slots) if (r) g.supply[r]++;
    p.slots = p.slots.map(() => null);
  }
  g.neutral!.tycoon = 3;
  g.plots = [{ box: "tycoon", of: 2 }];
  g.markers[0].box = "tycoon";
  g.stack = [];
  g.chapter = 1;
  g.endChapter();
  assert.deepEqual([g.objective[0], g.plots], [6, []]);
});

test("Conspirator: placing a Conspiracy is still declaring, so Parade Fleets and Merchant League trigger", () => {
  const g = start();
  g.era = 3;
  g.fate[0] = "F23";
  g.thirdSetup(0);
  g.players[0].guild.push(FATE_CARDS.F202, FATE_CARDS.F302);
  g.stack = [];
  g.declare(0, "tycoon");
  assert.ok(g.markers.every((m) => !m.box));
  assert.deepEqual(
    g.stack.map((t) => t.t),
    ["farseers", "defect", "parade", "league", "plot"],
  );
});

test("F2303 Conspiracies", () => {
  // 13.1.1: "Protected Guild cards cannot be removed from the holder's play area unless the holder Provokes Outrage of its suit"
  const g = start();
  g.era = 3;
  g.fate[0] = "F23";
  g.thirdSetup(0);
  const p = g.players[0];
  p.guild = [
    { ...CAMPAIGN_COURT[0], keys: 0 },
    { ...CAMPAIGN_COURT[1], keys: 1 },
  ];
  g.stack = [{ t: "scheme", seat: 0 }];
  const cards = new Set(g.options(g.stack[0])!.flatMap((c) => (c.kind === "scheme" ? [c.card] : [])));
  assert.deepEqual([...cards], [1]);
});

test("F1305 Blight Hunters: each hit damages or destroys a Blight, where 2 hits do without it", () => {
  // F1305: "When attacking in battle, you can damage and destroy Blight by dealing only 1 hit (instead of 2)."
  const hits = (hunters: boolean) => {
    const g = start();
    if (hunters) g.players[0].guild = [CAMPAIGN_CARDS.get("F1305")!];
    g.battle = { attacker: 0, defender: g.B, system: 1, roll: { ...face(""), hit: 3 }, razed: [], fresh: true, assaults: 0, assault: null };
    g.stack = [{ t: "rolled" }];
    g.auto(g.stack[0]);
    return g.battle.roll.hit;
  };
  assert.deepEqual([hits(false), hits(true)], [1, 3]);
});

test("F2303 Conspiracies: with all 8 Conspiracies placed, the Conspirator may still declare", () => {
  // "You cannot declare an ambition if there are no Available markers." is the card's only limit, and 22.3.4: "do the maximum possible" (judge 226)
  const g = start();
  g.era = 3;
  g.fate[0] = "F23";
  g.thirdSetup(0);
  g.initiative = 0;
  g.players[0].hand = [card("aggression", 2)];
  g.stack = [{ t: "lead" }];
  const declares = () => g.options(g.stack[0])!.filter((c) => c.kind === "lead" && c.declare).length;
  const before = declares();
  assert.ok(before > 0);
  g.plots = [0, 1, 2, 3].flatMap((of) => [
    { box: "tycoon" as const, of },
    { box: "keeper" as const, of },
  ]);
  assert.equal(declares(), before);
  g.apply(g.decision()!.options.find((c) => c.kind === "lead" && c.declare)!);
  assert.deepEqual([g.leadNumber, g.plots.length, g.markers.some((m) => m.box), g.stack.some((t) => t.t === "plot")], [0, 8, false, false]);
});

test("F2303 Conspiracies: Edenguard and Blightkin are boxes of their own", () => {
  // the user ruled 2026-12-28: "they come with pieces that are clearly boxes"
  const third = () => {
    const g = start();
    g.era = 3;
    g.fate[0] = "F23";
    g.thirdSetup(0);
    g.laws.push("F2004", "F2104");
    g.markers.forEach((m) => (m.box = null));
    g.stack = [];
    return g;
  };
  // declaring
  for (const [a, tile] of [
    ["tycoon", "edenguard"],
    ["empath", "blightkin"],
  ] as const)
    for (const instead of [true, false]) {
      const g = third();
      g.declare(0, a);
      const task = g.stack.find((t) => t.t === "alt")!;
      assert.ok(!g.stack.some((t) => t.t === "plot"));
      g.stack = [task];
      assert.deepEqual(g.options(task), [{ kind: "stop" }, { kind: "alt" }]);
      assert.match(describe(g, 0, { kind: "alt" }), a === "tycoon" ? /Edenguard/ : /Blightkin/);
      assert.equal(asks(g, String), "Which ambition?");
      assert.equal(describe(g, 0, { kind: "stop" }), a === "tycoon" ? "Keep Tycoon" : "Keep Empath");
      g.apply({ kind: instead ? "alt" : "stop" });
      while (g.stack.at(-1)!.t !== "plot") g.stack.pop();
      g.apply({ kind: "plot", of: 1 });
      assert.deepEqual([g.plots.map((x) => x.box), g.markers.some((m) => m.box)], [[instead ? tile : a], false]);
    }
  // securing: a marker on Tycoon leaves Edenguard open
  const g = third();
  g.markers[0].box = "tycoon";
  assert.deepEqual(g.boxes(0), ["tyrant", "warlord", "keeper", "empath", "edenguard", "blightkin"]);
  g.laws = g.laws.filter((x) => x !== "F2104");
  assert.ok(!g.boxes(0).includes("blightkin"));
  // scoring: Tycoon scores, and Edenguard's Conspiracy stays facedown
  const scored = (box: "tycoon" | "edenguard", of: number) => {
    const g = third();
    for (let s = 0; s < 24; s++) for (let o = 0; o <= g.E; o++) lift(g, s, o);
    g.buildings = g.buildings.map((bs) => bs.map(() => null));
    g.fresh[TYPE.indexOf("fuel")][1] = 1;
    g.markers[0].box = box;
    g.plots = [{ box: "edenguard", of }];
    const before = g.objective[0];
    g.endChapter();
    return [g.objective[0] - before, g.plots.length];
  };
  assert.deepEqual(
    [scored("edenguard", 1), scored("edenguard", 2), scored("tycoon", 2)],
    [
      [-1, 0],
      [1, 0],
      [-1, 1],
    ],
  );
});

test("Conspirator and Judge: a declared ambition takes a Conspiracy and no marker, scoring counts right, wrong and facedown ones, a Rival's wrong guess advances; Judge Sets Agenda costs second place's Power", () => {
  const third = (fate: string) => {
    const g = start();
    g.era = 3;
    g.fate[0] = fate;
    g.thirdSetup(0);
    return g;
  };
  const g = third("F23");
  assert.deepEqual([g.has(0, "BC17"), g.objective[0]], [true, 9]);
  g.stack = [];
  g.declare(0, "tycoon");
  assert.ok(g.markers.every((m) => !m.box));
  const task = g.stack.find((t) => t.t === "plot")!;
  g.stack = [task];
  g.apply({ kind: "plot", of: 1 });
  // with all 8 Conspiracies out, a Prelude's declare still works for cards like Farseers (card FAQ: "You are still declaring an ambition.")
  const plots = g.plots;
  g.plots = [0, 1, 2, 3].flatMap((of) => [
    { box: "tycoon" as const, of },
    { box: "keeper" as const, of },
  ]);
  g.stack = [];
  g.declare(0, "empath");
  assert.deepEqual([g.stack.some((t) => t.t === "farseers"), g.stack.some((t) => t.t === "plot")], [true, false]);
  g.plots = plots;
  g.plots.push({ box: "tycoon", of: 3 }, { box: "keeper", of: 2 });
  // a Rival guesses
  const lines: string[] = [];
  g.log = (line) => lines.push(line);
  g.stack = [{ t: "foil", seat: 1 }];
  g.apply({ kind: "foil", plot: 2, of: 0 });
  assert.deepEqual([g.objective[0], g.plots.length], [8, 3]);
  g.stack = [{ t: "foil", seat: 1 }];
  g.apply({ kind: "foil", plot: 2, of: 2 });
  assert.equal(g.plots.length, 2);
  assert.deepEqual(
    lines.filter((l) => l.includes("guesses")),
    ["1 guesses wrong", "1 guesses right"],
  );
  g.plots.push({ box: "keeper", of: 2 });
  // a Rival securing a Vox card with a Vox card attached guesses twice
  const [vox, other] = g.courtDeck.filter((c) => c.kind === "vox");
  const clone = g.clone();
  clone.court[0] = { card: vox, agents: clone.court[0].agents.map(() => 0) };
  clone.attachments.push({ under: vox, card: other });
  clone.stack = [];
  clone.take(1, 0, "captives");
  assert.equal(clone.stack.filter((t) => t.t === "foil").length, 2);
  // scoring: seat 1 wins Tycoon, so 1 right, 1 wrong and 1 facedown
  for (const p of g.players) {
    for (const r of p.slots) if (r) g.supply[r]++;
    p.slots = p.slots.map(() => null);
  }
  g.players[1].slots[0] = "fuel";
  g.supply.fuel--;
  g.markers[0].box = "tycoon";
  g.chapter = 1;
  g.endChapter();
  assert.deepEqual([g.objective[0], g.plots], [7, [{ box: "keeper", of: 2 }]]);
  // Conspiracies: a secure refills the Court with the Conspirator's Guild card to place one in a box with no marker
  const [card] = g.players[0].guild;
  const at = g.court.findIndex((c) => c.card.kind === "guild");
  g.court[at].agents[0] = 1;
  g.players[0].agents--;
  g.stack = [];
  g.take(0, at, "captives");
  for (let d = g.decision(); d && g.stack.at(-1)!.t !== "scheme"; d = g.decision()) g.apply(d.options[0]);
  const schemes = g.options(g.stack.at(-1)!)!;
  assert.ok(schemes.some((c) => c.kind === "scheme" && c.box === "tycoon") && !schemes.some((c) => c.kind === "scheme" && g.markers.some((m) => m.box === c.box)));
  g.apply({ kind: "scheme", card: 0, box: "tycoon" });
  g.apply({ kind: "plot", of: 3 });
  assert.deepEqual([g.court[at].card, g.players[0].guild.includes(card), { ...g.plots.at(-1), seen: undefined }], [card, false, { box: "tycoon", of: 3, seen: undefined }]);
  census(g);

  const j = third("F24");
  const edict = fateEdicts(j).find((t) => t.t === "agenda")!;
  j.stack = [edict];
  j.players[0].power = 9;
  const pick = j.options(edict)!.find((c) => c.kind === "agenda" && c.ambition === "empath" && c.marker === 2)!;
  j.apply(pick);
  assert.deepEqual([j.markers[2].box, j.players[0].power], ["empath", 9 - j.markers[2].second]);
});

test("F2402 Vow of Fairness: a raid steals Material or Fuel in the Judge's Captives for 1 key, into the thief's Captives", () => {
  // F2402: "Your Trophies and Captives can be stolen. Their raid cost is 1 key each."
  // F2002 FAQ: "Your resources in your Captives box are still Captives, but they are no longer frozen". Judge 208 ruled where the Material goes
  const g = start();
  g.era = 3;
  g.fate[0] = "F24";
  g.thirdSetup(0);
  const [p, q] = g.players;
  p.lore = [...p.lore, "F2002"];
  [g.keeper, g.vault] = [0, ["material"]];
  g.supply.material--;
  const s = g.fresh.findIndex((row) => row[0] > 0);
  g.fresh[s][1]++;
  q.ships--;
  g.battle = { attacker: 1, defender: 0, system: s, roll: face(""), razed: [], fresh: true, assaults: 0, assault: null };
  g.stack = [{ t: "raid", keys: 1 }];
  const slots = [...q.slots];
  const steal = { kind: "fairness", from: 0, what: "resource", owner: 0, k: VAULT } as const;
  assert.deepEqual(
    g.options(g.stack[0])!.filter((c) => c.kind === "fairness"),
    [steal],
  );
  assert.equal(describe(g, 1, steal), "Take material on the Green Vault from seat 1 ⚷");
  g.apply(steal);
  assert.deepEqual([g.vault, g.cells[1], q.slots, g.frozen(1), g.stack], [[], ["material"], slots, [], [{ t: "raid", keys: 0 }]]);
  // a thief with a Green Vault of their own freezes it
  q.lore = [...q.lore, "F2002"];
  g.cells[0] = ["fuel"];
  g.supply.fuel--;
  g.stack = [{ t: "raid", keys: 1 }];
  g.apply({ kind: "fairness", from: 0, what: "resource", owner: 0, k: CELLS });
  assert.deepEqual([g.cells[0], g.keeper, g.vault], [[], 1, ["fuel"]]);
});

test("BC22 Sworn Guardians: no raid steals Material in the Judge's Captives through Vow of Fairness until the card is stolen", () => {
  // BC22: "Rivals cannot steal your resources and other Guild cards. (In battle they can steal this first and then spend keys.)"
  // F2402: "Your Trophies and Captives can be stolen." 22.4.2: "cannot" is absolute unless a card says "ignore". Judge 210
  const g = start();
  g.era = 3;
  g.fate[0] = "F24";
  g.thirdSetup(0);
  const [p, q] = g.players;
  p.guild = [COURT.find((c) => c.id === "BC22")!];
  g.cells[0] = ["material"];
  g.supply.material--;
  p.captives[1] = 1;
  p.trophies[1][SHIP] = 1;
  const s = g.fresh.findIndex((row) => row[0] > 0);
  g.fresh[s][1]++;
  q.ships--;
  g.battle = { attacker: 1, defender: 0, system: s, roll: face(""), razed: [], fresh: true, assaults: 0, assault: null };
  g.stack = [{ t: "raid", keys: 2 }];
  const fair = () => g.options(g.stack[0])!.flatMap((c) => (c.kind === "fairness" ? [c.what] : []));
  // the Captive agent and the Trophy are neither resources nor Guild cards
  assert.deepEqual(fair(), ["trophy", "captive"]);
  g.apply({ kind: "take", from: 0, card: 0 });
  assert.deepEqual([p.guild, g.courtDeck.at(-1)!.id, g.stack], [[], "BC22", [{ t: "raid", keys: 1 }]]);
  assert.deepEqual(fair(), ["trophy", "captive", "resource"]);
  g.apply({ kind: "fairness", from: 0, what: "resource", owner: 0, k: CELLS });
  assert.deepEqual([g.cells[0], g.cells[1]], [[], ["material"]]);
});

test("F2402 Vow of Fairness", () => {
  // F2402: "Your Trophies and Captives can be stolen. Their raid cost is 1 key each." 7.7.5: "one at a time"
  const g = start();
  g.era = 3;
  g.fate[0] = "F24";
  g.thirdSetup(0);
  const [p, q] = g.players;
  p.trophies[1][SHIP] = 1;
  q.ships--;
  p.trophies[g.B][SHIP] = 1;
  g.blight--;
  p.captives[2] = 1;
  g.players[2].agents--;
  p.guild.push(
    COURT.find((c) => c.id === "BC22")!,
    { ...COURT.find((c) => c.id === "BC14")!, keys: 2 },
  );
  const s = g.fresh.findIndex((row) => row[0] > 0);
  g.fresh[s][1]++;
  q.ships--;
  g.battle = { attacker: 1, defender: 0, system: s, roll: face(""), razed: [], fresh: true, assaults: 0, assault: null };
  g.stack = [{ t: "raid", keys: 3 }];
  assert.equal(g.options(g.stack[0])!.filter((c) => c.kind === "fairness").length, 3);
  const ships = q.ships;
  g.apply({ kind: "fairness", from: 0, what: "captive", owner: 2, k: AGENT });
  g.apply({ kind: "fairness", from: 0, what: "trophy", owner: g.B, k: SHIP });
  g.apply({ kind: "fairness", from: 0, what: "trophy", owner: 1, k: SHIP });
  assert.deepEqual([q.ships, q.trophies[g.B][SHIP], q.captives[2]], [ships + 1, 1, 1]);
});

test("Judge: Vow of Fairness lets a raid take the Judge's Trophies and Captives for 1 key each, and The Arbiter gives pieces to Rivals with empty slots before scoring", () => {
  const g = start();
  g.era = 3;
  g.fate[0] = "F24";
  g.thirdSetup(0);
  const [p, q] = g.players;
  p.trophies[1][SHIP] = 2;
  q.ships -= 2;
  p.trophies[2][CITY] = 1;
  g.players[2].cities--;
  p.captives[1] = 1;
  q.agents--;
  const s = g.fresh.findIndex((row) => row[0] > 0);
  g.fresh[s][1]++;
  q.ships--;
  g.battle = { attacker: 1, defender: 0, system: s, roll: face(""), razed: [], fresh: true, assaults: 0, assault: null };
  g.stack = [{ t: "raid", keys: 2 }];
  const raids = g.options(g.stack[0])!.filter((c) => c.kind === "fairness");
  assert.equal(raids.length, 3);
  const ships = q.ships;
  g.apply({ kind: "fairness", from: 0, what: "trophy", owner: 1, k: SHIP });
  g.apply({ kind: "fairness", from: 0, what: "trophy", owner: 2, k: CITY });
  assert.deepEqual([q.ships, p.trophies[1][SHIP], q.trophies[2][CITY], (g.stack[0] as { keys: number }).keys], [ships + 1, 1, 1, 0]);
  g.battle = null;
  census(g);
  // The Arbiter: Rival 1 has room for 1
  const fill = (o: number, keep: number) =>
    (g.players[o].slots = g.players[o].slots.map((r, i) => {
      if (i < keep && r) g.supply[r]++;
      if (i < keep || r || i >= g.open(g.players[o])) return i < keep ? null : r;
      const x = RESOURCES.find((y) => g.supply[y])!;
      g.supply[x]--;
      return x;
    }));
  fill(1, 1);
  fill(2, 0);
  g.stack = [{ t: "endChapter" }];
  const d = g.decision()!;
  assert.ok(d.seat === 0 && d.options.every((c) => c.kind === "stop" || (c.kind === "bestow" && (c.what !== "resource" || c.to === 1))));
  assert.ok(d.options.some((c) => c.kind === "bestow" && c.what === "trophy" && c.to === 2));
  g.apply({ kind: "bestow", to: 2, what: "captive", owner: 1, k: AGENT });
  g.apply({ kind: "bestow", to: 2, what: "trophy", owner: 1, k: SHIP });
  assert.ok(g.options(g.stack.at(-1)!)?.every((c) => c.kind === "stop" || (c.kind === "bestow" && c.what === "resource" && c.to === 1)) ?? true);
  assert.deepEqual([p.captives[1], g.players[2].captives[1], g.players[2].trophies[1][SHIP]], [0, 1, 1]);
  census(g);
});

test("The Arbiter can't give the Judge's Arsenal, and a Rival's Well of Empathy has room for Psionic past their slots", () => {
  const g = start();
  g.era = 3;
  g.fate[0] = "F24";
  g.thirdSetup(0);
  const p = g.players[0];
  g.hire(0, FATE_CARDS.F1503);
  g.arsenal = 1;
  g.supply.weapon--;
  for (const r of p.slots) if (r) g.supply[r]++;
  p.slots = p.slots.map((_, i) => (i ? null : "psionic"));
  g.supply.psionic--;
  g.grant(1, "F1403");
  g.stack = [{ t: "arbiter", seat: 0, room: [0, 0, 1] }];
  const gifts = (to: number) => g.options(g.stack[0])!.filter((c) => c.kind === "bestow" && c.what === "resource" && c.to === to);
  assert.deepEqual(gifts(1), [{ kind: "bestow", to: 1, what: "resource", owner: 0, k: 0 }]);
  // Rules FAQ on 17.2.1.4: "Can I give away frozen resources or protected Guild cards? No."
  assert.deepEqual(gifts(2), [{ kind: "bestow", to: 2, what: "resource", owner: 0, k: 0 }]);
  assert.equal(describe(g, 0, gifts(1)[0]), "Give psionic to seat 2");
  assert.equal(describe(g, 1, { kind: "bestow", to: 0, what: "resource", owner: 1, k: WELL }), "Give psionic on the Well of Empathy to seat 1");
  const well = g.well;
  g.apply({ kind: "bestow", to: 1, what: "resource", owner: 0, k: 0 });
  // Rules FAQ on 9.3.1: "These cards that "hold" or let you "place" resources on them effectively “have resource slots” reserved only for those resources."
  g.apply({ kind: "stow", card: true });
  assert.deepEqual([p.slots[0], g.well, g.arsenal], [null, well + 1, 1]);
  census(g);
});

test("F2403 The Arbiter: Material in the Judge's Captives goes to a Rival's Captives, whatever their empty slots", () => {
  // F2403 FAQ: "Do resource slots limit the number of Captives or Trophies I can give? A: No, the limit of resource slots refers only to giving resources."
  // F2002 FAQ: "Your resources in your Captives box are still Captives, but they are no longer frozen". Judge 209 ruled it
  const g = start();
  g.era = 3;
  g.fate[0] = "F24";
  g.thirdSetup(0);
  const q = g.players[1];
  g.cells[0] = ["material"];
  g.supply.material--;
  const [slots, tyrant] = [[...q.slots], g.count("tyrant", 1)];
  g.stack = [{ t: "arbiter", seat: 0, room: [0, 0, 0] }];
  const give = { kind: "bestow", to: 1, what: "resource", owner: 0, k: CELLS } as const;
  assert.ok(g.options(g.stack[0])!.some((c) => c.kind === "bestow" && c.to === 1 && c.k === CELLS));
  g.apply(give);
  assert.deepEqual([g.cells[0], g.cells[1], q.slots, g.count("tyrant", 1) - tyrant], [[], ["material"], slots, 1]);
  assert.deepEqual(g.stack, [{ t: "arbiter", seat: 0, room: [0, 0, 0] }]);
});

test("F2403 The Arbiter", () => {
  // Rules FAQ on 17.2.1.4: "Can I give away frozen resources or protected Guild cards? No."
  const g = start();
  g.era = 3;
  g.fate[0] = "F24";
  g.thirdSetup(0);
  g.hire(0, FATE_CARDS.F1503);
  g.arsenal = 2;
  g.supply.weapon -= 2;
  g.stack = [{ t: "arbiter", seat: 0, room: [0, 1, 1] }];
  assert.ok(!g.options(g.stack[0])!.some((c) => c.kind === "bestow" && c.what === "resource" && c.k === ARSENAL));
});

test("Judge's Chosen: the Judge names a Rival after Judge Sets Agenda, who moves the Judge's ships and attacks with them anyone but the Judge, and takes hits on them", () => {
  const g = start();
  g.era = 3;
  g.fate[0] = "F24";
  g.thirdSetup(0);
  g.stack = [{ t: "anoint", seat: 0 }];
  assert.deepEqual(g.options(g.stack[0]), [
    { kind: "anoint", seat: 1 },
    { kind: "anoint", seat: 2 },
  ]);
  g.apply({ kind: "anoint", seat: 1 });
  assert.equal(g.chosen, 1);
  g.regent.fill(false);
  const s = g.fresh.findIndex((row, s) => s < SYSTEMS && row[0] > 0 && !row[1] && !g.damaged[s][1]);
  assert.ok(g.actions(1, ["move"]).some((c) => c.kind === "move" && c.from === s && !c.fresh && c.judged?.[0] === 1));
  assert.ok(!g.actions(2, ["move"]).some((c) => c.kind === "move" && c.from === s && c.judged));
  g.fresh[s][2]++;
  g.players[2].ships--;
  const battles = g.actions(1, ["battle"]).filter((c) => c.kind === "battle" && c.system === s);
  assert.ok(battles.some((c) => c.kind === "battle" && c.defender === 2 && c.judged));
  assert.ok(!battles.some((c) => c.kind === "battle" && c.defender === 0));
  g.battle = { attacker: 1, defender: 2, system: s, roll: face(""), razed: [], fresh: true, assaults: 0, assault: null, judged: true };
  const judge = g.fresh[s][0];
  g.stack = [{ t: "hits", on: "attacker", n: 1 }];
  const hits = g.options(g.stack[0])!;
  assert.ok(hits.some((c) => c.kind === "hit" && c.target === "judged"));
  g.apply({ kind: "hit", target: "judged" });
  assert.equal(g.ships(s, 0), judge);
  assert.equal(g.damaged[s][0], 1);
  g.battle = null;
  assert.ok(g.actions(1, ["repair"]).some((c) => c.kind === "repair" && c.system === s && c.piece === "judged"));
  census(g);
});

test("F2404 Judge's Chosen: the Chosen moves the Judge's Flagship only by picking it", () => {
  const g = start();
  g.era = 3;
  g.fate[0] = "F24";
  g.thirdSetup(0);
  g.chosen = 1;
  g.regent.fill(false);
  const s = g.fresh.findIndex((row, s) => s < SYSTEMS && !isGate(s) && row[0] > 0);
  g.flagship[0] = { system: s, upgrades: Array(6).fill(null), armor: Array(6).fill(null) };
  // "The Judge's Flagship is indeed their Loyal ship": the Flagship and 2 other fresh ships
  g.players[0].ships += g.ships(s, 0) - 2; // the Flagship isn't from the supply
  [g.fresh[s][0], g.damaged[s][0]] = [3, 0];
  const to = g.adj[s][0];
  const moves = g.actions(1, ["move"]).filter((c) => c.kind === "move" && c.from === s && c.to === to && c.judged);
  assert.ok(moves.some((c) => c.kind === "move" && c.judged![0] === 2 && !c.judged![2]));
  assert.ok(moves.some((c) => c.kind === "move" && c.judged![0] === 1 && c.judged![2]));
  assert.ok(!moves.some((c) => c.kind === "move" && c.judged![0] === 3 && !c.judged![2]));
  g.stack = [{ t: "act", seat: 1 }];
  g.hop(1, { kind: "move", from: s, to, fresh: 0, damaged: 0, judged: [2, 0] }, false, 0);
  assert.equal(g.flagship[0]!.system, s);
  assert.deepEqual([g.fresh[s][0], g.fresh[to][0]], [1, 2]);
  g.hop(1, { kind: "move", from: s, to, fresh: 0, damaged: 0, judged: [1, 0, true] }, false, 0);
  assert.equal(g.flagship[0]!.system, to);
  census(g);
});

test("Judge's Chosen as a Regent: moves, attacks with and repairs both the Imperial fleet and the Judge's ships", () => {
  const g = start();
  g.era = 3;
  g.fate[0] = "F24";
  g.thirdSetup(0);
  g.chosen = 1;
  g.regent.fill(false);
  g.regent[1] = true;
  const s = g.fresh.findIndex((row, s) => s < SYSTEMS && row[0] > 0 && !row[2] && !g.damaged[s][2]);
  g.fresh[s][1]++;
  g.players[1].ships--;
  g.fresh[s][g.E]++;
  g.imperial--;
  const moves = g.actions(1, ["move"]).filter((c) => c.kind === "move" && c.from === s && c.fresh === 1);
  assert.ok(moves.some((c) => c.kind === "move" && c.imperial?.[0] === 1 && c.judged?.[0] === 1));
  g.fresh[s][g.B]++;
  g.blight--;
  const battles = g.actions(1, ["battle"]).filter((c) => c.kind === "battle" && c.system === s && c.defender === g.B);
  assert.ok(battles.some((c) => c.kind === "battle" && c.imperial && c.judged));
  assert.ok(battles.some((c) => c.kind === "battle" && !c.imperial && c.judged));
  const base = g.extraDice(1, s);
  g.battle = { attacker: 1, defender: g.B, system: s, roll: face(""), razed: [], fresh: true, assaults: 0, assault: null, imperial: true, judged: true };
  assert.equal(g.extraDice(1, s), base + g.fleet(s) + g.fleet(s, 0));
  g.stack = [{ t: "hits", on: "attacker", n: 2 }];
  const targets = g.options(g.stack[0])!.flatMap((c) => (c.kind === "hit" ? [c.target] : []));
  assert.ok(targets.includes("imperial") && targets.includes("judged"));
  g.apply({ kind: "hit", target: "imperial" });
  g.apply({ kind: "hit", target: "judged" });
  g.battle = null;
  g.stack = [];
  assert.deepEqual([g.damaged[s][g.E], g.damaged[s][0]], [1, 1]);
  assert.ok(g.actions(1, ["repair"]).some((c) => c.kind === "repair" && c.system === s && c.piece === "judged"));
  census(g);
});

test("Survivalist: a Bunker scraps an agent and captures a Rival's, a win pays second place and advances by Captives and Bunkers, a Blight Crisis at a Bunker advances, and Captive Release frees Captives or Outrages", () => {
  const g = start();
  g.era = 3;
  g.fate[0] = "F18";
  g.thirdSetup(0);
  const p = g.players[0];
  assert.deepEqual([g.barred(0, "tyrant", false), g.objective[0]], [true, 18]);
  const s = g.buildings.findIndex((bs, x) => TYPE[x] && bs.some((b) => b?.owner === 0));
  g.turn = { ...g.turn!, seat: 0 };
  const build = g.actions(0, ["build"]).find((c) => c.kind === "bunker" && c.system === s && c.rival === 1)!;
  const agents = [p.agents, g.players[1].agents];
  g.act(0, build, false);
  assert.deepEqual([g.bunkers, p.agents - agents[0], g.players[1].agents - agents[1], p.captives[1]], [[s], -1, -1, 1]);
  assert.ok(!g.actions(0, ["build"]).some((c) => c.kind === "bunker" && c.system === s));
  census(g);
  // Protect Against the Blight
  for (let x = 0; x < 24; x++) lift(g, x, g.B);
  g.damaged[s][g.B] = 1;
  g.blight--;
  g.blights();
  assert.equal(g.objective[0], 17);
  // a Crisis Imperial Protectors cancels doesn't happen
  g.laws.push("F108");
  g.fresh[s][g.E]++;
  g.blights();
  assert.equal(g.objective[0], 17);
  g.laws.pop();
  g.fresh[s][g.E]--;
  // Captive Release
  g.players[1].power = 5;
  p.power = 0;
  const release = fateEdicts(g).find((t) => t.t === "release")!;
  assert.deepEqual(release, { t: "release", seat: 1 });
  for (let o = 0; o <= g.E; o++) lift(g, s, o);
  g.fresh[s][1] = 1;
  g.players[1].ships--;
  g.stack = [release];
  assert.deepEqual(g.options(release), [{ kind: "stop" }, { kind: "release", system: s }]);
  g.apply({ kind: "release", system: s });
  g.apply({ kind: "ransom", yield: false });
  assert.deepEqual([p.outrage, p.captives[1]], [[TYPE[s]], 1]);
  // a win: second place's Power, and min(Captives, Bunkers)
  for (const q of g.players) {
    for (const r of q.slots) if (r) g.supply[r]++;
    q.slots = q.slots.map(() => null);
  }
  p.slots[0] = "relic";
  g.supply.relic--;
  g.markers[0].box = "keeper";
  g.markers[1].box = "tyrant";
  g.chapter = 1;
  g.endChapter();
  assert.deepEqual([p.power, g.objective[0], p.captives[1]], [g.markers[0].second + g.markers[1].second, 15, 1]);
  // a Bunker is harmed like a building, takes 4 hits, and its destroyer scraps a Captive the Survivalist has
  g.battle = { attacker: 1, defender: 0, system: s, roll: face(""), razed: [], fresh: true, assaults: 0, assault: null };
  const hits = { t: "hits" as const, on: "buildings" as const, n: 4 };
  assert.ok(g.options(hits)!.some((c) => c.kind === "hit" && c.target === "bunker"));
  for (let k = 0; k < 3; k++) g.hit(s, 0, "bunker", 1);
  assert.deepEqual([g.bunkers, g.worn], [[s], [3]]);
  const repair = { kind: "repair", system: s, piece: "bunker" } as const;
  assert.ok(g.actions(0, ["repair"]).some((c) => c.kind === "repair" && c.piece === "bunker" && c.system === s));
  g.act(0, repair);
  assert.deepEqual(g.worn, [0]);
  for (let k = 0; k < 3; k++) g.hit(s, 0, "bunker", 1);
  g.hit(s, 0, "bunker", 1);
  // a destroyed Bunker is a Trophy, which counts for Warlord
  assert.deepEqual([g.bunkers, p.captives[1], g.eaten[1], g.wrecks[1], g.count("warlord", 1)], [[], 0, 1, 1, 1]);
  g.battle = null;
  census(g);
});

test("F1804 Tough: one hit on a Bunker does nothing once the battle ends", () => {
  // 15.1.2: "it takes 2 hits to damage or destroy. One hit does nothing."
  const g = start();
  g.era = 3;
  g.fate[0] = "F18";
  g.thirdSetup(0);
  g.bunkers = [1, 2];
  g.worn = [1, 3];
  g.battle = { attacker: 1, defender: 0, system: 1, roll: face(""), razed: [], fresh: true, assaults: 0, assault: null };
  g.stack = [{ t: "lead" }, { t: "fought" }];
  g.decision();
  assert.deepEqual(g.worn, [0, 2]);
});

test("F1804 Bunkers", () => {
  // F1803: "When a Rival destroys a Bunker, they scrap 1 Captive that you have." No color comes first.
  const g = start();
  g.era = 3;
  g.fate[0] = "F18";
  g.thirdSetup(0);
  const p = g.players[0];
  const s = TYPE.findIndex(Boolean);
  g.bunkers = [s];
  g.worn = [3];
  p.captives = [0, 1, 1];
  g.players[1].agents--;
  g.players[2].agents--;
  g.stack = [];
  g.hit(s, 0, "bunker", 1);
  const d = g.decision()!;
  assert.equal(d.seat, 1);
  assert.equal(d.options.length, 2);
  g.apply(d.options.find((c) => c.kind === "eat" && c.of === 2)!);
  assert.deepEqual([p.captives, g.eaten[2]], [[0, 1, 0], 1]);
});

test("Guardian and Naturalist: Green Vault freezes Material and Fuel for Tyrant and Tycoon, a Tycoon declared as Edenguard scores by Material and Fuel planets, and Seed places Blight for the Naturalist's garden", () => {
  const third = (fate: string) => {
    const g = start();
    g.era = 3;
    g.fate[0] = fate;
    g.thirdSetup(0);
    return g;
  };
  const g = third("F20");
  const p = g.players[0];
  assert.deepEqual([p.outrage.slice().sort(), g.barred(0, "tycoon", false), g.objective[0]], [["fuel", "material"], false, 18]);
  census(g);
  g.stack = [];
  g.gain(0, "fuel");
  assert.deepEqual(g.options(g.stack.at(-1)!), [{ kind: "stop" }, { kind: "freeze" }]);
  g.apply({ kind: "freeze" });
  g.stack = [];
  assert.deepEqual([g.vault, g.count("tyrant", p.seat) >= 1, g.count("tycoon", p.seat), [...p.slots, ...p.extra].includes("fuel")], [["fuel"], true, 1, false]);
  census(g);
  // Edenguard
  g.stack = [];
  g.declare(0, "tycoon");
  const task = g.stack.find((t) => t.t === "alt")!;
  g.stack = [task];
  // Ire of the Tycoons: the Guardian declares Tycoon only as Edenguard (card FAQ)
  assert.deepEqual(g.options(task), [{ kind: "alt" }]);
  g.apply({ kind: "alt" });
  // Edenguard has its own box, beside Tycoon's
  const marker = g.markers.findIndex((m) => m.box === "edenguard");
  assert.ok(marker >= 0 && !g.live("tycoon"));
  for (let s = 0; s < 24; s++) for (let o = 0; o <= g.E; o++) lift(g, s, o);
  const land = TYPE.flatMap((r, s) => (r === "material" || r === "fuel" ? [s] : []));
  for (const s of land.slice(0, 2)) {
    g.fresh[s][0] = 1;
    p.ships--;
  }
  const first = g.markers[marker].first;
  const power = p.power;
  g.chapter = 1;
  g.endChapter();
  assert.deepEqual([p.power - power, g.eden, g.objective[0], g.vault], [first + g.bonus(p), [true, 0], 18 - 1 - 2, ["fuel"]]);

  const n = third("F21");
  assert.ok(n.has(0, "F2103"));
  n.court[1].agents[0] = 1;
  n.court[2].agents[0] = 1;
  n.players[0].agents -= 2;
  const seed = { t: "seed" as const, seat: 0, rolled: 0 };
  n.stack = [seed];
  for (const s of [1, 5, 9]) ((n.blight += n.fresh[s][n.B] + n.damaged[s][n.B]), (n.fresh[s][n.B] = n.damaged[s][n.B] = 0));
  const open = n.options(seed)!.flatMap((c) => (c.kind === "seeded" ? [c.system] : []));
  assert.ok(open.every((s) => [0, 1, 2, 4, 5].includes(cluster(s)) && !n.fresh[s][n.B] && !n.damaged[s][n.B]));
  const at = open.find((s) => cluster(s) === 1)!;
  n.apply({ kind: "seeded", system: at });
  // the Naturalist picks which agent returns
  assert.deepEqual(n.options(n.stack.at(-1)!), [
    { kind: "recall", card: 1 },
    { kind: "recall", card: 2 },
  ]);
  n.apply({ kind: "recall", card: 2 });
  assert.deepEqual([n.damaged[at][n.B], n.court[1].agents[0], n.court[2].agents[0]], [1, 1, 0]);
  census(n);
  // Live in the Garden
  for (let o = 0; o <= n.E; o++) (n.restore(o, SHIP, n.fresh[at][o] + n.damaged[at][o]), (n.fresh[at][o] = n.damaged[at][o] = 0));
  [n.fresh[at][n.B], n.damaged[at][n.B]] = [1, 0];
  n.fresh[at][0] = 1;
  n.players[0].ships--;
  n.fresh.forEach((f, s) => s !== at && (f[n.B] = 0));
  n.chapterEnd();
  assert.equal(n.objective[0], 16 - 1);
});

test("Blight Society: the Naturalist moves and repairs Blight they control, scraps an agent once an action for harming Blight, and spends a Psionic to spare their ships from a Blight Crisis", () => {
  const g = start();
  g.era = 3;
  g.fate[0] = "F21";
  g.thirdSetup(0);
  for (let s = 0; s < SYSTEMS; s++) for (let o = 0; o <= g.B; o++) lift(g, s, o);
  const [p, q] = g.players;
  g.fresh[1][0] = 2;
  p.ships -= 2;
  [g.fresh[1][g.B], g.damaged[1][g.B]] = [1, 1];
  g.blight -= 2;
  assert.ok(g.actions(0, ["repair"]).some((c) => c.kind === "repair" && c.system === 1 && c.piece === "blight"));
  assert.ok(!g.actions(1, ["repair"]).some((c) => c.kind === "repair" && c.piece === "blight"));
  g.act(0, { kind: "repair", system: 1, piece: "blight" });
  assert.deepEqual([g.fresh[1][g.B], g.damaged[1][g.B]], [2, 0]);
  const drifts = g.actions(0, ["move"]).filter((c) => c.kind === "drift");
  assert.deepEqual([...new Set(drifts.map((c) => c.kind === "drift" && c.to))].sort(), [...g.adj[1]].sort());
  g.act(0, { kind: "drift", from: 1, to: 2, fresh: 1, damaged: 0 });
  assert.deepEqual([g.fresh[1][g.B], g.fresh[2][g.B]], [1, 1]);
  const agents = p.agents;
  g.hit(1, g.B, "fresh", 0);
  g.hit(1, g.B, "damaged", 0);
  assert.deepEqual([p.agents, g.eaten[0]], [agents - 1, 1]);
  census(g);
  // a Blight Crisis spares system 1, where the Naturalist has ships, and not system 5
  g.fresh[1][g.B] = 1;
  g.blight--;
  g.fresh[5][1] = 1;
  q.ships--;
  g.fresh[5][g.B] = 1;
  g.blight--;
  if (p.slots[0]) g.supply[p.slots[0]]++;
  p.slots[0] = "psionic";
  g.supply.psionic--;
  for (const c of g.court.filter((c) => c.card.kind === "vox")) (g.courtDiscard.push(c.card), g.court.splice(g.court.indexOf(c), 1), c.agents.forEach((k, o) => (g.players[o].agents += k)));
  g.stack = [{ t: "crises", seat: 0, rolled: true }];
  const d = g.decision()!;
  assert.deepEqual([d.seat, kinds(d.options)], [0, ["stop", "society"]]);
  g.apply({ kind: "society", slot: 0 });
  g.decision();
  assert.deepEqual([g.fresh[1][0], g.ships(5, 1), p.slots[0], g.spared], [2, 0, null, null]);
  census(g);
});

test("Pirate's grand ambition: a Rival's agent on a True Rumor at the Haven is a Rival piece there", () => {
  const g = start();
  g.era = 3;
  g.fate[0] = "F12";
  g.grant(0, "F1202");
  g.hoard.push("fuel", "fuel");
  g.supply.fuel -= 2;
  const s = 2;
  for (let o = 0; o < g.fresh[s].length; o++) lift(g, s, o);
  g.fresh[s][0] = 1;
  g.players[0].ships--;
  g.haven = s;
  g.rumors = [{ system: s, says: "cluster", up: false, agents: [0, 1, 0] }];
  assert.deepEqual(g.grand(0), [false, true]);
});

test("Blight Hunger takes only the pieces a Blight Crisis destroys", () => {
  const g = start();
  g.grant(0, "F1313");
  for (let s = 0; s < 4; s++) for (let o = 0; o <= g.B; o++) lift(g, s, o);
  g.fresh[1][1] = 2;
  g.players[1].ships -= 2;
  g.damaged[1][g.B] = 1;
  g.blight--;
  g.battle = { attacker: 1, defender: g.B, system: 1, roll: face(""), razed: [], fresh: true, assaults: 0, assault: null };
  g.hit(1, 1, "fresh", g.B);
  g.hit(1, 1, "damaged", g.B);
  assert.equal(g.hunger[1], undefined);
  g.battle = null;
  g.fresh[1][g.B] = 1;
  g.blight--;
  g.blights(0);
  assert.deepEqual(g.hunger[1], [1, 0, 0, 0]);
  census(g);
});

test("Planet-Eater Loose: a die for every agent here, and a failed roll leaves the card and all its agents", () => {
  const g = start();
  g.court.push({ card: FATE_CARDS.F1111, agents: [1, 1, 0] });
  g.issued++;
  g.players[0].agents--;
  g.players[1].agents--;
  const [i, len, power] = [g.court.length - 1, g.court.length, g.players[0].power];
  g.rng = () => 0.99;
  g.take(0, i, "captives");
  assert.deepEqual([g.court.length, g.court[i].card.id, g.court[i].agents, g.players[0].captives[1]], [len, "F1111", [1, 1, 0], 0]);
  g.court[i].agents = [2, 1, 0];
  g.players[0].agents--;
  g.rng = () => 0;
  g.take(0, i, "captives");
  assert.deepEqual([g.court.some((c) => c.card.id === "F1111"), g.players[0].captives[1], g.players[0].power], [false, 1, power + 3]);
});

test("Summits: a proposal can't spend a player's last agent twice, as a Favor and on a delegate", () => {
  const g = start();
  g.players[0].agents = 1;
  g.court[0].agents[1] = 1;
  const asks = () => g.options({ t: "ask", seat: 0, to: 1, give: { a: "favor" } })!.filter((c) => c.kind === "ask" && c.deal?.a === "delegate");
  assert.equal(asks().length, 0);
  g.players[0].agents = 2;
  assert.equal(asks().length, 1);
});

// 17.2.2: "You may agree with any players to simultaneously take any number of Negotiation actions that can be resolved immediately."
const summit = (g: Campaign) => {
  g.stack = [{ t: "talks", seat: 0, passes: 0, made: [0, 0, 0] }];
  const take = (c: Choice) => {
    const i = g.decision()!.options.findIndex((o) => JSON.stringify(o) === JSON.stringify(c));
    assert.ok(i >= 0, `offered ${JSON.stringify(c)}`);
    g.apply(g.decision()!.options[i]);
  };
  const adds = (give: boolean) => g.decision()!.options.flatMap((c) => (c.kind === "add" && c.give === give ? [c.deal] : []));
  return { take, adds };
};

test("prompts say how many proposals are left, who pays an Imperial Demand, and that a second Event gives no actions", () => {
  const g = start();
  const who = (s: number) => ["me", "Bo", "Cy"][s];
  g.stack = [{ t: "talks", seat: 0, passes: 0, made: [2, 0, 0] }];
  assert.equal(asks(g, who), "Summit: 1 proposal left");
  g.stack = [{ t: "demand", seat: 0, from: 1 }];
  assert.equal(asks(g, who), "Imperial Demand: Bo pays");
  const event: Choice = { kind: "event", card: { suit: "administration", number: -1, pips: 0, event: true } };
  assert.equal(describe(g, 0, event), "Play an event card");
  g.events = 1;
  assert.equal(describe(g, 0, event), "Play an event card, for no actions");
});

test("Summits: a proposal can have several actions from each side, and all of them resolve or none", () => {
  for (const accept of [true, false]) {
    const g = start();
    const [p, q] = g.players;
    p.slots = ["fuel", "relic", null, null, null, null];
    q.slots = ["weapon", "psionic", null, null, null, null];
    const { take } = summit(g);
    take({ kind: "offer", to: 1, deal: { a: "resource", slot: 0 } });
    take({ kind: "add", give: true, deal: { a: "favor" } });
    take({ kind: "add", give: true, deal: { a: "favor" } });
    take({ kind: "add", give: false, deal: { a: "resource", slot: 1 } });
    const who = (s: number) => ["me", "Bo", "Cy"][s];
    assert.equal(asks(g, who), "Proposal to Bo: give fuel and a Favor ×2, get psionic");
    take({ kind: "ask", deal: { a: "resource", slot: 0 } });
    assert.equal(g.decision()!.seat, 1);
    assert.equal(describe(g, 1, { kind: "answer", accept: true }, who), "Accept: me gives fuel and a Favor ×2 and gets psionic and weapon");
    g.apply({ kind: "answer", accept });
    assert.deepEqual(
      [[...p.slots, ...p.extra].filter(Boolean).sort(), [...q.slots, ...q.extra].filter(Boolean).sort(), g.favors[1][0]],
      accept ? [["psionic", "relic", "weapon"], ["fuel"], 2] : [["fuel", "relic"], ["psionic", "weapon"], 0],
    );
    const talks = g.stack.find((t) => t.t === "talks") as { refused?: string[]; made: number[] };
    assert.deepEqual([talks.made, talks.refused?.length], [[1, 0, 0], accept ? undefined : 1]);
  }
});

test("Summits: a proposal can't use a piece twice, or one it brings", () => {
  const g = start();
  const [p, q] = g.players;
  [p.agents, p.slots, q.slots] = [2, ["fuel", null, null, null, null, null], [null, null, null, null, null, null]];
  p.captives[2] = 1;
  const { take, adds } = summit(g);
  const has = (give: boolean, deal: Deal) => adds(give).some((d) => JSON.stringify(d) === JSON.stringify(deal));
  take({ kind: "offer", to: 1, deal: { a: "resource", slot: 0 } });
  assert.ok(!adds(true).some((d) => d.a === "resource"));
  assert.ok(!adds(false).some((d) => d.a === "resource"), "the fuel isn't Bo's to give back");
  take({ kind: "add", give: true, deal: { a: "captive", of: 2 } });
  assert.ok(!has(true, { a: "captive", of: 2 }));
  take({ kind: "add", give: true, deal: { a: "favor" } });
  assert.ok(has(true, { a: "favor" }));
  take({ kind: "add", give: true, deal: { a: "favor" } });
  assert.ok(!has(true, { a: "favor" }), "no agents left");
});

test("Summits: a proposal of several Cedes keeps the last ship on the map", () => {
  const g = start();
  for (let s = 0; s < SYSTEMS; s++) lift(g, s, 0);
  g.fresh[1][0] = 3;
  g.players[0].ships -= 3;
  const { take, adds } = summit(g);
  const cede: Deal = { a: "cede", system: 1, piece: "fresh" };
  take({ kind: "offer", to: 1, deal: cede });
  take({ kind: "add", give: true, deal: cede });
  assert.ok(!adds(true).some((d) => d.a === "cede" && d.piece === "fresh"));
  take({ kind: "ask", deal: null });
  g.apply({ kind: "answer", accept: true });
  assert.equal(g.fresh[1][0], 1);
  census(g);
});

test("Summits: Guild cards and League resources in one proposal go by where they were before it", () => {
  const g = start("F3");
  g.laws.push("F414");
  const [p, q] = g.players;
  const league = p.guild.find((c) => c.id === "F302")!;
  const [a, b] = g.courtDeck.filter((c) => c.kind === "guild");
  g.courtDeck = g.courtDeck.filter((c) => c !== a && c !== b);
  p.guild = [a, league, b];
  g.league = ["relic", "fuel", "relic"];
  p.slots = p.slots.map(() => null);
  q.slots = q.slots.map(() => null);
  const { take } = summit(g);
  take({ kind: "offer", to: 1, deal: { a: "guild", card: 0 } });
  take({ kind: "add", give: true, deal: { a: "league", k: 0 } });
  take({ kind: "add", give: true, deal: { a: "league", k: 2 } });
  take({ kind: "add", give: true, deal: { a: "guild", card: 2 } });
  take({ kind: "ask", deal: null });
  g.apply({ kind: "answer", accept: true });
  assert.deepEqual([p.guild, g.league], [[league], ["fuel"]]);
  assert.ok(q.guild.includes(a) && q.guild.includes(b));
  assert.deepEqual([...q.slots, ...q.extra].filter(Boolean), ["relic", "relic"]);
});

test("Summits: a swap between full slots discards nothing", () => {
  const g = start();
  const [p, q] = g.players;
  const full = (r: Resource) => Array.from({ length: 6 }, (_, i) => (i < g.open(q) ? r : null));
  q.slots = full("material");
  p.slots = ["fuel", "relic", null, null, null, null];
  const { take } = summit(g);
  take({ kind: "offer", to: 1, deal: { a: "resource", slot: 0 } });
  take({ kind: "add", give: true, deal: { a: "resource", slot: 1 } });
  take({ kind: "add", give: false, deal: { a: "resource", slot: 0 } });
  take({ kind: "ask", deal: { a: "resource", slot: 1 } });
  g.apply({ kind: "answer", accept: true });
  assert.deepEqual(q.extra, []);
  for (let d = g.decision()!; d.seat !== 0 || g.stack.at(-1)!.t !== "talks"; d = g.decision()!) {
    if (g.stack.at(-1)!.t === "talks") break;
    assert.notEqual(d.options[0].kind, "discard");
    g.apply(d.options[0]);
  }
});

test("Summits: every Monopoly holder a proposal's parts need consents to all of it", () => {
  const g = start();
  g.players[0].slots = ["fuel", "relic", null, null, null, null];
  g.monopolies[RESOURCES.indexOf("relic")] = 2;
  const { take } = summit(g);
  take({ kind: "offer", to: 1, deal: { a: "resource", slot: 0 } });
  take({ kind: "add", give: true, deal: { a: "resource", slot: 1 } });
  take({ kind: "ask", deal: null });
  g.apply({ kind: "answer", accept: true });
  assert.deepEqual([g.stack.at(-1)!.t, g.decision()!.seat], ["consent", 2]);
  assert.match(describe(g, 2, { kind: "answer", accept: true }), /gives fuel and relic to/);
  g.apply({ kind: "answer", accept: true });
  assert.deepEqual(g.players[0].slots.filter(Boolean), []);
});

test("Rebuke of the Empaths discards Psionic Outrage from the Well of Empathy too", () => {
  const g = start();
  const p = g.players[0];
  g.laws.push("F1412");
  g.grant(0, "F1403");
  g.well = 2;
  g.supply.psionic -= 2;
  p.outrage.push("psionic");
  g.markers[0].box = "empath";
  g.stack = [{ t: "edict", id: "F1412" }];
  g.decision();
  assert.equal(g.well, 0);
  census(g);
});

test("F1412 Rebuke of the Empaths: with too few Psionic, the player with initiative chooses who gains one", () => {
  const g = start();
  g.laws.push("F1412");
  g.markers[0].box = "empath";
  for (const p of g.players) p.slots = p.slots.map(() => null);
  g.supply.psionic = 2;
  g.initiative = 1;
  g.stack = [{ t: "edict", id: "F1412" }];
  // the card's FAQ: "The player with initiative chooses who gains Psionic."
  let d = g.decision()!;
  assert.equal(d.seat, 1);
  assert.deepEqual(
    d.options,
    [1, 2, 0].map((to) => ({ kind: "rebuke", to })),
  );
  assert.equal(describe(g, 1, d.options[1]), "Give a Psionic to seat 3");
  g.apply({ kind: "rebuke", to: 2 });
  d = g.decision()!;
  assert.deepEqual(
    d.options,
    [1, 0].map((to) => ({ kind: "rebuke", to })),
  );
  g.apply({ kind: "rebuke", to: 0 });
  g.decision();
  assert.deepEqual(
    g.players.map((p) => p.slots.includes("psionic")),
    [true, false, true],
  );
  assert.equal(g.supply.psionic, 0);
});

test("Blight Society: destroying Blight with Blight Looms or Harvest scraps an agent, and so does damaging it with Spawn", () => {
  // "Once per action, if you damage or destroy Blight, scrap 1 Loyal agent from your supply."
  const scraps = (does: (g: Campaign) => void) => {
    const g = start();
    g.grant(0, "F2102");
    for (let s = 0; s < SYSTEMS; s++) lift(g, s, g.B);
    [g.fresh[1][g.B], g.damaged[1][g.B], g.damaged[2][g.B]] = [1, 1, 1];
    g.blight -= 3;
    const { agents } = g.players[0];
    does(g);
    return [agents - g.players[0].agents, g.eaten[0]];
  };
  const looms = (g: Campaign) => {
    g.stack = [{ t: "looms", seat: 0 }];
    g.apply({ kind: "purge", cluster: 0 });
  };
  assert.deepEqual(scraps(looms), [1, 1]);
  assert.deepEqual(
    scraps((g) => g.act(0, { kind: "harvest", system: 1, as: TYPE[1]! }, false)),
    [1, 1],
  );
  assert.deepEqual(
    scraps((g) => g.act(0, { kind: "spawn", system: 1 }, false)),
    [1, 1],
  );
});

test("Mass Uprising: its Crisis destroys every damaged ship, and no Blight", () => {
  const g = start();
  for (let s = 0; s < SYSTEMS; s++) for (let o = 0; o <= g.B; o++) lift(g, s, o);
  [g.damaged[1][0], g.damaged[1][g.E], g.damaged[1][g.B]] = [1, 1, 1];
  g.players[0].ships--;
  g.imperial--;
  g.blight--;
  const card = COURT.find((c) => c.id === "BC26")!;
  g.court.push({ card, agents: [0, 0, 0] });
  g.crisis(card);
  assert.deepEqual([g.damaged[1][0], g.damaged[1][g.E], g.damaged[1][g.B]], [0, 0, 1]);
});

test("Blight Society spends a Psionic from the Well of Empathy too", () => {
  const g = start();
  const p = g.players[0];
  for (const r of p.slots) if (r) g.supply[r]++;
  p.slots = p.slots.map(() => null);
  g.grant(0, "F2102");
  g.grant(0, "F1403");
  g.well = 1;
  g.supply.psionic--;
  g.stack = [{ t: "crises", seat: 0, rolled: true }];
  const d = g.decision()!;
  assert.deepEqual([d.seat, d.options], [0, [{ kind: "stop" }, { kind: "society", slot: WELL }]]);
  g.apply({ kind: "society", slot: WELL });
  assert.deepEqual([g.well, g.spared], [0, 0]);
});

test("Breaking Gates: the Gate Wraith picks which of the starports that allowed the Catapult to destroy", () => {
  const g = start();
  g.era = 3;
  g.fate[0] = "F22";
  g.thirdSetup(0);
  for (let s = 0; s < SYSTEMS; s++) for (let o = 0; o <= g.B; o++) lift(g, s, o);
  const p = g.players[0];
  g.buildings[1] = [
    { owner: 0, kind: "starport", damaged: false },
    { owner: g.F, kind: "starport", damaged: false },
  ];
  p.starports--;
  g.freeStarports--;
  g.fresh[1][0] = 3;
  p.ships -= 3;
  g.apply({ kind: "move", from: 1, to: 0, fresh: 3, damaged: 0 });
  const d = g.decision()!;
  assert.deepEqual(d.options, [
    { kind: "break", slot: 0 },
    { kind: "break", slot: 1 },
  ]);
  g.apply({ kind: "break", slot: 1 });
  assert.deepEqual(g.buildings[1], [{ owner: 0, kind: "starport", damaged: false }, null]);
  census(g);
});

test("F2203 Breaking Gates & Placing Passages", () => {
  // F2203: "Return the building you used to Catapult—the starport on the map, or your Flagship's Slipstream Drive Upgrade and its Armor"
  const g = start();
  g.era = 3;
  g.fate[0] = "F22";
  g.thirdSetup(0);
  for (let s = 0; s < SYSTEMS; s++) for (let o = 0; o <= g.B; o++) lift(g, s, o);
  g.buildings = g.buildings.map((bs) => bs.map((b) => (b?.owner === 0 && b.kind === "starport" ? (g.restore(0, STARPORT), null) : b)));
  g.buildings[1] = g.buildings[1].map((b, i) => (i ? b : { owner: 1, kind: "starport", damaged: false }));
  g.players[1].starports--;
  g.fresh[1][0] = 3;
  g.players[0].ships -= 3;
  const ports = g.players[1].starports;
  g.apply({ kind: "move", from: 1, to: 0, fresh: 3, damaged: 0 });
  assert.deepEqual([g.passages.includes(0), g.fresh[TWISTED][0], g.buildings[1][0], g.players[1].starports, g.players[0].trophies[1][STARPORT]], [true, 3, null, ports + 1, 0]);
});

test("War: the First Regent picks who gets the Weapons when they run short", () => {
  // campaign rulebook of April 2024, p. 21, on the Imperial Action the First Regent takes: "In War, if there aren't enough Weapons to give out, you choose which Regents get them."
  const g = start();
  g.regent = [true, true, true];
  g.govern = ["war", ...g.govern.filter((x) => x !== "war")];
  g.supply.weapon = 1;
  g.trust = [];
  g.initiative = 1;
  g.stack = [{ t: "imperial", seat: 0 }];
  g.auto(g.stack.at(-1)!);
  assert.deepEqual([g.stack.at(-1)!.t, (g.stack.at(-1) as { seat: number }).seat], ["arms", 0]);
});

test("War: a Weapon one Regent discards isn't the next one's", () => {
  // Campaign Kit One's War: "Each Regent gains 1 Weapon. If the supply is empty, they gain it from the Imperial Trust"
  const g = start();
  g.regent = [true, true, true];
  g.govern = ["war", ...g.govern.filter((x) => x !== "war")];
  g.supply.weapon = 1;
  g.trust = ["weapon"];
  g.players[1].slots = g.players[1].slots.map((_, i) => (i < g.open(g.players[1]) ? "relic" : null));
  g.stack = [{ t: "imperial", seat: 0 }];
  g.auto(g.stack.at(-1)!);
  g.apply({ kind: "anoint", seat: 1 });
  g.apply({ kind: "anoint", seat: 2 });
  assert.deepEqual(g.trust, []);
  for (let d = g.decision(); d?.options.some((c) => c.kind === "discard"); d = g.decision()) g.apply(d.options.find((c) => c.kind === "discard" && c.resource === "weapon") ?? d.options[0]);
  assert.deepEqual([g.supply.weapon, g.trust.length], [1, 0]);
  assert.ok(!g.stack.some((t) => t.t === "arms"));
});

test("L03 Sprinter Drives follows a gate the ships broke", () => {
  // F2203: "The ships end their Catapult move." L03: "Resolve this after all Catapult moves"
  const g = start();
  g.era = 3;
  g.fate[0] = "F22";
  g.thirdSetup(0);
  for (let s = 0; s < SYSTEMS; s++) for (let o = 0; o <= g.B; o++) lift(g, s, o);
  const p = g.players[0];
  p.lore.push("L03");
  g.buildings[1] = [
    { owner: 0, kind: "starport", damaged: false },
    { owner: g.F, kind: "starport", damaged: false },
  ];
  p.starports--;
  g.freeStarports--;
  g.fresh[1][0] = 3;
  p.ships -= 3;
  g.apply({ kind: "move", from: 1, to: 0, fresh: 3, damaged: 0 });
  g.apply({ kind: "break", slot: 1 });
  const onward = g.decision()!.options.filter((c) => c.kind === "move" && c.from === TWISTED);
  assert.ok(onward.some((c) => c.kind === "move" && c.fresh === 3));
  g.apply(onward.find((c) => c.kind === "move" && c.fresh === 3)!);
  assert.equal(g.stack.at(-1)!.t, "act");
});

test("L03 Sprinter Drives waits for the Witnesses that went through a broken gate", () => {
  // F1402: "When you Catapult move ships, you may move Witnesses along with them". L03: "Resolve this after all Catapult moves"
  const g = start();
  g.era = 3;
  g.fate[0] = "F22";
  g.thirdSetup(0);
  for (let s = 0; s < SYSTEMS; s++) for (let o = 0; o <= g.B; o++) lift(g, s, o);
  g.players[0].lore.push("L03", "F1402");
  g.buildings[1] = [{ owner: 0, kind: "starport", damaged: false }, null];
  g.fresh[1][0] = 2;
  g.witnesses = [1];
  g.apply({ kind: "move", from: 1, to: 0, fresh: 2, damaged: 0 });
  assert.ok(g.decision()!.options.some((c) => c.kind === "tag"));
  g.apply(g.decision()!.options.find((c) => c.kind === "tag" && c.k)!);
  assert.deepEqual(g.witnesses, [TWISTED]);
  assert.equal(g.decision() && g.stack.at(-1)!.t, "sprint");
});

test("L03 Sprinter Drives follows a Seeker's Catapult and a Slipstream Drive's", () => {
  // L03: "When you move fresh Loyal ships but not with Sprinter Drives, you may move any of them one more time"
  for (const how of ["seeker", "slipstream"]) {
    const g = start();
    const [from, to] = [5, 4].map((s) => s + 4 * ([0, 1, 2, 3, 4].find((c) => !g.blocked[4 * (c + 1)])! as number));
    for (const s of [from, to]) for (let o = 0; o <= g.B; o++) lift(g, s, o);
    g.players[0].lore.push("L03");
    g.fresh[from][0] = 3;
    g.players[0].ships -= 3;
    g.turn!.prelude = true;
    if (how === "seeker") {
      g.golems = [{ kind: 2, system: null, seat: 0, slot: 0, awake: true }];
      g.stack.push({ t: "golemAct", seat: 0, golem: 0 });
      g.apply(g.decision()!.options.find((c) => c.kind === "move" && c.from === from && c.to === to && c.fresh === 2)!);
    } else {
      g.flagship[0] = { system: from, upgrades: Array(6).fill({ owner: 0, kind: "starport", damaged: false }), armor: Array(6).fill(null) };
      g.apply(g.preludes(0).find((c) => c.kind === "slipstream" && c.to === to && c.fresh === 2 && !c.flagship)!);
    }
    if (g.stack.at(-1)!.t === "catapult") g.apply({ kind: "stop" });
    const onward = g.decision()!.options.filter((c) => c.kind === "move");
    assert.ok(g.stack.at(-1)!.t === "sprint" && onward.some((c) => c.kind === "move" && c.from === to && c.fresh === 2), how);
    g.apply(onward[0]);
    assert.notEqual(g.stack.at(-1)!.t, "sprint");
  }
});

test("L03 Sprinter Drives follows each of Passage Storms' moves", () => {
  // F2206 FAQ: "When you secure Passage Storms and take moves, do you reroll the event die?" "No, you only reroll the die when you use the normal movement rule"
  const g = start();
  g.era = 3;
  g.fate[0] = "F22";
  g.thirdSetup(0);
  lift(g, TWISTED, 0);
  g.players[0].lore.push("L03");
  g.fresh[TWISTED][0] = 4;
  g.players[0].ships -= 3;
  g.flagship[0] = { system: TWISTED, upgrades: Array(6).fill(null), armor: Array(6).fill(null) };
  g.stack = [{ t: "storm", seat: 0 }];
  const symbol = g.rolled.symbol;
  for (const left of [2, 0]) {
    const c = g.decision()!.options.find((c) => c.kind === "move" && c.from === TWISTED && c.fresh === 2 && !c.damaged && !!c.flagship === !left)! as Of<"move">;
    g.apply(c);
    assert.deepEqual([g.stack.at(-1)!.t, g.fresh[TWISTED][0], g.rolled.symbol], ["sprint", left, symbol]);
    const onward = g.decision()!.options.filter((x) => x.kind === "move");
    assert.ok(onward.every((x) => x.from === c.to));
    assert.equal(
      onward.some((x) => x.flagship),
      !left,
    );
    g.apply(onward[0]);
    assert.ok(g.stack.every((t) => t.t !== "sprint"));
  }
});

test("F115 Navy Reprisal", () => {
  // Terror Strike FAQ: securing "triggers the Crisis itself, which means you are not harming anyone". 13.4: harm is "choosing as defender in battle, damaging, destroying, or hitting"
  const g = start();
  const c = 1;
  g.peace = [0, 1, 2, 3, 4, 5].map((i) => i === c);
  g.fresh[4 * c + 1][g.E] = 1;
  g.fresh[4 * c + 1][2] = 1;
  g.regent[2] = false;
  const p = g.players[0];
  p.slots = p.slots.map((_, i) => (i ? null : "weapon"));
  g.stack = [{ t: "reprisal", seat: 0, card: FATE_CARDS.F115 }];
  g.apply({ kind: "reprisal", cluster: c, imperial: false });
  assert.deepEqual([p.slots[0], g.peace[c], g.damaged[4 * c + 1][2]], ["weapon", true, 1]);
  g.stack = [{ t: "reprisal", seat: 0, card: FATE_CARDS.F115 }];
  g.apply({ kind: "reprisal", cluster: c, imperial: true });
  assert.deepEqual([p.slots[0], g.peace[c]], [null, false]);
});

test("R92.d Passages & The Twisted Passage", () => {
  // F2206 FAQ: "you only reroll the die when you use the normal movement rule defined on Passages & The Twisted Passage."
  const g = start();
  g.era = 3;
  g.fate[0] = "F22";
  g.thirdSetup(0);
  for (let s = 0; s < SYSTEMS; s++) for (let o = 0; o <= g.B; o++) lift(g, s, o);
  g.fresh[TWISTED][1] = 2;
  g.players[1].ships -= 2;
  let twirls = 0;
  const twirl = g.twirl.bind(g);
  g.twirl = () => (twirls++, twirl());
  const to = g.adj[TWISTED][0];
  g.turn = { ...g.turn!, seat: 1 };
  g.act(1, { kind: "move", from: TWISTED, to, fresh: 1, damaged: 0 });
  for (let d = g.decision(); d?.options.some((c) => c.kind === "stop"); d = g.decision()) g.apply({ kind: "stop" });
  assert.equal(twirls, 1);
  g.hit(TWISTED, 1, "fresh", 0);
  g.hit(TWISTED, 1, "damaged", 0);
  assert.equal(twirls, 1);
});

test("R114.a Breaking Gates & Placing Passages", () => {
  // 20.3.4.3: "Once per turn, in your Prelude, you may Catapult move". F2203: "Return the building you used to Catapult"
  const g = start();
  g.era = 3;
  g.fate[0] = "F22";
  g.thirdSetup(0);
  for (let s = 0; s < SYSTEMS; s++) for (let o = 0; o <= g.B; o++) lift(g, s, o);
  const p = g.players[0];
  g.buildings[1] = g.buildings[1].map((b, i) => (i ? b : { owner: 0, kind: "starport", damaged: false }));
  p.starports--;
  g.fresh[1][0] = 3;
  p.ships -= 3;
  g.flagship[0] = { system: 1, upgrades: [{ kind: "starport", damaged: false }, null, null, null, null, null], armor: Array(6).fill(null) };
  p.starports--;
  g.fresh[1][0]++;
  g.apply({ kind: "move", from: 1, to: 0, fresh: 3, damaged: 0 });
  assert.deepEqual([g.buildings[1][0], g.flagship[0].upgrades[0]], [null, { kind: "starport", damaged: false }]);
});

test("Gate Wraith: a Catapult from a planet into its gate places a Passage and breaks the starport, the Twisted Passage leads to the event die's planets, The Dead Live returns destroyed ships there, and Passage Storms hits them", () => {
  const g = start();
  g.era = 3;
  g.fate[0] = "F22";
  g.thirdSetup(0);
  assert.deepEqual([g.objective[0], g.fresh.length, g.knows(0, "F2202")], [21, SYSTEMS + 1, true]);
  const p = g.players[0];
  for (let s = 0; s < SYSTEMS; s++) for (let o = 0; o <= g.B; o++) lift(g, s, o);
  // the designer on GitHub (buriedgiantstudios/cards#9): "Place any ships and tokens in that gate into the map center."
  g.fresh[4][1] = 2;
  g.players[1].ships -= 2;
  g.stack.push({ t: "passage", seat: 0 });
  assert.ok(g.options(g.stack.at(-1)!)!.some((c) => c.kind === "passage" && c.system === 4));
  g.apply({ kind: "passage", system: 4 });
  assert.deepEqual([g.passages, g.fresh[TWISTED][1], g.fresh[4][1], g.adj[4], g.adj[5].includes(TWISTED), g.adj[5].includes(4)], [[4], 2, 0, [], true, false]);
  // Breaking Gates: 1.1 into 1.0
  g.buildings[1] = g.buildings[1].map((b, i) => (i ? b : { owner: 0, kind: "starport", damaged: false }));
  p.starports--;
  g.fresh[1][0] = 3;
  p.ships -= 3;
  g.rng = () => 0.5;
  g.twirl();
  g.apply({ kind: "move", from: 1, to: 0, fresh: 3, damaged: 0 });
  assert.deepEqual([g.passages, g.fresh[TWISTED][0], g.buildings[1][0], g.twist], [[4, 0], 3, null, 2]);
  // F2203 ends the Catapult there. A later move leaves for a ☾ planet, and the die rerolls
  assert.ok(!g.stack.some((t) => t.t === "catapult"));
  const on = g
    .actions(0, ["move"])
    .filter((c) => c.kind === "move" && c.from === TWISTED)
    .flatMap((c) => (c.kind === "move" ? [c.to] : []));
  assert.ok(on.length > 0 && on.every((s) => s % 4 === 2));
  g.rng = () => 0;
  g.apply({ kind: "move", from: TWISTED, to: on[0], fresh: 1, damaged: 0 });
  assert.deepEqual([g.fresh[on[0]][0], g.fresh[TWISTED][0], g.twist], [1, 2, 1]);
  census(g);
  // Collapse the Gates of the Reach, and Control the Twisted Passage: 2 ships tie the Rival's 2
  g.won(0, "tycoon", 0);
  assert.equal(g.objective[0], 21 - 2);
  g.fresh[TWISTED][0]++;
  p.ships--;
  // The Dead Live
  p.trophies[1][SHIP] = 2;
  g.players[1].ships -= 2;
  g.perish(1, 1);
  g.players[1].ships--;
  g.chapter = 1;
  g.endChapter();
  assert.deepEqual([g.objective[0], g.fresh[TWISTED][1], p.trophies[1][SHIP], g.dead], [21 - 2 - 2, 5, 0, []]);
  census(g);
  // Passage Storms
  g.court[0] = { card: FATE_CARDS.F2206, agents: [0, 0, 0] };
  g.damaged[TWISTED][1] = 1;
  g.fresh[TWISTED][1]--;
  g.crisis(FATE_CARDS.F2206);
  assert.deepEqual([g.fresh[TWISTED][1], g.damaged[TWISTED][1], g.dead[1], g.fresh[TWISTED][0], g.damaged[TWISTED][0], g.courtDeck[1].id], [0, 4, 1, 0, 3, "F2206"]);
  g.stack = [{ t: "storm", seat: 0 }];
  const out = g.options(g.stack[0])!;
  assert.ok(out.some((c) => c.kind === "move" && c.from === TWISTED && !g.blocked[c.to] && c.to % 4 === 3 && c.damaged === 2));
  // Blight in the Twisted Passage: only it can be attacked there, and it has a Blight Crisis
  g.infest(TWISTED, 1, false);
  const battles = g.actions(0, ["battle"]).filter((c) => c.kind === "battle" && c.system === TWISTED);
  assert.ok(battles.length && battles.every((c) => c.kind === "battle" && c.defender === g.B));
  g.blights();
  assert.deepEqual([g.damaged[TWISTED][0], g.damaged[TWISTED][1], g.dead[0], g.dead[1]], [0, 1, 3, 4]);
  // Blight placed on a gate with a Passage goes to the Twisted Passage
  g.infest(4, 1, false);
  assert.deepEqual([g.fresh[4][g.B], g.fresh[TWISTED][g.B]], [0, 2]);
  census(g);
  // Passage Storms leaves Tough Blight as it is, and a player may attack Imperial ships there
  g.court[0] = { card: FATE_CARDS.F2206, agents: [0, 0, 0] };
  g.crisis(FATE_CARDS.F2206);
  assert.deepEqual([g.fresh[TWISTED][g.B], g.damaged[TWISTED][g.B]], [2, 0]);
  g.fresh[TWISTED][g.E] = 1;
  g.imperial--;
  g.fresh[TWISTED][0] = 1;
  p.ships--;
  g.regent[0] = false;
  assert.ok(g.actions(0, ["battle"]).some((c) => c.kind === "battle" && c.system === TWISTED && c.defender === g.E));
  // its cities are Psionic
  g.buildings[TWISTED].push({ owner: 0, kind: "city", damaged: false });
  p.cities--;
  g.turn = { seat: 0, suit: "administration", pips: 3, mode: "lead", prelude: true, weapon: false, taxed: [], built: [], spent: [], preludes: 0, secured: [], fenced: 0, summoned: false };
  assert.ok(g.actions(0, ["tax"]).some((c) => c.kind === "tax" && c.system === TWISTED && c.as === "psionic"));
  census(g);
});

test("Believer's Act III: The Prophet replaces The Young Light; a failed Believer leaves Repressed Faith and Set Lay Doctrine; Dominant Faith bars Ideals from other cards; Breaking the Faith removes an Ideal", () => {
  const g = fated("F8");
  g.objective[0] = 0;
  g.players[0].guild.push({ ...REFUGEES.fuel, id: "F816" });
  g.issued++;
  g.conclude(0);
  assert.deepEqual([g.has(0, "F816"), g.has(0, "F825"), g.scrapped.at(-1)!.id], [false, true, "F816"]);
  g.ideals = ["zeal", "zeal", "wisdom", null, null];
  g.era = 3;
  g.thirdSetup(0);
  assert.deepEqual([g.doctrine, g.laws.includes("F830"), g.laws.includes("F831")], ["zeal", true, true]);
  // Dominant Faith
  assert.deepEqual([g.barred(1, "tycoon", false), g.barred(1, "keeper", false), g.barred(1, "tycoon", true), g.barred(1, "warlord", true)], [true, false, false, true]);
  // Breaking the Faith
  const s = g.buildings.findIndex((bs) => bs.some((b) => b?.owner === 0 && b.kind === "city"));
  g.buildings[s].find((b) => b?.owner === 0 && b.kind === "city")!.damaged = true;
  g.stack = [];
  g.hit(s, 0, "damaged city", 1);
  const task = g.stack.find((t) => t.t === "apostasy")!;
  assert.deepEqual(task, { t: "apostasy", seat: 1 });
  g.markers.forEach((m) => (m.box = null));
  g.markers[0].box = "tycoon";
  g.stack = [task];
  assert.deepEqual(
    g.options(task)!.map((c) => c.kind === "apostasy" && c.ambition),
    [false, "tyrant", "warlord"],
  );
  g.apply({ kind: "apostasy", ambition: "tyrant" });
  assert.deepEqual(g.ideals, ["zeal", null, "wisdom", null, null, null, null]);
  // a failed Believer
  const f = fated("F8");
  f.conclude(0);
  assert.ok(f.laws.includes("F827") && f.laws.includes("F828"));
  f.ideals = ["zeal", null, null, null, null];
  f.doctrine = "zeal";
  assert.deepEqual([f.barred(1, "tycoon", true), f.barred(1, "keeper", true), f.barred(1, "keeper", false)], [false, true, false]);
  f.players.forEach((p) => (p.hand = []));
  f.players[2].hand = [FAITHFUL[3]];
  assert.deepEqual(
    fateEdicts(f).filter((t) => t.t === "doctrine"),
    [{ t: "doctrine", seat: 2 }],
  );
});

test("Resettling: the Flagship becomes a ship, its board's pieces return, a city and a starport go on the map, and ships fill to 8 Loyal", () => {
  const g = fated("F9");
  const p = g.players[0];
  const home = g.buildings.findIndex((bs) => bs.some((b) => b?.owner === 0));
  g.stack.push({ t: "flagship", seat: 0 });
  g.apply({ kind: "flagship", system: home });
  g.era = 3;
  g.fate[0] = "F18";
  const base = g.stack.length;
  const loyal = () => g.fresh.reduce((n, f, s) => n + f[0] + g.damaged[s][0], 0);
  const built = (kind: string) => g.buildings.flat().filter((b) => b?.owner === 0 && b.kind === kind).length;
  const before = [loyal(), built("city"), built("starport"), p.cities, p.starports];
  g.stack.push({ t: "resettle", seat: 0 });
  g.apply({ kind: "uproot" });
  for (let d = g.decision(); g.stack.length > base && d; d = g.decision()) g.apply(d.options[0]);
  assert.deepEqual([g.flagship[0], loyal(), built("city"), built("starport"), p.cities, p.starports], [null, Math.max(8, before[0]), before[1] + 1, before[2] + 1, before[3], before[4]]);
  census(g);
});

test("Planting Banners is scrapped as soon as its holder has no Flagship, and its Banners stay on the map", () => {
  // F1002: "Scrap this if you don't have a Flagship."
  // 20.7.1 Resettling Flagships: "Clear your Flagship board and return it to the box. Replace your Loyal Flagship piece with a Loyal ship."
  const g = fated("F9");
  const home = g.buildings.findIndex((bs) => bs.some((b) => b?.owner === 0));
  // the Hegemon's setup gains the card while its Flagship still waits for a system
  g.stack.push({ t: "flagship", seat: 0 });
  g.grant(0, "F1002");
  g.recall();
  assert.ok(g.knows(0, "F1002"));
  g.apply({ kind: "flagship", system: home });
  g.banners = [home];
  // 21.6.2.1 Switching Fates: "Don't scrap anything that is in play, including your Flagship if you have one."
  g.era = 3;
  g.fate[0] = "F18";
  g.recall();
  assert.ok(g.knows(0, "F1002"));
  g.stack.push({ t: "resettle", seat: 0 });
  g.apply({ kind: "uproot" });
  g.decision();
  assert.deepEqual([g.flagship[0], g.knows(0, "F1002"), g.banners], [null, false, [home]]);
});

test("Act III: the second Intermission deals C Fates; only a C Fate has an objective; grand ambitions gain the Chapter track's Power; a completed final objective wins with 1 Power; ties go to the earlier Fate", () => {
  const g = second(start());
  g.objective = [0, 5, 5];
  g.chapter = 4;
  g.turn = null;
  g.stack = [{ t: "intermission" }];
  for (let d = g.decision()!; g.stack.at(-1)!.t === "fate"; d = g.decision()!) {
    assert.equal(d.options.filter((c) => c.kind === "fate" && +c.fate.slice(1) > 16).length, d.seat ? 2 : 1);
    g.apply(d.options[0]);
  }
  for (let d = g.decision()!; g.stack.at(-1)!.t !== "lead"; d = g.decision()!) g.apply(d.options[0]);
  census(g);
  assert.deepEqual([g.era, g.chapter, g.objective[0], g.objective.slice(1).every(Boolean)], [3, 1, 0, true]);
  assert.deepEqual(
    g.markers.map((m) => m.flipped),
    [false, true, true],
  );
  // the Partisan's grand ambitions: more Guild cards than each Rival, and the initiative
  g.fate[0] = "F6";
  g.players.forEach((p) => (p.guild = []));
  g.players[0].guild = [REFUGEES.fuel];
  g.initiative = 1;
  assert.deepEqual(g.grand(0), [true, false]);
  g.players.forEach((p) => (p.power = 0));
  g.endChapter();
  assert.deepEqual([g.players[0].power, g.chapter], [2, 2]);
  g.initiative = 0;
  g.endChapter();
  assert.equal(g.players[0].power, 2 + 8);
  // the Judge advances for each ambition tied for first, and wins at 0 with 1 Power
  g.fate[1] = "F24";
  g.objective[1] = 1;
  g.players[1].power = 1;
  g.players.forEach((p) => p.slots.fill(null));
  g.markers[0].box = "tycoon";
  g.players[1].slots[0] = g.players[2].slots[0] = "fuel";
  g.supply.fuel -= 2;
  g.endChapter();
  assert.deepEqual([g.objective[1], g.over, g.winner], [0, true, 1]);
  // a Power tie goes to the A Fate
  g.fate = ["F17", "F9", "F3"];
  g.players.forEach((p) => (p.power = 7));
  g.finish([0, 1, 2]);
  assert.equal(g.winner, 2);
});

test("Rule by Fear Alone counts every resource the Overlord has: the Trust and Monopolies too (FAQ)", () => {
  const left = (trust: boolean) => {
    const g = start();
    g.era = 3;
    g.fate[0] = "F17";
    g.thirdSetup(0);
    const p = g.players[0];
    p.outrage = ["fuel", "relic"];
    p.slots.fill(null);
    g.first = 0;
    g.trust = trust ? ["fuel"] : [];
    g.monopolies = trust ? [null, null, null, 0, null] : [null, null, null, null, null];
    g.supply.relic = Math.max(1, g.supply.relic);
    g.objective[0] = 20;
    g.chapterEnd();
    return g.objective[0];
  };
  assert.equal(RESOURCES[3], "relic");
  assert.equal(left(false) - left(true), 2);
});

test("Live in the Garden counts the Twisted Passage, a gate, as a system with fresh Blight", () => {
  const left = (blight: number) => {
    const g = start();
    g.era = 3;
    g.fate = ["F21", "F22", "F3"];
    g.thirdSetup(0);
    g.thirdSetup(1);
    for (let s = 0; s < g.fresh.length; s++) for (let o = 0; o <= g.B; o++) g.fresh[s][o] = g.damaged[s][o] = 0;
    g.fresh[TWISTED][0] = 3;
    g.fresh[TWISTED][g.B] = blight;
    assert.ok(g.holds(TWISTED, 0));
    g.objective[0] = 20;
    g.chapterEnd();
    return g.objective[0];
  };
  assert.equal(left(0) - left(1), 1);
});

test("Skirmishers count every Weapon the player has: the Imperial Trust for the First Regent", () => {
  const g = start();
  const p = g.players[0];
  p.guild.push(COURT.find((c) => c.id === "BC13")!);
  p.slots.fill(null);
  g.first = 0;
  g.trust = ["weapon", "weapon"];
  const at = 1;
  g.fresh[at][0] = 3;
  g.battle = { attacker: 0, defender: 1, system: at, roll: face(""), razed: [], fresh: true, assaults: 0, assault: null };
  g.roll({ kind: "battle", system: at, defender: 1, assault: 0, skirmish: 3, raid: 0 });
  // the Skirmishers card's own icon and the Trust's 2
  assert.equal((g.stack.find((t) => t.t === "reroll") as { max: number }).max, 3);
});

test("a completed final objective wins only at a chapter's end (Final Objective: Outright Victory)", () => {
  const g = second(start());
  g.era = 3;
  g.fate = ["F17", "F9", "F3"];
  g.objective = [0, 5, 5];
  g.players[0].power = 3;
  g.stack.push({ t: "settle", seat: 1 });
  g.decision();
  assert.deepEqual([g.over, g.winner], [false, null]);
  g.stack.push({ t: "verdict" });
  g.decision();
  assert.deepEqual([g.over, g.winner], [true, 0]);
});

test("describe words every option, and say every log line, of random campaign games through Act III", () => {
  const who = (s: number) => ["Red", "Teal", "Gold", "White", "the Empire", "the Blight", "the Free States"][s];
  for (let seed = 0; seed < 6; seed++) {
    const g = new Campaign({ players: 2 + (seed % 3), rng: mulberry32(seed), policies: randomPolicy });
    g.log = (line) => {
      const s = say(line, who);
      assert.ok(s === null || !/undefined|NaN|\b(BC|CC|AID|FAITH)\d|\bF\d{3}|^\d |\b\d's/.test(s), `${line} → ${s}`);
    };
    for (let d = g.decision(); d; d = g.decision()) {
      for (const c of d.options) {
        const s = describe(g, d.seat, c);
        assert.ok(!/undefined|NaN|null|^Stop$/.test(s) && s !== c.kind, `${s}: ${JSON.stringify(c)}`);
      }
      if (g.era < 3) g.objective.fill(seed % 2);
      g.apply(d.options[Math.floor(g.rng() * d.options.length)]);
    }
  }
});

test("a card's name shows the text of the print in the game", () => {
  const base = new Game({ players: 3, rng: mulberry32(1) });
  for (const id of ["KC16", "KC28", "KC29", "BC26", "BC30"]) assert.equal(prints(base).get(court(id).name), court(id));
  const g = start();
  assert.equal(prints(g).get("Starport Strikes"), undefined);
  for (const id of ["F711", "F227", "RA03"]) {
    const card = CAMPAIGN_CARDS.get(id)!;
    g.court[1] = { card, agents: [0, 0, 0] };
    assert.equal(prints(g).get(card.name), card);
  }
});

test("the log names each leader and lore card a player takes", () => {
  for (const { id, name } of [...LEADERS, ...LORE])
    assert.equal(
      say(`2 takes ${id}`, () => "Gold"),
      `Gold takes ${name}`,
    );
});

test("A Flagship's starports count as Loyal starports in its system for Foundries and Escalation (rule 20.6.1)", () => {
  const [g, f, home] = embark(0);
  g.buildings.forEach((bs) => bs.forEach((b, i) => b?.owner === 0 && b.kind === "starport" && (bs[i] = null)));
  for (let s = 0; s < SYSTEMS; s++) ((g.imperial += g.fresh[s][g.E]), (g.fresh[s][g.E] = 0));
  assert.deepEqual(g.options({ t: "requisition", seat: 0 }), null);
  f.upgrades[0] = port();
  f.armor[1] = port();
  assert.equal(g.starports(home, 0), 2);
  assert.deepEqual(g.options({ t: "requisition", seat: 0 }), [{ kind: "requisition", system: home }]);
});

test("a steal outside battle and a Cartel's discard reach the Pirate Hoard and the Well of Empathy (the user's ruling, 2026-12-16)", () => {
  const g = start();
  const q = g.players[1];
  q.slots = q.slots.map(() => null);
  q.lore = [...q.lore, "F1202", "F1403"];
  g.hoard = ["fuel", "psionic"];
  g.well = 2;
  const steals = g.options({ t: "rob", seat: 0, what: "any", n: 1, optional: false })!.filter((c) => c.kind === "steal" && c.from === 1);
  assert.deepEqual(
    steals.map((c) => (c as Of<"steal">).slot),
    [WELL, HOARD, HOARD + 1],
  );
  g.cartel(0, "psionic", "BC05");
  assert.deepEqual([g.hoard, g.well], [["fuel"], 0]);
});

test("a steal outside battle reaches the Imperial Trust", () => {
  // 19.2.1: "These resources have no raid cost, so they cannot be stolen in battle. However, cards such as Silver-Tongues can steal them"
  const g = start();
  g.players.forEach((p) => ((p.slots = p.slots.map(() => null)), (p.guild = [])));
  g.first = 1;
  g.trust = ["material", "psionic", "material"];
  const slots = (seat: number, what: Resource | "any") => g.options({ t: "rob", seat, what, n: 1, optional: false })?.map((c) => (c as Of<"steal">).slot) ?? null;
  assert.deepEqual([slots(0, "any"), slots(0, "material"), slots(0, "fuel"), slots(1, "any")], [[TRUST, TRUST + 1], [TRUST], null, null]);
  assert.deepEqual([g.stealable(1, "psionic"), g.stealable(1, "fuel"), g.stealable(2, "psionic")], [true, false, false]);
  assert.equal(describe(g, 0, { kind: "steal", from: 1, slot: TRUST + 1 }), "Steal psionic from the Imperial Trust");
  g.steal(0, 1, TRUST + 1);
  assert.deepEqual([g.trust, g.players[0].slots.filter(Boolean)], [["material", "material"], ["psionic"]]);
  g.players[1].guild = [COURT.find((c) => c.id === "BC22")!];
  assert.ok(!g.options({ t: "rob", seat: 0, what: "any", n: 1, optional: false })!.some((c) => c.kind === "steal"));
});

test("no Prelude actions on an attached card or a lore card secured in the same Prelude", () => {
  // 13.2.2: "When you secure a card, also secure its attached card."
  // 8.1.2: "You cannot use Prelude actions on cards that you secured from the Court in the same Prelude."
  const g = start();
  const p = g.players[0];
  p.guild = [];
  p.lore = [];
  p.slots = p.slots.map((_, i) => (i ? null : "fuel"));
  g.turn = { seat: 0, suit: "administration", pips: 3, mode: "lead", prelude: true, weapon: false, taxed: [], built: [], spent: [], preludes: 0, secured: [], fenced: 0, summoned: false };
  g.markers[0].box = "tycoon";
  const [top, under, charm] = [COURT.find((c) => c.id === "BC05")!, COURT.find((c) => c.id === "BC23")!, LORE_COURT.find((c) => c.id === "L28")!];
  g.court = [
    { card: top, agents: g.players.map(() => 0) },
    { card: charm, agents: g.players.map(() => 0) },
  ];
  g.attachments = [{ under: top, card: under }];
  g.take(0, 0, "captives");
  g.take(
    0,
    g.court.findIndex((x) => x.card === charm),
    "captives",
  );
  const offered = () => new Set(g.preludes(0).flatMap((c) => (c.kind === "prelude" ? [c.card] : [])));
  assert.deepEqual([p.guild.map((c) => c.id), p.lore], [["BC23", "BC05"], ["L28"]]);
  assert.deepEqual([...offered()], []);
  g.turn!.secured = [];
  assert.ok(offered().has("BC23") && offered().has("L28"));
});

test("F823 Doctrinal Faith", () => {
  // F822A: "When you play a Faithful action card: You cannot declare ambitions this turn that have the Wisdom Ideal."
  const g = start();
  g.doctrine = "zeal";
  g.ideals = [null, null, null, "wisdom", null];
  const keeper = AMBITIONS[3];
  g.played = [{ seat: 0, card: FAITHFUL[0], up: false }];
  assert.ok(g.barred(0, keeper));
  g.turn!.seat = 1;
  assert.ok(!g.barred(0, keeper));
});

test("redeal deals a Rival's face-down card again, and keeps the searching seat's own", async () => {
  const { redeal } = await import("./search.ts");
  const g = new Campaign({ players: 3, rng: mulberry32(2) });
  for (let d = g.decision(); d && !g.players.every((p) => p.hand.length > 2); d = g.decision()) g.apply(d.options[0]);
  const [mine, theirs] = [g.players[0].hand.pop()!, g.players[1].hand.pop()!];
  g.played.push({ seat: 0, card: mine, up: false }, { seat: 1, card: theirs, up: false });
  const deals = Array.from({ length: 8 }, (_, k) => redeal(g, 0, k).played);
  assert.ok(deals.every((p) => p.at(-2)!.card === mine));
  assert.ok(deals.some((p) => p.at(-1)!.card !== theirs));
  assert.equal(g.played.at(-1)!.card, theirs);
});

test("Build the Largest Collection counts every card tagged Lore, the Fates' lore included", () => {
  const g = new Campaign({ players: 3, rng: mulberry32(5), fates: ["F5", "F6", "F7"] });
  g.era = 2;
  g.fate = ["F5", "F12", "F14"];
  g.objective = [10, 10, 10];
  g.players[0].lore = ["F503", "L01"];
  g.players[1].lore = ["F1202"];
  g.players[2].lore = ["F1402", "F1403"];
  g.chapterEnd();
  assert.equal(g.objective[0], 8);
});

/** Empties `s` of every piece but `keep`'s ships, back to their supplies. */
function clear(g: Campaign, s: number) {
  for (let o = 0; o <= g.B; o++) {
    if (o === g.B) g.blight += g.ships(s, o);
    else g.restore(o, SHIP, g.ships(s, o));
    g.fresh[s][o] = g.damaged[s][o] = 0;
  }
}

test("Banners stay their Hegemon's Loyal pieces under a C Fate, pay 2 Power each from Warlord's Trophies, and the Intermission destroys damaged ones and those with Blight and no ships", () => {
  const g = fated("F10");
  const [a, b, c] = [1, 2, 3];
  for (const s of [a, b, c]) clear(g, s);
  g.banners = [a, b, c];
  g.herald = 0;
  g.fate[0] = "F17";
  assert.deepEqual([g.present(c, 0), g.present(c, 1)], [true, false]);
  // Valuable, even placing nowhere
  g.spoils[1] = 2;
  const before = g.players.map((p) => p.power);
  g.scored("warlord", [0, 0, 0], before);
  assert.deepEqual(
    g.players.map((p, i) => p.power - before[i]),
    [0, 4, 0],
  );
  // Banner Trophies count for Warlord's scoring, then return
  const h = fated("F10");
  h.spoils[1] = 1;
  h.markers[0].box = "warlord";
  h.chapter = 1;
  const power = h.players[1].power;
  h.endChapter();
  assert.ok(h.players[1].power - power >= 2);
  assert.deepEqual(h.spoils, []);
  // Intermission: a's is damaged, b's has Blight and no ships, c's has neither
  g.fate[0] = "F10";
  g.fresh[a][0] = 1;
  g.players[0].ships--;
  g.tattered = [a];
  g.fresh[b][g.B] = 1;
  g.blight--;
  g.intermission();
  assert.deepEqual([g.banners, g.tattered], [[c], []]);
});

test("Oath of Peace and Well of Empathy take Banner and Bunker Trophies like any other", () => {
  const g = fated("F10");
  const s = 1;
  g.players[1].lore = [...g.players[1].lore, "F1502"];
  g.banners = [s];
  g.tattered = [s];
  g.herald = 0;
  g.hit(s, 0, "banner", 1);
  assert.deepEqual([g.banners, g.spoils[1] ?? 0], [[], 0]);
  g.players[2].lore = [...g.players[2].lore, "F1403"];
  g.battle = { attacker: 0, defender: 2, system: s, roll: face(""), razed: [], fresh: true, assaults: 0, assault: null };
  const well = g.well;
  g.prize(2, 0, BUNKER);
  // Rules FAQ on 9.3.1: "These cards that "hold" or let you "place" resources on them effectively “have resource slots” reserved only for those resources."
  g.apply({ kind: "stow", card: true });
  assert.deepEqual([g.wrecks[2] ?? 0, g.well], [0, well + 1]);
});

test("F1502 Oath of Peace returns every Trophy but Blight, however the Peacekeeper gets it", () => {
  // "Return all Trophies you gain except Blight."
  const oath = () => {
    const g = start();
    g.players[0].lore = ["F1502"];
    return g;
  };
  const none = (g: Campaign) => assert.deepEqual(g.players[0].trophies[1], [0, 0, 0, 0]);
  // a ransack
  let g = oath();
  let { agents } = g.players[1];
  g.battle = { attacker: 0, defender: 1, system: 1, roll: face(""), razed: [], fresh: true, assaults: 0, assault: null, imperial: false, guard: false };
  g.court[0].agents[1] = 2;
  g.take(0, 0, "trophies");
  none(g);
  assert.equal(g.players[1].agents, agents + 2);
  // Execute
  g = oath();
  ({ agents } = g.players[1]);
  g.players[0].captives[1] = 1;
  g.stack = [{ t: "captives", seat: 0, as: "execute" }];
  g.apply({ kind: "captive", owner: 1, resource: null });
  none(g);
  assert.deepEqual([g.players[0].captives[1], g.players[1].agents], [0, agents + 1]);
  // one from a Rival, by a deal or by the War Demand
  for (const demand of [false, true]) {
    g = oath();
    const { ships } = g.players[1];
    g.players[2].trophies[1][SHIP] = 1;
    g.stack = [{ t: "demand", seat: 0, from: 2 }];
    if (demand) g.apply({ kind: "claim", what: "trophy", of: 1, k: SHIP });
    else g.hand(2, 0, "trophy", 1, SHIP);
    none(g);
    assert.deepEqual([g.players[2].trophies[1][SHIP], g.players[1].ships], [0, ships + 1]);
  }
  // Blight stays
  g = oath();
  g.players[2].trophies[g.B][SHIP] = 1;
  g.hand(2, 0, "trophy", g.B, SHIP);
  assert.equal(g.players[0].trophies[g.B][SHIP], 1);
});

test("F2204 a ship Trophy handed to its owner goes to The Dead Live", () => {
  // "Destroyed ships that would return to a supply are instead placed on this card."
  const g = start();
  g.fresh.push(Array(g.fresh[0].length).fill(0));
  const { ships } = g.players[1];
  g.players[0].trophies[1][SHIP] = 1;
  g.hand(0, 1, "trophy", 1, SHIP);
  assert.deepEqual([g.players[1].ships, g.dead[1]], [ships, 1]);
});

test("F908 Pilgrims: no other Prelude action comes between two Pilgrims' moves, and the action is once a turn", () => {
  // F908: "Prelude: Once per turn, you may move each Pilgrim token once into a system that you control or has your Flagship."
  // "You cannot interrupt this Prelude action with other ones, like spending Fuel."
  const g = fated("F9");
  g.era = 3;
  g.thirdSetup(0);
  for (let s = 0; s < 24; s++) for (let o = 0; o <= g.E; o++) g.fresh[s][o] = g.damaged[s][o] = 0;
  g.pilgrims = [1, 5];
  g.fresh[2][0] = g.fresh[6][0] = 1;
  g.players[0].slots[0] = "fuel";
  g.turn!.prelude = true;
  g.stack = [{ t: "act", seat: 0 }];
  const kinds = () => [...new Set(g.decision()!.options.map((c) => c.kind))];
  assert.ok(kinds().includes("spend") && kinds().includes("pilgrim"));
  g.apply({ kind: "pilgrim", token: 0, to: 2 });
  assert.deepEqual(kinds(), ["stop", "pilgrim"]);
  assert.deepEqual(
    g.decision()!.options.filter((c) => c.kind === "pilgrim"),
    [{ kind: "pilgrim", token: 1, to: 6 }],
  );
  g.apply({ kind: "stop" });
  assert.ok(kinds().includes("spend") && !kinds().includes("pilgrim"));
});

test("Pilgrims are the Pathfinder's Loyal pieces", () => {
  const g = fated("F9");
  const s = 5;
  clear(g, s);
  g.buildings[s].forEach((b, i) => b && (g.restore(b.owner, PIECE[b.kind]), (g.buildings[s][i] = null)));
  assert.ok(!g.present(s, 0));
  g.pilgrims = [s];
  assert.deepEqual([g.present(s, 0), g.present(s, 1)], [true, false]);
});

test("Resource counts cover the whole play area: the Pirate's Rivals, the Pacifist's Act III and Empathy for All", () => {
  // Embarrass Your Rivals with Riches: a Rival's Imperial Trust counts
  const g = fated("F12");
  g.objective[0] = 20;
  g.players.forEach((p) => (p.slots = p.slots.map((r) => (r === "fuel" ? null : r))));
  g.hoard = ["fuel", "fuel"];
  const a = g.clone();
  a.first = 1;
  a.trust = ["fuel", "fuel"];
  const b = g.clone();
  b.trust = [];
  a.chapterEnd();
  b.chapterEnd();
  assert.equal(a.objective[0] - b.objective[0], 2);
  // Demonstrate Nonviolence: Banner Trophies, and the Rivals' Trust
  const h = fated("F14");
  h.era = 3;
  h.fate[0] = "F14";
  h.well = 0;
  h.players.forEach((p) => (p.slots = p.slots.map((r) => (r === "psionic" ? null : r))));
  h.players[0].slots[0] = "psionic";
  h.first = 1;
  h.trust = ["psionic", "psionic"];
  assert.deepEqual(h.grand(0), [true, true]);
  h.spoils[0] = 1;
  assert.deepEqual(h.grand(0), [false, true]);
  // Empathy for All: a resource in the Trust is one its holder has
  const e = start();
  const s = [...Array(SYSTEMS).keys()].find((x) => TYPE[x])!;
  const r = TYPE[s]!;
  e.laws.push("F1409");
  e.players[1].slots = e.players[1].slots.map((x) => (x === r ? null : x));
  e.players[1].outrage = [];
  e.harm(s, 2, 1);
  assert.ok(!e.players[1].outrage.includes(r));
  e.first = 1;
  e.trust = [r];
  e.harm(s, 2, 1);
  assert.ok(e.players[1].outrage.includes(r));
});

test("R103.c Banners of Hegemony", () => {
  // 14.4.1.1 gives the First Regent Trophies only for an Outlaw's attacking pieces. A Banner never attacks.
  const h = fated("F10");
  h.herald = 0;
  h.first = 1;
  const s = TYPE.findIndex(Boolean);
  h.banners = [s];
  h.hit(s, 0, "banner", h.E);
  h.hit(s, 0, "banner", h.E);
  assert.deepEqual([h.banners, h.spoils[1] ?? 0], [[], 0]);
  h.banners = [s];
  h.hit(s, 0, "banner", 2);
  h.hit(s, 0, "banner", 2);
  assert.deepEqual([h.banners, h.spoils[1] ?? 0, h.spoils[2]], [[], 0, 1]);
});

test("F1613 Feast Day", () => {
  // F1613: "players cannot harm each other in Fiefs." F1103B: "This action harms all buildings on the planet."
  const h = start();
  h.players[0].lore = [...h.players[0].lore, "F1104"];
  const x = h.buildings.findIndex((bs, y) => TYPE[y] && bs.every((b) => !b || b.owner === 0 || b.owner >= h.n));
  h.hammer = x;
  h.fresh[x][1]++;
  h.players[1].ships--;
  h.seats[cluster(x)] = [x, 0];
  h.court.push({ card: FATE_CARDS.F1613, agents: [0, 0, 0] });
  assert.ok(h.actions(0, ["battle"]).some((c) => c.kind === "breakWorld"));
  // F227: "destroy all damaged Rival and Imperial ships". F506: "Warrior: Destroy all damaged ships in one system."
  const v = start();
  const y = [...Array(SYSTEMS).keys()].find((z) => TYPE[z] && !v.fresh[z][v.E] && !v.damaged[z][v.E])!;
  v.damaged[y][1]++;
  v.damaged[y][v.E]++;
  v.imperial--;
  v.players[1].ships--;
  v.regent[0] = false;
  v.seats[cluster(y)] = [y, 0];
  v.court.push({ card: FATE_CARDS.F1613, agents: [0, 0, 0] });
  assert.ok(!v.revolted(0, y).length || !v.mayHarm(0, y, v.revolted(0, y)));
  assert.deepEqual(v.smites(0, y), []);
});

test("Ceasefires and Feast Day bind every harm: Galactic Rifles, the Warrior Golem, Break World, Incite Revolt and Navy Reprisal", () => {
  const g = start();
  g.peace = Array(6).fill(true);
  const p = g.players[0];
  const weapons = () => p.slots.filter((r) => r === "weapon").length;
  p.slots = p.slots.map((r) => (r === "weapon" ? null : r));
  // Galactic Rifles
  p.lore = [...p.lore, "L02"];
  const t = [...Array(SYSTEMS).keys()].find((y) => TYPE[y] && !g.fresh[y][g.E] && !g.damaged[y][g.E])!;
  const s = g.adj[t][0];
  g.fresh[s][0]++;
  p.ships--;
  g.fresh[t][1]++;
  g.players[1].ships--;
  const rifles = () => g.actions(0, ["battle"]).filter((c) => c.kind === "rifles" && c.target === t && c.defender === 1);
  assert.equal(rifles().length, 0);
  p.slots[0] = "weapon";
  const fire = rifles()[0];
  assert.ok(fire);
  g.act(0, fire, false);
  assert.deepEqual([weapons(), g.peace[cluster(t)]], [0, false]);
  // the Warrior Golem
  g.peace = Array(6).fill(true);
  g.stack = [];
  g.damaged[t][1]++;
  g.players[1].ships--;
  assert.deepEqual(g.smites(0, t), []);
  p.slots[0] = "weapon";
  assert.deepEqual(g.smites(0, t), [1]);
  g.stack = [{ t: "golemAct", seat: 0, golem: 0 }];
  g.apply({ kind: "smite", system: t });
  assert.deepEqual([weapons(), g.peace[cluster(t)], g.damaged[t][1]], [0, false, 0]);
  // Break World: Feast Day bars it in a Fief with a Rival's building, and Ceasefires needs a Weapon
  const h = start();
  h.players[0].lore = [...h.players[0].lore, "F1104"];
  const x = h.buildings.findIndex((bs, y) => TYPE[y] && bs.some((b) => b && b.owner > 0 && b.owner < h.n));
  h.hammer = x;
  // F1103B's FAQ: "Do the Imperial Truce Law and Armistice block this? Yes."
  h.regent[0] = false;
  const breaks = () => h.actions(0, ["battle"]).some((c) => c.kind === "breakWorld");
  assert.ok(breaks());
  h.seats[cluster(x)] = [x, 0];
  h.court.push({ card: FATE_CARDS.F1613, agents: [0, 0, 0] });
  assert.ok(!breaks());
  h.court.pop();
  h.peace = Array(6).fill(true);
  const q = h.players[0];
  q.slots = q.slots.map((r) => (r === "weapon" ? null : r));
  assert.ok(!breaks());
  q.slots[0] = "weapon";
  assert.ok(breaks());
  h.stack = [];
  h.act(0, { kind: "breakWorld" }, false);
  assert.deepEqual([q.slots.includes("weapon"), h.peace[cluster(x)]], [false, false]);
  // Incite Revolt: F227 "destroy all damaged Rival and Imperial ships", so Feast Day bars it in a Fief with a Rival's damaged ship
  const v = start();
  const y = [...Array(SYSTEMS).keys()].find((z) => TYPE[z] && !v.fresh[z][v.E] && !v.damaged[z][v.E])!;
  v.damaged[y][1]++;
  v.players[1].ships--;
  v.seats[cluster(y)] = [y, 0];
  v.court.push({ card: FATE_CARDS.F1613, agents: [0, 0, 0] });
  assert.ok(!v.mayHarm(0, y, v.revolted(0, y)));
  v.court.pop();
  assert.ok(v.revolted(0, y).includes(1));
  // Navy Reprisal: hitting Imperial ships in a cluster at Peace needs a Weapon
  const n = start();
  n.peace = Array(6).fill(true);
  // 14.3.1: "Regents cannot harm Imperial ships"
  n.regent[1] = false;
  n.players[1].slots = n.players[1].slots.map((r) => (r === "weapon" ? null : r));
  const navy = [0, 1, 2, 3, 4, 5].find((c) => n.navy(c))!;
  const card = FATE_CARDS.F115;
  n.stack = [{ t: "reprisal", seat: 1, card }];
  assert.ok(!n.options(n.stack[0])!.some((c) => c.kind === "reprisal" && c.cluster === navy && c.imperial));
  n.players[1].slots[0] = "weapon";
  assert.ok(n.options(n.stack[0])!.some((c) => c.kind === "reprisal" && c.cluster === navy && c.imperial));
  n.apply({ kind: "reprisal", cluster: navy, imperial: true });
  assert.deepEqual([n.players[1].slots.includes("weapon"), n.peace[navy]], [false, false]);
});

test("Rumors of the Haven: taking the Pirate's Guild card in a raid places a Rumor agent too", () => {
  const g = start();
  g.fate[1] = "F12";
  g.rumors = [{ system: 5, says: "false", up: false, agents: [0, 0, 0] }];
  g.battle = { attacker: 0, defender: 1, system: 5, roll: face(""), razed: [], fresh: true, assaults: 0, assault: null };
  g.players[1].guild.push(
    g.courtDeck.splice(
      g.courtDeck.findIndex((c) => c.kind === "guild" && c.id !== "BC22"),
      1,
    )[0],
  );
  g.stack = [];
  g.pinch(0, 1, g.players[1].guild.length - 1);
  assert.deepEqual(g.stack.at(-1), { t: "rumor", seat: 0, anywhere: true });
});

// F1211: "they may also place 1 agent on a Rumor without a Loyal agent."
test("Rumors of the Haven: the agent goes on a Rumor that has none of its player's, or nowhere", () => {
  const g = start();
  g.rumors = [5, 6].map((system, i) => ({ system, says: "false" as const, up: false, agents: [i, 0, 0] }));
  g.stack = [{ t: "rumor", seat: 0, anywhere: true }];
  assert.deepEqual(g.options(g.stack[0]), [{ kind: "stop" }, { kind: "rumor", token: 0 }]);
  const agents = g.players[0].agents;
  g.apply({ kind: "rumor", token: 0 });
  assert.deepEqual([g.rumors[0].agents[0], g.players[0].agents, g.stack.length], [1, agents - 1, 0]);
  // Rumors Spread's needs Loyal pieces in the Rumor's system
  g.rumors[0].agents[0] = 0;
  g.fresh[5].fill(0);
  g.damaged[5].fill(0);
  g.buildings[5] = g.buildings[5].map(() => null);
  assert.equal(g.options({ t: "rumor", seat: 0 }), null);
  g.players[0].agents = 0;
  assert.equal(g.options({ t: "rumor", seat: 0, anywhere: true }), null);
});

test("Blight Looms: its When Secured takes the Blight it destroys as Trophies", () => {
  const g = start();
  const s = g.buildings.findIndex((bs) => bs.some((b) => b?.owner === 0));
  for (let x = cluster(s) * 4; x < cluster(s) * 4 + 4; x++) {
    g.blight += g.ships(x, g.B);
    g.fresh[x][g.B] = g.damaged[x][g.B] = 0;
  }
  g.damaged[s][g.B] = 2;
  g.blight -= 2;
  const supply = g.blight;
  g.stack = [{ t: "looms", seat: 0 }];
  g.apply({ kind: "purge", cluster: cluster(s) });
  // 15.1.1: "Take Blight that you destroy as Trophies."
  assert.deepEqual([g.players[0].trophies[g.B][SHIP], g.damaged[s][g.B], g.blight], [2, 0, supply]);
});

test("Blight Panic: its When Secured destroy is mandatory, and in its Crisis each player picks the agents they return", () => {
  const g = start();
  for (let s = 0; s < SYSTEMS; s++) {
    g.blight += g.ships(s, g.B);
    g.fresh[s][g.B] = g.damaged[s][g.B] = 0;
  }
  const s = g.buildings.findIndex((bs) => bs.some((b) => b?.owner === 0));
  g.damaged[s][g.B] = 1;
  g.blight--;
  g.stack = [{ t: "looms", seat: 0, keep: true }];
  assert.deepEqual(g.options(g.stack[0]), [{ kind: "purge", cluster: cluster(s) }]);
  g.stack = [{ t: "looms", seat: 0 }];
  assert.deepEqual(kinds(g.options(g.stack[0])), ["stop", "purge"]);
  // the Crisis
  const card = FATE_CARDS.F1310;
  g.court.push({ card, agents: [0, 0, 0] });
  g.issued++;
  for (const i of [1, 2]) g.court[i].agents[0]++;
  g.players[0].agents -= 2;
  g.stack = [];
  g.crisis(card);
  const d = g.decision()!;
  assert.deepEqual(
    [d.seat, d.options],
    [
      0,
      [
        { kind: "recall", card: 1 },
        { kind: "recall", card: 2 },
      ],
    ],
  );
  g.apply({ kind: "recall", card: 2 });
  assert.deepEqual([g.court[1].agents[0], g.court[2].agents[0], g.court.some((c) => c.card === card), g.courtDeck.at(-1), g.stack], [1, 0, false, card, []]);
  census(g);
});

// 13.1.1: "Protected Guild cards cannot be removed from the holder's play area unless the holder Provokes Outrage of its suit or if the Guild card is referenced explicitly by name."
test("13.1.1 Cannot Remove: Guild Struggle, Guilds Withdraw, Call to Pilgrimage and Transfer Guild Support leave protected cards", () => {
  const g = start();
  // Parade Fleets and Merchant League are protected
  const [fleets, league, open] = [FATE_CARDS.F202, FATE_CARDS.F302, COURT.find((c) => c.id === "BC13")!];
  assert.deepEqual([fleets.keys, league.keys], [0, 0]);
  g.players[1].guild = [fleets, open];
  g.players[2].guild = [league];
  for (const t of [{ t: "pass" }, { t: "withdraw" }, { t: "withdraw", discard: true }] as const) {
    assert.deepEqual(
      g.options({ ...t, seat: 1 })!.map((c) => "card" in c && c.card),
      [1],
      t.t,
    );
    assert.equal(g.options({ ...t, seat: 2 }), null, t.t);
  }
  g.laws.push("F414");
  assert.deepEqual(
    g.deals(1, 0).filter((d) => d.a === "guild"),
    [{ a: "guild", card: 1 }],
  );
  g.players[0].guild = [COURT.find((c) => c.suit === fleets.suit && c.id !== "BC13")!];
  g.stack = [{ t: "pilgrimage", seat: 0, card: FATE_CARDS.F905 }];
  g.apply({ kind: "pilgrimage", suit: fleets.suit! });
  assert.ok(g.has(1, "F202"));
});

test("Call to Pilgrimage: a player with a Guild card must choose a suit", () => {
  const g = start();
  const card = FATE_CARDS.F905;
  g.stack = [{ t: "pilgrimage", seat: 0, card }];
  g.players[0].guild = [];
  assert.deepEqual(g.options(g.stack[0]), [{ kind: "stop" }]);
  g.players[0].guild.push(
    g.courtDeck.splice(
      g.courtDeck.findIndex((c) => c.kind === "guild"),
      1,
    )[0],
  );
  assert.deepEqual(kinds(g.options(g.stack[0])), ["pilgrimage"]);
});

test("Sworn Guardians bars stealing from the Arsenal, the Well and the Hoard", () => {
  const g = start();
  const d = g.players[1];
  d.lore = [...d.lore, "F1403", "F1202"];
  d.guild.push(COURT.find((c) => c.id === "BC22")!);
  g.well = 1;
  g.hoard = ["fuel"];
  const s = [...Array(SYSTEMS).keys()].find((x) => g.fresh[x][0])!;
  g.battle = { attacker: 0, defender: 1, system: s, roll: face(""), razed: [], fresh: true, assaults: 0, assault: null };
  const steals = () => (g.options({ t: "raid", keys: 6 }) ?? []).filter((c) => c.kind === "steal" && c.slot >= 6);
  assert.deepEqual(steals(), []);
  d.guild.pop();
  assert.ok(steals().length >= 2);
});

test("F1618 Feudal Courts — ransack a Court-token card", () => {
  // F1618: "To influence or secure a card that has a Court token, you must be a Lord or Vassal in the respective Fief." "When a player Ransacks the Court, they can secure a card that has a Court token only if they destroyed a city in the respective Fief."
  const g = start();
  g.laws.push("F1618");
  const i = g.court.findIndex((c) => c.card.kind === "guild");
  const j = g.court.findIndex((c, k) => c.card.kind === "guild" && k > i);
  g.court[i].agents[1] = 1;
  g.court[j].agents[1] = 1;
  g.courts = [{ card: g.court[i].card, fief: 2 }];
  g.lord = (c) => (c === 2 ? 1 : null);
  g.vassal = (seat, c) => c === 2 && seat === 2;
  const offered = (seat: number, system: number) => {
    g.battle = { ...g.battle!, system } as typeof g.battle;
    return (g.options({ t: "ransack", seat, victim: 1 }) ?? []).flatMap((c) => (c.kind === "ransack" ? [c.card] : []));
  };
  assert.deepEqual([offered(0, 9).includes(i), offered(0, 9).includes(j)], [false, true]);
  assert.equal(offered(2, 12).includes(i), false);
  assert.equal(offered(2, 9).includes(i), true);
});

test("F323 Extortion", () => {
  // F323: "the player with most of it, or the players tied for the most of it, must discard 1 resource of that type". 9.2.1 FAQ: "Can I rearrange resources when I lose a resource? No, only when gaining."
  const g = start();
  g.players.forEach((p) => (p.slots = p.slots.map(() => null)));
  const p = g.players[0];
  p.slots[0] = "material";
  p.slots[1] = "fuel";
  p.lore.push("F1202");
  g.hoard = ["material"];
  g.league = ["material"];
  g.supply.material -= 3;
  g.supply.fuel--;
  g.players[1].slots[0] = "fuel";
  g.supply.fuel--;
  const card = CAMPAIGN_CARDS.get("F323")!;
  g.court[1] = { card, agents: [0, 0, 0] };
  g.stack = [];
  g.crisis(card);
  const d = g.decision()!;
  assert.deepEqual(
    [d.seat, d.options],
    [
      0,
      [
        { kind: "extort", slot: 0 },
        { kind: "extort", slot: HOARD },
      ],
    ],
  );
  const material = g.supply.material;
  g.apply({ kind: "extort", slot: HOARD });
  while (g.decision()) g.apply(g.decision()!.options[0]);
  assert.deepEqual([g.hoard, g.league, p.slots[0], p.slots[1], g.supply.material - material], [[], ["material"], "material", null, 1]);
});

test("F325B Escape the Reach, Content with Your Riches", () => {
  // F325B: "you must scrap 1 Monopoly you have and all of your resources of that Monopoly type." 13.3.2: "count everything in your play area, including on cards"
  const g = start();
  const p = g.players[0];
  g.fate[0] = "F3";
  g.monopolies = [null, null, null, null, 0];
  g.players.forEach((q) => (q.slots = q.slots.map(() => null)));
  p.slots[0] = "psionic";
  p.lore.push("F1403");
  g.well = 2;
  g.players[1].slots[0] = "psionic";
  g.supply.psionic = 0;
  const removed = g.removed[4];
  g.stack = [{ t: "riches", seat: 0 }];
  g.apply({ kind: "demand", resource: "psionic" });
  assert.deepEqual([g.monopolies[4], p.slots[0], g.well, p.lore.includes("F1403"), g.players[1].slots[0], g.removed[4] - removed], [null, null, 0, true, "psionic", 3]);
});

test("F216 Armistice scatter", () => {
  // F216: "You must place all agents from here and the card to which it's attached onto any other Court cards."
  const g = fated("F2");
  g.stack = [{ t: "armistice", seat: 0 }];
  g.apply({ kind: "armistice", card: 1 });
  g.court[1].agents = [2, 1, 0];
  g.players[0].agents -= 2;
  g.players[1].agents--;
  const host = g.court[1].card;
  const council = g.court.findIndex((c) => c.card.kind === "council");
  const before = g.court.map((c) => c.card);
  g.take(0, 1, "captives");
  const d = g.decision()!;
  const cards = d.options.flatMap((o) => (o.kind === "scatter" ? [g.court[o.card].card] : []));
  assert.equal(d.seat, 0);
  assert.ok(cards.includes(g.court[council].card) && !cards.includes(host) && cards.every((c) => before.includes(c)));
  for (let x = g.decision(); x?.options[0].kind === "scatter"; x = g.decision()) g.apply(x.options.find((o) => o.kind === "scatter" && o.card === council)!);
  assert.deepEqual([g.court[council].agents[0], g.court[council].agents[1]], [2, 1]);
});

test("CC13 Crisis (host buried, attachment slides)", () => {
  // 13.2.4: "If a card with an attached card is removed from the Court in any way, slide the attached card down"
  const g = start();
  const i = g.court.findIndex((c) => c.card.id === "CC13");
  g.court[i].agents = [0, 2, 0];
  g.players[1].agents -= 2;
  const armistice = CAMPAIGN_CARDS.get("F216")!;
  g.attachments.push({ under: g.court[i].card, card: armistice });
  g.issued++;
  const deck = g.courtDeck.length;
  const agents = g.players[1].agents;
  g.crisis(g.court[i].card);
  assert.deepEqual([g.court[i].card.id, g.court[i].agents, g.players[1].agents, g.courtDeck.length], ["F216", [0, 2, 0], agents, deck + 1]);
});

test("F713 Crisis", () => {
  // 13.2.4: "If a card is removed from the Court in any way and it has an attached card, refill the Court by sliding down the attached card. Place all agents from the removed card onto the previously attached card."
  const g = start();
  const chaos = FATE_CARDS.F713;
  const officers = CAMPAIGN_CARDS.get("F702")!;
  const armistice = CAMPAIGN_CARDS.get("F216")!;
  g.court.push({ card: chaos, agents: [0, 0, 0] }, { card: officers, agents: [0, 2, 0] });
  g.attachments.push({ under: officers, card: armistice });
  g.issued += 3;
  g.players[1].agents -= 2;
  const i = g.court.length - 1;
  g.crisis(chaos);
  assert.ok(g.attachments.some((x) => x.under === chaos && x.card === officers));
  assert.deepEqual([g.court[i].card, g.court[i].agents], [armistice, [0, 2, 0]]);
});

test("F816 The Young Light", () => {
  // F813: Faithful cards are "a new suit". A Union sits only by a face-up card of its own suit.
  const g = start();
  const unions = CAMPAIGN_COURT.filter((c) => c.name.endsWith("Union"));
  g.players[1].guild.push(...unions);
  g.played = [{ seat: 0, card: { ...FAITHFUL[3], suit: "wisdom" }, up: true }];
  g.turn = { ...g.turn!, seat: 1 };
  assert.ok(!g.preludes(1).some((c) => c.kind === "prelude" && unions.some((u) => u.id === c.card)));
});

test("F204 Book of Liberation", () => {
  // F2203: "Return … all buildings on the gate. (Don't take any of these as Trophies. This does not count as harm.)"
  const g = start();
  g.era = 3;
  g.fate[0] = "F22";
  g.thirdSetup(0);
  g.grant(0, "F204");
  for (let s = 0; s < SYSTEMS; s++) for (let o = 0; o <= g.B; o++) lift(g, s, o);
  const p = g.players[0];
  g.buildings[1] = [
    { owner: g.F, kind: "starport", damaged: false },
    { owner: 0, kind: "starport", damaged: false },
  ];
  p.starports--;
  g.freeStarports--;
  for (const b of g.buildings[0]) if (b) g.restore(b.owner, PIECE[b.kind]);
  g.buildings[0] = [{ owner: g.F, kind: "city", damaged: false }];
  g.freeCities--;
  g.fresh[1][0] = 3;
  p.ships -= 3;
  const cities = g.freeCities;
  g.apply({ kind: "move", from: 1, to: 0, fresh: 3, damaged: 0 });
  assert.deepEqual([g.passages.includes(0), g.buildings[0], g.freeCities - cities], [true, [], 1]);
  const d = g.decision()!;
  assert.deepEqual(d.options, [
    { kind: "break", slot: 0 },
    { kind: "break", slot: 1 },
  ]);
});

test("Edenguard: declared in place of Tycoon, it takes its own box and sets off nothing Tycoon's declaration would, like Imperial Sponsor", () => {
  // F2004: "When a player would declare Tycoon, they may declare Edenguard instead."
  const g = start();
  g.era = 3;
  g.laws.push("F2004");
  g.sponsored = "tycoon";
  g.regent.fill(false);
  g.markers.forEach((m) => (m.box = null));
  g.stack = [];
  g.declare(0, "tycoon");
  assert.deepEqual(g.options(g.stack.at(-1)!), [{ kind: "stop" }, { kind: "alt" }]);
  g.apply({ kind: "alt" });
  assert.deepEqual([g.markers.filter((m) => m.box === "edenguard").length, g.live("tycoon"), g.sponsored, g.regent[0]], [1, false, "tycoon", false]);
  // keeping Tycoon sets it off
  g.declare(1, "tycoon");
  g.apply({ kind: "stop" });
  assert.deepEqual([g.live("tycoon"), g.sponsored, g.regent[1]], [true, null, true]);
});

test("Green Vault: once the card leaves, its resources stay in the old holder's Captives unfrozen, count and spend in the Prelude", () => {
  // card FAQ: "still Captives, but they are no longer frozen"; the user ruled 2026-12-21 that they spend
  const g = start();
  g.era = 3;
  g.fate[0] = "F20";
  g.thirdSetup(0);
  const p = g.players[0];
  p.outrage = [];
  g.stack = [];
  g.gain(0, "fuel");
  g.apply({ kind: "freeze" });
  g.stack = [];
  const spend = () => g.preludes(0).filter((c) => c.kind === "spend" && c.slot >= 100);
  assert.deepEqual(spend(), []);
  p.lore = p.lore.filter((x) => x !== "F2002");
  assert.deepEqual([g.count("tyrant", p.seat), g.count("tycoon", p.seat) >= 1, spend()], [1, true, [{ kind: "spend", slot: 100, as: "fuel" }]]);
  assert.match(describe(g, 0, spend()[0]), /^Spend fuel on the Green Vault to /);
});

// RULINGS.md: "Discards like Outrage reach them"
test("F323 Extortion's Crisis reaches a thawed Green Vault, and an Imperial demand reaches Council Sympathizer", () => {
  const g = start();
  for (const p of g.players) p.slots = p.slots.map(() => null);
  [g.keeper, g.vault] = [0, ["fuel"]];
  assert.deepEqual(g.options({ t: "extort", seat: 0, r: "fuel" }), [{ kind: "extort", slot: VAULT }]);
  const fuel = g.supply.fuel;
  g.stack = [{ t: "extort", seat: 0, r: "fuel" }];
  assert.equal(describe(g, 0, { kind: "extort", slot: VAULT }), "Discard the fuel on the Green Vault");
  g.apply({ kind: "extort", slot: VAULT });
  assert.deepEqual([g.vault, g.supply.fuel], [[], fuel + 1]);

  // 9.3.1: a card that holds resources has slots for them. The FAQ on 19.2 takes "from any slot"
  g.players[1].guild.push(HALLS_CARDS.RA12);
  g.sympathy = 1;
  g.govern = ["peace", ...g.govern.filter((x) => x !== "peace")];
  const demand = (g.options({ t: "demand", seat: 0, from: 1 }) ?? []).filter((c) => c.kind === "demand" && c.resource === "psionic");
  assert.deepEqual(demand, [{ kind: "demand", resource: "psionic", slot: SYMPATHY }]);
  assert.equal(describe(g, 1, demand[0]), "Pay psionic from Council Sympathizer");
});

// F2205: "The map center is now a gate called the Twisted Passage."
test("The Twisted Passage is a system: Hunter Squads places there, a fleet moves out alone, and Pirate Smugglers taxes there and at gates with Gate Stations", () => {
  const g = start();
  g.era = 3;
  g.fate[0] = "F22";
  g.thirdSetup(0);
  for (const s of [TWISTED, ...Array(SYSTEMS).keys()]) for (let o = 0; o <= g.B; o++) lift(g, s, o);
  g.fresh[TWISTED][0] = 2;
  turn(g, 0);
  const p = g.players[0];
  p.guild = [CAMPAIGN_CARDS.get("F107")!, FATE_CARDS.F702];
  assert.ok(g.preludes(0).some((c) => c.kind === "prelude" && c.card === "F107" && c.system === TWISTED));

  g.regent[0] = true;
  g.fresh[TWISTED][g.E] = 1;
  assert.ok(g.actions(0, ["move"]).some((c) => c.kind === "move" && c.from === TWISTED && !c.fresh && !c.damaged && c.imperial?.[0] === 1));

  g.fresh[TWISTED][g.E] = 0;
  p.guild = [FATE_CARDS.F1205];
  g.buildings[TWISTED] = [{ owner: 1, kind: "city", damaged: false }];
  g.fresh[TWISTED][1] = 5;
  const taxes = (s: number) => g.actions(0, ["tax"]).flatMap((c) => (c.kind === "tax" && c.system === s ? [c.as] : []));
  assert.deepEqual(taxes(TWISTED), ["psionic"]);
  const gate = 4 * [0, 1, 2, 3, 4, 5].findIndex((c) => !g.blocked[4 * c] && !g.passages.includes(4 * c));
  g.players[1].lore.push("L11");
  g.buildings[gate] = [{ owner: 1, kind: "city", damaged: false }];
  g.buildings[gate + 1][0] = { owner: 1, kind: "city", damaged: false };
  [g.fresh[gate][0], g.fresh[gate][1]] = [1, 3];
  assert.ok(taxes(gate).length && taxes(gate).every(Boolean));
});

test("The Arbiter gives a thawed Green Vault's resources and Council Sympathizer's Psionic, and Content with Your Riches scraps that Psionic", () => {
  // RULINGS.md: The Arbiter doesn't give frozen resources. These aren't frozen
  const g = start();
  const p = g.players[0];
  p.slots = p.slots.map(() => null);
  p.guild.push(HALLS_CARDS.RA12);
  [g.sympathy, g.keeper, g.vault] = [1, 0, ["fuel"]];
  // Rival 2 has no empty slot, and may still get the Fuel as a Captive. F2403 FAQ: "the limit of resource slots refers only to giving resources" (judge 209)
  const gifts = (to: number) => (g.options({ t: "arbiter", seat: 0, room: [0, 1, 0] }) ?? []).flatMap((c) => (c.kind === "bestow" && c.what === "resource" && c.to === to ? [c.k] : []));
  assert.deepEqual([gifts(1), gifts(2)], [[SYMPATHY, VAULT], [VAULT]]);
  // "After scoring, you must scrap 1 Monopoly you have and all of your resources of that Monopoly type."
  g.riches(0, RESOURCES.indexOf("psionic"));
  assert.equal(g.sympathy, 0);
});

// RULINGS.md: "A steal outside battle can take them. A raid can't"
test("F2002 Green Vault: a steal outside battle reaches its resources, frozen or not", () => {
  const g = start();
  g.era = 3;
  g.fate[0] = "F20";
  g.thirdSetup(0);
  const p = g.players[0];
  [p.outrage, p.slots] = [[], p.slots.map(() => null)];
  g.gain(0, "fuel");
  g.apply({ kind: "freeze" });
  const rob = { t: "rob", seat: 1, what: "fuel", n: 1, optional: false } as const;
  const steals = () => (g.options({ ...rob }) ?? []).filter((c) => c.kind === "steal" && c.from === 0);
  // the April 2024 campaign rulebook, p. 27: "Rivals can steal and take frozen resources, including for the Imperial Demand". The user ruled so on 2026-12-28
  assert.deepEqual([steals(), g.stealable(0, "fuel")], [[{ kind: "steal", from: 0, slot: VAULT }], true]);
  p.lore = p.lore.filter((x) => x !== "F2002");
  assert.deepEqual([steals(), g.stealable(0, "fuel")], [[{ kind: "steal", from: 0, slot: VAULT }], true]);
  assert.equal(describe(g, 1, steals()[0]), "Steal fuel from seat 1's Green Vault");
  const had = g.owned(1, "fuel");
  g.stack = [{ ...rob }];
  g.apply(steals()[0]);
  assert.deepEqual([g.vault, g.owned(1, "fuel")], [[], had + 1]);
  // a raid has no keys for them
  g.vault = ["fuel"];
  g.keeper = 0;
  const s = g.fresh.findIndex((row) => row[1]);
  g.battle = { attacker: 1, defender: 0, system: s, roll: face(""), razed: [], fresh: true, assaults: 0, assault: null };
  assert.ok(!(g.options({ t: "raid", keys: 4 }) ?? []).some((c) => c.kind === "steal" && c.slot === VAULT));
});

test("F2404 Judge's Chosen: the Judge's Flagship attacks for the Chosen with its starports' dice, and takes their hits on its Armor and Upgrades", () => {
  // the user ruled 2026-12-21: the Flagship collects its starports' dice. 20.4: "When attacking with a Flagship, its Armor and Upgrades are hit like ships"
  const g = start();
  g.era = 3;
  g.fate[0] = "F24";
  g.thirdSetup(0);
  g.chosen = 1;
  g.regent.fill(false);
  const s = g.fresh.findIndex((row, s) => s < SYSTEMS && !isGate(s) && row[0] > 0 && !row[1] && !g.damaged[s][1]);
  const f = { system: s, upgrades: [port(), null, port(), null, null, null], armor: [null, null, port(), null, null, null] };
  g.flagship[0] = f;
  const loyal = g.ships(s, 0);
  const plain = g.extraDice(1, s);
  g.battle = { attacker: 1, defender: 2, system: s, roll: face(""), razed: [], fresh: true, assaults: 0, assault: null, judged: true };
  assert.equal(g.extraDice(1, s) - plain, loyal + 3 - 1);
  g.stack = [{ t: "hits", on: "attacker", n: 1 }];
  const targets = g.options(g.stack[0])!.flatMap((c) => (c.kind === "hit" ? [c.target] : []));
  assert.ok(targets.includes("judged flagship 0") && targets.includes("judged flagship 2"));
  g.apply({ kind: "hit", target: "judged flagship 2" });
  assert.deepEqual([f.armor[2]!.damaged, f.upgrades[2]!.damaged], [true, false]);
});

test("F2404 Judge's Chosen: builds their own ships at the Judge's Flagship, 2 with its Ship Crane, and taxes with its Control Array", () => {
  // F2404 FAQ: "You could use their Flagship to build ships, Catapult move, tax using Control Array, etc."
  const g = start();
  g.era = 3;
  g.fate[0] = "F24";
  g.thirdSetup(0);
  g.chosen = 1;
  g.regent.fill(false);
  const s = g.buildings.findIndex((bs, s) => s < SYSTEMS && !g.fresh[s][g.E] && bs.some((b) => b?.kind === "city"));
  const slot = g.buildings[s].findIndex((b) => b?.kind === "city");
  g.buildings[s][slot]!.owner = 2;
  const gate = s - (s % 4);
  const city = { kind: "city" as const, damaged: false };
  g.flagship[0] = { system: gate, upgrades: [null, null, city, null, port(), null], armor: Array(6).fill(null) };
  g.fresh[gate][0]++;
  g.players[0].ships--;
  const crane = () => g.actions(1, ["build"]).filter((c) => c.kind === "build" && c.flagship && c.judged);
  assert.deepEqual(crane(), [{ kind: "build", system: gate, piece: "ship", flagship: true, judged: true }]);
  const ships = g.players[1].ships;
  g.act(1, crane()[0]);
  g.act(1, crane()[0]);
  assert.deepEqual([crane(), g.players[1].ships, g.ships(gate, 1)], [[], ships - 2, 2]);
  assert.ok(!g.actions(2, ["build"]).some((c) => c.kind === "build" && c.judged));
  // Control Array: any city in the cluster, without a Captive
  assert.ok(g.actions(1, ["tax"]).some((c) => c.kind === "tax" && c.system === s && c.slot === slot));
  g.act(1, { kind: "tax", system: s, slot });
  assert.equal(g.players[1].captives[2], 0);
});

test("each Faithful card in the Court goes by its number and pips", () => {
  const g = new Campaign({ players: 3, rng: mulberry32(1), policies: randomPolicy });
  g.court = [3, 9].map((k) => ({ card: FAITH(k), agents: [0, 0, 0] }));
  const who = (s: number) => ["Red", "Teal", "Gold"][s];
  assert.equal(describe(g, 0, { kind: "influence", card: 0 }, who), "Influence Faithful 3 ✦✦✦");
  assert.equal(describe(g, 0, { kind: "secure", card: 1 }, who), "Secure Faithful 9 ✦");
  assert.equal(say("0 gains FAITH3", who), "Red gains Faithful 3 ✦✦✦");
});

test("the log says an action the engine took as the only option", () => {
  const who = (s: number) => ["Red", "Teal", "Gold"][s];
  const log = (c: Choice, lines: string[]) => unsaid(c, lines).flatMap((l) => say(l, who) ?? []);
  assert.deepEqual(log({ kind: "spend", slot: 1, as: "material" }, ["1 builds a ship at 6.1"]), ["Teal builds a ship at 6 material"]);
  assert.deepEqual(log({ kind: "build", system: 21, piece: "ship" }, ["1 builds a ship at 6.1"]), []);
  assert.deepEqual(log({ kind: "tax", system: 21, slot: 0 }, ["1 taxes 6.1", "1 secures BC01"]), ["Teal secures Loyal Engineers"]);
  assert.deepEqual(log({ kind: "spend", slot: 1, as: "material" }, ["1 repairs imperial at 6.1"]), ["Teal repairs an Imperial ship at 6 material"]);
  assert.deepEqual(log({ kind: "repair", system: 21, piece: "ship" }, ["1 repairs ship at 6.1"]), []);
  const card = { suit: "aggression", number: 5, pips: 2 } as const;
  assert.deepEqual(log({ kind: "play", card, mode: "copy" }, ["1 copy", "2 copy"]), ["Gold copies"]);
  assert.deepEqual(log({ kind: "play", card, mode: "pivot" }, ["1 pivot 5Agg", "2 copy"]), ["Gold copies"]);
});

test("an action splits into its row and its button", () => {
  const tax = { kind: "tax", system: 1, slot: 0 } as const;
  assert.deepEqual(row(tax, "Tax a Rival's city at 1 weapon like it's Loyal (supply empty)"), ["Tax a Rival's city like it's Loyal at", "1 weapon (supply empty)"]);
  assert.deepEqual(row({ kind: "build", system: 1, piece: "city" }, "Build a cloud city at 5 relic, paying relic"), ["Build", "A cloud city at 5 relic, paying relic"]);
  assert.deepEqual(row({ kind: "captive", owner: 1, resource: null }, "Return a Captive of Teal"), ["Return a Captive of Teal for", "Nothing"]);
  assert.deepEqual(row({ kind: "bestow", to: 1, what: "resource", owner: 0, k: 0 }, "Give psionic to Teal"), ["Give psionic to", "Teal"]);
  assert.deepEqual(row({ kind: "manipulate", rival: 1, take: 0, give: 3 }, "Take 2 Mobilization from Teal for my 5 Aggression"), ["Take 2 Mobilization from Teal for my", "5 Aggression"]);
  assert.deepEqual(row({ kind: "secure", card: 0 }, "Secure Call to Action"), ["Secure", "Call to Action"]);
  assert.deepEqual(row({ kind: "anoint", seat: 1 }, "Name Teal the Judge's Chosen"), ["Name the Judge's Chosen", "Teal"]);
  assert.deepEqual(row({ kind: "spend", slot: 0, as: "relic", empty: true }, "Spend relic ⚷⚷⚷ without an action"), ["Spend without an action", "relic ⚷⚷⚷"]);
  assert.deepEqual(row({ kind: "prelude", card: "BC09", empty: true }, "Discard Silver-Tongues with no effect"), ["Discard with no effect", "Silver-Tongues"]);
  assert.equal(row({ kind: "done" }, "End my turn"), null);
  const g = new Campaign({ players: 3, rng: mulberry32(1), policies: randomPolicy });
  g.players[0].slots = ["material", "material", null, null, "fuel", null];
  const spend = (slot: number, as: Resource) => describe(g, 0, { kind: "spend", slot, as });
  assert.deepEqual(
    [0, 1].map((slot) => row({ kind: "spend", slot, as: "material" }, spend(slot, "material"))),
    [
      ["Spend", "material ⚷⚷⚷ to build or repair"],
      ["Spend", "material ⚷ to build or repair"],
    ],
  );
  assert.ok(!spend(4, "fuel").includes("⚷"));
});

test("only the two players in a Farseers swap see its cards", () => {
  const g = new Campaign({ players: 3, rng: mulberry32(1), policies: randomPolicy });
  const who = (s: number) => ["Red", "Teal", "Gold"][s];
  const [give, take] = [g.players[0].hand[0], g.players[1].hand[0]];
  assert.equal(faceDown(g, { kind: "swap", seat: 1, give, take }, 2, who), "Swap a card with Teal");
  assert.equal(faceDown(g, { kind: "swap", seat: 1, give, take }, 1, who), null);
  assert.equal(faceDown(g, { kind: "toss", card: give }, 1, who), "Discard a card");
});

test("the end says why the winner won", () => {
  const g = new Campaign({ players: 3, rng: mulberry32(1), policies: randomPolicy });
  const who = (s: number) => ["Red", "Teal", "Gold"][s];
  assert.equal(ended(g, who), null);
  [g.fate, g.objective, g.era] = [["F23", "F14", "F4"], [0, 0, 0], 3];
  [24, 64, 71].forEach((power, s) => (g.players[s].power = power));
  const lines: string[] = [];
  g.log = (line) => lines.push(line);
  g.verdict();
  assert.equal(g.winner, 0);
  assert.ok(lines.includes("0 finishes the final objective"));
  assert.deepEqual(ended(g, who), ["Red won as the Conspirator", "Red finished the final objective with Conspiracies. That wins at once, whatever the Power."]);
  for (const { id } of ALL_FATES.filter((f) => dealtIn(f.id) === 3)) {
    g.fate[0] = id;
    assert.doesNotMatch(ended(g, who)!.join(" "), /undefined/, id);
  }
  g.objective[0] = 1;
  g.finish(g.order());
  assert.deepEqual(ended(g, who), ["Gold won with 71 Power", "Act III ended with nobody finishing a C Fate's final objective, so the most Power won."]);
  g.players[1].power = 71;
  g.finish(g.order());
  assert.match(ended(g, who)!.join(" "), /^Gold won with 71 Power.*An A Fate wins a tie over a B Fate/);
});

test("Mass Uprising in a campaign offers its clusters, and Free States Revolt its own choices", () => {
  const g = new Campaign({ players: 3, rng: mulberry32(1), policies: randomPolicy });
  assert.ok(g.options({ t: "uprising", seat: 0 })!.every((c) => c.kind === "cluster"));
  assert.ok(g.options({ t: "freeing", seat: 0 })!.some((c) => c.kind === "mutiny"));
});

test("a Demand names who pays when the First Regent picks", () => {
  const g = new Campaign({ players: 3, rng: mulberry32(1), policies: randomPolicy });
  const who = (s: number) => ["Red", "Teal", "Gold"][s];
  g.stack = [{ t: "demand", seat: 0, from: 1 }];
  const words = describe(g, 0, { kind: "demand", resource: "fuel" }, who);
  assert.equal(words, "Take Teal's fuel");
  assert.deepEqual(row({ kind: "demand", resource: "fuel" }, words), ["Take Teal's", "fuel"]);
});

test("a Crisis that changes the map says what it did", () => {
  const who = (s: number) => ["Red", "Teal", "Gold", "the Empire", "the Blight", "the Free States"][s];
  const said = (id: string) => {
    const g = start();
    g.era = 3;
    g.fate[0] = "F22";
    g.thirdSetup(0);
    g.blocked.fill(false);
    g.regent = [false, true, true];
    for (let s = 0; s <= TWISTED; s++) for (let o = 0; o <= g.B; o++) lift(g, s, o);
    for (const s of [5, 6, TWISTED])
      for (const o of [0, 1, g.E, g.B]) {
        [g.fresh[s][o], g.damaged[s][o]] = [1, 2];
        if (o === g.E) g.imperial -= 3;
        else if (o === g.B) g.blight -= 3;
        else g.players[o].ships -= 3;
      }
    g.buildings[5] = [
      { owner: 1, kind: "city", damaged: false },
      { owner: 0, kind: "starport", damaged: true },
    ];
    g.cadres = [{ at: 5, worn: 0, by: null }];
    g.golems = [0, 1, 2, 3].map((kind) => ({ kind, system: null, seat: 0, slot: 0, awake: true }));
    g.rolled = { symbol: 1, edict: false, cluster: 1 };
    const card = CAMPAIGN_CARDS.get(id)!;
    g.court = [{ card, agents: [0, 0, 0] }, ...g.court];
    const lines: string[] = [];
    g.log = (line) => lines.push(line);
    const was = JSON.stringify([g.fresh, g.damaged, g.buildings]);
    g.crisis(card);
    assert.notEqual(JSON.stringify([g.fresh, g.damaged, g.buildings]), was, id);
    return lines.flatMap((l) => say(l, who) ?? []);
  };
  const lost = (whose: string) => `destroys ${whose} damaged ships: 2 at 2 ${TYPE[5]}, 2 at 2 ${TYPE[6]}, 2 at the Twisted Passage`;
  const fixed = (whose: string) => `repairs ${whose} ships: 2 at 2 ${TYPE[5]}, 2 at 2 ${TYPE[6]}, 2 at the Twisted Passage`;
  assert.deepEqual(said("F511"), [`Unstable Warrior ${lost("Red's")}`]);
  assert.deepEqual(
    said("F510"),
    ["Teal's", "the Empire's"].map((x) => `Unstable Protector ${fixed(x)}`),
  );
  assert.deepEqual(said("F509"), [`Unstable Seeker moves Red's ships to 2 gate: 3 from 2 ${TYPE[5]}`]);
  assert.deepEqual(
    said("BC26"),
    ["Red's", "Teal's", "the Empire's"].map((x) => `Mass Uprising ${lost(x)}`),
  );
  assert.deepEqual(said("RA07"), [`Tax Riots damages Teal's city at 2 ${TYPE[5]}`]);
  assert.deepEqual(said("RA08"), [`Starport Strikes destroys Red's starport at 2 ${TYPE[5]}`]);
  assert.deepEqual(said("F710"), [`Red replaces the Empire's ships: 3 at 2 ${TYPE[5]}, 3 at 2 ${TYPE[6]}`]);
  assert.deepEqual(
    said("F2206"),
    ["Red's", "Teal's", "the Empire's"].flatMap((x) => [`Passage Storms destroys ${x} damaged ships: 2 at the Twisted Passage`, `Passage Storms damages ${x} ships: 1 at the Twisted Passage`]),
  );
  const looms = said("CC15");
  assert.equal(looms[0], `Blight Looms repairs Blight: 2 at 2 ${TYPE[5]}, 2 at 2 ${TYPE[6]}`);
  assert.match(looms[1], /^Blight Looms places damaged Blight: 1 at 1 \w+, 1 at 3 /);
});

test("a step nobody picked says what it changed", () => {
  const who = (s: number) => ["Red", "Teal", "Gold", "the Empire", "the Blight", "the Free States"][s];
  const said = (set: (g: Campaign) => void) => {
    const g = start();
    g.buildings.forEach((bs) => bs.forEach((b, i) => b?.owner === 0 && b.kind === "city" && (bs[i] = null)));
    g.buildings[5] = [{ owner: 0, kind: "city", damaged: false }, null];
    g.players[0].slots = ["fuel", null, null, null, null, null];
    g.govern = ["escalation", "war", "peace"];
    g.stack = [{ t: "act", seat: 0 }];
    set(g);
    const lines: string[] = [];
    g.log = (line) => lines.push(line);
    g.decision();
    return lines.flatMap((l) => say(l, who) ?? []);
  };
  // Song of Freedom's Crisis, with one city to free
  assert.deepEqual(
    said((g) => g.stack.push({ t: "anthem", seat: 0 })),
    [`Red's city at 2 ${TYPE[5]} is freed`],
  );
  assert.deepEqual(
    said((g) => g.stack.push({ t: "demand", seat: 1, from: 0 })),
    ["Red loses 1 fuel"],
  );
  assert.deepEqual(
    said((g) => g.stack.push({ t: "vox", seat: 0, card: CAMPAIGN_CARDS.get("F1307")! }) && (g.players[1].trophies[g.B][SHIP] = 2) && g.court.push({ card: CAMPAIGN_CARDS.get("F1307")!, agents: [0, 0, 0] })),
    ["Teal gains 4 Power"],
  );
  // a Demand for what Red doesn't have
  assert.deepEqual(
    said((g) => ((g.players[0].slots[0] = null), g.stack.push({ t: "demand", seat: 1, from: 0 }))),
    ["Red gives Teal a Favor"],
  );
  assert.deepEqual(
    said((g) => ((g.govern = ["war", "peace", "escalation"]), (g.regent[2] = false), (g.players[0].captives[2] = 1), g.stack.push({ t: "demand", seat: 1, from: 0 }))),
    ["Red loses 1 Captive", "Teal gains 1 Captive"],
  );
});

test("the log counts ships repaired and agents captured", () => {
  const who = (s: number) => ["Red", "Teal", "Gold"][s];
  assert.equal(say("1 repairs 2 ships at 1.1", who), "Teal repairs 2 ships at 1 weapon");
  assert.equal(say("1 repairs ship at 1.1", who), "Teal repairs a ship at 1 weapon");
  assert.equal(say("0 captures 2 agents of 1", who), "Red captures 2 agents of Teal");
});

test("F2404 Judge's Chosen: a Repair action repairs one damaged Upgrade or Armor on the Judge's Flagship", () => {
  // F2404: "You may take actions with the Judge's Loyal ships." Its FAQ: "The Judge's Flagship is indeed their Loyal ship."
  // 20.3.2: "When you repair your Flagship, repair an Upgrade or Armor."
  const g = start();
  g.era = 3;
  g.fate[0] = "F24";
  g.thirdSetup(0);
  g.chosen = 1;
  const hurt = () => ({ kind: "city" as const, damaged: true });
  g.flagship[0] = { system: 0, upgrades: [null, null, hurt(), null, null, null], armor: [null, null, hurt(), null, null, null] };
  const refits = (seat: number) => g.actions(seat, ["repair"]).filter((c) => c.kind === "refit");
  assert.deepEqual(refits(1), [
    { kind: "refit", slot: 2, armor: true, owner: 0 },
    { kind: "refit", slot: 2, armor: false, owner: 0 },
  ]);
  assert.deepEqual(refits(2), []);
  g.act(1, refits(1)[0]);
  assert.deepEqual([g.flagship[0]!.armor[2]!.damaged, g.flagship[0]!.upgrades[2]!.damaged], [false, true]);
  assert.deepEqual(refits(1), [{ kind: "refit", slot: 2, armor: false, owner: 0 }]);
});

test("F2404 Judge's Chosen: uses the Judge's Slipstream Drive and their own, once each a turn", () => {
  // F2404 FAQ: "You could use their Flagship to build ships, Catapult move". The user ruled 2026-12-27: each Drive once a turn
  const g = start();
  g.era = 3;
  g.fate[0] = "F24";
  g.thirdSetup(0);
  g.chosen = 1;
  g.regent.fill(false);
  for (let s = 0; s < SYSTEMS; s++) for (let o = 0; o <= g.B; o++) lift(g, s, o);
  const drive = () => ({ system: 1, upgrades: [port(), null, null, null, null, null], armor: Array(6).fill(null) });
  g.flagship[0] = drive();
  g.flagship[1] = { ...drive(), system: 5 };
  g.fresh[1] = g.fresh[1].map((_, o) => (o === 0 ? 2 : o === 1 ? 1 : 0));
  g.fresh[5][1] = 1;
  turn(g, 1);
  g.turn!.prelude = true;
  g.stack = [{ t: "act", seat: 1 }];
  const slips = () => g.preludes(1).filter((c) => c.kind === "slipstream");
  // the Judge's Drive moves their Flagship alone, or the ships beside it
  const theirs = slips().filter((c) => c.by === 0 && c.to === 0);
  assert.deepEqual(
    theirs.map((c) => [c.fresh, c.judged ?? null]),
    [
      [0, [1, 0, true]],
      [1, null],
      [1, [1, 0]],
      [0, [1, 0]],
    ],
  );
  const who = (s: number) => ["Red", "Teal", "Gold"][s];
  assert.equal(describe(g, 1, theirs[0], who), "Slipstream the Judge's Flagship to 1 gate with Red's Drive");
  g.apply(theirs[0]);
  // a Catapult: through the gate, with none of the Chosen's ships
  const on = g.decision()!.options.find((c) => c.kind === "move" && c.to === 4);
  assert.ok(on);
  g.apply(on);
  assert.deepEqual([g.flagship[0]!.system, g.flagship[1]!.system, g.fresh[1][0]], [4, 5, 1]);
  g.stack = [{ t: "act", seat: 1 }];
  assert.ok(slips().length && slips().every((c) => c.by === undefined));
  g.apply(slips().find((c) => c.flagship && c.to === 4)!);
  assert.equal(g.flagship[1]!.system, 4);
  g.stack = [{ t: "act", seat: 1 }];
  assert.deepEqual(slips(), []);
});

test("F1202 Pirate Hoard: a Cartel's Prelude steals with a full board, and the resource may go on the Hoard", () => {
  // FAQ on 9.3.1: cards that hold resources "effectively 'have resource slots' reserved only for those resources"
  const g = start();
  const [p, q] = g.players;
  p.lore = [...p.lore, "F1202"];
  p.slots = p.slots.map(() => "fuel" as const);
  p.guild.push(court("BC03"));
  q.slots = q.slots.map((_, i) => (i ? null : "material"));
  g.stack = [{ t: "rob", seat: 0, what: "material", n: 1, optional: false }];
  g.apply(g.options(g.stack[0])!.find((c) => c.kind === "steal" && c.from === 1)!);
  assert.equal(
    g.decision()!.options.some((c) => c.kind === "stow" && c.card),
    true,
  );
  g.apply({ kind: "stow", card: true });
  assert.deepEqual([g.hoard, q.slots[0], p.slots.every((r) => r === "fuel")], [["material"], null, true]);
});

test("F505 Golems: a spent Golem never goes on a Rival's Pirate Hoard", () => {
  // FAQ on 9.3.1: the Hoard's slots are "reserved only for those resources". Golems FAQ: "Are Golems resources? Nope!"
  const g = start();
  g.players[1].lore = [...g.players[1].lore, "F1202"];
  for (const p of g.players) p.slots = p.slots.map(() => "fuel" as const);
  assert.deepEqual(g.lodgings(0), []);
});

// 2.2.6: the second Power marker is "used in expansions to track negative Power"
test("21.1.2 Resolve Fate: a failed objective can take a player's Power below 0", () => {
  const g = start();
  g.players[0].power = 3;
  g.objective[0] = 8;
  g.intermission();
  assert.equal(g.players[0].power, -5);
});
test("17.1.3 Leave the Empire: the last First Regent can go below 0 Power", () => {
  const g = start();
  g.regent = [true, false, false];
  g.first = 0;
  g.players[0].power = 2;
  g.trust = ["fuel", "fuel", "relic", "relic"];
  g.outlaw(0);
  assert.deepEqual([g.players[0].power, g.trust, g.first], [-2, [], null]);
});

// F706's FAQ: "Can a Regent with Rogue Admiral attack the Empire alone? Yes. In this case, the Empire defends with all Imperial ships in the battle system."
test("F706 Rogue Admirals: a Regent attacks the Empire with Loyal ships alone", () => {
  const g = start();
  g.regent = [true, true, true];
  const s = g.fresh.findIndex((row) => row[0] > 0);
  g.imperial -= 2 - g.fresh[s][g.E];
  g.fresh[s][g.E] = 2;
  const attacks = () => g.actions(0, ["battle"]).filter((c) => c.kind === "battle" && c.system === s && c.defender === g.E);
  assert.deepEqual(attacks(), []);
  g.players[0].guild.push(CAMPAIGN_CARDS.get("F706")!);
  assert.ok(attacks().length);
  assert.ok(attacks().every((c) => c.kind === "battle" && !c.imperial && c.assault + c.skirmish + c.raid <= g.ships(s, 0) + g.extraDice(0, s)));
});

test("the log's scoring reads the same with a player below 0 Power", () => {
  assert.deepEqual("warlord: 1 0 3 → -18 29 15 +0 8 0".match(SCORED)?.slice(1), ["warlord", "1 0 3", undefined, "-18 29 15", "0 8 0"]);
  assert.deepEqual("Act 1 ends: Power 0 34 -3, objectives 18 2 3, then -18 16 -6".match(ACT_ENDS)?.slice(1), ["0 34 -3", "18 2 3", "-18 16 -6"]);
});

test("21.1.1 Resolve Fate: a Resolution card's choices come before the Court and the pieces are cleared", () => {
  // 21: "Resolve all of the following steps in order." 21.1.1: "Each player resolves the Resolution card in their Fate Set for the current Act."
  const into = (g: Campaign) => {
    for (let d = g.decision()!; g.stack.at(-1)!.t !== "lead"; d = g.decision()!) g.apply(d.options[0]);
  };
  // F904: "Build 1 Upgrade or Armor on your Flagship board, ignoring the need to be at a specific planet."
  {
    const g = fated("F9");
    const home = g.buildings.findIndex((bs) => bs.some((b) => b?.owner === 0));
    g.stack.push({ t: "flagship", seat: 0 });
    g.apply({ kind: "flagship", system: home });
    g.imperial += g.fresh[home][g.E];
    g.fresh[home][g.E] = 0;
    g.objective = [0, 5, 5];
    g.court[1].agents[1] = 1;
    g.players[1].agents--;
    g.turn = null;
    g.stack = [{ t: "intermission" }];
    const d = g.decision()!;
    assert.ok(d.options.length && d.options.every((c) => c.kind === "outfit"));
    assert.deepEqual([d.seat, g.era, g.court[1].agents[1]], [0, 2, 1]);
    g.apply({ kind: "outfit", slot: 2, armor: false, piece: "starport" });
    assert.equal(g.decision()!.options[0].kind, "fate");
    assert.equal(
      g.court.reduce((x, c) => x + c.agents[1], 0),
      0,
    );
    into(g);
    assert.deepEqual([g.era, g.flagship[0]!.upgrades[2]], [3, { kind: "starport", damaged: false }]);
    census(g);
  }
  // F1204: "You may place any resources from it onto your player board. Return all resources remaining on it to the supply."
  {
    const g = fated("F12");
    const p = g.players[0];
    for (const x of p.slots) if (x) g.supply[x]++;
    p.slots.fill(null);
    g.hoard = ["relic", "weapon"];
    g.supply.relic--;
    g.supply.weapon--;
    g.objective = [0, 5, 5];
    g.turn = null;
    g.stack = [{ t: "intermission" }];
    assert.deepEqual([...new Set(g.decision()!.options.map((c) => c.kind))], ["stop", "stash", "spend"]);
    assert.equal(g.era, 2);
    g.apply({ kind: "stash", r: "relic" });
    g.decision();
    g.apply({ kind: "stop" });
    assert.equal(g.decision()!.options[0].kind, "fate");
    assert.deepEqual([g.hoard, p.slots.includes("relic")], [[], true]);
    into(g);
    assert.equal(g.era, 3);
    census(g);
  }
});

test("Vow of Survival: the Bunkers may keep Material and Fuel in the Survivalist's Captives", () => {
  // RULINGS.md: "Material and Fuel in Captives are Captives."
  // F1802: "When returning Captives, you keep 1 Captive for each Bunker on the map."
  const ends = (bunkers: number[]) => {
    const g = start();
    g.era = 3;
    g.fate[0] = "F18";
    g.thirdSetup(0);
    g.bunkers = bunkers;
    g.worn = bunkers.map(() => 0);
    g.markers.forEach((m) => (m.box = null));
    g.markers[0].box = "tyrant";
    g.players[0].captives[1] = 1;
    g.players[1].agents--;
    g.cells[0] = ["fuel", "material"];
    g.supply.fuel--;
    g.supply.material--;
    g.chapter = 1;
    g.endChapter();
    return g;
  };
  const planets = TYPE.flatMap((r, s) => (r ? [s] : []));
  const g = ends(planets.slice(0, 1));
  const p = g.players[0];
  const vow = g.stack.findLast((t) => t.t === "vow")!;
  assert.deepEqual([vow, p.captives, g.cells[0]], [{ t: "vow", seat: 0, left: 1, safe: [0, 1, 0], cells: ["fuel", "material"] }, [0, 0, 0], []]);
  g.stack = [vow];
  assert.deepEqual(g.options(vow), [
    { kind: "claim", what: "captive", of: 1, k: AGENT },
    { kind: "claim", what: "captive", of: 0, k: AGENT, crate: "fuel" },
    { kind: "claim", what: "captive", of: 0, k: AGENT, crate: "material" },
  ]);
  assert.equal(describe(g, 0, { kind: "claim", what: "captive", of: 0, k: AGENT, crate: "fuel" }), "Keep the fuel in your Captives");
  const material = g.supply.material;
  g.apply({ kind: "claim", what: "captive", of: 0, k: AGENT, crate: "fuel" });
  g.decision();
  assert.deepEqual([p.captives, g.cells[0], g.supply.material, g.stack], [[0, 0, 0], ["fuel"], material + 1, []]);
  census(g);
  // a Bunker for each Captive keeps them all, with nobody asked
  const all = ends(planets.slice(0, 3));
  assert.deepEqual([all.players[0].captives, all.cells[0], all.stack.some((t) => t.t === "vow")], [[0, 1, 0], ["fuel", "material"], false]);
});

test("Building Bunkers: a Rival who destroys a Bunker may scrap Material or Fuel in the Survivalist's Captives", () => {
  // F1803: "When a Rival destroys a Bunker, they scrap 1 Captive that you have."
  const g = start();
  g.era = 3;
  g.fate[0] = "F18";
  g.thirdSetup(0);
  const p = g.players[0];
  const s = TYPE.findIndex(Boolean);
  g.bunkers = [s];
  g.worn = [3];
  p.captives = [0, 1, 0];
  g.players[1].agents--;
  g.cells[0] = ["fuel"];
  g.supply.fuel--;
  g.stack = [];
  g.hit(s, 0, "bunker", 2);
  const d = g.decision()!;
  assert.deepEqual(
    [d.seat, d.options],
    [
      2,
      [
        { kind: "eat", of: 1 },
        { kind: "eat", of: 0, crate: "fuel" },
      ],
    ],
  );
  assert.equal(describe(g, 2, d.options[1]), "Scrap the fuel in seat 1's Captives");
  const fuel = g.supply.fuel;
  g.apply(d.options[1]);
  assert.deepEqual([p.captives, g.cells[0], g.supply.fuel, g.removed[RESOURCES.indexOf("fuel")]], [[0, 1, 0], [], fuel, 1]);
  // with no other Captive, the one resource goes without a choice
  p.captives = [0, 0, 0];
  g.players[1].agents++;
  g.cells[0] = ["material"];
  g.supply.material--;
  g.bunkers = [s];
  g.worn = [3];
  g.stack = [];
  g.hit(s, 0, "bunker", 2);
  assert.deepEqual([g.cells[0], g.removed[RESOURCES.indexOf("material")], g.stack], [[], 1, []]);
});
