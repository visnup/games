/**
 * Whether taking an option Medium passes up pays. Medium plays every seat. At a random decision with
 * an option of `--kind` that Medium doesn't pick, in Act I or II, the campaign is cloned: one copy takes
 * Medium's pick, and one takes the first option of that kind. Both play to the end with `fated` in every
 * seat, on the same dice. Prints the seat's wins and its Fate's completion in that Act, by Act and Fate.
 * `node scripts/fork.ts --kind leave --n 20000`
 */
import { parseArgs } from "node:util";
import { parallel } from "kit/parallel.ts";
import { shuffle } from "kit/rng.ts";
import { Campaign, READY } from "../src/campaign.ts";
import { fated } from "../src/fated.ts";
import { mulberry32 } from "../src/game.ts";

type Tally = Record<string, number>;
const ARMS = ["medium", "take"] as const;

export function fork(kind: string, seed: number, n: number): Tally {
  const rng = mulberry32(seed);
  const bot = fated();
  const t: Tally = {};
  const add = (k: string, x: number) => (t[k] = (t[k] ?? 0) + x);
  for (let i = seed; i < seed + n; i++) {
    const players = 3 + (i % 2);
    const g = new Campaign({ players, rng, fates: shuffle(READY.slice(), rng).slice(0, players), policies: Array.from({ length: players }, () => bot) });
    try {
      let d = g.decision();
      let pick = 0;
      for (; d; d = g.decision()) {
        pick = bot.choose(g, d);
        if (g.era < 3 && d.options[pick].kind !== kind && d.options.some((o) => o.kind === kind) && rng() < 0.25) break;
        g.apply(d.options[pick]);
      }
      if (!d) continue;
      const me = d.seat;
      const era = g.era;
      const dice = Math.floor(rng() * 2 ** 31);
      const out = [pick, d.options.findIndex((o) => o.kind === kind)].map((k) => {
        const c = g.clone() as Campaign;
        c.policies = g.policies;
        c.rng = mulberry32(dice);
        c.apply(d.options[k]);
        let done = 0;
        for (let e = c.decision(); e; e = c.decision()) {
          c.apply(e.options[bot.choose(c, e)]);
          if (c.era === era) done = +(c.objective[me] <= 0);
        }
        return [+(c.winner === me), done];
      });
      const fate = g.fate[me];
      for (const key of ["all", `act${era}`, `${era}|${fate}`]) {
        add(`${key}|n`, 1);
        ARMS.forEach((arm, a) => {
          add(`${key}|${arm}`, out[a][0]);
          add(`${key}|${arm}|done`, out[a][1]);
        });
        add(`${key}|d2`, (out[1][0] - out[0][0]) ** 2);
      }
    } catch {
      add("errors", 1);
    }
  }
  return t;
}

if (import.meta.main) {
  const { values: args } = parseArgs({ options: { kind: { type: "string", default: "leave" }, n: { type: "string", default: "20000" } } });
  const t = await parallel<Tally>(import.meta.url, "fork", [args.kind], Number(args.n), (a, b) => {
    for (const [k, v] of Object.entries(b)) a[k] = (a[k] ?? 0) + v;
    return a;
  });
  const get = (k: string) => t[k] ?? 0;
  console.log(`${get("all|n")} decisions with a ${args.kind} Medium passed up${get("errors") ? `, ${get("errors")} errors` : ""}. Wins with Medium's pick, taking it in points against that (±2 standard errors), and the Act's completion each way`);
  const keys = Object.keys(t)
    .filter((k) => k.endsWith("|n"))
    .map((k) => k.slice(0, -2))
    .sort();
  for (const key of keys) {
    const n = get(`${key}|n`);
    if (n < 100) continue;
    const p = get(`${key}|medium`) / n;
    const diff = get(`${key}|take`) / n - p;
    const se = Math.sqrt((get(`${key}|d2`) / n - diff ** 2) / n);
    const done = ARMS.map((arm) => `${((100 * get(`${key}|${arm}|done`)) / n).toFixed(1)}%`).join(" → ");
    console.log(`${key.padEnd(12)} ${String(n).padStart(6)}  medium ${(100 * p).toFixed(1)}%  take ${(100 * diff).toFixed(1)} (±${(200 * se).toFixed(1)})  done ${done}`);
  }
}
