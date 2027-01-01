import assert from "node:assert/strict";
import { test } from "node:test";
import { isDeepStrictEqual } from "node:util";
import { DECK, deck, MANDATE } from "./cards.ts";
import { AGENT, CITY, type Choice, Game, mulberry32, RAID, randomPolicy, SHIP } from "./game.ts";
import { adjacency, SETUPS, SLOTS, SYSTEMS, TYPE } from "./map.ts";
import { blank, card, census, court, dice, finish, fleet, give, ids, kinds, leads, learns, prelude, s, secure, turn, settle } from "./test.ts";

test("Outrage with no agent in supply holds a placeholder, and the next agent to enter the supply takes its place", () => {
  const g = blank();
  const p = g.players[0];
  p.agents = 0;
  g.outrage(0, "fuel", null);
  assert.deepEqual([p.outrage, p.owed, g.owing], [["fuel"], 1, 1]);
  p.agents = 2;
  g.stack = [{ t: "endRound" }];
  g.decision();
  assert.deepEqual([p.owed, p.agents, g.owing], [0, 1, 0]);
});

test("the map: 24 systems, chains of planets, gates in a ring", () => {
  const adj = adjacency([]);
  assert.equal(adj.length, SYSTEMS);
  assert.deepEqual(adj[s("1.0")], [s("1.1"), s("1.2"), s("1.3"), s("2.0"), s("6.0")]);
  assert.deepEqual(adj[s("1.2")], [s("1.0"), s("1.1"), s("1.3")]);
  assert.deepEqual(adj[s("1.1")], [s("1.0"), s("1.2")], "1.1 and 1.3 don't touch");
  assert.ok(!adj[s("1.3")].includes(s("2.1")), "a crack between clusters 1 and 2");
  assert.ok(adj[s("2.3")].includes(s("3.1")), "a thin border between 2.3 and 3.1");
  assert.ok(adj[s("5.3")].includes(s("6.1")));
  assert.deepEqual(
    SLOTS.reduce((x, k) => x + k, 0),
    26,
  );
});

test("out-of-play clusters are gone, and path markers join the gates around them", () => {
  const adj = adjacency([0, 5]);
  assert.deepEqual(adj[s("1.0")], []);
  assert.ok(adj[s("2.0")].includes(s("5.0")));
  assert.ok(adj[s("5.0")].includes(s("2.0")));
  assert.ok(!adj[s("5.3")].includes(s("6.1")));
});

test("the action deck: 28 cards, without 1s and 7s for 2 and 3 players", () => {
  assert.equal(DECK.length, 28);
  assert.equal(deck(3).length, 20);
  assert.equal(DECK.find((c) => c.suit === "construction" && c.number === 4)!.pips, 3);
  assert.equal(DECK.find((c) => c.suit === "construction" && c.number === 5)!.pips, 2);
});

test("setup places 3 ships and a city at A, 3 ships and a starport at B, 2 ships at C, and the A and B resources", () => {
  const setup = SETUPS.find((x) => x.name === "4 Player Mix Up 1")!;
  const g = new Game({ players: 4, rng: mulberry32(1), first: 2, setup });
  const [a, b, c] = setup.seats[0];
  assert.equal(g.fresh[a][2], 3);
  assert.equal(g.fresh[b][2], 3);
  assert.equal(g.fresh[c][2], 2);
  assert.equal(g.buildings[a][0]?.kind, "city");
  assert.equal(g.buildings[b][0]?.kind, "starport");
  assert.deepEqual(g.players[2].slots.slice(0, 2), [TYPE[a], TYPE[b]]);
  assert.equal(g.fresh[setup.seats[1][0]][3], 3, "the next seat clockwise takes the second line");
  assert.equal(g.players[2].ships, 7);
  assert.equal(g.court.length, 4);
  assert.ok(g.blocked[s("3.0")] && g.blocked[s("3.3")]);
  census(g);
});

test("2 players: the out-of-play planets' resources go on the ambition boxes", () => {
  const setup = SETUPS.find((x) => x.name === "2 Player Frontiers")!;
  const g = new Game({ players: 2, rng: mulberry32(1), setup });
  assert.deepEqual(g.neutral, { tycoon: 4, tyrant: 0, warlord: 1, keeper: 0, empath: 1 }, "weapon, fuel, material in cluster 1; material, fuel, psionic in 6");
  assert.equal(g.court.length, 3);
  census(g);
});

test("open resource slots: 2, then cities open more", () => {
  const g = blank();
  const p = g.players[0];
  assert.deepEqual(
    [5, 4, 3, 2, 1, 0].map((cities) => g.open({ ...p, cities })),
    [2, 3, 4, 6, 6, 6],
  );
  assert.deepEqual(
    [3, 1, 0].map((cities) => g.bonus({ ...p, cities })),
    [0, 2, 5],
  );
});

test("control needs strictly the most fresh ships; building there damaged", () => {
  const g = blank();
  const x = s("1.1");
  g.fresh[x] = [1, 2, 0];
  g.damaged[x] = [3, 0, 0];
  assert.equal(g.controller(x), 1);
  g.fresh[x][0] = 2;
  assert.equal(g.controller(x), null);
  g.fresh[x][0] = 1;
  turn(g, 0, "construction");
  g.act(0, { kind: "build", system: x, piece: "starport" });
  assert.equal(g.buildings[x][0]?.damaged, true);
});

test("building needs a Loyal piece and an empty slot; each starport builds one ship a turn", () => {
  const g = blank();
  const x = s("1.2");
  turn(g, 0, "construction", 4);
  assert.ok(!g.actions(0, ["build"]).some((c) => c.kind === "build" && c.system === x));
  g.damaged[x][0] = 1;
  assert.ok(g.actions(0, ["build"]).some((c) => c.kind === "build" && c.system === x && c.piece === "city"));
  g.act(0, { kind: "build", system: x, piece: "starport" });
  assert.ok(!g.actions(0, ["build"]).some((c) => c.kind === "build" && c.system === x && c.piece !== "ship"), "1.2 has one slot");
  g.act(0, { kind: "build", system: x, piece: "ship" });
  assert.ok(!g.actions(0, ["build"]).some((c) => c.kind === "build" && c.piece === "ship"));
  assert.equal(g.fresh[x][0], 1);
});

test("tax: a Loyal city, or a Rival city you control, which also captures an agent; once a city a turn", () => {
  const g = blank();
  const x = s("1.1");
  g.buildings[x][0] = { owner: 1, kind: "city", damaged: false };
  turn(g, 0, "administration");
  assert.deepEqual(g.actions(0, ["tax"]), []);
  g.fresh[x][0] = 1;
  assert.deepEqual(g.actions(0, ["tax"]), [{ kind: "tax", system: x, slot: 0 }]);
  g.act(0, { kind: "tax", system: x, slot: 0 });
  assert.deepEqual(g.players[0].slots, ["weapon", null, null, null, null, null], "into the leftmost empty slot");
  assert.equal(g.players[0].captives[1], 1);
  assert.equal(g.players[1].agents, 9);
  assert.deepEqual(g.actions(0, ["tax"]), []);
});

test("a resource that doesn't fit makes its taker discard one", () => {
  const g = blank();
  const p = g.players[0];
  p.slots = ["fuel", "relic", null, null, null, null];
  g.supply.fuel = 4;
  g.supply.relic = 4;
  g.gain(0, "weapon");
  assert.deepEqual(g.options(g.stack.at(-1)!), [
    { kind: "discard", resource: "fuel" },
    { kind: "discard", resource: "relic" },
    { kind: "discard", resource: "weapon" },
  ]);
  g.apply({ kind: "discard", resource: "fuel" });
  assert.deepEqual(p.slots.slice(0, 2), ["weapon", "relic"]);
  assert.equal(g.supply.fuel, 5);
  assert.deepEqual(g.decision()?.options, [
    { kind: "arrange", slots: ["weapon", "relic", null, null, null, null] },
    { kind: "arrange", slots: ["relic", "weapon", null, null, null, null] },
  ]);
  g.apply({ kind: "arrange", slots: ["relic", "weapon", null, null, null, null] });
  assert.deepEqual(p.slots, ["relic", "weapon", null, null, null, null]);
  assert.equal(g.stack.length, 0);
});

test("a gain fills the slots that cost the most keys to raid, in any order that differs in cost", () => {
  const g = blank();
  const p = g.players[0];
  p.cities = 2;
  p.slots = [null, "fuel", "fuel", null, "relic", null];
  g.supply.weapon = 4;
  g.gain(0, "weapon");
  const options = g.decision()!.options.map((c) => (c.kind === "arrange" ? c.slots : []));
  assert.equal(options.length, 7);
  for (const slots of options) assert.deepEqual([slots[2], slots[4]], [null, null]);
  assert.deepEqual(options[0], ["weapon", "relic", null, "fuel", null, "fuel"]);
});

test("move: a catapult from a Loyal starport keeps going through gates, until a gate someone else controls", () => {
  const g = blank();
  const [planet, gate1, gate2, gate3] = [s("1.1"), s("1.0"), s("2.0"), s("3.0")];
  g.buildings[planet][0] = { owner: 0, kind: "starport", damaged: false };
  g.fresh[planet][0] = 3;
  g.fresh[gate3][1] = 1;
  turn(g, 0, "mobilization");
  g.stack = [{ t: "act", seat: 0 }];
  g.apply({ kind: "move", from: planet, to: gate1, fresh: 3, damaged: 0 });
  assert.equal(g.stack.at(-1)!.t, "catapult");
  g.apply({ kind: "move", from: gate1, to: gate2, fresh: 2, damaged: 0 });
  assert.equal(g.stack.at(-1)!.t, "catapult", "dropping one off at 1.0");
  g.apply({ kind: "move", from: gate2, to: gate3, fresh: 2, damaged: 0 });
  assert.equal(g.stack.at(-1)!.t, "act", "3.0 was controlled by a Rival before moving in");
  assert.deepEqual([g.fresh[gate1][0], g.fresh[gate2][0], g.fresh[gate3][0]], [1, 0, 2]);
  assert.equal(g.turn!.pips, 2);
});

test("move without a starport is one hop", () => {
  const g = blank();
  g.fresh[s("1.1")][0] = 2;
  turn(g, 0, "mobilization");
  g.stack = [{ t: "act", seat: 0 }];
  g.apply({ kind: "move", from: s("1.1"), to: s("1.0"), fresh: 2, damaged: 0 });
  assert.equal(g.stack.at(-1)!.t, "act");
});

test("battle: self hits, then intercept for each fresh defender, then hits on ships, then buildings", () => {
  // assault faces: 0 intercept hit, 1 self hit hit, 4 hit hit; raid 2 self building
  const g = blank(3);
  g.rng = dice(1, 4, 0);
  const x = s("1.1");
  g.fresh[x] = [4, 1, 0];
  g.damaged[x] = [0, 1, 0];
  g.buildings[x][0] = { owner: 1, kind: "city", damaged: true };
  turn(g, 0);
  g.stack = [{ t: "act", seat: 0 }];
  g.apply({ kind: "battle", system: x, defender: 1, assault: 3, skirmish: 0, raid: 0 });
  // rolled: self 1, intercept 1, hit 5
  const hits = [
    { kind: "hit", target: "fresh" },
    { kind: "hit", target: "damaged" },
  ];
  assert.deepEqual(g.decision()!.options, hits, "the self hit fell on a fresh ship, the only kind; the intercept asks");
  g.apply({ kind: "hit", target: "fresh" });
  assert.deepEqual([g.fresh[x][0], g.damaged[x][0]], [2, 2]);
  assert.deepEqual(g.decision()!.options, hits);
  g.apply({ kind: "hit", target: "damaged" });
  assert.equal(g.decision()!.seat, 0);
  assert.equal(g.ships(x, 1), 0);
  assert.equal(g.players[0].trophies[1][SHIP], 2);
  assert.equal(g.buildings[x][0], null, "the rest of the hits fall on the city");
  assert.equal(g.players[0].trophies[1][CITY], 1);
  assert.deepEqual(g.players[0].outrage, ["weapon"]);
});

test("destroying a city ransacks any Court card with the defender's agents: rival agents on it become trophies", () => {
  const g = blank();
  g.courtDeck = g.courtDeck.filter((c) => c.id !== "BC05" && c.id !== "BC26");
  g.court[0] = { card: court("BC05"), agents: [1, 2, 1] };
  g.court[1] = { card: court("BC26"), agents: [0, 1, 0] };
  g.players[0].slots = ["weapon", "fuel", null, null, null, null];
  g.supply.weapon = 4;
  g.supply.fuel = 4;
  g.buildings[s("1.1")][0] = { owner: 1, kind: "city", damaged: true };
  g.hit(s("1.1"), 1, "damaged city", 0);
  assert.deepEqual(g.players[0].slots.slice(0, 2), [null, "fuel"], "weapons discarded");
  assert.equal(g.players[0].agents, 9, "an agent on the Outrage slot");
  const card = g.court[0].card;
  assert.deepEqual(g.decision()?.options, [
    { kind: "ransack", card: 0 },
    { kind: "ransack", card: 1 },
  ]);
  g.apply({ kind: "ransack", card: 0 });
  assert.ok(g.players[0].guild.includes(card));
  assert.ok(g.court.some((c) => c.card.id === "BC26"));
  assert.deepEqual(
    g.players[0].trophies.map((t) => t[AGENT]),
    [0, 2, 1],
  );
  assert.equal(g.players[0].agents, 10);
});

test("raid dice need defending buildings, or a defender with none on the map", () => {
  const g = blank();
  const x = s("1.0");
  g.fresh[x] = [2, 1, 0];
  turn(g, 0);
  const raids = () => g.actions(0, ["battle"]).some((c) => c.kind === "battle" && c.raid > 0);
  assert.ok(raids());
  g.buildings[s("4.1")][0] = { owner: 1, kind: "starport", damaged: false };
  assert.ok(!raids());
});

test("raiding spends keys on resource slots' raid costs and Guild cards", () => {
  const g = blank(3);
  g.rng = dice(0);
  const x = s("1.1");
  g.fresh[x][0] = 1;
  g.players[1].slots = ["relic", "fuel", null, null, null, null];
  g.buildings[x][0] = { owner: 1, kind: "starport", damaged: false };
  turn(g, 0);
  g.stack = [{ t: "act", seat: 0 }];
  g.apply({ kind: "battle", system: x, defender: 1, assault: 0, skirmish: 0, raid: 1 });
  // intercept key key: no fresh defending ships, 2 keys
  const d = g.decision()!;
  assert.deepEqual(d.options, [{ kind: "stop" }, { kind: "steal", from: 1, slot: 1 }]);
  g.apply({ kind: "steal", from: 1, slot: 1 });
  assert.deepEqual(g.players[0].slots[0], "fuel");
});

test("a raid offers one copy of a resource for each raid cost", () => {
  const g = blank(3);
  g.rng = dice(0);
  const x = s("1.1");
  g.fresh[x][0] = 1;
  g.players[1].slots = [null, "relic", "relic", "relic", null, null];
  g.buildings[x][0] = { owner: 1, kind: "starport", damaged: false };
  turn(g, 0);
  g.stack = [{ t: "act", seat: 0 }];
  g.apply({ kind: "battle", system: x, defender: 1, assault: 0, skirmish: 0, raid: 1 });
  assert.deepEqual(g.decision()!.options, [{ kind: "stop" }, { kind: "steal", from: 1, slot: 1 }, { kind: "steal", from: 1, slot: 3 }]);
});

