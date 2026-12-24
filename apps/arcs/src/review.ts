import { shuffle } from "kit/rng.ts";
import { scoreFast } from "kit/trees.ts";
import { describe } from "./describe.ts";
import { type Decision, Game, mulberry32 } from "./game.ts";
import { actionForest, forest } from "./hard.ts";
import { ACTION, actionRows, candidates, isAction, isCards, learned } from "./learned.ts";
import { defaultPolicy } from "./players.ts";
import { replay, type Setup } from "./replay.ts";
import { drop, redeal, sum } from "./search.ts";

/** A decision someone made, in words, and what each seat could expect at the game's end once they'd made it: its Power, on average, the `low` and `high` that 8 in 10 playouts fell between, and its chance of winning, from 0 to 1. */
export type Point = { n: number; chapter: number; seat: number; say: string; power: number[]; low: number[]; high: number[]; win: number[] };

/**
 * A decision `seat` made, in words: what they chose, the best option raced, and the first choice
 * of Hard's models, and whether theirs was that or Medium's. `lost` is the Power the best gained
 * over theirs, and `beat` what theirs gained over the models', each 0 unless fresh deals bear it out.
 */
export type Reviewed = { n: number; chapter: number; chose: string; best: string; first: string; hard: boolean; medium: boolean; lost: number; beat: number };

/** The least difference worth a flag: a Power at the end of the chapter. */
const POWER = 1;
/** A finished game's score: a win, or less a loss, however wide. */
const WIN = 20;
/** How many actions each of Medium and Hard puts in the race. */
const BEST = 5;
/** The redeals each option is played out on. */
export const DEALS = 96;

/** The card and action decisions made in `log` where there was a choice, `seat`'s or everyone's, by pick, with a copy of each game then when `clone` is set. */
export function decisions(setup: Setup, log: number[], seat?: number, clone = false) {
  const people = { ...setup, bots: setup.bots.map(() => false as const) };
  const at: { n: number; chapter: number; g?: Game; d: Decision }[] = [];
  let n = 0;
  replay(people, log, {}, (g, d) => {
    if ((seat === undefined || d.seat === seat) && (isCards(d) ? d.options.length > 1 : isAction(d))) at.push({ n, chapter: g.chapter, g: clone ? g.clone() : undefined, d });
    n++;
  });
  return at as { n: number; chapter: number; g: Game; d: Decision }[];
}

/**
 * One of `decisions`' plays, cloned, where its seat took option `chose`, played out to the end of
 * the game `DEALS` times by Medium in every seat. Hands are the real ones. Only dice and draws
 * differ. Every decision of a game plays the same seeds, so a line moves less by luck. Over 43
 * games people finished, seats given 60 to 80% won 69% of the time, and those given 20 to 40% won
 * 29% (2026-12-23).
 */
