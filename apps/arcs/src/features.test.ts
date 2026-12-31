import assert from "node:assert/strict";
import { test } from "node:test";
import { load, save } from "./board.ts";
import { describe, row, say } from "./describe.ts";
import { FEATURES } from "./features.ts";
import { AGENT, type Choice, CITY, DICE, Game, mulberry32, SHIP } from "./game.ts";
import { adjacency, cluster, isGate, SETUPS, SYSTEMS, TYPE, VOID } from "./map.ts";
import { blank, dice, fleet, give, has, held, ids, prelude, s, secure, turn } from "./test.ts";

// Each card's expected values come from its ruling (RULINGS.md, "Reach Features").

/** An empty 3-player position under a Feature, with `blocked` clusters (0-based) out of play. The number die rolls `roll`. */
function start(feature: Game["feature"], blocked: number[] = [], roll = 1) {
  const g = blank();
  g.feature = feature;
  g.adj = adjacency(blocked);
  g.blocked = g.blocked.map((_, x) => blocked.includes(cluster(x)));
  g.rng = () => (roll - 0.5) / 6;
  return g;
}
const options = (g: Game) => g.decision()!.options;
/** Starts `seat`'s turn, past the Prelude, waiting on a Tax action. */
function taxes(g: Game, seat: number) {
  turn(g, seat, "administration");
  g.stack = [{ t: "act", seat }];
}
const storm = (g: Game): Choice => ({ kind: "tax", system: g.feature!.gate!, slot: -1, as: "psionic" });

test("a random Feature is one of those in play, and a board hands it to another engine", () => {
  const drawn = Array.from({ length: 40 }, (_, i) => new Game({ players: 4, rng: mulberry32(i), feature: "random" }));
  assert.deepEqual(new Set(drawn.map((g) => g.feature!.id)), new Set(FEATURES.map((x) => x.id)));
  for (const g of drawn) assert.equal(save(load(new Game({ players: 4, rng: mulberry32(99), feature: "random" }), save(g))), save(g));
  assert.throws(() => new Game({ players: 3, rng: mulberry32(1), feature: "tide" }));
});

test("the Current starts on either side, and the Storm on any gate in play", () => {
  const ways = new Set<number>();
  const gates = new Set<number>();
  for (let i = 0; i < 200; i++) {
    ways.add(new Game({ players: 2, rng: mulberry32(i), feature: "current" }).feature!.way!);
    const g = new Game({ players: 2, rng: mulberry32(i), feature: "storm" });
    assert.ok(isGate(g.feature!.gate!) && !g.blocked[g.feature!.gate!]);
    gates.add(g.feature!.gate!);
  }
  assert.deepEqual([ways, gates.size], [new Set([1, -1]), 6]);
});

for (const [way, ends] of [
  [1, ["2.0", "4.0", "1.0"]],
  [-1, ["6.0", "1.0", "5.0"]],
] as const)
  test(`The Current cleanup, ${way > 0 ? "clockwise" : "counterclockwise"}: damaged ships go to their gates, then every gate's ships move one gate, past out-of-play ones`, () => {
    const g = start({ id: "current", way }, [2]);
    g.damaged[s("1.2")][0] = 1;
    g.fresh[s("2.0")][1] = 1;
    g.fresh[s("6.0")][2] = 2;
    g.fresh[s("4.1")][2] = 1;
    g.wrap();
    assert.deepEqual([g.damaged[s(ends[0])][0], g.fresh[s(ends[1])][1], g.fresh[s(ends[2])][2], g.fresh[s("4.1")][2]], [1, 1, 2, 1]);
    assert.equal(
      [...g.fresh, ...g.damaged].flat().reduce((a, b) => a + b, 0),
      5,
    );
  });

test("Psionic Storm tax: any Loyal ship there, damaged too, once a turn, with no Captive", () => {
  const g = start({ id: "storm", gate: s("3.0") });
  fleet(g);
  g.damaged[s("3.0")][0] = 1;
  g.fresh[s("3.0")][1] = 2;
  taxes(g, 0);
  assert.ok(has(options(g), storm(g)));
  g.apply(storm(g));
  assert.deepEqual([held(g.players[0], "psionic"), g.players[0].captives, g.turn!.pips], [1, [0, 0, 0], 2]);
  assert.ok(!g.actions(0, ["tax"]).some((c) => c.kind === "tax"));
  taxes(g, 1);
  assert.ok(has(options(g), storm(g)));
  taxes(g, 2);
  assert.ok(!g.actions(2, ["tax"]).some((c) => c.kind === "tax"));
});

test("Psionic Storm tax: an empty supply gives nothing and still uses the turn's tax", () => {
  const g = start({ id: "storm", gate: s("3.0") });
  fleet(g);
  g.fresh[s("3.0")][0] = 1;
  g.supply.psionic = 0;
  taxes(g, 0);
  options(g);
  g.apply(storm(g));
  assert.equal(held(g.players[0]), 0);
  assert.ok(!g.actions(0, ["tax"]).some((c) => c.kind === "tax"));
});

