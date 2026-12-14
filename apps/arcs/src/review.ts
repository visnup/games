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

/** The redeals each option is played out on. */
export const DEALS = 96;

/**
 * Every card and action decision `seat` made in `log` where there was a choice. Each option, as
 * many as Hard's search weighs, plays out on `deals` redeals of what `seat` couldn't see, the same
 * redeals for every option, to the end of the chapter, everyone playing Medium after. An option
 * scores `seat`'s Power margin over the best Rival then, plus 10 for a win, as Hard's search does.
 * With `part: [i, k]`, only every `k`th decision from the `i`th, so `k` workers can share it.
 */
export function* review(
  setup: Setup,
  log: number[],
  seat: number,
  { deals = DEALS, part = [0, 1] as [number, number], who }: { deals?: number; part?: [number, number]; who?: (s: number) => string } = {},
): Generator<Reviewed> {
  const people = { ...setup, bots: setup.bots.map(() => false as const) };
  const at: { n: number; g: Game; d: Decision }[] = [];
  let n = 0;
  let mine = 0;
  replay(people, log, {}, (g, d) => {
    if (d.seat === seat && (isCards(d) ? d.options.length > 1 : isAction(d)) && mine++ % part[1] === part[0]) at.push({ n, g: g.clone(), d });
    n++;
  });
  for (const { n, g, d } of at) {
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
      c.policies = c.policies.map(() => defaultPolicy);
      try {
        c.decision();
        c.apply(d.options[i]);
        for (let e = c.decision(); e && c.chapter === g.chapter; e = c.decision()) c.apply(e.options[defaultPolicy.choose(c, e)]);
      } catch {
        return -30;
      }
      return c.margin(seat) + (c.winner === seat ? 10 : 0);
    };
    yield {
      n,
      chapter: g.chapter,
      chose,
      hint,
      hard: top,
      options: which.map((i) => ({ i, margin: seeds.reduce((s, seed) => s + playout(i, seed), 0) / deals, say: describe(g, seat, d.options[i], who) })),
    };
  }
}
