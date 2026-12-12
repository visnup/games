/**
 * When leaving the Empire pays the Founder. The Founder sits in one seat, and `fated` without `leave`
 * plays every seat. At a random Act I decision where the Founder may leave, the campaign forks: one
 * copy stays, one leaves, on the same dice. Each fork writes a row to `dataset/when/`: the board at
 * the decision, then the Founder's win and Act I completion each way.
 * `node scripts/when.ts --n 20000`
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { parallel } from "kit/parallel.ts";
import { shuffle } from "kit/rng.ts";
import { Campaign, READY } from "../src/campaign.ts";
import { fated } from "../src/fated.ts";
import { mulberry32 } from "../src/game.ts";
import { SYSTEMS } from "../src/map.ts";

const DIR = "dataset/when";

export function when(seed: number, n: number): number {
  const rng = mulberry32(seed);
  const bot = fated("leave");
  const rows: string[] = [];
  for (let i = seed; i < seed + n; i++) {
    const players = 2 + (i % 3);
    const fates = shuffle(READY.filter((f) => f !== "F2"), rng).slice(0, players);
    const me = Math.floor(rng() * players);
    fates[me] = "F2";
    const g = new Campaign({ players, rng, fates, policies: Array.from({ length: players }, () => bot) });
    try {
      let d = g.decision();
      let take = -1;
      for (; d && g.era === 1; d = g.decision()) {
        const pick = bot.choose(g, d);
        take = d.seat === me ? d.options.findIndex((o) => o.kind === "leave") : -1;
        if (take >= 0 && rng() < 0.15) break;
        g.apply(d.options[pick]);
      }
      if (!d || g.era !== 1 || take < 0) continue;
      const stay = d.options.findIndex((o) => o.kind === "stop");
      const dice = Math.floor(rng() * 2 ** 31);
      const out = [stay, take].map((k) => {
        const c = g.clone() as Campaign;
        c.rng = mulberry32(dice);
        c.apply(d.options[k]);
        let done = 0;
        for (let e = c.decision(); e; e = c.decision()) {
          c.apply(e.options[c.policies[e.seat].choose(c, e)]);
          if (c.era === 1) done = +(c.objective[me] <= 0);
        }
        return { won: +(c.winner === me), done };
      });
      const p = g.players[me];
      let held = 0;
      let fleet = 0;
      for (let s = 0; s < SYSTEMS; s++) {
        held += +g.holds(s, me);
        fleet += g.fresh[s][me];
      }
      const regents = g.regent.filter(Boolean).length;
      rows.push(
        JSON.stringify({
          players,
          chapter: g.chapter,
          hand: p.hand.length,
          task: g.stack.at(-1)!.t,
          power: p.power,
          margin: g.margin(me),
          left: g.objective[me],
          first: +(g.first === me),
          regents,
          held,
          fleet,
          ships: p.ships,
          stay: out[0],
          leave: out[1],
        }),
      );
    } catch {
      continue;
    }
  }
  mkdirSync(DIR, { recursive: true });
  writeFileSync(`${DIR}/${seed}.jsonl`, rows.join("\n") + "\n");
  return rows.length;
}

if (import.meta.main) {
  const { values: args } = parseArgs({ options: { n: { type: "string", default: "20000" } } });
  const rows = await parallel<number>(import.meta.url, "when", [], Number(args.n), (a, b) => a + b);
  console.log(`${rows} forks in ${DIR}`);
}
