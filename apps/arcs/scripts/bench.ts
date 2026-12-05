import { createHash } from "node:crypto";
import { parseArgs } from "node:util";
import { Game, mulberry32 } from "../src/game.ts";
import { defaultPolicy } from "../src/players.ts";
import { LEAGUE } from "./variants.ts";

/**
 * Plays `--n` games on one core, the default against the league, and prints ms a game and a hash
 * of every game's result. A speedup must leave the hash alone.
 */
const { values: args } = parseArgs({ options: { n: { type: "string", default: "2000" }, players: { type: "string", default: "4" } } });
const players = Number(args.players);
const rng = mulberry32(1);
const hash = createHash("sha256");
const start = performance.now();
for (let i = 0; i < Number(args.n); i++) {
  const g = new Game({ players, rng, policies: Array.from({ length: players }, (_, s) => (s === i % players ? defaultPolicy : LEAGUE[(i + s) % LEAGUE.length])) });
  g.run();
  hash.update(`${g.winner} ${g.players.map((p) => p.power)} ${g.steps};`);
}
console.log(`${players} players: ${((performance.now() - start) / Number(args.n)).toFixed(3)} ms a game, ${hash.digest("hex").slice(0, 12)}`);
