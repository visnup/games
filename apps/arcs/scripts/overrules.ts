import { parseArgs } from "node:util";
import { type Decision, Game, mulberry32, randomPolicy } from "../src/game.ts";
import { hard } from "../src/hard.ts";
import { isAction } from "../src/learned.ts";
import { STEPS, type StepName } from "../src/players.ts";
import { describe } from "./decisions.ts";

// Where Hard's action model overrules the default, grouped by the default's step that made the
// pick, with the most common swaps. Each is a candidate rule for the default.

const NAMES = Object.keys(STEPS) as StepName[];

function why(g: Game, d: Decision): [StepName | "random", number] {
  for (const s of NAMES) {
    const i = STEPS[s](g, d);
    if (i !== undefined) return [s, i];
  }
  return ["random", randomPolicy.choose(g, d)];
}

const { values: args } = parseArgs({ options: { n: { type: "string", default: "500" }, players: { type: "string", default: "4" } } });
const groups = new Map<string, { n: number; overruled: number; swaps: Map<string, number> }>();
const rng = mulberry32(1);
for (let i = 0; i < Number(args.n); i++) {
  const g = new Game({ players: Number(args.players), rng, policies: hard });
  for (let d = g.decision(); d; d = g.decision()) {
    const choice = hard.choose(g, d);
    if (isAction(d)) {
      const [step, pick] = why(g, d);
      const group = groups.get(step) ?? { n: 0, overruled: 0, swaps: new Map() };
      group.n++;
      if (choice !== pick) {
        group.overruled++;
        const swap = `${describe(g, d.seat, d.options[pick])} → ${describe(g, d.seat, d.options[choice])}`;
        group.swaps.set(swap, (group.swaps.get(swap) ?? 0) + 1);
      }
      groups.set(step, group);
    }
    g.apply(d.options[choice]);
  }
}
console.log(`${args.n} games of ${args.players} among Hard bots: action decisions by the default step that would make them\n`);
for (const [step, g] of [...groups].sort((a, b) => b[1].overruled - a[1].overruled)) {
  console.log(`${step.padEnd(10)} ${String(g.n).padStart(7)} decisions, ${((100 * g.overruled) / g.n).toFixed(0).padStart(3)}% overruled`);
  for (const [swap, k] of [...g.swaps].sort((a, b) => b[1] - a[1]).slice(0, 6)) console.log(`    ${String(k).padStart(6)}  ${swap}`);
}
