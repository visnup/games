import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { test } from "node:test";
import { load, save } from "./board.ts";
import { type Card, MACHINES, type Suit } from "./cards.ts";
import { RESOURCES, type Resource, SLOTS, TYPE } from "./map.ts";

process.env.KIT = "1";
process.env.HALLS = "1";
const { Campaign, TWISTED } = await import("./campaign.ts");
const { VAULTS_COURT } = await import("./vaults.ts");
const { CAMPAIGN_CARDS } = await import("./fates.ts");
const { describe } = await import("./describe.ts");
const { NEW_FATES } = await import("./halls.ts");
const { AGENT, mulberry32 } = await import("./game.ts");

const { DICE } = await import("./game.ts");
const HIT = DICE.skirmish.findIndex((f) => f.hit);
const MISS = DICE.skirmish.findIndex((f) => !f.hit);

type Kind<K> = Extract<import("./game.ts").Choice, { kind: K }>;

function start(fate: string, era: 2 | 3, seat = 0) {
  const g = new Campaign({ players: 3, rng: mulberry32(7), first: 0, fates: ["F2", "F3", "F6"] });
  for (let d = g.decision()!; g.stack.at(-1)!.t !== "lead"; d = g.decision()!) g.apply(d.options[0]);
  g.era = era;
  g.fate[seat] = fate;
  if (era === 2) g.secondSetup(seat);
  else g.thirdSetup(seat);
  return g;
}
type G = ReturnType<typeof start>;

const rigged = (g: G, ...faces: number[]) => (g.die = () => faces.shift()!);
/** Gives `seat` an Aggression turn of `pips`. */
function turn(g: G, seat: number, pips = 2) {
  g.stack = [{ t: "turn", seat, card: { suit: "aggression", number: 2, pips }, suit: "aggression", pips, mode: "surpass" }];
  g.played = [{ seat: 0, card: { suit: "aggression", number: 2, pips }, up: true }];
  g.decision();
}
const kinds = (g: G) => g.decision()!.options.map((c) => c.kind);
const pick = <K extends string>(g: G, kind: K, test: (c: Kind<K>) => boolean = () => true) => {
  const c = g.decision()!.options.find((c) => c.kind === kind && test(c as Kind<K>));
  assert.ok(c, `no ${kind} in ${[...new Set(kinds(g))]}`);
  g.apply(c);
};
const card = (id: string) => VAULTS_COURT.find((c) => c.id === id) ?? CAMPAIGN_CARDS.get(id)!;

// The user ruled on 2026-12-30: each Act's new Fates are shuffled in with that Act's old ones, in place of going on top. On top, the first seat always got both of Act I's.
test("the new Fates: a table that asks for them shuffles them in with the Act's old ones, and no other table meets them", () => {
  const deal = (halls: boolean, seed: number) => new Campaign({ players: 3, rng: mulberry32(seed), first: 0, halls }).offered;
  const act = (halls: boolean, seed: number) => {
    const g = new Campaign({ players: 3, rng: mulberry32(seed), first: 0, halls });
    g.stack = [];
    g.objective.fill(1);
    g.fate = ["F1", "F2", "F3"];
    g.intermission();
    return g.order().map((seat) => g.offered[seat]);
  };
  const seeds = Array.from({ length: 40 }, (_, i) => i + 1);
  for (const [n, offers] of [
    [1, deal],
    [2, act],
  ] as const) {
    const news = NEW_FATES.filter((f) => f.act === n).map((f) => f.id);
    const first = seeds.map((seed) => offers(true, seed)[0].filter((f) => news.includes(f)).length);
    const later = seeds.map(
      (seed) =>
        offers(true, seed)
          .slice(1)
          .flat()
          .filter((f) => news.includes(f)).length,
    );
    assert.ok(first.some((k) => k === 0) && later.some(Boolean), `Act ${n}`);
    assert.ok(
      !seeds.some((seed) =>
        offers(false, seed)
          .flat()
          .some((f) => news.includes(f)),
      ),
      `Act ${n}`,
    );
  }
});

test("BO03 Clashes: each hit takes a Rival agent the Clasher picks, and each Rival's hit takes one of the Clasher's", () => {
  const g = start("F28", 2);
  g.court[1].agents = [2, 3, 1];
  const before = g.players.map((p) => p.trophies.map((t) => t[AGENT]));
  turn(g, 0);
  // the Boss rolls 3, seat 1 rolls 3, seat 2 rolls 1
  rigged(g, HIT, HIT, MISS, HIT, MISS, MISS, HIT);
  pick(g, "clash", (c) => (c as { card: number }).card === 1);
  assert.deepEqual([...new Set(kinds(g))], ["mug"]);
  pick(g, "mug", (c) => (c as { of: number }).of === 1);
  pick(g, "mug", (c) => (c as { of: number }).of === 2);
  g.decision();
  assert.deepEqual(g.court[1].agents, [0, 2, 0]);
  assert.equal(g.players[0].trophies[1][AGENT], before[0][1] + 1);
  assert.equal(g.players[0].trophies[2][AGENT], before[0][2] + 1);
  assert.equal(g.players[1].trophies[0][AGENT], before[1][0] + 1);
  assert.equal(g.players[2].trophies[0][AGENT], before[2][0] + 1);
});

test("RA12 Council Sympathizer: its Psionic returns to the supply once the card is gone, past Growing Discontent", () => {
  // 9.3.2: "If it is buried, discarded or scrapped, the resources on it return to the supply."
  const g = start("F26", 2);
  for (const p of g.players) p.guild = p.guild.filter((c) => c.id !== "RA12");
  g.discontent = [];
  g.sympathy = 2;
  const { psionic } = g.supply;
  g.recall();
  assert.deepEqual([g.sympathy, g.discontent, g.supply.psionic], [0, [], psionic + 2]);
});

test("BO03 Clashes: a player rolls at most the 6 skirmish dice", () => {
  // BO03: "You roll 1 skirmish die plus one per Loyal agent there, and Rivals roll 1 skirmish die per agent of theirs there."
  // 2.5.2: "There are 18 battle dice, 6 each of Assault, Skirmish, and Raid." judge 197: "the formula asks for 1 + 7 = 8 skirmish dice, so the player rolls 6."
  const g = start("F28", 2);
  g.court[1].agents = [7, 1, 0];
  turn(g, 0);
  rigged(g, HIT, HIT, HIT, HIT, HIT, HIT, HIT, MISS);
  pick(g, "clash", (c) => (c as { card: number }).card === 1);
  const mug = g.stack.find((t) => t.t === "mug")!;
  const surrender = g.stack.find((t) => t.t === "surrender")!;
  assert.deepEqual([mug.hits, surrender.hits[1]], [6, 1]);
});

test("BO03 Clashes: any player may Clash with a Loyal agent on the card, the Council included, and a Regent takes Regent Trophies there", () => {
  const g = start("F28", 2);
  const council = g.court.findIndex((c) => c.card.kind === "council");
  for (const c of g.court) c.agents = [0, 0, 0];
  g.court[council].agents = [1, 2, 0];
  g.regent = [true, true, true];
  turn(g, 1);
  rigged(g, HIT, MISS, MISS, MISS);
  assert.deepEqual(
    g.decision()!.options.flatMap((c) => (c.kind === "clash" ? [c.card] : [])),
    [council],
  );
  pick(g, "clash");
  g.decision();
  assert.equal(g.players[1].trophies[0][AGENT], 1);
  assert.equal(g.players[1].captives[0], 0);
});

test("BO03 Clashes: a card with no Rival agents has nothing to Clash with", () => {
  const g = start("F28", 2);
  for (const c of g.court) c.agents = [0, 0, 0];
  g.court[1].agents = [2, 0, 0];
  turn(g, 0);
  assert.ok(!kinds(g).includes("clash"));
});

test("BO02 Mob Captain: only the securing Rival fights, and without the most agents they lose the pip and don't secure", () => {
  const g = start("F28", 2);
  g.court[1].agents = [2, 3, 1];
  const secured = g.court[1].card;
  turn(g, 1);
  pick(g, "secure", (c) => (c as { card: number }).card === 1);
  assert.equal(g.decision()!.seat, 0);
  // 3 dice each, and none for seat 2
  rigged(g, HIT, HIT, MISS, MISS, MISS, MISS);
  pick(g, "ambush");
  g.decision();
  assert.equal(g.court[1].card, secured);
  assert.deepEqual(g.court[1].agents, [2, 1, 1]);
  assert.equal(g.players[0].trophies[1][AGENT], 2);
  assert.equal(g.decision()!.seat, 1);
  assert.equal(g.turn!.pips, 1);
});

test("BO02 Mob Captain: a Rival who still has the most agents secures the card, and the Boss may decline", () => {
  for (const fight of [true, false]) {
    const g = start("F28", 2);
    g.court[1].agents = [1, 3, 0];
    const secured = g.court[1].card;
    turn(g, 1);
    pick(g, "secure", (c) => (c as { card: number }).card === 1);
    rigged(g, MISS, MISS, MISS, MISS, MISS);
    pick(g, fight ? "ambush" : "stop");
    g.decision();
    assert.ok(!g.court.some((c) => c.card === secured));
    assert.equal(g.players[1].captives[0], 1);
  }
});

test("BO01 the Boss's Act II objective counts agent Trophies for Warlord and Weapon icons for Tyrant, doubled for a win", () => {
  const g = start("F28", 2);
  assert.equal(g.objective[0], 20);
  const p = g.players[0];
  p.trophies[1][AGENT] = 2;
  p.guild = [card("BO02")];
  p.slots = p.slots.map((_, i) => (i < 2 ? "weapon" : null));
  p.extra = [];
  const place = (a: number) => [a, 0, 0];
  const before = g.players.map((q) => q.power);
  g.scored("warlord", place(2), before);
  assert.equal(g.objective[0], 18);
  g.scored("warlord", place(1), before);
  assert.equal(g.objective[0], 14);
  const icons = 2 + g.players[0].guild.filter((c) => c.suit === "weapon").length;
  g.scored("tyrant", place(2), before);
  assert.equal(g.objective[0], 14 - icons);
});

test("BO05 Violent Rhetoric: in the Court it lets any lead card declare Warlord or Tyrant, and its Crisis makes the initiative holder declare one", () => {
  const g = start("F28", 2);
  g.court[1] = { card: card("BO05"), agents: [0, 0, 0] };
  g.players[0].hand = [{ suit: "aggression", number: 2, pips: 3 }];
  g.stack = [{ t: "lead" }];
  assert.deepEqual(
    g
      .decision()!
      .options.flatMap((c) => (c.kind === "lead" && c.declare ? [c.declare] : []))
      .toSorted(),
    ["tycoon", "tyrant", "warlord"],
  );
  g.stack = [];
  g.crisis(card("BO05"));
  const d = g.decision()!;
  assert.equal(d.seat, g.initiative);
  assert.deepEqual(d.options.map((c) => (c.kind === "declare" ? c.ambition : c.kind)).toSorted(), ["tyrant", "warlord"]);
  // with every marker placed, nobody can declare
  for (const m of g.markers) m.box = "keeper";
  g.stack = [{ t: "chapter" }];
  g.crisis(card("BO05"));
  assert.equal(g.stack.length === 1 || g.options(g.stack.at(-1)!) === null, true);
});

test("BO05 Violent Rhetoric: securing it steals a Weapon card, takes one from the discard pile or searches the deck, and it goes back in the deck", () => {
  const g = start("F28", 2);
  const [stolen, dropped, buried] = [card("KC13"), card("KC14"), card("KC11")];
  g.players[1].guild = [stolen];
  g.courtDiscard = [dropped];
  g.courtDeck = [...g.courtDeck.filter((c) => c.suit !== "weapon"), buried];
  g.court[1] = { card: card("BO05"), agents: [1, 0, 0] };
  g.stack = [{ t: "chapter" }];
  g.take(0, 1, "captives");
  const d = g.decision()!;
  assert.deepEqual(d.options.map((c) => (c.kind === "take" ? stolen.id : c.kind === "fetch" ? c.card : c.kind)).toSorted(), [stolen.id, dropped.id, buried.id].toSorted());
  g.apply(d.options.find((c) => c.kind === "fetch" && c.card === buried.id)!);
  assert.ok(g.players[0].guild.includes(buried));
  assert.ok([...g.courtDeck, ...g.court.map((c) => c.card)].some((c) => c.id === "BO05"));
});

test("BO10 The Mighty Do What they Will: every player's Weapon icons count for Tyrant", () => {
  const g = start("F28", 3);
  for (const p of g.players) [p.slots, p.guild, p.extra] = [p.slots.map(() => null), [], []];
  g.players[0].captives = [0, 2, 0];
  g.players[1].captives = [1, 0, 0];
  g.players[1].slots[0] = "weapon";
  g.players[1].guild = [card("KC13")];
  assert.deepEqual(
    g.players.map((p) => g.count("tyrant", p.seat)),
    [2, 3, 0],
  );
});

test("BO09 the Boss's grand ambitions: more agent Trophies and more Weapon icons than each Rival", () => {
  const g = start("F28", 2);
  g.era = 3;
  g.objective[0] = 0;
  for (const p of g.players) [p.slots, p.guild, p.extra] = [p.slots.map(() => null), [], []];
  g.players[0].trophies[1][AGENT] = 1;
  assert.deepEqual(g.grand(0), [true, false]);
  g.players[0].slots[0] = "weapon";
  assert.deepEqual(g.grand(0), [true, true]);
  g.players[2].trophies[0][AGENT] = 1;
  g.players[1].slots[0] = "weapon";
  assert.deepEqual(g.grand(0), [false, false]);
});

test("the Boss's Act II Resolution adds three Weapon cards, and Violent Rhetoric for a completed objective", () => {
  for (const done of [true, false]) {
    const g = start("F28", 2);
    g.objective[0] = done ? 0 : 3;
    g.courtDeck = [];
    g.conclude(0);
    assert.deepEqual(g.courtDeck.map((c) => c.id).toSorted(), [...(done ? ["BO05"] : []), "KC11", "KC13", "KC14"]);
  }
});

/** Puts a Spy of `owner`'s on `seat`'s card `id`. */
const spy = (g: G, owner: number, seat: number, id: string) =>
  g.infiltrate(
    owner,
    seat,
    g.players[seat].guild.findIndex((c) => c.id === id),
  );
const spies = (g: G, owner: number) => g.players.flatMap((p) => p.guild).filter((c) => c.spy === owner).length;
/** The Spymaster in seat 0, everyone else's hands and boards empty, and Skirmishers (Weapon) and Shipping Interest (Fuel) with seat 1. */
function spymaster(era: 2 | 3 = 2) {
  const g = start("F29", era);
  for (const p of g.players) [p.slots, p.guild, p.outrage] = [p.slots.map(() => null), era === 3 ? p.guild : [], []];
  g.players[1].guild = [card("BC13"), card("BC09")];
  return g;
}
const prelude = (g: G, seat: number) => {
  turn(g, seat);
  g.turn!.prelude = true;
  return g.decision()!.options.filter((c) => c.kind === "infiltrate") as Kind<"infiltrate">[];
};

test("SP01 the Spymaster's setup: the Spies law, Comms Jamming and 18 spaces, then Info Dealer in Act III", () => {
  const g = start("F29", 2);
  assert.ok(g.laws.includes("SP03") && g.players[0].lore.includes("SP02"));
  assert.equal(g.objective[0], 18);
  assert.ok(start("F29", 3).players[0].guild.some((c) => c.id === "SP11"));
});

test("SP03 Spies: a card with a Spy keeps its powers and raid cost, loses its suit, and can't be discarded", () => {
  const g = spymaster();
  const q = g.players[1];
  const [weapons, agents] = [g.holding(q.seat, "weapon"), g.players[0].agents];
  spy(g, 0, 1, "BC13");
  const [spied] = q.guild;
  assert.equal(g.players[0].agents, agents - 1);
  assert.equal(g.holding(q.seat, "weapon"), weapons - 1);
  assert.equal(spied.keys, card("BC13").keys);
  assert.ok(g.has(q.seat, "BC13"));
  // Outrage discards the suit's cards
  g.outrage(1, "weapon", null);
  assert.ok(g.has(q.seat, "BC13"));
  // "you may discard this"
  q.guild = [card("BC08")];
  q.ships = 5;
  turn(g, 1);
  g.turn!.prelude = true;
  assert.ok(g.decision()!.options.some((c) => c.kind === "prelude"));
  spy(g, 0, 1, "BC08");
  assert.ok(!g.decision()!.options.some((c) => c.kind === "prelude"));
});