for (const roll of [3, 2])
  test(`Psionic Storm cleanup: a ${roll} against 2 Psionic in the supply ${roll > 2 ? "hits every ship in the cluster" : "hits nothing"}`, () => {
    const g = start({ id: "storm", gate: s("3.0") }, [5], roll);
    g.supply.psionic = 2;
    g.players[0].slots[0] = "psionic";
    g.players[0].slots[1] = "fuel";
    g.fresh[s("3.0")][0] = 1;
    g.damaged[s("3.1")][1] = 1;
    g.players[1].ships = 14;
    g.fresh[s("4.1")][2] = 1;
    g.wrap();
    assert.deepEqual([g.damaged[s("3.0")][0], g.damaged[s("3.1")][1], g.players[1].ships, g.fresh[s("4.1")][2]], roll > 2 ? [1, 0, 15, 1] : [0, 1, 14, 1]);
    assert.ok(g.players.every((p) => p.trophies.every((t) => !t[SHIP])));
    assert.deepEqual([g.feature!.gate, g.players[0].slots.slice(0, 2), g.supply.psionic], [s("4.0"), [null, "fuel"], 3]);
  });

test("Psionic Storm out-of-play move: it goes to the next gate in play", () => {
  const g = start({ id: "storm", gate: s("6.0") }, [0, 1]);
  g.wrap();
  assert.equal(g.feature!.gate, s("3.0"));
});

test("a clone's Feature is its own", () => {
  const g = start({ id: "storm", gate: s("1.0") });
  g.clone().wrap();
  assert.equal(g.feature!.gate, s("1.0"));
});

/** A Vaults position for `players` with Vaults only at `systems`, damaged where the name ends in "!", and `row` face up. */
function dig(systems: string[], row = ["KA01", "KA09", "KA05"], players = 3) {
  const from = new Game({ players, rng: mulberry32(1), first: 0, feature: "vaults" });
  const g = blank(players);
  Object.assign(g, { feature: { id: "vaults", row: row.slice() }, trove: from.trove, fresh: from.fresh.map((r) => r.map(() => 0)), damaged: from.damaged.map((r) => r.map(() => 0)) });
  g.players.forEach((p, i) => (p.trophies = from.players[i].trophies.map((t) => t.slice())));
  for (const x of systems) g.buildings[s(x.replace("!", ""))][0] = { owner: g.n, kind: "city", damaged: x.endsWith("!") };
  fleet(g);
  return g;
}
/** `seat`'s turn past the Prelude, and what it may do. */
function acts(g: Game, seat: number, suit: Parameters<typeof turn>[2]) {
  turn(g, seat, suit);
  g.stack = [{ t: "act", seat }];
  return g.decision()?.options ?? [];
}
const unearth: Choice = { kind: "unearth", system: s("1.2"), slot: 0 };
/** Skirmish dice that all hit, or all miss. */
const strike = (hit: boolean) => () => (DICE.skirmish.findIndex((f) => !!f.hit === hit) + 0.5) / 6;

test("Lost Vaults setup: a fresh Vault in one slot of each empty planet in play, and that many artifacts, no artifact twice", () => {
  for (const players of [2, 3, 4])
    for (const leaders of [false, true]) {
      const g = new Game({ players, rng: mulberry32(7), feature: "vaults", leaders, artifacts: leaders });
      const taken = new Set(g.setup.seats.flat());
      g.buildings.forEach((bs, x) => assert.equal(bs.filter((b) => b?.owner === g.n && b.kind === "city" && !b.damaged).length, +(!!TYPE[x] && !g.blocked[x] && !taken.has(x))));
      const all = [...g.feature!.row!, ...g.trove!.offers.map((o) => o.artifact)];
      assert.equal(g.feature!.row!.length, g.buildings.flat().filter((b) => b?.owner === g.n).length);
      assert.equal(new Set(all).size, all.length);
    }
  // 11 artifacts: 5 for the players, and 6 of the 8 the Vaults would get
  assert.equal(new Game({ players: 5, rng: mulberry32(7), feature: "vaults", leaders: true, artifacts: true }).feature!.row!.length, 6);
});

test("Lost Vaults Vault: it fills its slot, taxes without a Captive once a turn, and can't be repaired", () => {
  const g = dig(["1.2!"]);
  g.fresh[s("1.2")][0] = 2;
  assert.ok(!acts(g, 0, "construction").some((c) => (c.kind === "build" || c.kind === "repair") && c.system === s("1.2")));
  const tax: Choice = { kind: "tax", system: s("1.2"), slot: 0 };
  assert.ok(has(acts(g, 0, "administration"), tax));
  g.apply(tax);
  assert.deepEqual([held(g.players[0], "fuel"), g.players[0].captives], [1, [0, 0, 0]]);
  assert.ok(!has(options(g), tax));
  g.fresh[s("1.2")][1] = 2;
  assert.ok(!has(acts(g, 0, "administration"), tax));
});

