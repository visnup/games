/**
 * Campaigns with `--test` in one seat, turning with each game, and Medium in the rest, at 2, 3 and
 * 4 players in turn. Prints the test seat's wins as a multiple of a fair share, and for each C Fate
 * how often its holder wins and completes its final objective, for the test seat and the field.
 * `--test` is `medium`, `fated`, or `fated-<step>` without one of its steps, its own or Medium's.
 * `node scripts/campaign.ts --test fated --n 20000`
 */
import { parseArgs } from "node:util";
import { parallel } from "kit/parallel.ts";
import { Campaign } from "../src/campaign.ts";
import { C_FATES } from "../src/fates.ts";
import { fated } from "../src/fated.ts";
import { mulberry32, type Policy } from "../src/game.ts";
import { defaultPolicy } from "../src/players.ts";
import { campaignSearch } from "../src/search.ts";

type Tally = Record<string, number>;

function policy(name: string): Policy {
  if (name === "medium") return defaultPolicy;
  if (name === "fated") return fated();
  if (name.startsWith("fated-")) return fated(name.slice(6));
  if (name.startsWith("search")) return campaignSearch(fated(), Number(name.slice(6)) || 64);
  throw new Error(`no player ${name}`);
}

export function campaigns(test: string, seed: number, n: number): Tally {
  const rng = mulberry32(seed);
  const a = policy(test);
  const t: Tally = {};
  const add = (k: string, x: number) => (t[k] = (t[k] ?? 0) + x);
  for (let i = seed; i < seed + n; i++) {
    const players = 2 + (i % 3);
    const me = Math.floor(i / 3) % players;
    const g = new Campaign({ players, rng, policies: Array.from({ length: players }, (_, s) => (s === me ? a : defaultPolicy)) });
    try {
      g.run();
    } catch {
      add("errors", 1);
      continue;
    }
    add("games", 1);
    add("share", g.winner === me ? players : 0);
    add("share2", g.winner === me ? players ** 2 : 0);
    g.fate.forEach((f, seat) => {
      const who = seat === me ? "test" : "field";
      add(`${who}|${f}|n`, 1);
      add(`${who}|${f}|win`, +(g.winner === seat));
      add(`${who}|${f}|done`, +(g.winner === seat && !g.objective[seat]));
    });
  }
  return t;
}

if (import.meta.main) {
  const { values: args } = parseArgs({ options: { n: { type: "string", default: "20000" }, test: { type: "string", default: "fated" } } });
  const t = await parallel<Tally>(import.meta.url, "campaigns", [args.test], Number(args.n), (a, b) => {
    for (const [k, v] of Object.entries(b)) a[k] = (a[k] ?? 0) + v;
    return a;
  });
  const get = (k: string) => t[k] ?? 0;
  const games = get("games");
  const share = get("share") / games;
  const se = Math.sqrt((get("share2") / games - share ** 2) / games);
  console.log(`${games} campaigns of 2 to 4, ${args.test} in one seat and Medium in the rest${get("errors") ? `, ${get("errors")} errors` : ""}`);
  console.log(`${args.test} wins ${share.toFixed(3)}× a fair share (±${(2 * se).toFixed(3)})`);
  console.log("Fate            test: held  win%  done%   field: held  win%  done%");
  const pct = (who: string, id: string, x: string) => ((100 * get(`${who}|${id}|${x}`)) / Math.max(1, get(`${who}|${id}|n`))).toFixed(1).padStart(5);
  for (const { id, name } of C_FATES)
    console.log(
      `${name.padEnd(16)}${String(get(`test|${id}|n`)).padStart(10)} ${pct("test", id, "win")} ${pct("test", id, "done")}  ${String(get(`field|${id}|n`)).padStart(12)} ${pct("field", id, "win")} ${pct("field", id, "done")}`,
    );
}