test("raiding needs attacking ships that survived the hits, not ships Mass Uprising placed", () => {
  const g = blank(3);
  fleet(g);
  g.rng = dice(1, 4);
  const x = s("1.1");
  g.damaged[x][0] = 1;
  g.players[1].slots = [null, "fuel", null, null, null, null];
  g.buildings[x][0] = { owner: 1, kind: "city", damaged: true };
  g.court = [{ card: court("BC26"), agents: [0, 1, 0] }];
  turn(g, 0);
  g.stack = [{ t: "act", seat: 0 }];
  g.apply({ kind: "battle", system: x, defender: 1, assault: 1, skirmish: 0, raid: 1 });
  assert.equal(g.decision()!.options[0].kind, "cluster");
  g.apply({ kind: "cluster", cluster: Math.floor(x / 4) });
  assert.equal(g.fresh[x][0], 1);
  assert.equal(g.decision()!.options.at(-1)!.kind, "done");
  assert.equal(g.battle, null, "the battle is over");
});

test("leading: declare an ambition and the lead number is 0, so any card of its suit surpasses", () => {
  const g = blank(3);
  g.players[0].hand = [card("construction", 4)];
  g.players[1].hand = [card("construction", 2), card("mobilization", 6)];
  g.players[2].hand = [card("construction", 3), card("administration", 5)];
  fleet(g);
  g.stack = [{ t: "lead" }];
  assert.deepEqual(g.decision()!.options, [{ kind: "lead", card: card("construction", 4), declare: null }, { kind: "lead", card: card("construction", 4), declare: "warlord" }, { kind: "pass" }]);
  g.apply({ kind: "lead", card: card("construction", 4), declare: "warlord" });
  assert.equal(g.leadNumber, 0);
  assert.equal(g.markers[0].box, "warlord", "the highest marker");
  finish(g);
  assert.deepEqual(g.decision()!.options, [
    { kind: "play", card: card("construction", 2), mode: "surpass" },
    { kind: "play", card: card("construction", 2), mode: "copy" },
    { kind: "play", card: card("mobilization", 6), mode: "copy" },
    { kind: "play", card: card("mobilization", 6), mode: "pivot" },
  ]);
  g.apply({ kind: "play", card: card("construction", 2), mode: "surpass" });
  g.apply({ kind: "seize", card: null });
  finish(g);
  g.apply({ kind: "play", card: card("construction", 3), mode: "surpass" });
  g.apply({ kind: "seize", card: null });
  finish(g);
  assert.equal(g.initiative, 2, "the highest surpass takes the initiative");
  assert.equal(g.decision()!.seat, 2);
});

test("seizing with an extra card keeps the initiative over a higher surpass", () => {
  const g = blank(3);
  g.players[0].hand = [card("construction", 2)];
  g.players[1].hand = [card("aggression", 3), card("administration", 5)];
  g.players[2].hand = [card("construction", 6)];
  fleet(g);
  g.stack = [{ t: "lead" }];
  g.apply({ kind: "lead", card: card("construction", 2), declare: null });
  finish(g);
  g.apply({ kind: "play", card: card("aggression", 3), mode: "copy" });
  g.apply({ kind: "seize", card: card("administration", 5) });
  finish(g);
  assert.equal(g.decision()?.seat, 2);
  g.apply({ kind: "play", card: card("construction", 6), mode: "surpass" });
  finish(g);
  assert.equal(g.chapter, 2);
  assert.equal(g.initiative, 1);
});

test("scoring: first gets the high Power of every marker, ties for first share second", () => {
  const g = blank(3);
  g.markers[0].box = "keeper";
  g.markers[2].box = "keeper";
  g.players[0].slots = ["relic", "relic", null, null, null, null];
  g.players[1].slots = ["relic", null, null, null, null, null];
  g.markers[1].box = "tycoon";
  g.players[0].slots[2] = "fuel";
  g.players[1].slots[1] = "material";
  g.players[0].cities = 1;
  g.endChapter();
  assert.deepEqual(
    g.players.map((p) => p.power),
    [5 + 2 + 2 + 2, 3 + 0 + 2, 0],
    "keeper 7+bonus to 0, 3 to 1; tycoon tied: 2 each",
  );
  assert.ok(g.markers[2].flipped && g.markers[2].first === 4);
  assert.ok(g.markers.every((m) => !m.box));
});

test("scoring: nobody qualifies with none, and a tie for second places nobody", () => {
  const g = blank(3);
  g.markers[0].box = "warlord";
  g.markers[1].box = "tyrant";
  g.players[0].captives = [0, 2, 0];
  g.players[1].captives = [1, 0, 0];
  g.players[2].captives = [1, 0, 0];
  g.endChapter();
  assert.deepEqual(
    g.players.map((p) => p.power),
    [3, 0, 0],
  );
  assert.equal(g.players[1].agents, 12, "captives return once Tyrant is scored");
});

test("5 players: each chapter deals 5 cards and the Mandate, from all 28 cards", () => {
  const g = new Game({ players: 5, rng: mulberry32(1) });
  g.decision();
  assert.ok(g.players.every((p) => p.hand.length === 6 && p.hand.filter((c) => c.mandate).length === 1));
  assert.equal(g.discard.length, 28 - 25);
  assert.equal(g.setup.seats.length, 5);
  assert.deepEqual(g.setup.blocked, []);
});

test("5 players: a Mandate leads with 1 pip of any action and any ambition, and any card Surpasses it", () => {
  const g = blank(5);
  g.players[0].hand = [MANDATE];
  g.players[1].hand = [card("construction", 2), MANDATE];
  g.players[2].hand = [card("aggression", 2)];
  g.players[3].hand = [card("mobilization", 1)];
  g.players[4].hand = [card("administration", 1)];
  fleet(g);
  g.stack = [{ t: "lead" }];
  assert.deepEqual(
    g.decision()!.options.map((o) => (o.kind === "lead" ? o.declare : o.kind)),
    [null, "tycoon", "tyrant", "warlord", "keeper", "empath", "pass"],
  );
  g.apply({ kind: "lead", card: MANDATE, declare: null });
  g.decision();
  assert.deepEqual([g.turn!.suit, g.turn!.pips], ["mandate", 1]);
  finish(g);
  assert.deepEqual(g.decision()!.options, [
    { kind: "play", card: card("construction", 2), mode: "surpass" },
    { kind: "play", card: card("construction", 2), mode: "copy" },
    { kind: "play", card: card("construction", 2), mode: "pivot" },
    { kind: "play", card: MANDATE, mode: "copy" },
  ]);
  g.apply({ kind: "play", card: card("construction", 2), mode: "surpass" });
  g.apply({ kind: "seize", card: null });
  finish(g);
  g.apply({ kind: "play", card: card("aggression", 2), mode: "surpass" });
  finish(g);
  g.apply({ kind: "play", card: card("mobilization", 1), mode: "surpass" });
  finish(g);
  g.apply({ kind: "play", card: card("administration", 1), mode: "surpass" });
  finish(g);
  assert.equal(g.initiative, 1, "a tie goes to the tied player nearest the leader clockwise");
  assert.ok(!g.discard.some((c) => c.mandate), "the Mandate stays out of the discard pile");
});

test("5 players: a Mandate Pivots with the lead card's suit and pips, and can seize", () => {
  const g = blank(5);
  g.players[0].hand = [card("construction", 3)];
  g.players[1].hand = [MANDATE, card("aggression", 2)];
  fleet(g);
  g.stack = [{ t: "lead" }];
  g.apply({ kind: "lead", card: card("construction", 3), declare: null });
  finish(g);
  assert.ok(!g.decision()!.options.some((o) => o.kind === "play" && o.card.mandate && o.mode === "surpass"));
  g.apply({ kind: "play", card: MANDATE, mode: "pivot" });
  assert.deepEqual(g.decision()!.options.at(-1), { kind: "seize", card: card("aggression", 2) });
  g.apply({ kind: "seize", card: null });
  assert.deepEqual(g.stack.at(-1), { t: "turn", seat: 1, card: MANDATE, suit: "construction", pips: 3, mode: "pivot" });
});

test("5 players: three places, and players tied for a place take the next one", () => {
  const g = blank(5);
  assert.deepEqual(
    g.markers.map((m) => [m.first, m.second, m.third]),
    [
      [6, 4, 2],
      [4, 2, 1],
      [3, 1, 0],
    ],
  );
  g.markers[0].box = "keeper";
  g.players[0].slots = ["relic", "relic", "relic", null, null, null];
  g.players[1].slots = ["relic", "relic", null, null, null, null];
  g.players[2].slots = ["relic", null, null, null, null, null];
  g.players[3].slots = ["relic", null, null, null, null, null];
  assert.deepEqual(g.places("keeper"), [1, 2, 0, 0, 0, 0], "a tie for third places nobody");
  g.players[3].slots[1] = "relic";
  assert.deepEqual(g.places("keeper"), [1, 3, 0, 3, 0, 0], "a tie for second takes third");
  g.players[0].slots[2] = null;
  assert.deepEqual(g.places("keeper"), [2, 2, 3, 2, 0, 0], "a three-way tie for first takes second, and third goes on");
  g.players[1].slots[1] = null;
  g.players[3].slots[1] = null;
  g.players[4].slots = ["relic", null, null, null, null, null];
  assert.deepEqual(g.places("keeper"), [1, 3, 3, 3, 3, 0]);
  g.markers[1].box = "keeper";
  g.endChapter();
  assert.deepEqual(
    g.players.map((p) => p.power),
    [6 + 4, 2 + 1, 2 + 1, 2 + 1, 2 + 1],
  );
  assert.ok(g.markers[2].flipped && g.markers[2].first === 5 && g.markers[2].third === 1);
});

test("R4.a Court row size", () => {
  // 3.1.1.8: "Draw 3 cards (2 players) or 4 cards (3–4 players) from this deck to make a face-up Court row."
  assert.equal(new Game({ players: 2, rng: mulberry32(1) }).court.length, 3);
  const g = blank();
  assert.equal(g.court.length, 4);
  g.courtDeck = g.courtDeck.slice(0, 1);
  const drawn = g.courtDeck[0];
  g.take(0, 1, "captives");
  g.decision();
  g.take(0, 2, "captives");
  g.decision();
  assert.equal(g.court.length, 3);
  assert.equal(g.court[1].card, drawn);
});

test("2 players: the neutral resources take places without gaining Power", () => {
  const g = blank(2);
  g.neutral = { tycoon: 2, tyrant: 0, warlord: 0, keeper: 1, empath: 0 };
  g.markers[0].box = "tycoon";
  g.markers[1].box = "keeper";
  g.players[0].slots = ["fuel", null, null, null, null, null];
  g.players[1].slots = ["relic", "relic", null, null, null, null];
  g.endChapter();
  assert.deepEqual(
    g.players.map((p) => p.power),
    [3, 3],
  );
});

test("the game ends at the Power target or after chapter 5; ties go to turn order", () => {
  const g = blank(3);
  g.initiative = 1;
  g.players[0].power = 30;
  g.players[2].power = 30;
  g.endChapter();
  assert.ok(g.over);
  assert.equal(g.winner, 2);
});

test("a 2-player mulligan in Chapter 1 shuffles the old hand into the action discard pile", () => {
  // 3.1.2.6: "Discard all action cards not in players' hands into a facedown action discard pile on the map, then shuffle it."
  const orders = new Set(
    [1, 2, 3].map((seed) => {
      const g = blank(2);
      g.rng = mulberry32(seed);
      g.players[1].hand = deck(2).slice(0, 6);
      g.discard = deck(2).slice(6, 14);
      g.stack = [{ t: "mulligan", seat: 1 }];
      g.decision();
      g.apply({ kind: "mulligan", redraw: true });
      assert.deepEqual(g.players[1].hand, deck(2).slice(8, 14));
      assert.equal(g.discard.length, 8);
      return JSON.stringify(g.discard);
    }),
  );
  assert.equal(orders.size, 3);
});

test("a 2-player mulligan after Chapter 1 draws the top 6 of the action discard pile and puts the old hand on the bottom", () => {
  const g = blank(2);
  g.chapter = 2;
  g.players[1].hand = deck(2).slice(0, 6);
  g.discard = deck(2).slice(6, 14);
  g.stack = [{ t: "mulligan", seat: 1 }];
  g.decision();
  g.apply({ kind: "mulligan", redraw: true });
  assert.deepEqual(g.players[1].hand, deck(2).slice(8, 14));
  assert.deepEqual(g.discard, [...deck(2).slice(0, 6), ...deck(2).slice(6, 8)]);
});

test("Split Discard Piles: cards played face up go to their own pile, and a draw takes the face-down pile, shuffled with the face-up one when short", () => {
  const g = blank(2);
  g.chapter = 2;
  g.split = true;
  const cards = deck(2);
  g.played = [
    { seat: 0, card: cards[0], up: true },
    { seat: 1, card: cards[1], up: false },
  ];
  g.discard = [];
  g.endRound();
  assert.deepEqual([g.faceup, g.discard], [[cards[0]], [cards[1]]]);
  g.players[1].hand = cards.slice(2, 8);
  g.discard.push(...cards.slice(8, 12));
  g.stack = [{ t: "mulligan", seat: 1 }];
  g.decision();
  g.apply({ kind: "mulligan", redraw: true });
  assert.equal(g.faceup.length, 0, "5 face down is short of 6, so the piles shuffle together");
  assert.deepEqual(
    g.players[1].hand.toSorted((a, b) => cards.indexOf(a) - cards.indexOf(b)),
    [cards[0], cards[1], ...cards.slice(8, 12)],
  );
  assert.deepEqual(g.discard, cards.slice(2, 8));
});

test("passing the initiative ends the round; everyone with cards passing ends the chapter", () => {
  const g = blank(3);
  g.players.forEach((p, i) => (p.hand = [DECK[i]]));
  fleet(g);
  g.stack = [{ t: "lead" }];
  g.apply({ kind: "pass" });
  assert.equal(g.initiative, 1);
  g.decision();
  g.apply({ kind: "pass" });
  g.decision();
  g.apply({ kind: "pass" });
  g.decision();
  assert.equal(g.chapter, 2);
  assert.ok(g.players.every((p) => p.hand.length === 6));
  // the new chapter counts passes afresh
  g.apply({ kind: "pass" });
  g.decision();
  assert.equal(g.chapter, 2);
});

test("Outrage waits for every hit, then each city provokes Outrage and ransacks in turn, before the raid", () => {
  const g = blank(3);
  g.rng = dice(4, 4); // raid: building key, twice
  const x = s("1.1");
  g.fresh[x][0] = 2;
  g.buildings[x] = [
    { owner: 1, kind: "city", damaged: true },
    { owner: 1, kind: "city", damaged: true },
  ];
  g.players[0].slots = ["weapon", null, null, null, null, null];
  g.players[1].slots = [null, "fuel", null, null, null, null];
  g.courtDeck = g.courtDeck.filter((c) => c.id !== "BC13" && c.id !== "BC05");
  g.court[0] = { card: court("BC13"), agents: [0, 1, 0] };
  g.court[1] = { card: court("BC05"), agents: [0, 1, 0] };
  turn(g, 0);
  g.stack = [{ t: "act", seat: 0 }];
  g.apply({ kind: "battle", system: x, defender: 1, assault: 0, skirmish: 0, raid: 2 });
  const d = g.decision()!;
  assert.deepEqual(g.buildings[x], [null, null]);
  assert.deepEqual(g.players[0].outrage, ["weapon"], "one Outrage so far");
  assert.equal(g.players[0].slots[0], null);
  assert.deepEqual(d.options, [
    { kind: "ransack", card: 0 },
    { kind: "ransack", card: 1 },
  ]);
  g.apply({ kind: "ransack", card: 0 });
  const raid = g.decision()!;
  assert.deepEqual(ids(g.players[0]), ["BC13", "BC05"], "the second city's Outrage keeps the Skirmishers ransacked in this battle (FAQ on 7.7.4)");
  assert.deepEqual(raid.options, [{ kind: "stop" }, { kind: "steal", from: 1, slot: 1 }]);
});