test("SP03 Spies: a Spy leaves a power that discards nothing, and a clean copy keeps every power", () => {
  // RULINGS.md, the Spymaster: "A card with a Spy keeps its powers and its raid cost. ... It can't pay for a Prelude or a power that discards it."
  const uses = (id: string, on: "declare" | "seize", spied: boolean) => {
    const g = spymaster();
    g.players[1].guild = [card(id)];
    g.court[1].agents[2] = 1;
    g.players[2].agents--;
    if (spied) g.infiltrate(0, 1, 0);
    return (g.powers({ t: "when", seat: 1, on, done: [] }) ?? []).some((c) => c.kind === "use" && c.card === id);
  };
  // KC17: "When you declare an ambition, you may gain 1 Psionic." KC12: "When you seize the initiative, you may return all Rival agents from a card in the Court."
  for (const [id, on] of [
    ["KC17", "declare"],
    ["KC25", "declare"],
    ["KC12", "seize"],
  ] as const)
    assert.deepEqual([id, uses(id, on, false), uses(id, on, true)], [id, true, true]);
  // KC20: "you may score and clean up a declared ambition, then discard this card."
  {
    const g = spymaster();
    g.players[1].guild = [card("KC20")];
    g.markers[0].box = "tycoon";
    const voice = () => (g.powers({ t: "when", seat: 1, on: "seize", done: [] }) ?? []).some((c) => c.kind === "use");
    assert.ok(voice());
    g.infiltrate(0, 1, 0);
    assert.ok(!voice());
  }
  // KC17: "Prelude: You may discard this to steal a Psionic or Psionic card."
  const g = spymaster();
  g.players[1].guild = [card("KC17"), { ...card("KC17") }];
  g.players[2].slots[0] = "psionic";
  g.infiltrate(0, 1, 0);
  g.infiltrated = true;
  g.lead = { suit: "aggression", number: 2, pips: 2 };
  prelude(g, 1);
  const options = g.decision()!.options;
  assert.ok(options.some((c) => c.kind === "prelude" && c.card === "KC17"));
  g.apply(options.find((c) => c.kind === "prelude" && c.card === "KC17")!);
  g.decision();
  assert.deepEqual(
    g.players[1].guild.map((c) => [c.id, c.spy]),
    [["KC17", 0]],
  );
});

test("SP03 Spies: once a Prelude, any player spends a resource to place a Spy on a Rival's Guild card of its suit", () => {
  const g = spymaster();
  g.players[2].slots[0] = "fuel";
  g.players[2].slots[1] = "material";
  g.players[2].slots[2] = "weapon";
  const agents = g.players[2].agents;
  assert.deepEqual(
    prelude(g, 2)
      .map((c) => [g.players[2].slots[c.slot!], g.players[c.from].guild[c.card].id])
      .toSorted(),
    [
      ["fuel", "BC09"],
      ["weapon", "BC13"],
    ],
  );
  pick(g, "infiltrate", (c) => c.card === 1);
  assert.equal(g.players[1].guild[1].spy, 2);
  assert.equal(g.players[2].agents, agents - 1);
  assert.equal(g.players[2].slots[0], null);
  assert.ok(!kinds(g).includes("infiltrate"));
  // "a matching Guild card held by a Rival with no Spy": the card has none, so the Rival's others are open (the user, 2026-12-26)
  [g.players[0].slots[0], g.players[0].slots[1]] = ["weapon", "fuel"];
  assert.deepEqual(
    prelude(g, 0).map((c) => [c.from, c.card]),
    [[1, 0]],
  );
  g.court[0] = { card: card("SP05"), agents: [0, 0, 0] };
  assert.deepEqual(
    prelude(g, 0).map((c) => [c.from, c.card]),
    [[1, 0]],
  );
});

test("SP03 Spies: a card that leaves a Rival's play area sends its Spy home and gets its suit back", () => {
  const g = spymaster();
  const agents = g.players[0].agents;
  spy(g, 0, 1, "BC13");
  // stolen by the Spy's owner
  g.pinch(0, 1, 0);
  turn(g, 1);
  assert.deepEqual([g.players[0].guild.map((c) => [c.id, c.suit, c.spy]), g.players[0].agents], [[["BC13", "weapon", undefined]], agents]);
  // buried
  spy(g, 0, 1, "BC09");
  g.courtDeck.push(...g.players[1].guild.splice(0, 1));
  turn(g, 1);
  assert.deepEqual([g.courtDeck.at(-1), g.players[0].agents], [card("BC09"), agents]);
  // stolen by someone else, it stays
  spy(g, 1, 0, "BC13");
  g.pinch(2, 0, 0);
  turn(g, 1);
  assert.deepEqual([g.players[2].guild.map((c) => c.spy), spies(g, 1)], [[1], 1]);
});

test("SP03 Spies' Crisis: each Spy's owner steals its card unless it's Protected, before the Court's Crises", () => {
  const g = spymaster();
  const agents = g.players[0].agents;
  g.players[2].guild = [card("BO02")];
  spy(g, 0, 1, "BC13");
  spy(g, 0, 2, "BO02");
  g.court = [];
  g.blights = () => {};
  g.dice = () => {};
  g.stack = [{ t: "chapter" }, { t: "crises", seat: 0, rolled: true }];
  while (g.stack.length > 1) g.auto(g.stack.at(-1)!);
  g.recall();
  assert.deepEqual(
    g.players.map((p) => p.guild.map((c) => [c.id, c.spy])),
    [[["BC13", undefined]], [["BC09", undefined]], [["BO02", 0]]],
  );
  assert.equal(g.players[0].agents, agents - 1);
});

test("SP03 Spies' Crisis: with a Spy on Sworn Guardians, the player with initiative says whether they go first and bare the rest", () => {
  for (const first of [true, false]) {
    const g = spymaster();
    g.players[1].guild.push(card("BC22"));
    spy(g, 0, 1, "BC22");
    spy(g, 0, 1, "BC13");
    g.initiative = 2;
    g.stack = [{ t: "endChapter" }, { t: "lead" }, ...g.fateCrises()];
    assert.equal(g.decision()!.seat, 2);
    pick(g, "heist", (c) => c.first === first);
    g.decision();
    assert.deepEqual([g.has(0, "BC13"), g.has(1, "BC22"), g.courtDeck.at(-1)!.id], [first, false, "BC22"]);
  }
});

test("SP04 the Spymaster's Resolution steals Sworn Guardians first, which bares the holder's other cards", () => {
  // the user ruled 2026-12-28, on theme. The Rival's initiative doesn't let them order the steals (22.1.2)
  for (const both of [true, false]) {
    const g = spymaster();
    g.players[1].guild.push(card("BC22"));
    if (both) spy(g, 0, 1, "BC22");
    spy(g, 0, 1, "BC13");
    g.initiative = 1;
    g.heist(0);
    assert.deepEqual([g.has(0, "BC13"), g.has(1, "BC22"), g.has(0, "BC22")], [both, !both, false]);
    assert.equal(g.courtDeck.at(-1)!.id === "BC22", both);
  }
});

test("SP03 Spies: seizing the initiative may expose one Rival's Spies on your cards, a hit a Trophy and a miss a Captive", () => {
  const g = spymaster();
  g.players[1].guild.push(card("BC16"));
  spy(g, 0, 1, "BC13");
  spy(g, 0, 1, "BC09");
  spy(g, 2, 1, "BC16");
  const [trophies, captives] = [g.players[1].trophies[0][AGENT], g.players[1].captives[0]];
  g.initiative = 0;
  g.seized = null;
  turn(g, 1);
  g.seizes(1);
  assert.deepEqual(g.decision()!.options, [{ kind: "stop" }, { kind: "expose", of: 2 }, { kind: "expose", of: 0 }]);
  rigged(g, HIT, MISS);
  pick(g, "expose", (c) => c.of === 0);
  g.decision();
  assert.deepEqual([g.players[1].trophies[0][AGENT], g.players[1].captives[0]], [trophies + 1, captives + 1]);
  assert.deepEqual(
    g.players[1].guild.map((c) => [c.suit, c.spy]),
    [
      ["weapon", undefined],
      ["fuel", undefined],
      [undefined, 2],
    ],
  );
});

test("SP03 Spies: an expose rolls a skirmish die for each Spy, a 7th Spy included", () => {
  // SP03: "Roll a skirmish die for each Spy of theirs on cards that you hold. On a hit, take it as a Trophy. Otherwise, take it as a Captive."
  // The user's ruling of 2026-12-30, over judges 197 and 207: the supply of dice doesn't limit an expose. Each Spy gets its own roll.
  const g = spymaster();
  g.players[1].guild = [];
  for (const id of ["BC13", "BC09", "BC16", "BC01", "BC02", "BC05", "BC11"]) {
    g.players[1].guild.push(card(id));
    spy(g, 0, 1, id);
  }
  const trophies = g.players[1].trophies[0][AGENT];
  rigged(g, HIT, HIT, HIT, HIT, HIT, HIT, HIT);
  g.expose(1, 0);
  assert.deepEqual([g.players[1].trophies[0][AGENT], g.players[1].guild.filter((c) => c.spy === 0).length], [trophies + 7, 0]);
});

// "When you seize the initiative, you may expose one Rival"
test("SP03 Spies: seizing by Lattice Spies' Prelude, by Outrage or by Surpassing with a 7 may expose too", () => {
  const seven = { suit: "mobilization", number: 7, pips: 1 } as const;
  const ways: Record<string, (g: G) => void> = {
    prelude(g) {
      g.players[1].guild.push(card("BC16"));
      turn(g, 1);
      g.turn!.prelude = true;
      pick(g, "prelude", (c) => c.card === "BC16");
    },
    outrage(g) {
      g.laws.push("F616");
      g.stack = [{ t: "seize", seat: 1 }];
      pick(g, "outrage", (c) => c.resource === "relic");
    },
    seven(g) {
      g.lead = { suit: "mobilization", number: 2, pips: 4 };
      g.players[1].hand = [seven];
      g.stack = [{ t: "follow", seat: 1 }];
      pick(g, "play", (c) => c.mode === "surpass");
    },
  };
  for (const [way, seize] of Object.entries(ways)) {
    const g = spymaster();
    spy(g, 0, 1, "BC13");
    [g.initiative, g.seized] = [0, null];
    seize(g);
    assert.equal(g.seized, 1, way);
    assert.deepEqual(g.decision()!.options, [{ kind: "stop" }, { kind: "expose", of: 0 }], way);
  }
});

test("SP05 Secret War: in the Court a player infiltrates any Guild card for free, once a Prelude", () => {
  const g = spymaster();
  assert.equal(prelude(g, 2).length, 0);
  g.court[0] = { card: card("SP05"), agents: [0, 0, 0] };
  assert.deepEqual(
    prelude(g, 2).map((c) => [c.from, c.card, c.slot]),
    [
      [1, 0, undefined],
      [1, 1, undefined],
    ],
  );
  pick(g, "infiltrate");
  assert.ok(!kinds(g).includes("infiltrate"));
});

test("SP05 Secret War's Crisis: no card is stolen, every holder exposes the Spies on their cards, and the card is buried", () => {
  const g = spymaster();
  g.players[2].guild = [card("BC16")];
  spy(g, 0, 1, "BC13");
  spy(g, 0, 2, "BC16");
  g.court = [{ card: card("SP05"), agents: [0, 0, 0] }];
  assert.ok(!g.fateCrises().some((t) => t.t === "heist"));
  rigged(g, HIT, MISS);
  g.initiative = 1;
  g.crisis(card("SP05"));
  assert.deepEqual([g.players[1].trophies[0][AGENT], g.players[2].captives[0]], [1, 1]);
  assert.equal(spies(g, 0), 0);
  assert.equal(g.courtDeck.at(-1)!.id, "SP05");
});

test("SP05 Secret War, secured: seize the initiative and bury it, and the seize may expose", () => {
  const g = spymaster();
  g.initiative = 0;
  g.seized = null;
  spy(g, 0, 1, "BC13");
  g.court[1] = { card: card("SP05"), agents: [0, 2, 0] };
  turn(g, 1);
  g.take(1, 1, "captives");
  const d = g.decision()!;
  assert.equal(g.seized, 1);
  assert.ok(d.options.some((c) => c.kind === "expose"));
  assert.equal(g.courtDeck.at(-1)!.id, "SP05");
});

test("SP02 Comms Jamming: passing the initiative may bar the Council and event cards for the round, then a Crisis resolves", () => {
  const g = spymaster();
  g.initiative = 0;
  g.passes = 0;
  g.stack = [{ t: "endChapter" }, { t: "lead" }];
  g.played = [];
  g.session = true;
  const hand = (number: number) => ({ suit: "aggression" as const, number, pips: 2 });
  g.players.forEach((p, i) => (p.hand = [hand(2 + i), { suit: "administration", number: -1 - i, pips: 0, event: true }]));
  g.stack.pop();
  g.yields(true);
  assert.deepEqual(kinds(g), ["stop", "jam"]);
  pick(g, "jam");
  assert.equal(g.decision()!.seat, 1);
  assert.ok(!kinds(g).includes("event"));
  pick(g, "lead", (c) => !c.card.event && c.declare === null);
  // the leader can't influence the Council
  g.stack = [g.stack[0], { t: "endRound" }, { t: "turn", seat: 1, card: hand(3), suit: "administration", pips: 2, mode: "surpass" }];
  const council = g.court.findIndex((c) => c.card.kind === "council");
  const options = g.actions(1, ["influence", "secure"]);
  assert.ok(options.some((c) => c.kind === "influence"));
  assert.ok(!options.some((c) => (c.kind === "influence" || c.kind === "secure") && c.card === council));
  g.stack = [g.stack[0]];
  g.endRound();
  assert.ok(g.stack.some((t) => t.t === "crises" && !t.rolled));
  assert.ok(g.actions(1, ["influence"]).some((c) => c.kind === "influence" && c.card === council));
});

test("SP02 Comms Jamming: a pass ends the jammed round, so the card returns and a Crisis resolves", () => {
  // SP02: "This round, players cannot influence or secure the Imperial Council and cannot play event cards. At the end of the round, return this card and resolve a Crisis."
  // 5.1.2: "give the initiative marker to the next clockwise player who has any cards in their hand, then immediately end the round."
  const g = spymaster();
  g.initiative = 0;
  g.passes = 0;
  g.passers = [];
  g.played = [];
  g.players.forEach((p, i) => (p.hand = [{ suit: "aggression", number: 2 + i, pips: 2 }]));
  g.stack = [{ t: "lead" }];
  pick(g, "pass");
  pick(g, "jam");
  assert.deepEqual([g.jammed, g.initiative], [true, 1]);
  pick(g, "pass");
  assert.deepEqual([g.jammed, g.initiative], [false, 2]);
  assert.deepEqual(
    g.stack.filter((t) => t.t === "crises"),
    [{ t: "crises", seat: 2, rolled: false }],
  );
});

test("SP01 Create a Spy Network: 1 for each Spy placed, and 1 for each Loyal Spy each time the Spymaster wins outright", () => {
  const g = spymaster();
  spy(g, 0, 1, "BC13");
  assert.equal(g.objective[0], 17);
  spy(g, 0, 1, "BC09");
  assert.equal(g.objective[0], 16);
  g.won(0, "tycoon", 5);
  assert.equal(g.objective[0], 14);
  g.won(0, "warlord", 5);
  assert.equal(g.objective[0], 12);
  g.players[2].guild = [card("BC16")];
  spy(g, 1, 2, "BC16");
  assert.equal(g.objective[0], 12);
});

test("SP01 Corner Guild Support: 2 for each suit the Spymaster has that no Rival has, and a spied card has none", () => {
  const g = spymaster();
  g.players[0].guild = [card("BC13"), card("BC16"), card("BC22")];
  g.players[1].guild = [card("BC23")];
  g.chapterEnd();
  assert.equal(g.objective[0], 14);
  spy(g, 0, 1, "BC23");
  g.objective[0] = 18;
  g.chapterEnd();
  assert.equal(g.objective[0], 12);
});

test("SP04 the Spymaster's Act II Resolution: a completed objective adds the Secret Wars and steals every spied card but Protected ones", () => {
  const added = (g: G) => g.courtDeck.map((c) => c.id).toSorted();
  const g = spymaster();
  g.players[2].guild = [card("BO02")];
  spy(g, 0, 1, "BC13");
  spy(g, 0, 2, "BO02");
  [g.courtDeck, g.objective[0]] = [[], 0];
  g.conclude(0);
  assert.deepEqual(added(g), ["SP05", "SP06", "SP07", "SP08"]);
  assert.deepEqual(
    g.players.map((p) => p.guild.map((c) => c.id)),
    [["BC13"], ["BC09"], ["BO02"]],
  );
  const f = spymaster();
  spy(f, 0, 1, "BC13");
  [f.courtDeck, f.objective[0]] = [[], 3];
  f.conclude(0);
  assert.deepEqual([added(f), f.players[0].guild], [["SP07", "SP08"], []]);
});

test("SP07 Whisperers: declaring Tyrant buries both copies, the Councilor's and the Spymaster's", () => {
  // SP07, on each copy: "Bury this if you declare Tyrant."
  for (const finder of [false, true]) {
    const g = spymaster(3);
    g.players[1].guild = [card("SP07"), { ...card("SP07") }, ...(finder ? [card("SP08")] : [])];
    const deck = g.courtDeck.length;
    g.stack = [{ t: "endChapter" }];
    g.declares(1, "tyrant");
    for (let d = g.decision(); d && g.stack.at(-1)!.t !== "endChapter"; d = g.decision()) g.apply(d.options.find((c) => c.kind === "use" && c.card === "SP07") ?? d.options[0]);
    g.decision();
    assert.deepEqual([g.players[1].guild.filter((c) => c.id === "SP07"), g.courtDeck.length], [[], deck + 2]);
  }
});

test("SP07 Whisperers: captures from the supply of a Rival who holds your agent, and declaring Tyrant buries it, Spy or no", () => {
  const g = spymaster();
  g.players[2].guild = [card("SP07")];
  turn(g, 2);
  assert.ok(!g.actions(2, ["secure"]).some((c) => c.kind === "use"));
  g.players[1].captives[2] = 1;
  assert.deepEqual(
    g.actions(2, ["secure"]).filter((c) => c.kind === "use"),
    [{ kind: "use", card: "SP07", target: 1 }],
  );
  const agents = g.players[0].agents;
  spy(g, 0, 2, "SP07");
  g.declares(2, "tyrant");
  g.recall();
  assert.deepEqual([g.players[2].guild, g.courtDeck.at(-1)!.id, g.players[0].agents], [[], "SP07", agents]);
});

