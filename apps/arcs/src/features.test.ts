import assert from "node:assert/strict";
import { test } from "node:test";
import { load, save } from "./board.ts";
import { FEATURES } from "./features.ts";
import { type Choice, Game, mulberry32, SHIP } from "./game.ts";
import { adjacency, cluster, isGate } from "./map.ts";
import { blank, fleet, has, held, s, turn } from "./test.ts";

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