test("Loyal Engineers: spend any resource as Material, Outraged Material too, and keep the card on Outrage", () => {
  const g = blank();
  fleet(g);
  give(g, 0, "BC01");
  g.fresh[s("1.1")][0] = 1;
  const p = g.players[0];
  p.slots = ["fuel", "material", null, null, null, null];
  p.outrage = ["material"];
  prelude(g, 0, "mobilization", 1);
  assert.deepEqual(
    g.decision()!.options.filter((c) => c.kind === "spend"),
    [
      { kind: "spend", slot: 0, as: "fuel" },
      { kind: "spend", slot: 0, as: "material" },
      { kind: "spend", slot: 1, as: "material" },
    ],
  );
  g.turn!.secured.push("BC01");
  assert.equal(g.decision()!.options.filter((c) => c.kind === "spend").length, 3, "in the Prelude that secured it too");
  g.outrage(0, "material", null);
  assert.deepEqual(ids(p), ["BC01"]);
  assert.deepEqual(p.slots[1], null);
});

test("spending offers each type once per distinct raid cost, so the player picks the token", () => {
  const g = blank();
  fleet(g);
  g.fresh[s("1.1")][0] = 1;
  g.players[0].slots = ["fuel", "fuel", "fuel", "fuel", null, null];
  prelude(g, 0, "mobilization", 1);
  assert.deepEqual(
    g
      .decision()!
      .options.filter((c) => c.kind === "spend")
      .map((c) => (c as { slot: number }).slot),
    [0, 1, 3],
  );
});

test("Mining Interest: Manufacture is a build; its Prelude fills empty slots, stealing what the supply lacks", () => {
  const g = blank();
  fleet(g);
  give(g, 0, "BC02");
  give(g, 1, "BC22");
  const p = g.players[0];
  p.cities = 3;
  p.slots = ["fuel", null, null, null, null, null];
  g.players[1].slots = ["material", null, null, null, null, null];
  g.players[2].slots = ["material", "material", null, null, null, null];
  g.supply.material = 1;
  prelude(g, 0, "construction", 1);
  const d = g.decision()!;
  assert.ok(d.options.some((c) => c.kind === "manufacture"));
  assert.deepEqual(
    d.options.filter((c) => c.kind === "prelude" && !c.empty),
    [1, 2, 3].map((count) => ({ kind: "prelude", card: "BC02", count })),
    "up to the 3 empty slots",
  );
  g.apply({ kind: "prelude", card: "BC02", count: 3 });
  g.decision();
  assert.deepEqual(p.slots, ["fuel", "material", "material", "material", null, null], "1 gained, then 2 stolen from seat 2: Sworn Guardians protect seat 1");
  assert.deepEqual(g.players[2].slots, [null, null, null, null, null, null]);
  assert.equal(g.courtDiscard.at(-1)!.id, "BC02");
});

test("Material Cartel: its supply counts for Tycoon and goes with the card, Rivals discard Material after scoring, and its Prelude steals 1", () => {
  const g = blank();
  give(g, 0, "BC03");
  g.supply.material = 3;
  g.players[0].slots = ["material", null, null, null, null, null];
  g.players[1].slots = ["material", "fuel", null, null, null, null];
  assert.equal(g.count("tycoon", 0), 5, "a resource, the card and 3 in supply");
  g.pinch(2, 0, 0);
  assert.equal(g.count("tycoon", 2), 4, "the supply goes with a stolen Cartel");
  g.pinch(0, 2, 0);
  g.endChapter();
  assert.deepEqual(g.players[1].slots.slice(0, 2), [null, "fuel"]);
  assert.equal(g.players[0].slots[0], "material");

  const h = blank();
  fleet(h);
  give(h, 0, "BC03");
  h.players[2].slots = ["material", null, null, null, null, null];
  prelude(h, 0);
  h.apply({ kind: "prelude", card: "BC03" });
  h.decision();
  assert.equal(h.players[0].slots[0], "material");
  assert.deepEqual(ids(h.players[0]), []);
});

test("Unions: placed by a face-up card of their suit, they draw it back when the round ends", () => {
  const g = blank();
  fleet(g);
  give(g, 1, "BC04");
  g.played = [
    { seat: 0, card: card("administration", 3), up: true },
    { seat: 2, card: card("administration", 5), up: false },
  ];
  prelude(g, 1, "administration", 1);
  const unions = g.decision()!.options.filter((c) => c.kind === "prelude");
  assert.deepEqual(unions, [{ kind: "prelude", card: "BC04", target: 0 }], "not the face-down seizing card");
  g.apply(unions[0]);
  g.endRound();
  assert.deepEqual(g.players[1].hand, [card("administration", 3)]);
  assert.deepEqual(g.discard, [card("administration", 5)]);
  assert.equal(g.courtDiscard.at(-1)!.id, "BC04");
});

test("Gatekeepers: 2 more dice in a gate, and a Prelude ship in each gate", () => {
  const g = blank();
  give(g, 0, "BC08");
  g.fresh[s("1.0")] = [1, 1, 0];
  g.fresh[s("1.1")] = [1, 1, 0];
  turn(g, 0);
  const most = (x: number) => Math.max(...g.actions(0, ["battle"]).map((c) => (c.kind === "battle" && c.system === x ? c.assault + c.skirmish + c.raid : 0)));
  assert.equal(most(s("1.0")), 3);
  assert.equal(most(s("1.1")), 1);
  prelude(g, 0);
  g.apply({ kind: "prelude", card: "BC08" });
  assert.deepEqual(
    [0, 1, 2, 3, 4, 5].map((c) => g.fresh[c * 4][0]),
    [2, 1, 1, 1, 1, 1],
  );
});

test("Prison Wardens: Pressgang returns Captives for resources, Execute makes them Trophies, and a Prelude musters 3 ships", () => {
  const g = blank();
  fleet(g);
  give(g, 0, "BC12");
  const p = g.players[0];
  p.captives = [0, 2, 1];
  turn(g, 0, "construction");
  g.stack = [{ t: "act", seat: 0 }];
  assert.ok(g.actions(0, ["build"]).some((c) => c.kind === "pressgang"));
  g.apply({ kind: "pressgang" });
  assert.equal(g.decision()!.options.length, 13, "stop, or a captive of seat 1 or 2 for nothing or any of 5 resources");
  g.apply({ kind: "captive", owner: 1, resource: "relic" });
  g.supply.relic = 0;
  assert.equal(g.decision()!.options.length, 11, "nothing to gain from an empty supply");
  g.apply({ kind: "captive", owner: 1, resource: null });
  g.apply({ kind: "stop" });
  assert.deepEqual([p.captives[1], g.players[1].agents, p.slots[0], p.slots[1]], [0, 12, "relic", null]);
  g.stack = [{ t: "act", seat: 0 }];
  assert.ok(g.actions(0, ["influence"]).some((c) => c.kind === "execute"));
  g.act(0, { kind: "execute" });
  g.apply({ kind: "captive", owner: 2, resource: null });
  assert.deepEqual([p.captives[2], p.trophies[2][AGENT]], [0, 1]);
  prelude(g, 0);
  g.apply({ kind: "prelude", card: "BC12", system: s("6.0") });
  assert.equal(g.fresh[s("6.0")][0], 4);
});

test("Skirmishers: reroll any skirmish dice, up to your Weapon icons", () => {
  const g = blank();
  g.rng = dice(0, 3, 4, 0); // skirmish: a hit and a blank, then a blank and a hit
  give(g, 0, "BC13");
  g.players[0].slots = ["weapon", null, null, null, null, null];
  const x = s("1.1");
  g.fresh[x] = [2, 1, 0];
  turn(g, 0);
  g.stack = [{ t: "act", seat: 0 }];
  g.apply({ kind: "battle", system: x, defender: 1, assault: 0, skirmish: 2, raid: 0 });
  assert.deepEqual(g.decision()!.options, [
    { kind: "reroll", hits: 0, blanks: 0 },
    { kind: "reroll", hits: 0, blanks: 1 },
    { kind: "reroll", hits: 1, blanks: 0 },
    { kind: "reroll", hits: 1, blanks: 1 },
  ]);
  g.apply({ kind: "reroll", hits: 1, blanks: 1 });
  g.decision();
  assert.deepEqual([g.fresh[x][1], g.damaged[x][1]], [0, 1], "rerolled, still 1 hit");
});

test("Court Enforcers: Abduct captures Rival agents from a card with fewer than your Weapon icons", () => {
  const g = blank();
  give(g, 0, "BC14");
  g.players[0].slots = ["weapon", null, null, null, null, null];
  g.court[0].agents = [1, 1, 0];
  g.court[1].agents = [0, 1, 1];
  turn(g, 0);
  assert.deepEqual(g.actions(0, ["battle"]), [{ kind: "abduct", card: 0 }]);
  g.act(0, { kind: "abduct", card: 0 });
  assert.deepEqual([g.players[0].captives[1], g.court[0].agents[1], g.court[0].agents[0]], [1, 0, 1]);
});

test("Lattice Spies seize the initiative, but only before any other Prelude action", () => {
  const g = blank();
  fleet(g);
  give(g, 1, "BC16");
  g.players[1].slots = ["fuel", null, null, null, null, null];
  prelude(g, 1);
  const spies = { kind: "prelude", card: "BC16" };
  assert.ok(g.decision()!.options.some((c) => isDeepStrictEqual(c, spies)));
  g.turn!.preludes = 1;
  assert.ok(!g.decision()!.options.some((c) => isDeepStrictEqual(c, spies)));
  g.turn!.preludes = 0;
  g.apply(spies as Choice);
  assert.equal(g.seized, 1);
});

test("Farseers: declaring swaps a card with a Rival; its Prelude trades cards for the bottom of the discard pile", () => {
  const g = blank();
  fleet(g);
  give(g, 0, "BC17");
  const [a, b, c] = [card("construction", 3), card("mobilization", 2), card("aggression", 4)];
  g.players[0].hand = [a, b];
  g.players[1].hand = [c];
  g.stack = [{ t: "lead" }];
  g.decision();
  g.apply({ kind: "lead", card: a, declare: "tyrant" });
  assert.deepEqual(g.decision()!.options, [{ kind: "stop" }, { kind: "swap", seat: 1, give: b, take: c }]);
  g.apply({ kind: "swap", seat: 1, give: b, take: c });
  assert.deepEqual([g.players[0].hand, g.players[1].hand], [[c], [b]]);

  const h = blank();
  fleet(h);
  give(h, 0, "BC17");
  const [x, y, z] = [card("administration", 2), card("administration", 3), card("administration", 4)];
  h.discard = [x, y, z];
  h.players[0].hand = [a, b];
  prelude(h, 0);
  h.apply({ kind: "prelude", card: "BC17" });
  h.apply({ kind: "toss", card: a });
  h.apply({ kind: "stop" });
  assert.deepEqual(h.players[0].hand, [b, x, y], "2 from the bottom: one for the tossed card and one for Farseers");
  assert.deepEqual(h.discard, [z, a]);

  const k = blank();
  fleet(k);
  give(k, 0, "BC17");
  k.discard = [x];
  k.players[0].hand = [a, b, c];
  prelude(k, 0);
  k.apply({ kind: "prelude", card: "BC17" });
  k.apply({ kind: "toss", card: a });
  k.apply({ kind: "toss", card: b });
  k.rng = dice(0);
  k.apply({ kind: "stop" });
  assert.deepEqual(k.players[0].hand, [c, x, b, a], "the tossed cards shuffle before they reach the pile");
});

test("Secret Order: declaring Keeper or Empath leaves the lead card's number", () => {
  const g = blank();
  fleet(g);
  give(g, 0, "BC18");
  g.players[0].hand = [card("administration", 5)];
  g.stack = [{ t: "lead" }];
  g.decision();
  g.apply({ kind: "lead", card: card("administration", 5), declare: "keeper" });
  assert.equal(g.leadNumber, 5);
});

test("Silver-Tongues steal a Guild card or resource; Sworn Guardians protect all but themselves, and are buried when stolen", () => {
  const g = blank();
  fleet(g);
  give(g, 0, "BC20");
  give(g, 1, "BC22");
  give(g, 1, "BC03");
  give(g, 2, "BC05");
  g.players[1].slots = ["fuel", null, null, null, null, null];
  g.players[2].slots = ["relic", null, null, null, null, null];
  prelude(g, 0);
  g.apply({ kind: "prelude", card: "BC20" });
  assert.deepEqual(g.decision()!.options, [
    { kind: "take", from: 1, card: 0 },
    { kind: "steal", from: 2, slot: 0 },
    { kind: "take", from: 2, card: 0 },
  ]);
  const lines: string[] = [];
  g.log = (line) => lines.push(line);
  g.apply({ kind: "take", from: 1, card: 0 });
  assert.deepEqual(ids(g.players[0]), []);
  assert.equal(g.courtDeck.at(-1)!.id, "BC22");
  assert.deepEqual(lines, ["0 steals BC22 from 1", "BC22 is buried"]);
});

test("Elder Broker: Trade swaps with a Rival city you control, and its Prelude gains Material, Fuel and Weapon", () => {
  const g = blank();
  fleet(g);
  give(g, 0, "BC23");
  const x = s("1.1");
  g.buildings[x][0] = { owner: 1, kind: "city", damaged: false };
  g.fresh[x][0] = 1;
  g.players[0].slots = ["fuel", "relic", null, null, null, null];
  g.players[1].slots = ["weapon", "fuel", null, null, null, null];
  turn(g, 0, "administration");
  assert.deepEqual(g.actions(0, ["tax"]), [
    { kind: "tax", system: x, slot: 0 },
    { kind: "trade", system: x, slot: 0, give: "relic" },
  ]);
  g.act(0, { kind: "trade", system: x, slot: 0, give: "relic" });
  assert.deepEqual(g.players[0].slots.slice(0, 2), ["fuel", "weapon"]);
  assert.deepEqual(g.players[1].slots.slice(0, 2), ["relic", "fuel"]);
  prelude(g, 0);
  g.players[0].cities = 3;
  g.apply({ kind: "prelude", card: "BC23" });
  assert.deepEqual(g.players[0].slots.slice(0, 4), ["fuel", "weapon", "fuel", "material"]);
  assert.equal(g.players[0].extra.length, 1, "the Weapon doesn't fit");
});

test("BC23 Trade isn't a tax: it and a tax of the same city can come in either order, and it can repeat", () => {
  // the user ruled 2026-12-28, in place of a ruling of 2026-12-04. Rule 7.1.2: "You cannot tax a city more than once per turn."
  const g = blank();
  fleet(g);
  give(g, 0, "BC23");
  const x = s("1.1");
  g.buildings[x][0] = { owner: 1, kind: "city", damaged: false };
  g.fresh[x][0] = 1;
  g.players[0].slots = ["fuel", "relic", "psionic", null, null, null];
  g.players[1].slots = ["weapon", "weapon", "weapon", null, null, null];
  turn(g, 0, "administration");
  const kinds = () => [...new Set(g.actions(0, ["tax"]).map((c) => c.kind))];
  g.act(0, { kind: "trade", system: x, slot: 0, give: "relic" });
  assert.deepEqual(kinds(), ["tax", "trade"]);
  g.act(0, { kind: "tax", system: x, slot: 0 });
  assert.deepEqual(kinds(), ["trade"]);
  g.act(0, { kind: "trade", system: x, slot: 0, give: "fuel" });
  assert.deepEqual(kinds(), ["trade"]);
});

