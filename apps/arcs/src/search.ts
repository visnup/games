import { scoreAll, scoreFast } from "kit/trees.ts";
import { type Decision, Game, mulberry32, type Policy, shuffle } from "./game.ts";
import { actionForest as actions, forest, hard } from "./hard.ts";
import { actionRows, candidates, isAction, isCards, rows } from "./learned.ts";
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
 * Hard, but at each card and action decision it plays the models' top `k` options out on `deals`
 * redeals to the end of the chapter `chapters` past this one, everyone playing the default after,
 * and takes the best Power margin. `scope` 1 searches only card decisions, and 2 only action
 * decisions. 3 searches action decisions and the rest of 2 to 4 options, which the rules make.
 * With `self` 1, Hard plays the searching seat in the playouts.
 */
export function search(k: number, deals: number, chapters = 0, scope = 0, self = 0): Policy {
  return {
    choose(g: Game, d: Decision) {
      const pick = defaultPolicy.choose(g, d);
      let which: number[];
      let scores: Float64Array;
      if (isCards(d) ? scope >= 2 : scope === 1) return hard.choose(g, d);
      if (isCards(d)) {
        which = d.options.map((_, i) => i);
        const xs = rows(g, d, pick);
        scores = scoreAll(forest, xs, xs[0].length - 9);
      } else if (isAction(d)) {
        which = candidates(g, d, pick);
        const xs = actionRows(g, d, pick, which);
        scores = scoreFast(actions, xs, xs[0].length - 31);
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
      let [best, value] = [top[0][0], -Infinity];
      for (const [i] of top) {
        let total = 0;
        for (let j = 0; j < deals; j++) {
          const c = redeal(g, d.seat, seed + j);
          c.policies = c.policies.map((_, seat) => (self && seat === d.seat ? hard : defaultPolicy));
          try {
            c.decision();
            c.apply(d.options[i]);
            for (let e = c.decision(); e && c.chapter <= g.chapter + chapters; e = c.decision()) c.apply(e.options[c.policies[e.seat].choose(c, e)]);
          } catch {
            total -= 30;
            continue;
          }
          total += c.players[d.seat].power - Math.max(...c.players.map((q) => (q.seat === d.seat ? -Infinity : q.power))) + (c.winner === d.seat ? 10 : 0);
        }
        if (total > value) [best, value] = [i, total];
      }
      return best;
    },
  };
}

/** Online Hard: Hard, checking its top 3 actions on 32 redeals to the end of the chapter. */
export const expert = search(3, 32, 0, 2);
