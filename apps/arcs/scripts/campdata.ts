/**
 * Labels for a campaign policy (rung 5 in `TODO.md`). Online Hard plays one seat, which turns, and
 * `fated` the rest. At each card and action decision Hard races, it writes a row to
 * `dataset/campdata/`: the campaign, the decision's kind, the raced options' numbers (`rows` or
 * `actionRows`, then `value`'s features and the Fate), and each option's playouts' mean `value`,
 * count and spaces left. `fated`'s pick is the option whose numbers end in 1.
 * `node scripts/campdata.ts --n 600`
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { parallel } from "kit/parallel.ts";
import { shuffle } from "kit/rng.ts";
import { Campaign, READY } from "../src/campaign.ts";
import { fated, SLOW } from "../src/fated.ts";
import { mulberry32 } from "../src/game.ts";
import { actionRows, isCards, rows } from "../src/learned.ts";
import { campaignSearch } from "../src/search.ts";
import { features } from "../src/value.ts";

const DIR = "dataset/campdata";

export function campdata(seed: number, n: number): number {
  const rng = mulberry32(seed);
  const bot = fated();
  const out: string[] = [];
  let campaign = seed;
  const hard = campaignSearch(bot, 16, undefined, false, fated(SLOW), (g, d, pick, raced) => {
    const c = g as Campaign;
    const card = isCards(d);
    const which = raced.map((o) => o.i);
    const xs = card ? rows(g, d, pick).filter((_, i) => which.includes(i)) : actionRows(g, d, pick, which);
    const extra = [...features(c, d.seat), c.era];
    out.push(
      JSON.stringify({
        campaign,
        kind: card ? "card" : "action",
        fate: c.fate[d.seat],
        options: raced.map((o, k) => ({ x: [...xs[k], ...extra].map((v) => Math.round(v * 1000) / 1000), m: o.m, n: o.n, left: o.left })),
      }),
    );
  });
  for (let i = seed; i < seed + n; i++) {
    campaign = i;
    const players = 3 + (i % 2);
    const me = i % players;
    const g = new Campaign({ players, rng, fates: shuffle(READY.slice(), rng).slice(0, players), policies: Array.from({ length: players }, (_, s) => (s === me ? hard : bot)) });
    try {
      for (let d = g.decision(); d; d = g.decision()) g.apply(d.options[g.policies[d.seat].choose(g, d)]);
    } catch {
      continue;
    }
  }
  mkdirSync(DIR, { recursive: true });
  writeFileSync(`${DIR}/${seed}.jsonl`, out.join("\n") + "\n");
  return out.length;
}

if (import.meta.main) {
  const { values: args } = parseArgs({ options: { n: { type: "string", default: "600" } } });
  const rows = await parallel<number>(import.meta.url, "campdata", [], Number(args.n), (a, b) => a + b);
  console.log(`${rows} decisions in ${DIR}`);
}