test("SP08 Finder: declaring may secure the deck's bottom Guild card, and a suit already held, its own Relic included, buries Finder", () => {
  for (const [bottom, held, buried] of [
    ["BC13", "BC09", false],
    ["BC13", "another", true],
    ["BC22", "BC09", true],
  ] as const) {
    const g = spymaster();
    g.players[1].guild = [];
    g.players[0].guild = [card("SP08"), held === "another" ? card("KC11") : card(held)];
    g.courtDeck = [card("BC16"), card(bottom), card("SP05")];
    g.stack = [{ t: "endChapter" }];
    g.declares(0, "keeper");
    pick(g, "use", (c) => c.card === "SP08");
    assert.ok(g.has(0, bottom));
    assert.equal(g.has(0, "SP08"), !buried);
    assert.equal(g.courtDeck.at(-1)!.id, buried ? "SP08" : "SP05");
  }
  // a card with a Spy has no suit
  const g = spymaster();
  g.players[0].guild = [card("SP08"), card("KC11")];
  spy(g, 1, 0, "KC11");
  g.courtDeck = [card("BC13")];
  g.stack = [{ t: "endChapter" }];
  g.declares(0, "keeper");
  pick(g, "use", (c) => c.card === "SP08");
  assert.ok(g.has(0, "SP08"));
});

test("SP11 Info Dealer: a Summit's caller spends Loyal Spies on a Rival's cards like that Rival's Favors", () => {
  const g = spymaster(3);
  g.players[1].slots[0] = "fuel";
  const summit = () => {
    g.stack = [{ t: "endChapter" }, { t: "talks", seat: 0, passes: 0, made: [0, 0, 0], caller: 0, had: g.favors[0].slice() }, { t: "order", seat: 0, left: false, revived: false }];
    return (g.decision()?.options ?? []).filter((c) => c.kind === "force") as Kind<"force">[];
  };
  const fuel = (c: Kind<"force">) => c.from === 1 && c.deal.a === "resource" && c.deal.slot === 0;
  assert.equal(summit().length, 0);
  const agents = g.players[0].agents;
  spy(g, 0, 1, "BC13");
  // the leftmost slot costs 3 keys
  g.favors[0][1] = 2;
  const force = summit().find(fuel)!;
  assert.deepEqual(force.spies, [0]);
  assert.match(describe(g, 0, force), /^Return 2 Favors and the Spy on Skirmishers to force /);
  g.apply(force);
  g.decision();
  assert.equal(g.favors[0][1], 0);
  assert.ok(g.players[0].slots.includes("fuel"));
  assert.deepEqual([g.players[1].guild[0].spy, g.players[1].guild[0].suit, g.players[0].agents], [undefined, "weapon", agents]);
  // no Spy forces a Rival whose cards it isn't on, or Promise Favor
  spy(g, 0, 1, "BC13");
  assert.ok(summit().every((c) => c.from === 1 && c.deal.a !== "favor" && c.deal.a !== "owed"));
});

test("SP11 Info Dealer: a Spy pays like a Favor after the Call to Order too, and for Broker Peace", () => {
  // SP11: "If you call a Summit, you may spend Loyal spies on Rival cards like Favors of that Rival."
  // RULINGS.md: "The Summit's caller may force Petition Council, Becoming a Regent, Broker Peace and Share Rumor any time in the Summit."
  const g = spymaster(3);
  g.first = 1;
  g.session = false;
  spy(g, 0, 1, "BC13");
  const talks = (caller: number) => {
    g.stack = [{ t: "endChapter" }, { t: "talks", seat: 0, passes: 0, made: [0, 0, 0], caller, had: g.favors[caller].slice() }];
    return g.options(g.stack.at(-1)!)!;
  };
  const petition = (caller: number) => talks(caller).filter((c) => c.kind === "force" && c.deal.a === "petition");
  assert.deepEqual(petition(0), [{ kind: "force", from: 1, deal: { a: "petition" }, spies: [0] }]);
  assert.deepEqual(petition(1), []);
  // F1511: "by returning a Favor of each Rival whose systems it takes" (RULINGS.md)
  g.laws.push("F1511");
  g.peace = Array(6).fill(false);
  const cluster = [0, 1, 2, 3, 4, 5].find((c) => !g.blocked[4 * c])!;
  for (let s = 4 * cluster; s < 4 * cluster + 4; s++) {
    g.fresh[s].fill(0);
    g.damaged[s].fill(0);
    g.buildings[s] = g.buildings[s].map(() => null);
  }
  g.fresh[4 * cluster + 1][0] = 1;
  g.fresh[4 * cluster + 2][1] = 1;
  const broker = (caller: number) => talks(caller).filter((c) => c.kind === "broker" && c.cluster === cluster);
  assert.deepEqual(broker(0), [{ kind: "broker", cluster, favors: [1], spies: [0] }]);
  assert.deepEqual(broker(1), []);
  const agents = g.players[0].agents;
  talks(0);
  assert.match(describe(g, 0, broker(0)[0]), /returning the Spy on Skirmishers$/);
  g.apply(broker(0)[0]);
  assert.deepEqual([g.peace[cluster], g.players[1].guild[0].spy, g.players[0].agents], [true, undefined, agents + 1]);
});

test("SP11 Info Dealer: with Campaign Kit One, a Spy returned to force Delegate Authority replaces an agent", () => {
  const g = spymaster(3);
  spy(g, 0, 1, "BC13");
  g.court.forEach((c) => (c.agents[1] = 0));
  g.court[0].agents[1] = 2;
  g.favors[0][1] = 1;
  const forced = (agents: number) => {
    g.players[0].agents = agents;
    return g.options({ t: "order", seat: 0, left: false, revived: false })!.flatMap((c) => (c.kind === "force" && c.deal.a === "delegate" ? [[c.deal.forced, c.spies?.length ?? 0]] : []));
  };
  assert.deepEqual(forced(1).toSorted(), [
    [1, 0],
    [2, 1],
  ]);
  assert.deepEqual(forced(0), [[1, 1]]);
});

// F414: "This requires the Advocate's consent if they are in play."
test("SP11 Info Dealer: a Summit goes on under Guild Negotiations with no Advocate in play", () => {
  const g = spymaster(3);
  assert.ok(!g.fate.includes("F4"));
  g.laws.push("F414");
  spy(g, 0, 1, "BC13");
  g.stack = [{ t: "endChapter" }, { t: "talks", seat: 0, passes: 0, made: [0, 0, 0], caller: 0, had: g.favors[0].slice() }, { t: "order", seat: 0, left: false, revived: false }];
  const options = g.decision()!.options;
  assert.ok(!options.some((c) => c.kind === "compel"));
});

test("SP10 the Spymaster's grand ambitions: no Rival won Tyrant, and more suits of Guild cards than each Rival", () => {
  const g = spymaster(3);
  g.players[0].guild = [card("BC13"), card("BC16"), card("KC11")];
  assert.deepEqual(g.grand(0), [true, false]);
  spy(g, 0, 1, "BC09");
  assert.deepEqual(g.grand(0), [true, true]);
  g.markers[0].box = "tyrant";
  g.players.forEach((p) => (p.captives = p.captives.map(() => 0)));
  g.players[2].captives[1] = 3;
  assert.deepEqual(g.grand(0), [false, true]);
});

/** Seat 0 the Herald in Act III, with `edict` on top and seat 0 leading. */
function herald(edict = "HE05") {
  const g = start("F31", 3);
  g.crier = g.crier.filter((id) => id !== edict);
  g.laws.push(edict);
  g.initiative = 0;
  return g;
}
const tucked = (g: G) => g.duty!.map((c) => c.id);
/** The Herald gives `id` to `to` by the edict in force. */
function proclaim(g: G, id: string, to: number) {
  g.stack.push(...g.edict(95));
  pick(g, "entrust", (c) => c.card === id && c.to === to);
  g.decision();
}
const heirs = (g: G) => {
  g.stack.push(...g.edict(95));
  const d = g.decision()!;
  return [...new Set(d.options.flatMap((c) => (c.kind === "entrust" ? [c.to] : [])))];
};
const declares = (g: G) => {
  g.tuck();
  g.stack = [{ t: "endRound" }, { t: "lead" }];
  return [...new Set(g.decision()!.options.flatMap((c) => (c.kind === "lead" ? [c.declare] : [])))].toSorted();
};

test("HE01 Herald setup: six Guild cards under the Duty, and the Herald picks the edict on top", () => {
  const g = start("F31", 3);
  assert.equal(describe(g, 0, { kind: "entrust", card: "HE08", to: 0 }), "Give myself The Builder");
  assert.equal(describe(g, 0, { kind: "proclaim", edict: "HE04" }), "Proclaim Herald of the Mighty");
  assert.deepEqual([tucked(g).length, g.crier.length, g.objective[0], g.players[0].lore.includes("HE07")], [6, 5, 14, true]);
  g.stack = [{ t: "endChapter" }, { t: "proclaim", seat: 0 }];
  assert.deepEqual(g.decision()!.seat, 0);
  pick(g, "proclaim", (c) => c.edict === "HE04");
  assert.deepEqual([g.laws.includes("HE04"), g.crier.toSorted()], [true, ["HE02", "HE03", "HE05", "HE06"]]);
});

test("HE05 Herald of the Chosen: the Herald gives any tucked card to any Rival, once each time the Edicts resolve, until none is left", () => {
  const g = herald();
  assert.deepEqual(heirs(g).toSorted(), [1, 2]);
  g.stack.pop();
  for (let k = 5; k >= 0; k--) {
    g.stack = [{ t: "lead" }, ...g.edict(95)];
    pick(g, "entrust", (c) => c.to === 1 && c.card === tucked(g)[0]);
    assert.equal(tucked(g).length, k);
    g.decision();
  }
  g.stack = [{ t: "lead" }, ...g.edict(95)];
  assert.ok(!kinds(g).includes("entrust"));
});

test("HE02 Herald of the Emperor: only a Rival Regent, and with none the card stays tucked", () => {
  const g = herald("HE02");
  g.regent = [true, true, false];
  g.first = 0;
  assert.deepEqual(heirs(g), [1]);
  g.stack.pop();
  g.regent = [true, false, false];
  g.stack = [{ t: "lead" }, ...g.edict(95)];
  assert.ok(!kinds(g).includes("entrust"));
  assert.equal(tucked(g).length, 6);
});

test('HE03 and HE04: a tie goes to the earliest in turn order (rule 22.1.1), and "the player" can be the Herald', () => {
  const g = herald("HE04");
  g.players.forEach((p, i) => (p.power = [9, 9, 9][i]));
  g.initiative = 1;
  assert.deepEqual(heirs(g), [1]);
  g.stack.pop();
  g.players[1].power = 2;
  assert.deepEqual(heirs(g), [2]);
  g.stack.pop();
  g.laws = ["HE03"];
  g.players.forEach((p, i) => (p.power = [1, 4, 4][i]));
  assert.deepEqual(heirs(g), [0]);
});

test("HE06 Herald of the Founders: the Herald takes the card, and its When taken", () => {
  const g = herald("HE06");
  const had = g.supply.relic;
  assert.deepEqual(heirs(g), [0]);
  g.stack.pop();
  proclaim(g, "HE12", 0);
  assert.ok(g.has(0, "HE12"));
  assert.equal(g.supply.relic, had - 1);
});

test("HE07 The Herald's Duty: a Herald Guild that's discarded or buried goes under it, and a scrapped one is gone", () => {
  const g = herald();
  proclaim(g, "HE08", 1);
  proclaim(g, "HE13", 1);
  proclaim(g, "HE09", 1);
  g.outrage(1, "material", null);
  g.inter(1, "HE13");
  g.decision();
  assert.ok(tucked(g).includes("HE08") && tucked(g).includes("HE13"));
  assert.ok(![...g.courtDeck, ...g.courtDiscard].some((c) => c.id.startsWith("HE")));
  g.scrapped.push(...g.players[1].guild.splice(0));
  g.decision();
  assert.ok(!tucked(g).includes("HE09"));
});

test("HE08 When taken: whoever takes the card from its holder gains too", () => {
  const g = herald();
  proclaim(g, "HE08", 1);
  const had = g.supply.material;
  g.players[2].guild.push(
    ...g.players[1].guild.splice(
      g.players[1].guild.findIndex((c) => c.id === "HE08"),
      1,
    ),
  );
  g.decision();
  assert.equal(g.supply.material, had - 1);
});

test("HE10 The Monarch: every card in the Court or none, and with too few agents as many as the holder has", () => {
  const g = herald();
  const agents = () => g.court.map((c) => c.agents[1]);
  g.court.forEach((c) => c.agents.fill(0));
  g.players[1].agents = 9;
  proclaim(g, "HE10", 1);
  assert.deepEqual(kinds(g), ["stop", "heed"]);
  pick(g, "heed");
  assert.deepEqual([agents(), g.players[1].agents], [g.court.map(() => 1), 9 - g.court.length]);

  const h = herald();
  h.court.forEach((c) => c.agents.fill(0));
  h.players[1].agents = 2;
  proclaim(h, "HE10", 1);
  assert.deepEqual([...new Set(kinds(h))], ["stop", "influence"]);
  pick(h, "influence", (c) => c.card === 1);
  assert.ok(kinds(h).every((k) => k === "influence"));
  assert.ok(!h.decision()!.options.some((c) => c.kind === "influence" && c.card === 1));
  pick(h, "influence", (c) => c.card === 2);
  assert.deepEqual([h.court.map((c) => c.agents[1]).filter(Boolean).length, h.players[1].agents], [2, 0]);
});

test("HE11 The Warrior: a ship at each Loyal starport, damaged where a Rival controls (rule 7.2.2)", () => {
  const g = herald();
  g.buildings.forEach((bs, s) => bs.forEach((b, i) => b?.kind === "starport" && b.owner === 1 && (g.buildings[s][i] = null)));
  for (const s of [1, 2]) {
    g.fresh[s].fill(0);
    g.damaged[s].fill(0);
    g.buildings[s][0] = { owner: 1, kind: "starport", damaged: false };
  }
  g.fresh[1][2] = 3;
  g.players[1].ships = 5;
  proclaim(g, "HE11", 1);
  assert.deepEqual(kinds(g), ["stop", "heed"]);
  pick(g, "heed");
  assert.deepEqual([g.damaged[1][1], g.fresh[2][1], g.players[1].ships], [1, 1, 3]);
});

test("HE08 to HE13: a holder who leads must declare a listed ambition on any card, or may pass", () => {
  const g = herald();
  g.players[0].hand = [
    { suit: "aggression", number: 1, pips: 4 },
    { suit: "aggression", number: 4, pips: 3 },
  ];
  g.players[0].guild = [];
  assert.deepEqual(declares(g), [null, "warlord"].toSorted());
  g.players[0].guild = [card("HE09")];
  assert.deepEqual(declares(g), ["tycoon"]);
  assert.ok(kinds(g).includes("pass"));
  // two cards: either
  g.players[0].guild.push(card("HE12"));
  assert.deepEqual(declares(g), ["keeper", "tycoon"]);
  // declared already, it's declared again
  g.markers[0].box = "tycoon";
  g.players[0].guild = [card("HE09")];
  assert.deepEqual(declares(g), ["tycoon"]);
  pick(g, "lead", (c) => c.card.number === 4);
  assert.deepEqual([g.leadNumber, g.markers.filter((m) => m.box === "tycoon").length], [0, 2]);
  // no marker is left, so nobody is able
  for (const m of g.markers) m.box = "tycoon";
  g.players[0].hand = [{ suit: "aggression", number: 4, pips: 3 }];
  assert.deepEqual(declares(g), [null]);
});

test("HE12: a player an oath bars from the ambition isn't able", () => {
  const g = herald();
  g.players[0].hand = [{ suit: "aggression", number: 2, pips: 4 }];
  g.players[0].guild = [card("HE12")];
  g.grant(0, "F1902");
  assert.deepEqual(declares(g), [null, "tycoon"].toSorted());
});

test("HE01B Herald the Victor: 1 for a holder's win, and 1 more if a card they hold lists it, whoever wins", () => {
  const g = herald();
  const space = () => g.objective[0];
  g.players[1].guild = [card("HE08"), card("HE09"), card("HE12")];
  g.won(1, "tycoon", 5);
  assert.equal(space(), 12);
  g.won(1, "warlord", 5);
  assert.equal(space(), 11);
  g.won(2, "tycoon", 5);
  assert.equal(space(), 11);
  g.players[0].guild = [card("HE13")];
  g.won(0, "empath", 5);
  assert.equal(space(), 9);
  // Edenguard isn't the ambition the Builder lists
  g.won(1, "tycoon", 5, true);
  assert.equal(space(), 8);
});

test("HE07 cleanup: after scoring, the Herald Guilds return, the edict is scrapped, and the Herald adds another", () => {
  const g = herald("HE04");
  proclaim(g, "HE12", [0, 1, 2].toSorted((a, b) => g.players[b].power - g.players[a].power || a - b)[0]);
  assert.equal(tucked(g).length, 5);
  g.stack = [{ t: "endChapter" }];
  while (g.decision()!.options[0].kind !== "proclaim") g.apply(g.decision()!.options[0]);
  assert.deepEqual([tucked(g).length, g.laws.some((id) => id.startsWith("HE")), g.decision()!.seat], [6, false, 0]);
  assert.deepEqual(
    g
      .decision()!
      .options.map((c) => (c as Kind<"proclaim">).edict)
      .toSorted(),
    ["HE02", "HE03", "HE05", "HE06"],
  );
  pick(g, "proclaim");
  assert.equal(g.laws.filter((id) => id.startsWith("HE")).length, 1);
});