test("Relic Fence: once a turn, discard a resource for a Relic", () => {
  const g = blank();
  fleet(g);
  give(g, 0, "BC24");
  g.players[0].slots = ["fuel", "relic", null, null, null, null];
  prelude(g, 0);
  const fence = g.decision()!.options.filter((c) => c.kind === "prelude");
  // "you may discard 1 resource": a Relic too, by the ruling of 2026-12-28
  assert.deepEqual(fence, [
    { kind: "prelude", card: "BC24", slot: 0 },
    { kind: "prelude", card: "BC24", slot: 1 },
  ]);
  g.apply(fence[0]);
  assert.deepEqual(g.players[0].slots.slice(0, 2), ["relic", "relic"]);
  assert.ok(!g.decision()!.options.some((c) => c.kind === "prelude"));
});

test("Galactic Bards: a Surpass or Pivot may declare its card's ambition without the zero marker, if nobody has this round", () => {
  const g = blank();
  fleet(g);
  give(g, 1, "BC25");
  g.fresh[s("1.1")][1] = 1;
  g.lead = card("construction", 2);
  g.leadNumber = 2;
  const turn = { t: "turn", seat: 1, card: card("construction", 4), suit: "construction", pips: 3, mode: "surpass" } as const;
  g.stack = [turn];
  assert.deepEqual(g.decision()!.options, [{ kind: "stop" }, { kind: "declare", ambition: "warlord" }]);
  g.apply({ kind: "declare", ambition: "warlord" });
  assert.equal(g.markers.find((m) => m.box)!.box, "warlord");
  assert.equal(g.leadNumber, 2);
  g.stack = [turn];
  assert.ok(!g.decision()!.options.some((c) => c.kind === "declare"), "already declared this round");
});

test("no Prelude actions on a card secured in the same Prelude", () => {
  const g = blank();
  fleet(g);
  g.court[0] = { card: court("BC23"), agents: [1, 0, 0] };
  g.courtDeck = g.courtDeck.filter((c) => c.id !== "BC23");
  g.fresh[s("1.1")][0] = 1;
  g.players[0].slots = ["relic", null, null, null, null, null];
  prelude(g, 0, "construction", 1);
  g.apply({ kind: "spend", slot: 0, as: "relic" });
  // taking the action is optional (9.1: "to optionally use their actions")
  g.apply(g.decision()!.options.find((c) => c.kind === "secure")!);
  const d = g.decision()!;
  assert.deepEqual(ids(g.players[0]), ["BC23"]);
  assert.ok(!d.options.some((c) => c.kind === "prelude"));
});

test("Mass Uprising places a ship in each system of a cluster", () => {
  const g = blank();
  fleet(g);
  secure(g, 0, "BC26");
  assert.equal(g.decision()!.options.length, 6);
  g.apply({ kind: "cluster", cluster: 2 });
  assert.deepEqual(
    g.fresh.slice(8, 12).map((f) => f[0]),
    [1, 1, 1, 1],
  );
  assert.ok(g.courtDiscard.some((c) => c.id === "BC26"));
});

test("Populist Demands may declare any ambition", () => {
  const g = blank();
  fleet(g);
  secure(g, 0, "BC27");
  assert.equal(g.decision()!.options.length, 6);
  g.apply({ kind: "declare", ambition: "empath" });
  assert.equal(g.markers.find((m) => m.box)!.box, "empath");
});

test("Outrage Spreads: everyone provokes Outrage of a type, and Loyal cards stay", () => {
  const g = blank();
  fleet(g);
  give(g, 1, "BC19");
  give(g, 2, "BC18");
  g.players[2].slots = ["psionic", null, null, null, null, null];
  secure(g, 0, "BC28");
  g.decision();
  g.apply({ kind: "outrage", resource: "psionic" });
  assert.ok(g.players.every((p) => p.outrage.includes("psionic")));
  assert.deepEqual([ids(g.players[1]), ids(g.players[2]), g.players[2].slots[0]], [["BC19"], [], null]);
});

test("Song of Freedom returns a city you control to its board, then may seize the initiative", () => {
  const g = blank();
  fleet(g);
  g.initiative = 1;
  const x = s("1.1");
  g.buildings[x][0] = { owner: 1, kind: "city", damaged: false };
  g.players[1].cities = 4;
  g.fresh[x][0] = 1;
  secure(g, 0, "BC29");
  assert.deepEqual(g.decision()!.options, [{ kind: "stop" }, { kind: "liberate", system: x, slot: 0 }]);
  g.apply({ kind: "liberate", system: x, slot: 0 });
  g.decision();
  g.apply({ kind: "initiative" });
  assert.deepEqual([g.buildings[x][0], g.players[1].cities, g.seized], [null, 5, 0]);
  assert.ok(g.courtDeck.some((c) => c.id === "BC29") || g.court.some((c) => c.card.id === "BC29"));
});

test("Guild Struggle steals a Guild card and shuffles the discarded Guild cards back into the Court deck", () => {
  const g = blank();
  fleet(g);
  give(g, 1, "BC05");
  g.courtDeck = g.courtDeck.filter((c) => c.id !== "BC04" && c.id !== "BC27");
  g.courtDiscard = [court("BC04"), court("BC27")];
  secure(g, 0, "BC30");
  g.decision();
  g.apply({ kind: "take", from: 1, card: 0 });
  g.decision();
  assert.deepEqual(ids(g.players[0]), ["BC05"]);
  assert.deepEqual(
    g.courtDiscard.map((c) => c.id),
    ["BC27", "BC30"],
  );
  assert.ok([...g.courtDeck, ...g.court.map((c) => c.card)].some((c) => c.id === "BC04"));
});

test("Call to Action draws from the bottom of the action discard pile", () => {
  const g = blank();
  fleet(g);
  g.discard = [card("administration", 2), card("administration", 3)];
  secure(g, 0, "BC31");
  assert.deepEqual(g.players[0].hand, [card("administration", 2)]);
});

test("random games finish, and every piece stays accounted for, with Leaders & Lore too", () => {
  for (let seed = 0; seed < 300; seed++) {
    const players = 2 + (seed % 4);
    const g = new Game({ players, rng: mulberry32(seed), policies: randomPolicy, leaders: seed >= 150, lores: 1 + (seed % 5) });
    for (let d = g.decision(); d; d = g.decision()) {
      g.apply(d.options[Math.floor(g.rng() * d.options.length)] as Choice);
      if (g.steps % 50 === 0) census(g);
    }
    census(g);
    assert.ok(g.over && g.winner !== null);
  }
});

test("a clone copies everything and plays on without touching the original", () => {
  for (const players of [2, 3, 4, 5])
    for (let seed = 0; seed < 10; seed++) {
      const g = new Game({ players, rng: mulberry32(seed), leaders: seed % 2 === 1 });
      for (let d = g.decision(); d; d = g.decision()) {
        if (g.steps % 37 === 0) {
          const before = JSON.stringify(g);
          const c = g.clone();
          assert.equal(JSON.stringify(c), before);
          c.run();
          assert.equal(JSON.stringify(g), before);
        }
        g.apply(d.options[Math.floor(g.rng() * d.options.length)]);
      }
    }
});

/** `seat` has leader `leader`, or lore cards `lore`. */

test("Leaders & Lore: a draft in reverse turn order, then the leader's pieces and resources", () => {
  const g = new Game({ players: 3, rng: mulberry32(1), first: 0, setup: SETUPS.find((x) => x.seats.length === 3)!, leaders: true });
  assert.equal(g.leaders!.length, 4);
  assert.equal(g.lore.length, 4);
  g.leaders = ["LEAD05", "LEAD01", "LEAD02", "LEAD03"];
  const order: number[] = [];
  for (let d = g.decision(); d?.options[0].kind === "draft"; d = g.decision()) {
    order.push(d.seat);
    const leader = d.options.find((c) => c.kind === "draft" && c.card.startsWith("LEAD"));
    g.apply(leader ?? d.options[0]);
  }
  assert.deepEqual(order, [2, 1, 0, 2, 1, 0]);
  assert.equal(g.players[2].leader, "LEAD05");
  const [a, b] = g.setup.seats[2];
  assert.equal(g.fresh[a][2], 4);
  assert.deepEqual(g.buildings[a].filter(Boolean), [{ owner: 2, kind: "starport", damaged: false }], "the Rebel's A: 4 ships and a starport");
  assert.equal(g.fresh[b][2], 4);
  assert.deepEqual(g.buildings[b].filter(Boolean), [], "B: 4 ships");
  assert.deepEqual(g.players[2].slots.filter(Boolean).sort(), ["material", "weapon"]);
  assert.ok(g.players.every((p) => p.leader && p.lore.length === 1));
});

test("Elder: Beloved influences after a battle that took Trophies, and stops ransacking; Just scores Tyrant as second place", () => {
  const g = blank(3);
  leads(g, 1, "LEAD01");
  g.battle = { attacker: 0, defender: 1, system: s("1.1"), roll: { self: 0, intercept: 0, hit: 0, building: 0, key: 0 }, razed: [], fresh: true, assaults: 0, assault: null };
  g.stack = [{ t: "beloved", seat: 1, trophies: 0 }];
  assert.equal(g.decision(), null, "no Trophies taken");
  g.players[0].trophies[1][SHIP] = 1;
  g.stack = [{ t: "beloved", seat: 1, trophies: 0 }];
  assert.deepEqual(g.decision()!.options.slice(0, 2), [{ kind: "stop" }, { kind: "influence", card: 0 }]);
  g.apply({ kind: "influence", card: 0 });
  assert.equal(g.court[0].agents[1], 1);
  g.stack = [{ t: "beloved", seat: 1, trophies: 0 }];
  const lines: string[] = [];
  g.log = (line) => lines.push(line);
  g.outrage(0, "fuel", 1);
  assert.ok(!g.stack.some((t) => t.t === "ransack"));
  assert.deepEqual(lines, ["0 provokes fuel outrage", "LEAD01 stops 0's ransack of the Court"]);
  g.court[0].agents[1] = 0;
  g.outrage(0, "fuel", 1);
  assert.equal(lines.length, 3, "nothing to ransack");

  const h = blank(3);
  leads(h, 0, "LEAD01");
  h.markers[0].box = "tyrant";
  h.players[0].captives = [0, 2, 0];
  h.players[1].captives = [1, 0, 0];
  h.endChapter();
  assert.deepEqual(
    h.players.map((p) => p.power),
    [3, 3, 0],
  );
  leads(h, 0, "");
  leads(h, 1, "LEAD01");
  h.markers[0].box = "tyrant";
  h.players[0].captives = [0, 2, 0];
  h.players[1].captives = [1, 0, 0];
  h.endChapter();
  assert.deepEqual(
    h.players.map((p) => p.power),
    [3 + 5, 3, 0],
    "no second place for the Elder",
  );
  h.markers[0].box = "tyrant";
  h.players[0].captives = [0, 1, 0];
  h.players[1].captives = [1, 0, 0];
  h.endChapter();
  assert.deepEqual(
    h.players.map((p) => p.power),
    [8 + 3, 3, 0],
    "a tie for first is second place, so nothing for the Elder",
  );
});

test("Mystic: Attuned gains a Psionic when taxing on a Copy or Pivot; Cryptic starts Outraged on Material and Fuel", () => {
  const g = blank(3);
  leads(g, 0, "LEAD02");
  g.buildings[s("1.1")][0] = { owner: 0, kind: "city", damaged: false };
  turn(g, 0, "administration", 1);
  g.turn!.mode = "copy";
  g.stack = [{ t: "act", seat: 0 }];
  g.apply({ kind: "tax", system: s("1.1"), slot: 0 });
  assert.deepEqual(g.players[0].slots.slice(0, 2), ["weapon", "psionic"]);
  learns(g, 0, "L10");
  g.buildings[s("1.2")][0] = { owner: 0, kind: "city", damaged: false };
  g.players[0].cities = 3;
  turn(g, 0, "construction", 1);
  g.turn!.mode = "pivot";
  g.stack = [{ t: "act", seat: 0 }];
  g.apply({ kind: "nurture", system: s("1.2"), slot: 0 });
  assert.deepEqual(g.players[0].slots.slice(0, 4), ["weapon", "psionic", "psionic", "fuel"], "Nurture too");
  const h = blank(3);
  leads(h, 0, "LEAD02");
  h.deploy();
  assert.deepEqual(h.players[0].outrage, ["material", "fuel"]);
  assert.equal(h.players[0].agents, 8);
  assert.deepEqual(h.players[0].slots.slice(0, 2), ["psionic", "relic"]);
});

test("Fuel-Drinker: Insatiable gains a Fuel on a Copy or Pivot tax, not a lead; Lavish discards Fuel after Tycoon", () => {
  const g = blank(3);
  leads(g, 0, "LEAD03");
  g.buildings[s("1.1")][0] = { owner: 0, kind: "city", damaged: false };
  turn(g, 0, "administration", 1);
  g.stack = [{ t: "act", seat: 0 }];
  g.apply({ kind: "tax", system: s("1.1"), slot: 0 });
  assert.deepEqual(g.players[0].slots.slice(0, 2), ["weapon", null]);
  g.markers[0].box = "tycoon";
  g.players[0].slots = ["fuel", "weapon", "fuel", null, null, null];
  g.endChapter();
  assert.deepEqual(g.players[0].slots, [null, "weapon", null, null, null, null]);
});

test("Upstart: Ambitious gains any resource on declaring; Callow taxes Loyal cities only under control", () => {
  const g = blank(3);
  leads(g, 0, "LEAD04");
  g.declare(0, "tycoon");
  assert.equal(g.decision()!.options.length, 6);
  g.apply({ kind: "gain", resource: "relic" });
  assert.equal(g.players[0].slots[0], "relic");
  const x = s("1.1");
  g.buildings[x][0] = { owner: 0, kind: "city", damaged: false };
  turn(g, 0, "administration");
  assert.deepEqual(kinds(g, 0, "tax"), []);
  g.fresh[x][0] = 1;
  assert.deepEqual(kinds(g, 0, "tax"), [{ kind: "tax", system: x, slot: 0 }]);
});

test("Rebel: Committed collects 2 extra dice; Disorganized moves 2 ships at most", () => {
  const g = blank(3);
  leads(g, 0, "LEAD05");
  const x = s("1.1");
  g.fresh[x] = [3, 1, 0];
  turn(g, 0);
  const most = Math.max(...kinds(g, 0, "battle").map((c) => (c.kind === "battle" ? c.assault + c.skirmish + c.raid : 0)));
  assert.equal(most, 5);
  assert.ok(
    kinds(g, 0, "battle").every((c) => c.kind === "battle" && c.assault + c.skirmish + c.raid >= 2),
    "the 2 extra dice are mandatory",
  );
  assert.equal(Math.max(...kinds(g, 0, "move").map((c) => (c.kind === "move" ? c.fresh : 0))), 2);
});

