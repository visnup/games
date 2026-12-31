import assert from "node:assert/strict";
import { test } from "node:test";
import { load, save } from "./board.ts";
import { COURT, courtName } from "./court.ts";
import type { Choice } from "./game.ts";
import { AGENT, Game, mulberry32, SHIP } from "./game.ts";
import { MANDATE } from "./cards.ts";
import { TYPE } from "./map.ts";
import { blank, card, city, court, fleet, give, has, held, ids, prelude, s, secure, turn } from "./test.ts";
import { VAULTS_COURT } from "./vaults.ts";

test("the second Court deck is 25 Guild cards, 5 a suit, and 6 Vox, with ids of its own", () => {
  assert.equal(VAULTS_COURT.length, 31);
  const suits = Map.groupBy(VAULTS_COURT, (c) => c.suit);
  assert.deepEqual([...suits.values()].map((x) => x.length).toSorted(), [5, 5, 5, 5, 5, 6]);
  assert.equal(new Set([...COURT, ...VAULTS_COURT].map((c) => c.id)).size, 62);
  assert.equal(courtName("KC05"), "AutoClerk");
});

test("a game with the second Court deck deals only its cards, and a board hands them to another engine", () => {
  const g = new Game({ players: 3, rng: mulberry32(3), vaults: true });
  const cards = [...g.court.map((c) => c.card), ...g.courtDeck];
  assert.deepEqual(new Set(cards), new Set(VAULTS_COURT));
  const h = load(new Game({ players: 3, rng: mulberry32(4), vaults: true }), save(g));
  assert.deepEqual(h.courtDeck, g.courtDeck);
  assert.ok(h.courtDeck.every((c) => VAULTS_COURT.includes(c)));
});

// Each card's expected values come from its ruling (RULINGS.md, "The new Court deck").

const material = TYPE.indexOf("material");
const fuel = TYPE.indexOf("fuel");
const port = (owner: number, damaged = false) => ({ owner, kind: "starport" as const, damaged });

/** An empty 3-player position with the new Court deck, `seat` holding `cards`, and a Court of cards that do nothing there. */
function start(seat: number, ...cards: string[]) {
  const g = blank();
  g.vaults = true;
  g.courtDeck = VAULTS_COURT.filter((c) => !["KC16", "KC17", "KC21", "KC25"].includes(c.id));
  g.court = ["KC16", "KC17", "KC21", "KC25"].map((id) => ({ card: court(id), agents: [0, 0, 0] }));
  for (const id of cards) give(g, seat, id);
  fleet(g);
  return g;
}
const options = (g: Game) => g.decision()!.options;
const uses = (g: Game, id: string) => options(g).filter((c) => c.kind === "use" && c.card === id);
/** Picks the first option that has all of `want`. */
function pick(g: Game, want: Partial<Choice> & Record<string, unknown>) {
  const c = options(g).find((o) => Object.entries(want).every(([k, v]) => (o as Record<string, unknown>)[k] === v));
  assert.ok(c, `no ${JSON.stringify(want)}`);
  g.apply(c);
}
/** `seat` seizes the initiative from seat 0, by a card's effect. */
function seize(g: Game, seat = 1) {
  g.stack = [{ t: "initiative", seat }];
  g.decision();
  g.apply({ kind: "initiative" });
}
/** `seat`, second to play, plays `c` on seat 0's `lead`. */
function follow(g: Game, seat: number, lead: ReturnType<typeof card>, c: ReturnType<typeof card>, mode: "copy" | "pivot" | "surpass") {
  g.lead = lead;
  g.leadNumber = lead.number;
  g.played = [{ seat: 0, card: lead, up: true }];
  g.players[seat].hand = [c, card("aggression", 2)];
  g.buildings[s("4.1")][0] ??= port(seat); // so there's always an action to take
  g.stack = [{ t: "follow", seat }];
  g.decision();
  g.apply({ kind: "play", card: c, mode });
}

for (const [id, r, planet] of [
  ["KC01", "material", material],
  ["KC06", "fuel", fuel],
] as const)
  test(`${id}: gains ${r} for a Move, places a damaged ship at any ${r} planet in play for an Influence, and leaves when stolen`, () => {
    const g = start(1, id);
    g.blocked[planet] = true;
    turn(g, 1, "mobilization");
    g.stack = [{ t: "act", seat: 1 }];
    const spots = uses(g, id).flatMap((c) => (c.kind === "use" && c.system !== undefined ? [c.system] : []));
    // "any Material planet": no control or piece needed, but not out of play (rule 4.3.4)
    assert.deepEqual(
      spots,
      TYPE.flatMap((t, i) => (t === r && i !== planet ? [i] : [])),
    );
    g.apply({ kind: "use", card: id });
    assert.equal(held(g.players[1], r), 1);
    pick(g, { kind: "use", system: spots[0] });
    assert.deepEqual([g.damaged[spots[0]][1], g.turn!.pips], [1, 1]);
    g.pinch(0, 1, 0);
    assert.deepEqual([ids(g.players[0]), ids(g.players[1]), g.courtDeck.some((c) => c.id === id)], [[], [], true]);
  });