test("HE07: a Spy on a Herald Guild goes home when the card returns", () => {
  const g = herald();
  proclaim(g, "HE12", 1);
  const agents = g.players[2].agents;
  spy(g, 2, 1, "HE12");
  g.stack = [{ t: "endChapter" }];
  while (g.decision()!.options[0].kind !== "proclaim") g.apply(g.decision()!.options[0]);
  assert.deepEqual([g.spies, g.duty!.every((c) => c.spy === undefined && c.suit), g.moles(2)], [0, true, 0]);
  assert.ok(g.players[2].agents >= agents);
});

/** Seat 0 the Machine in Act III, and seat 1 on turn with `card` from hand played by `mode` behind seat 2's lead. */
const EIGHT = (suit: Suit) => MACHINES.find((c) => c.suit === suit && c.number === 8)!;
const ZERO = MACHINES.find((c) => c.number === 0)!;
const plain = (suit: Suit, number: number, pips = 2): Card => ({ suit, number, pips });
function machine(hand: Card[] = []) {
  const g = start("F30", 3);
  g.initiative = 0;
  g.players[0].hand = hand;
  g.players[0].guild = [];
  g.forged = MACHINES.slice(0, 5);
  return g;
}
/** `seat` answers a lead of `card` by seat `by`. */
function answers(g: G, seat: number, card: Card, by: number) {
  g.initiative = by;
  g.lead = card;
  g.leadNumber = card.number;
  g.played = [{ seat: by, card, up: true }];
  g.stack = [{ t: "endRound" }, { t: "follow", seat }];
  return g.decision()!;
}
const modes = (g: G) => [...new Set(g.decision()!.options.map((c) => (c.kind === "play" ? c.mode : c.kind)))].toSorted();

test("MA01 Machine setup: Machine Age, Machine Laws, and 30 to go", () => {
  const g = start("F30", 3);
  assert.deepEqual([g.objective[0], g.players[0].lore.filter((x) => x.startsWith("MA")).toSorted(), g.mind, g.forged], [30, ["MA02", "MA03"], [], []]);
});

test("MA02 Must Surpass: a Machine that can Surpass plays a card that does, and may still seize", () => {
  const g = machine([plain("construction", 5), plain("construction", 6), plain("aggression", 6), { suit: "administration", number: -1, pips: 0, event: true }]);
  answers(g, 0, plain("construction", 4), 1);
  assert.deepEqual(modes(g), ["surpass"]);
  assert.equal(g.decision()!.options.length, 2);
  pick(g, "play");
  assert.ok(kinds(g).includes("seize"));
  // it can't: anything goes
  answers(g, 0, plain("mobilization", 4), 1);
  assert.deepEqual(modes(g), ["copy", "event", "pivot"]);
  // a Rival isn't bound
  g.players[1].hand = [plain("construction", 5)];
  answers(g, 1, plain("construction", 4), 2);
  assert.deepEqual(modes(g), ["copy", "surpass"]);
});

test("MA02 Must Declare: the Machine leads a card that declares, and can't pass", () => {
  const g = machine([plain("construction", 1), plain("construction", 2), plain("construction", 3)]);
  g.stack = [{ t: "endRound" }, { t: "lead" }];
  assert.deepEqual(
    g.decision()!.options.map((c) => (c.kind === "lead" ? c.declare : c.kind)),
    ["tycoon", "tyrant"],
  );
  pick(g, "lead");
  assert.deepEqual(g.marked, ["tycoon"]);
  // with only a 1, or no marker, it isn't able
  g.players[0].hand = [plain("construction", 1)];
  g.stack = [{ t: "endRound" }, { t: "lead" }];
  assert.deepEqual(kinds(g), ["lead", "pass"]);
  g.players[0].hand = [plain("construction", 2)];
  for (const m of g.markers) m.box = "tycoon";
  assert.deepEqual(kinds(g), ["lead", "pass"]);
});

test("MA02: every ambition the Machine declares takes a token, up to 3, and scoring returns them", () => {
  const g = machine();
  g.declare(0, "tyrant");
  g.declare(1, "keeper");
  g.declare(0, "tyrant");
  assert.deepEqual(g.marked, ["tyrant", "tyrant"]);
  g.stack = [{ t: "endChapter" }];
  g.decision();
  assert.deepEqual(g.marked, []);
});

test("MA01B: a win of a marked ambition advances its Power, a Rival's lowers it, past 30 and back from 0", () => {
  const g = machine();
  g.marked = ["tycoon"];
  g.won(0, "tycoon", 7);
  assert.equal(g.objective[0], 23);
  g.won(0, "tyrant", 7);
  assert.equal(g.objective[0], 23);
  g.won(1, "tycoon", 9);
  assert.equal(g.objective[0], 32);
  g.objective[0] = 0;
  g.won(1, "tycoon", 4);
  assert.equal(g.objective[0], 4);
  // Edenguard is its own box
  g.won(1, "tycoon", 4, true);
  assert.equal(g.objective[0], 4);
});

/** Seat 0's options to Expand, on its own Construction turn. */
function expands(g: G) {
  g.initiative = 0;
  g.lead = plain("construction", 2);
  g.played = [{ seat: 0, card: g.lead, up: true }];
  g.stack = [{ t: "endRound" }, { t: "turn", seat: 0, card: g.lead, suit: "construction", pips: 4, mode: "lead" }];
  return g.decision()!.options.filter((c) => c.kind === "expand");
}

test("MA03 Expand the Machine Mind: it costs as many different items as cards are tucked, the new one included", () => {
  const g = machine([plain("aggression", 3), plain("aggression", 4), { suit: "administration", number: -1, pips: 0, event: true }]);
  const p = g.players[0];
  g.forged = [];
  p.slots = ["fuel", "fuel", null, null, null, null];
  p.captives.fill(0);
  p.trophies.forEach((row) => row.fill(0));
  const fuel = g.supply.fuel;
  assert.equal(expands(g).length, 2);
  pick(g, "expand", (c) => c.card.number === 3);
  if (kinds(g).includes("fee")) pick(g, "fee");
  assert.deepEqual(kinds(g), Array(6).fill("forge"));
  pick(g, "forge", (c) => c.card.number === 0);
  assert.deepEqual([g.objective[0], g.mind!.map((c) => c.number), p.hand.map((c) => c.number), g.supply.fuel], [27, [3], [4, -1, 0], fuel + 1]);
  // two Fuel are one item
  p.slots = ["fuel", "fuel", null, null, null, null];
  assert.equal(expands(g).length, 0);
  // a Captive and a Trophy of the same Rival are two, and go home
  p.slots.fill(null);
  p.captives[1] = 2;
  p.trophies[1][AGENT] = 1;
  const agents = g.players[1].agents;
  assert.equal(expands(g).length, 2);
  pick(g, "expand");
  while (kinds(g).includes("fee")) pick(g, "fee");
  pick(g, "forge");
  assert.deepEqual([p.captives[1], p.trophies[1][AGENT], g.players[1].agents, g.objective[0]], [1, 0, agents + 2, 24]);
});

test("MA03: the tucked cards leave the deck and the Machine's join it", () => {
  const g = machine();
  g.mind = [plain("aggression", 3)];
  g.forged = [ZERO];
  const cards = g.cards();
  assert.ok(!cards.some((c) => c.suit === "aggression" && c.number === 3) && cards.some((c) => c.number === 0));
});

test('the Machine\'s action cards: "?" declares any ambition, and an 8 seizes when it Surpasses, as a 7 does', () => {
  const g = machine();
  g.players[1].hand = [EIGHT("construction"), ZERO];
  g.initiative = 1;
  g.stack = [{ t: "endRound" }, { t: "lead" }];
  const leads = g.decision()!.options.flatMap((c) => (c.kind === "lead" && c.declare ? [c.card.number] : []));
  assert.deepEqual([leads.filter((n) => n === 8).length, leads.filter((n) => n === 0).length], [5, 5]);
  answers(g, 1, plain("construction", 6), 2);
  pick(g, "play", (c) => c.mode === "surpass");
  assert.equal(g.seized, 1);
  // nothing Surpasses Introspection
  g.seized = null;
  g.players[1].hand = [EIGHT("construction"), plain("aggression", 6)];
  answers(g, 1, ZERO, 2);
  assert.deepEqual(modes(g), ["copy", "pivot"]);
});

test("Before your action: the Machine acts between a Rival's Prelude and their first pip, once", () => {
  const g = machine();
  g.players[1].hand = [EIGHT("mobilization"), plain("aggression", 6)];
  const pips = 2;
  answers(g, 1, plain("mobilization", 3), 2);
  pick(g, "play", (c) => c.mode === "surpass");
  while (g.decision()!.options.some((c) => c.kind === "seize")) g.apply(g.decision()!.options[0]);
  assert.ok(kinds(g).includes("ready") && !kinds(g).includes("move") && !kinds(g).includes("influence"));
  pick(g, "ready");
  let d = g.decision()!;
  assert.equal(d.seat, 0);
  assert.ok(d.options.every((c) => c.kind === "move" || c.kind === "influence"));
  const agents = g.players[0].agents;
  pick(g, "influence");
  d = g.decision()!;
  assert.deepEqual([d.seat, g.turn!.seat, g.turn!.pips, g.players[0].agents], [1, 1, pips, agents - 1]);
  assert.ok(kinds(g).includes("move") && !kinds(g).includes("ready"));
});

test("Before your action: not for the Machine's own play, a Copy, or another card", () => {
  const ready = (seat: number, card: Card, mode: "surpass" | "copy" | "pivot") => {
    const g = machine();
    g.players[seat].hand = [card];
    answers(g, seat, plain("mobilization", 3), 2);
    if (kinds(g).includes("play")) pick(g, "play", (c) => c.mode === mode);
    while (g.decision()!.options.some((c) => c.kind === "seize")) g.apply(g.decision()!.options[0]);
    return kinds(g).includes("ready");
  };
  assert.deepEqual(
    [ready(1, EIGHT("mobilization"), "surpass"), ready(1, ZERO, "pivot"), ready(1, EIGHT("mobilization"), "copy"), ready(1, plain("mobilization", 5), "surpass"), ready(0, EIGHT("mobilization"), "surpass")],
    [true, true, false, false, false],
  );
});

test("Before your action: the Machine takes the standard action, not a Guild card's", () => {
  const g = machine();
  g.players[0].guild = [card("CC01")];
  g.players[1].hand = [EIGHT("construction")];
  answers(g, 1, plain("construction", 3), 2);
  pick(g, "play", (c) => c.mode === "surpass");
  while (g.decision()!.options.some((c) => c.kind === "seize")) g.apply(g.decision()!.options[0]);
  if (kinds(g).includes("ready")) pick(g, "ready");
  const d = g.decision()!;
  assert.ok(d.seat !== 0 || d.options.every((c) => c.kind === "build" || c.kind === "repair" || c.kind === "upgrade"));
});

test("the Machine's Event: no play while an Event or the Council will resolve", () => {
  const g = machine();
  const event = MACHINES.find((c) => c.event)!;
  g.players[1].hand = [event, plain("aggression", 2)];
  answers(g, 1, plain("mobilization", 3), 2);
  assert.ok(kinds(g).includes("event"));
  g.events = 1;
  assert.ok(!kinds(g).includes("event"));
  g.events = 0;
  g.tucked = 0;
  assert.ok(!kinds(g).includes("event"));
});

// The user: the initiative icon is the rule, so the card needs no words for it.
test("the Machine's Event seizes the initiative when nobody has, and another Event doesn't", () => {
  const after = (event: Card, seized: number | null) => {
    const g = machine();
    g.players[1].hand = [event, plain("aggression", 2)];
    answers(g, 1, plain("mobilization", 3), 2);
    g.seized = seized;
    pick(g, "event");
    return g.seized;
  };
  const event = MACHINES.find((c) => c.event)!;
  assert.deepEqual([after(event, null), after(event, 2), after({ suit: "administration", number: -1, pips: 0, event: true }, null)], [1, 2, null]);
});

const plays = (g: G, ...hands: Card[][]) => hands.forEach((h, seat) => (g.players[seat].hand = h));
/** Opens a Summit `caller` called, with `seat` to talk. */
function talk(g: G, caller: number, seat = caller) {
  g.stack = [{ t: "talks", seat, passes: 0, made: [0, 0, 0], caller, had: [0, 0, 0] }];
}
/** The next chapter's deal. */
function deal(g: G) {
  g.stack = [{ t: "chapter" }];
  g.decision();
}

test("SO01 Socialite Act II setup: Dance Caller, the Grand Ball, one more Event card, and 12 to go", () => {
  const g = start("F27", 2);
  assert.deepEqual([g.objective[0], g.has(0, "SO02"), g.laws.includes("SO03"), g.ball], [12, true, true, []]);
  assert.equal(g.cards().filter((c) => c.event).length, 3);
  const two = new Campaign({ players: 2, rng: mulberry32(1), first: 0, halls: true });
  assert.ok(!two.arrivals(2).includes("F27"), "not for 2 players");
});

test("SO01 Claim the Limelight and Dance with Your Rivals: 1 for a lead, 2 for any Surpass, and nothing for a seize", () => {
  const g = start("F27", 2, 1);
  plays(g, [plain("aggression", 2)], [plain("aggression", 4), plain("mobilization", 3), plain("mobilization", 4)], [plain("aggression", 6), plain("aggression", 5)]);
  g.initiative = 0;
  g.stack = [{ t: "lead" }];
  pick(g, "lead", (c) => c.declare === null);
  pick(g, "done");
  pick(g, "play", (c) => c.mode === "surpass");
  assert.equal(g.objective[1], 10);
  pick(g, "seize", (c) => c.card?.number === 3);
  assert.equal(g.objective[1], 10, "the extra card seizes and isn't a play with the initiative");
  pick(g, "done");
  // a lower Surpass than a Rival's still Surpasses the lead card
  g.stack = [{ t: "follow", seat: 1 }];
  g.players[1].hand = [plain("aggression", 3)];
  g.surpass = [2, 6];
  pick(g, "play", (c) => c.mode === "surpass");
  assert.equal(g.objective[1], 8);
  g.stack = [{ t: "lead" }];
  g.initiative = 1;
  g.players[1].hand = [plain("mobilization", 4)];
  pick(g, "lead", (c) => c.declare === null);
  assert.equal(g.objective[1], 7);
});

test("SO02 Dance Caller: a pass gives any Rival with cards the initiative, and their lead takes the zero marker, declared or not", () => {
  const set = (hands: Card[][]) => {
    const g = start("F27", 2);
    plays(g, ...hands);
    g.initiative = 0;
    g.stack = [{ t: "lead" }];
    pick(g, "pass");
    return g;
  };
  const g = set([[plain("aggression", 2)], [plain("aggression", 5)], [plain("aggression", 6), plain("aggression", 3)]]);
  assert.deepEqual(
    g.decision()!.options.map((c) => (c.kind === "dance" ? c.to : c.kind)),
    ["stop", 1, 2],
  );
  pick(g, "dance", (c) => c.to === 2);
  assert.deepEqual([g.decision()!.seat, g.initiative], [2, 2]);
  assert.ok(
    g.decision()!.options.some((c) => c.kind === "lead" && c.card.number === 6 && c.declare === "empath"),
    "the printed number still declares",
  );
  pick(g, "lead", (c) => c.card.number === 6 && c.declare === null);
  g.decision();
  assert.deepEqual([g.leadNumber, g.markers.some((m) => m.box)], [0, false]);
  pick(g, "done");
  assert.equal(g.decision()!.seat, 0, "play goes on clockwise from the new leader");
  // a Rival with no cards can't take it
  const h = set([[plain("aggression", 2)], [], [plain("aggression", 6)]]);
  assert.deepEqual(
    h.decision()!.options.map((c) => (c.kind === "dance" ? c.to : c.kind)),
    ["stop", 2],
  );
  // stopping passes it on as usual, with no zero marker
  pick(h, "stop");
  pick(h, "lead", (c) => c.declare === null);
  assert.equal(h.leadNumber, 6);
});

test("SO02 Dance Caller: the Rival's own pass ends it, and the chapter ends only when everyone with cards has passed in a row", () => {
  const g = start("F27", 2);
  plays(g, [plain("aggression", 2)], [plain("aggression", 5)], [plain("aggression", 6)]);
  g.initiative = 0;
  g.stack = [{ t: "lead" }];
  pick(g, "pass");
  pick(g, "dance", (c) => c.to === 2);
  pick(g, "pass");
  assert.equal(g.decision()!.seat, 0, "clockwise from the Rival");
  pick(g, "pass");
  g.decision();
  assert.deepEqual([g.stack.at(-1)!.t, g.chapter], ["dance", 1], "seat 1 hasn't passed");
  pick(g, "dance", (c) => c.to === 1);
  const { chapter } = g;
  pick(g, "pass");
  assert.ok(g.chapter > chapter || g.stack.at(-1)!.t !== "lead", "now everyone has");
  // no marker is left over
  const h = start("F27", 2);
  plays(h, [plain("aggression", 2)], [plain("aggression", 5)], [plain("aggression", 6)]);
  h.initiative = 0;
  h.stack = [{ t: "lead" }];
  pick(h, "pass");
  pick(h, "dance", (c) => c.to === 2);
  pick(h, "pass");
  pick(h, "lead", (c) => c.declare === null);
  assert.equal(h.leadNumber, 2);
});

