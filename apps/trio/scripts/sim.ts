import { parseArgs } from "node:util";
import { parallel } from "kit/parallel.ts";
import { Game, type Mode, mulberry32, type Policy, randomPolicy } from "../src/game.ts";
import { defaultPolicy, easyPolicy } from "../src/players.ts";

/** `random`, `easy` or `default` (Medium). */
export function policy(name: string): Policy {
  if (name === "random") return randomPolicy;
  if (name === "easy") return easyPolicy;
  if (name === "default") return defaultPolicy;
  throw new Error(`no player ${name}`);
}

/** Plays `n` games of `players`, `test` in one seat, turning with each game, and `field` in the rest. Seat 0 goes first. */
export function simulate(players: number, mode: Mode, test: string, field: string, seed: number, n: number) {
  const rng = mulberry32(seed);
  const a = policy(test);
  const b = policy(field);
  let wins = 0;
  let draws = 0;
  let turns = 0;
  const bySeat = Array(players).fill(0);
  for (let i = 0; i < n; i++) {
    const seat = i % players;
    const g = new Game({ players, mode, rng, policies: Array.from({ length: players }, (_, s) => (s === seat ? a : b)) }).run();
    wins += +(g.winner === seat);
    draws += +(g.winner === undefined);
    turns += g.turns;
    if (g.winner === seat) bySeat[seat]++;
  }
  return { wins, draws, turns, bySeat };
}

if (import.meta.main) {
  const { values: args } = parseArgs({
    options: {
      n: { type: "string", default: "10000" },
      players: { type: "string", default: "3,4,5,6" },
      mode: { type: "string", default: "simple" },
      test: { type: "string", default: "default" },
      field: { type: "string", default: "default" },
    },
  });
  const n = Number(args.n);
  for (const mode of args.mode.split(",") as Mode[])
    for (const players of args.players.split(",").map(Number)) {
      console.log(`\n${n} games of ${players} in ${mode} mode, against ${args.field}; a fair share is ${(100 / players).toFixed(1)}%\n`);
      console.log("player      win   ±2se  turns  draws  win by seat, first player first");
      for (const test of args.test.split(",")) {
        const start = performance.now();
        const r = await parallel<ReturnType<typeof simulate>>(import.meta.url, "simulate", [players, mode, test, args.field], n);
        const p = r.wins / n;
        const se = 2 * Math.sqrt((p * (1 - p)) / n);
        const seats = r.bySeat.map((w) => `${((100 * w * players) / n).toFixed(1)}%`).join(" ");
        console.log(
          `${test.padEnd(10)}${(100 * p).toFixed(1).padStart(5)}%${(100 * se).toFixed(1).padStart(6)}${(r.turns / n).toFixed(1).padStart(7)}${String(r.draws).padStart(7)}  ${seats}  ${((performance.now() - start) / n).toFixed(3)} ms a game`,
        );
      }
    }
}