for (const [id, r] of [
  ["KC02", "material"],
  ["KC07", "fuel"],
] as const)
  test(`${id}: on a seize, may discard to clear Rivals' ${r} for 1 Power each, and goes when its player declares Tycoon`, () => {
    const g = start(1, id);
    g.players[0].slots[0] = g.players[2].slots[0] = g.players[1].slots[0] = r;
    g.supply[r] = 2;
    seize(g);
    pick(g, { kind: "use", card: id });
    assert.deepEqual([g.players[1].power, g.supply[r], held(g.players[1], r), ids(g.players[1])], [2, 4, 1, []]);
    const h = start(1, id);
    h.declare(1, "keeper");
    assert.deepEqual(ids(h.players[1]), [id]);
    h.declare(1, "tycoon");
    assert.deepEqual(ids(h.players[1]), []);
  });

test("KC03: a Construction Surpass seizes, and so does a Construction Pivot that spends no pips", () => {
  const g = start(1, "KC03");
  follow(g, 1, card("construction", 2), card("construction", 4), "surpass");
  assert.equal(g.seized, 1);
  // Material's Build in the Prelude isn't one of the card's pips
  for (const [spend, seized] of [
    [false, 1],
    [true, null],
  ] as const) {
    const h = start(1, "KC03");
    h.damaged[s("6.0")][1] = 2;
    h.players[1].slots[0] = "material";
    follow(h, 1, card("aggression", 3), card("construction", 4), "pivot");
    pick(h, { kind: "seize", card: null });
    pick(h, { kind: "spend" });
    pick(h, { kind: "repair" });
    pick(h, { kind: spend ? "repair" : "done" });
    h.decision();
    assert.equal(h.seized, seized);
  }
});

test("KC03: nothing when the initiative is already seized, or on a Mandate's Pivot", () => {
  const g = start(1, "KC03");
  g.seized = 2;
  follow(g, 1, card("construction", 2), card("construction", 4), "surpass");
  assert.equal(g.seized, 2);
  const h = start(1, "KC03");
  follow(h, 1, card("construction", 7), MANDATE, "pivot");
  pick(h, { kind: "seize", card: null });
  pick(h, { kind: "done" });
  assert.equal(h.seized, null);
});

test("KC04: after attacking in battle, may discard to repair every Loyal ship there, stolen in that battle or not", () => {
  const g = start(2, "KC04");
  const x = s("2.1");
  g.damaged[x][1] = 3;
  g.battle = { attacker: 1, defender: 2, system: x, roll: { self: 0, intercept: 0, hit: 0, building: 0, key: 2 }, razed: [], fresh: false, assaults: 0, assault: null };
  g.fresh[x][2] = 1;
  g.stack = [{ t: "fought" }, { t: "rolled" }];
  pick(g, { kind: "take" });
  pick(g, { kind: "use", card: "KC04" });
  assert.deepEqual([g.fresh[x][1], g.damaged[x][1], ids(g.players[1])], [3, 0, []]);
});

test("KC05: a Construction card's pips may tax, and so may a Copy of one, but not a face-down Construction card's", () => {
  const taxes = (lead: string, c: ReturnType<typeof card>, mode: "copy" | "pivot") => {
    const g = start(1, "KC05");
    g.buildings[material][0] = city(1);
    follow(g, 1, card(lead, 3), c, mode);
    pick(g, { kind: "seize", card: null });
    return options(g).some((o) => o.kind === "tax");
  };
  assert.deepEqual(
    [taxes("aggression", card("construction", 4), "pivot"), taxes("construction", card("aggression", 4), "copy"), taxes("mobilization", card("construction", 4), "copy"), taxes("construction", MANDATE, "pivot")],
    [true, true, false, false],
  );
});

test("KC08: may discard for Material and Fuel in any mixture, up to the empty slots", () => {
  const g = start(1, "KC08");
  prelude(g, 1);
  const mixes = options(g).flatMap((c) => (c.kind === "prelude" && !c.empty ? [`${c.count}${c.fuel}`] : []));
  assert.deepEqual(mixes.toSorted(), ["01", "02", "10", "11", "20"]);
  pick(g, { kind: "prelude", count: 1, fuel: 1 });
  assert.deepEqual([held(g.players[1], "material"), held(g.players[1], "fuel"), ids(g.players[1])], [1, 1, []]);
});

test("KC09: on passing the initiative, may discard to move ships to starports, repair there, and build at each", () => {
  const g = start(0, "KC09");
  const [a, b] = [s("2.1"), s("3.1")];
  g.buildings[a][0] = port(0);
  g.buildings[b][0] = port(0);
  g.fresh[b][2] = 2; // so the ship built there is damaged
  g.damaged[s("4.1")][0] = 2;
  g.players[1].hand = [card("aggression", 2)];
  g.players[0].hand = [card("aggression", 3)];
  g.stack = [{ t: "lead" }];
  pick(g, { kind: "pass" });
  pick(g, { kind: "use", card: "KC09" });
  while (options(g).some((c) => c.kind === "use")) {
    const c = options(g).find((o) => o.kind === "use" && o.system === s("4.1") && o.to === a && o.damaged === 2);
    g.apply(c ?? { kind: "stop" });
    if (!c) break;
  }
  assert.deepEqual([g.fresh[a][0], g.damaged[a][0], g.fresh[b][0], g.damaged[b][0], g.initiative], [3, 0, 0, 1, 1]);
});

