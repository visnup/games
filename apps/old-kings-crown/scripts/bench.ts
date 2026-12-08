import { createHash } from "node:crypto";
import { Game, mulberry32, type Policy, randomPolicy } from "../src/game.ts";
import { defaultPolicy } from "../src/players.ts";

/** Times `n` games on one core of each player count and hashes their results, so a speedup can show it changed nothing: `bench.ts [n] [default|random]`. */
const n = Number(process.argv[2] ?? 2000);
const policy: Policy = process.argv[3] === "random" ? randomPolicy : defaultPolicy;
for (const players of [2, 3, 4]) {
  const hash = createHash("sha1");
  const t0 = performance.now();
  let decisions = 0;
  for (let seed = 1; seed <= n; seed++) {
    const g = new Game({ players, rng: mulberry32(seed), policies: policy });
    for (let d = g.decision(); d; d = g.decision()) {
      decisions++;
      g.apply(d.options[policy.choose(g, d)]);
    }
    hash.update(g.players.map((p) => p.inf).join(",") + ";");
  }
  const ms = (performance.now() - t0) / n;
  console.log(`${players} players: ${ms.toFixed(3)} ms a game, ${(decisions / n).toFixed(0)} decisions, ${hash.digest("hex").slice(0, 10)}`);
}
