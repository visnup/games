/**
 * Rows for `src/chance.ts`'s model: every seat's `features` at the first decision of each new
 * chapter, where the search's playouts stop, labeled by whether that seat won. Half the games are
 * Hard's in every seat and half Medium's, half with Leaders & Lore, and one seat picks at random 5%
 * of the time. `node scripts/basevalues.ts --n 100000` writes `dataset/basevalues.csv`: game, the
 * features, won. `--artifacts` deals five setups in turn: the base game, Leaders & Lore, the new Court
 * deck, artifacts, and the last two together. It writes `artifactFeatures` to
 * `dataset/basevalues-artifacts.csv`, as zeros where there are no artifacts.
 */
import { createWriteStream } from "node:fs";
import { parseArgs } from "node:util";
import { parallel } from "kit/parallel.ts";
import { ARTIFACT_FEATURES, artifactFeatures, FEATURES, features } from "../src/chance.ts";
import { Game, mulberry32, type Policy } from "../src/game.ts";
import { hard } from "../src/hard.ts";
import { defaultPolicy } from "../src/players.ts";

export function rows(artifacts: boolean, seed: number, n: number): string[] {
  const rng = mulberry32(seed);
  const out: string[] = [];
  for (let i = 0; i < n; i++) {
    const players = 2 + (i % 4);
    const base = i % 8 < 4 ? hard : defaultPolicy;
    const noisy = Math.floor(rng() * players);
    const policies = Array.from({ length: players }, (_, s): Policy => ({ choose: (g, d) => (s === noisy && rng() < 0.05 ? Math.floor(rng() * d.options.length) : base.choose(g, d)) }));
    const setup = Math.floor(i / 8) % 5;
    const g = new Game({ players, rng, policies, ...(artifacts ? { leaders: setup === 1 || setup > 2, vaults: setup === 2 || setup === 4, artifacts: setup > 2 } : { leaders: i % 16 < 8 }) });
    const numbers = (s: number) => (!artifacts ? features(g, s) : artifactFeatures(g, s));
    const seen: { s: number; f: number[] }[] = [];
    try {
      let at = 1;
      for (let d = g.decision(); d; d = g.decision()) {
        if (g.chapter !== at) {
          at = g.chapter;
          for (let s = 0; s < players; s++) seen.push({ s, f: numbers(s) });
        }
        g.apply(d.options[g.policies[d.seat].choose(g, d)]);
      }
    } catch {
      continue;
    }
    for (const { s, f } of seen) out.push([seed * 100000 + i, ...f, +(g.winner === s)].join(","));
  }
  return out;
}

if (import.meta.main) {
  const { values: args } = parseArgs({ options: { n: { type: "string", default: "100000" }, artifacts: { type: "boolean", default: false } } });
  const all = await parallel<string[]>(import.meta.url, "rows", [args.artifacts], Number(args.n), (a, b) => (a.push(...b), a));
  const file = createWriteStream(new URL(`../dataset/basevalues${args.artifacts ? "-artifacts" : ""}.csv`, import.meta.url));
  file.write(["game", ...(args.artifacts ? ARTIFACT_FEATURES : FEATURES), "won"].join(",") + "\n");
  for (const r of all) file.write(r + "\n");
  file.end();
  console.log(`${all.length} rows`);
}
