import type { Campaign } from "./campaign.ts";
import { fated, SLOW } from "./fated.ts";
import type { Decision, Game, Policy } from "./game.ts";
import { candidates, isAction, isCards } from "./learned.ts";
import { best, drop, mean, redeal, swallowed } from "./search.ts";
import { value } from "./value.ts";

/** What `campaignSearch` reports of a race: each option raced, its playouts' scores by deal, their mean and the spaces left at their end. */
type Race = (g: Game, d: Decision, pick: number, raced: { i: number; v: number[]; m: number; n: number; left: number }[]) => void;

/**
 * `base` in a campaign, but at action decisions it races `candidates`, and at card decisions every
 * option, on up to `deals` redeals to the end of the chapter. Everyone plays `base` in the playouts.
 * It scores a playout's end by `score`, by default `value`, the seat's chance of winning the
 * campaign. It keeps `base`'s pick unless the race drops it.
 */
export function campaignSearch(base: Policy, deals: number, score: (c: Campaign, seat: number, from: Campaign) => number = value, assault = false, rollout = base, race?: Race): Policy {
  return {
    choose(g: Game, d: Decision) {
      const pick = base.choose(g, d);
      const card = d.options.length > 1 && isCards(d);
      if (!card && !isAction(d)) return pick;
      const which = card ? d.options.map((_, i) => i) : candidates(g, d, pick, assault);
      if (which.length < 2) return pick;
      const seed = Math.floor(g.rng() * 2 ** 31);
      const era = (g as Game & { era: number }).era;
      const left = new Map<number, number>();
      const playout = (i: number, j: number) => {
        const c = redeal(g, d.seat, seed + j) as Campaign;
        c.policies = c.policies.map(() => rollout);
        try {
          c.decision();
          c.apply(d.options[i]);
          for (let e = c.decision(); e && c.chapter === g.chapter && c.era === era; e = c.decision()) c.apply(e.options[rollout.choose(c, e)]);
        } catch {
          swallowed.n++;
          return -Infinity;
        }
        if (race) left.set(i, (left.get(i) ?? 0) + (c.era === era ? c.objective[d.seat] : c.fate[d.seat] === (g as Campaign).fate[d.seat] ? 0 : (g as Campaign).objective[d.seat]));
        return c.winner !== null ? 100 * +(c.winner === d.seat) : score(c, d.seat, g as Campaign);
      };
      const all = which.map((i) => ({ i, v: [] as number[] }));
      let live = all;
      for (let j = 0; j < deals && live.length > 1; j += 8) {
        for (const o of live) for (let t = j; t < Math.min(j + 8, deals); t++) o.v.push(playout(o.i, t));
        if (live[0].v.length >= Math.min(16, deals)) live = drop(live);
      }
      race?.(
        g,
        d,
        pick,
        all.map((o) => ({ i: o.i, v: o.v, m: mean(o.v), n: o.v.length, left: left.get(o.i)! / o.v.length })),
      );
      return live.some((o) => o.i === pick) ? pick : best(live);
    },
  };
}

/**
 * The Fate-player's score: `value` less `weight` points of win chance a space of objective left.
 * At 1,000, the ceiling test's, the fewest spaces left come first. A playout that crosses
 * into the next Act counts a kept Fate as 0 left, and a lost one as the spaces left at the decision.
 */
export const spaces =
  (weight = 1000) =>
  (c: Campaign, seat: number, from: Campaign) =>
    value(c, seat) - weight * (c.era === from.era ? c.objective[seat] : c.fate[seat] === from.fate[seat] ? 0 : from.objective[seat]);

/**
 * Online Hard in a campaign. On 480 campaigns on 2026-12-09 it won 2.531× a fair share against
 * Medium (±0.116), to 1.910× (±0.135) scoring each playout by Power margin less 2 for each space of
 * objective left, plus 10 for a win. Racing `fated` with the Planet Breaker's trial steps as one more
 * option, kept for the rest of the chapter, tied as the Planet Breaker after the Admiral (70
 * campaigns): 82% wins and 1.5% done, to 86% and 0%. Before the learned leaf, it won 2.596× a fair share against Medium on 480 campaigns (±0.113), to
 * `fated`'s 1.717×. Racing actions alone won 2.469× in about 0.8 times the time. On 960 other
 * campaigns, it won 2.550× (±0.081) to racing actions alone's 2.405× (±0.086). These lost to it,
 * racing actions alone: on 240 campaigns, 32 redeals won 2.342× to its 2.446× in 3 times the time,
 * and 8 won 2.221× in a third. Racing the other decisions of 2 to 4 options won 2.263× in 2.6 times
 * the time. Playing on to the next chapter's end won 2.462× in about 3 times the time. On 480
 * campaigns, taking the race's best survivor over `fated`'s pick won 2.144×. Scoring a step of the
 * objective at 4 Power won 2.456×. Scoring it at 0 won 2.275×. Dropping options after 8 playouts won
 * 2.404×, and it saved little time. Racing the Fate decisions too (`fates`) tied on 960 campaigns:
 * 2.509× (±0.081) to its 2.570× (±0.080).
 */
export const campaignExpert = campaignSearch(fated(), 16, value, false, fated(SLOW));
