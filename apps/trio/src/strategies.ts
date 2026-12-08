import { shuffle } from "kit/rng.ts";
import { type Choice, Game, LINKS, MIDDLE, type Mode, mulberry32, type Policy, randomPolicy, value } from "./game.ts";
import { defaultPolicy, easyPolicy, medium, View } from "./players.ts";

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
  "turn 32": (seed) => playouts(32, seed, defaultPolicy, 0),
  "lap 32": (seed) => playouts(32, seed, defaultPolicy, 1),
  "lap 128": (seed) => playouts(128, seed, defaultPolicy, 1),
  "two laps 128": (seed) => playouts(128, seed, defaultPolicy, 2),
  "anchored 128": (seed) => playouts(128, seed, defaultPolicy, Infinity, defaultPolicy),
  "anchored 512": (seed) => playouts(512, seed, defaultPolicy, Infinity, defaultPolicy),
  "anchored lap 128": (seed) => playouts(128, seed, defaultPolicy, 1, defaultPolicy),
  /** Medium before 2026-12-08's tuning. */
  "medium (previous)": () => medium({ explore: 0, later: 0, links: 0, win: 10 }),
  "no explore": () => medium({ explore: 0 }),
  "no quiet": () => medium({ later: 0 }),
  "no links": () => medium({ links: 0 }),
  "no win weight": () => medium({ win: 1 }),
  "win 10": () => medium({ win: 10 }),
  "recall 0": () => medium({ recall: 0 }),
  "recall 0.25": () => medium({ recall: 0.25 }),
  "recall 0.6": () => medium({ recall: 0.6 }),
  "recall 0.7": () => medium({ recall: 0.7 }),
  "recall 0.75": () => medium({ recall: 0.75 }),
  "recall 0.8": () => medium({ recall: 0.8 }),
  "recall 0.85": () => medium({ recall: 0.85 }),
  "recall 0.9": () => medium({ recall: 0.9 }),
  "recall 0.95": () => medium({ recall: 0.95 }),
  "recall 0.98": () => medium({ recall: 0.98 }),
  "recall 0.99": () => medium({ recall: 0.99 }),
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
 * With an `anchor`, it makes the anchor's pick unless the leader ends 2 standard errors ahead of it.
 */
