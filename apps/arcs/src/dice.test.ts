import assert from "node:assert/strict";
import test from "node:test";
import { say } from "./describe.ts";
import { dice, tally } from "./dice.ts";
import { Campaign } from "./campaign.ts";
import { DICE, type Face, mulberry32, randomPolicy } from "./game.ts";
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

test("a battle with a Tough piece says the hits rolled and what they do to it", () => {
  const who = (s: number) => ["Red", "Teal", "Gold", "the Empire", "the Blight", "the Free States"][s];
  const g = new Campaign({ players: 3, rng: mulberry32(1), policies: randomPolicy });
  const s = 20;
  const rolls = (defender: number, rolled: number, [fresh, damaged]: number[], more: Partial<Face> = {}) => {
    [g.fresh[s][defender], g.damaged[s][defender]] = [fresh, damaged];
    const roll = { self: 0, intercept: 0, hit: defender === g.B ? rolled >> 1 : rolled, building: 0, key: 0, ...more };
    g.battle = { attacker: 0, defender, system: s, roll, razed: [], fresh: true, assaults: 0, assault: null };
    const choice = { kind: "battle", system: s, defender, assault: 0, skirmish: rolled + 1, raid: 0 } as const;
    const lines = [...Array<string>(rolled).fill("die skirmish 0"), "die skirmish 5"];
    return say(`0 battles ${defender} at 6.0: ${JSON.stringify(tally([{ choice, lines }], g))}`, who)!.replace(/^.* and rolls /, "");
  };
  assert.equal(rolls(g.B, 2, [0, 1]), "2 hits, destroys 1 damaged Blight");
  assert.equal(rolls(g.B, 2, [0, 1], { self: 1 }), "2 hits, 1 self-hit, destroys 1 damaged Blight");
  assert.equal(rolls(g.B, 4, [0, 1]), "4 hits, destroys 1 damaged Blight");
  assert.equal(rolls(g.B, 2, [1, 0]), "2 hits, damages 1 fresh Blight");
  assert.equal(rolls(g.B, 4, [1, 0]), "4 hits, destroys 1 fresh Blight");
  assert.equal(rolls(g.B, 2, [1, 1]), "2 hits");
  assert.equal(rolls(g.B, 1, [0, 1]), "1 hit");

  g.buildings[s] = [];
  g.fate[1] = "F18";
  g.bunkers = [s];
  g.worn = [0];
  assert.equal(rolls(1, 1, [0, 0]), "1 hit");
  assert.equal(rolls(1, 2, [0, 0]), "2 hits, damages 1 fresh Bunker");
  assert.equal(rolls(1, 4, [0, 0]), "4 hits, destroys 1 fresh Bunker");
  assert.equal(rolls(1, 4, [1, 1]), "4 hits", "its ships take 3");
  assert.equal(rolls(1, 1, [1, 0], { building: 2 }), "1 hit, 2 on buildings, damages 1 fresh Bunker");
  g.worn = [2];
  assert.equal(rolls(1, 2, [0, 0]), "2 hits, destroys 1 damaged Bunker");

  g.cadres = [{ at: s, worn: 0, by: null }];
  assert.equal(rolls(g.F, 3, [0, 0]), "3 hits, damages 1 fresh Cadre");
  g.cadres[0].worn = 2;
  assert.equal(rolls(g.F, 2, [0, 0]), "2 hits, destroys 1 damaged Cadre");
  g.buildings[s] = [{ owner: g.F, kind: "city", damaged: false }];
  assert.equal(rolls(g.F, 2, [0, 0]), "2 hits", "the attacker picks");
});
