import assert from "node:assert/strict";
import { test } from "node:test";
import type { Game } from "./game.ts";
import { begins, type Line, look, recap } from "./recap.ts";
import { blank, fleet, s, turn } from "./test.ts";

const who = (k: number) => ["Red", "Teal", "Gold", "White", "the Blight"][k];
const text = (lines: Line[]) => lines.map((l) => [l.text, l.more].filter(Boolean).join(", "));

/** What each of `turns` does on a 3-player map, as Red's recap. */
function told(start: (g: Game) => void, ...turns: [seat: number, does: (g: Game) => void, ...lines: string[]][]) {
  const g = blank(3);
  fleet(g);
  start(g);
  return recap(
    turns.map(([seat, does, ...lines]) => {
      const from = look(g, 0);
      does(g);
      return { seat, from, to: look(g, 0), lines };
    }),
    0,
    who,
  );
}
const x = s("2.1");
const set = (g: Game, fresh: number[], damaged = [0, 0, 0]) => ((g.fresh[x] = fresh), (g.damaged[x] = damaged));

test("recap: a system that changes hands twice gets one line, for the last change, with the ships there now", () => {
  const lines = told((g) => set(g, [2, 1, 1]), [1, (g) => set(g, [1, 3, 1]), "1 destroys 0's ship at 2.1"], [2, (g) => set(g, [0, 3, 4]), "2 destroys 0's ship at 2.1"]);
  assert.deepEqual(text(lines), ["Teal destroyed your ship at 2 psionic", "Gold took control of 2 psionic, destroyed your ship"]);
  assert.deepEqual(
    lines[1].ships?.map((k) => [k.seat, k.fresh]),
    [
      [2, 4],
      [1, 3],
    ],
  );
});

test("recap: control you lose and regain before your turn says nothing", () => {
  assert.deepEqual(
    told((g) => set(g, [2, 1, 1]), [1, (g) => set(g, [2, 3, 1])], [2, (g) => set(g, [2, 0, 1])]),
    [],
  );
});

test("recap: a tie breaks control, and damaged ships show apart", () => {
  const [line] = told((g) => set(g, [3, 2, 0]), [1, (g) => set(g, [2, 2, 0], [1, 0, 0]), "1 damages 0's ship at 2.1"]);
  assert.deepEqual([line.text, line.more], ["Teal broke your control of 2 psionic", "damaged your ship"]);
  assert.deepEqual(line.ships, [
    { seat: 0, fresh: 2, damaged: 1 },
    { seat: 1, fresh: 2, damaged: 0 },
  ]);
});

test("recap: only what's stolen from you, and only your agents", () => {
  const lines = told(() => {}, [1, (g) => ((g.players[1].captives[0] = 2), (g.players[1].captives[2] = 1)), "1 steals relic from 0", "1 steals relic from 0", "1 steals fuel from 2", "1 steals BC10 from 0"]);
  assert.deepEqual(text(lines), ["Teal stole your 2 relic and Spacing Union", "Teal captured 2 of your agents"]);
});

test("recap: a loss names who the log names, not whose turn it is", () => {
  const hurt = (g: Game) => set(g, [0, 3, 0], [1, 0, 0]);
  const start = (g: Game) => set(g, [1, 3, 0]);
  assert.deepEqual(text(told(start, [1, hurt, "4 damages 0's ship at 2.1"])), ["The Blight damaged your ship at 2 psionic"]);
  assert.deepEqual(text(told(start, [1, hurt])), ["Your ship damaged at 2 psionic"]);
});

test("recap: an ambition's line says its markers and everyone's counts, and a second marker says so", () => {
  const declare = (k: number) => (g: Game) => (g.markers[k].box = "tyrant");
  const start = (g: Game) => ((g.players[0].captives = [0, 1, 0]), (g.players[1].captives = [0, 0, 3]));
  const [first] = told(start, [1, declare(0)]);
  assert.equal(first.text, "Tyrant declared: 2nd");
  assert.deepEqual(
    first.counts?.map((c) => [c.seat, c.k, c.place]),
    [
      [1, 3, 1],
      [0, 1, 2],
    ],
  );
  const again = told((g) => (start(g), declare(0)(g)), [1, declare(1)]);
  assert.deepEqual([text(again), again[0].markers?.length], [["Tyrant declared again"], 2]);
  assert.deepEqual(text(told((g) => (start(g), declare(0)(g)), [1, (g) => (g.players[0].captives = [0, 4, 0])])), ["Tyrant: 2nd → 1st"]);
});

test("recap: your own turn says what didn't happen, and control of systems you're still in", () => {
  const lines = told((g) => set(g, [3, 2, 0]), [0, (g) => (set(g, [2, 2, 0]), (g.fresh[s("5.1")] = [2, 0, 0])), "0 gains no weapon: supply empty", "1 gains no fuel: supply empty"]);
  assert.deepEqual(text(lines), ["Gains no weapon: supply empty", "You lost control of 2 psionic"]);
});

test("recap: a turn whose only play the engine made begins with its first action", () => {
  const g = blank(3);
  turn(g, 1);
  g.stack = [{ t: "act", seat: 1 }];
  assert.deepEqual([begins(g, 1, 0), begins(g, 1, 1), begins(g, 2, 0)], [true, false, false]);
});

test("recap: a piece gone without a word is lost, since nothing says who destroyed it", () => {
  const swap = (g: Game) => ((g.fresh[x] = [1, 0, 4]), (g.damaged[x] = [0, 0, 0]));
  assert.deepEqual(text(told((g) => set(g, [2, 0, 4]), [2, swap])), ["You lost your ship at 2 psionic"]);
});

test("recap: ships you move on another's turn aren't lost", () => {
  const sensors = (g: Game) => (set(g, [0, 1, 0]), (g.fresh[s("2.2")] = [3, 0, 0]));
  assert.deepEqual(text(told((g) => set(g, [4, 1, 0]), [1, sensors, "1 destroys 0's ship at 2.2"])), ["Teal took control of 2 psionic", "You gained control of 2 weapon", "Teal destroyed your ship at 2 weapon"]);
});
