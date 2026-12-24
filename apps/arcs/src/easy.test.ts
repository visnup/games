import assert from "node:assert/strict";
import test from "node:test";
import { easy } from "./easy.ts";
import { Game, mulberry32 } from "./game.ts";

test("Easy never acts in the Prelude, assaults, or battles without twice the ships", () => {
  let battles = 0;
  for (let seed = 1; seed <= 40; seed++) {
    const g = new Game({ players: 2 + (seed % 4), rng: mulberry32(seed), leaders: seed % 2 === 0 });
    for (let d = g.decision(); d; d = g.decision()) {
      const c = d.options[easy.choose(g, d)];
      const others = d.options.some((o) => !["battle", "prelude", "spend"].includes(o.kind));
      if (others) assert.ok(c.kind !== "prelude" && c.kind !== "spend", `seed ${seed} picked ${c.kind}`);
      if (c.kind === "battle" && others) {
        battles++;
        const theirs = g.ships(c.system, c.defender);
        assert.equal(c.assault, 0);
        assert.ok(g.fresh[c.system][d.seat] >= 2 * theirs, `seed ${seed} battled ${theirs}`);
        assert.ok(!theirs || !c.raid);
      }
      g.apply(c);
    }
  }
  assert.ok(battles > 40);
});
