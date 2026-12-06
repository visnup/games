/**
 * Plays games with `--test` in every seat and counts turns where ships move from A to B and later
 * from B back to A. Prints how often, and the first few turns' moves.
 */
import { parseArgs } from "node:util";
import { Game, mulberry32 } from "../src/game.ts";
import { hard } from "../src/hard.ts";
import { expert } from "../src/search.ts";
import { defaultPolicy } from "../src/players.ts";
import { VARIANTS } from "./variants.ts";

const { values: args } = parseArgs({ options: { n: { type: "string", default: "200" }, players: { type: "string", default: "4" }, test: { type: "string", default: "hard" } } });
const policy = args.test === "hard" ? hard : args.test === "expert" ? expert : args.test === "default" ? defaultPolicy : VARIANTS[args.test];
const rng = mulberry32(1);
let turns = 0;
let bad = 0;
const shown: string[] = [];
for (let i = 0; i < Number(args.n); i++) {
  const g = new Game({ players: Number(args.players), rng, policies: policy });
  let turn: unknown = null;
  let moves: [number, number, number][] = [];
  const check = () => {
    if (!moves.length) return;
    turns++;
    if (moves.some(([a, b], j) => moves.slice(j + 1).some(([c, d]) => c === b && d === a))) {
      bad++;
      if (shown.length < 5) shown.push(moves.map(([a, b, k]) => `${a}->${b}×${k}`).join(" "));
    }
  };
  for (let d = g.decision(); d; d = g.decision()) {
    if (g.turn !== turn) {
      check();
      turn = g.turn;
      moves = [];
    }
    const c = d.options[policy.choose(g, d)];
    if (c.kind === "move") moves.push([c.from, c.to, c.fresh + c.damaged]);
    g.apply(c);
  }
  check();
}
console.log(`${args.test}, ${args.players} players: ${bad} of ${turns} turns with moves go back and forth (${((100 * bad) / turns).toFixed(1)}%)`);
for (const s of shown) console.log("  " + s);
