import assert from "node:assert/strict";
import { test } from "node:test";
import { type Choice, DEAL, Game, LINKS, MIDDLE, type Mode, mulberry32, TRIO, value } from "./game.ts";
import { defaultPolicy, easyPolicy, View } from "./players.ts";
import { playouts, sample } from "./strategies.ts";

/** Card ids for values, taking each value's copies in order. */
function ids(...values: number[]) {
  const used = Array(13).fill(0);
  return values.map((v) => (v - 1) * 3 + used[v]++);
}

/** A game of hands and middle given by value. Cards not named go in the middle after these. */
function setup(hands: number[][], middle: number[] = [], mode: Mode = "simple") {
  const g = new Game({ players: hands.length, mode, rng: mulberry32(1) });
  const all = ids(...hands.flat(), ...middle);
  let i = 0;
  g.hands = hands.map((h) => all.slice(i, (i += h.length)).sort((a, b) => a - b));
  g.middle = all.slice(i);
  for (let id = 0; id < 36; id++) if (!all.includes(id)) g.middle.push(id);
  g.where.fill(MIDDLE);
  g.hands.forEach((h, s) => h.forEach((id) => (g.where[id] = s)));
  return g;
}

const low = (seat: number): Choice => ({ kind: "low", seat });
const high = (seat: number): Choice => ({ kind: "high", seat });
const mid = (i: number): Choice => ({ kind: "mid", i });

test("deals by player count", () => {
  for (const players of [3, 4, 5, 6]) {
    const g = new Game({ players, rng: mulberry32(players) });
    assert.deepEqual(
      g.hands.map((h) => h.length),
      Array(players).fill(DEAL[players][0]),
    );
    assert.equal(g.middle.length, DEAL[players][1]);
    assert.deepEqual(
      [...g.hands.flat(), ...g.middle].sort((a, b) => a - b),
      [...Array(36).keys()],
    );
    for (const h of g.hands)
      assert.deepEqual(
        h,
        [...h].sort((a, b) => a - b),
      );
  }
});

test("links are the numbers on the cards", () => {
  assert.deepEqual(LINKS[2], [5, 9]);
  assert.deepEqual(LINKS[3], [4, 10]);
  assert.deepEqual(LINKS[6], [1]);
  assert.deepEqual(LINKS[11], [4]);
  assert.deepEqual(LINKS[12], [5]);
  assert.deepEqual(LINKS[7], []);
});

test("a mismatch ends the turn and returns the cards", () => {
  const g = setup(
    [
      [1, 5, 9],
      [3, 4, 8],
      [2, 6, 10],
    ],
    [11, 12, 12],
  );
  g.apply(low(1));
  g.apply(low(2));
  assert.deepEqual(g.revealed, []);
  assert.equal(g.turn, 1);
  assert.deepEqual(g.hands[1].map(value), [3, 4, 8]);
  assert.equal(g.seen[g.hands[1][0]], 1);
  assert.equal(g.seen[g.hands[2][0]], 1);
});

test("the next lowest card follows the lowest, and a trio ends the turn", () => {
  const g = setup(
    [
      [3, 4],
      [2, 2, 9],
      [5, 6],
    ],
    [2],
  );
  g.apply(mid(0));
  g.apply(low(1));
  g.apply(low(1));
  assert.deepEqual(g.trios[0], [2]);
  assert.deepEqual(g.hands[1].map(value), [9]);
  assert.equal(g.middle.length, 36 - 8);
  for (const id of ids(2, 2, 2)) assert.equal(g.where[id], TRIO);
  assert.equal(g.turn, 1);
  assert.equal(g.over, false);
});

test("revealing your own hand and the high end", () => {
  const g = setup([
    [1, 10, 10],
    [3, 10],
    [4, 5],
  ]);
  g.apply(high(0));
  g.apply(high(1));
  g.apply(high(0));
  assert.deepEqual(g.trios[0], [10]);
  assert.deepEqual(g.hands[0].map(value), [1]);
});

test("the 7 trio wins at once", () => {
  const g = setup([[7, 7, 7], [1], [2]]);
  g.apply(low(0));
  g.apply(low(0));
  g.apply(low(0));
  assert.equal(g.winner, 0);
  assert.equal(g.decision(), undefined);
});

test("three trios win in simple mode", () => {
  const g = setup([[1, 1, 1], [2], [3]]);
  g.trios[0] = [4, 9];
  for (let i = 0; i < 3; i++) g.apply(low(0));
  assert.equal(g.winner, 0);
});