test("Warrior: Tactical moves before or after a Copy's battle; Violent scores Empath as second place", () => {
  const g = blank(3);
  leads(g, 0, "LEAD06");
  g.fresh[s("1.0")] = [1, 0, 0];
  g.fresh[s("1.1")] = [0, 1, 0];
  g.fresh[s("1.2")] = [0, 1, 0];
  turn(g, 0, "aggression", 1);
  g.turn!.mode = "copy";
  g.stack = [{ t: "act", seat: 0 }];
  assert.ok(g.decision()!.options.some((c) => c.kind === "first" && c.action === "move"));
  g.apply({ kind: "first", action: "move" });
  assert.deepEqual(
    g.stack.slice(-2).map((t) => t.t === "free" && t.allowed),
    [["battle"], ["move"]],
  );
  assert.deepEqual(
    g.decision()!.options.map((c) => c.kind === "move" && c.to),
    [s("1.1"), s("1.2")],
    "only moves that leave a battle",
  );
  g.apply({ kind: "move", from: s("1.0"), to: s("1.1"), fresh: 1, damaged: 0 });
  assert.ok(
    g.decision()!.options.every((c) => c.kind === "battle" && c.system === s("1.1")),
    "then the battle",
  );

  const h = blank(3);
  leads(h, 0, "LEAD06");
  h.fresh[s("1.0")] = [1, 1, 0];
  turn(h, 0, "aggression", 1);
  h.turn!.mode = "pivot";
  h.stack = [{ t: "act", seat: 0 }];
  h.rng = dice(5);
  h.apply({ kind: "battle", system: s("1.0"), defender: 1, assault: 1, skirmish: 0, raid: 0 });
  assert.ok(
    h.stack.some((t) => t.t === "extra"),
    "a move after",
  );
  for (const c of [
    { kind: "rifles", system: s("1.0"), target: s("1.1"), defender: 1 },
    { kind: "abduct", card: 0 },
  ] as const) {
    const k = blank(3);
    leads(k, 0, "LEAD06");
    learns(k, 0, "L02");
    give(k, 0, "BC14");
    k.players[0].slots = ["weapon", "weapon", null, null, null, null];
    k.court[0].agents = [0, 1, 0];
    k.fresh[s("1.0")] = [1, 0, 0];
    k.fresh[s("1.1")] = [0, 1, 0];
    turn(k, 0, "aggression", 1);
    k.turn!.mode = "pivot";
    k.stack = [{ t: "act", seat: 0 }];
    k.rng = dice(5);
    assert.ok(kinds(k, 0, "battle").some((x) => isDeepStrictEqual(x, c)));
    k.apply(c);
    // rules FAQ on 5.2.2: a new action triggers "Copy or Pivot to battle" only if it contains a Battle (the user's ruling, 2026-12-16)
    assert.ok(!k.stack.some((t) => t.t === "extra" && t.allowed.includes("move")), `no move after ${c.kind}`);
  }

  const e = blank(3);
  leads(e, 0, "LEAD06");
  e.markers[0].box = "empath";
  e.players[0].slots = ["psionic", null, null, null, null, null];
  e.endChapter();
  assert.equal(e.players[0].power, 3);
});

test("Feastbringer: Charismatic influences before or after a Copy's secure; Generous gives a Guild card to declare", () => {
  const g = blank(3);
  leads(g, 0, "LEAD07");
  g.court[0].agents = [0, 1, 0];
  turn(g, 0, "aggression", 1);
  g.turn!.mode = "copy";
  g.stack = [{ t: "act", seat: 0 }];
  assert.ok(g.decision()!.options.some((c) => c.kind === "first" && c.action === "influence"));
  g.apply({ kind: "first", action: "influence" });
  g.apply({ kind: "influence", card: 0 });
  g.apply({ kind: "influence", card: 1 });
  assert.equal(g.stack.at(-1)!.t, "act", "a tie on card 0 and one agent on card 1, so one secure");

  const h = blank(3);
  leads(h, 0, "LEAD07");
  h.players[0].hand = [card("aggression", 3)];
  fleet(h);
  h.stack = [{ t: "lead" }];
  assert.ok(
    h.decision()!.options.every((c) => c.kind !== "lead" || !c.declare),
    "no Guild card to give",
  );
  give(h, 0, "BC05");
  h.players[1].power = 2;
  h.apply({ kind: "lead", card: card("aggression", 3), declare: "warlord" });
  h.decision();
  assert.deepEqual(ids(h.players[2]), ["BC05"], "to the Rival with the least Power");
});

test("Demagogue: Bold influences each Court card once on declaring; Paranoid secures Guild cards only with 2 agents", () => {
  const g = blank(3);
  leads(g, 0, "LEAD08");
  g.declare(0, "tycoon");
  assert.equal(g.decision()!.options.length, 1 + g.court.length);
  g.apply({ kind: "influence", card: 0 });
  assert.ok(!g.decision()!.options.some((c) => c.kind === "influence" && c.card === 0));
  g.apply({ kind: "stop" });
  turn(g, 0);
  const guild = g.court.findIndex((c) => c.card.kind === "guild");
  g.court[guild].agents = [1, 0, 0];
  assert.ok(!kinds(g, 0, "secure").some((c) => c.kind === "secure" && c.card === guild));
  g.court[guild].agents = [2, 0, 0];
  assert.ok(kinds(g, 0, "secure").some((c) => c.kind === "secure" && c.card === guild));
});

test("Tool-Priests: Summon builds a ship at a Rival city we control, once a turn", () => {
  const g = blank(3);
  learns(g, 0, "L01");
  const x = s("1.1");
  g.buildings[x][0] = { owner: 1, kind: "city", damaged: false };
  g.fresh[x] = [1, 0, 0];
  turn(g, 0, "construction");
  g.stack = [{ t: "act", seat: 0 }];
  const summon = { kind: "build", system: x, piece: "ship", summon: true } as const;
  assert.ok(kinds(g, 0, "build").some((c) => isDeepStrictEqual(c, summon)));
  g.apply(summon);
  assert.equal(g.fresh[x][0], 2);
  assert.ok(!kinds(g, 0, "build").some((c) => c.kind === "build" && c.summon));
});

test("Galactic Rifles: skirmish dice for fresh ships, hits on a defender next door", () => {
  const g = blank(3);
  learns(g, 0, "L02");
  g.fresh[s("1.1")] = [2, 0, 0];
  g.fresh[s("1.0")] = [0, 1, 0];
  turn(g, 0);
  g.stack = [{ t: "act", seat: 0 }];
  const rifles = { kind: "rifles", system: s("1.1"), target: s("1.0"), defender: 1 } as const;
  assert.ok(kinds(g, 0, "battle").some((c) => isDeepStrictEqual(c, rifles)));
  g.rng = dice(0, 0);
  g.apply(rifles);
  g.decision();
  assert.equal(g.ships(s("1.0"), 1), 0);
  assert.equal(g.players[0].trophies[1][SHIP], 1);
  assert.equal(g.fresh[s("1.1")][0], 2, "nothing hits back");

  const h = blank(3);
  learns(h, 0, "L02");
  leads(h, 1, "LEAD01");
  h.fresh[s("1.1")] = [1, 0, 0];
  h.buildings[s("1.2")][0] = { owner: 1, kind: "city", damaged: true };
  h.court[0].agents = [0, 1, 0];
  turn(h, 0);
  h.stack = [{ t: "act", seat: 0 }];
  h.rng = dice(0);
  h.apply({ kind: "rifles", system: s("1.1"), target: s("1.2"), defender: 1 });
  h.decision();
  assert.equal(h.players[0].trophies[1][AGENT], 1, "Beloved doesn't stop Fire Rifles' ransack");
});

test("Sprinter Drives: fresh ships that just moved may move once more, catapulting from a starport", () => {
  const g = blank(3);
  learns(g, 0, "L03");
  g.buildings[s("1.2")][0] = { owner: 0, kind: "starport", damaged: false };
  g.fresh[s("1.1")] = [2, 0, 0];
  g.damaged[s("1.1")] = [1, 0, 0];
  turn(g, 0, "mobilization");
  g.stack = [{ t: "act", seat: 0 }];
  g.apply({ kind: "move", from: s("1.1"), to: s("1.2"), fresh: 1, damaged: 1 });
  const d = g.decision()!;
  assert.deepEqual(d.options[0], { kind: "stop" });
  assert.ok(d.options.slice(1).every((c) => c.kind === "move" && c.from === s("1.2") && c.fresh === 1 && !c.damaged));
  g.apply({ kind: "move", from: s("1.2"), to: s("1.0"), fresh: 1, damaged: 0 });
  assert.equal(g.stack.at(-1)!.t, "catapult");
  g.apply({ kind: "stop" });
  assert.equal(g.stack.at(-1)!.t, "act", "only once");

  const h = blank(3);
  learns(h, 0, "L03");
  h.buildings[s("1.1")][0] = { owner: 0, kind: "starport", damaged: false };
  h.fresh[s("1.1")] = [2, 0, 0];
  turn(h, 0, "mobilization");
  h.stack = [{ t: "act", seat: 0 }];
  h.apply({ kind: "move", from: s("1.1"), to: s("1.0"), fresh: 2, damaged: 0 });
  h.apply({ kind: "move", from: s("1.0"), to: s("2.0"), fresh: 1, damaged: 0 });
  h.apply({ kind: "stop" });
  const from = new Set(h.decision()!.options.flatMap((c) => (c.kind === "move" ? [c.from] : [])));
  assert.deepEqual([...from], [s("1.0"), s("2.0")], "the ship dropped in a gate too");
});

test("Mirror Plating and Signal Breaker: an intercept added for assault dice, and one ignored by all-fresh attackers", () => {
  const g = blank(3);
  learns(g, 1, "L04");
  const x = s("1.1");
  g.fresh[x] = [2, 1, 0];
  turn(g, 0);
  g.stack = [{ t: "act", seat: 0 }];
  g.rng = dice(5);
  g.apply({ kind: "battle", system: x, defender: 1, assault: 1, skirmish: 0, raid: 0 });
  g.decision();
  assert.equal(g.damaged[x][0], 1, "intercepted");
  learns(g, 0, "L06");
  learns(g, 1);
  g.fresh[x] = [2, 2, 0];
  g.damaged[x] = [0, 0, 0];
  g.stack = [{ t: "act", seat: 0 }];
  g.rng = dice(0);
  g.apply({ kind: "battle", system: x, defender: 1, assault: 1, skirmish: 0, raid: 0 });
  g.decision();
  assert.equal(g.damaged[x][0], 0, "the rolled intercept ignored");
});

test("Hidden Harbors: ships build fresh, and no raid dice against a fresh starport", () => {
  const g = blank(3);
  learns(g, 1, "L05");
  const x = s("1.1");
  g.buildings[x][0] = { owner: 1, kind: "starport", damaged: false };
  g.fresh[x] = [2, 0, 0];
  turn(g, 1, "construction");
  g.stack = [{ t: "act", seat: 1 }];
  g.apply({ kind: "build", system: x, piece: "ship" });
  assert.equal(g.fresh[x][1], 1, "fresh, though seat 0 controls it");
  turn(g, 0);
  assert.ok(!kinds(g, 0, "battle").some((c) => c.kind === "battle" && c.raid));
});

test("Repair Drones: after attacking, a Loyal attacking ship is repaired", () => {
  const g = blank(3);
  learns(g, 0, "L07");
  const x = s("1.1");
  g.fresh[x] = [1, 1, 0];
  turn(g, 0);
  g.stack = [{ t: "act", seat: 0 }];
  g.rng = dice(2);
  g.apply({ kind: "battle", system: x, defender: 1, assault: 1, skirmish: 0, raid: 0 });
  g.decision();
  assert.deepEqual([g.fresh[x][0], g.damaged[x][0], g.damaged[x][1]], [1, 0, 1]);
});

test("a battle with no dice is offered only when something works after it", () => {
  // 7.7.1.3: "For each attacking ship, you may collect 1 assault, skirmish, or raid die." The user ruled 2026-12-28 when to offer none.
  const x = s("1.1");
  const start = (vaults = false) => {
    const g = vaults ? new Game({ players: 3, rng: mulberry32(1), vaults: true }) : blank(3);
    if (vaults) Object.assign(g, { fresh: blank(3).fresh, damaged: blank(3).damaged, buildings: blank(3).buildings });
    g.fresh[x] = [1, 1, 0];
    g.damaged[x] = [1, 1, 0];
    turn(g, 0);
    return g;
  };
  const none = (g: Game) => g.actions(0, ["battle"]).some((c) => c.kind === "battle" && c.assault + c.skirmish + c.raid === 0);
  assert.ok(!none(start()));

  const drones = start();
  learns(drones, 0, "L07");
  assert.ok(none(drones), "Repair Drones");
  leads(drones, 0, "LEAD05");
  assert.ok(!none(drones), "Committed collects 2 extra dice");
  const whole = start();
  learns(whole, 0, "L07");
  whole.damaged[x][0] = 0;
  assert.ok(!none(whole), "nothing to repair");

  for (const seat of [0, 1]) {
    const g = start();
    leads(g, seat, "LEAD16");
    assert.ok(!none(g), "Resilient repairs a ship for each starport it controls");
    const y = s("2.1");
    g.fresh[y] = seat ? [0, 1, 0] : [1, 0, 0];
    g.buildings[y] = [{ owner: seat, kind: "starport", damaged: false }];
    assert.ok(none(g), "Resilient, on either side");
  }

  const warrior = start();
  leads(warrior, 0, "LEAD06");
  assert.ok(!none(warrior), "Tactical needs a Copy or Pivot");
  warrior.turn!.mode = "pivot";
  assert.ok(none(warrior), "Tactical");
  warrior.stack = [
    { t: "act", seat: 0 },
    { t: "free", seat: 0, allowed: ["battle"], paired: true },
  ];
  assert.ok(!none(warrior), "Tactical moved first");

  for (const id of ["KC04", "KC10"]) {
    const g = start(true);
    assert.ok(!none(g));
    give(g, 0, id);
    assert.ok(none(g), id);
  }
});

test("a battle with no dice rolls none, harms nobody, and Repair Drones still work", () => {
  const g = blank(3);
  learns(g, 0, "L07");
  const x = s("1.1");
  g.fresh[x] = [1, 1, 0];
  g.damaged[x] = [1, 0, 0];
  turn(g, 0);
  g.stack = [{ t: "act", seat: 0 }];
  g.rng = () => assert.fail("no dice, so nothing hidden stops an undo");
  g.apply({ kind: "battle", system: x, defender: 1, assault: 0, skirmish: 0, raid: 0 });
  g.decision();
  assert.deepEqual([g.fresh[x], g.damaged[x], g.turn!.pips], [[2, 1, 0], [0, 0, 0], 2]);
});

test("Gate Ports: a starport on a gate, and Rivals moving in lose an agent", () => {
  const g = blank(3);
  learns(g, 0, "L08");
  const x = s("1.0");
  g.fresh[x] = [2, 0, 0];
  turn(g, 0, "construction");
  g.stack = [{ t: "act", seat: 0 }];
  g.apply({ kind: "build", system: x, piece: "starport" });
  assert.deepEqual(g.buildings[x], [{ owner: 0, kind: "starport", damaged: false }]);
  assert.ok(!kinds(g, 0, "build").some((c) => c.kind === "build" && c.system === x && c.piece !== "ship"), "1 per gate");
  learns(g, 0, "L08", "L11");
  assert.ok(
    kinds(g, 0, "build").some((c) => c.kind === "build" && c.system === x && c.piece === "city"),
    "a city beside it",
  );
  g.fresh[s("1.1")][1] = 1;
  g.hop(1, { kind: "move", from: s("1.1"), to: x, fresh: 1, damaged: 0 }, false, 0);
  assert.equal(g.players[0].captives[1], 1);
  g.hit(x, 0, "starport", 1);
  g.hit(x, 0, "damaged starport", 1);
  assert.deepEqual(g.buildings[x], [], "gone, not an empty slot");
});

test("Cloud Cities: a city past a planet's slots, for a resource of its type", () => {
  const g = blank(3);
  learns(g, 0, "L09");
  const x = s("1.2");
  g.buildings[x][0] = { owner: 1, kind: "city", damaged: false };
  g.fresh[x] = [1, 0, 0];
  turn(g, 0, "construction");
  g.stack = [{ t: "act", seat: 0 }];
  assert.ok(!kinds(g, 0, "build").some((c) => c.kind === "build" && c.cloud), "no fuel to pay");
  g.players[0].slots[0] = "fuel";
  g.supply.fuel--;
  g.apply({ kind: "build", system: x, piece: "city", cloud: true });
  assert.equal(g.buildings[x].length, 2);
  assert.equal(g.players[0].slots[0], null);
  assert.equal(g.players[0].cities, 4);
  assert.ok(!kinds(g, 0, "build").some((c) => c.kind === "build" && c.cloud), "1 per planet");
});

