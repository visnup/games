import { type Forest, scoreAll, scoreFast } from "kit/trees.ts";
import { type Choice, type Decision, Game, mulberry32, type Policy, shuffle } from "./game.ts";
import { actionForest as actions, forest, hard } from "./hard.ts";
import { ACTION, actionRows, candidates, isAction, isCards, learned, OPTION, rows } from "./learned.ts";
import type { Campaign } from "./campaign.ts";
import { fated } from "./fated.ts";
import { value } from "./value.ts";
import { defaultPolicy } from "./players.ts";

/**
 * A copy of `g` as `seat` sees it: the other hands and the unseen discards dealt again, the Court
 * deck shuffled, and its own dice. Face-down cards played this round stay where they are.
 */
export function redeal(g: Game, seat: number, seed: number) {
  const c = g.clone();
  c.rng = mulberry32(seed);
  const seen = new Set(c.seen);
  const pool = shuffle([...c.players.flatMap((p) => (p.seat === seat ? [] : p.hand)), ...c.discard.filter((x) => !seen.has(x))], c.rng);
  for (const p of c.players) if (p.seat !== seat) p.hand = pool.splice(0, p.hand.length);
  c.discard = c.discard.map((x) => (seen.has(x) ? x : pool.shift()!));
  c.courtDeck = shuffle(c.courtDeck, c.rng);
  return c;
}

/**
 * Hard, with `model` making action decisions, but at each card and action decision it plays the models' top `k` options out on `deals`
 * redeals to the end of the chapter `chapters` past this one, everyone playing the default after,
 * and takes the best Power margin. `scope` 1 searches only card decisions, and 2 only action
 * decisions. 3 searches action decisions and the rest of 2 to 4 options, which the rules make.
 * With `self` 1, Hard plays the searching seat in the playouts. With `race` 1, options 2 standard
 * errors behind the leader stop early, and with 2 the models' top pick wins if it's still racing.
 */
export function search(k: number, deals: number, chapters = 0, scope = 0, self = 0, race = 0, model: Forest = actions): Policy {
  const base = model === actions ? hard : learned(forest, defaultPolicy, model);
  return {
    choose(g: Game, d: Decision) {
      const pick = defaultPolicy.choose(g, d);
      let which: number[];
      let scores: Float64Array;
      if (isCards(d) ? scope >= 2 : scope === 1) return base.choose(g, d);
      if (isCards(d)) {
        which = d.options.map((_, i) => i);
        const xs = rows(g, d, pick);
        scores = scoreAll(forest, xs, xs[0].length - OPTION);
      } else if (isAction(d)) {
        which = candidates(g, d, pick);
        const xs = actionRows(g, d, pick, which);
        scores = scoreFast(model, xs, xs[0].length - ACTION);
      } else if (scope === 3 && d.options.length <= 4) {
        which = d.options.map((_, i) => i);
        scores = Float64Array.from(which, (i) => +(i === pick));
      } else return pick;
      const top = which
        .map((i, j) => [i, scores[j]] as const)
        .sort((a, b) => b[1] - a[1])
        .slice(0, k);
      if (top.length < 2) return top[0][0];
      const seed = Math.floor(g.rng() * 2 ** 31);
      const playout = (i: number, j: number) => {
        const end = g.chapter + chapters;
        const c = redeal(g, d.seat, seed + j);
        c.policies = c.policies.map((_, seat) => (self && seat === d.seat ? base : defaultPolicy));
        try {
          c.decision();
          c.apply(d.options[i]);
          for (let e = c.decision(); e && c.chapter <= end; e = c.decision()) c.apply(e.options[c.policies[e.seat].choose(c, e)]);
        } catch {
          return -30;
        }
        return c.margin(d.seat) + (c.winner === d.seat ? 10 : 0);
      };
      // options race on shared redeals, 8 at a time, and drop out once 2 standard errors behind the leader
      let live = top.map(([i]) => ({ i, v: [] as number[] }));
      for (let j = 0; j < deals && live.length > 1; j += 8) {
        for (const o of live) for (let t = j; t < Math.min(j + 8, deals); t++) o.v.push(playout(o.i, t));
        if (!race || live[0].v.length < 16) continue;
        const lead = live.reduce((a, b) => (sum(b.v) > sum(a.v) ? b : a));
        live = live.filter((o) => {
          if (o === lead) return true;
          const diff = o.v.map((x, t) => lead.v[t] - x);
          const m = sum(diff) / diff.length;
          const se = Math.sqrt(diff.reduce((x, y) => x + (y - m) ** 2, 0) / (diff.length - 1) / diff.length);
          return m < 2 * se;
        });
      }
      if (race === 2 && live.some((o) => o.i === top[0][0])) return top[0][0];
      return live.reduce((a, b) => (sum(b.v) / b.v.length > sum(a.v) / a.v.length ? b : a)).i;
    },
  };
}

