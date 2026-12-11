/**
 * Rows for the campaign value models: every seat's `features` at every chapter's end, labeled by
 * whether that seat won the campaign, then by whether it won still holding the Fate it held then (a
 * fate-win). Every seat plays `fated` with the Planet Breaker's trial
 * steps, each dealt a random A Fate. In a quarter of the campaigns one seat takes the Planet
 * Breaker whenever it's offered, and in each campaign one seat picks at random 5% of the time. Half
 * the seats add the Fate-player's steps (`PLAYER`), so the Fates they finish have fate-wins to learn.
 * `node scripts/values.ts --n 20000` writes `dataset/values.csv`: campaign, the features, won, then fate-won.
 * `--runs <dir>,…` adds the same rows from `campaign.ts` runs, such as the Fate-player's.
 */
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { parseArgs } from "node:util";
import { parallel } from "kit/parallel.ts";
import { shuffle } from "kit/rng.ts";
import { Campaign, READY } from "../src/campaign.ts";
import { fated, PLAYER } from "../src/fated.ts";
import { mulberry32, type Policy } from "../src/game.ts";
import { features } from "../src/value.ts";
import type { Row } from "./campaign.ts";

export const PLAN = ["raid", "suit", "shards", "forge", "smash", "siege", "ore", "hunt"];

export function rows(seed: number, n: number): number[][] {
  const rng = mulberry32(seed);
  const bots = [fated(undefined, PLAN), fated(undefined, [...PLAN, ...PLAYER])];
  const out: number[][] = [];
  for (let i = seed; i < seed + n; i++) {
    const players = 2 + (i % 3);
    const [breaker, noisy] = [i % 4 === 0 ? Math.floor(rng() * players) : -1, Math.floor(rng() * players)];
    const own = Array.from({ length: players }, () => bots[rng() < 0.5 ? 0 : 1]);
    const policies = Array.from({ length: players }, (_, s): Policy => ({
      choose(g, d) {
        if (s === breaker) {
          const k = d.options.findIndex((c) => c.kind === "fate" && c.fate === "F11");
          if (k >= 0) return k;
        }
        return s === noisy && rng() < 0.05 ? Math.floor(rng() * d.options.length) : own[s].choose(g, d);
      },
    }));
    const g = new Campaign({ players, rng, fates: shuffle(READY.slice(), rng).slice(0, players), policies });
    const seen: [number, number, string | null, number[]][] = [];
    try {
      let at = `${g.era}|${g.chapter}`;
      for (let d = g.decision(); d; d = g.decision()) {
        if (`${g.era}|${g.chapter}` !== at) {
          at = `${g.era}|${g.chapter}`;
          for (let s = 0; s < players; s++) seen.push([i, s, g.fate[s], features(g, s)]);
        }
        g.apply(d.options[g.policies[d.seat].choose(g, d)]);
      }
    } catch {
      continue;
    }
    for (const r of seen) out.push([r[0], ...r[3], +(g.winner === r[1]), +(g.winner === r[1] && g.fate[r[1]] === r[2])]);
  }
  return out;
}

/** The same rows from a `campaign.ts` run's saved campaigns, with campaign numbers spread over `n`. */
function saved(dir: string, n: number): number[][] {
  const out: number[][] = [];
  for (const file of readdirSync(dir).filter((x) => x.endsWith(".jsonl.gz")))
    for (const line of gunzipSync(readFileSync(`${dir}/${file}`))
      .toString()
      .split("\n")
      .filter(Boolean)) {
      const r = JSON.parse(line) as Row;
      const end = r.acts.at(-1)!.fate;
      for (const ch of r.chapters) ch.seats.forEach(({ f }, s) => out.push([(r.i * 7919) % n, ...f, +(r.winner === s), +(r.winner === s && end[s] === `F${f[9]}`)]));
    }
  return out;
}

if (import.meta.main) {
  const { values: args } = parseArgs({ options: { n: { type: "string", default: "20000" }, runs: { type: "string", default: "" } } });
  const all = await parallel<number[][]>(import.meta.url, "rows", [], Number(args.n), (a, b) => a.concat(b));
  for (const dir of args.runs.split(",").filter(Boolean)) all.push(...saved(dir, Number(args.n)));
  writeFileSync(new URL("../dataset/values.csv", import.meta.url), all.map((r) => r.join(",")).join("\n") + "\n");
  console.log(`${all.length} rows`);
}
