/**
 * How often `--test` plays each Guild card's prelude on a turn the engine offers it.
 * `node scripts/preludes.ts --players 4 --n 2000`
 */
import { parseArgs } from "node:util";
import { parallel } from "kit/parallel.ts";
import { Game, mulberry32, type Policy } from "../src/game.ts";
import { hard } from "../src/hard.ts";
import { defaultPolicy } from "../src/players.ts";

type Tally = Record<string, number>;

export function counts(players: number, test: string, seed: number, n: number): Tally {
  const base = test === "hard" ? hard : defaultPolicy;
  const t: Tally = {};
  const add = (k: string) => (t[k] = (t[k] ?? 0) + 1);
  const seen = new WeakMap<object, Set<string>>();
  const policy: Policy = {
    choose(g, d) {
      const i = base.choose(g, d);
      if (g.turn) {
        const turn = seen.get(g.turn) ?? seen.set(g.turn, new Set()).get(g.turn)!;
        for (const o of d.options) if (o.kind === "prelude" && !turn.has(o.card)) (turn.add(o.card), add(`${o.card}|offered`), held.add(o.card));
      }
      const c = d.options[i];
      if (c.kind === "prelude") add(`${c.card}|played`);
      return i;
    },
  };
  const rng = mulberry32(seed);
  let held = new Set<string>();
  for (let i = 0; i < n; i++) {
    new Game({ players, rng, policies: policy }).run();
    for (const card of held) add(`${card}|games`);
    held = new Set();
  }
  return t;
}

if (import.meta.main) {
  const { values: args } = parseArgs({ options: { n: { type: "string", default: "2000" }, players: { type: "string", default: "4" }, test: { type: "string", default: "hard" } } });
  const t = await parallel<Tally>(import.meta.url, "counts", [Number(args.players), args.test], Number(args.n), (a, b) => {
    for (const [k, v] of Object.entries(b)) a[k] = (a[k] ?? 0) + v;
    return a;
  });
  const cards = [...new Set(Object.keys(t).map((k) => k.split("|")[0]))].sort();
  console.log(`${args.n} games of ${args.players}, ${args.test}: card, games offered, turns offered, played, played a turn, played a game`);
  for (const c of cards) {
    const [games, offered, played] = ["games", "offered", "played"].map((x) => t[`${c}|${x}`] ?? 0);
    console.log(`${c.padEnd(6)}${[games, offered, played].map((x) => String(x).padStart(8)).join("")}  ${((100 * played) / offered).toFixed(1).padStart(5)}%  ${((100 * played) / games).toFixed(1).padStart(5)}%`);
  }
}
