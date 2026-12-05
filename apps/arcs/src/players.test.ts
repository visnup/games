import assert from "node:assert/strict";
import test from "node:test";
import { Game, mulberry32 } from "./game.ts";
import { hard } from "./hard.ts";
import { defaultPolicy } from "./players.ts";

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
