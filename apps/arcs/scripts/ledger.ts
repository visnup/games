/**
 * What the catch-alls answer. Plays campaigns with `--test` in every seat and tallies each decision
 * that `stop`, `rest` or the random fallback answers, by the kinds it offered besides stop, and by
 * the deciding seat's Fate. Kinds in `DECLINED` were measured and declined, so they're left out.
 * `node scripts/ledger.ts --n 2000`
 */
import { parseArgs } from "node:util";
import { parallel } from "kit/parallel.ts";
import { shuffle } from "kit/rng.ts";
import { Campaign, READY } from "../src/campaign.ts";
import { mulberry32 } from "../src/game.ts";
import { ledger as hook } from "../src/players.ts";
import { player } from "./campaign.ts";

type Tally = Record<string, number>;

/** Kinds measured and declined: `fated.ts`'s doc comments and `HISTORY.md` give each result. */
const DECLINED = new Set<string>(["leave"]);

export function ledger(test: string, seed: number, n: number): Tally {
  const rng = mulberry32(seed);
  const bot = player(test);
  const t: Tally = {};
  hook.on = (g, d, _i, by) => {
    const c = g as Campaign;
    const kinds = [...new Set(d.options.map((o) => o.kind))].filter((k) => k !== "stop" && !DECLINED.has(k)).sort();
    if (!kinds.length) return;
    const key = `${by} ${kinds.join(",")}`;
    t[key] = (t[key] ?? 0) + 1;
    const f = `${key}|${c.era}|${d.seat < c.n ? c.fate[d.seat] : "-"}`;
    t[f] = (t[f] ?? 0) + 1;
  };
  for (let i = seed; i < seed + n; i++) {
    const players = 3 + (i % 2);
    const g = new Campaign({ players, rng, fates: shuffle(READY.slice(), rng).slice(0, players), policies: Array.from({ length: players }, () => bot) });
    try {
      g.run();
      t["|campaigns"] = (t["|campaigns"] ?? 0) + 1;
    } catch {
      t["|errors"] = (t["|errors"] ?? 0) + 1;
    }
  }
  hook.on = null;
  return t;
}

if (import.meta.main) {
  const { values: args } = parseArgs({ options: { test: { type: "string", default: "fated" }, n: { type: "string", default: "2000" }, top: { type: "string", default: "40" } } });
  const t = await parallel<Tally>(import.meta.url, "ledger", [args.test], Number(args.n), (a, b) => {
    for (const [k, v] of Object.entries(b)) a[k] = (a[k] ?? 0) + v;
    return a;
  });
  const n = t["|campaigns"] ?? 0;
  console.log(`${n} campaigns of ${args.test}${t["|errors"] ? `, ${t["|errors"]} errors` : ""}. Decisions a catch-all answered, a campaign, by what it offered besides stop. The Fates (Act|Fate) that met them most`);
  const keys = Object.keys(t)
    .filter((k) => !k.includes("|"))
    .sort((a, b) => t[b] - t[a])
    .slice(0, Number(args.top));
  for (const k of keys) {
    const fates = Object.keys(t)
      .filter((f) => f.startsWith(`${k}|`))
      .sort((a, b) => t[b] - t[a])
      .slice(0, 4)
      .map((f) => `${f.slice(k.length + 1)} ${(t[f] / n).toFixed(2)}`);
    console.log(`${(t[k] / n).toFixed(2).padStart(7)}  ${k}  ${fates.join("  ")}`);
  }
}