for (const hit of [true, false])
  test(`Lost Vaults Unearth: the artifact comes first, and ${hit ? "a hit destroys the Vault and provokes Outrage" : "a miss leaves the Vault damaged"}`, () => {
    const g = dig(["1.2"]);
    g.fresh[s("1.2")][0] = 1;
    g.players[0].slots[0] = "fuel";
    give(g, 0, "BC06");
    g.court[0].agents[0] = 1;
    g.rng = strike(hit);
    assert.ok(has(acts(g, 0, "construction"), unearth));
    g.apply(unearth);
    assert.deepEqual([g.trove!.artifacts.map((a) => a.seat), g.feature!.row!.length, g.turn!.pips], [[0], 2, 2]);
    g.decision();
    const [p] = g.players;
    assert.deepEqual([g.buildings[s("1.2")][0], p.outrage, p.slots[0], ids(p)], hit ? [null, ["fuel"], null, []] : [{ owner: 3, kind: "city", damaged: true }, [], "fuel", ["BC06"]]);
    assert.ok(p.trophies.flat().every((k) => !k) && g.court[0].agents[0] === 1);
    turn(g, 0, "construction");
    assert.equal(has(g.actions(0, ["build"]), { kind: "build", system: s("1.2"), piece: "city" }), hit);
  });

test("Lost Vaults Unearth: a damaged Vault can't be, one you don't control can't be, and an empty row still can", () => {
  const g = dig(["1.2!"]);
  g.fresh[s("1.2")][0] = 1;
  assert.ok(!has(acts(g, 0, "construction"), unearth));
  g.buildings[s("1.2")][0]!.damaged = false;
  g.fresh[s("1.2")][1] = 1;
  assert.ok(!has(acts(g, 0, "construction"), unearth));
  g.fresh[s("1.2")][1] = 0;
  g.feature!.row = [];
  g.rng = strike(false);
  assert.ok(has(acts(g, 0, "construction"), unearth));
  g.apply(unearth);
  assert.deepEqual([g.buildings[s("1.2")][0]!.damaged, g.trove!.artifacts.length], [true, 0]);
});

test("Lost Vaults Unearth: taking Ancient Prophecy writes its ambition down, and Empath's Vision may reroll the die", () => {
  const g = dig(["1.2"], ["KA10"]);
  g.fresh[s("1.2")][0] = 1;
  g.players[0].lore.push("L19");
  g.markers[0].box = "empath";
  g.rng = strike(true);
  acts(g, 0, "construction");
  g.apply(unearth);
  assert.ok(options(g).every((c) => c.kind === "prophesy"));
  g.apply({ kind: "prophesy", ambition: "tyrant" });
  assert.deepEqual(options(g), [{ kind: "stop" }, { kind: "reroll", hits: 1, blanks: 0 }]);
  g.rng = strike(false);
  g.apply({ kind: "reroll", hits: 1, blanks: 0 });
  assert.deepEqual([g.trove!.artifacts[0].secret, g.buildings[s("1.2")][0]!.damaged, g.players[0].outrage], ["tyrant", true, []]);
});

const vaults = (o: Choice[]) => o.filter((c) => c.kind === "battle" && c.defender === 3);
test("Lost Vaults (no id) Battle: the Vaults defend alone, raid dice allowed, and a destroyed Vault is a Trophy with Outrage and no Ransack", () => {
  const g = dig(["1.2!"]);
  g.fresh[s("1.2")][0] = 2;
  g.players[0].slots[0] = "fuel";
  g.court[0].agents[1] = 1;
  assert.ok(vaults(acts(g, 0, "aggression")).some((c) => c.kind === "battle" && c.raid));
  assert.ok(!options(g).some((c) => c.kind === "battle" && c.defender !== 3 && c.system === s("1.2")));
  g.rng = strike(true);
  g.apply({ kind: "battle", system: s("1.2"), defender: 3, assault: 0, skirmish: 1, raid: 0 });
  g.decision();
  assert.deepEqual([g.players[0].trophies[3][CITY], g.count("warlord", 0), g.players[0].outrage, g.court[0].agents[1], g.buildings[s("1.2")][0]], [1, 1, ["fuel"], 1, null]);
  // scoring Warlord returns it
  g.amnesty("warlord");
  assert.equal(g.count("warlord", 0), 0);
});

