/**
 * What a Favor is worth. At the start of a random chapter of Act I or II, the campaign is cloned
 * four ways for one seat and one Rival: nothing changes, the Rival gives the seat a Favor, the seat
 * gives the Rival one of its resources, or both (a trade, as in a Summit). Every copy plays to the end
 * with `fated` in every seat, on the same dice. Prints each arm's wins for the seat, against nothing.
 * `node scripts/favors.ts --n 20000`
 */
import { parseArgs } from "node:util";
import { parallel } from "kit/parallel.ts";
import { shuffle } from "kit/rng.ts";
import { Campaign, READY } from "../src/campaign.ts";
import { fated } from "../src/fated.ts";
import { mulberry32 } from "../src/game.ts";

type Tally = Record<string, number>;
const ARMS = ["none", "favor", "gift", "trade"] as const;

export function favors(seed: number, n: number): Tally {
  const rng = mulberry32(seed);
  const bot = fated();
  const t: Tally = {};
  const add = (k: string, x: number) => (t[k] = (t[k] ?? 0) + x);
  for (let i = seed; i < seed + n; i++) {
    const players = 2 + (i % 3);
    const [era, chapter] = [1 + Math.floor(rng() * 2), 1 + Math.floor(rng() * 3)];
    const g = new Campaign({ players, rng, fates: shuffle(READY.slice(), rng).slice(0, players), policies: Array.from({ length: players }, () => bot) });
    try {
      let d = g.decision();
      for (; d && !(g.era === era && g.chapter === chapter); d = g.decision()) g.apply(d.options[bot.choose(g, d)]);
      if (!d) continue;
      const me = Math.floor(rng() * players);
      const rival = (me + 1 + Math.floor(rng() * (players - 1))) % players;
      const k = g.players[me].slots.findIndex((r) => r);
      if (k < 0 || !g.players[rival].agents) continue;
      const dice = Math.floor(rng() * 2 ** 31);
      const won = ARMS.map((arm) => {
        const c = g.clone() as Campaign;
        c.policies = g.policies;
        c.rng = mulberry32(dice);
        if (arm === "favor" || arm === "trade") c.favor(rival, me);
        if (arm === "gift" || arm === "trade") {
          const r = c.players[me].slots[k]!;
          c.players[me].slots[k] = null;
          c.hold(rival, r);
        }
        for (let e = c.decision(); e; e = c.decision()) c.apply(e.options[bot.choose(c, e)]);
        return +(c.winner === me);
      });
      for (const key of ["all", `act${era}`, `p${players}`, `${era}|${g.fate[me]}`]) {
        add(`${key}|n`, 1);
        ARMS.forEach((arm, a) => {
          add(`${key}|${arm}`, won[a]);
          add(`${key}|${arm}|d2`, (won[a] - won[0]) ** 2);
        });
      }
    } catch {
      add("errors", 1);
    }
  }
  return t;
}

if (import.meta.main) {
  const { values: args } = parseArgs({ options: { n: { type: "string", default: "20000" } } });
  const t = await parallel<Tally>(import.meta.url, "favors", [], Number(args.n), (a, b) => {
    for (const [k, v] of Object.entries(b)) a[k] = (a[k] ?? 0) + v;
    return a;
  });
  const get = (k: string) => t[k] ?? 0;
  console.log(`${get("all|n")} campaigns${get("errors") ? `, ${get("errors")} errors` : ""}. Wins for the seat, and points against nothing (±2 standard errors)`);
  const keys = Object.keys(t)
    .filter((k) => k.endsWith("|n"))
    .map((k) => k.slice(0, -2))
    .sort();
  for (const key of keys) {
    const n = get(`${key}|n`);
    if (n < 400) continue;
    const cells = ARMS.map((arm) => {
      const p = get(`${key}|${arm}`) / n;
      if (arm === "none") return `none ${(100 * p).toFixed(1)}%`;
      const diff = p - get(`${key}|none`) / n;
      const se = Math.sqrt((get(`${key}|${arm}|d2`) / n - diff ** 2) / n);
      return `${arm} ${(100 * diff).toFixed(1)} (±${(200 * se).toFixed(1)})`;
    });
    console.log(`${key.padEnd(10)} ${String(n).padStart(6)}  ${cells.join("  ")}`);
  }
}