for (const [id, r, suit] of [
  ["KC01", "material", "mobilization"],
  ["KC06", "fuel", "mobilization"],
  ["KC11", "weapon", "aggression"],
] as const)
  test(`${id}: its gain finds the last ${r}, which the Prelude spent`, () => {
    const g = start(1, id);
    g.players[1].slots[0] = r;
    g.supply[r] = 0;
    prelude(g, 1, suit, 1);
    g.lead = card(suit, 3);
    pick(g, { kind: "spend", slot: 0 });
    while (options(g).some((c) => c.kind === "stop")) g.apply({ kind: "stop" });
    // 8.1.1: "Your Prelude begins once you play an action card and ends once you spend an action pip from your played card."
    // 8.1.2: "Resources spent in Prelude return to the supply at the end of your Prelude, so you cannot regain them until then."
    pick(g, { kind: "use", card: id, system: undefined, target: undefined });
    assert.deepEqual([held(g.players[1], r), g.supply[r]], [1, 0]);
  });

test("KC09 Logistics Chief: places ships from any system at each step, and never the ones it placed", () => {
  const g = start(0, "KC09");
  const [a, b, x, y] = [s("2.1"), s("3.1"), s("1.1"), s("4.1")];
  g.buildings[a][0] = port(0);
  g.buildings[b][0] = port(0);
  g.fresh[s("6.0")][0] = 0;
  g.fresh[x][0] = 2;
  g.fresh[y][0] = 2;
  g.players[1].hand = [card("aggression", 2)];
  g.players[0].hand = [card("aggression", 3)];
  g.stack = [{ t: "lead" }];
  pick(g, { kind: "pass" });
  pick(g, { kind: "use", card: "KC09" });
  const from = () => [...new Set(options(g).flatMap((c) => (c.kind === "use" ? [c.system] : [])))];
  // "place any Loyal ships on the map at Loyal starports"
  assert.deepEqual(from(), [x, y]);
  pick(g, { kind: "use", card: "KC09", system: y, to: a, fresh: 1, damaged: 0 });
  assert.deepEqual(from(), [x, y]);
  pick(g, { kind: "use", card: "KC09", system: x, to: a, fresh: 2, damaged: 0 });
  assert.deepEqual(from(), [y]);
  pick(g, { kind: "use", card: "KC09", system: y, to: b, fresh: 1, damaged: 0 });
  // the last ship is placed, so the repairs and the builds follow
  g.decision();
  assert.deepEqual([g.fresh[a][0], g.fresh[b][0], g.initiative], [4, 2, 1]);
});

test("KC09: a holder with no cards left passes the initiative too", () => {
  const g = start(0, "KC09");
  g.players[1].hand = [card("aggression", 2)];
  g.stack = [{ t: "lead" }];
  assert.equal(uses(g, "KC09").length, 1);
});

test("KC10: after attacking, may move fresh ships once from the battle system, but not in the battle that stole it", () => {
  for (const [stolen, moves] of [
    [undefined, true],
    [["KC10"], false],
  ] as const) {
    const g = start(1, "KC10");
    const x = s("2.1");
    g.fresh[x][1] = 2;
    g.damaged[x][1] = 1;
    g.battle = {
      attacker: 1,
      defender: 2,
      system: x,
      roll: { self: 0, intercept: 0, hit: 0, building: 0, key: 0 },
      razed: [],
      fresh: false,
      assaults: 0,
      assault: null,
      stolen: stolen?.slice(),
      rolled: { fresh: [], damaged: [], buildings: [], intercept: 0 },
    };
    g.stack = [{ t: "lead" }, { t: "fought" }];
    g.players[0].hand = [card("aggression", 2)];
    const all = options(g);
    assert.equal(
      all.some((c) => c.kind === "move"),
      moves,
    );
    if (!moves) continue;
    assert.ok(all.every((c) => c.kind === "stop" || (c.kind === "move" && c.from === x && !c.damaged)));
    pick(g, { kind: "move", fresh: 2 });
    assert.deepEqual([g.fresh[x][1], options(g)[0].kind], [0, "lead"]);
  }
});

test("KC11: Hijack hides no battle from a check that one is left", () => {
  // KC11: "Hijack (Battle): Gain or steal 1 Weapon." A Hijack is no battle, so a battle in a later system still counts.
  const g = start(1, "KC11");
  g.fresh = g.fresh.map((r) => r.map(() => 0));
  g.fresh[0][1] = 1;
  g.fresh[5][1] = g.fresh[5][2] = 1;
  turn(g, 1);
  g.stack = [{ t: "act", seat: 1 }];
  assert.ok(g.actions(1, ["battle"], true).some((c) => c.kind === "battle"));
});