export function playouts(n: number, seed = 1, rollout = defaultPolicy, laps = Infinity, anchor?: Policy): Policy {
  const rng = mulberry32(seed);
  return {
    choose(g, d) {
      if (d.options.length === 1) return 0;
      const deal = dealer(g, d.seat);
      const view = new View(g, d.seat);
      const unknownMiddle = (c: Choice) => c.kind === "mid" && !view.knows(g.middle[c.i]);
      const pick = anchor ? anchor.choose(g, d) : -1;
      let middle = false;
      let live: { i: number; wins: number[] }[] = [];
      let base: (typeof live)[number] | undefined;
      for (const [i, c] of d.options.entries()) {
        if (unknownMiddle(c)) {
          if (middle) {
            if (i === pick) base = live.find((o) => unknownMiddle(d.options[o.i]));
            continue;
          }
          middle = true;
        }
        live.push({ i, wins: [] });
        if (i === pick) base = live[live.length - 1];
      }
      for (let j = 0; j < n && live.length > 1; j += 8) {
        for (let t = j; t < Math.min(j + 8, n); t++) {
          const s = Math.floor(rng() * 2 ** 32);
          const game = deal(mulberry32(s), rollout);
          for (const o of live) o.wins.push(playout(game, s + 1, d.seat, d.options[o.i], laps));
        }
        if (j + 8 < 16) continue;
        const lead = live.reduce((a, b) => (sum(b.wins) > sum(a.wins) ? b : a));
        live = live.filter((o) => o === lead || !behind(lead.wins, o.wins));
      }
      const lead = live.reduce((a, b) => (sum(b.wins) > sum(a.wins) ? b : a));
      return base && live.includes(base) && !behind(lead.wins, base.wins) ? pick : lead.i;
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

/**
 * Whether `seat` wins making `c` in a copy of `game`, then everyone playing like its policies, on
 * random numbers from `seed`. With `laps`, it stops at the end of this turn and that many laps of
 * the table after, and scores `chance`.
 */
export function playout(game: Game, seed: number, seat: number, c: Choice, laps = Infinity) {
  const h = game.clone();
  h.rng = mulberry32(seed);
  const stop = h.turns + 1 + laps * h.players;
  h.apply(c);
  for (let d = h.decision(); d && h.turns < stop; d = h.decision()) h.apply(d.options[h.policies[d.seat].choose(h, d)]);
  return h.over ? +(h.winner === seat) : chance(h, seat);
}

/**
 * What `chance` weighs for each player: their trios, how close they are to winning (in Simple,
 * holding two trios; in Spicy, how many values left would win them the game) and whether they're
 * to play.
 */
export function features(g: Game, seat: number) {
  const t = g.trios[seat];
  let near = 0;
  if (g.mode === "simple") near = +(t.length >= 2);
  else
    for (let v = 1; v <= 12; v++) {
      if (g.trios.some((x) => x.includes(v))) continue;
      if (v === 7 || LINKS[v].some((w) => t.includes(w))) near++;
    }
  return [t.length, near, +(g.turn === seat)];
}

/** Weights of `features` by mode and player count, fitted by `scripts/chance.ts --n 2000` to Medium's games on 2026-12-08. */
export const WEIGHTS: Record<Mode, Record<number, number[]>> = {
  simple: {
    3: [1.31, 0.541, 0.344], // 28513 boards, log loss 0.893 against 1.099 for a guess
    4: [1.329, 0.612, 0.395], // 31250 boards, log loss 1.132 against 1.386 for a guess
    5: [1.037, 0.618, 0.382], // 32327 boards, log loss 1.419 against 1.609 for a guess
    6: [0.704, 0.619, 0.342], // 33599 boards, log loss 1.687 against 1.792 for a guess
  },
  spicy: {
    3: [-0.159, 0.409, 0.161], // 30775 boards, log loss 1.062 against 1.099 for a guess
    4: [-0.113, 0.526, 0.224], // 32130 boards, log loss 1.311 against 1.386 for a guess
    5: [0.015, 0.454, 0.26], // 32063 boards, log loss 1.537 against 1.609 for a guess
    6: [-0.139, 0.578, 0.293], // 32569 boards, log loss 1.712 against 1.792 for a guess
  },
};

/** `seat`'s chance to win from here: a softmax over players of their weighted `features`. */
export function chance(g: Game, seat: number) {
  const w = WEIGHTS[g.mode][g.players];
  let total = 0;
  let mine = 0;
  for (let s = 0; s < g.players; s++) {
    const e = Math.exp(features(g, s).reduce((a, x, i) => a + x * w[i], 0));
    total += e;
    if (s === seat) mine = e;
  }
  return mine / total;
}

/**
 * A copy of `g` with the cards `seat` can't see dealt again at random, everyone played by
 * `rollout`. A hand's unknown cards lie between the known cards around them, so each card dealt
 * into a hand must fit that gap. The deal fills the narrowest gaps first with cards that fit, then
 * swaps random pairs of cards wherever both still fit, to spread the deal toward every deal that
 * fits alike. Dealing at random and retrying until a deal fit ignored the order in 14% of deals
 * after 50 tries. A greedy deal that runs out tries again. The 50th try fills the gaps by upper
 * bound, each with the lowest card that fits, which finds a deal whenever there is one. Ignoring
 * the gaps there instead crashed a playout: two gaps of one width fought over the same cards,
 * random fills fit 8% of the time, and a 12 dealt above a revealed 9 put the 9 back in play.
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
  const byUb = places.map((_, k) => k).sort((x, y) => places[x].ub - places[y].ub);
  const fits = (id: number, k: number) => value(id) >= places[k].lb && value(id) <= places[k].ub;
  return (rng: () => number, rollout: Policy) => {
    const h = g.clone();
    h.rng = rng;
    h.policies = h.policies.map(() => rollout);
    const cards: number[] = Array(places.length);
    for (let attempt = 0; ; attempt++) {
      const left = shuffle(pool, rng);
      const last = attempt === 50;
      let ok = true;
      for (const k of last ? byUb : order) {
        let j = -1;
        for (let i = 0; i < left.length; i++) {
          if (!fits(left[i], k)) continue;
          if (!last) {
            j = i;
            break;
          }
          if (j < 0 || value(left[i]) < value(left[j])) j = i;
        }
        if (j < 0) {
          if (last) throw new Error("no deal fits what the seat knows");
          ok = false;
          break;
        }
        cards[k] = left.splice(j, 1)[0];
      }
      if (ok) break;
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
