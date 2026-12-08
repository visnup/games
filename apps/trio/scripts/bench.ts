import { Game, mulberry32 } from "../src/game.ts";
import { STRATEGIES } from "../src/strategies.ts";

/** Times `n` games on one core, seat 0 playing `strategy` and Medium the rest, and prints a checksum of the winners to compare before and after: `bench.ts [n] [strategy]`. */
const n = Number(process.argv[2] ?? 2000);
const kind = process.argv[3] ?? "default";
for (const players of [3, 6]) {
  const t0 = performance.now();
  let sum = 0;
  for (let i = 0; i < n; i++) {
    const policies = Array.from({ length: players }, (_, s) => STRATEGIES[s ? "default" : kind](i + 1));
    const g = new Game({ players, rng: mulberry32(i + 1), policies }).run();
    sum = (sum * 31 + (g.winner ?? 9) + g.turns) % 1e9;
  }
  console.log(`${players} players, ${kind}: ${((performance.now() - t0) / n).toFixed(3)} ms a game, checksum ${sum}`);
}
