import { type Forest, scoreAll, scoreFast } from "kit/trees.ts";
import { type Decision, Game, mulberry32, type Policy, shuffle } from "./game.ts";
import { actionForest as actions, forest, hard } from "./hard.ts";
import { actionRows, candidates, isAction, isCards, learned, optionColumns, rows } from "./learned.ts";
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
 * With `court` 1, a decision whose top options include an influence or secure plays every option a
 * chapter further. With 2, only those options play a chapter further.
 */
export function search(k: number, deals: number, chapters = 0, scope = 0, self = 0, race = 0, court = 0, model: Forest = actions): Policy {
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
        scores = scoreAll(forest, xs, xs[0].length - 9);
      } else if (isAction(d)) {
        which = candidates(g, d, pick);
        const xs = actionRows(g, d, pick, which, model.v);
        scores = scoreFast(model, xs, xs[0].length - optionColumns(model.v));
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
      const courtly = (i: number) => d.options[i].kind === "influence" || d.options[i].kind === "secure";
      const further = court === 1 && top.some(([i]) => courtly(i));
      const playout = (i: number, j: number) => {
        const end = g.chapter + chapters + +(further || (court === 2 && courtly(i)));
        const c = redeal(g, d.seat, seed + j);
        c.policies = c.policies.map((_, seat) => (self && seat === d.seat ? base : defaultPolicy));
        try {
          c.decision();
          c.apply(d.options[i]);
          for (let e = c.decision(); e && c.chapter <= end; e = c.decision()) c.apply(e.options[c.policies[e.seat].choose(c, e)]);
        } catch {
          return -30;
        }
        return c.players[d.seat].power - Math.max(...c.players.map((q) => (q.seat === d.seat ? -Infinity : q.power))) + (c.winner === d.seat ? 10 : 0);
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

/**
 * Online Hard: Hard, racing its top 8 actions on up to 64 redeals to the end of the chapter, and
 * keeping the action model's pick unless the race drops it.
 */
export const expert = search(8, 64, 0, 2, 0, 2);