test("Lost Vaults (no id) Battle: a player's defending pieces take in the Vault, so it allows raid dice, and destroying it ransacks them", () => {
  const g = dig(["1.1!"]);
  g.fresh[s("1.1")][0] = 2;
  g.buildings[s("1.1")][1] = { owner: 1, kind: "city", damaged: true };
  g.buildings[s("5.1")][0] = { owner: 1, kind: "city", damaged: false };
  g.court[0].agents[1] = 1;
  assert.ok(acts(g, 0, "aggression").some((c) => c.kind === "battle" && c.defender === 1 && c.raid));
  g.rng = strike(true);
  g.apply({ kind: "battle", system: s("1.1"), defender: 1, assault: 0, skirmish: 1, raid: 0 });
  assert.deepEqual(options(g), [
    { kind: "hit", target: "damaged city", vault: true },
    { kind: "hit", target: "damaged city" },
  ]);
  g.apply(options(g)[0]);
  g.decision();
  assert.equal(g.players[0].trophies[1][AGENT], 1);
  assert.deepEqual([g.players[0].trophies[3][CITY], g.players[0].outrage, g.buildings[s("1.1")][1]?.owner], [1, ["weapon"], 1]);
  // a lone ship beside a Vault: raid dice too
  const lone = dig(["1.2"]);
  lone.fresh[s("1.2")][0] = 2;
  lone.damaged[s("1.2")][1] = 1;
  lone.buildings[s("5.1")][0] = { owner: 1, kind: "city", damaged: false };
  assert.ok(acts(lone, 0, "aggression").some((c) => c.kind === "battle" && c.defender === 1 && c.raid));
});

test("L02 Fire Rifles: the Vaults may be the defender, and a destroyed one is a Trophy", () => {
  const g = dig(["1.2!"]);
  g.fresh[s("1.0")][0] = 1;
  g.players[0].lore.push("L02");
  const fire: Choice = { kind: "rifles", system: s("1.0"), target: s("1.2"), defender: 3 };
  assert.ok(has(acts(g, 0, "aggression"), fire));
  g.rng = strike(true);
  g.apply(fire);
  g.decision();
  assert.deepEqual([g.players[0].trophies[3][CITY], g.players[0].outrage], [1, ["fuel"]]);
});

test("L26 Annex, L01 Summon, L20 Empath's Bond: 'any city' takes in a Vault", () => {
  const g = dig(["1.2!"]);
  g.fresh[s("1.2")][0] = 1;
  g.players[0].lore.push("L26", "L01", "L20");
  g.markers[0].box = "tyrant";
  const annex: Choice = { kind: "annex", system: s("1.2"), slot: 0 };
  assert.ok(acts(g, 0, "construction").some((c) => c.kind === "build" && c.summon && c.system === s("1.2")));
  g.apply(annex);
  assert.deepEqual([g.buildings[s("1.2")][0], g.players[0].cities, g.players[0].outrage, g.count("warlord", 0)], [{ owner: 0, kind: "city", damaged: true }, 4, [], 0]);
  const bond = dig(["1.2"]);
  bond.players[0].lore.push("L20");
  bond.markers[0].box = "empath";
  assert.ok(acts(bond, 0, "administration").some((c) => c.kind === "tax" && c.system === s("1.2")));
});

test("LEAD13 Inspiring, BC23 Trade, BC29 Song of Freedom, KC18 Brainwasher: a Vault isn't a Rival city, and has no player board", () => {
  const g = dig(["1.2"]);
  g.vaults = true;
  g.fresh[s("1.2")][0] = 1;
  g.players[0].slots[0] = "relic";
  give(g, 0, "BC23");
  assert.ok(!acts(g, 0, "administration").some((c) => c.kind === "trade"));
  g.stack = [{ t: "song", seat: 0 }];
  assert.equal(g.decision(), null);
  give(g, 0, "KC18");
  g.stack = [{ t: "when", seat: 0, on: "seize", done: [] }];
  assert.equal(g.decision(), null);
  g.players[0].leader = "LEAD13";
  g.fresh[s("1.2")][1] = 1;
  assert.ok(!acts(g, 0, "administration").some((c) => c.kind === "tax" && c.system === s("1.2")));
});

test("LEAD10 Ruthless: a Vault it destroys provokes Outrage and is no Trophy", () => {
  const g = dig(["1.2!"]);
  g.fresh[s("1.2")][0] = 1;
  g.players[0].leader = "LEAD10";
  acts(g, 0, "administration");
  g.apply({ kind: "tax", system: s("1.2"), slot: 0 });
  g.apply(options(g).find((c) => c.kind === "tax")!);
  g.decision();
  assert.deepEqual([g.buildings[s("1.2")][0], g.players[0].outrage, held(g.players[0], "fuel"), g.count("warlord", 0)], [null, ["fuel"], 1, 0]);
});

test("LEAD10 Ruthless: taxing the Storm hits no building", () => {
  const g = start({ id: "storm", gate: s("3.0") });
  fleet(g);
  g.fresh[s("3.0")][0] = 1;
  g.players[0].leader = "LEAD10";
  taxes(g, 0);
  options(g);
  g.apply(storm(g));
  assert.ok(!options(g).some((c) => c.kind === "stop"));
});

