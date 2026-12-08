import assert from "node:assert/strict";
import { test } from "node:test";
import { check } from "./game.test.ts";
import { Game, mulberry32 } from "./game.ts";
import { redeal } from "./search.ts";

test("a redeal keeps every piece and the decider's options", () => {
  for (let seed = 1; seed <= 40; seed++) {
    const g = new Game({ players: 2 + (seed % 3), rng: mulberry32(seed) });
    for (let d = g.decision(); d; d = g.decision()) {
      const c = redeal(g, d.seat, seed);
      check(c);
      const e = c.decision()!;
      assert.equal(e.seat, d.seat);
      assert.deepEqual(
        e.options.map((o) => o.kind),
        d.options.map((o) => o.kind),
      );
      g.apply(d.options[Math.floor(g.rng() * d.options.length)]);
    }
  }
});
