import { mulberry32, shuffle } from "kit/rng.ts";

export { mulberry32 };

/** The value of card `id`, 0 to 35: three each of 1 to 12. */
export const value = (id: number) => ((id / 3) | 0) + 1;

/** Cards per player and cards in the middle, by player count. */
export const DEAL: Record<number, [number, number]> = { 3: [9, 9], 4: [7, 8], 5: [6, 6], 6: [5, 6] };

/** Spicy mode's links, the numbers in each card's bottom corners. They add to 7 or differ by 7. */
export const LINKS = Array.from({ length: 13 }, (_, v) => (v === 0 || v === 7 ? [] : [7 - v, v - 7, v + 7].filter((w) => w >= 1 && w <= 12)));

export type Mode = "simple" | "spicy";

/** Reveal the lowest or highest unrevealed card in `seat`'s hand, or middle card `i`. */
export type Choice = { kind: "low" | "high"; seat: number } | { kind: "mid"; i: number };
export type Decision = { seat: number; options: Choice[] };
export interface Policy {
  choose(g: Game, d: Decision): number;
}
export const randomPolicy: Policy = { choose: (g, d) => Math.floor(g.rng() * d.options.length) };

/** `where[id]` for a card in the middle or in a trio. A card in a hand has its seat. */
export const MIDDLE = -1;
export const TRIO = -2;
const MAX_TURNS = 1000;

export class Game {
  players: number;
  mode: Mode;
  rng: () => number;
  policies: Policy[];
  /** Each hand's card ids, lowest first. */
  hands: number[][];
  middle: number[];
  /** Each seat's trios by value. */
  trios: number[][];
  where: Int8Array;
  /** The turn after each card was last revealed, or 0 if it never was. Cards never move except into a trio, so everyone who remembers knows where these are. */
  seen = new Int32Array(36);
  turn = 0;
  turns = 0;
  /** Cards revealed this turn from each hand's low and high end. */
  lo: number[];
  hi: number[];
  /** Middle cards face up this turn. */
  up = new Uint8Array(36);
  revealed: number[] = [];
  winner: number | undefined;
  over = false;

  constructor({ players, mode = "simple", rng = Math.random, policies = randomPolicy }: { players: number; mode?: Mode; rng?: () => number; policies?: Policy | Policy[] }) {
    this.players = players;
    this.mode = mode;
    this.rng = rng;
    this.policies = Array.isArray(policies) ? policies : Array(players).fill(policies);
    const [h] = DEAL[players];
    const deck = shuffle(
      Array.from({ length: 36 }, (_, i) => i),
      rng,
    );
    this.hands = Array.from({ length: players }, (_, s) => deck.slice(s * h, s * h + h).sort((a, b) => a - b));
    this.middle = deck.slice(players * h);
    this.where = new Int8Array(36).fill(MIDDLE);
    this.hands.forEach((hand, s) => hand.forEach((id) => (this.where[id] = s)));
    this.trios = Array.from({ length: players }, () => []);
    this.lo = Array(players).fill(0);
    this.hi = Array(players).fill(0);
  }

  decision(): Decision | undefined {
    if (this.over) return;
    const options: Choice[] = [];
    for (let s = 0; s < this.players; s++) {
      const left = this.hands[s].length - this.lo[s] - this.hi[s];
      if (left > 0) options.push({ kind: "low", seat: s });
      if (left > 1) options.push({ kind: "high", seat: s });
    }
    for (let i = 0; i < this.middle.length; i++) if (!this.up[i]) options.push({ kind: "mid", i });
    return { seat: this.turn, options };
  }

  /** The card `c` reveals. */
  next(c: Choice) {
    if (c.kind === "mid") return this.middle[c.i];
    const hand = this.hands[c.seat];
    return c.kind === "low" ? hand[this.lo[c.seat]] : hand[hand.length - 1 - this.hi[c.seat]];
  }

  apply(c: Choice) {
    const id = this.next(c);
    if (c.kind === "mid") this.up[c.i] = 1;
    else if (c.kind === "low") this.lo[c.seat]++;
    else this.hi[c.seat]++;
    this.seen[id] = this.turns + 1;
    this.revealed.push(id);
    const v = value(id);
    if (value(this.revealed[0]) !== v) return this.end();
    if (this.revealed.length < 3) return;
    for (const r of this.revealed) {
      const from = this.where[r] === MIDDLE ? this.middle : this.hands[this.where[r]];
      from.splice(from.indexOf(r), 1);
      this.where[r] = TRIO;
    }
    this.trios[this.turn].push(v);
    if (this.wins(this.turn)) {
      this.winner = this.turn;
      this.over = true;
    }
    this.end();
  }

  /** Whether `seat`'s trios win, the last one just taken. */
  wins(seat: number) {
    const t = this.trios[seat];
    const v = t[t.length - 1];
    return v === 7 || (this.mode === "simple" ? t.length >= 3 : LINKS[v].some((w) => t.includes(w)));
  }

  private end() {
    this.lo.fill(0);
    this.hi.fill(0);
    this.up.fill(0);
    this.revealed = [];
    if (this.over) return;
    this.turn = (this.turn + 1) % this.players;
    if (++this.turns >= MAX_TURNS) this.over = true;
  }

  clone() {
    const c = Object.create(Game.prototype) as Game;
    Object.assign(c, this, {
      policies: this.policies.slice(),
      hands: this.hands.map((h) => h.slice()),
      middle: this.middle.slice(),
      trios: this.trios.map((t) => t.slice()),
      where: this.where.slice(),
      seen: this.seen.slice(),
      lo: this.lo.slice(),
      hi: this.hi.slice(),
      up: this.up.slice(),
      revealed: this.revealed.slice(),
    });
    return c;
  }

  run() {
    for (let d = this.decision(); d; d = this.decision()) this.apply(d.options[this.policies[d.seat].choose(this, d)]);
    return this;
  }
}