test("KC15 Pillager Gang and KC28 Tax Riots reach the Vaults", () => {
  const g = dig(["1.2", "1.3!"]);
  g.vaults = true;
  g.fresh[s("1.2")][0] = 1;
  give(g, 0, "KC15");
  acts(g, 0, "administration");
  g.apply({ kind: "tax", system: s("1.2"), slot: 0 });
  assert.ok(has(options(g), { kind: "use", card: "KC15" }));
  g.apply({ kind: "use", card: "KC15" });
  g.decision();
  assert.deepEqual([held(g.players[0], "fuel"), g.buildings[s("1.2")][0]!.damaged, g.players[0].captives, g.turn!.pips], [2, true, [0, 0, 0], 2]);
  g.buildings[s("1.2")][0]!.damaged = false;
  g.revealed("KC28");
  assert.deepEqual([g.buildings[s("1.2")][0]!.damaged, g.buildings[s("1.3")][0], g.players[0].outrage], [true, null, []]);
});

test("Lost Vaults: cleanup does nothing, and an attacker's ship that a Vault's defense destroys goes home", () => {
  const g = dig(["1.2"]);
  g.players[0].slots[0] = "psionic";
  g.wrap();
  assert.deepEqual([g.players[0].slots[0], g.feature!.gate], ["psionic", undefined]);
  g.damaged[s("1.2")][0] = 2;
  g.players[0].ships = 12;
  acts(g, 0, "aggression");
  // an assault die's face with a hit on the attacker
  g.rng = () => (DICE.assault.findIndex((f) => f.self) + 0.5) / 6;
  g.apply({ kind: "battle", system: s("1.2"), defender: 3, assault: 1, skirmish: 0, raid: 0 });
  g.decision();
  assert.deepEqual([g.damaged[s("1.2")][0], g.players[0].ships], [1, 13]);
});

test("Psionic Storm cleanup discard: Ancient Holdings' slot too, but not a Guild card or Jade Box", () => {
  const g = start({ id: "storm", gate: s("3.0") });
  const [p] = g.players;
  p.lore.push("L13");
  p.slots[6] = "psionic";
  give(g, 0, "BC16");
  g.trove = { artifacts: [{ id: "KA01", seat: 0, resources: ["psionic"], tucked: [], secret: null, shown: false, adding: false, used: false, scored: [] }], offers: [], stack: [], peeks: [] };
  g.wrap();
  assert.deepEqual([p.slots[6], ids(p), g.trove.artifacts[0].resources], [null, ["BC16"], ["psionic"]]);
});

/** An empty position where the Void covers `over`, with `lost` ships on its card. */
function hollow(over: string[], { blocked = [] as number[], roll = 1, lost = [0, 0, 0] } = {}) {
  const g = start({ id: "void", covered: [], lost }, blocked, roll);
  g.fresh.push([0, 0, 0]);
  g.damaged.push([0, 0, 0]);
  g.buildings.push([]);
  g.adj.push([]);
  for (const x of over) g.engulf(s(x));
  return g;
}
const around = (g: Game) => g.adj[VOID].toSorted((a, b) => a - b);
const drains = (g: Game, seat: number) => g.actions(seat, ["tax"]).filter((c) => c.kind === "tax" && c.system === VOID);

test("The Void setup: one planet in play that no player starts on, and 2-player ambitions don't count it", () => {
  for (const players of [2, 3, 4, 5])
    for (let i = 0; i < 40; i++) {
      const g = new Game({ players, rng: mulberry32(i), feature: "void" });
      const plain = new Game({ players, rng: mulberry32(i), setup: g.setup });
      const [at, ...rest] = g.feature!.covered!;
      assert.ok(TYPE[at] && !g.setup.blocked.includes(cluster(at)) && !g.setup.seats.flat().includes(at) && !rest.length);
      assert.deepEqual([g.neutral, g.supply, g.feature!.lost], [plain.neutral, plain.supply, Array(players).fill(0)]);
    }
});

test("a random planet comes from the number and event dice, then clockwise to one that fits", () => {
  const g = blank();
  const roll = (number: number, event: number) => dice(number - 1, event - 1);
  // "To determine a random planet, roll the number and event dice."
  assert.equal(
    g.somewhere(roll(3, 2), () => true),
    s("3.2"),
  );
  // an event die has each planet ID symbol twice
  assert.equal(
    g.somewhere(roll(3, 5), () => true),
    s("3.2"),
  );
  // "If the Feature must go at one with no players and it has a player, go clockwise until you find an appropriate planet."
  assert.equal(
    g.somewhere(roll(3, 2), (x) => ![s("3.2"), s("3.3")].includes(x)),
    s("4.1"),
  );
  assert.equal(
    g.somewhere(roll(6, 3), (x) => x !== s("6.3")),
    s("1.1"),
  );
});

