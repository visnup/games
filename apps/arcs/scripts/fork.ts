/**
 * Whether taking an option Medium passes up pays. Medium plays every seat. At a random decision with
 * an option of `--kind` that Medium doesn't pick, the campaign is cloned three ways: one copy takes
 * Medium's pick, one takes the first option of that kind, and one keeps taking that kind whenever
 * it's offered to the seat for the rest of the Act. All play to the end with `fated` in every seat, on
 * the same dice. Prints the seat's wins and its Fate's completion in that Act, by kind, Act and Fate.
 * `--kind all` forks where `stop` turned down other kinds, at one of them at random.
 * `node scripts/fork.ts --kind leave --n 20000`
 */
import { parseArgs } from "node:util";
import { parallel } from "kit/parallel.ts";
import { shuffle } from "kit/rng.ts";
import { Campaign, READY } from "../src/campaign.ts";
import { fated } from "../src/fated.ts";
import { type Choice, type Decision, mulberry32, type Policy } from "../src/game.ts";

type Tally = Record<string, number>;
const ARMS = ["medium", "take", "keep"] as const;

/** The kind to fork on at `d`, if any. */
function chosen(kind: string, d: Decision, pick: number, rng: () => number): string | undefined {
  if (kind !== "all") return d.options[pick].kind !== kind && d.options.some((o) => o.kind === kind) && rng() < 0.25 ? kind : undefined;
  if (d.options[pick].kind !== "stop" || rng() >= 0.03) return;
  const kinds = [...new Set(d.options.map((o) => o.kind))].filter((k) => k !== "stop");
  return kinds.length ? kinds[Math.floor(rng() * kinds.length)] : undefined;
}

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
      let k: string | undefined;
      for (; d; d = g.decision()) {
        pick = bot.choose(g, d);
        if (d.seat < g.n && (k = chosen(kind, d, pick, rng))) break;
        g.apply(d.options[pick]);
      }
      if (!d || !k) continue;
      const me = d.seat;
      const era = g.era;
      const dice = Math.floor(rng() * 2 ** 31);
      const keep: Policy = {
        choose: (c, e) => {
          if ((c as Campaign).era === era) {
            const j = e.options.findIndex((o: Choice) => o.kind === k);
            if (j >= 0) return j;
          }
          return bot.choose(c, e);
        },
      };
      const take = d.options.findIndex((o) => o.kind === k);
      const out = ARMS.map((arm) => {
        const c = g.clone() as Campaign;
        c.policies = g.policies.map((p, s) => (arm === "keep" && s === me ? keep : p));
        c.rng = mulberry32(dice);
        c.apply(d.options[arm === "medium" ? pick : take]);
        let done = 0;
        for (let e = c.decision(); e; e = c.decision()) {
          c.apply(e.options[c.policies[e.seat].choose(c, e)]);
          if (c.era === era) done = +(c.objective[me] <= 0);
        }
        return [+(c.winner === me), done];
      });
      const fate = g.fate[me];
      for (const key of [k, `${k}|${era}`, `${k}|${era}|${fate}`]) {
        add(`${key}|n`, 1);
        ARMS.forEach((arm, a) => {
          add(`${key}|${arm}`, out[a][0]);
          add(`${key}|${arm}|done`, out[a][1]);
          if (a) add(`${key}|${arm}|d2`, (out[a][0] - out[0][0]) ** 2);
        });
      }
    } catch {
      add("errors", 1);
    }
  }
  return t;
}

if (import.meta.main) {
  const { values: args } = parseArgs({ options: { kind: { type: "string", default: "leave" }, n: { type: "string", default: "20000" }, min: { type: "string", default: "100" } } });
  const t = await parallel<Tally>(import.meta.url, "fork", [args.kind], Number(args.n), (a, b) => {
    for (const [k, v] of Object.entries(b)) a[k] = (a[k] ?? 0) + v;
    return a;
  });
  const get = (k: string) => t[k] ?? 0;
  console.log(
    `Forks at an untaken ${args.kind}${get("errors") ? `, ${get("errors")} errors` : ""}. Wins with Medium's pick, then taking it once and for the rest of the Act in points against that (±2 standard errors), then the Act's completion each way`,
  );
  const keys = Object.keys(t)
    .filter((k) => k.endsWith("|n"))
    .map((k) => k.slice(0, -2))
    .sort();
  for (const key of keys) {
    const n = get(`${key}|n`);
    if (n < Number(args.min)) continue;
    const p = get(`${key}|medium`) / n;
    const cells = ARMS.slice(1).map((arm) => {
      const diff = get(`${key}|${arm}`) / n - p;
      const se = Math.sqrt((get(`${key}|${arm}|d2`) / n - diff ** 2) / n);
      return `${arm} ${(100 * diff).toFixed(1).padStart(5)} (±${(200 * se).toFixed(1)})`;
    });
    const done = ARMS.map((arm) => `${((100 * get(`${key}|${arm}|done`)) / n).toFixed(1)}`).join("/");
    console.log(`${key.padEnd(18)} ${String(n).padStart(6)}  medium ${(100 * p).toFixed(1).padStart(5)}%  ${cells.join("  ")}  done ${done}%`);
  }
}