test("KC11: gains or steals 1 Weapon for a Battle, with no ship or battle needed", () => {
  const g = start(1, "KC11");
  g.fresh = g.fresh.map((r) => r.map(() => 0));
  g.players[2].slots[0] = "weapon";
  turn(g, 1);
  g.stack = [{ t: "act", seat: 1 }];
  assert.equal(uses(g, "KC11").length, 2);
  pick(g, { kind: "use", target: 2 });
  pick(g, { kind: "use", target: undefined });
  assert.deepEqual([held(g.players[1], "weapon"), held(g.players[2])], [2, 0]);
});

for (const id of ["KC11", "KC12", "KC13", "KC14", "KC15"])
  test(`${id} Prelude: may discard to place 3 ships in a system you control`, () => {
    const g = start(1, id);
    g.fresh[s("2.1")][1] = 1;
    prelude(g, 1);
    pick(g, { kind: "prelude", card: id, system: s("2.1") });
    assert.deepEqual([g.fresh[s("2.1")][1], ids(g.players[1])], [4, []]);
  });

test("KC12: on a seize, may return every Rival agent from one Court card", () => {
  const g = start(1, "KC12");
  g.court[0].agents = [2, 1, 1];
  g.players.forEach((p, i) => (p.agents -= [2, 1, 1][i]));
  seize(g);
  pick(g, { kind: "use", card: "KC12" });
  assert.deepEqual([g.court[0].agents, g.players.map((p) => p.agents), ids(g.players[1])], [[0, 1, 0], [10, 9, 10], ["KC12"]]);
});

test("KC13 and KC14: a Pivot or Copy may discard its card for every pip and the seize, and the pips alone once it's seized", () => {
  for (const [id, mode] of [
    ["KC13", "pivot"],
    ["KC14", "copy"],
  ] as const)
    for (const seized of [null, 2]) {
      const g = start(1, id);
      g.seized = seized;
      follow(g, 1, card("mobilization", 1), card("construction", 3), mode);
      pick(g, { kind: "use", card: id });
      g.decision();
      assert.deepEqual([g.turn!.pips, g.turn!.suit, g.seized, ids(g.players[1])], [mode === "pivot" ? 3 : 4, mode === "pivot" ? "construction" : "mobilization", seized ?? 1, []]);
    }
});

test("KC15: once a turn, may damage a fresh city it taxed to tax it again, taking another Captive", () => {
  const g = start(1, "KC15");
  g.buildings[material][0] = city(2);
  g.fresh[material][1] = 1;
  turn(g, 1, "administration");
  g.stack = [{ t: "act", seat: 1 }];
  pick(g, { kind: "tax" });
  while (options(g).some((c) => c.kind === "arrange")) g.apply(options(g)[0]);
  pick(g, { kind: "use", card: "KC15" });
  g.decision();
  assert.deepEqual([held(g.players[1], "material"), g.players[1].captives[2], g.buildings[material][0]!.damaged, g.turn!.pips], [2, 2, true, 2]);
  assert.ok(!options(g).some((c) => c.kind === "tax"));
});

test("KC15 Pillager Gang: the second tax of a city taxed with Empath's Bond takes no Captive either", () => {
  const g = start(1, "KC15");
  g.players[1].lore = ["L20"];
  g.markers[0].box = "empath";
  g.buildings[material][0] = city(2);
  g.fresh[material][2] = 2;
  turn(g, 1, "administration");
  g.stack = [{ t: "act", seat: 1 }];
  pick(g, { kind: "tax", loyal: true });
  while (options(g).some((c) => c.kind === "arrange")) g.apply(options(g)[0]);
  // KC15: "when you tax a fresh city, you may damage it to tax it again."
  pick(g, { kind: "use", card: "KC15" });
  g.decision();
  // L20: "you may tax any cities ... like they are Loyal. (Don't take Captives.)"
  assert.deepEqual([held(g.players[1], "material"), g.players[1].captives[2], g.buildings[material][0]!.damaged], [2, 0, true]);
});

test("KC16: for a Secure, captures from a Rival who holds your agents as Captives, and goes when its player declares Tyrant", () => {
  const g = start(1, "KC16");
  g.players[2].captives[1] = 1;
  turn(g, 1);
  g.stack = [{ t: "act", seat: 1 }];
  assert.deepEqual(uses(g, "KC16"), [{ kind: "use", card: "KC16", target: 2 }]);
  pick(g, { kind: "use" });
  assert.deepEqual([g.players[1].captives[2], g.players[2].agents], [1, 9]);
  g.declare(1, "tyrant");
  assert.deepEqual(ids(g.players[1]), []);
});

for (const [id, r, other] of [
  ["KC17", "psionic", "KC20"],
  ["KC25", "relic", "KC22"],
] as const)
  test(`${id}: may gain a ${r} on declaring, and may discard to steal a ${r} or a ${r} card`, () => {
    const g = start(1, id);
    g.declare(1, "tycoon");
    pick(g, { kind: "use", card: id });
    assert.equal(held(g.players[1], r), 1);
    const h = start(1, id);
    give(h, 2, other);
    give(h, 2, "KC08");
    h.players[2].slots[0] = r;
    h.players[2].slots[1] = "weapon";
    prelude(h, 1);
    pick(h, { kind: "prelude", card: id, empty: undefined });
    assert.deepEqual(options(h), [
      { kind: "steal", from: 2, slot: 0 },
      { kind: "take", from: 2, card: 0 },
    ]);
  });

