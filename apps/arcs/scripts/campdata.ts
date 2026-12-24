/**
 * Labels for a campaign policy (rung 5, in `TODO.md` and `history/campaign.md`). Online Hard plays one seat, which turns, and
 * `fated` the rest. At each card and action decision Hard races, it writes a row to
 * `dataset/campdata/`: the campaign, the decision's kind, the raced options' numbers (`rows` or
 * `actionRows`, then `value`'s features and the Fate), and each option's playouts' mean `value`,
 * count and spaces left, and its mean less the pick's on each half of the deals. `fated`'s pick is the option whose numbers end in 1.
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
import { campaignSearch } from "../src/campaign-search.ts";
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
    const base = raced.find((o) => o.i === pick)!;
    out.push(
      JSON.stringify({
        campaign,
        kind: card ? "card" : "action",
        fate: c.fate[d.seat],
        options: raced.map((o, k) => {
          // paired against the pick on the same deals, split in halves for a ceiling no fit can pass
          const diff = o.v.map((v, t) => v - base.v[t]);
          const half = (from: number) => diff.slice(from, from + 8).reduce((x, y) => x + y, 0) / 8;
          return { x: [...xs[k], ...extra].map((v) => Math.round(v * 1000) / 1000), m: o.m, n: o.n, left: o.left, h1: half(0), h2: half(8) };
        }),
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