test("SO03 The Grand Ball: each chapter tucks 2 of the undealt cards faceup, and cleanup returns them", () => {
  const g = start("F27", 2);
  deal(g);
  const [a, b] = g.ball!;
  assert.equal(g.ball!.length, 2);
  assert.ok(g.seen.includes(a) && g.seen.includes(b) && !g.discard.includes(a));
  assert.equal(g.discard.length + 2 + g.players.reduce((x, p) => x + p.hand.length, 0), g.cards().length);
  g.stack = [{ t: "endChapter" }];
  g.chapter = 3;
  g.auto(g.stack.pop()!);
  assert.deepEqual([g.ball, g.discard.includes(a)], [[], true]);
});

test("SO03 The Grand Ball: the Socialite swaps on their own, and a Rival swaps one card with the Socialite's consent", () => {
  const g = start("F27", 2);
  g.ball = [plain("aggression", 7), plain("mobilization", 2)];
  plays(g, [plain("construction", 1)], [plain("construction", 3), plain("construction", 4)], [plain("construction", 5)]);
  talk(g, 1, 0);
  pick(g, "waltz", (c) => c.take.number === 7);
  assert.deepEqual([g.ball.map((c) => c.number).toSorted(), g.players[0].hand[0].number], [[1, 2], 7]);
  assert.equal(g.decision()!.seat, 1, "it takes their turn to talk");
  assert.ok(!kinds(g).includes("waltz"), "a Rival needs consent, the Summit's caller too");
  // the deal can pay for the consent, and says nothing about which cards
  g.players[1].slots[0] = "fuel";
  pick(g, "offer", (c) => c.to === 0 && c.deal?.a === "resource");
  pick(g, "ask", (c) => c.deal?.a === "ball");
  pick(g, "answer", (c) => c.accept);
  assert.ok(g.players[0].slots.includes("fuel"));
  const d = g.decision()!;
  assert.deepEqual([d.seat, d.options.length], [1, 5], "2 cards for 2 cards, or none");
  pick(g, "waltz", (c) => c.give.number === 3 && c.take.number === 1);
  assert.deepEqual(
    [g.ball.map((c) => c.number).toSorted(), g.players[1].hand.map((c) => c.number)],
    [
      [2, 3],
      [4, 1],
    ],
  );
  assert.ok(!kinds(g).includes("waltz"), "one swap for each consent");
});

test("SO03 The Grand Ball: with no Socialite in play the Summit's caller consents, and swaps on their own", () => {
  const g = start("F27", 2);
  g.fate[0] = "F1";
  g.ball = [plain("aggression", 7)];
  plays(g, [plain("construction", 1)], [plain("construction", 3)], [plain("construction", 5)]);
  talk(g, 1);
  assert.ok(kinds(g).includes("waltz"));
  talk(g, 1, 2);
  assert.ok(!kinds(g).includes("waltz"));
  pick(g, "offer", (c) => c.to === 0 && c.deal === null);
  assert.ok(!g.decision()?.options.some((c) => c.kind === "ask" && c.deal?.a === "ball"), "not the former Socialite's to give");
});

test("SO05 the Socialite's Act II Resolution: what it adds, and Dance Caller and the Grand Ball stay", () => {
  for (const done of [true, false]) {
    const g = start("F27", 2);
    g.objective[0] = done ? 0 : 3;
    g.conclude(0);
    const ids = ["SO06", "SO07", "KC17", "KC24", "KC25"].filter((id) => g.courtDeck.some((c) => c.id === id));
    assert.deepEqual(ids, done ? ["SO06", "SO07", "KC24"] : ["SO06", "KC17", "KC25"]);
    assert.ok(g.has(0, "SO02") && g.laws.includes("SO03") && g.ball);
  }
});

test("SO06 An Invitation: a Rival who holds the named card gives it and draws the bottom discard, or its player draws", () => {
  const set = () => {
    const g = start("F27", 2);
    g.ball = [plain("aggression", 2)];
    plays(g, [plain("aggression", 3)], [plain("aggression", 4), plain("aggression", 5)], []);
    g.discard = [plain("construction", 2), plain("construction", 3)];
    g.stack = [];
    g.secured(0, card("SO06"), 0);
    return g;
  };
  const g = set();
  const named = g.decision()!.options.flatMap((c) => (c.kind === "beckon" ? [c.card] : []));
  assert.equal(g.decision()!.options.length, named.length, "the declaration isn't optional");
  assert.ok(!named.some((c) => c.suit === "aggression" && (c.number === 2 || c.number === 3)), "not a tucked card, or one they have");
  assert.equal(named.filter((c) => c.event).length, 1);
  pick(g, "beckon", (c) => c.card.suit === "aggression" && c.card.number === 4);
  assert.deepEqual(
    g.players.slice(0, 2).map((p) => p.hand.map((c) => c.number)),
    [
      [3, 4],
      [5, 2],
    ],
  );
  const h = set();
  pick(h, "beckon", (c) => c.card.suit === "aggression" && c.card.number === 6);
  assert.deepEqual([h.players[0].hand.map((c) => c.number), h.discard.length], [[3, 2], 1]);
  const e = set();
  e.discard = [];
  pick(e, "beckon", (c) => c.card.suit === "aggression" && c.card.number === 5);
  assert.deepEqual(
    e.players.slice(0, 2).map((p) => p.hand.map((c) => c.number)),
    [[3, 5], [4]],
  );
});

test("SO06 An Invitation: nobody names an Event while they hold one or the Grand Ball has one", () => {
  // the user ruled 2026-12-28: "an action card you don't have" is a kind of card, and Events are all one kind
  const named = (where: "mine" | "ball" | "rival") => {
    const g = start("F27", 2);
    const event = g.cards().find((c) => c.event)!;
    g.ball = where === "ball" ? [event] : [];
    plays(g, where === "mine" ? [event] : [], where === "rival" ? [event] : [], []);
    g.stack = [];
    g.secured(0, card("SO06"), 0);
    return g.decision()!.options.filter((c) => c.kind === "beckon" && c.card.event).length;
  };
  assert.deepEqual([named("mine"), named("ball"), named("rival")], [0, 0, 1]);
});

test("SO07 Nectar Dealer: playing Mobilization or Administration, a Copy too, may swap a Fuel for a Rival's resource or the other way", () => {
  const set = (suit: Suit, mode: "copy" | "pivot") => {
    const g = start("F27", 2);
    g.hire(0, card("SO07"));
    plays(g, [plain(suit, 3)], [], []);
    g.players[0].slots = ["fuel", "relic", null, null, null, null];
    g.players[1].slots = ["psionic", "fuel", null, null, null, null];
    g.players[2].slots = [null, null, null, null, null, null];
    g.lead = plain("aggression", 4);
    g.leadNumber = 4;
    g.initiative = 1;
    g.played = [{ seat: 1, card: g.lead, up: true }];
    g.stack = [{ t: "follow", seat: 0 }];
    pick(g, "play", (c) => c.mode === mode);
    return g;
  };
  const { supply } = start("F27", 2);
  for (const mode of ["copy", "pivot"] as const) {
    const g = set("mobilization", mode);
    assert.deepEqual(
      g.decision()!.options.map((c) => (c.kind === "barter" ? `${c.give} ${c.take} ${c.from}` : c.kind)),
      ["stop", "fuel psionic 1", "relic fuel 1"],
    );
    pick(g, "barter", (c) => c.take === "psionic");
    assert.deepEqual([g.players[0].slots.slice(0, 2), g.players[1].slots.slice(0, 2), g.supply], [["psionic", "relic"], ["fuel", "fuel"], supply]);
    assert.ok(!kinds(g).includes("barter"));
  }
  assert.ok(!kinds(set("construction", "pivot")).includes("barter"));
});

test("SO11 Socialite Act III setup: the Socialite gives one Rival the Current Partner token and another the Future one", () => {
  const g = start("F27", 3);
  assert.deepEqual(
    g.laws.filter((x) => x.startsWith("SO")),
    ["SO12", "SO13"],
  );
  g.stack = [{ t: "couple", seat: 0 }];
  assert.deepEqual(
    g.decision()!.options.map((c) => c.kind === "couple" && [c.current, c.future]),
    [
      [1, 2],
      [2, 1],
    ],
  );
  pick(g, "couple", (c) => c.current === 2);
  assert.deepEqual(g.partners, [2, 1]);
});

test("SO12 Dance Partners: a Summit moves the Future token with its new holder's consent, the Current Partner's too, and cleanup flips both", () => {
  const g = start("F27", 3);
  g.partners = [2, 1];
  talk(g, 1, 0);
  assert.ok(!g.decision()!.options.some((c) => c.kind === "offer" && c.to === 1 && c.deal?.a === "partner"), "seat 1 has it");
  pick(g, "offer", (c) => c.to === 2 && c.deal?.a === "partner");
  pick(g, "ask", (c) => c.deal === null);
  pick(g, "answer", (c) => c.accept);
  assert.deepEqual(g.partners, [2, 2]);
  g.partners = [2, 1];
  g.stack = [];
  g.endChapter();
  assert.deepEqual(g.partners, [1, 2]);
});

test("SO12 Dance Partners: after each cleanup's deal the Socialite and the new Current Partner pass each other a card, and only they know it", () => {
  const g = start("F27", 3);
  g.partners = [1, 2];
  g.ball = [];
  g.chapter = 1;
  deal(g);
  assert.equal(g.stack.at(-1)!.t, "lead", "setup's deal passes nothing");
  g.chapter = 2;
  deal(g);
  const [mine, theirs] = [g.players[0].hand[2], g.players[1].hand[4]];
  assert.deepEqual([g.decision()!.seat, g.decision()!.options.length], [0, 6]);
  pick(g, "present", (c) => c.card === mine);
  assert.ok(g.players[0].hand.includes(mine), "both choose first");
  assert.equal(g.decision()!.seat, 1);
  pick(g, "present", (c) => c.card === theirs);
  assert.ok(g.players[0].hand.includes(theirs) && g.players[1].hand.includes(mine));
  assert.deepEqual(g.players.map((p) => p.hand.length).slice(0, 2), [6, 6]);
  assert.deepEqual(g.glimpsed, [
    { by: 0, of: 1, cards: [mine] },
    { by: 1, of: 0, cards: [theirs] },
  ]);
  assert.equal(g.stack.at(-1)!.t, "lead");
});

test("SO13 Spotlight Tokens: a lead takes one, the partners' count for the grand ambitions, and other Rivals' score 2 Power each", () => {
  const g = start("F27", 3);
  g.partners = [1, 2];
  plays(g, [], [plain("aggression", 4)], []);
  g.initiative = 1;
  g.stack = [{ t: "lead" }];
  pick(g, "lead", (c) => c.declare === null);
  assert.deepEqual(g.spotlights, [0, 1, 0]);
  g.spotlights = [1, 2, 3];
  assert.deepEqual(g.grand(0), [true, false]);
  g.spotlights = [1, 4, 1];
  assert.deepEqual(g.grand(0), [true, true]);
  // no ambition was declared, and it still scores
  for (const m of g.markers) m.box = null;
  g.stack = [];
  const before = g.players.map((p) => p.power);
  g.endChapter();
  assert.deepEqual([g.players[1].power - before[1], g.players[2].power - before[2]], [0, 2]);
  assert.deepEqual(g.spotlights, [0, 0, 0]);
});

test("the new Fates: playing on from a clone leaves the campaign it came from alone", () => {
  let heralds = 0;
  let spies = 0;
  for (let seed = 1; seed <= 24; seed++) {
    const g = new Campaign({ players: 2 + (seed % 3), rng: mulberry32(seed), kit: true, halls: true });
    for (let d = g.decision(), n = 0; d; d = g.decision(), n++) {
      if (n % (g.spies ? 5 : 40) === 0) {
        heralds += +!!g.duty;
        spies += g.spies;
        const before = save(g);
        const c = Object.assign(g.clone(), { rng: mulberry32(n) });
        for (let k = 0, e = c.decision(); e && k < 60; k++, e = c.decision()) c.apply(e.options[Math.floor(c.rng() * e.options.length)]);
        assert.equal(save(g), before, `seed ${seed}, decision ${n}`);
      }
      g.apply(d.options[Math.floor(g.rng() * d.options.length)]);
    }
  }
  assert.ok(heralds > 20 && spies > 20, `${heralds} boards with the Herald, ${spies} Spies`);
});

test("the new Fates: random campaigns play all three Acts, and every piece stays accounted for", () => {
  const r = spawnSync(process.execPath, ["--test", "--test-name-pattern", "^random campaigns", "src/campaign.test.ts"], {
    env: { ...process.env, KIT: "1", HALLS: "1", NODE_TEST_CONTEXT: undefined },
    encoding: "utf8",
  });
  assert.equal(r.status, 0, r.stdout);
  assert.match(r.stdout, /pass 1\b/);
});

/** A campaign with the Councilor's Act I setup on seat 0, up to the first choice after the Fates are picked. */
function council(fates = ["F25", "F2", "F6"]) {
  const g = new Campaign({ players: 3, rng: mulberry32(7), first: 0, fates });
  for (let d = g.decision()!; d.options[0].kind === "fate"; d = g.decision()!) g.apply(d.options[0]);
  return g;
}
/** An Act I campaign past setup, with `first` as First Regent. */
function seated(first = 1) {
  const g = council();
  for (let d = g.decision()!; g.stack.at(-1)!.t !== "lead"; d = g.decision()!) g.apply(d.options[0]);
  g.first = first;
  return g;
}
const shapes = (g: G) => g.decision()!.options.flatMap((c) => (c.kind === "ask" && c.deal?.a === "shape" ? [c.deal.policy] : []));
/** Seat 0 asks \`to\` for \`a\`, offering nothing, and they answer. */
function ask(g: G, to: number, a: string, accept = true, test: (d: { policy?: string; resource?: string }) => boolean = () => true) {
  pick(g, "offer", (c) => c.to === to && c.deal === null);
  pick(g, "ask", (c) => c.deal?.a === a && test(c.deal as object));
  pick(g, "answer", (c) => c.accept === accept);
}

test("CO01 Councilor Act I setup: a Senior Regent with both cards picks the First Regent, who has the initiative", () => {
  const g = council();
  const d = g.decision()!;
  assert.deepEqual([d.seat, d.options], [0, [1, 2].map((to) => ({ kind: "endorse", to }))]);
  pick(g, "endorse", (c) => c.to === 2);
  assert.deepEqual([g.first, g.initiative, g.senior[0], g.has(0, "CO03"), g.knows(0, "CO02"), g.agreed, g.objective[0]], [2, 2, true, true, true, false, 18]);
  for (const x of ["F1", "F7"]) {
    const h = council(["F25", x, "F6"]);
    assert.notEqual(h.decision()!.options[0].kind, "endorse");
    assert.equal(h.first, 1);
  }
});

test("CO02 Council Seat: a Rival First Regent consents, a change advances 2, and keeping the Policy flips the card for nothing", () => {
  const g = seated();
  const [now, next] = g.govern;
  talk(g, 0);
  assert.ok(!kinds(g).includes("shape"));
  pick(g, "offer", (c) => c.to === 2 && c.deal === null);
  assert.deepEqual(shapes(g), [], "seat 2 isn't the First Regent");
  talk(g, 0);
  ask(g, 1, "shape", true, (d) => d.policy === next);
  assert.deepEqual([g.govern[0], g.agreed, g.objective[0]], [next, true, 16]);
  talk(g, 0);
  pick(g, "offer", (c) => c.to === 1 && c.deal === null);
  assert.deepEqual(shapes(g), [], "it shows Policy Agreement");
  const h = seated();
  talk(h, 0);
  ask(h, 1, "shape", true, (d) => d.policy === now);
  assert.deepEqual([h.govern[0], h.agreed, h.objective[0]], [now, true, 18]);
  const own = seated(0);
  talk(own, 0);
  assert.ok(!kinds(own).includes("shape"), "the First Regent has to be a Rival");
  // no card of theirs asks for a Regent, but an Outlaw can't advance
  const out = seated();
  out.regent[0] = out.senior[0] = false;
  talk(out, 0);
  ask(out, 1, "shape", true, (d) => d.policy === next);
  assert.deepEqual([out.govern[0], out.objective[0]], [next, 18]);
});

test("CO02 Policy Agreement: the First Regent has to enforce, its player can't become First Regent, and the next Summit flips it", () => {
  const g = seated();
  g.agreed = true;
  g.stack = [{ t: "govern", seat: 1 }];
  assert.ok(!kinds(g).includes("policy"));
  assert.ok(g.stack.some((t) => t.t === "imperial"));
  g.stack = [{ t: "crown", seat: 0 }];
  assert.ok(!g.decision()?.options.some((c) => c.kind === "enlist"));
  g.stack = [{ t: "crown", seat: 2 }];
  assert.ok(kinds(g).includes("enlist"));
  // the tile passes over them, and to nobody when they're the only Regent left
  g.players[0].power = 30;
  g.outlaw(1);
  assert.equal(g.first, 2);
  g.outlaw(2);
  assert.equal(g.first, null);
  g.stack = [{ t: "call", seat: 2 }];
  pick(g, "summit");
  assert.equal(g.agreed, false);
});

