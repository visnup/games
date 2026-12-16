import { type Forest, scoreAll, scoreFast } from "kit/trees.ts";
import { type Decision, Game, mulberry32, type Policy, shuffle } from "./game.ts";
import { actionForest as actions, forest, hard } from "./hard.ts";
import { ACTION, actionRows, candidates, isAction, isCards, learned, OPTION, rows } from "./learned.ts";
import type { Campaign } from "./campaign.ts";
import { byHand, type Card } from "./cards.ts";
import type { Court } from "./court.ts";
import { fated, SLOW } from "./fated.ts";
import { value } from "./value.ts";
import { defaultPolicy } from "./players.ts";
import { cluster, isGate, SYSTEMS } from "./map.ts";

const byCard = (a: Card, b: Card) => byHand(a, b) || a.pips - b.pips || +!!a.event - +!!b.event;
const byId = (a: Court, b: Court) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

/** Every order of `xs`, sorted first so the result doesn't depend on their order. */
const permutations = <T>(xs: T[]): T[][] => {
  const sorted = xs.toSorted();
  return sorted.length <= 1 ? [sorted] : sorted.flatMap((x, i) => permutations([...sorted.slice(0, i), ...sorted.slice(i + 1)]).map((rest) => [x, ...rest]));
};

/**
 * A copy of `g` as `seat` sees it: the other hands, the unseen discards and the other seats'
 * face-down cards played this round dealt again, the Court deck shuffled, and its own dice.
 */
export function redeal(g: Game, seat: number, seed: number) {
  const c = g.clone();
  c.rng = mulberry32(seed);
  const seen = new Set(c.seen);
  // sorted first, so a redeal depends on what's hidden, not where
  // a Mandate's back names its owner, so everyone knows who still holds one
  const down = c.played.filter((x) => !x.up && x.seat !== seat && !x.card.mandate);
  const pool = shuffle([...c.players.flatMap((p) => (p.seat === seat ? [] : p.hand.filter((x) => !x.mandate))), ...c.discard.filter((x) => !seen.has(x)), ...down.map((x) => x.card)].sort(byCard), c.rng);
  for (const p of c.players) if (p.seat !== seat) p.hand = [...pool.splice(0, p.hand.filter((x) => !x.mandate).length), ...p.hand.filter((x) => x.mandate)];
  c.discard = c.discard.map((x) => (seen.has(x) ? x : pool.shift()!));
  for (const x of down) x.card = pool.shift()!;
  c.courtDeck = shuffle(c.courtDeck.toSorted(byId), c.rng);
  const k = c as Partial<Campaign>;
  if (k.loreDeck) k.loreDeck = shuffle(k.loreDeck.toSorted(byId), c.rng);
  // nobody knows the Pathfinder's Portal, only what the Clues say
  if (k.portal != null && !k.opened) {
    const clues = k.clues!;
    const fits = (s: number) => !isGate(s) && !c.blocked[s] && !clues.some((x) => x.system === s) && clues.every((x) => x.check === (cluster(s) === cluster(x.system) || s % 4 === x.system % 4));
    const planets = Array.from({ length: SYSTEMS }, (_, s) => s).filter(fits);
    if (planets.length) k.portal = planets[Math.floor(c.rng() * planets.length)];
  }
  // only the Conspirator sees its Conspiracies: any of 4 colors, each at most twice
  if (k.plots?.length && k.fate![seat] !== "F23") {
    const colors = shuffle([0, 0, 1, 1, 2, 2, 3, 3], c.rng);
    k.plots = k.plots.map((x, i) => ({ ...x, of: colors[i] }));
  }
  // nobody knows a Sleeping Golem's kind on the map
  const sleeping = k.golems?.filter((x) => !x.awake && x.system !== null) ?? [];
  if (sleeping.length > 1) {
    const kinds = shuffle(sleeping.map((x) => x.kind).sort(), c.rng);
    sleeping.forEach((x, i) => (x.kind = kinds[i]));
  }
  // only the Pirate knows its Haven, and the Rumors a seat has seen narrow it. The unseen Rumors' truth is drawn with it.
  if (k.haven != null && k.fate![seat] !== "F12") {
    const unseen = k.rumors!.filter((r) => !r.up && !r.agents[seat]);
    const orders = permutations(unseen.map((r) => r.says));
    const fits = (h: number, says: string[]) => unseen.every((r, i) => (says[i] === "cluster" ? cluster(r.system) === cluster(h) : says[i] === "symbol" ? r.system % 4 === h % 4 : true));
    const deals = Array.from({ length: SYSTEMS }, (_, s) => s)
      .filter((s) => (c as Campaign).hideout(s, seat))
      .flatMap((h) => orders.filter((says) => fits(h, says)).map((says) => ({ h, says })));
    if (deals.length) {
      const { h, says } = deals[Math.floor(c.rng() * deals.length)];
      k.haven = h;
      unseen.forEach((r, i) => (r.says = says[i] as typeof r.says));
    }
  }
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
          swallowed.n++;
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

export const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

/** Playouts that threw, which the searches score as lost. */
export const swallowed = { n: 0 };

/** What `campaignSearch` reports of a race: each option raced, its playouts' scores by deal, their mean and the spaces left at their end. */
export type Race = (g: Game, d: Decision, pick: number, raced: { i: number; v: number[]; m: number; n: number; left: number }[]) => void;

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
      race?.(
        g,
        d,
        pick,
        all.map((o) => ({ i: o.i, v: o.v, m: sum(o.v) / o.v.length, n: o.v.length, left: left.get(o.i)! / o.v.length })),
      );
      if (live.some((o) => o.i === pick)) return pick;
      return live.reduce((a, b) => (sum(b.v) / b.v.length > sum(a.v) / a.v.length ? b : a)).i;
    },
  };
}

/** Hard's score with denial: `value` plus `weight` points for each space the Rival nearest completing its objective still has left, in the decision's Act. */
export const deny =
  (weight = 2) =>
  (c: Campaign, seat: number, from: Campaign) => {
    let left = Infinity;
    if (c.era === from.era) for (let r = 0; r < c.n; r++) if (r !== seat && from.objective[r] > 0) left = Math.min(left, c.objective[r]);
    return value(c, seat) + (left === Infinity ? 0 : weight * left);
  };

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

/**
 * Online Hard: Hard, racing its top 8 actions on up to 64 redeals to the end of the chapter, and
 * keeping the action model's pick unless the race drops it.
 */
export const expert = search(8, 64, 0, 2, 0, 2);