test("KC18: on a seize, may replace a Rival city anywhere, keeping its damage, and goes on any Outrage", () => {
  const g = start(1, "KC18");
  g.buildings[material][0] = city(2, true);
  g.players[2].cities--;
  seize(g);
  pick(g, { kind: "use", card: "KC18" });
  assert.deepEqual([g.buildings[material][0], g.players[1].cities, g.players[2].cities, g.players[1].trophies[2], g.players[1].outrage], [city(1, true), 4, 5, [0, 0, 0, 0], []]);
  g.outrage(1, "fuel", null);
  assert.deepEqual(ids(g.players[1]), []);
});

test("KC19: may discard to provoke no Outrage, once, and still ransacks", () => {
  const g = start(1, "KC19");
  g.court[0].agents[2] = 1;
  g.stack = [];
  g.outrage(1, "fuel", 2);
  pick(g, { kind: "use", card: "KC19" });
  g.decision();
  assert.deepEqual([g.players[1].outrage, g.players[1].trophies[2][AGENT], ids(g.players[1])], [[], 1, ["KC16"]]);
  g.outrage(1, "relic", null);
  assert.deepEqual(g.players[1].outrage, ["relic"]);
});

test("KC19: a second Outrage waiting behind the first can't use it again", () => {
  const g = start(1, "KC19");
  g.stack = [];
  g.outrage(1, "relic", null);
  g.outrage(1, "fuel", null);
  const guild = ids(g.players[1]);
  pick(g, { kind: "use", card: "KC19" });
  g.decision();
  assert.deepEqual([g.players[1].outrage, ids(g.players[1])], [["relic"], guild.filter((id) => id !== "KC19")]);
});

test("KC20: on a seize, may score a declared ambition and return its pieces, without ending the game", () => {
  const g = start(1, "KC20");
  const [five, three] = g.markers;
  five.box = "warlord";
  three.box = "keeper";
  g.players[1].trophies[2][SHIP] = 2;
  g.players[2].ships -= 2;
  g.players[1].power = 40;
  seize(g);
  pick(g, { kind: "use", ambition: "warlord" });
  g.decision();
  assert.deepEqual([g.players[1].power, g.players[2].ships, five.box, three.box, g.over, ids(g.players[1])], [45, 15, null, "keeper", false, []]);
});

test("KC21: on declaring, may secure the bottom Guild card, and goes if a Guild card already had its suit, itself included", () => {
  for (const [drawn, kept] of [
    ["KC22", ["KC22"]],
    ["KC08", ["KC21", "KC08"]],
  ] as const) {
    const g = start(1, "KC21");
    g.courtDeck = [court("KC02"), court(drawn), court("KC28")];
    g.declare(1, "tycoon");
    pick(g, { kind: "use", card: "KC21" });
    assert.deepEqual([ids(g.players[1]), g.courtDeck.length], [kept, 2]);
  }
});

test("KC22: winning an ambition, may discard to score second place too, with the city bonus once", () => {
  for (const tie of [false, true]) {
    const g = start(1, "KC22");
    g.markers[0].box = "tyrant";
    g.players[1].captives[2] = 3;
    g.players[2].captives[0] = 1;
    if (tie) g.players[0].captives[2] = 1;
    g.players[1].cities = 1;
    g.endChapter();
    pick(g, { kind: "use", card: "KC22" });
    g.decision();
    // 5 for first, 3 for second and 2 for the cities
    assert.deepEqual(
      g.players.map((p) => p.power),
      [0, 10, 0],
    );
  }
});

test("KC23: declaring on the lead, may stop every Surpass this round, then shuffles into the Court deck", () => {
  const g = start(0, "KC23");
  g.players[0].hand = [card("aggression", 4)];
  g.players[1].hand = [card("aggression", 6)];
  g.stack = [{ t: "lead" }];
  pick(g, { kind: "lead", declare: "warlord" });
  pick(g, { kind: "use", card: "KC23" });
  pick(g, { kind: "done" });
  assert.deepEqual(ids(g.players[0]), []);
  g.decision();
  assert.ok(!g.players[1].hand.length && g.played[1].up === false);
  g.endRound();
  assert.ok(g.courtDeck.some((c) => c.id === "KC23") && !g.truce);
});

test("KC24: on passing, may discard to gain any resources past its slots, then declares, and skips that with no marker", () => {
  for (const free of [true, false]) {
    const g = start(0, "KC24");
    if (!free) for (const m of g.markers) m.box = "tyrant";
    g.players[0].hand = [card("aggression", 4)];
    g.players[1].hand = [card("aggression", 6)];
    g.stack = [{ t: "lead" }];
    pick(g, { kind: "pass" });
    pick(g, { kind: "use", card: "KC24" });
    for (const resource of ["relic", "psionic", "weapon"] as const) pick(g, { kind: "gain", resource });
    pick(g, { kind: "stop" });
    pick(g, { kind: "discard", resource: "weapon" });
    while (options(g).some((c) => c.kind === "arrange")) g.apply(options(g)[0]);
    assert.deepEqual([held(g.players[0]), g.supply.weapon, options(g).every((c) => c.kind === "declare")], [2, 5, free]);
  }
});

