/**
 * Times campaigns with `--test` in one seat and `fated` in the rest, on one core, and hashes their results.
 * `node scripts/campbench.ts --test search16 --n 3`
 */
import { createHash } from "node:crypto";
import { parseArgs } from "node:util";
import { Campaign } from "../src/campaign.ts";
import { fated } from "../src/fated.ts";
import { mulberry32 } from "../src/game.ts";
import { player } from "./campaign.ts";

const { values: args } = parseArgs({ options: { test: { type: "string", default: "search16" }, n: { type: "string", default: "3" } } });
const [test, bot] = [player(args.test), fated()];
const hash = createHash("sha256");
const start = performance.now();
for (let i = 0; i < Number(args.n); i++) {
  const players = 2 + (i % 3);
  const g = new Campaign({ players, rng: mulberry32(i + 1), policies: Array.from({ length: players }, (_, s) => (s === 0 ? test : bot)) });
  for (let d = g.decision(); d; d = g.decision()) g.apply(d.options[g.policies[d.seat].choose(g, d)]);
  hash.update(`${g.winner} ${g.players.map((p) => p.power)}\n`);
}
console.log(`${((performance.now() - start) / 1000 / Number(args.n)).toFixed(2)} s a campaign, ${hash.digest("hex").slice(0, 12)}`);