test("The Void setup: its planet has the dice's odds, so one after taken planets comes up more often", () => {
  const setup = SETUPS[0];
  const taken = setup.seats.flat();
  const fits = (x: number) => !setup.blocked.includes(cluster(x)) && !taken.includes(x);
  const planets = TYPE.flatMap((r, x) => (r ? [x] : []));
  const want = new Map<number, number>();
  for (let x of planets) {
    while (!fits(x)) x = planets[(planets.indexOf(x) + 1) % planets.length];
    want.set(x, (want.get(x) ?? 0) + 1 / planets.length);
  }
  const n = 4000;
  const got = new Map<number, number>();
  for (let i = 0; i < n; i++) {
    const [x] = new Game({ players: 2, rng: mulberry32(i), first: 0, setup, feature: "void" }).feature!.covered!;
    got.set(x, (got.get(x) ?? 0) + 1 / n);
  }
  assert.ok(Math.max(...want.values()) > 2 * Math.min(...want.values()));
  for (const x of planets) assert.ok(Math.abs((got.get(x) ?? 0) - (want.get(x) ?? 0)) < 0.025, `${x}: ${got.get(x)} for ${want.get(x)}`);
});

test("The Void adjacency: what the covered planets bordered, and no other gate", () => {
  assert.deepEqual(around(hollow(["1.2"])), ["1.0", "1.1", "1.3"].map(s));
  const g = hollow(["1.2", "2.3"]);
  assert.deepEqual(around(g), ["1.0", "1.1", "1.3", "2.0", "2.2", "3.1"].map(s));
  assert.ok(!g.adj[s("1.1")].includes(s("1.3")));
  for (const x of around(g)) assert.ok(g.adj[x].includes(VOID) && !g.adj[x].includes(s("1.2")) && !g.adj[x].includes(s("2.3")));
  // a border between two covered planets is inside the Void
  assert.deepEqual(around(hollow(["2.3", "3.1"])), ["2.0", "2.2", "3.0", "3.2"].map(s));
});

test("The Void single system: ships in either planet count together, and leave by either's borders", () => {
  const g = start({ id: "void", covered: [], lost: [0, 0, 0] });
  for (const rows of [g.fresh, g.damaged]) rows.push([0, 0, 0]);
  g.buildings.push([]);
  g.adj.push([]);
  fleet(g);
  g.fresh[s("1.1")][0] = 1;
  g.fresh[s("1.3")][0] = 1;
  g.damaged[s("1.3")][1] = 1;
  g.engulf(s("1.1"));
  g.engulf(s("1.3"));
  assert.deepEqual(
    [g.fresh[VOID], g.damaged[VOID], g.fresh[s("1.1")], g.fresh[s("1.3")]],
    [
      [2, 0, 0],
      [0, 1, 0],
      [0, 0, 0],
      [0, 0, 0],
    ],
  );
  turn(g, 0);
  assert.ok(has(g.actions(0, ["move"]), { kind: "move", from: VOID, to: s("1.2"), fresh: 2, damaged: 0 }));
  assert.ok(g.actions(0, ["battle"]).some((c) => c.kind === "battle" && c.system === VOID && c.defender === 1));
});

test("The Void not a planet: no building there without lore", () => {
  const g = hollow(["3.2"]);
  fleet(g);
  g.fresh[VOID][0] = 1;
  g.players[0].lore = ["L09"];
  g.players[0].slots[0] = "fuel";
  turn(g, 0, "construction");
  assert.ok(!g.actions(0, ["build"]).some((c) => c.kind === "build" && (c.system === VOID || c.system === s("3.2"))));
});

test("The Void Catapult: it passes through unless a Rival controls it", () => {
  for (const rival of [0, 3]) {
    const g = hollow(["1.2"]);
    fleet(g);
    g.buildings[s("1.1")][0] = { owner: 0, kind: "starport", damaged: false };
    g.fresh[s("1.1")][0] = 2;
    g.fresh[VOID][1] = rival;
    taxes(g, 0);
    turn(g, 0, "mobilization");
    options(g);
    g.apply({ kind: "move", from: s("1.1"), to: VOID, fresh: 2, damaged: 0 });
    assert.equal(options(g).some((c) => c.kind === "move" && c.from === VOID && c.to === s("1.3")) && g.stack.at(-1)!.t === "catapult", !rival);
  }
});

test("BC08 Gatekeepers: 2 more dice in the Void, and its Prelude places a ship there", () => {
  const g = hollow(["1.2"]);
  give(g, 0, "BC08");
  g.fresh[VOID][0] = 1;
  assert.equal(g.extraDice(0, VOID), 2);
  prelude(g, 0);
  const c = options(g).find((x) => x.kind === "prelude" && x.card === "BC08" && !x.empty)!;
  g.apply(c);
  assert.equal(g.fresh[VOID][0], 2);
  assert.equal(g.fresh[s("4.0")][0], 1);
});