test("Living Structures: Nurture taxes a Loyal city; Prune swaps a city and a starport", () => {
  const g = blank(3);
  learns(g, 0, "L10");
  const x = s("1.1");
  g.buildings[x][0] = { owner: 0, kind: "city", damaged: false };
  g.players[0].cities = 4;
  turn(g, 0, "construction");
  g.stack = [{ t: "act", seat: 0 }];
  g.apply({ kind: "nurture", system: x, slot: 0 });
  assert.equal(g.players[0].slots[0], "weapon");
  assert.ok(!kinds(g, 0, "build").some((c) => c.kind === "nurture"), "taxed this turn");
  g.apply({ kind: "prune", system: x, slot: 0 });
  assert.equal(g.buildings[x][0]!.kind, "starport");
  assert.deepEqual([g.players[0].cities, g.players[0].starports], [5, 4]);
});

test("Gate Stations: a gate city taxes as any of its cluster's city types, and its loss Outrages them all", () => {
  const g = blank(3);
  learns(g, 0, "L11");
  const x = s("1.0");
  g.fresh[x] = [1, 0, 0];
  g.buildings[s("1.1")][0] = { owner: 1, kind: "city", damaged: false };
  g.buildings[s("1.3")][0] = { owner: 1, kind: "city", damaged: false };
  turn(g, 0, "construction");
  g.stack = [{ t: "act", seat: 0 }];
  g.apply({ kind: "build", system: x, piece: "city" });
  turn(g, 0, "administration");
  assert.deepEqual(
    kinds(g, 0, "tax").filter((c) => c.kind === "tax" && c.system === x),
    [
      { kind: "tax", system: x, slot: 0, as: "weapon" },
      { kind: "tax", system: x, slot: 0, as: "material" },
    ],
  );
  g.buildings[x][0]!.damaged = true;
  g.stack = [];
  g.hit(x, 0, "damaged city", 1);
  assert.deepEqual(g.players[1].outrage, ["weapon", "material"]);
  assert.equal(g.stack.filter((t) => t.t === "ransack").length, 1);

  const h = blank(3);
  learns(h, 0, "L11");
  const y = s("2.0");
  h.buildings[y] = [{ owner: 0, kind: "city", damaged: false }];
  turn(h, 0, "administration");
  assert.deepEqual(kinds(h, 0, "tax"), [{ kind: "tax", system: y, slot: 0 }], "no type, still taxed");
  h.stack = [{ t: "act", seat: 0 }];
  h.apply({ kind: "tax", system: y, slot: 0 });
  assert.deepEqual(h.players[0].slots, Array(6).fill(null));
});

test("Railgun Arrays: with Tactical's move to come, the re-pick may still be no dice", () => {
  const g = blank(3);
  const x = s("1.1");
  leads(g, 0, "LEAD06");
  learns(g, 1, "L12");
  g.fresh[x] = [2, 1, 0];
  turn(g, 0);
  g.turn!.mode = "pivot";
  g.stack = [{ t: "act", seat: 0 }];
  g.apply({ kind: "battle", system: x, defender: 1, assault: 0, skirmish: 0, raid: 0 });
  while (g.stack.at(-1)!.t !== "railgun") g.apply(g.decision()!.options[0]);
  assert.ok(g.options(g.stack.at(-1)!)!.some((c) => c.kind === "battle" && c.assault + c.skirmish + c.raid === 0));
});

test("Railgun Arrays: the attacker takes a hit before collecting dice", () => {
  const g = blank(3);
  learns(g, 1, "L12");
  const x = s("1.1");
  g.fresh[x] = [1, 1, 0];
  g.damaged[x] = [1, 0, 0];
  turn(g, 0);
  g.stack = [{ t: "act", seat: 0 }];
  g.apply({ kind: "battle", system: x, defender: 1, assault: 0, skirmish: 2, raid: 0 });
  g.apply({ kind: "hit", target: "damaged" });
  assert.equal(g.players[1].trophies[0][SHIP], 1);
  // 1 ship left collects 1 die
  const picks = g.options(g.stack.at(-1)!)!;
  assert.ok(picks.length > 0 && picks.every((c) => c.kind === "battle" && c.system === x && c.defender === 1 && c.assault + c.skirmish + c.raid === 1));
  g.rng = dice(3, 3);
  g.apply({ kind: "battle", system: x, defender: 1, assault: 0, skirmish: 1, raid: 0 });
  g.decision();
  assert.equal(g.fresh[x][1], 1, "no hits");
  assert.equal(g.rng(), 0.51, "1 die rolled");
});

test("Extra Lore: more lore cards laid out, and each player drafts that many and 1 leader", () => {
  // "Just add 1 extra lore card per player to the starting row, and keep choosing cards until each player has 1 leader card and 2 lore cards."
  for (const players of [2, 3, 4, 5])
    for (const lores of [2, 3, 4, 5]) {
      const g = new Game({ players, rng: mulberry32(players), first: 0, leaders: true, lores });
      assert.equal(g.leaders!.length, players + 1);
      assert.equal(g.lore.length, players * lores + 1);
      const order: number[] = [];
      for (let d = g.decision(); d?.options[0].kind === "draft" && !g.turn && g.stack.at(-1)!.t === "draft"; d = g.decision()) {
        order.push(d.seat);
        g.apply(d.options.at(-1)!);
      }
      const round = Array.from({ length: players }, (_, i) => players - 1 - i);
      assert.deepEqual(order, Array.from({ length: 1 + lores }, () => round).flat());
      for (const p of g.players) {
        assert.ok(p.leader);
        assert.equal(p.lore.length, lores);
      }
    }
});

test("a gain goes in the costliest empty slot, and setup's in the leftmost", () => {
  const g = blank(3);
  const p = g.players[0];
  Object.assign(p, { cities: 2, slots: ["fuel", null, "relic", null, null, null] });
  g.supply.weapon = g.supply.material = 2;
  turn(g, 0);
  g.gain(0, "weapon");
  g.gain(0, "material");
  assert.deepEqual(p.slots, ["fuel", null, "relic", "material", null, "weapon"]);
  g.turn = null;
  g.gain(0, "weapon");
  assert.equal(p.slots[1], "weapon");
});

test("Ancient Holdings: a seventh slot, filled last and raided for 4 keys", () => {
  const g = new Game({ players: 3, rng: mulberry32(1), leaders: true });
  g.lore = ["L13", ...g.lore.slice(1)];
  const d = g.decision()!;
  g.apply({ kind: "draft", card: "L13" });
  const p = g.players[d.seat];
  assert.equal(p.slots.length, 7);
  p.slots = ["fuel", "fuel", null, null, null, null, null];
  g.supply.fuel = 3;
  g.gain(d.seat, "relic");
  assert.equal(p.slots[6], "relic");
  assert.equal(g.empty(p), 0);
  assert.equal(RAID[6], 4);
});

test("Seeker Torpedoes: reroll an assault die for each fresh attacking ship", () => {
  const g = blank(3);
  learns(g, 0, "L14");
  const x = s("1.1");
  g.fresh[x] = [2, 0, 0];
  g.damaged[x] = [0, 2, 0];
  turn(g, 0);
  g.stack = [{ t: "act", seat: 0 }];
  g.rng = dice(5, 5, 5);
  g.apply({ kind: "battle", system: x, defender: 1, assault: 2, skirmish: 0, raid: 0 });
  const options = g.decision()!.options;
  assert.equal(options.length, 3, "none, 1 or 2 blanks");
  g.rng = dice(4, 4);
  g.apply({ kind: "torpedo", dice: [0, 0, 0, 0, 0, 2] });
  assert.equal(g.battle!.roll.hit, 4);
});

test("LEAD09 Archivist: Learned keeps 2 of 5 lore drawn after setup; Academic scores Tycoon as second place", () => {
  // "After setup, gain 2 extra lore cards—draw 5 lore, keep 2, and scrap the other 3"
  const g = new Game({ players: 3, rng: mulberry32(1), first: 0, setup: SETUPS.find((x) => x.seats.length === 3)!, leaders: true });
  g.leaders = ["LEAD09", ...g.leaders!.slice(1)];
  for (let d = g.decision(); d?.options[0].kind === "draft" && g.stack.at(-1)!.t !== "learned"; d = g.decision()) {
    const archivist = d.options.find((c) => c.kind === "draft" && c.card === "LEAD09");
    g.apply(archivist ?? d.options.find((c) => c.kind === "draft" && c.card.startsWith("L") && !c.card.startsWith("LEAD")) ?? d.options[0]);
  }
  const seat = g.players.findIndex((p) => p.leader === "LEAD09");
  const d = g.decision()!;
  assert.equal(d.seat, seat);
  assert.equal(d.options.length, 5);
  const held = new Set([...g.lore, ...g.players.flatMap((p) => p.lore)]);
  assert.ok(
    d.options.every((c) => c.kind === "draft" && !held.has(c.card)),
    "from the lore not laid out or drafted",
  );
  g.apply(d.options[0]);
  assert.equal(g.decision()!.options.length, 4);
  g.apply(g.decision()!.options[0]);
  assert.equal(g.players[seat].lore.length, 3);
  assert.notEqual(g.decision()?.options[0].kind, "draft");
  census(g);

  // "When you're scoring Tycoon, gain no Power for second place, and gain Power for second place if you get first place."
  const h = blank(3);
  leads(h, 0, "LEAD09");
  h.markers[0].box = "tycoon";
  h.players[0].slots = ["fuel", "fuel", null, null, null, null];
  h.players[1].slots = ["fuel", null, null, null, null, null];
  h.endChapter();
  assert.deepEqual(
    h.players.map((p) => p.power),
    [3, 3, 0],
  );
});

test("LEAD10 Overseer: Ruthless hits the taxed city or the building starport to act again, once a turn; Hated scraps 2 ships and 3 agents", () => {
  // "Once per turn, when you tax any city or build a ship at a starport, you may hit the building to take that action again with it."
  const g = blank(3);
  leads(g, 0, "LEAD10");
  const x = s("1.1");
  g.buildings[x][0] = { owner: 0, kind: "city", damaged: false };
  g.players[0].cities = 3;
  turn(g, 0, "administration");
  g.stack = [{ t: "act", seat: 0 }];
  g.apply({ kind: "tax", system: x, slot: 0 });
  assert.deepEqual(g.decision()!.options, [{ kind: "stop" }, { kind: "tax", system: x, slot: 0 }]);
  g.apply({ kind: "tax", system: x, slot: 0 });
  assert.deepEqual([g.buildings[x][0]!.damaged, g.players[0].slots.filter(Boolean)], [true, ["weapon", "weapon"]]);
  const y = s("1.2");
  g.buildings[y][0] = { owner: 0, kind: "city", damaged: false };
  g.apply({ kind: "tax", system: y, slot: 0 });
  assert.ok(!g.stack.some((t) => t.t === "ruthless"), "once per turn");

  // "If you destroy a Loyal city, you Provoke Outrage."
  g.players[0].slots = Array(6).fill(null);
  turn(g, 0, "administration");
  g.stack = [{ t: "act", seat: 0 }];
  g.apply({ kind: "tax", system: x, slot: 0 });
  g.apply({ kind: "tax", system: x, slot: 0 });
  assert.deepEqual([g.buildings[x][0], g.players[0].outrage, g.players[0].cities], [null, ["weapon"], 4]);

  // "or build a ship at a starport"
  g.buildings[y][0] = { owner: 0, kind: "starport", damaged: false };
  turn(g, 0, "construction");
  g.stack = [{ t: "act", seat: 0 }];
  g.apply({ kind: "build", system: y, piece: "ship" });
  assert.deepEqual(g.decision()!.options, [{ kind: "stop" }, { kind: "build", system: y, piece: "ship" }]);
  g.apply({ kind: "build", system: y, piece: "ship" });
  assert.deepEqual([g.fresh[y][0], g.buildings[y][0]!.damaged], [2, true]);
  // the hit destroys a damaged starport, and the build again still places its ship: "take that action again with it" (the user's ruling of 2026-12-31)
  turn(g, 0, "construction");
  g.stack = [{ t: "act", seat: 0 }];
  g.apply({ kind: "build", system: y, piece: "ship" });
  g.apply({ kind: "build", system: y, piece: "ship" });
  assert.deepEqual([g.fresh[y][0], g.buildings[y][0]], [4, null]);

  // "(If you destroy a Rival city, Provoke Outrage and Ransack the Court.)"
  g.buildings[x][0] = { owner: 1, kind: "city", damaged: true };
  g.fresh[x][0] = 1;
  g.players[0].slots = Array(6).fill(null);
  turn(g, 0, "administration");
  g.stack = [{ t: "act", seat: 0 }];
  g.apply({ kind: "tax", system: x, slot: 0 });
  g.apply({ kind: "tax", system: x, slot: 0 });
  // rule 7.1.1.3: "If you tax a Rival city, you also capture 1 agent of that Rival from their supply, even if you didn't gain the resource."
  assert.deepEqual([g.buildings[x][0], g.players[0].trophies[1][CITY]], [null, 1]);
  assert.ok(g.stack.some((t) => t.t === "ransack"));
  g.decision();
  assert.equal(g.players[0].captives[1], 2, "a Captive from each tax, the second of the destroyed city");

  // "In setup, scrap 2 Loyal ships and 3 Loyal agents."
  const h = blank(3);
  leads(h, 0, "LEAD10");
  h.deploy();
  const map = h.fresh.reduce((x, r) => x + r[0], 0);
  assert.deepEqual([h.players[0].ships + map, h.players[0].agents], [13, 7]);
});

test("LEAD11 Corsair: Tricky rerolls raid dice up to the types of resource held; Wary collects no more assault than skirmish dice", () => {
  const g = blank(3);
  leads(g, 0, "LEAD11");
  const x = s("1.1");
  g.fresh[x] = [4, 1, 0];
  g.buildings[x][0] = { owner: 1, kind: "city", damaged: false };
  turn(g, 0);
  // "you cannot collect more assault dice than skirmish dice"
  const battles = kinds(g, 0, "battle");
  assert.ok(battles.length && battles.every((c) => c.kind === "battle" && c.assault <= c.skirmish));
  assert.ok(battles.some((c) => c.kind === "battle" && c.assault === 2 && c.skirmish === 2));
  // "you may reroll raid dice up to the number of different resources you have"
  g.players[0].slots = ["relic", "fuel", "fuel", null, null, null];
  g.stack = [{ t: "act", seat: 0 }];
  g.rng = dice(5, 5, 5);
  g.apply({ kind: "battle", system: x, defender: 1, assault: 0, skirmish: 0, raid: 3 });
  const d = g.decision()!;
  assert.ok(d.options.every((c) => c.kind === "torpedo" && c.raid && c.dice.reduce((a, b) => a + b, 0) <= 2));
  assert.equal(d.options.length, 3, "none, 1 or 2 of the 3 intercepts");
  g.rng = dice(4, 4);
  g.apply({ kind: "torpedo", dice: [0, 0, 0, 0, 0, 2], raid: true });
  assert.deepEqual([g.battle!.roll.intercept, g.battle!.roll.key, g.battle!.roll.building], [1, 2, 2]);
});

