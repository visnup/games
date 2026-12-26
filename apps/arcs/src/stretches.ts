import engines from "../engines/list.json" with { type: "json" };
import type { Handoff } from "./frozen.ts";
import type { Setup } from "./replay.ts";

// A saved game is its seed and its picks, in stretches by the engine that made them. Each stretch
// replays on its own engine, which hands its board to the next.

/** The engine of games saved before they said. */
export const FIRST = engines[0];
/** This checkout's engine. `scripts/freeze.ts --check` holds it to that. */
export const ENGINE = engines.at(-1)!;

/** What the server tells a page built with another engine. */
export const UPDATED = "the rules were updated: reload the page";

/** The picks from number `from` up to the next stretch, or the last. */
export type Stretch = { engine: string; from: number };
/** Where this engine takes a game over from an earlier one: at pick `n`. */
export type Start = Handoff & { n: number };
/** Has `engine` play `picks` and hand the game on. */
export type Leave = (engine: string, setup: Setup, picks: number[], from?: Handoff) => Promise<Handoff>;

export const stretchesOf = ({ picks, engines }: { picks: number[]; engines?: Stretch[] }): Stretch[] => engines ?? (picks.length ? [{ engine: FIRST, from: 0 }] : []);

/** `stretches` once this engine adds pick `n`. */
export const extend = (stretches: Stretch[], n: number) => (stretches.at(-1)?.engine === ENGINE ? stretches : [...stretches, { engine: ENGINE, from: n }]);

/** Where this engine takes `setup`'s game over, or nothing when it plays the whole game. */
export async function startOf(setup: Setup, picks: number[], stretches: Stretch[], leave: Leave): Promise<Start | undefined> {
  let from: Handoff | undefined;
  let n = 0;
  for (const [i, s] of stretches.entries()) {
    if (i === stretches.length - 1 && s.engine === ENGINE) break;
    n = stretches[i + 1]?.from ?? picks.length;
    from = await leave(s.engine, setup, picks.slice(s.from, n), from);
  }
  return from && { ...from, n };
}
