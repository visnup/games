import { parseArgs } from "node:util";
import { parallel } from "kit/parallel.ts";
import { KINGDOM } from "../src/cards.ts";
import { Game, mulberry32 } from "../src/game.ts";
import { defaultPolicy } from "../src/players.ts";

/**
 * Plays `n` default games of `players` for each Kingdom Card, one seat (turning with each game)
 * acquiring it before the first Round with the top card of its Deck, and counts that seat's wins
 * and Influence. Each card's game `i` deals the same as the others', so their differences are paired.
 */
export function kingdom(players: number, seed: number, n: number) {
  const wins = Array<number>(KINGDOM.length + 1).fill(0);
  const inf = Array<number>(KINGDOM.length + 1).fill(0);
  for (let k = 0; k <= KINGDOM.length; k++)
    for (let i = 0; i < n; i++) {
      const seat = i % players;
      const g = new Game({ players, rng: mulberry32(seed * 1_000_003 + i), policies: defaultPolicy });
      if (k < KINGDOM.length) {
        const r = g.road.indexOf(k);
        if (r >= 0) g.road[r] = g.kdeck.splice(g.kdeck.length - 2, 1)[0];
        else g.kdeck.splice(g.kdeck.indexOf(k), 1);
        g.acquire(seat, k, g.players[seat].deck.pop()!);
      }
      g.run();
      wins[k] += +(g.winners![0] === seat);
      inf[k] += g.players[seat].inf;
    }
  return { wins, inf };
}

if (import.meta.main) {
  const { values: args } = parseArgs({ options: { n: { type: "string", default: "4000" }, players: { type: "string", default: "4,2" } } });
  const n = Number(args.n);
  for (const players of args.players.split(",").map(Number)) {
    const r = await parallel<ReturnType<typeof kingdom>>(import.meta.url, "kingdom", [players], n, (a, b) => ({
      wins: a.wins.map((x, i) => x + b.wins[i]),
      inf: a.inf.map((x, i) => x + b.inf[i]),
    }));
    const base = r.wins[KINGDOM.length] / n;
    console.log(`\n${n} games of ${players} a card; with none, the seat wins ${(100 * base).toFixed(1)}%\n`);
    console.log("card                              points   inf");
    const rows = KINGDOM.map((c, k) => ({ c, d: r.wins[k] / n - base, inf: (r.inf[k] - r.inf[KINGDOM.length]) / n }));
    for (const { c, d, inf } of rows.sort((a, b) => b.d - a.d)) console.log(`KC${String(c.n).padEnd(3)}${c.name.padEnd(30)}${(100 * d).toFixed(1).padStart(7)}${inf.toFixed(2).padStart(6)}`);
  }
}