test("LEAD12 Noble: Connected secures the Court deck's top card on a new declaration; Influential influences twice on a Copy; Proud scores only first place", () => {
  // "When you declare an ambition that's not declared, draw and secure the top card of the Court deck."
  const g = blank(3);
  leads(g, 0, "LEAD12");
  g.courtDeck = [court("BC09"), ...g.courtDeck.filter((c) => c.id !== "BC09" && c.id !== "BC24")];
  g.declare(0, "tycoon");
  assert.deepEqual(ids(g.players[0]), ["BC09"]);
  g.courtDeck.unshift(court("BC24"));
  g.declare(0, "tycoon");
  assert.deepEqual(ids(g.players[0]), ["BC09"], "Tycoon was declared already");

  // "When you Copy or Pivot to influence, you may influence twice."
  turn(g, 0, "administration", 1);
  g.turn!.mode = "copy";
  g.stack = [{ t: "act", seat: 0 }];
  g.apply({ kind: "influence", card: 0 });
  assert.ok(g.decision()!.options.some((c) => c.kind === "influence"));
  g.apply({ kind: "influence", card: 1 });
  assert.equal(g.players[0].agents, 8);
  assert.ok(!(g.decision()?.options ?? []).some((c) => c.kind === "influence"));

  // "When scoring, you only gain Power if you get first place (not tied)."
  const h = blank(3);
  leads(h, 1, "LEAD12");
  h.markers[0].box = "tycoon";
  h.players[0].slots = ["fuel", "fuel", null, null, null, null];
  h.players[1].slots = ["fuel", null, null, null, null, null];
  h.endChapter();
  assert.deepEqual(
    h.players.map((p) => p.power),
    [5, 0, 0],
  );
});

test("LEAD13 Anarchist: Inspiring taxes Rival cities and empty slots where it has ships; Principled taxes no Loyal city; Decentralized scraps 2 cities", () => {
  const g = blank(3);
  leads(g, 0, "LEAD13");
  learns(g, 0, "L10");
  const x = s("1.1");
  g.buildings[x][0] = { owner: 1, kind: "city", damaged: false };
  g.fresh[x] = [1, 3, 0];
  const y = s("1.2");
  g.buildings[y][0] = { owner: 0, kind: "city", damaged: false };
  g.fresh[y] = [1, 0, 0];
  turn(g, 0, "administration");
  // "In systems with Loyal ships, you may tax Rival cities ignoring control, and you may tax empty building slots like Loyal cities."
  // "You cannot tax Loyal cities."
  assert.deepEqual(kinds(g, 0, "tax"), [
    { kind: "tax", system: x, slot: 0 },
    { kind: "tax", system: x, slot: 1 },
  ]);
  assert.ok(!kinds(g, 0, "build").some((c) => c.kind === "nurture"), "Nurture taxes a Loyal city");
  g.stack = [{ t: "act", seat: 0 }];
  g.apply({ kind: "tax", system: x, slot: 1 });
  assert.deepEqual([g.players[0].slots[0], g.players[0].captives], ["weapon", [0, 0, 0]], "like a Loyal city: no Captive");
  g.apply({ kind: "tax", system: x, slot: 0 });
  assert.deepEqual(g.players[0].captives, [0, 1, 0]);

  // "In setup, scrap your 2 leftmost cities from your player board."
  const h = blank(3);
  leads(h, 0, "LEAD13");
  h.deploy();
  assert.deepEqual([h.players[0].cities, h.open(h.players[0])], [3, 4]);
});

test("LEAD14 Shaper: Mythic sets a taxed planet's type once; Ancient catapults from gates, not starports", () => {
  // "After you tax a city, you may place 1 resource you have over the planet's resource icon."
  const g = blank(3);
  leads(g, 0, "LEAD14");
  const x = s("1.1");
  g.buildings[x][0] = { owner: 0, kind: "city", damaged: false };
  g.players[0].cities = 4;
  g.players[0].slots = ["relic", null, null, null, null, null];
  g.supply.relic = 4;
  turn(g, 0, "administration");
  g.stack = [{ t: "act", seat: 0 }];
  g.apply({ kind: "tax", system: x, slot: 0 });
  // 9.2.1: "At this time, you may rearrange", before "After you tax a city"
  settle(g);
  assert.deepEqual(g.decision()!.options, [{ kind: "stop" }, { kind: "mythic", resource: "weapon" }, { kind: "mythic", resource: "relic" }]);
  g.apply({ kind: "mythic", resource: "relic" });
  assert.deepEqual([g.mythic![x], g.players[0].slots.slice(0, 2), g.planet(x)], ["relic", [null, "weapon"], "relic"]);
  census(g);
  // "its planet type cannot be changed again with Mythic"
  turn(g, 0, "administration");
  g.stack = [{ t: "act", seat: 0 }];
  g.apply({ kind: "tax", system: x, slot: 0 });
  assert.ok(!g.stack.some((t) => t.t === "mythic"));
  assert.ok(g.players[0].slots.includes("relic"));
  // "you may place 1 resource you have", and "Yes, you can use resources from a Cartel card for Mythic": no source comes first
  const h = blank(3);
  leads(h, 0, "LEAD14");
  give(h, 0, "BC06");
  h.buildings[x][0] = { owner: 0, kind: "city", damaged: false };
  h.players[0].cities = 4;
  h.players[0].slots = ["fuel", null, null, null, null, null];
  h.supply.fuel = 3;
  turn(h, 0, "administration");
  h.stack = [{ t: "act", seat: 0 }];
  h.apply({ kind: "tax", system: x, slot: 0 });
  settle(h);
  assert.deepEqual(h.decision()!.options, [{ kind: "stop" }, { kind: "mythic", resource: "fuel" }, { kind: "mythic", resource: "fuel", cartel: true }, { kind: "mythic", resource: "weapon" }]);
  h.apply({ kind: "mythic", resource: "fuel", cartel: true });
  assert.deepEqual([h.players[0].slots[0], h.supply.fuel, h.planet(x)], ["fuel", 2, "fuel"]);

  // "You cannot Catapult move from starports, but you can Catapult move from gates."
  const y = s("1.2");
  g.buildings[y][0] = { owner: 0, kind: "starport", damaged: false };
  assert.deepEqual([g.catapults(0, y), g.catapults(0, s("1.0"))], [false, true]);
});

test("LEAD15 Agitator: Firebrand gains a Weapon on a Copy's tax; Irregular deals a hit per Weapon to an intercepted attacker, then discards one", () => {
  // "When you Copy or Pivot in order to tax, you gain 1 Weapon along with the taxed resource."
  const g = blank(3);
  leads(g, 0, "LEAD15");
  const x = s("1.2");
  g.buildings[x][0] = { owner: 0, kind: "city", damaged: false };
  turn(g, 0, "administration", 1);
  g.turn!.mode = "pivot";
  g.stack = [{ t: "act", seat: 0 }];
  g.apply({ kind: "tax", system: x, slot: 0 });
  assert.deepEqual(g.players[0].slots.slice(0, 2), [TYPE[x], "weapon"]);

  // "they do not take hits from fresh defending ships. Instead, they take 1 hit per Weapon icon you have from cards and resources, then you discard 1 Weapon resource you have."
  const h = blank(3);
  leads(h, 1, "LEAD15");
  const y = s("1.1");
  h.fresh[y] = [3, 4, 0];
  h.players[1].slots = ["weapon", "weapon", null, null, null, null];
  turn(h, 0);
  h.stack = [{ t: "act", seat: 0 }];
  h.rng = dice(0);
  h.apply({ kind: "battle", system: y, defender: 1, assault: 1, skirmish: 0, raid: 0 });
  for (let d = h.decision(); d && h.battle; d = h.decision()) h.apply(d.options.find((c) => c.kind === "hit") ?? d.options[0]);
  assert.deepEqual([h.fresh[y][0] + h.damaged[y][0], h.damaged[y][0], h.players[1].slots.slice(0, 2), h.supply.weapon], [3, 2, [null, "weapon"], 6], "2 hits for 2 Weapons, not 4 for fresh ships");
});

test("LEAD16 Quartermaster: Resilient repairs a ship per starport it controls after any battle with it; Greedy starts Outraged on Material", () => {
  // "After any battle with you, repair 1 Loyal ship in the battle system per starport on the map you control. (Even Rival ones!)"
  const g = blank(3);
  leads(g, 1, "LEAD16");
  const x = s("1.1");
  const y = s("1.2");
  g.fresh[x] = [1, 1, 0];
  g.damaged[x] = [0, 3, 0];
  g.fresh[y] = [0, 1, 0];
  g.buildings[y][0] = { owner: 2, kind: "starport", damaged: false };
  g.buildings[s("2.1")][0] = { owner: 1, kind: "starport", damaged: false };
  turn(g, 0);
  g.stack = [{ t: "act", seat: 0 }];
  g.rng = dice(5);
  g.apply({ kind: "battle", system: x, defender: 1, assault: 0, skirmish: 1, raid: 0 });
  g.decision();
  assert.equal(g.battle, null);
  assert.deepEqual([g.fresh[x][1], g.damaged[x][1]], [2, 2], "its own starport is uncontrolled, the Rival's controlled");

  // "In setup, place an agent on your Material Outrage slot."
  const h = blank(3);
  leads(h, 0, "LEAD16");
  h.deploy();
  assert.deepEqual([h.players[0].outrage, h.players[0].agents], [["material"], 9]);
});

test("L15 Predictive Sensors: the defender moves fresh ships in from adjacent systems before the attacker collects dice", () => {
  // "When defending in battle, before the attacker collects dice, you may move any number of fresh Loyal ships from systems adjacent to the battle system into it."
  const g = blank(3);
  learns(g, 1, "L15");
  const x = s("1.1");
  const [y, z] = g.adj[x];
  g.fresh[x] = [3, 1, 0];
  g.fresh[y] = [0, 2, 0];
  g.damaged[y] = [0, 1, 0];
  g.fresh[z] = [0, 1, 0];
  turn(g, 0);
  g.stack = [{ t: "act", seat: 0 }];
  g.apply({ kind: "battle", system: x, defender: 1, assault: 0, skirmish: 3, raid: 0 });
  const d = g.decision()!;
  assert.equal(d.seat, 1);
  assert.ok(d.options.slice(1).every((c) => c.kind === "move" && c.to === x && !c.damaged));
  assert.ok(d.options.some((c) => c.kind === "move" && c.from === y && c.fresh === 2));
  g.apply(d.options.find((c) => c.kind === "move" && c.from === y && c.fresh === 2)!);
  assert.ok(!g.decision()!.options.some((c) => c.kind === "move" && c.from === y), "one move from each system");
  g.rng = dice(3, 3, 3, 5);
  g.apply({ kind: "stop" });
  assert.equal(g.fresh[x][1], 3);
  // "before the attacker collects dice": the attacker picks its dice now (rule 7.7.1.3)
  assert.equal(g.decision()!.seat, 0);
  g.apply({ kind: "battle", system: x, defender: 1, assault: 0, skirmish: 3, raid: 0 });
  g.decision();
  assert.equal(g.rng(), 5 / 6 + 0.01, "then the attacker rolls its 3 dice");

  // Rule 22.1.2: "the player taking their turn chooses their order." Railgun Arrays' "before the attacker collects dice, they must take 1 hit if any Loyal defending ships are fresh" comes first, since the attacker never gains by waiting for the moved ships.
  const h = blank(3);
  learns(h, 1, "L12", "L15");
  h.damaged[x] = [0, 1, 0];
  h.fresh[x] = [2, 0, 0];
  h.fresh[y] = [0, 1, 0];
  turn(h, 0);
  h.stack = [{ t: "act", seat: 0 }];
  h.apply({ kind: "battle", system: x, defender: 1, assault: 0, skirmish: 2, raid: 0 });
  const e = h.decision()!;
  assert.equal(e.seat, 1);
  h.apply(e.options.find((c) => c.kind === "move")!);
  assert.equal(h.decision()!.seat, 0);
  h.rng = dice(0, 0);
  h.apply({ kind: "battle", system: x, defender: 1, assault: 0, skirmish: 2, raid: 0 });
  h.decision();
  assert.deepEqual([h.fresh[x][0], h.damaged[x][0]], [2, 0], "no hit: no defending ship was fresh before the move");

  // L03 Sprinter Drives: "When you move fresh Loyal ships but not with Sprinter Drives, you may move any of them one more time."
  const k = blank(3);
  learns(k, 1, "L03", "L15");
  k.fresh[x] = [2, 0, 0];
  k.fresh[y] = [0, 1, 0];
  turn(k, 0);
  k.stack = [{ t: "act", seat: 0 }];
  k.apply({ kind: "battle", system: x, defender: 1, assault: 0, skirmish: 2, raid: 0 });
  k.apply(k.decision()!.options.find((c) => c.kind === "move")!);
  const m = k.decision()!;
  assert.ok(m.options[0].kind === "stop" && m.options.slice(1).every((c) => c.kind === "move" && c.from === x && c.fresh === 1), "the ship Sensors moved in moves again");
});

test("L16 Force Beams: Guide moves any ships between a fresh Loyal starport's system and an adjacent one", () => {
  // "Move any number of any ships (even if not Loyal) from a system with a fresh Loyal starport to an adjacent system, or vice versa"
  const g = blank(3);
  learns(g, 0, "L16");
  const x = s("1.1");
  const y = g.adj[x][0];
  g.buildings[x][0] = { owner: 0, kind: "starport", damaged: false };
  g.fresh[x] = [0, 2, 0];
  g.damaged[x] = [0, 1, 0];
  g.fresh[y] = [1, 0, 1];
  turn(g, 0, "mobilization");
  const guides = kinds(g, 0, "move").filter((c) => c.kind === "guide");
  assert.ok(guides.some((c) => c.kind === "guide" && c.from === x && c.to === y));
  assert.ok(
    guides.some((c) => c.kind === "guide" && c.from === y && c.to === x),
    "or vice versa",
  );
  g.stack = [{ t: "act", seat: 0 }];
  g.apply({ kind: "guide", from: x, to: y });
  assert.equal(g.decision()!.options.length, 3 * 2, "0 to 2 fresh and 0 to 1 damaged of seat 2's");
  g.apply({ kind: "guide", from: x, to: y, owner: 1, fresh: 1, damaged: 1 });
  assert.deepEqual([g.fresh[x][1], g.fresh[y][1], g.damaged[y][1]], [1, 1, 1]);
  g.decision();
  assert.ok(!g.stack.some((t) => t.t === "guide"), "nobody else has ships to guide");
  g.buildings[x][0]!.damaged = true;
  assert.ok(!kinds(g, 0, "move").some((c) => c.kind === "guide"), "a fresh starport");
});

test("L17 Raider Exosuits: up to 1 raid die against a defender with no buildings there", () => {
  // "if there are no defending buildings, you may collect up to 1 raid die"
  const g = blank(3);
  learns(g, 0, "L17");
  const x = s("1.1");
  g.fresh[x] = [3, 1, 0];
  g.buildings[s("2.1")][0] = { owner: 1, kind: "city", damaged: false };
  turn(g, 0);
  assert.equal(Math.max(...kinds(g, 0, "battle").map((c) => (c.kind === "battle" ? c.raid : 0))), 1);
  learns(g, 0);
  assert.equal(Math.max(...kinds(g, 0, "battle").map((c) => (c.kind === "battle" ? c.raid : 0))), 0);
});

test("L18 Survival Overrides: Martyr destroys a fresh Loyal ship to destroy a ship that isn't Loyal there, as a Trophy", () => {
  // "Destroy 1 fresh Loyal ship on the map to destroy 1 ship that is not Loyal in its system, taking it as a Trophy."
  const g = blank(3);
  learns(g, 0, "L18");
  const x = s("1.1");
  g.fresh[x] = [1, 1, 0];
  g.damaged[x] = [1, 1, 0];
  g.players[0].ships = 13;
  g.players[1].ships = 13;
  turn(g, 0, "mobilization");
  assert.deepEqual(
    kinds(g, 0, "move").filter((c) => c.kind === "martyr"),
    [
      { kind: "martyr", system: x },
      { kind: "martyr", system: x, owner: 1 },
      { kind: "martyr", system: x, owner: 1, damaged: true },
    ],
  );
  g.stack = [{ t: "act", seat: 0 }];
  g.apply({ kind: "martyr", system: x, owner: 1, damaged: true });
  assert.deepEqual([g.fresh[x][0], g.damaged[x][1], g.players[0].trophies[1][SHIP], g.players[1].trophies[0][SHIP]], [0, 0, 1, 0]);
  census(g);
});