test("BC26 Mass Uprising: a cluster's ships skip its covered planet, and the Void has no cluster", () => {
  const g = hollow(["3.1", "4.1"]);
  fleet(g);
  secure(g, 0, "BC26");
  assert.deepEqual(
    options(g).map((c) => c.kind === "cluster" && c.cluster),
    [0, 1, 2, 3, 4, 5],
  );
  g.apply({ kind: "cluster", cluster: 2 });
  assert.deepEqual(
    ["3.0", "3.1", "3.2", "3.3"].map((x) => g.fresh[s(x)][0]),
    [1, 0, 1, 1],
  );
  assert.equal(g.fresh[VOID][0], 0);
});

test("L08 Gate Ports and L11 Gate Stations: one of each in the whole Void, and its city has no type", () => {
  const g = hollow(["1.2", "2.3"]);
  fleet(g);
  g.fresh[VOID][0] = 2;
  g.buildings[s("1.1")][0] = { owner: 1, kind: "city", damaged: false };
  g.players[0].lore = ["L08", "L11"];
  turn(g, 0, "construction");
  const raise = (piece: "city" | "starport"): Choice => ({ kind: "build", system: VOID, piece });
  for (const piece of ["city", "starport"] as const) {
    assert.ok(has(g.actions(0, ["build"]), raise(piece)));
    g.act(0, raise(piece));
    assert.ok(!has(g.actions(0, ["build"]), raise(piece)));
  }
  g.act(0, { kind: "tax", system: VOID, slot: 0 });
  assert.equal(held(g.players[0]), 0);
  assert.equal(drains(g, 0).length, 5);
  g.fresh[s("1.1")][1] = 1;
  g.hop(1, { kind: "move", from: s("1.1"), to: VOID, fresh: 1, damaged: 0 }, false, 0);
  assert.equal(g.players[0].captives[1], 1);
});

test("The Void tax: only its controller, for any resource, once a turn, with no Captive, even from an empty supply", () => {
  const g = hollow(["1.2"]);
  fleet(g);
  g.fresh[VOID] = [1, 1, 0];
  taxes(g, 0);
  assert.equal(drains(g, 0).length, 0);
  g.fresh[VOID][0] = 2;
  g.supply.fuel = 0;
  assert.deepEqual(
    drains(g, 0).map((c) => c.kind === "tax" && c.as),
    ["material", "fuel", "weapon", "relic", "psionic"],
  );
  assert.equal(drains(g, 1).length, 0);
  options(g);
  g.apply({ kind: "tax", system: VOID, slot: -1, as: "relic" });
  assert.deepEqual([held(g.players[0], "relic"), g.players[0].captives, drains(g, 0).length], [1, [0, 0, 0], 0]);
  // L23 lifts the limit on cities, and the Void isn't one
  g.players[0].lore = ["L23"];
  g.markers[0].box = "warlord";
  assert.equal(drains(g, 0).length, 0);
  g.fresh[VOID] = [0, 2, 0];
  taxes(g, 1);
  options(g);
  g.apply({ kind: "tax", system: VOID, slot: -1, as: "fuel" });
  assert.deepEqual([held(g.players[1]), drains(g, 1).length], [0, 0]);
});

test("The Void ships: any ship destroyed there goes to the card, and a building is still a Trophy", () => {
  const g = hollow(["1.2"]);
  g.damaged[VOID] = [1, 1, 0];
  g.buildings[VOID].push({ owner: 1, kind: "starport", damaged: true });
  g.hit(VOID, 1, "damaged", 0);
  g.hit(VOID, 0, "damaged", 1);
  g.hit(VOID, 1, "damaged starport", 0);
  assert.deepEqual(
    [g.feature!.lost, g.damaged[VOID]],
    [
      [1, 1, 0],
      [0, 0, 0],
    ],
  );
  assert.deepEqual(
    [g.players[0].trophies[1], g.players[1].trophies[0]],
    [
      [0, 0, 1, 0],
      [0, 0, 0, 0],
    ],
  );
  assert.deepEqual(
    g.players.map((p) => p.ships),
    [15, 15, 15],
  );
});

test("L18 Survival Overrides and KA03: ships they destroy in the Void go to the card", () => {
  const g = hollow(["1.2"]);
  g.fresh[VOID] = [1, 1, 0];
  turn(g, 0);
  g.act(0, { kind: "martyr", system: VOID, owner: 1 });
  assert.deepEqual([g.feature!.lost, g.players[0].trophies[1][SHIP], g.players[0].ships], [[1, 1, 0], 0, 15]);
  g.trove = { artifacts: [{ id: "KA03", seat: 0, used: false, resources: [], tucked: [], scored: [], secret: null, shown: false, adding: false }], offers: [], stack: [], peeks: [] };
  g.damaged[VOID] = [1, 2, 0];
  g.damaged[s("4.1")][1] = 1;
  g.wonder({ t: "when", seat: 0, on: "turn" } as never, { kind: "use", card: "KA03" });
  assert.deepEqual([g.feature!.lost, g.players[0].trophies[1][SHIP], g.players[0].ships], [[2, 3, 0], 1, 15]);
});

