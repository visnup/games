import { parseArgs } from "node:util";
import { parallel } from "kit/parallel.ts";
import { Game, mulberry32, type Policy, randomPolicy } from "../src/game.ts";
import { defaultPolicy, STEPS, type StepName, without } from "../src/players.ts";
import { search } from "../src/search.ts";
import { LEAGUE, VARIANTS } from "./variants.ts";

/** `random`, `default`, a variant, `-step` for the default without that step, or `hard:k:deals:rounds`. A `league` field seats a default from every version in turn. */
export function policy(name: string): Policy {
  if (name === "random") return randomPolicy;
  if (name === "default") return defaultPolicy;
  if (name in VARIANTS) return VARIANTS[name];
  if (name.startsWith("hard")) return search(...name.split(":").slice(1).map(Number));
  if (name.startsWith("-") && name.slice(1) in STEPS) return without(name.slice(1) as StepName);
  throw new Error(`no player ${name}`);
}

/** Plays `n` games of `players`, `test` in one seat, turning with each game, and `field` in the rest. */
export function simulate(players: number, test: string, field: string, seed: number, n: number) {
  const rng = mulberry32(seed);
  const a = policy(test);
  const b = field === "league" ? LEAGUE : [policy(field)];
  let wins = 0;
  let inf = 0;
  let margin = 0;
  for (let i = 0; i < n; i++) {
    const seat = i % players;
    const g = new Game({ players, rng, policies: Array.from({ length: players }, (_, s) => (s === seat ? a : b[(i + s) % b.length])) });
    g.run();
    wins += +(g.winners![0] === seat);
    inf += g.players[seat].inf;
    margin += g.players[seat].inf - Math.max(...g.players.filter((p) => p.seat !== seat).map((p) => p.inf));
  }
  return { wins, inf, margin };
}

if (import.meta.main) {
  const { values: args } = parseArgs({
    options: {
      n: { type: "string", default: "10000" },
      players: { type: "string", default: "4" },
      test: { type: "string", default: "default" },
      field: { type: "string", default: "random" },
      drops: { type: "boolean", default: false },
      variants: { type: "boolean", default: false },
    },
  });
  const n = Number(args.n);
  const counts = args.players.split(",").map(Number);
  const tests = args.drops ? ["default", ...Object.keys(STEPS).map((s) => `-${s}`)] : args.variants ? ["default", ...Object.keys(VARIANTS)] : args.test.split(",");
  const field = args.drops || args.variants ? "default" : args.field;
  for (const players of counts) {
    console.log(`\n${n} games of ${players}, against ${field}; a fair share is ${(100 / players).toFixed(1)}%\n`);
    console.log("player          win   ±2se    inf  margin");
    for (const test of tests) {
      const start = performance.now();
      const r = await parallel<ReturnType<typeof simulate>>(import.meta.url, "simulate", [players, test, field], n);
      const p = r.wins / n;
      const se = 2 * Math.sqrt((p * (1 - p)) / n);
      const ms = (performance.now() - start) / n;
      console.log(`${test.padEnd(14)}${(100 * p).toFixed(1).padStart(5)}%${(100 * se).toFixed(1).padStart(6)}${(r.inf / n).toFixed(1).padStart(7)}${(r.margin / n).toFixed(1).padStart(8)}  ${ms.toFixed(3)} ms a game`);
    }
  }
}
