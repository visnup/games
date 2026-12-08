import { type Choice, type Game, LINKS, MIDDLE, type Policy, value } from "./game.ts";

/**
 * What seat `me` knows: its own hand, the cards face up this turn and each earlier reveal it
 * recalls, a fraction `recall` of them. `push` reveals one more card in the view, assuming an
 * unknown one is `x`, and `pop` takes it back.
 */
export class View {
  g: Game;
  me: number;
  lo: number[];
  hi: number[];
  up: Uint8Array;
  known = new Uint8Array(36);
  /** Each card's value, or the value assumed for an unknown card pushed. */
  vals = new Int8Array(36);
  /** Unknown cards still in play by value, and how many. */
  pool: number[] = Array(13).fill(0);
  unknown = 0;
  /** Each hand's unknown block, as `block` describes it. */
  a: number[];
  b: number[];
  lb: number[];
  ub: number[];
  private pushed: { c: Choice; id: number; x: number }[] = [];
  constructor(g: Game, me: number, recall = 1) {
    this.g = g;
    this.me = me;
    this.lo = g.lo.slice();
    this.hi = g.hi.slice();
    this.up = g.up.slice();
    for (let id = 0; id < 36; id++) {
      this.vals[id] = value(id);
      this.known[id] = +(g.where[id] === me || (g.seen[id] > 0 && (recall >= 1 || hash(me, id, g.seen[id]) < recall)));
    }
    for (const id of g.revealed) this.known[id] = 1;
    for (let id = 0; id < 36; id++)
      if (g.where[id] >= MIDDLE && !this.known[id]) {
        this.pool[this.vals[id]]++;
        this.unknown++;
      }
    this.a = Array(g.players);
    this.b = Array(g.players);
    this.lb = Array(g.players);
    this.ub = Array(g.players);
    for (let s = 0; s < g.players; s++) this.findBlock(s);
  }

  knows(id: number) {
    return this.known[id] === 1;
  }

  /** Reveals `c`'s card in the view, which is `x` if `me` doesn't know it. */
  push(c: Choice, x = 0) {
    const id = this.next(c);
    if (!this.known[id]) {
      this.known[id] = 1;
      this.vals[id] = x;
      this.pool[x]--;
      this.unknown--;
    } else x = 0;
    this.pushed.push({ c, id, x });
    if (c.kind === "mid") this.up[c.i] = 1;
    else {
      if (c.kind === "low") this.lo[c.seat]++;
      else this.hi[c.seat]++;
      this.findBlock(c.seat);
    }
  }

  pop() {
    const { c, id, x } = this.pushed.pop()!;
    if (x) {
      this.known[id] = 0;
      this.vals[id] = value(id);
      this.pool[x]++;
      this.unknown++;
    }
    if (c.kind === "mid") this.up[c.i] = 0;
    else {
      if (c.kind === "low") this.lo[c.seat]--;
      else this.hi[c.seat]--;
      this.findBlock(c.seat);
    }
  }

  next(c: Choice) {
    if (c.kind === "mid") return this.g.middle[c.i];
    const hand = this.g.hands[c.seat];
    return c.kind === "low" ? hand[this.lo[c.seat]] : hand[hand.length - 1 - this.hi[c.seat]];
  }

  /**
   * The unknown block of `seat`'s unrevealed cards, as indexes `a` to `b`, and the bounds its
   * values lie in. Known cards are always a run at each end, so the unknown ones are contiguous.
   */
  block(seat: number) {
    return { a: this.a[seat], b: this.b[seat], lb: this.lb[seat], ub: this.ub[seat] };
  }

  private findBlock(seat: number) {
    const hand = this.g.hands[seat];
    const hi = hand.length - 1 - this.hi[seat];
    let a = this.lo[seat];
    while (a <= hi && this.known[hand[a]]) a++;
    let b = hi;
    while (b >= a && this.known[hand[b]]) b--;
    this.a[seat] = a;
    this.b[seat] = b;
    this.lb[seat] = a > 0 ? this.vals[hand[a - 1]] : 1;
    this.ub[seat] = b < hand.length - 1 ? this.vals[hand[b + 1]] : 12;
  }

  /** The chance the lowest (`min`) or highest of `u` unknown cards between `lb` and `ub` is `v`. */
  extreme(v: number, u: number, lb: number, ub: number, min: boolean) {
    if (v < lb || v > ub) return 0;
    const pool = this.pool;
    if (!pool[v]) return 0;
    let n = 0;
    let m = 0;
    for (let w = lb; w <= ub; w++) {
      n += pool[w];
      if (min ? w >= v : w <= v) m += pool[w];
    }
    if (n < u) return pool[v] / n;
    // P(min ≥ v) = C(m, u) / C(n, u), where m counts the pool at or above v.
    return atLeast(m, n, u) - atLeast(m - pool[v], n, u);
  }

  /** The chance `c` reveals `v`. */
  chance(c: Choice, v: number) {
    const id = this.next(c);
    if (this.known[id]) return +(this.vals[id] === v);
    if (c.kind === "mid") return this.pool[v] / this.unknown;
    const s = c.seat;
    return this.extreme(v, this.b[s] - this.a[s] + 1, this.lb[s], this.ub[s], c.kind === "low");
  }

