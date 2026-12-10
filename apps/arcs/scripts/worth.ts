/**
 * What completing a Fate is worth. At the end of Act I or II, before the Intermission, one seat's
 * objective is forced complete in one copy of the campaign and failed in another, and both play
 * out with `fated` in every seat, each dealt a random A Fate. Failing keeps the spaces left, at least 1. The paired difference
 * in wins is the worth of completing, by Fate, and the failed copy's wins are split by the Fate
 * picked next.
 * The forcing happens as the Intermission starts, after the last chapter's scoring.
 * `--test` plays that seat after the fork, and `--act` forks only at that Act's end. `--fate` has the seat
 * pick that Fate whenever it's offered, and counts only campaigns where it holds it at the fork.
 * `node scripts/worth.ts --n 20000`, or `--test search16 --fate F10 --n 400` for Hard's Hegemon
 */
import { parseArgs } from "node:util";
import { parallel } from "kit/parallel.ts";
import { shuffle } from "kit/rng.ts";
import { Campaign, READY } from "../src/campaign.ts";
import { B_FATES, C_FATES, FATES } from "../src/fates.ts";
import { fated } from "../src/fated.ts";
import { mulberry32, type Policy } from "../src/game.ts";
import { player } from "./campaign.ts";

type Tally = Record<string, number>;

/** Plays `g` to the end with `fated` in every seat, noting `me`'s Fate when the next Act starts. */
function finish(g: Campaign, me: number, era: number, mine: Policy): { won: boolean; next: string | null } {
  const bot = fated();
  let next: string | null = null;
  for (let d = g.decision(); d; d = g.decision()) {
    if (next === null && g.era > era) next = g.fate[me];
    g.apply(d.options[(d.seat === me ? mine : bot).choose(g, d)]);
  }
  return { won: g.winner === me, next };
}

export function worth(test: string, act: number, fate: string, seed: number, n: number): Tally {
  const rng = mulberry32(seed);
  const bot = fated();
  const mine = test ? player(test) : bot;
  const pick: Policy = {
    choose(g, d) {
      const k = d.options.findIndex((c) => c.kind === "fate" && c.fate === fate);
      return k >= 0 ? k : bot.choose(g, d);
    },
  };
  const t: Tally = {};
  const add = (k: string, x: number) => (t[k] = (t[k] ?? 0) + x);
  for (let i = seed; i < seed + n; i++) {
    const players = 2 + (i % 3);
    const me = Math.floor(i / 3) % players;
    const era = act || 1 + ((i >> 2) % 2);
    const fates = shuffle(READY.slice(), rng).slice(0, players);
    const g = new Campaign({ players, rng, fates, policies: Array.from({ length: players }, (_, s) => (fate && s === me ? pick : bot)) });
    try {
      let d = g.decision();
      for (; d && !(g.era === era && g.chapter === 3); d = g.decision()) g.apply(d.options[g.policies[d.seat].choose(g, d)]);
      if (!d || g.era !== era || (fate && g.fate[me] !== fate)) continue;
      const held = g.fate[me]!;
      let [left, natural] = [0, false];
      const force = (c: Campaign, complete: boolean) => {
        c.intermission = function (this: Campaign) {
          if (this.era === era) {
            [left, natural] = [Math.max(1, this.objective[me]), !this.objective[me]];
            this.objective[me] = complete ? 0 : left;
          }
          return Campaign.prototype.intermission.call(this);
        };
        return c;
      };
      const a = finish(force(g.clone() as Campaign, true), me, era, mine);
      const b = finish(force(g.clone() as Campaign, false), me, era, mine);
      for (const k of [`${era}|${held}`, `${era}|all`]) {
        add(`${k}|n`, 1);
        add(`${k}|done`, +a.won);
        add(`${k}|failed`, +b.won);
        add(`${k}|d2`, (+a.won - +b.won) ** 2);
        add(`${k}|left`, left);
        add(`${k}|natural`, +natural);
        add(`${k}|share`, players);
        if (b.next) {
          add(`${k}|next|${b.next}|n`, 1);
          add(`${k}|next|${b.next}|won`, +b.won);
        }
      }
    } catch {
      add("errors", 1);
    }
  }
  return t;
}

if (import.meta.main) {
  const { values: args } = parseArgs({
    options: { n: { type: "string", default: "20000" }, test: { type: "string", default: "" }, act: { type: "string", default: "0" }, fate: { type: "string", default: "" } },
  });
  const t = await parallel<Tally>(import.meta.url, "worth", [args.test, Number(args.act), args.fate], Number(args.n), (a, b) => {
    for (const [k, v] of Object.entries(b)) a[k] = (a[k] ?? 0) + v;
    return a;
  });
  const get = (k: string) => t[k] ?? 0;
  const names: Record<string, string> = { ...Object.fromEntries([...FATES, ...B_FATES, ...C_FATES].map((f) => [f.id, f.name])), all: "all" };
  if (get("errors")) console.log(`${get("errors")} errors`);
  for (const era of [1, 2]) {
    console.log(`Act ${era} Fate         held  left  done%  complete  fail   worth (±2se)  next Fate after failing: wins`);
    for (const id of Object.keys(names)) {
      const k = `${era}|${id}`;
      const n = get(`${k}|n`);
      if (!n) continue;
      const [a, b] = [get(`${k}|done`) / n, get(`${k}|failed`) / n];
      const se = Math.sqrt((get(`${k}|d2`) / n - (a - b) ** 2) / n);
      const next = Object.keys(t)
        .filter((x) => x.startsWith(`${k}|next|`) && x.endsWith("|n"))
        .map((x) => x.split("|")[3])
        .map((f) => ({ f, n: get(`${k}|next|${f}|n`), w: get(`${k}|next|${f}|won`) }))
        .filter((x) => x.n >= 50)
        .sort((x, y) => y.w / y.n - x.w / x.n)
        .map((x) => `${names[x.f]} ${((100 * x.w) / x.n).toFixed(0)}% (${x.n})`)
        .join(", ");
      const pct = (x: number) => (100 * x).toFixed(1).padStart(6);
      console.log(
        `${names[id].padEnd(16)}${String(n).padStart(6)} ${(get(`${k}|left`) / n).toFixed(1).padStart(5)} ${pct(get(`${k}|natural`) / n)} ${pct(a)}   ${pct(b)} ${pct(a - b)} ±${(200 * se).toFixed(1)}  ${next}`,
      );
    }
  }
}
