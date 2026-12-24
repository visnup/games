import assert from "node:assert/strict";
import test from "node:test";
import { dice } from "./dice.ts";
import { DICE } from "./game.ts";
import { replay } from "./replay.ts";

test("the dice shown add up to each battle's roll, rerolls included", () => {
  let [battles, rerolls, intercepts] = [0, 0, 0];
  for (let seed = 1; seed <= 150; seed++) {
    const picks: Parameters<typeof dice>[0] = [];
    let last = -1;
    let reticle = -1;
    const check = (line: string) => {
      const roll = line.match(/^\d battles \d at [\d.]+: (\{.*\})$/);
      if (!roll) return;
      const thrown = last < 0 ? [] : dice(picks, last);
      // Signal Breaker and Mirror Plating change intercepts after the roll
      for (const k of ["hit", "self", "building", "key"] as const)
        assert.equal(
          thrown.reduce((n, d) => n + DICE[d.kind][d.face][k], 0),
          JSON.parse(roll[1])[k],
          `seed ${seed}: ${line}`,
        );
      battles++;
      if (thrown.some((d) => !d.fresh)) rerolls++;
      last = -1;
    };
    replay({ players: 4, seed, leaders: true, bots: Array(4).fill("default") }, [], {}, (g, _, choice) => {
      g.log ??= (line) => {
        // the number in the reticle is the hits an intercept lands
        if (/^\d battles /.test(line)) reticle = g.battle!.roll.intercept ? g.interception() : -1;
        const landed = line.match(/^\d intercepts for (\d+)$/);
        if (landed) (assert.equal(+landed[1], reticle), intercepts++);
        picks.at(-1)!.lines.push(line);
        if (line.startsWith("die ")) last = picks.length - 1;
        check(line);
      };
      picks.push({ choice, lines: [] });
    });
  }
  assert.ok(battles > 500 && rerolls > 5 && intercepts > 50, `${battles} battles, ${rerolls} with rerolls`);
});