test("CO01 Balance Power: 2 for each new First Regent, each Regent who wins, and each Outlaw who doesn't", () => {
  const g = seated();
  g.reign(1);
  assert.equal(g.objective[0], 18, "seat 1 already is");
  g.reign(2);
  g.reign(1);
  g.reign(0);
  assert.equal(g.objective[0], 12);
  // Regent 0 wins Tycoon. Regent 1 wins nothing, and neither does Outlaw 2.
  const h = seated();
  h.regent[2] = false;
  for (const p of h.players) {
    p.slots.fill(null);
    p.guild = [];
  }
  h.players[0].slots[0] = "fuel";
  h.markers[0].box = "tycoon";
  h.stack = [];
  h.endChapter();
  assert.equal(h.objective[0], 14);
  // tied for first, nobody wins (12.5.2)
  const tie = seated();
  tie.regent[2] = false;
  for (const p of tie.players) {
    p.slots.fill(null);
    p.guild = [];
  }
  tie.players[0].slots[0] = tie.players[2].slots[0] = "fuel";
  tie.markers[0].box = "tycoon";
  tie.stack = [];
  tie.endChapter();
  assert.equal(tie.objective[0], 16);
});

test("CO03 Council Inquisitor can't steal from the Trust what the First Regent's Keeper's Trust keeps", () => {
  // L21: "Rivals cannot steal resources from you that are the same as resources they have already"
  const g = seated();
  g.trust = ["fuel", "relic"];
  g.players[0].slots = ["relic", null, null, null, null, null];
  g.players[g.first!].lore.push("L21");
  g.markers[0].box = "keeper";
  talk(g, 0);
  const audits = g.deals(2, 0).flatMap((d) => (d.a === "audit" ? [d.resource] : []));
  assert.deepEqual(audits, ["fuel"]);
});

test("CO03 Council Inquisitor: once a Summit it steals from the Trust with any Rival Regent's consent, and its Crisis takes a Favor", () => {
  const g = seated();
  g.trust = ["fuel", "relic"];
  g.players[0].slots.fill(null);
  talk(g, 0);
  const power = g.players[1].power;
  ask(g, 2, "audit", true, (d) => d.resource === "relic");
  assert.deepEqual([g.trust, g.players[0].slots.includes("relic"), g.players[1].power], [["fuel"], true, power]);
  g.stack = [{ ...g.stack[0], seat: 0 } as never];
  pick(g, "offer", (c) => c.to === 2 && c.deal === null);
  assert.ok(!g.decision()!.options.some((c) => c.kind === "ask" && c.deal?.a === "audit"), "once per Summit");
  const h = seated();
  h.regent[2] = false;
  h.stack = h.fateCrises().toReversed();
  h.decision();
  assert.equal(h.favors[0][1], g.favors[0][1] + 1, "seat 1 is the only Rival Regent");
  const i = seated();
  i.stack = i.fateCrises().toReversed();
  assert.deepEqual(i.decision()!.options, [
    { kind: "tribute", from: 1 },
    { kind: "tribute", from: 2 },
  ]);
});

test("CO01 Councilor Act I setup: the starting placements follow the initiative the Councilor gave", () => {
  // 3.2.2.3 comes before 3.2.2.7: "In turn order, each player places 3 ships and 1 building". RULINGS.md has the same for the Steward and the Admiral
  const g = council();
  pick(g, "endorse", (c) => c.to === 2);
  const seats: number[] = [];
  for (let d = g.decision()!; g.stack.some((t) => t.t === "settle"); d = g.decision()!) {
    if (g.stack.at(-1)!.t === "settle") seats.push(d.seat);
    g.apply(d.options[0]);
  }
  assert.deepEqual(seats, [2, 0, 1, 1, 0, 2]);
});

test("CO04 the Councilor's Act I Resolution: both Auditors either way, and a failure scraps Council Seat", () => {
  for (const done of [true, false]) {
    const g = seated();
    g.objective[0] = done ? 0 : 3;
    g.agreed = true;
    g.resolve(0);
    assert.ok(["KC17", "KC25"].every((id) => g.courtDeck.some((c) => c.id === id)));
    assert.deepEqual([g.knows(0, "CO02"), g.agreed], [done, done]);
  }
});

test("CO07 Councilor Act II: High Council Seat on its front, Council Privilege, the edict, and 20 to go", () => {
  const g = start("F25", 2);
  assert.deepEqual([g.objective[0], g.knows(0, "CO08"), g.knows(0, "CO09"), g.laws.includes("CO10"), g.agreed], [20, true, true, true, false]);
});

test("CO07 Guide the Imperial Policy: each Imperial Action advances by what its Policy counts, an Outlaw's too", () => {
  const act = (policy: "war" | "peace" | "escalation", set: (g: G) => void = () => {}) => {
    const g = start("F25", 2);
    g.chapter = 3;
    g.govern = [policy, ...g.govern.filter((x) => x !== policy)];
    for (const p of g.players) {
      p.captives.fill(0);
      for (const t of p.trophies) t.fill(0);
    }
    set(g);
    g.stack = [{ t: "imperial", seat: 1 }];
    g.decision();
    return 20 - g.objective[0];
  };
  assert.equal(act("peace"), 3);
  assert.equal(
    act("escalation", (g) => (g.trust = ["fuel", "fuel", "relic"])),
    2,
  );
  // seat 0 has an Imperial Trophy, seat 1 only a Captive of a Regent, and seat 2 is an Outlaw
  assert.equal(
    act("war", (g) => {
      g.regent[2] = false;
      g.players[0].trophies[g.E][0] = 1;
      g.players[1].captives[0] = 1;
      g.players[2].captives[1] = 1;
    }),
    1,
  );
  assert.equal(
    act("peace", (g) => (g.regent[0] = false)),
    3,
  );
});

test("CO08 High Council Seat: the First Regent consents, their own consent will do, and any Rival Regent's in a Summit its player called", () => {
  const g = start("F25", 2);
  g.first = 1;
  talk(g, 1, 0);
  pick(g, "offer", (c) => c.to === 2 && c.deal === null);
  assert.deepEqual(shapes(g), []);
  talk(g, 0);
  pick(g, "offer", (c) => c.to === 2 && c.deal === null);
  assert.equal(shapes(g).length, 3);
  g.first = 0;
  talk(g, 1, 0);
  const next = g.govern[1];
  pick(g, "shape", (c) => c.policy === next);
  assert.deepEqual([g.govern[0], g.agreed, g.first, g.objective[0]], [next, true, 0, 20], "and they stay First Regent");
});

test("CO09 Council Privilege: Forgive, then Honor in a later Summit, on their own title too", () => {
  const g = start("F25", 2);
  g.probate[1] = true;
  talk(g, 0);
  ask(g, 1, "pardon");
  assert.equal(g.probate[1], false);
  g.stack = [{ ...g.stack[0], seat: 0 } as never];
  pick(g, "offer", (c) => c.to === 1 && c.deal === null);
  assert.ok(!g.decision()!.options.some((c) => c.kind === "ask" && c.deal?.a === "honor"), "they became an Imperial Regent this Summit");
  talk(g, 0);
  ask(g, 1, "honor");
  assert.equal(g.senior[1], true);
  talk(g, 0);
  pick(g, "honor");
  assert.equal(g.senior[0], true);
  // a Favor forces Forgive, which replaces no piece, and never Honor, which does
  g.probate[2] = true;
  g.favors[0] = [0, 0, 1];
  const forced = () => {
    g.stack = [{ t: "talks", seat: 0, passes: 0, made: [0, 0, 0], caller: 0, had: [0, 0, 1] }];
    return g.decision()!.options.flatMap((c) => (c.kind === "force" ? [c.deal.a] : []));
  };
  assert.ok(forced().includes("pardon"));
  g.probate[2] = false;
  assert.ok(!forced().includes("honor"));
});

test("CO08 and CO09: an action on a player's own consent isn't a proposal, so it outlasts them", () => {
  // 17.2: "all players may take any number of Negotiation actions." Only the engine caps proposals (judge 225).
  const g = start("F25", 2);
  g.first = 0;
  g.stack = [{ t: "talks", seat: 0, passes: 0, made: [99, 0, 0], caller: 1, had: [0, 0, 0] }];
  const kinds = new Set(g.decision()!.options.map((c) => c.kind));
  assert.deepEqual([kinds.has("offer"), kinds.has("shape"), kinds.has("honor")], [false, true, true]);
});

test("a tradeless Summit lists everything but offers, and copies stay tradeless", () => {
  const g = start("F25", 2);
  talk(g, 0);
  const all = g.decision()!.options;
  assert.ok(all.some((c) => c.kind === "honor") && all.some((c) => c.kind === "offer"));
  g.tradeless = true;
  assert.deepEqual(
    g.clone().decision()!.options,
    all.filter((c) => c.kind !== "offer"),
  );
});

test("CO10 Institute Policy Regime: the last regime goes back, and the seat's player may place the one for the Policy now", () => {
  const g = start("F25", 2);
  g.govern = ["peace", "war", "escalation"];
  g.regime = "war";
  g.stack = g.edict(6).toReversed();
  assert.equal(g.regime, null);
  assert.deepEqual([g.decision()!.seat, g.decision()!.options], [0, [{ kind: "stop" }, { kind: "regime", policy: "peace" }]]);
  pick(g, "regime");
  assert.equal(g.regime, "peace");
  // whoever holds the seat, whatever their Fate
  g.fate[0] = "F13";
  assert.equal(g.edict(6).length, 1);
  g.forget("CO08");
  assert.deepEqual(g.edict(6), []);
});

test("CO11 Imperial Protection: one Imperial ship, damaged or not, protects Rival Regents in its whole cluster", () => {
  const g = start("F25", 2);
  for (let s = 0; s < 24; s++) for (const row of [g.fresh, g.damaged]) row[s].fill(0);
  g.fresh[1][0] = g.fresh[1][1] = 1;
  const fights = () => {
    const out: import("./game.ts").Choice[] = [];
    g.battles(0, out);
    return out.some((c) => c.kind === "battle" && c.system === 1 && c.defender === 1);
  };
  g.damaged[2][g.E] = 1;
  assert.ok(fights());
  g.regime = "war";
  assert.ok(!fights());
  g.regent[1] = false;
  assert.ok(fights(), "an Outlaw");
  g.regent[1] = true;
  g.damaged[2][g.E] = 0;
  assert.ok(fights());
});

test("CO12 Imperial Surveillance: a Regent who secures returns Rival Regents' agents, and an Outlaw captures them", () => {
  for (const outlaw of [false, true]) {
    const g = start("F25", 2);
    g.regime = "escalation";
    g.regent = [!outlaw, true, false];
    g.players[0].captives.fill(0);
    const i = g.court.findIndex((c) => c.card.kind === "guild");
    g.court[i].agents = [3, 1, 1];
    const supply = g.players[1].agents;
    g.take(0, i, "captives");
    assert.deepEqual([g.players[0].captives.slice(0, 3), g.players[1].agents - supply], outlaw ? [[0, 1, 1], 0] : [[0, 0, 1], 1]);
  }
});

test("CO13 Imperial Celebration: a Regent in second place behind a Regent scores their city bonus", () => {
  const score = (set: (g: G) => void) => {
    const g = start("F25", 2);
    g.regime = "peace";
    for (const p of g.players) {
      p.slots.fill(null);
      p.guild = [];
    }
    g.players[1].slots.splice(0, 2, "fuel", "fuel");
    g.players[2].slots[0] = "fuel";
    g.league = [];
    g.players[2].cities = 0;
    g.markers[0].box = "tycoon";
    set(g);
    const before = g.players[2].power;
    g.stack = [];
    g.endChapter();
    return g.players[2].power - before - g.markers[0].second;
  };
  const g = start("F25", 2);
  g.players[2].cities = 0;
  assert.ok(g.bonus(g.players[2]) > 0);
  assert.equal(
    score(() => {}),
    g.bonus(g.players[2]),
  );
  assert.equal(
    score((x) => (x.regent[1] = false)),
    0,
    "an Outlaw won",
  );
  assert.equal(
    score((x) => (x.players[2].slots[1] = "fuel")),
    0,
    "tied for first, nobody got first place",
  );
});

test("CO14 the Councilor's Act II Resolution: Whisperers and Supplicants either way, and a failure scraps Council Privilege", () => {
  for (const done of [true, false]) {
    const g = start("F25", 2);
    g.objective[0] = done ? 0 : 3;
    g.conclude(0);
    assert.ok(["SP07", "KC23"].every((id) => g.courtDeck.some((c) => c.id === id)));
    assert.deepEqual([g.knows(0, "CO09"), g.knows(0, "CO08")], [done, true]);
  }
});

test("CO17 Councilor Act III: no Rival wins Tyrant, and the First Regent changed players or they're the only Regent", () => {
  const g = start("F25", 3);
  assert.ok(g.knows(0, "CO19"));
  g.first = 1;
  assert.deepEqual(g.grand(0), [true, false]);
  g.markers[0].box = "tyrant";
  g.players[1].captives[2] = 2;
  assert.deepEqual(g.grand(0), [false, false]);
  g.players[2].captives[1] = 2;
  assert.deepEqual(g.grand(0), [true, false], "they tie, so nobody wins");
  g.reign(2);
  g.reign(1);
  assert.deepEqual(g.grand(0), [true, true], "it changed and changed back");
  g.stack = [];
  g.endChapter();
  assert.equal(g.grand(0)[1], false);
  // from nobody to a player isn't a change of players
  g.first = null;
  g.reign(2);
  assert.equal(g.grand(0)[1], false);
  g.regent = [true, false, false];
  assert.equal(g.grand(0)[1], true);
});

test("CO18 Prime Council: only the Councilor captures Regents' agents there as a Regent", () => {
  for (const seat of [0, 1]) {
    const g = start("F25", 3);
    const i = g.court.findIndex((c) => c.card.kind === "council");
    g.court[i].agents = [1, 1, 1];
    g.regent = [true, true, true];
    g.players[seat].captives.fill(0);
    g.take(seat, i, "captives");
    assert.equal(
      g.players[seat].captives.reduce((x, k) => x + k, 0),
      seat ? 0 : 2,
    );
  }
});

test("CO19 Prime Council Seat: any Rival Regent consents, and its player can still become First Regent", () => {
  const g = start("F25", 3);
  g.first = 1;
  talk(g, 1, 0);
  ask(g, 2, "shape", true, (d) => d.policy === g.govern[0]);
  assert.equal(g.agreed, true);
  g.stack = [{ t: "crown", seat: 0 }];
  assert.ok(kinds(g).includes("enlist"));
});

/** A campaign with the Radical in seat 0, `cadres` as [resource, planet, hits]. */
function radical(era: 1 | 2 | 3 = 1, ...cadres: [Resource, number, number?][]) {
  const g =
    era > 1
      ? start("F26", era as 2 | 3)
      : (() => {
          const g = new Campaign({ players: 3, rng: mulberry32(3), first: 0, fates: ["F26", "F1", "F4"], kit: true, halls: true });
          for (let d = g.decision(); d && !g.stack.some((t) => t.t === "lead"); d = g.decision()) g.apply(d.options[0]);
          return g;
        })();
  for (let s = 0; s < 24; s++) {
    g.fresh[s].fill(0);
    g.damaged[s].fill(0);
    g.buildings[s] = g.buildings[s].map(() => null);
  }
  if (era > 1) g.cadres = RESOURCES.map(() => ({ at: null, worn: 0, by: null }));
  if (era > 1 && !g.players[0].lore.includes("RA04")) g.grant(0, "RA04");
  if (!g.players[0].guild.some((c) => c.id === "RA03")) g.hire(0, card("RA03"));
  for (const p of g.players) p.slots.fill(null);
  for (const [r, at, worn = 0] of cadres) g.cadres[RESOURCES.indexOf(r)] = { at, worn, by: null };
  g.objective[0] = 20;
  g.regent.fill(true);
  return g;
}
const PLANET = (r: Resource, k = 0) => TYPE.flatMap((x, s) => (x === r ? [s] : []))[k];
const CITY_AT = (owner: number, damaged = false) => ({ owner, kind: "city" as const, damaged });
const strikes = (g: G) => g.decision()!.options.filter((c): c is Kind<"battle"> => c.kind === "battle" && !!c.cadre);
function lands(g: G, hits: number, blanks = 0) {
  rigged(g, ...Array(hits).fill(HIT), ...Array(blanks).fill(MISS));
}
/** Attaches the Radical's `id` to the Imperial Council, In Session. */
function attached(g: G, id: "RA05" | "RA20") {
  g.attachments = [];
  g.convene();
  g.rise(id);
}

test("RA01: Freedom Fighters, Solidarity, and 5 Cadres, and the Court deck's Free States Revolt is scrapped", () => {
  const g = new Campaign({ players: 3, rng: mulberry32(3), first: 0, fates: ["F26", "F1", "F4"], kit: true, halls: true });
  for (let d = g.decision(); d && !g.stack.some((t) => t.t === "lead"); d = g.decision()) g.apply(d.options[0]);
  assert.ok(g.players[0].guild.some((c) => c.id === "RA03"));
  assert.ok(g.players[0].lore.includes("RA04") && g.laws.includes("RA02"));
  assert.deepEqual([g.cadres.length, g.courtDeck.some((c) => c.id === "CC14")], [5, false]);
  assert.ok(g.tuckedAway("RA05"));
});

// Setup says "from the Court deck", and the Court is dealt first. The user: "Scrap it if it's face up".
test("RA01: setup scraps the Court deck's Free States Revolt from the Court too, and refills it", () => {
  let dealt = 0;
  for (let seed = 0; seed < 60; seed++) {
    const g = new Campaign({ players: 3, rng: mulberry32(seed), first: 0, fates: ["F26", "F1", "F4"], kit: true, halls: true });
    dealt += +g.court.some((c) => c.card.id === "CC14");
    for (let d = g.decision(); d && !g.stack.some((t) => t.t === "lead"); d = g.decision()) g.apply(d.options[0]);
    assert.deepEqual([[...g.court.map((c) => c.card), ...g.courtDeck].some((c) => c.id === "CC14"), g.scrapped.filter((c) => c.id === "CC14").length, g.court.length], [false, 1, 5]);
  }
  assert.ok(dealt > 5);
});