  /** The chance of revealing `need` (at most 2) more cards of `v` in a row: every sure copy, then the likeliest gambles. */
  complete(v: number, need: number) {
    if (need <= 0) return 1;
    const vals = this.vals;
    let sure = 0;
    let gambles = 0;
    let g1 = -1;
    let g2 = -1;
    for (let s = 0; s < this.g.players; s++) {
      const hand = this.g.hands[s];
      const lo = this.lo[s];
      const hi = hand.length - 1 - this.hi[s];
      if (lo > hi) continue;
      const a = this.a[s];
      const b = this.b[s];
      let k1 = 0;
      let k2 = 0;
      if (a > b) {
        while (lo + k1 <= hi && vals[hand[lo + k1]] === v) k1++;
        while (hi - k2 >= lo && vals[hand[hi - k2]] === v) k2++;
        sure += Math.min(k1 + k2, hi - lo + 1);
        continue;
      }
      while (lo + k1 < a && vals[hand[lo + k1]] === v) k1++;
      while (hi - k2 > b && vals[hand[hi - k2]] === v) k2++;
      sure += k1 + k2;
      const u = b - a + 1;
      const fromLow = lo + k1 === a;
      for (let end = 0; end < 2; end++) {
        if (end ? hi - k2 !== b || (u === 1 && fromLow) : !fromLow) continue;
        const p = this.extreme(v, u, this.lb[s], this.ub[s], !end);
        gambles++;
        if (p > g1) {
          g2 = g1;
          g1 = p;
        } else if (p > g2) g2 = p;
      }
    }
    const middle = this.g.middle;
    let unknown = 0;
    for (let i = 0; i < middle.length; i++) {
      if (this.up[i]) continue;
      const id = middle[i];
      if (this.known[id]) sure += +(vals[id] === v);
      else unknown++;
    }
    if (sure >= need) return 1;
    // every unknown middle card is the same gamble, and only the best two count
    const p = this.pool[v] / this.unknown;
    for (let i = 0; i < Math.min(unknown, 2); i++)
      if (p > g1) {
        g2 = g1;
        g1 = p;
      } else if (p > g2) g2 = p;
    gambles += unknown;
    if (gambles < need - sure) return 0;
    return need - sure === 1 ? g1 : g1 * g2;
  }
}

/** C(m, u) / C(n, u): the chance all `u` cards drawn from `n` are among `m` of them. */
function atLeast(m: number, n: number, u: number) {
  let p = 1;
  for (let i = 0; i < u; i++) p *= Math.max(0, m - i) / (n - i);
  return p;
}

/** A number in [0, 1) fixed by its arguments. */
function hash(a: number, b: number, c: number) {
  let h = Math.imul(a + 1, 0x9e3779b1) ^ Math.imul(b + 1, 0x85ebca77) ^ Math.imul(c, 0xc2b2ae3d);
  h = Math.imul(h ^ (h >>> 16), 0x7feb352d);
  h = Math.imul(h ^ (h >>> 15), 0x846ca68b);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** How much a trio of `v` is worth to `seat`: `win` if it wins, else 1, plus `links` for each of its links no one has a trio of yet, in Spicy. */
export function worth(g: Game, seat: number, v: number, win = 10, links = 0) {
  const t = g.trios[seat];
  if (v === 7 || (g.mode === "simple" ? t.length >= 2 : LINKS[v].some((w) => t.includes(w)))) return win;
  if (!links || g.mode === "simple") return 1;
  let open = 0;
  for (const w of LINKS[v]) if (!g.trios.some((x) => x.includes(w))) open++;
  return 1 + links * open;
}

/**
 * Medium: reveals the card with the best chance of finishing a trio this turn, weighted by what
 * the trio is worth. A known card scores its value's chance of two more. An unknown card scores
 * the chance of each value it could be. Ties go to a random option. A turn's first reveal of an
 * unknown card scores `explore` more, and a later one `later` more. In Spicy, a trio scores
 * `links` more for each link still open. Tuned against the untuned Medium on 2026-12-08, 40,000
 * games each: `explore` 0.4 over 0.2 and 0.8, a hair below known cards later, and `links` 0.5.
 * A winning trio counts `win` times, 4 in Simple and 10 in Spicy: 4 beat 10 by a point at 3
 * players in Simple and tied at 4 to 6, while in Spicy 10 beat 4 and 20.
 */
export function medium({ recall = 1, explore = 0.4, later = -1e-6, win = undefined as number | undefined, links = 0.5 } = {}): Policy {
  return {
    choose(g, d) {
      const view = new View(g, d.seat, recall);
      const w = win ?? (g.mode === "simple" ? 4 : 10);
      const k = g.revealed.length;
      const target = k ? value(g.revealed[0]) : 0;
      let best = -Infinity;
      let pick = 0;
      let ties = 0;
      // every unknown middle card scores the same
      let middle = -1;
      d.options.forEach((c, i) => {
        let score = 0;
        const id = view.next(c);
        if (c.kind === "mid" && !view.knows(id) && middle >= 0) score = middle;
        else if (view.knows(id)) {
          const x = value(id);
          if (!k || x === target) {
            view.push(c);
            score = worth(g, d.seat, x, w, links) * view.complete(x, 2 - k);
            view.pop();
          }
        } else {
          for (let x = k ? target : 1; x <= (k ? target : 12); x++) {
            const p = view.chance(c, x);
            if (!p) continue;
            view.push(c, x);
            score += p * worth(g, d.seat, x, w, links) * view.complete(x, 2 - k);
            view.pop();
          }
          score += k ? later : explore;
          if (c.kind === "mid") middle = score;
        }
        if (score > best + 1e-12) {
          best = score;
          pick = i;
          ties = 1;
        } else if (score > best - 1e-12 && g.rng() * ++ties < 1) pick = i;
      });
      return pick;
    },
  };
}

export const defaultPolicy = medium();
/**
 * Easy: Medium that recalls half of what it sees, each reveal a coin flip of its own. A card
 * revealed again gets a new flip. With a fixed memory, three Easy bots repeat the same failed
 * reveals: one that remembered only the last lap stalled 38% of 3-player games.
 */
export const easyPolicy = medium({ recall: 0.5 });
