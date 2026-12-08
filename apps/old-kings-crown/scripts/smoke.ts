import { Game, mulberry32 } from "../src/game.ts";

const n = Number(process.argv[2] ?? 200);
const t0 = performance.now();
let decisions = 0;
for (let seed = 1; seed <= n; seed++) {
  const g = new Game({ players: 2 + (seed % 3), rng: mulberry32(seed) });
  try {
    for (let d = g.decision(); d; d = g.decision()) {
      decisions++;
      g.apply(d.options[Math.floor(g.rng() * d.options.length)]);
    }
  } catch (e) {
    console.log("seed", seed, "round", g.round, (e as Error).stack?.split("\n").slice(0, 4).join("\n"), JSON.stringify(g.stack.at(-1)));
    process.exit(1);
  }
}
console.log(`${n} games, ${((performance.now() - t0) / n).toFixed(2)} ms a game, ${(decisions / n).toFixed(0)} decisions`);
