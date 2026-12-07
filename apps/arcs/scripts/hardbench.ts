import { createHash } from "node:crypto";
import { parseArgs } from "node:util";
import { Game, mulberry32 } from "../src/game.ts";
import { hard } from "../src/hard.ts";
import { defaultPolicy } from "../src/players.ts";
import { expert } from "../src/search.ts";

/** Plays `--n` games of `--test` (default, hard or expert) in every seat on one core, and prints ms a game and a hash of the results. */
const { values: args } = parseArgs({
  options: { n: { type: "string", default: "100" }, players: { type: "string", default: "4" }, test: { type: "string", default: "hard" }, leaders: { type: "boolean", default: false } },
});
const players = Number(args.players);
const policy = args.test === "expert" ? expert : args.test === "default" ? defaultPolicy : hard;
const rng = mulberry32(1);
const hash = createHash("sha256");
const start = performance.now();
for (let i = 0; i < Number(args.n); i++) {
  const g = new Game({ players, rng, leaders: args.leaders, policies: policy });
  g.run();
  hash.update(`${g.winner} ${g.players.map((p) => p.power)} ${g.steps};`);
}
console.log(`${players} players, ${args.test}: ${((performance.now() - start) / Number(args.n)).toFixed(2)} ms a game, ${hash.digest("hex").slice(0, 12)}`);
