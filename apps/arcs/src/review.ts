import { describe } from "./describe.ts";
import { type Decision, Game, mulberry32 } from "./game.ts";
import { hard } from "./hard.ts";
import { candidates, isAction, isCards } from "./learned.ts";
import { defaultPolicy } from "./players.ts";
import { replay, type Setup } from "./replay.ts";
import { redeal } from "./search.ts";

/**
 * A decision `seat` made: the options played out, each with its mean Power margin at the end of
 * the chapter, and which of them they chose, the Hint (Medium) would and Hard's models would.
 * Options are indices into the decision's options, and `say` words each.
 */
export type Reviewed = { n: number; chapter: number; chose: number; hint: number; hard: number; options: { i: number; margin: number; say: string }[] };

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
 * many as Hard's search weighs, plays out on `deals` redeals of what `seat` couldn't see, the same
 * redeals for every option, to the end of the chapter, with Hard's models in `seat` and Medium in
 * the rest after. Options race 8 redeals at a time, and one 2 standard errors behind the leader
 * after 16 drops out, but for `seat`'s pick, Medium's and Hard's. An option scores `seat`'s Power
 * margin over the best Rival then, its mean over the redeals it played. A playout that ends the game scores
 * `WIN` for a win and `-WIN` for a loss, so two ways to the same result cost nothing.
 * With `part: [i, k]`, only every `k`th decision from the `i`th, so `k` workers can share it.
 */
export function* review(
  setup: Setup,
  log: number[],
  seat: number,
  { deals = DEALS, part = [0, 1] as [number, number], who }: { deals?: number; part?: [number, number]; who?: (s: number) => string } = {},
): Generator<Reviewed> {
  for (const { n, g, d } of decisions(setup, log, seat, true).filter((_, j) => j % part[1] === part[0])) {
    const chose = log[n];
    const hint = defaultPolicy.choose(g.clone(), d);
    const which = isCards(d) ? d.options.map((_, i) => i) : candidates(g, d, hint);
    for (const i of [chose, hint]) if (!which.includes(i)) which.push(i);
    const top = hard.choose(g.clone(), d);
    if (!which.includes(top)) which.push(top);
    const rng = mulberry32(setup.seed + n);
    const seeds = Array.from({ length: deals }, () => Math.floor(rng() * 2 ** 31));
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
    for (let j = 0; j < deals && live.length > 1; j += 8) {
      for (const o of live) for (let t = j; t < Math.min(j + 8, deals); t++) o.v.push(playout(o.i, seeds[t]));
      if (live[0].v.length < 16) continue;
      const lead = live.reduce((a, b) => (sum(b.v) > sum(a.v) ? b : a));
      live = live.filter((o) => {
        if (o === lead || o.i === chose || o.i === hint || o.i === top) return true;
        const diff = o.v.map((x, t) => lead.v[t] - x);
        const m = sum(diff) / diff.length;
        const se = Math.sqrt(diff.reduce((x, y) => x + (y - m) ** 2, 0) / (diff.length - 1) / diff.length);
        return m < 2 * se;
      });
    }
    yield { n, chapter: g.chapter, chose, hint, hard: top, options: all.map((o) => ({ i: o.i, margin: sum(o.v) / o.v.length, say: describe(g, seat, d.options[o.i], who) })) };
  }
}

const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
