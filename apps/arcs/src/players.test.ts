import assert from "node:assert/strict";
import test from "node:test";
import { Game, mulberry32 } from "./game.ts";
import { hard } from "./hard.ts";
import { defaultPolicy, heuristic, picking } from "./players.ts";
import type { Choice, Decision } from "./game.ts";

test("a step runs only on decisions with a kind it picks, past 64 kinds", () => {
  const kinds = Array.from({ length: 100 }, (_, i) => `test${i}` as Choice["kind"]);
  heuristic(...kinds.map((k) => picking([k], () => undefined)));
  let ran = 0;
  const last = picking([kinds[99]], () => (ran++, 0));
  const p = heuristic(last);
  const d = (kind: Choice["kind"]): Decision => ({ seat: 0, options: [{ kind } as Choice, { kind } as Choice] });
  const g = new Game({ players: 2, rng: mulberry32(1) });
  p.choose(g, d(kinds[35]));
  p.choose(g, d("pass"));
  assert.equal(ran, 0);
  p.choose(g, d(kinds[99]));
  assert.equal(ran, 1);
});

test("default players finish every game, at 2 to 4 players", () => {
  for (const players of [2, 3, 4])
    for (let i = 0; i < 50; i++) {
      const g = new Game({ players, rng: mulberry32(i), policies: defaultPolicy }).run();
      assert.ok(g.over && g.winner !== null);
    }
});

test("learned players finish every game, at 2 to 4 players", () => {
  for (const players of [2, 3, 4])
    for (let i = 0; i < 20; i++) {
      const g = new Game({ players, rng: mulberry32(i), policies: hard }).run();
      assert.ok(g.over && g.winner !== null);
    }
});