test("Void cleanup: the roll's ships come back fresh, all of them when there are fewer, and the rest wait", () => {
  const g = hollow(["1.2"], { roll: 4, lost: [2, 5, 0] });
  g.wrap();
  assert.deepEqual(
    [g.fresh[VOID], g.feature!.lost, g.players.map((p) => p.ships)],
    [
      [2, 4, 0],
      [0, 1, 0],
      [15, 15, 15],
    ],
  );
});

for (const [over, blocked, roll, next] of [
  [["1.2"], [], 2, "1.3"],
  [["1.2"], [], 3, "1.1"],
  [["6.3"], [], 4, "1.1"],
  [["1.1"], [], 1, "6.3"],
  [["2.3"], [2], 2, "4.1"],
  [["1.2", "1.1", "1.3"], [], 6, "2.1"],
  [["1.2", "1.1", "1.3"], [], 5, "6.3"],
] as const)
  test(`The Void closest planet: from ${over.join(", ")}${blocked.length ? " past an out-of-play cluster" : ""}, a ${roll} covers ${next}`, () => {
    const g = hollow([...over], { blocked: [...blocked], roll });
    g.wrap();
    assert.deepEqual(g.feature!.covered, [...over, next].map(s));
  });

test("Void cleanup: the covered planet's ships join the Void as they are, and its buildings go home with no Trophy, Outrage or Ransack", () => {
  const g = hollow(["2.3"], { roll: 2 });
  g.fresh[s("3.1")][0] = 2;
  g.damaged[s("3.1")][0] = 1;
  // Cloud Cities builds past the slot
  g.buildings[s("3.1")] = [
    { owner: 0, kind: "city", damaged: true },
    { owner: 1, kind: "city", damaged: false },
  ];
  g.buildings[VOID].push({ owner: 2, kind: "city", damaged: false });
  g.players[0].cities = 4;
  g.players[1].cities = 4;
  g.players[1].slots = ["fuel", "relic", "weapon", null, null, null];
  g.supply.fuel = g.supply.relic = g.supply.weapon = 4;
  const court = g.court.map((c) => c.card.id);
  g.wrap();
  assert.deepEqual([g.fresh[VOID][0], g.damaged[VOID][0], g.fresh[s("3.1")][0]], [2, 1, 0]);
  assert.deepEqual([g.players[0].cities, g.players[1].cities, g.buildings[s("3.1")].some(Boolean), g.buildings[VOID].length], [5, 5, false, 1]);
  assert.ok(g.players.every((p) => !p.outrage.length && p.trophies.flat().every((k) => !k)));
  assert.deepEqual(
    g.court.map((c) => c.card.id),
    court,
  );
  // the third resource has no slot left
  while (options(g)[0].kind === "discard") g.apply(options(g)[0]);
  assert.equal(held(g.players[1]), 2);
});

test("The Void supply empty: with all five markers down, only the ships come back", () => {
  const over = ["1.1", "1.2", "1.3", "2.1", "2.2"];
  const g = hollow(over, { roll: 3, lost: [3, 1, 0] });
  g.buildings[s("2.3")][0] = { owner: 1, kind: "city", damaged: false };
  g.wrap();
  assert.deepEqual([g.feature!.covered, g.fresh[VOID], !!g.buildings[s("2.3")][0]], [over.map(s), [3, 1, 0], true]);
});

test("a clone's Void is its own", () => {
  const g = hollow(["1.2"], { roll: 2, lost: [1, 0, 0] });
  const before = JSON.stringify([g.feature, g.adj, g.blocked, g.fresh]);
  g.clone().wrap();
  assert.equal(JSON.stringify([g.feature, g.adj, g.blocked, g.fresh]), before);
  assert.equal(VOID, SYSTEMS);
});

test("the Void's words: its place, its taxes on one line, and the log", () => {
  const g = hollow(["1.2"]);
  g.fresh[VOID][0] = 1;
  g.supply.fuel = 0;
  turn(g, 0, "administration");
  const who = (x: number) => `P${x}`;
  assert.deepEqual(
    drains(g, 0).map((c) => row(c, describe(g, 0, c, who))),
    ["material", "fuel (supply empty)", "weapon", "relic", "psionic"].map((r) => ["Tax the Void for", r]),
  );
  assert.equal(say("0 taxes 7.0", who, false, true), "P0 taxes the Void");
  assert.equal(say("the Void rolls 4 and covers 1.3", who, false, true), "The Void rolls 4 and covers 1 material");
  assert.equal(say("0 taxes 7.0", who), "P0 taxes the Twisted Passage");
});
