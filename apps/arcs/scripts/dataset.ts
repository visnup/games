import { appendFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { flatten } from "kit/trees.ts";
import { parseArgs } from "node:util";
import { parallel } from "kit/parallel.ts";
import { Game, mulberry32 } from "../src/game.ts";
import { isCards, learned, rows } from "../src/learned.ts";
import { defaultPolicy } from "../src/players.ts";
import { redeal } from "./decisions.ts";

/**
 * Plays `n` games of `players`, by the default or with `play` the learned player of that model.
 * Everyone plays on the same way in the playouts. It writes every card decision of seat
 * `i % players` with two or more options to `out/<players>p-<seed>.jsonl`: each option's numbers and its playout value
 * on `deals` redeals shared by the options, centered on the decision's mean. A playout's value is
 * the seat's Power less the best Rival's, plus 10 for a win.
 */
export function shard(players: number, deals: number, out: string, play: string, seed: number, n: number) {
  const rng = mulberry32(seed);
  const player = play ? learned(flatten(JSON.parse(readFileSync(play, "utf8")))) : defaultPolicy;
  const file = `${out}/${players}p-${String(seed).padStart(3, "0")}.jsonl`;
  writeFileSync(file, "");
  let decisions = 0;
  for (let i = 0; i < n; i++) {
    const seat = i % players;
    const g = new Game({ players, rng, policies: player });
    const lines: string[] = [];
    try {
      for (let d = g.decision(); d; d = g.decision()) {
        const pick = defaultPolicy.choose(g, d);
        const choice = player === defaultPolicy ? pick : player.choose(g, d);
        if (d.seat === seat && isCards(d)) {
          const base = Math.floor(rng() * 2 ** 31);
          const values = d.options.map((option) => {
            let total = 0;
            for (let j = 0; j < deals; j++) {
              const c = redeal(g, seat, base + j);
              try {
                c.run(option);
              } catch {
                total -= 30;
                continue;
              }
              total += c.players[seat].power - Math.max(...c.players.map((q) => (q.seat === seat ? -Infinity : q.power))) + (c.winner === seat ? 10 : 0);
            }
            return total / deals;
          });
          const mean = values.reduce((x, v) => x + v, 0) / values.length;
          lines.push(JSON.stringify({ x: rows(g, d, pick).map((r) => Array.from(r)), y: values.map((v) => +(v - mean).toFixed(3)) }));
        }
        g.apply(d.options[choice]);
      }
    } catch {
      continue;
    }
    if (lines.length) appendFileSync(file, lines.join("\n") + "\n");
    decisions += lines.length;
  }
  return decisions;
}

if (import.meta.main) {
  const { values: args } = parseArgs({
    options: {
      n: { type: "string", default: "2000" },
      players: { type: "string", default: "2,3,4" },
      deals: { type: "string", default: "16" },
      out: { type: "string", default: "dataset/data" },
      play: { type: "string", default: "" },
    },
  });
  mkdirSync(args.out, { recursive: true });
  for (const players of args.players.split(",").map(Number)) {
    const start = performance.now();
    const decisions = await parallel<number>(import.meta.url, "shard", [players, Number(args.deals), args.out, args.play], Number(args.n));
    console.log(`${players} players: ${decisions} decisions from ${args.n} games in ${((performance.now() - start) / 1000).toFixed(0)}s`);
  }
}
