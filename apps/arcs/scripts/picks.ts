/**
 * Which Fate to pick. At one seat's Fate pick (at the start, after Act I or after Act II, in turn), the
 * campaign is cloned once for each Fate offered. Each copy takes that Fate and plays to the end with
 * `fated` in every seat. Wins are tallied by the Fate taken, against the other Fate offered in the same
 * spot, by player count and by the Fate held before.
 * `node scripts/picks.ts --n 20000`
 */
import { parseArgs } from "node:util";
import { parallel } from "kit/parallel.ts";
import { shuffle } from "kit/rng.ts";
import { Campaign, READY } from "../src/campaign.ts";
import { B_FATES, C_FATES, FATES } from "../src/fates.ts";
import { fated } from "../src/fated.ts";
import { mulberry32 } from "../src/game.ts";

type Tally = Record<string, number>;
const ACT = (id: string) => (C_FATES.some((f) => f.id === id) ? 3 : B_FATES.some((f) => f.id === id) ? 2 : 1);
/** The Act a pick is for: an Act II pick may offer keeping the A Fate. */
const stage = (fates: string[]) => Math.max(...fates.map(ACT));

export function picks(seed: number, n: number): Tally {
  const rng = mulberry32(seed);
  const bot = fated();
  const t: Tally = {};
  const add = (k: string, x: number) => (t[k] = (t[k] ?? 0) + x);
  for (let i = seed; i < seed + n; i++) {
    const players = 2 + (i % 3);
    const act = 1 + (Math.floor(i / 3) % 3);
    const fates = act === 1 ? undefined : shuffle(READY.slice(), rng).slice(0, players);
    const g = new Campaign({ players, rng, fates, policies: Array.from({ length: players }, () => bot) });
    try {
      let d = g.decision();
      const offers = (e: NonNullable<typeof d>) => (e.options.every((o) => o.kind === "fate") ? e.options.map((o) => (o as { fate: string }).fate) : []);
      for (; d && !(offers(d).length > 1 && stage(offers(d)) === act); d = g.decision()) g.apply(d.options[bot.choose(g, d)]);
      if (!d) continue;
      const me = d.seat;
      const before = g.fate[me] ?? "-";
      const offered = offers(d);
      const won = offered.map((_, k) => {
        const c = g.clone() as Campaign;
        c.policies = g.policies;
        c.apply(c.decision()!.options[k]);
        for (let e = c.decision(); e; e = c.decision()) c.apply(e.options[bot.choose(c, e)]);
        return +(c.winner === me);
      });
      const mean = won.reduce((x, y) => x + y, 0) / won.length;
      offered.forEach((f, k) => {
        for (const key of [`${act}|${f}`, `${act}|${f}|p${players}`, `${act}|${f}|after|${before}`]) {
          add(`${key}|n`, 1);
          add(`${key}|won`, won[k]);
          add(`${key}|edge`, won[k] - mean);
          add(`${key}|e2`, (won[k] - mean) ** 2);
          add(`${key}|share`, 1 / players);
        }
      });
    } catch {
      add("errors", 1);
    }
  }
  return t;
}

if (import.meta.main) {
  const { values: args } = parseArgs({ options: { n: { type: "string", default: "20000" } } });
  const t = await parallel<Tally>(import.meta.url, "picks", [], Number(args.n), (a, b) => {
    for (const [k, v] of Object.entries(b)) a[k] = (a[k] ?? 0) + v;
    return a;
  });
  const get = (k: string) => t[k] ?? 0;
  const names = Object.fromEntries([...FATES, ...B_FATES, ...C_FATES].map((f) => [f.id, f.name]));
  if (get("errors")) console.log(`${get("errors")} errors`);
  const row = (k: string) => {
    const n = get(`${k}|n`);
    const edge = get(`${k}|edge`) / n;
    const se = Math.sqrt((get(`${k}|e2`) / n - edge ** 2) / n);
    return { n, wins: get(`${k}|won`) / get(`${k}|share`), edge, se };
  };
  for (const act of [1, 2, 3]) {
    console.log(`Act ${act} pick        offered   wins  edge (±2se)    2p     3p     4p   edge by the Fate before`);
    const ids = Object.keys(names)
      .map((id) => `${act}|${id}`)
      .filter((k) => get(`${k}|n`));
    for (const id of ids.sort((a, b) => row(b).edge - row(a).edge)) {
      const r = row(id);
      const name = (ACT(id.split("|")[1]) < act ? "keep " : "") + names[id.split("|")[1]];
      const by = [2, 3, 4].map((p) => (get(`${id}|p${p}|n`) >= 50 ? `${(100 * row(`${id}|p${p}`).edge).toFixed(1)}`.padStart(6) : "     -")).join(" ");
      const after = Object.keys(t)
        .filter((x) => x.startsWith(`${id}|after|`) && x.endsWith("|n") && get(x) >= 200)
        .map((x) => x.split("|")[3])
        .map((f) => ({ f, r: row(`${id}|after|${f}`) }))
        .sort((x, y) => y.r.edge - x.r.edge)
        .map((x) => `${names[x.f] ?? x.f} ${(100 * x.r.edge).toFixed(0)}`)
        .join(", ");
      console.log(`${name.padEnd(16)}${String(r.n).padStart(8)} ${r.wins.toFixed(2).padStart(5)}× ${(100 * r.edge).toFixed(1).padStart(5)} ±${(200 * r.se).toFixed(1)}  ${by}   ${act > 1 ? after : ""}`);
    }
  }
}
