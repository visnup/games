import { readFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { parallel } from "kit/parallel.ts";
import { Game, mulberry32, type Policy, randomPolicy } from "../src/game.ts";
import { defaultPolicy, STEPS, type StepName, without } from "../src/players.ts";
import { flatten } from "kit/trees.ts";
import { actionForest, forest, hard } from "../src/hard.ts";
import { learned } from "../src/learned.ts";
import { playouts } from "./playouts.ts";
import { expert, search } from "../src/search.ts";
import { LEAGUE, TRIALS, VARIANTS } from "./variants.ts";

/** `random`, `default`, a variant, `-step` for the default without that step, `playouts-n` for card play by playouts on n redeals, `expert` for the online Hard, `expert@<model.json>` for it with that action model, `search-k_d[_c[_scope[_self[_race]]]]` for Hard with playouts of its top k options on d redeals to c chapters on (`search.ts`), or a model's `.json` for card play by its trees. `hard+<name>` is `hard` with `<name>` making the rest, `hard@<model.json>` is `hard` with that model's trees making action decisions, `hard~<name>` is `hard` on `<name>` in place of the default, and `hard#<model.json>` is `hard` with that model making card decisions. */
export function policy(name: string): Policy {
  if (name === "random") return randomPolicy;
  if (name === "default") return defaultPolicy;
  if (name === "hard") return hard;
  if (name.startsWith("hard+")) return learned(forest, policy(name.slice(5)));
  if (name.startsWith("hard#")) return learned(flatten(JSON.parse(readFileSync(name.slice(5), "utf8"))), defaultPolicy, actionForest);
  if (name.startsWith("hard~")) return learned(forest, policy(name.slice(5)), actionForest);
  if (name.startsWith("hard@")) return learned(forest, defaultPolicy, flatten(JSON.parse(readFileSync(name.slice(5), "utf8"))));
  if (name in VARIANTS) return VARIANTS[name];
  if (name in TRIALS) return TRIALS[name];
  if (name.startsWith("-") && name.slice(1) in STEPS) return without(name.slice(1) as StepName);
  if (name === "expert") return expert;
  if (name.startsWith("expert@")) return search(8, 64, 0, 2, 0, 2, flatten(JSON.parse(readFileSync(name.slice(7), "utf8"))));
  if (name.startsWith("search-")) return search(...(name.slice(7).split("_").map(Number) as [number, number, number?, number?, number?, number?]));
  if (name.startsWith("playouts")) return playouts(Number(name.split("-")[1] ?? 16));
  if (name.endsWith(".json")) return learned(flatten(JSON.parse(readFileSync(name, "utf8"))));
  throw new Error(`no player ${name}`);
}

/** Plays `n` games of `players`, `test` in one seat, turning with each game, and `field` in the rest. A `league` field seats a default from every version, in turn. */
export function simulate(players: number, test: string, field: string, leaders: boolean, seed: number, n: number) {
  const rng = mulberry32(seed);
  const a = policy(test);
  const b = field === "league" ? null : policy(field);
  let wins = 0;
  let power = 0;
  let chapters = 0;
  let stalled = 0;
  for (let i = 0; i < n; i++) {
    const seat = i % players;
    const g = new Game({ players, rng, leaders, policies: Array.from({ length: players }, (_, s) => (s === seat ? a : (b ?? LEAGUE[(i + s) % LEAGUE.length]))) });
    try {
      g.run();
    } catch {
      stalled++;
      continue;
    }
    wins += +(g.winner === seat);
    power += g.players[seat].power;
    chapters += g.chapter;
  }
  return { wins, power, chapters, stalled };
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
      leaders: { type: "boolean", default: false },
    },
  });
  const n = Number(args.n);
  const players = Number(args.players);
  const tests = args.drops ? ["default", ...Object.keys(STEPS).map((s) => `-${s}`)] : args.variants ? ["default", ...Object.keys(VARIANTS)] : args.test.split(",");
  const field = args.drops || args.variants ? "default" : args.field;
  console.log(`${n} games of ${players}${args.leaders ? " with Leaders & Lore" : ""}, against ${field}; a fair share is ${(100 / players).toFixed(1)}%\n`);
  console.log("player      win   ±2se  power  chapters  stalled");
  for (const test of tests) {
    const start = performance.now();
    const r = await parallel<ReturnType<typeof simulate>>(import.meta.url, "simulate", [players, test, field, args.leaders], n);
    const played = n - r.stalled;
    const p = r.wins / played;
    const se = 2 * Math.sqrt((p * (1 - p)) / played);
    const ms = (performance.now() - start) / n;
    console.log(
      `${test.padEnd(10)}${(100 * p).toFixed(1).padStart(5)}%${(100 * se).toFixed(1).padStart(6)}${(r.power / played).toFixed(1).padStart(7)}${(r.chapters / played).toFixed(2).padStart(10)}${String(r.stalled).padStart(9)}  ${ms.toFixed(2)} ms a game`,
    );
  }
}