export function point(setup: Setup, { n, g, d }: { n: number; g: Game; d: Decision }, chose: number, who?: (s: number) => string): Point {
  const power = g.players.map((): number[] => []);
  const won = g.players.map(() => 0);
  for (let j = 0; j < DEALS; j++) {
    const c = g.clone();
    c.rng = mulberry32(setup.seed + j);
    c.courtDeck = shuffle([...c.courtDeck], c.rng);
    c.policies = c.policies.map(() => defaultPolicy);
    try {
      c.apply(d.options[chose]);
      for (let e = c.decision(); e; e = c.decision()) c.apply(e.options[defaultPolicy.choose(c, e)]);
    } catch {
      continue;
    }
    won[c.winner!]++;
    c.players.forEach((p, s) => power[s].push(p.power));
  }
  const played = Math.max(1, power[0].length);
  for (const xs of power) xs.sort((a, b) => a - b);
  const at = (q: number) => power.map((xs) => xs[Math.floor(q * (xs.length - 1))] ?? 0);
  return {
    n,
    chapter: g.chapter,
    seat: d.seat,
    say: describe(g, d.seat, d.options[chose], who),
    power: power.map((xs) => +(sum(xs) / played).toFixed(1)),
    low: at(0.1),
    high: at(0.9),
    win: won.map((x) => +(x / played).toFixed(3)),
  };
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
 * after. Past `BEST` actions, only the `BEST` in Medium's playouts and the `BEST` by Hard's model
 * do: 39% less time, and as near the full race's flags as the full race on other redeals (114
 * decisions of people's, 2026-12-23). Options race 8 redeals at a time. After 16, one drops out
 * once it's 2 standard errors behind the leader, or can't differ from `chose` by enough to flag.
 * An option scores `seat`'s Power margin over the best Rival then, its mean over the redeals it
 * played. The leader of a race looks better than it is, so a difference counts only once `DEALS`
 * fresh redeals show it too, by a Power and by 2 standard errors. A playout that ends the game
 * scores `WIN` for a win and `-WIN` for a loss, so two ways to the same result cost nothing.
 */
export function review(setup: Setup, seat: number, { n, g, d }: { n: number; g: Game; d: Decision }, chose: number, who?: (s: number) => string): Reviewed {
  const hint = defaultPolicy.choose(g.clone(), d);
  const top = hard.choose(g.clone(), d);
  const rng = mulberry32(setup.seed + n);
  const deal = () => Array.from({ length: DEALS }, () => Math.floor(rng() * 2 ** 31));
  const playout = (i: number, seed: number, policy = hard) => {
    const c = redeal(g, seat, seed);
    c.policies = c.policies.map((_, s) => (s === seat ? policy : defaultPolicy));
    try {
      c.decision();
      c.apply(d.options[i]);
      for (let e = c.decision(); e && c.chapter === g.chapter; e = c.decision()) c.apply(e.options[c.policies[e.seat].choose(c, e)]);
    } catch {
      return -30;
    }
    return c.over ? (c.winner === seat ? WIN : -WIN) : c.margin(seat);
  };
  let which = isCards(d) ? [...d.options.keys()] : candidates(g, d, hint);
  if (!isCards(d) && which.length > BEST) {
    const best = (scores: ArrayLike<number>) =>
      [...which.keys()]
        .sort((a, b) => scores[b] - scores[a])
        .slice(0, BEST)
        .map((k) => which[k]);
    const xs = actionRows(g, d, hint, which);
    const few = deal().slice(0, 12);
    which = [...best(which.map((i) => sum(few.map((seed) => playout(i, seed, defaultPolicy))))), ...best(scoreFast(actionForest, xs, xs[0].length - ACTION))];
  }
  const all = [...new Set([...which, chose, top])].map((i) => ({ i, v: [] as number[] }));
  const mine = all.find((o) => o.i === chose)!;
  const first = all.find((o) => o.i === top)!;
  const flaggable = (a: number[], b: number[]) => {
    const { mean, se } = gap(a, b);
    return mean + 2 * se >= POWER;
  };
  const seeds = deal();
  let live = all;
  for (let j = 0; j < DEALS && live.length > 1; j += 8) {
    for (const o of live) for (const seed of seeds.slice(j, j + 8)) o.v.push(playout(o.i, seed));
    if (j) live = drop(live, (o) => o === mine || o === first).filter((o) => o === mine || flaggable(o.v, mine.v) || (o === first && flaggable(mine.v, o.v)));
  }
  const margin = (o: { v: number[] }) => sum(o.v) / o.v.length;
  const best = live.reduce((a, b) => (margin(b) > margin(a) ? b : a));
  const gained = (a: typeof mine, b: typeof mine) => {
    if (a === b || !live.includes(a) || !live.includes(b) || margin(a) - margin(b) < POWER) return 0;
    const fresh = deal();
    const { mean, se } = gap(
      fresh.map((seed) => playout(a.i, seed)),
      fresh.map((seed) => playout(b.i, seed)),
    );
    return mean >= Math.max(POWER, 2 * se) ? mean : 0;
  };
  const say = (o: typeof mine) => describe(g, seat, d.options[o.i], who);
  return { n, chapter: g.chapter, chose: say(mine), best: say(best), first: say(first), hard: chose === top, medium: chose === hint, lost: gained(best, mine), beat: gained(mine, first) };
}
