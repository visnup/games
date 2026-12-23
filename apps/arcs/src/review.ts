import { describe } from "./describe.ts";
import { type Decision, Game, mulberry32 } from "./game.ts";
import { actionForest, forest } from "./hard.ts";
import { candidates, isAction, isCards, learned } from "./learned.ts";
import { defaultPolicy } from "./players.ts";
import { replay, type Setup } from "./replay.ts";
import { drop, redeal, sum } from "./search.ts";

/** An option in words, and its mean Power margin at the end of the chapter. */
type Played = { say: string; margin: number };

/**
 * A decision `seat` made: what they chose, the best option raced, and the first choice of Hard's
 * models, and whether theirs was that or Medium's. `lost` is what the best gained over theirs, and
 * `beat` what theirs gained over the models', each 0 unless fresh deals bear it out.
 */
export type Reviewed = { n: number; chapter: number; chose: Played; best: Played; first: Played; hard: boolean; medium: boolean; lost: number; beat: number };

/** The least difference worth a flag: a Power at the end of the chapter. */
const POWER = 1;
/** A finished game's score: a win, or less a loss, however wide. */
const WIN = 20;
/** The redeals each option is played out on. */
export const DEALS = 96;

/**
 * The card and action decisions `seat` made in `log` where there was a choice, by pick, with each
 * game then when `clone` is set. `margin` is the real game's score at the end of the decision's
 * chapter, as a playout's: `seat`'s Power margin, or `WIN` or `-WIN` if the game ended.
 */
export function decisions(setup: Setup, log: number[], seat: number, clone = false) {
  const people = { ...setup, bots: setup.bots.map(() => false as const) };
  const at: { n: number; chapter: number; margin: number; g?: Game; d: Decision }[] = [];
  let n = 0;
  let open = 0;
  const close = (margin: number) => {
    for (; open < at.length; open++) at[open].margin = margin;
  };
  const { game } = replay(people, log, {}, (g, d) => {
    if (open < at.length && at[open].chapter !== g.chapter) close(g.margin(seat));
    if (d.seat === seat && (isCards(d) ? d.options.length > 1 : isAction(d))) at.push({ n, chapter: g.chapter, margin: 0, g: clone ? g.clone() : undefined, d });
    n++;
  });
  close(game.over ? (game.winner === seat ? WIN : -WIN) : game.margin(seat));
  return at as { n: number; chapter: number; margin: number; g: Game; d: Decision }[];
}

const hard = learned(forest, defaultPolicy, actionForest, true);

/** The mean of `a` over `b`, deal by deal, and its standard error. */
function gap(a: number[], b: number[]) {
  const diff = a.map((x, t) => x - b[t]);
  const mean = sum(diff) / diff.length;
  return { mean, se: Math.sqrt(sum(diff.map((x) => (x - mean) ** 2)) / (diff.length - 1) / diff.length) };
}

/**
 * One of `decisions`' plays, cloned, where `seat` took option `chose`. Each option, as many as
 * Hard's search weighs, plays out on redeals of what `seat` couldn't see, the same redeals for
 * every option, to the end of the chapter, with Hard's models in `seat` and Medium in the rest
 * after. Options race 8 redeals at a time. After 16, one drops out once it's 2 standard errors
 * behind the leader, or can't differ from `chose` by enough to flag. `chose` plays all `DEALS`. An
 * option scores `seat`'s Power margin over the best Rival then, its mean over the redeals it
 * played. The leader of a race looks better than it is, so a difference counts only once `DEALS`
 * fresh redeals show it too, by a Power and by 2 standard errors. A playout that ends the game
 * scores `WIN` for a win and `-WIN` for a loss, so two ways to the same result cost nothing.
 */
export function review(setup: Setup, seat: number, { n, g, d }: { n: number; g: Game; d: Decision }, chose: number, who?: (s: number) => string): Reviewed {
  const hint = defaultPolicy.choose(g.clone(), d);
  const top = hard.choose(g.clone(), d);
  const which = new Set([...(isCards(d) ? d.options.keys() : candidates(g, d, hint)), chose, top]);
  const rng = mulberry32(setup.seed + n);
  const deal = () => Array.from({ length: DEALS }, () => Math.floor(rng() * 2 ** 31));
  const playout = (i: number, seed: number) => {
    const c = redeal(g, seat, seed);
    c.policies = c.policies.map((_, s) => (s === seat ? hard : defaultPolicy));
    try {
      c.decision();
      c.apply(d.options[i]);
      for (let e = c.decision(); e && c.chapter === g.chapter; e = c.decision()) c.apply(e.options[c.policies[e.seat].choose(c, e)]);
    } catch {
      return -30;
    }
    return c.over ? (c.winner === seat ? WIN : -WIN) : c.margin(seat);
  };
  const all = [...which].map((i) => ({ i, v: [] as number[] }));
  const mine = all.find((o) => o.i === chose)!;
  const first = all.find((o) => o.i === top)!;
  const flaggable = (a: number[], b: number[]) => {
    const { mean, se } = gap(a, b);
    return mean + 2 * se >= POWER;
  };
  const seeds = deal();
  let live = all;
  for (let j = 0; j < DEALS; j += 8) {
    for (const o of live) for (const seed of seeds.slice(j, j + 8)) o.v.push(playout(o.i, seed));
    if (j) live = drop(live, (o) => o === mine || o === first).filter((o) => o === mine || flaggable(o.v, mine.v) || (o === first && flaggable(mine.v, o.v)));
  }
  const margin = (o: { v: number[] }) => sum(o.v) / o.v.length;
  const best = live.reduce((a, b) => (margin(b) > margin(a) ? b : a));
  const gained = (a: typeof mine, b: typeof mine) => {
    if (!live.includes(a) || !live.includes(b) || margin(a) - margin(b) < POWER) return 0;
    const fresh = deal();
    const { mean, se } = gap(
      fresh.map((seed) => playout(a.i, seed)),
      fresh.map((seed) => playout(b.i, seed)),
    );
    return mean >= Math.max(POWER, 2 * se) ? mean : 0;
  };
  const played = (o: typeof mine) => ({ say: describe(g, seat, d.options[o.i], who), margin: margin(o) });
  return { n, chapter: g.chapter, chose: played(mine), best: played(best), first: played(first), hard: chose === top, medium: chose === hint, lost: gained(best, mine), beat: gained(mine, first) };
}