test("two linked trios win in spicy mode", () => {
  const g = setup([[2, 2, 2, 3, 3, 3], [5], [6]], [], "spicy");
  g.trios[0] = [4, 8];
  for (let i = 0; i < 3; i++) g.apply(low(0));
  assert.equal(g.winner, undefined, "2 links to 5 and 9, not 4 or 8");
  g.turn = 0;
  for (let i = 0; i < 3; i++) g.apply(low(0));
  assert.equal(g.winner, 0, "3 links to 4");
});

test("an empty hand offers nothing, and its player still plays", () => {
  const g = setup([[], [1, 2], [3]]);
  const d = g.decision()!;
  assert.equal(d.seat, 0);
  assert.ok(!d.options.some((c) => c.kind !== "mid" && c.seat === 0));
  assert.ok(!d.options.some((c) => c.kind === "high" && c.seat === 2), "one card is only the low end");
});

test("a view knows only its own hand and what was revealed", () => {
  const g = setup([
    [1, 5, 9],
    [3, 4, 8],
    [2, 6, 10],
  ]);
  g.apply(low(1));
  g.apply(high(2));
  const v = new View(g, 0);
  assert.ok(v.knows(g.hands[0][1]));
  assert.ok(v.knows(g.hands[1][0]));
  assert.ok(!v.knows(g.hands[1][1]));
  assert.ok(!new View(g, 0, 0).knows(g.hands[1][0]));
  assert.equal(v.chance(low(1), 3), 1);
  // after the 3, seat 1's next lowest is an unknown card from 3 up
  v.push(low(1));
  let total = 0;
  for (let x = 1; x <= 12; x++) total += v.chance(low(1), x);
  assert.ok(Math.abs(total - 1) < 1e-9);
  assert.equal(v.chance(low(1), 2), 0);
  v.pop();
  assert.equal(v.chance(low(1), 3), 1);
});

/** Every card in exactly one place, trios matching `where`, and every hand in order. */
function check(g: Game, label: string) {
  const count = Array(36).fill(0);
  for (const id of [...g.hands.flat(), ...g.middle]) count[id]++;
  g.hands.forEach((h, s) => h.forEach((id) => assert.equal(g.where[id], s, label)));
  for (const t of g.trios)
    for (const v of t)
      for (let c = 0; c < 3; c++) {
        assert.equal(g.where[(v - 1) * 3 + c], TRIO, label);
        count[(v - 1) * 3 + c]++;
      }
  assert.ok(
    count.every((n) => n === 1),
    label,
  );
  for (const h of g.hands) for (let i = 1; i < h.length; i++) assert.ok(value(h[i - 1]) <= value(h[i]), label);
}

test("every card is in one place after every decision, and games end", () => {
  for (let seed = 1; seed <= 300; seed++) {
    const players = 3 + (seed % 4);
    const policy = [undefined, defaultPolicy, easyPolicy][seed % 3];
    const g = new Game({ players, mode: seed % 2 ? "spicy" : "simple", rng: mulberry32(seed), policies: policy });
    for (let d = g.decision(); d; d = g.decision()) {
      g.apply(d.options[(policy ?? { choose: () => Math.floor(g.rng() * d.options.length) }).choose(g, d)]);
      check(g, `seed ${seed}`);
    }
    if (policy) assert.notEqual(g.winner, undefined, `seed ${seed} ended without a winner`);
  }
});

test("a sample deals again only what the seat can't see, and plays out apart from the game", () => {
  for (let seed = 1; seed <= 30; seed++) {
    const g = new Game({ players: 3 + (seed % 4), rng: mulberry32(seed), policies: defaultPolicy });
    for (let d = g.decision(); d; d = g.decision()) {
      const before = JSON.stringify([g.hands, g.middle, g.trios, [...g.where], g.revealed]);
      const h = sample(g, d.seat, mulberry32(seed), defaultPolicy);
      check(h, `seed ${seed}`);
      const view = new View(g, d.seat);
      g.hands.forEach((hand, s) => hand.forEach((id, i) => view.knows(id) && assert.equal(h.hands[s][i], id)));
      g.middle.forEach((id, i) => view.knows(id) && assert.equal(h.middle[i], id));
      h.apply(d.options[0]);
      h.run();
      assert.equal(JSON.stringify([g.hands, g.middle, g.trios, [...g.where], g.revealed]), before);
      g.apply(d.options[defaultPolicy.choose(g, d)]);
    }
  }
});

test("a sample keeps each hand's order when two gaps compete for the same cards", () => {
  const s = 1152614748;
  const policies = [defaultPolicy, playouts(32, s, defaultPolicy, 1), defaultPolicy];
  new Game({ players: 3, rng: mulberry32(s), policies }).run();
});