test("RA02 Free Cadres: no building slot, no control, and only the Free States defend with one", () => {
  const s = PLANET("material");
  const g = radical(1, ["material", s]);
  g.fresh[s][1] = 1;
  assert.equal(g.controller(s), 1);
  turn(g, 1);
  const free = g.decision()!.options.filter((c): c is Kind<"battle"> => c.kind === "battle" && c.defender === g.F);
  assert.ok(free.length && free.every((c) => !c.raid), "a lone Cadre can be battled, with no raid dice");
  assert.ok(g.buildings[s].includes(null));
});

test("RA02 Free Cadres: 2 hits damage one and 2 more destroy it, one alone does nothing, and it's a Trophy until Warlord scores", () => {
  const s = PLANET("material");
  const g = radical(1, ["material", s]);
  g.buildings[s][0] = CITY_AT(g.F);
  g.fresh[s][1] = 4;
  g.regent[1] = false;
  const attack = (hits: number) => {
    turn(g, 1);
    lands(g, hits, 4 - hits);
    pick(g, "battle", (c) => c.defender === g.F && !c.assault && c.skirmish === 4 && !c.raid);
    while (g.decision()?.options.some((c) => c.kind === "hit")) pick(g, "hit", (c) => c.target === "cadre");
  };
  attack(3);
  assert.deepEqual([g.cadres[0].worn, g.buildings[s][0]!.damaged], [2, false]);
  attack(2);
  assert.deepEqual(g.cadres[0], { at: null, worn: 0, by: 1 });
  assert.equal(g.count("warlord", 1), 1);
  assert.deepEqual(g.players[1].outrage, []);
  // Rally can't place a Trophy
  assert.ok(!g.actions(0, ["influence"]).some((c) => c.kind === "rally" && c.system === s));
  g.markers[0].box = "warlord";
  g.stack = [];
  g.endChapter();
  assert.equal(g.cadres[0].by, null);
});

test("RA03 Strike: 1 die and 1 for each icon, a Rival Regent with Imperial ships, no ships join, and it takes Trophies", () => {
  const s = PLANET("material");
  const g = radical(1, ["material", s]);
  g.players[0].slots[0] = "material";
  g.players[0].slots[1] = "fuel";
  g.players[0].guild = [card("RA03")];
  g.fresh[s][0] = 2;
  g.damaged[s][1] = 1;
  g.fresh[s][g.E] = 1;
  turn(g, 0);
  const mine = strikes(g).find((c) => c.defender === 1)!;
  assert.deepEqual([mine.skirmish, mine.assault, mine.raid], [3, 0, 0]);
  lands(g, 1, 2);
  g.apply(mine);
  assert.deepEqual(
    g.decision()!.options.map((c) => (c.kind === "hit" ? c.target : c.kind)),
    ["damaged", "imperial"],
  );
  pick(g, "hit", (c) => c.target === "damaged");
  assert.deepEqual([g.players[0].trophies[1][0], g.fresh[s][0], g.objective[0]], [1, 2, 18]);
});

// 13.4: harm "means choosing as defender in battle", so Ceasefires' Weapon is back in the supply before the dice.
test("RA03 Strike: the Weapon spent for Ceasefires isn't one of its icons", () => {
  const s = PLANET("weapon");
  for (const [guild, dice] of [
    [["RA03"], 2],
    [["RA03", "F1503"], 3],
  ] as const) {
    const g = radical(1, ["weapon", s]);
    g.players[0].slots = ["weapon", "weapon", null, null, null, null];
    g.players[0].guild = guild.map(card);
    g.arsenal = guild.length - 1;
    g.fresh[s][1] = 1;
    g.peace = Array(6).fill(true);
    turn(g, 0);
    const icons = g.players[0].guild.filter((c) => c.suit === "weapon").length;
    const mine = strikes(g).find((c) => c.defender === 1)!;
    assert.equal(mine.skirmish, dice + icons);
    g.apply(mine);
    g.apply(g.decision()!.options[0]);
    assert.equal(g.strike(0, s, 1), mine.skirmish, "the same after paying");
  }
  // a Monopoly counts the supply, where the Weapon goes
  const g = radical(1, ["weapon", s]);
  g.players[0].slots = ["weapon", null, null, null, null, null];
  g.supply.weapon = 2;
  g.monopolies[RESOURCES.indexOf("weapon")] = 0;
  assert.deepEqual([g.strike(0, s, 1), (g.peace = Array(6).fill(true)) && g.strike(0, s, 1)], [4, 4]);
  // RA Law 13, Growing Discontent: "Resources spent and discarded go here, not the supply."
  g.discontent = [];
  const listed = g.strike(0, s, 1);
  g.pay(0, "weapon");
  g.peace = Array(6).fill(false);
  assert.deepEqual([listed, g.strike(0, s, 1)], [3, 3]);
});

test("RA03 Strike: 6 dice at most, only a fresh Cadre, and a city it destroys Provokes no Outrage and ransacks nothing", () => {
  const s = PLANET("weapon");
  const g = radical(1, ["weapon", s]);
  g.players[0].slots = ["weapon", "weapon", "weapon", "weapon", "weapon", null];
  g.players[0].guild = [card("RA03"), card("KC19")];
  assert.ok(g.strike(0, s, 1) <= 6);
  g.buildings[s][0] = CITY_AT(1, true);
  g.players[1].cities--;
  turn(g, 0);
  const mine = strikes(g)[0];
  lands(g, 1, mine.skirmish - 1);
  g.apply(mine);
  g.decision();
  assert.deepEqual([g.buildings[s][0], g.players[0].outrage, g.players[0].trophies[1][1]], [null, [], 1]);
  assert.ok(!g.stack.some((t) => t.t === "ransack"));
  g.cadres[RESOURCES.indexOf("weapon")].worn = 2;
  g.buildings[s][0] = CITY_AT(1);
  turn(g, 0);
  assert.deepEqual(strikes(g), []);
});

test("RA01 Form the Militant Vanguard: 2 for a Rival's ship a Cadre destroys, 1 for a Regent's or Imperial ship without one", () => {
  const s = PLANET("fuel");
  const sinks = (owner: "E" | number, cadre: boolean, regent = true) => {
    const g = radical(1, ["fuel", s]);
    const o = owner === "E" ? g.E : owner;
    if (o < 3) g.regent[o] = regent;
    g.regent[0] = false;
    g.damaged[s][o] = 1;
    g.fresh[s][0] = 1;
    g.players[0].guild = [card("RA03")];
    turn(g, 0);
    const c = g.decision()!.options.find((c) => c.kind === "battle" && !!c.cadre === cadre && c.defender === o && !c.assault && c.skirmish === 1 && !c.raid)!;
    lands(g, 1);
    g.apply(c);
    g.decision();
    assert.equal(g.damaged[s][o], 0);
    return 20 - g.objective[0];
  };
  assert.deepEqual([sinks(1, true), sinks(1, true, false), sinks("E", true)], [2, 2, 0]);
  assert.deepEqual([sinks(1, false), sinks(1, false, false), sinks("E", false)], [1, 0, 1]);
});

test("RA03 Strike by a Rival who stole Freedom Fighters: their icons and Trophies, and the Radical still advances", () => {
  const s = PLANET("relic");
  const g = radical(1, ["relic", s]);
  g.players[0].guild = [];
  g.players[1].guild = [card("RA03")];
  g.players[1].slots[0] = "relic";
  g.damaged[s][2] = 1;
  g.damaged[s][0] = 1;
  const hit = (defender: number) => {
    turn(g, 1);
    const c = strikes(g).find((c) => c.defender === defender)!;
    assert.equal(c.skirmish, 2);
    lands(g, 1, 1);
    g.apply(c);
    g.decision();
  };
  hit(2);
  assert.deepEqual([g.players[1].trophies[2][0], g.objective[0]], [1, 18]);
  hit(0);
  assert.deepEqual([g.players[1].trophies[0][0], g.objective[0]], [1, 18], "the Radical's own ship");
});

test("RA03 Arm: repairs a Cadre anywhere, with a Repair only", () => {
  const s = PLANET("psionic");
  const g = radical(1, ["psionic", s, 2]);
  g.fresh[s][1] = 2;
  assert.ok(!g.actions(0, ["move"]).some((c) => c.kind === "repair"));
  const arm = g.actions(0, ["repair"]).find((c) => c.kind === "repair" && c.piece === "cadre")!;
  g.act(0, arm);
  assert.equal(g.cadres[RESOURCES.indexOf("psionic")].worn, 0);
  assert.ok(!g.actions(1, ["repair"]).some((c) => c.kind === "repair" && c.piece === "cadre"));
});

test("RA04 Rally: a damaged Cadre at any planet of its type, moving one already on the map", () => {
  const [at, to] = [PLANET("material"), PLANET("material", 1)];
  const g = radical(1, ["material", at]);
  const rallies = g.actions(0, ["influence"]).flatMap((c) => (c.kind === "rally" ? [c.system] : []));
  assert.equal(rallies.length, TYPE.filter(Boolean).length, "every planet, and no gate");
  g.act(0, { kind: "rally", system: to });
  assert.deepEqual(g.cadres[0], { at: to, worn: 2, by: null });
});

test("RA04 Solidarity: declaring attaches Free States Revolt to the Council, which goes In Session, and so does winning", () => {
  const g = radical();
  const council = g.court.findIndex((c) => c.card.kind === "council");
  g.court.splice(council, 1);
  [g.session, g.tucked] = [false, 1];
  g.stack = [];
  g.follow(0, "tycoon", true);
  g.stack = g.stack.filter((t) => t.t === "solidarity");
  assert.deepEqual(kinds(g), ["stop", "rise"]);
  pick(g, "rise");
  assert.deepEqual([g.session, g.tucked, g.attachments.map((x) => x.card.id)], [true, null, ["RA05"]]);
  g.stack = [{ t: "solidarity", seat: 0 }];
  assert.ok(!g.decision()?.options.some((c) => c.kind === "rise"), "it's already there");
  const h = radical();
  h.stack = [];
  h.won(0, "tycoon", 5);
  assert.ok(h.stack.some((t) => t.t === "solidarity"));
});

test("RA05 Crisis: Solidarity's holder frees a Regent's city, their own included, or damages the Imperial ships at Free pieces", () => {
  const [at, to] = [PLANET("material"), PLANET("fuel")];
  const board = () => {
    const g = radical(1, ["relic", PLANET("relic")]);
    g.buildings[at][0] = CITY_AT(0, true);
    g.buildings[to][0] = CITY_AT(1);
    g.regent[2] = false;
    g.buildings[PLANET("weapon")][0] = CITY_AT(2);
    for (const p of g.players) p.cities--;
    attached(g, "RA05");
    g.crisis(card("RA05"));
    return g;
  };
  const g = board();
  assert.deepEqual(
    g
      .decision()!
      .options.map((c) => (c.kind === "liberate" ? c.system : c.kind))
      .toSorted(),
    [at, to, "mutiny"].toSorted(),
  );
  const cities = g.players[0].cities;
  pick(g, "liberate", (c) => c.system === at);
  assert.deepEqual([g.buildings[at][0], g.players[0].cities, g.players[0].outrage], [CITY_AT(g.F, true), cities + 1, []]);
  assert.equal(g.objective[0], 18, "nobody placed it");
  assert.ok(g.tuckedAway("RA05"));
  const h = board();
  h.fresh[PLANET("relic")][h.E] = 2;
  h.fresh[to][h.E] = 1;
  pick(h, "mutiny");
  assert.deepEqual([h.damaged[PLANET("relic")][h.E], h.fresh[to][h.E]], [2, 1], "a Cadre is a Free piece");
});

test("RA05 Crisis: the Imperial ships at a Free piece on the Twisted Passage are damaged too", () => {
  // RA05: "or damages each Imperial ship at a Free piece"
  const g = start("F22", 3);
  assert.ok(g.fresh.length > TWISTED);
  g.buildings[TWISTED] = [{ owner: g.F, kind: "city", damaged: false }];
  g.fresh[TWISTED][g.E] = 2;
  g.stack = [{ t: "freeing", seat: 0 }];
  g.apply({ kind: "mutiny" });
  assert.deepEqual([g.fresh[TWISTED][g.E], g.damaged[TWISTED][g.E]], [0, 2]);
});

test("RA05 When Secured: whoever secures the Council may free any city they control, Free ones aside, for its resources", () => {
  const at = PLANET("material");
  const g = radical();
  g.buildings[at][0] = CITY_AT(1);
  g.players[1].cities--;
  // the user, 2026-12-14: replacing a Free city with a Free city isn't a replace
  const freed = PLANET("fuel");
  g.buildings[freed][0] = CITY_AT(g.F);
  g.fresh[freed][0] = 1;
  g.fresh[at][0] = 1;
  attached(g, "RA05");
  g.stack = [];
  g.take(
    0,
    g.court.findIndex((c) => c.card.kind === "council"),
    "captives",
  );
  assert.deepEqual(
    g.decision()!.options.flatMap((c) => (c.kind === "liberate" ? [c.system] : [])),
    [at],
  );
  pick(g, "liberate");
  assert.deepEqual([g.buildings[at][0], g.objective[0]], [CITY_AT(g.F), 16]);
  assert.ok(kinds(g).includes("gain"));
  assert.ok(g.tuckedAway("RA05"));
  const h = radical();
  h.buildings[at][0] = CITY_AT(1);
  h.players[1].cities--;
  h.fresh[at][1] = 1;
  h.stack = [{ t: "song", seat: 1 }];
  pick(h, "liberate");
  assert.equal(h.objective[0], 18, "a Rival placed it");
});

test("RA07 and RA08 Crises: every city or starport at a Cadre is damaged, and a damaged one goes, but Solidarity's holder's", () => {
  const s = PLANET(
    "material",
    TYPE.flatMap((x, i) => (x === "material" ? [i] : [])).findIndex((x) => SLOTS[x] === 2),
  );
  for (const [id, kind] of [
    ["RA07", "city"],
    ["RA08", "starport"],
  ] as const) {
    const g = radical(1, ["material", s]);
    g.buildings[s] = [
      { owner: g.F, kind, damaged: true },
      { owner: 1, kind, damaged: false },
    ];
    g.court[1].card = card(id);
    g.crisis(g.court[1].card);
    assert.deepEqual(g.buildings[s], [null, { owner: 1, kind, damaged: true }]);
    assert.ok(g.players.every((p) => !p.outrage.length && !p.trophies.some((t) => t.some(Boolean))));
    g.buildings[s][1] = { owner: 0, kind, damaged: false };
    g.crisis(g.court[1].card);
    assert.equal(g.buildings[s][1]!.damaged, false);
    assert.ok(g.court.some((c) => c.card.id === id));
  }
});

test("RA07 and RA08 Crises reach a Flagship at a Cadre, under Armor too, and destroy a damaged Upgrade only with no Armor", () => {
  const s = PLANET("material", 0);
  const g = radical(1, ["material", s]);
  const slots = (...xs: ("city" | "starport" | null)[]) => Array.from({ length: 6 }, (_, i) => (xs[i] ? { kind: xs[i], damaged: false } : null));
  g.flagship[1] = { system: s, upgrades: slots("city", "starport"), armor: slots("starport") } as (typeof g.flagship)[number];
  const crisis = (id: string) => {
    g.court[1].card = card(id);
    g.crisis(g.court[1].card);
  };
  const f = g.flagship[1]!;
  const state = () => [f.upgrades[0], f.upgrades[1], f.armor[0]].map((x) => x && x.damaged);
  crisis("RA07");
  assert.deepEqual(state(), [true, false, false]);
  crisis("RA07");
  assert.deepEqual(state(), [true, false, false]);
  crisis("RA08");
  assert.deepEqual(state(), [true, true, true]);
  crisis("RA08");
  assert.deepEqual(state(), [true, null, null]);
  crisis("RA07");
  assert.deepEqual(state(), [null, null, null]);
});

test("RA08 When Secured: Loyal ships at Loyal starports are repaired, Rivals' at theirs damaged, and Imperial ships are left", () => {
  const [a, b] = [PLANET("fuel"), PLANET("weapon")];
  const g = radical();
  g.buildings[a][0] = { owner: 0, kind: "starport", damaged: true };
  g.buildings[b][0] = { owner: 1, kind: "starport", damaged: true };
  g.damaged[a][0] = 2;
  g.fresh[b][1] = 2;
  g.fresh[b][g.E] = 1;
  g.secured(0, card("RA08"), 0);
  assert.deepEqual([g.fresh[a][0], g.damaged[b][1], g.fresh[b][g.E], g.courtDeck.at(-1)!.id], [2, 2, 1, "RA08"]);
});

