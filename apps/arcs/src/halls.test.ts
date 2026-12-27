import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { test } from "node:test";

process.env.KIT = "1";
process.env.HALLS = "1";
const { Campaign } = await import("./campaign.ts");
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

test("the new Fates: a table that asks for them is dealt them first, and no other table meets them", () => {
  const act = (halls: boolean) => {
    const g = new Campaign({ players: 3, rng: mulberry32(3), first: 0, halls });
    g.stack = [];
    g.objective.fill(1);
    g.fate = ["F1", "F2", "F3"];
    g.intermission();
    return g.offered.flat();
  };
  const news = NEW_FATES.filter((f) => f.act === 2).map((f) => f.id);
  assert.deepEqual(act(true).slice(0, news.length).toSorted(), news.toSorted());
  assert.ok(!act(false).some((f) => news.includes(f)));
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
    g.players.map((p) => g.count("tyrant", p)),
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
  const [weapons, agents] = [g.holding(q, "weapon"), g.players[0].agents];
  spy(g, 0, 1, "BC13");
  const [spied] = q.guild;
  assert.equal(g.players[0].agents, agents - 1);
  assert.equal(g.holding(q, "weapon"), weapons - 1);
  assert.equal(spied.keys, card("BC13").keys);
  assert.ok(g.has(q, "BC13"));
  // Outrage discards the suit's cards
  g.outrage(1, "weapon", null);
  assert.ok(g.has(q, "BC13"));
  // "you may discard this"
  q.guild = [card("BC08")];
  q.ships = 5;
  turn(g, 1);
  g.turn!.prelude = true;
  assert.ok(g.decision()!.options.some((c) => c.kind === "prelude"));
  spy(g, 0, 1, "BC08");
  assert.ok(!g.decision()!.options.some((c) => c.kind === "prelude"));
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
    assert.deepEqual([g.has(g.players[0], "BC13"), g.has(g.players[1], "BC22"), g.courtDeck.at(-1)!.id], [first, false, "BC22"]);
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
  assert.deepEqual(g.decision()!.options, [{ kind: "stop" }, { kind: "expose", of: 0 }, { kind: "expose", of: 2 }]);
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
  g.secondEnd();
  assert.equal(g.objective[0], 14);
  spy(g, 0, 1, "BC23");
  g.objective[0] = 18;
  g.secondEnd();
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
    assert.ok(g.has(g.players[0], bottom));
    assert.equal(g.has(g.players[0], "SP08"), !buried);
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
  assert.ok(g.has(g.players[0], "SP08"));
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

test("the new Fates: random campaigns play all three Acts, and every piece stays accounted for", () => {
  const r = spawnSync(process.execPath, ["--test", "--test-name-pattern", "^random campaigns", "src/campaign.test.ts"], {
    env: { ...process.env, KIT: "1", HALLS: "1", NODE_TEST_CONTEXT: undefined },
    encoding: "utf8",
  });
  assert.equal(r.status, 0, r.stdout);
  assert.match(r.stdout, /pass 1\b/);
});
