import assert from "node:assert/strict";
import { test } from "node:test";
import { mulberry32 } from "kit/rng.ts";
import { Campaign } from "../campaign.ts";
import { Game } from "../game.ts";
import { moving } from "./moving.ts";

const fleets = (g: Game) => [g.fresh, g.damaged].map((x) => x.map((s) => [...s]));

/** Plays a random game, checking the ships in every move's systems after it. */
function check(g: Game, seed: number) {
  const rng = mulberry32(seed);
  let moves = 0;
  for (let d = g.decision(), i = 0; d && i < 4000; d = g.decision(), i++) {
    const c = d.options[Math.floor(rng() * d.options.length)];
    const m = moving(g, d.seat, c);
    const [fresh, damaged] = fleets(g);
    const broken = g instanceof Campaign ? g.passages.length : 0;
    g.apply(c);
    // Breaking Gates sends everyone's ships on to the Twisted Passage
    if (!m || (g instanceof Campaign && g.passages.length !== broken)) continue;
    moves++;
    for (const f of m.fleets) {
      assert.equal(g.fresh[m.from][f.seat], fresh[m.from][f.seat] - f.fresh);
      assert.equal(g.damaged[m.from][f.seat], damaged[m.from][f.seat] - f.damaged);
      assert.equal(g.fresh[m.to][f.seat], fresh[m.to][f.seat] + f.fresh);
      if (f.flagship) assert.equal((g as Campaign).flagship[f.seat]!.system, m.to);
    }
  }
  return moves;
}

test("a move's ships are the ones the engine moves", () => {
  let moves = 0;
  for (let seed = 1; seed <= 12; seed++) moves += check(new Game({ players: 2 + (seed % 3), rng: mulberry32(seed) }), seed);
  for (let seed = 1; seed <= 12; seed++) moves += check(new Campaign({ players: 2 + (seed % 3), rng: mulberry32(seed), first: 0 }), seed);
  assert.ok(moves > 200);
});
