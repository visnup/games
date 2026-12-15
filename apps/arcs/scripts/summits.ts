/**
 * Summits with `--test` in one seat and `--field` in the rest: how often the test seat calls one,
 * what it proposes, and how often the Rival accepts. Prints each trade proposed and accepted.
 * `node scripts/summits.ts --test fated+summon+propose --n 40`
 */
import { parseArgs } from "node:util";
import { parallel } from "kit/parallel.ts";
import { shuffle } from "kit/rng.ts";
import { Campaign, type Deal, READY } from "../src/campaign.ts";
import { mulberry32 } from "../src/game.ts";
import { player } from "./campaign.ts";

type Tally = Record<string, number>;
const name = (d: Deal | null) => (d ? (d.a === "resource" ? "resource" : d.a) : "nothing");

export function summits(test: string, field: string, seed: number, n: number): Tally {
  const rng = mulberry32(seed);
  const [base, others] = [player(test), player(field)];
  const t: Tally = {};
  const add = (k: string, x = 1) => (t[k] = (t[k] ?? 0) + x);
  // parallel seeds its chunks 1, 2, 3…, so each chunk takes its own million games
  for (let i = seed * 1_000_000; i < seed * 1_000_000 + n; i++) {
    const players = 2 + (i % 3);
    const me = Math.floor(i / 3) % players;
    const g = new Campaign({ players, rng: mulberry32(i), fates: shuffle(READY.slice(), rng).slice(0, players) });
    g.policies = Array.from({ length: players }, (_, s) => (s === me ? base : others));
    let pending: string | null = null;
    try {
      for (let d = g.decision(); d; d = g.decision()) {
        const pick = d.options[g.policies[d.seat].choose(g, d)];
        if (d.seat === me && d.options.some((o) => o.kind === "summit")) add(`call ${pick.kind === "summit" ? "yes" : "no"}`);
        if (pick.kind === "offer" && d.seat === me) pending = `${name(pick.deal)}`;
        if (pick.kind === "ask" && d.seat === me && pending !== null) pending += ` for ${name(pick.deal)}`;
        if (pick.kind === "answer" && pending !== null) {
          add(`proposed ${pending}`);
          if (pick.accept) add(`accepted ${pending}`);
          pending = null;
        }
        g.apply(pick);
      }
    } catch {
      add("errors");
    }
    add("campaigns");
    add("share", g.winner === me ? players : 0);
  }
  return t;
}

if (import.meta.main) {
  const { values } = parseArgs({ options: { test: { type: "string", default: "fated+summon+propose" }, field: { type: "string", default: "fated" }, n: { type: "string", default: "40" } } });
  const t = await parallel<Tally>(import.meta.url, "summits", [values.test, values.field], Number(values.n), (a, b) => {
    for (const k in b) a[k] = (a[k] ?? 0) + b[k];
    return a;
  });
  console.log(`${t.campaigns} campaigns, ${values.test} in one seat and ${values.field} in the rest`);
  console.log(`wins ${(t.share / t.campaigns).toFixed(3)}× a fair share, ${t.errors ?? 0} errors`);
  for (const k of Object.keys(t).sort()) if (/^(call|proposed|accepted)/.test(k)) console.log(`${k.padEnd(40)} ${t[k]}`);
}