for (const [id, ambition] of [
  ["KC26", "warlord"],
  ["KC27", "empath"],
  ["KC31", "keeper"],
] as const)
  test(`${id}: while in the Court, any lead card may declare ${ambition}, under the zero marker`, () => {
    const g = start(1);
    g.court[0] = { card: court(id), agents: [0, 0, 0] };
    const c = card("aggression", 1);
    g.players[0].hand = [c];
    g.stack = [{ t: "lead" }];
    assert.ok(has(options(g), { kind: "lead", card: c, declare: ambition }));
    pick(g, { kind: "lead", declare: ambition });
    assert.deepEqual([g.live(ambition), g.leadNumber], [true, 0]);
  });

/** Seat 0 has destroyed both of seat 1's cities at 1.1 in a battle, with seat 1's agent on the Court's first card, `id`. Returns the cities' type. */
function sacks(g: Game, id: string) {
  const x = s("1.1");
  g.buildings[x] = [city(1, true), city(1, true)];
  g.fresh[x][0] = 4;
  g.court[0] = { card: court(id), agents: [0, 1, 0] };
  turn(g, 0);
  g.battle = { attacker: 0, defender: 1, system: x, roll: { self: 0, intercept: 0, hit: 2, building: 0, key: 0 }, razed: [], fresh: true, assaults: 0, assault: null };
  g.stack = [{ t: "act", seat: 0 }, { t: "fought" }, { t: "outrage" }, { t: "hits", on: "ships", n: 2 }];
  return TYPE[x]!;
}
// FAQ on 7.7.4: "To be clear, does Provoking Outrage discard anything I take from Ransacking the Court or raiding in the same battle?" "Nope!"
test("KC26 War Propaganda, ransacked: the card it takes survives that battle's second Outrage", () => {
  const g = start(2);
  const r = sacks(g, "KC26");
  const taken = VAULTS_COURT.find((c) => c.suit === r && c.kind === "guild")!;
  assert.equal(r, "weapon");
  g.courtDiscard = [taken];
  g.courtDeck = g.courtDeck.filter((c) => c.suit !== "weapon");
  g.decision();
  assert.deepEqual([ids(g.players[0]), g.players[0].outrage], [[taken.id], ["weapon"]]);
});

test("KC18 Brainwasher, ransacked: it survives that battle's second Outrage, and goes on a later one", () => {
  const g = start(2);
  sacks(g, "KC18");
  g.decision();
  // judge 216: "The second Outrage happens after the Ransack in the same battle, and the 7.7.4 FAQ says that Outrage discards nothing taken from Ransacking."
  assert.deepEqual(ids(g.players[0]), ["KC18"]);
  // "Discard this if you provoke Outrage of any suit."
  g.outrage(0, "fuel", null);
  assert.deepEqual(ids(g.players[0]), []);
});

test("KC26 secured: steals a Weapon card or takes one from the discard pile, and searches the deck only with neither", () => {
  const g = start(2, "KC15", "KC08");
  g.courtDiscard = [court("KC12"), court("KC09")];
  secure(g, 1, "KC26");
  assert.deepEqual(options(g), [
    { kind: "take", from: 2, card: 0 },
    { kind: "fetch", card: "KC12" },
  ]);
  const h = start(1);
  secure(h, 1, "KC26");
  assert.ok(options(h).every((c) => c.kind === "fetch" && court(c.card).suit === "weapon"));
  pick(h, { kind: "fetch", card: "KC14" });
  assert.deepEqual([ids(h.players[1]), h.courtDeck.some((c) => c.id === "KC14")], [["KC14"], false]);
});

test("KC27 and KC31 secured: every Trophy or Captive goes home, for 1 Power each from your own board", () => {
  const g = start(1);
  g.players[1].trophies[2][SHIP] = 2;
  g.players[2].trophies[0][SHIP] = 1;
  g.players[2].ships = 13;
  g.players[0].ships = 14;
  secure(g, 1, "KC27");
  assert.deepEqual([g.players[1].power, g.players[2].power, g.players[2].ships, g.players[0].ships], [2, 0, 15, 15]);
  const h = start(1);
  h.players[1].captives[2] = 1;
  h.players[2].captives[0] = 1;
  h.players[2].agents = h.players[0].agents = 9;
  secure(h, 1, "KC31");
  assert.deepEqual([h.players[1].power, h.players[2].agents, h.players[0].agents], [1, 10, 10]);
});

