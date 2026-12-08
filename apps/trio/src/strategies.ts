import { shuffle } from "kit/rng.ts";
import { type Choice, Game, MIDDLE, type Mode, mulberry32, type Policy, randomPolicy, value } from "./game.ts";
import { defaultPolicy, easyPolicy, View } from "./players.ts";

// Whole-game strategies, each a player of its own, compared head to head in `scripts/strategies.ts`.
export const STRATEGIES: Record<string, (seed: number) => Policy> = {
  /** Medium, the online game's medium bot. */
  default: () => defaultPolicy,
  /** Medium recalling half of what it sees. The online game's easy bot. */
  easy: () => easyPolicy,
  random: () => randomPolicy,
  /** Plays out every option to the end on up to 32 deals of the unknown cards, and makes the one that wins most. */
  playouts: (seed) => playouts(32, seed),
  "playouts 128": (seed) => playouts(128, seed),
  "playouts 512": (seed) => playouts(512, seed),
};

/** One player of `make` against `field` (the default player) everywhere else, rotating seats. */
export function headToHead(make: (seed: number) => Policy, players: number, mode: Mode, seed: number, n: number, field?: (seed: number) => Policy) {
  const seeds = mulberry32(seed);
  let wins = 0;
  for (let i = 0; i < n; i++) {
    const s = Math.floor(seeds() * 2 ** 32);
    const seat = i % players;
    const policies = Array.from({ length: players }, (_, j) => (j === seat ? make(s) : field ? field(s + j) : defaultPolicy));
    wins += +(new Game({ players, mode, rng: mulberry32(s), policies }).run().winner === seat);
  }
  return { wins };
}

/**
 * Plays out every option with `rollout` for everyone, and makes the one that wins most. Each
 * playout first deals the cards the player can't see again, so it doesn't peek. Every option is
 * played out on the same deals, each with the same random numbers after. The player's unknown
 * middle cards are alike to it, so the first of them stands for all. Options race in batches of 8
 * deals, up to `n`: from 16 deals on, one drops out once it's 2 standard errors behind the leader.
 */
export function playouts(n: number, seed = 1, rollout = defaultPolicy): Policy {
  const rng = mulberry32(seed);
  return {
    choose(g, d) {
      if (d.options.length === 1) return 0;
      const deal = dealer(g, d.seat);
      const view = new View(g, d.seat);
      let middle = false;
      let live: { i: number; wins: number[] }[] = [];
      for (const [i, c] of d.options.entries()) {
        if (c.kind === "mid" && !view.knows(g.middle[c.i])) {
          if (middle) continue;
          middle = true;
        }
        live.push({ i, wins: [] });
      }
      for (let j = 0; j < n && live.length > 1; j += 8) {
        for (let t = j; t < Math.min(j + 8, n); t++) {
          const s = Math.floor(rng() * 2 ** 32);
          const game = deal(mulberry32(s), rollout);
          for (const o of live) o.wins.push(playout(game, s + 1, d.seat, d.options[o.i]));
        }
        if (j + 8 < 16) continue;
        const lead = live.reduce((a, b) => (sum(b.wins) > sum(a.wins) ? b : a));
        live = live.filter((o) => o === lead || !behind(lead.wins, o.wins));
      }
      return live.reduce((a, b) => (sum(b.wins) > sum(a.wins) ? b : a)).i;
    },
  };
}

const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

/** Whether `b` is 2 standard errors behind `a`, deal by deal. */
function behind(a: number[], b: number[]) {
  const diff = a.map((x, t) => x - b[t]);
  const m = sum(diff) / diff.length;
  const se = Math.sqrt(diff.reduce((x, y) => x + (y - m) ** 2, 0) / (diff.length - 1) / diff.length);
  return m >= 2 * se && m > 0;
}

/** Whether `seat` wins making `c` in a copy of `game`, then everyone playing like its policies, on random numbers from `seed`. */
export function playout(game: Game, seed: number, seat: number, c: Choice) {
  const h = game.clone();
  h.rng = mulberry32(seed);
  h.apply(c);
  return +(h.run().winner === seat);
}

/** Deals that broke a hand's order and were dealt anyway, out of all of them. */
export const sampled = { deals: 0, unordered: 0 };

/**
 * A copy of `g` with the cards `seat` can't see dealt again at random, everyone played by
 * `rollout`. A hand's unknown cards lie between the known cards around them, so each card dealt
 * into a hand must fit that gap. The deal fills the narrowest gaps first with cards that fit, then
 * swaps random pairs of cards wherever both still fit, to spread the deal toward every deal that
 * fits alike. Dealing at random and retrying until a deal fit ignored the order in 14% of deals
 * after 50 tries. A greedy deal that runs out tries again, and after 50 ignores the gaps.
 */
export function sample(g: Game, seat: number, rng: () => number, rollout: Policy): Game {
  return dealer(g, seat)(rng, rollout);
}

/** `sample` for one decision: works out what `seat` can't see once, and deals it as often as called. */
export function dealer(g: Game, seat: number) {
  const view = new View(g, seat);
  // Each unknown place: its hand or MIDDLE, its index there, and the values that fit it.
  const places: { s: number; i: number; lb: number; ub: number }[] = [];
  g.hands.forEach((_, s) => {
    const { a, b, lb, ub } = view.block(s);
    for (let i = a; i <= b; i++) places.push({ s, i, lb, ub });
  });
  g.middle.forEach((id, i) => view.knows(id) || places.push({ s: MIDDLE, i, lb: 1, ub: 12 }));
  const pool: number[] = [];
  for (let id = 0; id < 36; id++) if (g.where[id] >= MIDDLE && !view.knows(id)) pool.push(id);
  const order = places.map((_, k) => k).sort((x, y) => places[x].ub - places[x].lb - (places[y].ub - places[y].lb));
  const fits = (id: number, k: number) => value(id) >= places[k].lb && value(id) <= places[k].ub;
  return (rng: () => number, rollout: Policy) => {
    const h = g.clone();
    h.rng = rng;
    h.policies = h.policies.map(() => rollout);
    sampled.deals++;
    const cards: number[] = Array(places.length);
    for (let attempt = 0; ; attempt++) {
      const left = shuffle(pool, rng);
      let ok = true;
      for (const k of order) {
        const j = attempt < 50 ? left.findIndex((id) => fits(id, k)) : 0;
        if (j < 0) {
          ok = false;
          break;
        }
        cards[k] = left.splice(j, 1)[0];
      }
      if (ok) {
        if (attempt >= 50) sampled.unordered++;
        break;
      }
    }
    for (let t = 0; t < 8 * places.length; t++) {
      const x = Math.floor(rng() * places.length);
      const y = Math.floor(rng() * places.length);
      if (fits(cards[x], y) && fits(cards[y], x)) [cards[x], cards[y]] = [cards[y], cards[x]];
    }
    places.forEach(({ s, i }, k) => {
      (s === MIDDLE ? h.middle : h.hands[s])[i] = cards[k];
      h.where[cards[k]] = s;
    });
    for (const hand of h.hands) hand.sort((x, y) => value(x) - value(y));
    return h;
  };
}