const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
const FATE = new Set<Choice["kind"]>(["leave", "parade", "summit", "export"]);

/**
 * `base` in a campaign, but at action decisions it races `candidates`, and at card decisions every
 * option, on up to `deals` redeals to the end of the chapter. Everyone plays `base` in the playouts.
 * It keeps `base`'s pick unless the race drops it. With `fates`, it also races every option of the
 * Fate decisions that aren't action decisions: leaving the Empire, Parade Fleets, calling a Summit
 * and exporting. With `leaf`, it scores a playout's end by `leaf` instead of Power margin and the
 * objective: a campaign win's chance, out of 100. Each of `plans` races as one more option: its
 * pick, then that policy in our seat for the rest of the chapter.
 */
export function campaignSearch(base: Policy, deals: number, fates = false, leaf?: (g: Game, seat: number) => number, plans: Policy[] = []): Policy {
  return {
    choose(g: Game, d: Decision) {
      const pick = base.choose(g, d);
      const card = d.options.length > 1 && isCards(d);
      const fate = fates && d.options.length > 1 && d.options.some((c) => FATE.has(c.kind));
      if (!card && !fate && !isAction(d)) return pick;
      const which = card || fate ? d.options.map((_, i) => i) : candidates(g, d, pick);
      if (which.length < 2) return pick;
      const seed = Math.floor(g.rng() * 2 ** 31);
      const era = (g as Game & { era: number }).era;
      const playout = (i: number, j: number, me: Policy) => {
        const c = redeal(g, d.seat, seed + j) as Game & { era: number; objective: number[] };
        c.policies = c.policies.map(() => base);
        try {
          c.decision();
          c.apply(d.options[i]);
          for (let e = c.decision(); e && c.chapter === g.chapter && c.era === era; e = c.decision()) c.apply(e.options[(e.seat === d.seat ? me : base).choose(c, e)]);
        } catch {
          return leaf ? 0 : -30;
        }
        if (leaf) return c.winner !== null ? 100 * +(c.winner === d.seat) : leaf(c, d.seat);
        return c.margin(d.seat) - 2 * c.objective[d.seat] + (c.winner === d.seat ? 10 : 0);
      };
      let live = [...which.map((i) => ({ i, p: base })), ...plans.map((p) => ({ i: p.choose(g, d), p }))].map((o) => ({ ...o, v: [] as number[] }));
      for (let j = 0; j < deals && live.length > 1; j += 8) {
        for (const o of live) for (let t = j; t < Math.min(j + 8, deals); t++) o.v.push(playout(o.i, t, o.p));
        if (live[0].v.length < Math.min(16, deals)) continue;
        const lead = live.reduce((a, b) => (sum(b.v) > sum(a.v) ? b : a));
        live = live.filter((o) => {
          if (o === lead) return true;
          const diff = o.v.map((x, t) => lead.v[t] - x);
          const m = sum(diff) / diff.length;
          const se = Math.sqrt(diff.reduce((x, y) => x + (y - m) ** 2, 0) / (diff.length - 1) / diff.length);
          return m < 2 * se;
        });
      }
      if (live.some((o) => o.i === pick && o.p === base)) return pick;
      return live.reduce((a, b) => (sum(b.v) / b.v.length > sum(a.v) / a.v.length ? b : a)).i;
    },
  };
}

/**
 * Online Hard in a campaign, scoring each playout's end by `value`. On 480 campaigns on 2026-12-09
 * it won 2.531× a fair share against Medium (±0.116), to 1.910× (±0.135) scoring Power margin and
 * the objective. Before that leaf, it won 2.596× a fair share against Medium on 480 campaigns (±0.113), to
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
export const campaignExpert = campaignSearch(fated(), 16, false, (g, seat) => value(g as Campaign, seat));

/**
 * Online Hard: Hard, racing its top 8 actions on up to 64 redeals to the end of the chapter, and
 * keeping the action model's pick unless the race drops it.
 */
export const expert = search(8, 64, 0, 2, 0, 2);
