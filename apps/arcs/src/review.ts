import { shuffle } from "kit/rng.ts";
import { scoreFast } from "kit/trees.ts";
import { chance } from "./chance.ts";
import { describe } from "./describe.ts";
import { type Decision, Game, mulberry32 } from "./game.ts";
import { actionForest, forest } from "./hard.ts";
import { ACTION, actionRows, candidates, isCards, learned } from "./learned.ts";
import { defaultPolicy } from "./players.ts";
import { DEALS, LEAST, type Point, type Reviewed } from "./plays.ts";
import type { Setup } from "./replay.ts";
import { drop, redeal, sum } from "./search.ts";

/** How many actions each of Medium and Hard puts in the race. */
const BEST = 5;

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
 * An option scores `seat`'s `chance` of winning then, its mean over the redeals it played. The
 * leader of a race looks better than it is, so a difference counts only once `DEALS` fresh redeals
 * show it too, by `LEAST` and by 2 standard errors.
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
      return 0;
    }
    return chance(c, seat);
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
    return mean + 2 * se >= LEAST;
  };
  const seeds = deal();
  let live = all;
  for (let j = 0; j < DEALS && live.length > 1; j += 8) {
    for (const o of live) for (const seed of seeds.slice(j, j + 8)) o.v.push(playout(o.i, seed));
    if (j) live = drop(live, (o) => o === mine || o === first).filter((o) => o === mine || flaggable(o.v, mine.v) || (o === first && flaggable(mine.v, o.v)));
  }
  const score = (o: { v: number[] }) => sum(o.v) / o.v.length;
  const best = live.reduce((a, b) => (score(b) > score(a) ? b : a));
  const gained = (a: typeof mine, b: typeof mine) => {
    if (a === b || !live.includes(a) || !live.includes(b) || score(a) - score(b) < LEAST) return 0;
    const fresh = deal();
    const { mean, se } = gap(
      fresh.map((seed) => playout(a.i, seed)),
      fresh.map((seed) => playout(b.i, seed)),
    );
    return mean >= Math.max(LEAST, 2 * se) ? mean : 0;
  };
  const say = (o: typeof mine) => describe(g, seat, d.options[o.i], who);
  return { n, chapter: g.chapter, chose: say(mine), best: say(best), first: say(first), hard: chose === top, medium: chose === hint, lost: gained(best, mine), beat: gained(mine, first) };
}