test("KC28 and KC29 revealed: fresh cities or starports are damaged, and damaged ones go home with no Trophy or Outrage", () => {
  for (const [id, piece] of [
    ["KC28", city],
    ["KC29", port],
  ] as const) {
    const g = start(1);
    g.buildings[material][0] = piece(1);
    g.buildings[fuel][0] = piece(2, true);
    const k = id === "KC28" ? "cities" : "starports";
    g.players[1][k]--;
    g.players[2][k]--;
    g.courtDeck = [court(id)];
    g.refill(0);
    assert.deepEqual([g.buildings[material][0], g.buildings[fuel][0], g.players[2][k], g.players.map((p) => p.outrage.length)], [piece(1, true), null, 5, [0, 0, 0]]);
  }
});

test("KC28 in the Court: Tyrant's markers score negative, and taxing a Loyal city puts an agent in your own Captives", () => {
  const g = start(1);
  g.court[0] = { card: court("KC28"), agents: [0, 0, 0] };
  g.buildings[material][0] = city(1);
  turn(g, 1, "administration");
  g.stack = [{ t: "act", seat: 1 }];
  pick(g, { kind: "tax" });
  assert.deepEqual([g.players[1].captives[1], g.players[1].agents], [1, 9]);
  const h = start(1);
  h.court[0] = { card: court("KC28"), agents: [0, 0, 0] };
  h.buildings[material][0] = city(1);
  h.players[1].agents = 0;
  turn(h, 1, "administration");
  assert.deepEqual(h.actions(1, ["tax"]), []);
  h.markers[0].box = "tyrant";
  h.players[1].captives[2] = 2;
  h.players[2].captives[0] = 1;
  h.players[1].cities = 1;
  h.score("tyrant");
  // 5 lost for first, 2 gained for the cities, and 3 lost for second
  assert.deepEqual(
    h.players.map((p) => p.power),
    [0, -3, -3],
  );
});

test("KC28 secured: may tax every Loyal city not taxed this turn, with no agents spent", () => {
  const g = start(1);
  g.buildings[material][0] = city(1);
  g.buildings[fuel][0] = city(1);
  g.players[1].cities = 3;
  g.players[1].agents = 9; // the tenth secures the card
  secure(g, 1, "KC28");
  g.turn!.taxed = [`${fuel}.0`];
  pick(g, { kind: "use", card: "KC28" });
  g.decision();
  assert.deepEqual([held(g.players[1], "material"), held(g.players[1], "fuel"), g.players[1].agents, g.turn!.taxed.length], [1, 0, 10, 2]);
});

test("KC29: starports build damaged ships while it's in the Court, and secured it builds with each that hasn't yet", () => {
  const g = start(1);
  g.court[0] = { card: court("KC29"), agents: [0, 0, 0] };
  g.buildings[material][0] = port(1);
  g.buildings[fuel][0] = port(1);
  turn(g, 1, "construction");
  g.stack = [{ t: "act", seat: 1 }];
  pick(g, { kind: "build", piece: "ship", system: material });
  assert.equal(g.damaged[material][1], 1);
  const h = start(1);
  h.buildings[material][0] = port(1);
  h.buildings[fuel][0] = port(1);
  secure(h, 1, "KC29");
  h.turn!.built = [material];
  assert.deepEqual(options(h), [{ kind: "stop" }, { kind: "build", system: fuel, piece: "ship" }]);
  pick(h, { kind: "build" });
  assert.deepEqual([h.fresh[fuel][1], h.turn!.built], [1, [material, fuel]]);
});

test("KC30: revealed, the biggest declared marker comes back. In the Court, declaring uses the smallest. Secured, it may declare", () => {
  const g = start(1);
  g.markers[0].box = "tycoon";
  g.markers[1].box = "keeper";
  g.courtDeck = [court("KC30")];
  g.refill(0);
  assert.deepEqual([g.live("tycoon"), g.live("keeper")], [false, true]);
  g.declare(0, "empath");
  assert.equal(
    g.markers.findIndex((m) => m.box === "empath"),
    2,
  );
  const h = start(1);
  secure(h, 1, "KC30");
  assert.equal(options(h).length, 6);
  pick(h, { kind: "declare", ambition: "empath" });
  assert.equal(h.markers[0].box, "empath");
});

test("the new Court deck's reveals wait until the starting Court is dealt", () => {
  for (let seed = 1; seed < 200; seed++) {
    const g = new Game({ players: 4, rng: mulberry32(seed), vaults: true });
    assert.ok(g.buildings.flat().every((b) => !b?.damaged));
  }
});

test("KC20 Voice of Triumph: it counts for Empath while it scores Empath, and then goes", () => {
  // "you may score and clean up a declared ambition, then discard this card"
  const g = start(1, "KC20");
  g.players[1].slots[0] = g.players[2].slots[0] = "psionic";
  g.markers[0].box = "empath";
  seize(g);
  pick(g, { kind: "use", card: "KC20", ambition: "empath" });
  g.decision();
  assert.deepEqual([g.players[1].power > g.players[2].power, ids(g.players[1]).includes("KC20")], [true, false]);
});

