import assert from "node:assert/strict";
import test from "node:test";
import { hard } from "./hard.ts";
import { replay } from "./replay.ts";

test("a game replays the same from its picks", () => {
  for (const players of [2, 3, 4]) {
    const setup = { players, seed: players * 7, bots: Array(players).fill("hard") };
    const played = replay(setup, [], { hard });
    assert.equal(played.decision, null);
    const again = replay({ ...setup, bots: Array(players).fill(false) }, played.made);
    assert.equal(again.decision, null);
    assert.equal(again.game.winner, played.game.winner);
    assert.deepEqual(
      again.game.players.map((p) => p.power),
      played.game.players.map((p) => p.power),
    );
  }
});

test("a replay stops at a person's decision", () => {
  const { decision, n, made } = replay({ players: 3, seed: 1, bots: [false, "default", "default"] }, []);
  assert.ok(decision && decision.seat === 0);
  assert.equal(made.length, n);
});
