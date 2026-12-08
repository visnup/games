import { shuffle } from "kit/rng.ts";
import { type Decision, Game, mulberry32, type Policy } from "./game.ts";
import { defaultPolicy } from "./players.ts";

/**
 * A copy of `g` as `seat` sees it: each opponent's hand, Deck, face-down cards and unrevealed Bid
 * dealt again from their pool, its own Deck shuffled, and the Kingdom Deck shuffled under its
 * face-up top card. A Discard Pile the Necropolis is drawing from is shuffled again. Cards played
 * face-down during a Clash stay where they are.
 */
export function redeal(g: Game, seat: number, seed: number) {
  const c = g.clone();
  c.rng = mulberry32(seed);
  const bids = c.stack.some((t) => t.t === "resolveBids");
  for (const p of c.players) {
    if (p.seat === seat) {
      shuffle(p.deck, c.rng);
      continue;
    }
    const down = c.regions.flatMap((r) => r.filter((s) => s.seat === p.seat && !s.up && !s.fresh));
    const bid = bids && p.bid >= 0;
    const pool = shuffle([...p.hand, ...p.deck, ...down.map((s) => s.card), ...(bid ? [p.bid] : [])], c.rng);
    p.hand = pool.splice(0, p.hand.length);
    for (const s of down) s.card = pool.pop()!;
    if (bid) p.bid = pool.pop()!;
    p.deck = pool;
  }
  for (const t of c.stack) if (t.t === "necro") shuffle(c.players[t.seat].discard, c.rng);
  if (c.kdeck.length > 1) {
    const top = c.kdeck.pop()!;
    shuffle(c.kdeck, c.rng);
    c.kdeck.push(top);
  }
  return c;
}

/** Influence ahead of the best opponent. */
export function margin(g: Game, seat: number) {
  let best = -Infinity;
  for (const p of g.players) if (p.seat !== seat && p.inf > best) best = p.inf;
  return g.players[seat].inf - best;
}

const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

/**
 * Hard: at each decision of up to `k` options, plays each out on `deals` redeals with everyone on
 * the default, `rounds` Rounds past this one (to the end of the game at 5), and takes the best
 * Influence margin, plus 10 for a win. Options race on shared redeals and drop out once 2
 * standard errors behind the leader. Larger decisions race the default's pick against `k - 1` others at random.
 */
export function search(k = 6, deals = 64, rounds = 1, base: Policy = defaultPolicy): Policy {
  return {
    choose(g: Game, d: Decision) {
      const pick = base.choose(g, d);
      let which = d.options.map((_, i) => i);
      if (which.length > k)
        which = [
          pick,
          ...shuffle(
            which.filter((i) => i !== pick),
            g.rng,
          ).slice(0, k - 1),
        ];
      const seed = Math.floor(g.rng() * 2 ** 31);
      const end = g.round + rounds;
      const playout = (i: number, j: number) => {
        const c = redeal(g, d.seat, seed + j);
        c.policies = c.policies.map(() => defaultPolicy);
        c.apply(c.decision()!.options[i]); // False Orders' options name the redealt face-down cards
        for (let e = c.decision(); e && c.round <= end; e = c.decision()) c.apply(e.options[defaultPolicy.choose(c, e)]);
        return margin(c, d.seat) + (c.over && c.winners![0] === d.seat ? 10 : 0);
      };
      let live = which.map((i) => ({ i, v: [] as number[] }));
      for (let j = 0; j < deals && live.length > 1; j += 8) {
        for (const o of live) for (let t = j; t < Math.min(j + 8, deals); t++) o.v.push(playout(o.i, t));
        if (live[0].v.length < 16) continue;
        const lead = live.reduce((a, b) => (sum(b.v) > sum(a.v) ? b : a));
        live = live.filter((o) => {
          if (o === lead) return true;
          const diff = o.v.map((x, t) => lead.v[t] - x);
          const m = sum(diff) / diff.length;
          const se = Math.sqrt(diff.reduce((x, y) => x + (y - m) ** 2, 0) / (diff.length - 1) / diff.length);
          return m < 2 * se;
        });
      }
      return live.reduce((a, b) => (sum(b.v) / b.v.length > sum(a.v) / a.v.length ? b : a)).i;
    },
  };
}