test("RA08 When Secured counts a starport on a Flagship, as an Upgrade or as Armor", () => {
  // RULINGS.md: "When Starport Strikes is secured, damaged starports count, and so does a starport on a Flagship." (rule 20.6.1)
  const [a, b] = [PLANET("fuel"), PLANET("weapon")];
  const g = radical();
  const slots = (...xs: ("starport" | null)[]) => Array.from({ length: 6 }, (_, i) => (xs[i] ? { kind: xs[i], damaged: false } : null));
  g.flagship[0] = { system: a, upgrades: slots("starport"), armor: slots() } as (typeof g.flagship)[number];
  g.flagship[1] = { system: b, upgrades: slots(null), armor: slots("starport") } as (typeof g.flagship)[number];
  [g.fresh[a][0], g.damaged[a][0]] = [1, 2];
  g.fresh[b][1] = 3;
  g.secured(0, card("RA08"), 0);
  assert.deepEqual([g.damaged[a][0], g.damaged[b][1]], [0, 2]);
});

test("RA06: a completed objective repairs Cadres and picks a Vox card, a failed one destroys damaged Cadres, and a new Fate scraps the rest", () => {
  const g = radical(1, ["fuel", PLANET("fuel"), 2], ["material", PLANET("material")]);
  g.objective[0] = 0;
  g.stack = [{ t: "intermission" }];
  assert.deepEqual(kinds(g), ["reserve", "reserve"]);
  assert.equal(g.cadres[1].worn, 0);
  pick(g, "reserve", (c) => c.card === "RA08");
  assert.deepEqual([g.courtDeck.some((c) => c.id === "RA08"), g.reserved!.id], [true, "RA07"]);
  assert.ok(["KC01", "KC06"].every((id) => g.courtDeck.some((c) => c.id === id)));
  while (kinds(g)[0] === "fate") {
    const d = g.decision()!;
    g.apply(d.options.find((c) => c.kind === "fate" && c.fate !== "F26")!);
  }
  assert.deepEqual([g.reserved, g.cadres[0].by, g.cadres[2].by], [null, null, -1]);
  assert.ok(g.players[0].lore.includes("RA04"), "what's in play stays");
  const h = radical(1, ["fuel", PLANET("fuel"), 2], ["material", PLANET("material")]);
  h.resolve(0);
  assert.deepEqual([h.cadres[1].at, h.cadres[0].at, h.reserved], [null, PLANET("material"), null]);
});

test("RA13 Growing Discontent: what players spend and discard goes there, and what returns goes to the supply", () => {
  const g = radical(2);
  const fuel = g.supply.fuel;
  g.supply.fuel -= 3;
  g.players[1].slots[0] = g.players[1].slots[1] = "fuel";
  g.trust = ["fuel"];
  g.outrage(1, "fuel", null);
  assert.deepEqual([g.discontent, g.supply.fuel], [["fuel", "fuel"], fuel - 3]);
  g.first = 1;
  g.regent = [false, true, false];
  g.outlaw(1);
  assert.deepEqual([g.discontent!.length, g.supply.fuel], [2, fuel - 2]);
});

test("RA13 Growing Discontent: taxing or raiding a Free city gains from either place", () => {
  const s = PLANET("material");
  const tax = (supply: number, there: number) => {
    const g = radical(2);
    g.buildings[s][0] = CITY_AT(g.F);
    g.fresh[s][1] = 1;
    g.supply.material = supply;
    g.discontent = Array(there).fill("material");
    turn(g, 1);
    g.act(
      1,
      g.actions(1, ["tax"]).find((c) => c.kind === "tax" && c.system === s)!,
    );
    return g;
  };
  const g = tax(2, 1);
  assert.deepEqual(kinds(g), ["tap", "tap"]);
  pick(g, "tap", (c) => c.discontent);
  assert.deepEqual([g.supply.material, g.discontent, g.owned(1, "material")], [2, [], 1]);
  const h = tax(0, 1);
  assert.deepEqual([h.discontent, h.owned(1, "material")], [[], 1]);
  const i = tax(0, 0);
  assert.equal(i.owned(1, "material"), 0);
  // a Loyal city's comes from the supply
  const j = radical(2);
  j.discontent = ["material"];
  j.gain(1, "material");
  assert.equal(j.discontent.length, 1);
});

test("RA13 Growing Discontent: in cleanup each empty supply may free a city of its type, then everything returns", () => {
  const s = PLANET("material");
  const g = radical(2);
  g.buildings[s][0] = CITY_AT(1);
  g.players[1].cities--;
  g.fresh[s][g.E] = 1;
  g.supply.material = 0;
  g.discontent = Array(5).fill("material");
  const cities = g.players[1].cities;
  g.stack = [];
  g.endChapter();
  pick(g, "liberate", (c) => c.system === s);
  g.decision();
  assert.deepEqual([g.buildings[s][0], g.players[1].cities, g.players[0].outrage], [CITY_AT(g.F), cities + 1, []]);
  assert.deepEqual([g.supply.material, g.discontent], [5, []]);
  assert.equal(g.objective[0], 19, "1 for the First Regent in Chapter 1");
});

// rule 22.1.2: with no one taking a turn, the player with initiative orders simultaneous effects
test("RA13 and RA11 in cleanup: the player with initiative picks which comes first, when it matters", () => {
  const s = PLANET("material");
  const cleanup = (first: "discontent" | "stoke", imperial = 0) => {
    const g = radical(2, ["material", s]);
    g.buildings[s][0] = CITY_AT(1);
    g.players[1].cities--;
    g.fresh[s][g.E] = imperial;
    g.supply.material = 0;
    g.discontent = Array(5).fill("material");
    g.initiative = 2;
    g.stack = [];
    g.endChapter();
    const d = g.decision()!;
    if (imperial) return [d.seat, d.options.some((c) => c.kind === "foremost")];
    assert.deepEqual([d.seat, kinds(g)], [2, ["foremost", "foremost"]]);
    pick(g, "foremost", (c) => c.first === first);
    pick(g, "liberate", (c) => c.system === s);
    g.decision();
    assert.deepEqual([g.supply.material, g.discontent], [5, []]);
    return g.objective[0];
  };
  // a Cadre, the Free city beside it, and Chapter 1 as First Regent
  assert.deepEqual([cleanup("discontent"), cleanup("stoke")], [17, 18]);
  assert.deepEqual(cleanup("discontent", 1), [0, false], "the Empire's planet doesn't count, so the Radical goes straight on");
});

test("RA11 Stoke Discontent: each Cadre the Empire doesn't control and each Free building there, and the Chapter as an Outlaw or First Regent", () => {
  const [a, b, c, d] = [PLANET("material"), PLANET("fuel"), PLANET("weapon"), PLANET("relic")];
  const g = radical(2, ["material", a, 2], ["fuel", b], ["weapon", c]);
  for (const s of [a, b, c, d]) g.buildings[s][0] = CITY_AT(g.F);
  g.fresh[b][g.E] = 1;
  g.fresh[b][1] = 3;
  g.damaged[c][g.E] = 1;
  g.first = 1;
  g.chapter = 2;
  g.foment();
  assert.equal(g.objective[0], 16);
  g.cadres.forEach((x) => (x.at = null));
  g.regent[0] = false;
  g.foment();
  assert.equal(g.objective[0], 14);
  g.first = 0;
  g.foment();
  assert.equal(g.objective[0], 10, "an Outlaw holding the title gets both");
});

test("RA12 Council Sympathizer: War and Escalation add a Psionic, Peace returns one, and it counts and can be spent", () => {
  const g = radical(2);
  const psionic = g.supply.psionic;
  const enforce = (policy: "war" | "peace" | "escalation") => {
    g.govern = [policy, ...(["war", "peace", "escalation"] as const).filter((x) => x !== policy)];
    g.stack = [{ t: "imperial", seat: 1 }];
    g.auto(g.stack[0]);
  };
  enforce("peace");
  assert.equal(g.sympathy, 0);
  enforce("war");
  g.players[0].slots[0] = "relic";
  enforce("escalation");
  // LederCards/cards#176
  assert.ok(g.stack.some((t) => t.t === "arrange" && t.seat === 0));
  g.players[0].slots[0] = null;
  assert.deepEqual([g.sympathy, g.supply.psionic, g.owned(0, "psionic"), g.count("empath", 0)], [2, psionic - 2, 2, 3], "the card is Psionic too");
  enforce("peace");
  assert.deepEqual([g.sympathy, g.supply.psionic], [1, psionic - 1]);
  // the card keeps them when it's stolen
  g.players[1].guild.push(...g.players[0].guild.splice(0));
  assert.deepEqual([g.owned(0, "psionic"), g.owned(1, "psionic")], [0, 1]);
  // Outrage discards the card and what's on it
  g.outrage(1, "psionic", null);
  g.stack = [{ t: "declare", seat: 0, ambitions: ["tycoon"] }];
  g.apply(g.decision()!.options[0]);
  assert.deepEqual([g.sympathy, g.discontent!.includes("psionic")], [0, true]);
});

test("RA14 Guild Revanchism: a Regent keeps their Guild cards when a Cadre is still there", () => {
  const s = PLANET("material");
  for (const stays of [true, false]) {
    const g = radical(2, ...(stays ? ([["material", s]] as [Resource, number][]) : []));
    g.players[1].guild = [card("KC04")];
    g.players[1].slots[0] = "material";
    g.buildings[s][0] = CITY_AT(g.F, true);
    g.fresh[s][1] = 1;
    turn(g, 1);
    lands(g, 1);
    pick(g, "battle", (c) => c.defender === g.F && !c.assault && c.skirmish === 1 && !c.raid);
    if (stays) pick(g, "hit", (c) => c.target === "damaged city");
    g.decision();
    assert.deepEqual([g.players[1].guild.length, g.players[1].slots[0], g.players[1].outrage], [stays ? 1 : 0, null, ["material"]]);
  }
});

test("RA19 Call the Congress: the Radical may attach Freestate Congress to a Council with no attached card", () => {
  const g = radical(3);
  g.stack = g.edict(95);
  assert.deepEqual(kinds(g), ["stop", "rise"]);
  pick(g, "rise");
  assert.deepEqual(
    g.attachments.map((x) => x.card.id),
    ["RA20"],
  );
  g.stack = g.edict(95);
  assert.ok(!g.decision()?.options.some((c) => c.kind === "rise"));
});

test("RA20 Freestate Congress: each Free city at a Cadre puts a resource from Growing Discontent on a box that can hold it", () => {
  const two = TYPE.flatMap((x, i) => (x && SLOTS[i] === 2 ? [i] : []))[0];
  const r = TYPE[two]!;
  const board = (there: number) => {
    const g = radical(3, [r, two]);
    g.buildings[two] = [CITY_AT(g.F), CITY_AT(g.F)];
    g.supply[r] -= there;
    g.discontent = Array(there).fill(r);
    attached(g, "RA20");
    return g;
  };
  const g = board(3);
  g.stack = [];
  g.crisis(card("RA20"));
  const boxes = g.decision()!.options.flatMap((c) => (c.kind === "canvass" ? [c.box] : []));
  assert.ok(boxes.includes("warlord") && boxes.includes("tyrant") && !boxes.includes(null));
  assert.equal(new Set(boxes).size, r === "weapon" ? 2 : 3);
  pick(g, "canvass", (c) => c.box === "tyrant");
  pick(g, "canvass", (c) => c.box === "tyrant");
  assert.deepEqual([g.discontent!.length, g.pledged("tyrant").length, g.neutral!.tyrant, g.tuckedAway("RA20")], [1, 2, 2, true]);
  const h = board(1);
  assert.equal(h.congress().length, 1);
  // whoever secures it may gain them
  h.stack = [];
  h.take(
    1,
    h.court.findIndex((c) => c.card.kind === "council"),
    "captives",
  );
  pick(h, "canvass", (c) => c.box === null);
  assert.deepEqual([h.discontent, h.owned(1, r)], [[], 1]);
});

test("RA21 Reach Congress: declaring an ambition they're winning, untied, puts resources they hold on its box", () => {
  const board = (rival: number) => {
    const g = radical(3);
    for (const p of g.players) p.guild = [];
    g.players[0].slots = ["fuel", "fuel", "material", "weapon", null, null];
    for (let i = 0; i < rival; i++) g.players[1].slots[i] = "material";
    g.neutral = { tycoon: 0, tyrant: 0, warlord: 0, keeper: 0, empath: 0 };
    g.stack = [];
    g.follow(0, "tycoon", false);
    g.stack = g.stack.filter((t) => t.t === "pledge");
    return g;
  };
  assert.deepEqual(board(3).stack, []);
  const g = board(2);
  // either Fuel, since they cost a raid 3 keys and 1 (the user ruled 2026-12-28)
  assert.deepEqual(
    g.decision()!.options.map((c) => (c.kind === "pledge" ? c.slot : c.kind)),
    ["stop", 1, 0, 2],
  );
  pick(g, "pledge", (c) => c.slot === 0);
  pick(g, "stop");
  assert.deepEqual([g.count("tycoon", 0), g.pledged("tycoon")], [2, ["fuel"]]);
  assert.deepEqual(g.places("tycoon").slice(0, 2), [2, 2]);
});

test("RA22 Freestate Ambitions: a box competes, a win empties it, and the Radical returns one from each other box", () => {
  const g = radical(3);
  for (const p of g.players) p.guild = [];
  g.neutral = { tycoon: 0, tyrant: 0, warlord: 0, keeper: 0, empath: 0 };
  g.pledge("tycoon", "fuel");
  g.pledge("tycoon", "material");
  g.pledge("tyrant", "relic");
  g.pledge("tyrant", "fuel");
  g.players[1].slots = ["fuel", "fuel", "fuel", null, null, null];
  g.markers.forEach((m) => (m.box = null));
  g.markers[0].box = "tycoon";
  const supply = { ...g.supply };
  g.stack = [];
  g.endChapter();
  pick(g, "unpledge", (c) => c.resource === "relic");
  g.decision();
  assert.deepEqual([g.pledged("tycoon"), g.pledged("tyrant"), g.neutral], [[], ["fuel"], { tycoon: 0, tyrant: 1, warlord: 0, keeper: 0, empath: 0 }]);
  assert.deepEqual([g.supply.relic, g.supply.material], [supply.relic + 1, supply.material + 1]);
});

test("RA18 Ensure Freestate Hegemony: no Rival wins an ambition, and as many supplies as the Chapter are empty", () => {
  const g = radical(3);
  for (const p of g.players) p.guild = [];
  g.chapter = 2;
  g.markers.forEach((m) => (m.box = null));
  assert.deepEqual(g.grand(0), [true, false]);
  g.supply.fuel = g.supply.weapon = 0;
  g.markers[0].box = "tycoon";
  g.players[1].slots[0] = g.players[2].slots[0] = "fuel";
  assert.deepEqual(g.grand(0), [true, true], "Rivals tied for first win nothing");
  g.players[1].slots[1] = "fuel";
  assert.deepEqual(g.grand(0), [false, true]);
  g.neutral = { tycoon: 3, tyrant: 0, warlord: 0, keeper: 0, empath: 0 };
  assert.deepEqual(g.grand(0), [true, true], "the box isn't a Rival");
});

/** `g` as the next engine takes it over. */
const handed = (g: G) => load(new Campaign({ players: g.n, rng: mulberry32(1) }), save(g));

test("a board handed to another engine keeps a Spy on a Guild card, and the card under it", () => {
  const g = start("F29", 3);
  g.players[1].guild = [card("BC22")];
  g.infiltrate(0, 1, 0);
  const h = handed(g);
  assert.deepEqual([h.moles(0), h.players[1].guild[0].suit], [1, undefined]);
  h.unmole(h.players[1].guild, 0);
  assert.equal(h.players[1].guild[0], card("BC22"));
});

test("a board handed to another engine offers no Machine card it has forged", () => {
  const g = machine();
  g.forged = MACHINES.slice(0, 4);
  g.stack = [{ t: "forge", seat: 0 }];
  assert.deepEqual(
    handed(g).decision()!.options,
    MACHINES.slice(4).map((card) => ({ kind: "forge", card })),
  );
});

test("SO02 Dance Caller: the last player to pass may give the initiative away too, with no zero marker for the next chapter", () => {
  // "When you pass the initiative", and "If they also pass the initiative, ignore this." They have passed already
  const g = start("F27", 2);
  plays(g, [plain("aggression", 2)], [plain("aggression", 5)], [plain("aggression", 6)]);
  g.initiative = 1;
  g.passes = 0;
  g.stack = [{ t: "lead" }];
  for (const seat of [1, 2, 0]) {
    assert.equal(g.decision()!.seat, seat);
    pick(g, "pass");
  }
  assert.deepEqual(
    g.decision()!.options.map((c) => (c.kind === "dance" ? c.to : c.kind)),
    ["stop", 1, 2],
  );
  pick(g, "dance", (c) => c.to === 2);
  assert.deepEqual([g.initiative, g.zeroed, g.stack.at(-1)!.t], [2, null, "endChapter"]);
});

test("KC04 and KC10: a Strike isn't the player attacking, so neither works after one", () => {
  // the user ruled 2026-12-28. RA02: "They attack without Radical ships."
  const s = PLANET("weapon");
  const g = radical(1, ["weapon", s]);
  g.players[0].guild.push(card("KC04"), card("KC10"));
  if (!g.has(0, "RA03")) g.players[0].guild.push(card("RA03"));
  [g.fresh[s][0], g.damaged[s][0], g.fresh[s][1]] = [2, 1, 3];
  turn(g, 0);
  const uses: string[] = [];
  g.apply(strikes(g).find((c) => c.defender === 1)!);
  for (let d = g.decision(); d && !["act", "turn"].includes(g.stack.at(-1)!.t); d = g.decision()) {
    for (const c of d.options) if (c.kind === "use") uses.push(c.card);
    g.apply(d.options[0]);
  }
  assert.ok(!g.battle);
  assert.deepEqual(uses, []);
  assert.equal(g.damaged[s][0], 1);
});
