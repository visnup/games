import type { Decision, Game } from "./game.ts";
import { isAction, isCards } from "./learned.ts";
import { type Past, rerun, today } from "./past.ts";
import type { Setup } from "./replay.ts";

// What the page needs of a review. `review.ts` loads the bots' models, so only workers import it.

/** A decision someone made, in words, and what each seat could expect at the game's end once they'd made it: its Power, on average, the `low` and `high` that 8 in 10 playouts fell between, and its chance of winning, from 0 to 1. */
export type Point = { n: number; chapter: number; seat: number; say: string; power: number[]; low: number[]; high: number[]; win: number[] };

/**
 * A decision `seat` made, in words: what they chose, the best option raced, and the first choice
 * of Hard's models, and whether theirs was that or Medium's. `lost` is the chance of winning,
 * from 0 to 1, the best gained over theirs, and `beat` what theirs gained over the models', each 0
 * unless fresh deals bear it out.
 */
export type Reviewed = { n: number; chapter: number; chose: string; best: string; first: string; hard: boolean; medium: boolean; lost: number; beat: number };

/** The least difference in the chance of winning worth a flag. */
export const LEAST = 0.03;
/** The redeals each option is played out on. */
export const DEALS = 96;

/** The card and action decisions made in `log` where there was a choice, `seat`'s or everyone's, by pick, with a copy of each game then when `clone` is set. Leaves out those an earlier engine offered other options for. */
export function decisions(setup: Setup, log: number[], seat?: number, clone = false, past?: Past) {
  const people = { ...setup, bots: setup.bots.map(() => false as const) };
  const at: { n: number; chapter: number; g?: Game; d: Decision }[] = [];
  let n = 0;
  rerun(people, log, past, (g, d) => {
    if ((seat === undefined || d.seat === seat) && (isCards(d) ? d.options.length > 1 : isAction(d))) {
      const now = n < (past?.start.n ?? 0) ? today(g, d) : d;
      if (now) at.push({ n, chapter: g.chapter, g: clone ? g.clone() : undefined, d: now });
    }
    n++;
  });
  return at as { n: number; chapter: number; g: Game; d: Decision }[];
}