test("L19 Empath's Vision: while Empath is declared, reroll any of each kind of die once; discard it to clear Psionic Outrage", () => {
  // "While Empath is declared, if you roll any dice (even outside battle), you may reroll any number of them once."
  const g = blank(3);
  learns(g, 0, "L19");
  g.markers[0].box = "empath";
  const x = s("1.1");
  g.fresh[x] = [3, 1, 0];
  g.buildings[x][0] = { owner: 1, kind: "city", damaged: false };
  turn(g, 0);
  g.stack = [{ t: "act", seat: 0 }];
  g.rng = dice(5, 3, 5);
  g.apply({ kind: "battle", system: x, defender: 1, assault: 1, skirmish: 1, raid: 1 });
  assert.deepEqual(g.decision()!.options.at(-1), { kind: "torpedo", dice: [0, 0, 0, 0, 0, 1] });
  // "you may reroll any number of them once": one reroll of the whole roll, chosen before any die changes
  const before = { ...g.battle!.roll };
  g.apply({ kind: "torpedo", dice: [0, 0, 0, 0, 0, 1] });
  assert.deepEqual(g.decision()!.options.at(-1), { kind: "reroll", hits: 0, blanks: 1 });
  g.apply({ kind: "reroll", hits: 0, blanks: 1 });
  assert.deepEqual(g.decision()!.options.at(-1), { kind: "torpedo", dice: [0, 0, 0, 0, 0, 1], raid: true });
  assert.deepEqual(g.battle!.roll, before, "no die is rerolled before every kind is chosen");
  g.rng = dice(4, 0, 4);
  g.apply({ kind: "torpedo", dice: [0, 0, 0, 0, 0, 1], raid: true });
  g.auto(g.stack.at(-1)!);
  assert.deepEqual([g.battle!.roll.hit, g.battle!.roll.intercept, g.battle!.roll.key], [3, 0, 1]);

  // "Prelude: You may discard this to clear your Psionic Outrage."
  const h = blank(3);
  learns(h, 0, "L19");
  h.players[0].outrage = ["psionic", "fuel"];
  h.players[0].agents = 8;
  prelude(h, 0);
  h.apply({ kind: "prelude", card: "L19", clear: true });
  assert.deepEqual([h.players[0].lore, h.players[0].outrage, h.players[0].agents], [[], ["fuel"], 9]);
});

test("L20 Empath's Bond: while Empath is declared, tax any city, build at and Catapult from any starport, like they are Loyal", () => {
  // "you may tax any cities, and build ships and Catapult move with any starports, like they are Loyal. (Don't take Captives. Build ships damaged in systems controlled by anyone else.)"
  const g = blank(3);
  learns(g, 0, "L20");
  const x = s("1.1");
  g.buildings[x][0] = { owner: 1, kind: "city", damaged: false };
  g.buildings[x][1] = { owner: 2, kind: "starport", damaged: false };
  g.fresh[x] = [0, 1, 0];
  turn(g, 0, "administration");
  assert.deepEqual(kinds(g, 0, "tax"), []);
  assert.ok(!g.catapults(0, x));
  g.markers[0].box = "empath";
  assert.deepEqual(kinds(g, 0, "tax"), [{ kind: "tax", system: x, slot: 0, loyal: true }]);
  assert.ok(g.catapults(0, x));
  g.stack = [{ t: "act", seat: 0 }];
  g.apply({ kind: "tax", system: x, slot: 0, loyal: true });
  assert.deepEqual([g.players[0].slots[0], g.players[0].captives], ["weapon", [0, 0, 0]]);
  turn(g, 0, "construction");
  assert.ok(kinds(g, 0, "build").some((c) => isDeepStrictEqual(c, { kind: "build", system: x, piece: "ship" })));
  g.stack = [{ t: "act", seat: 0 }];
  g.apply({ kind: "build", system: x, piece: "ship" });
  assert.deepEqual([g.fresh[x][0], g.damaged[x][0]], [0, 1]);
});

test("L21 Keeper's Trust: while Keeper is declared, Rivals can't steal resources they have already", () => {
  // "Rivals cannot steal resources from you that are the same as resources they have already."
  const g = blank(3);
  learns(g, 1, "L21");
  const x = s("1.1");
  g.fresh[x] = [1, 0, 0];
  g.players[0].slots = ["relic", null, null, null, null, null];
  g.players[1].slots = ["relic", "fuel", null, null, null, null];
  g.battle = { attacker: 0, defender: 1, system: x, roll: { self: 0, intercept: 0, hit: 0, building: 0, key: 0 }, razed: [], fresh: true, assaults: 0, assault: null };
  g.stack = [{ t: "raid", keys: 4 }];
  const steals = () => g.decision()!.options.filter((c) => c.kind === "steal");
  assert.equal(steals().length, 2);
  g.markers[0].box = "keeper";
  assert.deepEqual(steals(), [{ kind: "steal", from: 1, slot: 1 }]);
});

test("L22 Keeper's Solidarity: while Keeper is declared, Rivals can't steal Guild cards of a suit you hold resources of", () => {
  // "Rivals cannot steal Guild cards from you while you have any resources of the same type."
  const g = blank(3);
  learns(g, 1, "L22");
  give(g, 1, "BC24");
  const x = s("1.1");
  g.fresh[x] = [1, 0, 0];
  g.players[1].slots = ["relic", null, null, null, null, null];
  g.markers[0].box = "keeper";
  g.battle = { attacker: 0, defender: 1, system: x, roll: { self: 0, intercept: 0, hit: 0, building: 0, key: 0 }, razed: [], fresh: true, assaults: 0, assault: null };
  g.stack = [{ t: "raid", keys: 3 }];
  assert.ok(!g.decision()!.options.some((c) => c.kind === "take"));
  g.players[1].slots[0] = "fuel";
  assert.ok(g.decision()!.options.some((c) => c.kind === "take"));
});

test("L23 Warlord's Cruelty: while Warlord is declared, tax a city taxed this turn; discard it to clear Weapon Outrage", () => {
  // "you may tax cities that you already taxed this turn"
  const g = blank(3);
  learns(g, 0, "L23");
  const x = s("1.2");
  g.buildings[x][0] = { owner: 0, kind: "city", damaged: false };
  turn(g, 0, "administration");
  g.turn!.taxed = [`${x}.0`];
  assert.deepEqual(kinds(g, 0, "tax"), []);
  g.markers[0].box = "warlord";
  assert.deepEqual(kinds(g, 0, "tax"), [{ kind: "tax", system: x, slot: 0 }]);
  // "Prelude: You may discard this to clear your Weapon Outrage."
  g.players[0].outrage = ["weapon"];
  g.players[0].agents = 9;
  prelude(g, 0);
  assert.ok(g.decision()!.options.some((c) => isDeepStrictEqual(c, { kind: "prelude", card: "L23", clear: true })));
  g.apply({ kind: "prelude", card: "L23", clear: true });
  assert.deepEqual([g.players[0].lore, g.players[0].outrage, g.players[0].agents], [[], [], 10]);
});

test("L24 Warlord's Terror: while Warlord is declared, spend a Trophy in the Prelude to influence", () => {
  // "you may spend Trophies in your Prelude, returning them, to influence once for each"
  const g = blank(3);
  learns(g, 0, "L24");
  g.players[0].trophies[1][SHIP] = 2;
  g.players[1].ships = 13;
  prelude(g, 0);
  assert.deepEqual(g.preludes(0), []);
  g.markers[0].box = "warlord";
  assert.deepEqual(
    g.decision()!.options.filter((c) => c.kind === "prelude"),
    [{ kind: "prelude", card: "L24", target: 1, slot: SHIP }],
  );
  g.apply({ kind: "prelude", card: "L24", target: 1, slot: SHIP });
  g.apply({ kind: "influence", card: 0 });
  assert.deepEqual([g.players[0].trophies[1][SHIP], g.players[1].ships, g.court[0].agents[0], g.players[0].lore], [1, 14, 1, ["L24"]]);
  census(g);
});

test("L25 Tyrant's Ego: while Tyrant is declared, spend a Captive in the Prelude to secure; discard it to clear Weapon Outrage", () => {
  // "you may spend Captives in your Prelude, returning them, to secure once for each"
  const g = blank(3);
  learns(g, 0, "L25");
  g.players[0].captives = [0, 1, 0];
  g.players[1].agents = 9;
  g.court[0].agents = [1, 0, 0];
  g.players[0].agents = 9;
  g.markers[0].box = "tyrant";
  prelude(g, 0);
  assert.ok(g.decision()!.options.some((c) => isDeepStrictEqual(c, { kind: "prelude", card: "L25", target: 1 })));
  const id = g.court[0].card.id;
  g.apply({ kind: "prelude", card: "L25", target: 1 });
  g.apply({ kind: "secure", card: 0 });
  assert.deepEqual([g.players[0].captives[1], g.players[1].agents], [0, 10]);
  assert.ok(!g.court.some((c) => c.card.id === id), "secured");
});

test("L26 Tyrant's Authority: while Tyrant is declared, Annex replaces a building we control with a Loyal one", () => {
  // "replace any city or starport you control with a Loyal city or starport, respectively. (Cities return to player boards.)"
  const g = blank(3);
  learns(g, 0, "L26");
  const x = s("1.1");
  g.buildings[x][0] = { owner: 1, kind: "city", damaged: true };
  g.buildings[x][1] = { owner: 2, kind: "starport", damaged: false };
  g.fresh[x] = [1, 0, 0];
  g.players[0].ships = 14;
  g.players[1].cities = 4;
  g.players[2].starports = 4;
  turn(g, 0, "construction");
  assert.ok(!kinds(g, 0, "build").some((c) => c.kind === "annex"));
  g.markers[0].box = "tyrant";
  assert.deepEqual(
    kinds(g, 0, "build").filter((c) => c.kind === "annex"),
    [
      { kind: "annex", system: x, slot: 0 },
      { kind: "annex", system: x, slot: 1 },
    ],
  );
  g.stack = [{ t: "act", seat: 0 }];
  g.apply({ kind: "annex", system: x, slot: 0 });
  assert.deepEqual([g.buildings[x][0], g.players[0].cities, g.players[1].cities], [{ owner: 0, kind: "city", damaged: true }, 4, 5]);
  census(g);
  g.players[0].starports = 0;
  // "any city or starport you control": their own city too (ruling, 2026-12-28), but no starport with none in supply (card FAQ)
  assert.deepEqual(
    kinds(g, 0, "build").filter((c) => c.kind === "annex"),
    [{ kind: "annex", system: x, slot: 0 }],
  );
});

test("L27 Tycoon's Ambition: while Tycoon is declared, before other Prelude actions, discard all Material and Fuel to declare an undeclared ambition", () => {
  // "before taking any other actions, you may discard all of your Material and Fuel to declare exactly 1 undeclared ambition. Do not place the zero marker."
  const g = blank(3);
  learns(g, 0, "L27");
  g.players[0].slots = ["material", "fuel", "relic", null, null, null];
  g.supply.material = 4;
  g.supply.fuel = 4;
  g.supply.relic = 4;
  g.markers[0].box = "tycoon";
  prelude(g, 0);
  const ambitions = g
    .decision()!
    .options.filter((c) => c.kind === "prelude" && c.card === "L27")
    .map((c) => c.kind === "prelude" && c.ambition);
  assert.deepEqual(ambitions, ["tyrant", "warlord", "keeper", "empath"]);
  g.apply({ kind: "prelude", card: "L27", ambition: "keeper" });
  assert.deepEqual([g.players[0].slots.slice(0, 3), g.markers.filter((m) => m.box).length, g.markers[1].box], [[null, null, "relic"], 2, "keeper"]);
  assert.ok(!g.preludes(0).some((c) => c.kind === "prelude" && c.card === "L27"), "before any other actions");
  census(g);
});

test("L28 Tycoon's Charm waits for new resources once a use of it changed nothing", () => {
  const charms = (g: Game) => g.preludes(0).filter((c) => c.kind === "prelude" && c.card === "L28" && !c.clear).length;
  for (const used of [{ kind: "stop" }, { kind: "charm", give: "material", gain: "material" }] as const) {
    const g = blank(3);
    learns(g, 0, "L28");
    g.players[0].slots = ["material", null, null, null, null, null];
    g.supply.material = 4;
    prelude(g, 0);
    g.markers[0].box = "tycoon";
    assert.equal(charms(g), 1);
    g.apply({ kind: "prelude", card: "L28" });
    g.decision();
    g.apply(used);
    assert.equal(charms(g), 0, used.kind);
    g.players[0].slots[1] = "fuel";
    assert.equal(charms(g), 1);
  }
});

test("L28 Tycoon's Charm: while Tycoon is declared, discard Material and Fuel to gain a resource for each; discard it to clear Material and Fuel Outrage", () => {
  // "you may discard any number of Material and Fuel to gain 1 resource for each"
  const g = blank(3);
  learns(g, 0, "L28");
  g.players[0].slots = ["material", "fuel", null, null, null, null];
  g.supply.material = 4;
  g.supply.fuel = 4;
  prelude(g, 0);
  assert.deepEqual(
    g.decision()!.options.filter((c) => c.kind === "prelude"),
    [{ kind: "prelude", card: "L28", clear: true }],
  );
  g.markers[0].box = "tycoon";
  g.apply({ kind: "prelude", card: "L28" });
  assert.equal(g.decision()!.options.length, 1 + 2 * 5);
  g.apply({ kind: "charm", give: "material", gain: "relic" });
  g.apply({ kind: "charm", give: "fuel", gain: "psionic" });
  assert.deepEqual(g.players[0].slots.filter(Boolean).sort(), ["psionic", "relic"]);
  assert.notEqual(g.stack.at(-1)!.t, "charm");
  census(g);

  // "Prelude: You may discard this to clear your Material and Fuel Outrage."
  g.players[0].outrage = ["material", "fuel", "relic"];
  g.players[0].agents = 7;
  g.apply({ kind: "prelude", card: "L28", clear: true });
  assert.deepEqual([g.players[0].lore, g.players[0].outrage, g.players[0].agents], [[], ["relic"], 9]);
});

test("the log says what a card gave, whom it came from and what a leader discards", () => {
  const g = blank(3);
  const lines: string[] = [];
  g.log = (line) => lines.push(line);
  give(g, 0, "BC23");
  g.supply.fuel = 0;
  prelude(g, 0);
  g.prelude(0, { kind: "prelude", card: "BC23" });
  assert.deepEqual(lines.splice(0), ["0 uses BC23", "0 gains no fuel: supply empty", "0 gains 1 material and 1 weapon"]);
  g.outrage(1, "relic", null);
  g.outrage(1, "relic", null);
  assert.deepEqual(lines.splice(0), ["1 provokes relic outrage", "1 provokes relic outrage again"]);
  leads(g, 2, "LEAD03");
  g.players[2].slots = ["fuel", "fuel", "relic", null, null, null];
  g.tallied(["tycoon"]);
  assert.deepEqual([lines.splice(0), g.supply.fuel], [["2 discards 2 fuel to LEAD03"], 2]);
  turn(g, 2);
  g.turn!.mode = "copy";
  g.attuned(2, true);
  assert.deepEqual(lines, ["2 gains 1 fuel from LEAD03"]);
});
