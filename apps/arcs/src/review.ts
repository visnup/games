import { describe } from "./describe.ts";
import { type Decision, Game, mulberry32 } from "./game.ts";
import { hard } from "./hard.ts";
import { candidates, isAction, isCards } from "./learned.ts";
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

/**
 * Every card and action decision `seat` made in `log` where there was a choice. Each option, as
 * many as Hard's search weighs, plays out on `DEALS` redeals of what `seat` couldn't see, the same
 * redeals for every option, to the end of the chapter, with Hard's models in `seat` and Medium in
 * the rest after. Options race 8 redeals at a time, and one 2 standard errors behind the leader
 * after 16 drops out, but for `seat`'s pick, Medium's and Hard's. An option scores `seat`'s Power
 * margin over the best Rival then, its mean over the redeals it played. The leader of a race looks better than it is, so a
 * difference counts only once `DEALS` fresh redeals show it too, by a Power and by 2 standard errors. A playout that ends the game scores
 * `WIN` for a win and `-WIN` for a loss, so two ways to the same result cost nothing.
 * With `part: [i, k]`, only every `k`th decision from the `i`th, so `k` workers can share it.
 */
export function* review(setup: Setup, log: number[], seat: number, { part = [0, 1] as [number, number], who }: { part?: [number, number]; who?: (s: number) => string } = {}): Generator<Reviewed> {
  for (const { n, g, d } of decisions(setup, log, seat, true).filter((_, j) => j % part[1] === part[0])) {
    const chose = log[n];
    const hint = defaultPolicy.choose(g.clone(), d);
    const which = isCards(d) ? d.options.map((_, i) => i) : candidates(g, d, hint);
    for (const i of [chose, hint]) if (!which.includes(i)) which.push(i);
    const top = hard.choose(g.clone(), d);
    if (!which.includes(top)) which.push(top);
    const rng = mulberry32(setup.seed + n);
    const deal = () => Array.from({ length: DEALS }, () => Math.floor(rng() * 2 ** 31));
    const seeds = deal();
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
    const all = which.map((i) => ({ i, v: [] as number[] }));
    let live = all;
    for (let j = 0; j < DEALS && live.length > 1; j += 8) {
      for (const o of live) for (let t = j; t < Math.min(j + 8, DEALS); t++) o.v.push(playout(o.i, seeds[t]));
      if (live[0].v.length >= 16) live = drop(live, (o) => o.i === chose || o.i === hint || o.i === top);
    }
    const margin = (i: number) => {
      const { v } = all.find((o) => o.i === i)!;
      return v.length ? sum(v) / v.length : 0;
    };
    const best = live.reduce((a, b) => (margin(b.i) > margin(a.i) ? b : a)).i;
    const gained = (a: number, b: number) => {
      if (margin(a) - margin(b) < POWER) return 0;
      const diff = deal().map((seed) => playout(a, seed) - playout(b, seed));
      const mean = sum(diff) / DEALS;
      const se = Math.sqrt(sum(diff.map((x) => (x - mean) ** 2)) / (DEALS - 1) / DEALS);
      return mean >= Math.max(POWER, 2 * se) ? mean : 0;
    };
    const played = (i: number) => ({ say: describe(g, seat, d.options[i], who), margin: margin(i) });
    yield { n, chapter: g.chapter, chose: played(chose), best: played(best), first: played(top), hard: chose === top, medium: chose === hint, lost: gained(best, chose), beat: gained(chose, top) };
  }
}
