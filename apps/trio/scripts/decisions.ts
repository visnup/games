import { parseArgs } from "node:util";
import { parallel } from "kit/parallel.ts";
import { type Choice, type Decision, Game, type Mode, mulberry32 } from "../src/game.ts";
import { defaultPolicy, View } from "../src/players.ts";
import { dealer, playout } from "../src/strategies.ts";

// Where playouts clearly prefer another reveal than Medium's: at each of Medium's decisions in
// Medium games, every option is played out on the same `--deals` deals, and the decision counts
// when the best option beats Medium's pick by 2 standard errors. Decisions are grouped by which
// reveal of the turn it is and by what kind of card each pick turns up.

/** What a reveal turns up, as the player sees it: whose card, and whether they know it. */
function kind(g: Game, view: View, seat: number, c: Choice) {
  const known = view.knows(view.next(c)) ? "known" : "unknown";
  if (c.kind === "mid") return `${known} middle`;
  return `${known} ${c.seat === seat ? "own" : "other's"} ${c.kind === "low" ? "lowest" : "highest"}`;
}

type Tally = Record<string, { n: number; gain: number }>;

export function decisions(players: number, mode: Mode, deals: number, seed: number, n: number) {
  const rng = mulberry32(seed);
  const tally: Tally = {};
  let total = 0;
  const add = (key: string, gain: number) => {
    tally[key] ??= { n: 0, gain: 0 };
    tally[key].n++;
    tally[key].gain += gain;
  };
  for (let i = 0; i < n; i++) {
    const g = new Game({ players, mode, rng: mulberry32(Math.floor(rng() * 2 ** 32)), policies: defaultPolicy });
    for (let d: Decision | undefined = g.decision(); d; d = g.decision()) {
      const pick = defaultPolicy.choose(g, d);
      if (d.options.length > 1) {
        total++;
        const deal = dealer(g, d.seat);
        const wins = d.options.map(() => [] as number[]);
        for (let t = 0; t < deals; t++) {
          const s = Math.floor(rng() * 2 ** 32);
          const game = deal(mulberry32(s), defaultPolicy);
          d.options.forEach((c, j) => wins[j].push(playout(game, s + 1, d!.seat, c)));
        }
        const mean = wins.map((w) => w.reduce((a, b) => a + b, 0) / deals);
        const best = mean.indexOf(Math.max(...mean));
        const diff = wins[best].map((x, t) => x - wins[pick][t]);
        const m = mean[best] - mean[pick];
        const se = Math.sqrt(diff.reduce((a, x) => a + (x - m) ** 2, 0) / (deals - 1) / deals);
        const view = new View(g, d.seat);
        const [from, to] = [kind(g, view, d.seat, d.options[pick]), kind(g, view, d.seat, d.options[best])];
        // unknown middle cards are alike to the player, so a difference between two is noise
        if (best !== pick && m > 2 * se && !(from === to && from === "unknown middle")) add(`reveal ${g.revealed.length + 1}: ${from} → ${to}`, m);
      }
      g.apply(d.options[pick]);
    }
  }
  return { total, tally };
}

const combine = (a: ReturnType<typeof decisions>, b: ReturnType<typeof decisions>) => {
  for (const [k, v] of Object.entries(b.tally)) {
    a.tally[k] ??= { n: 0, gain: 0 };
    a.tally[k].n += v.n;
    a.tally[k].gain += v.gain;
  }
  return { total: a.total + b.total, tally: a.tally };
};

if (import.meta.main) {
  const { values: args } = parseArgs({
    options: { n: { type: "string", default: "200" }, players: { type: "string", default: "4" }, mode: { type: "string", default: "simple" }, deals: { type: "string", default: "256" } },
  });
  for (const players of args.players.split(",").map(Number)) {
    const r = await parallel(import.meta.url, "decisions", [players, args.mode, Number(args.deals)], Number(args.n), combine);
    console.log(`\n${args.n} games of ${players} in ${args.mode} mode, ${r.total} decisions with a choice. Where playouts on ${args.deals} deals beat Medium's pick by 2 standard errors:\n`);
    console.log("| Medium's pick → playouts' | decisions | share | mean gain |");
    console.log("| --- | --- | --- | --- |");
    for (const [k, v] of Object.entries(r.tally)
      .sort((a, b) => b[1].gain - a[1].gain)
      .slice(0, 25))
      console.log(`| ${k} | ${v.n} | ${((100 * v.n) / r.total).toFixed(1)}% | ${((100 * v.gain) / v.n).toFixed(1)} points |`);
  }
}