test("KC20 Voice of Triumph: a Cartel's Rivals discard after it scores, before the cleanup", () => {
  // "Resolve exactly as in chapter end", and BC06: "After scoring, Rivals discard all Fuel."
  const g = start(1, "KC20");
  give(g, 0, "BC06");
  g.players[1].slots[0] = g.players[2].slots[0] = "fuel";
  g.markers[0].box = "tycoon";
  seize(g);
  pick(g, { kind: "use", card: "KC20", ambition: "tycoon" });
  g.decision();
  assert.deepEqual([g.players[1].slots[0], g.players[2].slots[0]], [null, null]);
});

test("KC21 Seeker: a card it secures in a Prelude waits for a later one", () => {
  // Rule 8.1.2: "You cannot use Prelude actions on cards that you secured from the Court in the same Prelude."
  const g = start(1, "KC21");
  g.courtDeck = [court("KC08")];
  prelude(g, 1);
  g.stack.push({ t: "when", seat: 1, on: "declare", done: [] });
  pick(g, { kind: "use", card: "KC21" });
  assert.deepEqual([ids(g.players[1]).includes("KC08"), g.turn!.secured], [true, ["KC08"]]);
});

test("KC09 Logistics Chief: a player short of ships picks the starports", () => {
  const g = start(0, "KC09");
  g.buildings[s("2.1")][0] = port(0);
  g.buildings[s("3.1")][0] = port(0);
  g.players[0].ships = 1;
  g.stack = [{ t: "lead" }, { t: "muster", seat: 0, placed: [] }];
  pick(g, { kind: "stop" });
  assert.deepEqual(options(g), [
    { kind: "land", system: s("2.1") },
    { kind: "land", system: s("3.1") },
  ]);
  pick(g, { kind: "land", system: s("3.1") });
  assert.equal(g.fresh[s("3.1")][0] + g.damaged[s("3.1")][0], 1);
});

test("KC15 Pillager Gang: Nurture is a tax too", () => {
  const g = start(1, "KC15");
  g.players[1].lore = ["L10"];
  g.buildings[material][0] = city(1);
  turn(g, 1, "construction", 2);
  g.stack = [{ t: "act", seat: 1 }];
  pick(g, { kind: "nurture", system: material });
  assert.equal(uses(g, "KC15").length, 1);
});

test("LEAD17 Imperator with KC28 Tax Riots: short of agents, the player picks which cities to tax", () => {
  // KC28: "To tax a Loyal city, you must place a Loyal agent in your own Captives."
  const g = start(1);
  g.players[1].leader = "LEAD17";
  g.players[1].agents = 1;
  g.court[0] = { card: court("KC28"), agents: [0, 0, 0] };
  g.buildings[material][0] = city(1);
  g.buildings[fuel][0] = city(1);
  turn(g, 1, "construction", 2);
  g.stack = [
    { t: "lead" },
    {
      t: "riots",
      seat: 1,
      left: [
        [material, 0],
        [fuel, 0],
      ],
    },
  ];
  assert.equal(options(g).filter((c) => c.kind === "tax").length, 2);
  pick(g, { kind: "tax", system: fuel });
  g.decision();
  assert.deepEqual([g.turn?.taxed ?? [], g.players[1].captives[1], g.stack.some((t) => t.t === "riots")], [[`${fuel}.0`], 1, false]);
});

test("KC22 Parade-Masters with LEAD12 Noble: alone in first, they score second place too", () => {
  // Proud: "you only gain Power if you get first place (not tied)"
  const g = start(1, "KC22");
  g.players[1].leader = "LEAD12";
  g.players[1].cities = 5;
  g.players[1].slots[0] = "fuel";
  g.players[2].slots[0] = null;
  g.markers[0].box = "tycoon";
  const { first, second } = g.markers[0];
  g.score("tycoon", 1);
  assert.deepEqual([g.players[1].power, g.players[2].power], [first + second, 0]);
});

test("KC08: its Prelude gains Material and Fuel in any mixture up to the empty resource slots", () => {
  const g = start(1, "KC08");
  g.supply.material = 1;
  prelude(g, 1);
  const mixes = options(g).flatMap((c) => (c.kind === "prelude" && c.card === "KC08" && !c.empty ? [[c.count, c.fuel]] : []));
  assert.deepEqual(mixes, [
    [0, 1],
    [0, 2],
    [1, 0],
    [1, 1],
  ]);
  pick(g, { kind: "prelude", card: "KC08", count: 1, fuel: 1 });
  assert.deepEqual([held(g.players[1], "material"), held(g.players[1], "fuel"), ids(g.players[1])], [1, 1, []]);
});

for (const id of ["KC11", "KC12", "KC13", "KC14", "KC15"])
  test(`${id}: its Prelude places 3 ships in a system its holder controls`, () => {
    const g = start(1, id);
    g.fresh[s("1.1")][1] = 1;
    g.fresh[s("2.1")][2] = 1;
    prelude(g, 1);
    const systems = options(g).flatMap((c) => (c.kind === "prelude" && c.card === id && !c.empty ? [c.system] : []));
    assert.deepEqual(systems, [s("1.1")]);
    pick(g, { kind: "prelude", card: id, system: s("1.1") });
    assert.deepEqual([g.fresh[s("1.1")][1], g.players[1].ships, ids(g.players[1])], [4, 12, []]);
  });
