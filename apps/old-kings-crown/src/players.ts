import { CARDS, KINGDOM, OATHS } from "./cards.ts";
import { type Choice, type Decision, type Game, type Policy, randomPolicy, regionOf, type Task } from "./game.ts";

/** A named rule: picks an option's index, or leaves the decision to the next rule. */
export type Step = (g: Game, d: Decision, t: Task) => number | undefined;

/** A face-down card an opponent placed, valued at a Basic Deck's average Strength. */
const HIDDEN = 4.5;

/** What a seat can count on in a Region: its own cards, face-down too, and Supporters, with opponents' face-down cards at `HIDDEN`. */
export function estimate(g: Game, seat: number, region: number, viewer: number) {
  let t = 0;
  for (const s of g.regions[region]) if (s.seat === seat && !s.spent) t += s.up || seat === viewer ? g.strength(s) : HIDDEN;
  return t + (g.mapSupporters[region][seat] - g.spentSupporters[region][seat]) * (g.stones[seat] ? 2 : 1);
}

/** A random option among those `f` accepts. */
export function any(g: Game, d: Decision, f: (c: Choice) => boolean) {
  let n = 0;
  let pick: number | undefined;
  d.options.forEach((c, i) => {
    if (f(c) && g.rng() * ++n < 1) pick = i;
  });
  return pick;
}

export const SKIP = new Set(["done", "retreat", "flank", "palace", "book"]);
/** Governing or Journeying with an Heir or Champion, the cards stronger than 9 (v13: 0.9 points at 4 players over stronger than 8, 100,000 games). */
const strong = (c: Choice) => (c.kind === "govern" || c.kind === "journey") && CARDS[c.a!].strength > 9;
const DAY = new Set(["ambush", "sword", "swansong", "spear", "shield"]);
const FREE_DAY = new Set(["stars", "book", "lanes", "door"]);

/** Whether a seat has an Active card outside `region` stronger than one in it, for Out Beyond the Lights to swap. */
export function swaps(g: Game, seat: number, region: number) {
  const mine = g.active(seat);
  return mine.some((a) => a.r === region && mine.some((b) => b.r !== region && strength(b.s.card) > strength(a.s.card)));
}

/** The best opponent's estimate in a Region. */
export function rival(g: Game, seat: number, region: number) {
  let best = 0;
  for (const p of g.players) if (p.seat !== seat) best = Math.max(best, estimate(g, p.seat, region, seat));
  return best;
}

export const strength = (c: number) => CARDS[c].strength;
export const indexOf = (d: Decision, f: (c: Choice) => boolean) => {
  const i = d.options.findIndex(f);
  return i < 0 ? undefined : i;
};
/** The option with the highest score, ignoring those scored -Infinity. */
export function best(d: Decision, score: (c: Choice) => number) {
  let bi: number | undefined;
  let bs = -Infinity;
  d.options.forEach((c, i) => {
    const s = score(c);
    if (s > bs) {
      bs = s;
      bi = i;
    }
  });
  return bi;
}

/**
 * Kingdom Cards by number: points of win rate Medium gains holding one from the start, Occupied by its top card,
 * at 4 players (`scripts/kingdom.ts`, 100,000 games each, paired with the games without it).
 * The 4-player worths pick better at 3 and 2 players too (v18: 5.2 points at 2 players over the 2-player worths).
 * The average of v17's and v25's measurements (v26: 2.3 points at 4 players, 2.1 at 3 and 1.9 at 2 over v17's alone, 100,000 games).
 * v25's alone gained only 0.2 to 0.6 points.
 */
// prettier-ignore
export const KINGDOM_WORTH: Record<number, number> = {
  1: 1.3, 2: 2.35, 3: 2.8, 4: 6.5, 5: 6.55, 6: 2.05, 7: 2.45, 8: 2.55, 9: 3.5, 10: 4.65, 11: 7.85, 12: 2.45, 13: 2.55, 14: 2.35, 15: 2.15, 16: 0.5, 17: 3,
  18: 1.35, 19: 1.5, 20: 1.25, 21: 2.15, 22: 1.95, 23: 1.1, 24: 2.25, 25: 1.6, 26: 2.4, 27: 1.4, 28: 2.95, 29: 1.65, 30: 1.75, 31: 2.45, 32: 2.3, 33: 3.4, 34: 5.1,
  35: 3.05, 36: 2.15, 37: 2.65, 38: 2.45, 39: 2.2, 40: 0.55, 41: 2.9, 42: 3.25, 43: 2.3, 44: 1.75, 45: 4.05, 46: 2.75, 47: 1.45, 48: 2.8, 49: 3.85, 50: 3.05, 51: 3.15,
};

/** The Region a seat is building towards: its Herald's. */
export const focus = (g: Game, seat: number) => {
  const h = g.players[seat].herald;
  return h >= 0 ? regionOf(h) : -1;
};

export const STEPS = {
  /**
   * Bid the card closest to 3 more Strength than there are players, never a 0: the bid is tied up Occupying the card it wins.
   * In the last Round, bid the weakest (v7: 2.9 points at 4 players, 1.8 at 3 and 0.9 at 2 over closest to 5).
   * Aim for 6 at 2 players and 7 at 3 and 4 (v22: 1.3 points at 3 players and 1.3 at 2, 100,000 games).
   */
  bid(g, d, t) {
    if (t.t !== "bid") return;
    const target = g.round === g.rounds ? 0 : Math.min(7, g.players.length + 4);
    return best(d, (c) => (strength(c.a!) === 0 ? -20 : -Math.abs(strength(c.a!) - target)));
  },
  /**
   * Take or steal the Kingdom Card worth most by `KINGDOM_WORTH`, and never return the Bid (v6: 4.0 points at 4 players and 4.5 at 2 over stealing first).
   * v18 measured the worths again, more precisely: 7.6 points at 4 players, 7.8 at 3 and 6.6 at 2.
   * A steal counts the same as a take (v19: 1.9 points at 4 players, 1.1 at 3 and 0.5 at 2 over a steal adding 1, 100,000 games).
   */
  resolve(g, d, t) {
    if (t.t !== "resolve") return;
    const w = (k: number) => KINGDOM_WORTH[KINGDOM[k].n];
    return best(d, (c) => (c.kind === "steal" ? w(g.players[c.a!].kingdom[c.b!]!.k) : c.kind === "take" ? w(c.a!) : -10));
  },
  /** Fill an empty space before replacing a Kingdom Card, then replace the one with the strongest Occupying card, to get that card back (v5: 1.2 points at 4 players and 1.7 at 2). */
  slot(g, d, t) {
    if (t.t !== "slot") return;
    const p = g.players[t.seat];
    return best(d, (c) => {
      const o = p.kingdom[c.a!];
      return o ? strength(o.occ) : Infinity;
    });
  },
  /**
   * Send the Herald where rival Heralds are, to steal from them, else to the Battlefield at 2 players and the Wilderness at 3 and 4
   * (v24: 1.0 points at 4 players and 0.6 at 3 over the Battlefield, 100,000 games).
   * The Shrine at 2 players (v27: 2.4 points over the Battlefield, 100,000 games).
   */
  herald(g, d, t) {
    if (t.t !== "herald") return;
    const home = g.players.length === 2 ? 4 : 1;
    return best(d, (c) => g.players.filter((p) => p.seat !== t.seat && p.herald === c.a).length * 2 + (c.a === home ? 1 : 0));
  },
  /**
   * The strongest card to the Herald's Region, the next to the Region below it, the weakest to the last (v3: 27.1% at 4 players, even at 2).
   * At 2 players, the next to the Region above it (v28: 2.7 points).
   */
  place(g, d, t) {
    if (t.t !== "place") return;
    const f = Math.max(0, focus(g, t.seat));
    const next = g.players.length === 2 ? 2 : 1;
    return best(d, (c) => {
      const rank = (c.b! - f + 3) % 3;
      return rank === 0 ? strength(c.a!) * 10 : rank === next ? strength(c.a!) : -strength(c.a!);
    });
  },
  /**
   * Supporters to the Herald's Region, an even share of what's left each Round (v4: 7.7 points at 4 players and 1.1 at 2 over all at once).
   * Twice that share, to spend them early (v12: 5.0 points at 4 players and 8.0 at 2).
   * Three times at 2 players (v23: 1.2 points, 100,000 games).
   */
  supporters(g, d, t) {
    if (t.t === "act" && t.step === "spring") return indexOf(d, (c) => c.kind === "supporters");
    if (t.t !== "pick" || t.what !== "supporters") return;
    const p = g.players[t.seat];
    let placed = 0;
    for (const r of g.mapSupporters) placed += r[t.seat];
    if (placed >= Math.ceil(((p.supporters + placed) / (g.rounds - g.round + 1)) * (g.players.length === 2 ? 3 : 2))) return indexOf(d, (c) => c.kind === "done");
    const f = focus(g, t.seat);
    return indexOf(d, (c) => c.kind === "to" && c.a === (f >= 0 ? f : 1));
  },
  /**
   * Govern with the card worth least in a Clash, into the Council of Oaths (v4: 8.2 points at 4 players and 6.6 at 2 over Oaths then Secrets).
   * Never govern an Heir or Champion (v9, with a cap of 8: 1.5 points at 4 players and 1.5 at 2).
   */
  govern(g, d, t) {
    if (t.t === "act" && t.step === "autumn") return best(d, (c) => (c.kind === "govern" && !strong(c) ? 10 - strength(c.a!) : -Infinity));
    if (t.t === "pick" && t.what === "govern") return indexOf(d, (c) => c.a === OATHS);
  },
  /** Journey with the weakest card that has Lore, never an Heir or Champion. */
  journey(g, d, t) {
    if (t.t === "act" && t.step === "autumn") return best(d, (c) => (c.kind === "journey" && !strong(c) ? 10 - strength(c.a!) : -Infinity));
  },
  /** Buy the strongest card on the Site of Power it can (v14: 2.0 points at 4 players and 2.2 at 2 over the most expensive). */
  spend(g, d, t) {
    if (t.t !== "spend") return;
    return best(d, (c) => (c.kind === "buy" ? 1 + strength(c.a!) : 0));
  },
  /** Claim where its Herald is, else the Battlefield, Harvest Field, Necropolis or Wilderness (v4: 6.7 points at 4 players and 11.4 at 2 over the Shrine and Castle). */
  claim(g, d, t) {
    if (t.t !== "claim") return;
    const h = g.players[t.seat].herald;
    return best(d, (c) => (c.a === h ? 10 : c.a === 3 ? 2 : c.a === 0 || c.a === 4 ? 0 : 1));
  },
  /**
   * Take School of the Stars, Book of True Names, Hidden Lanes and The Door in the Night whenever they're offered (v8: 3.0 points at 4 players and 2.2 at 2).
   * Take Out Beyond the Lights only when an Active card elsewhere is stronger than one in the Clash (v17: 0.4 points at 4 players, 1.1 at 3 and 0.8 at 2 over whenever offered, 100,000 games).
   * Ambush, or spend a one-use Kingdom Card, when behind in the Clash, and always in the last Round (v5 added the Spear, the Shield and the last Round: 1.5 points at 4 players and 1.3 at 2).
   * Only when behind by less than the strongest card in hand (v20: 2.5 points at 4 players, 1.3 at 3 and 0.5 at 2, 100,000 games).
   */
  day(g, d, t) {
    if (t.t !== "act" || (t.step !== "day" && t.step !== "fresh")) return;
    const c = g.clash!;
    const free = indexOf(d, (o) => FREE_DAY.has(o.kind) || (o.kind === "outBeyond" && swaps(g, t.seat, c.region)));
    if (free !== undefined) return free;
    const gap = rival(g, t.seat, c.region) - estimate(g, t.seat, c.region, t.seat);
    let top = 0;
    for (const h of g.players[t.seat].hand) top = Math.max(top, strength(h));
    if (g.round === g.rounds || (gap >= 0 && gap < top)) {
      const i = indexOf(d, (o) => DAY.has(o.kind));
      if (i !== undefined) return i;
    }
    return indexOf(d, (o) => o.kind === "done");
  },
  /** Out Beyond the Lights swaps the most Strength into the current Clash, or nothing (v15: 2.8 points at 4 players and 3.3 at 2 over a random swap). */
  outBeyond(g, d, t) {
    if (t.t !== "pick" || t.what !== "outBeyond") return;
    const r = g.clash!.region;
    return best(d, (c) => {
      if (c.kind !== "swap") return 0;
      const into = strength(c.b!) - strength(c.a!);
      return g.findSlot(c.a!)!.r === r ? into : g.findSlot(c.b!)!.r === r ? -into : -1;
    });
  },
  /** Salt Toughness brings back the strongest card (v15: 2.4 points at 4 players and 1.7 at 2 over a random one). */
  salt(g, d, t) {
    if (t.t === "pick" && t.what === "salt") return best(d, (c) => (c.kind === "card" ? strength(c.a!) : -1));
  },
  /** Rally (any two) brings back the two weakest Active cards (v25: 3.9 points at 4 players, 3.4 at 3 and 2.0 at 2 over the two strongest, 100,000 games). */
  rally2(g, d, t) {
    if (t.t === "pick" && t.what === "rally2") return best(d, (c) => (c.kind === "card" ? 20 - strength(c.a!) : 0));
  },
  /** Ambush with the weakest card that puts it ahead in the Clash, else the strongest (v21: 0.4 points at 4 players, 0.8 at 3 and 0.6 at 2 over the strongest, 100,000 games). */
  ambush(g, d, t) {
    if (t.t !== "pick" || t.what !== "ambush") return;
    const r = g.clash!.region;
    const gap = rival(g, t.seat, r) - estimate(g, t.seat, r, t.seat);
    return best(d, (c) => (strength(c.a!) > gap ? 100 - strength(c.a!) : strength(c.a!)));
  },
  /** Break a tie with the strongest card. */
  tie(g, d, t) {
    if (t.t !== "tie") return;
    return best(d, (c) => (c.kind === "tie" ? strength(c.a!) : 0));
  },
  /** Keep cards that Eliminate or can't be Eliminated. */
  keep(g, d, t) {
    if (t.t !== "maybe") return;
    return indexOf(d, (c) => c.kind === "yes");
  },
  /** Don't throw cards away. */
  necro(g, d, t) {
    if (t.t === "necro") return indexOf(d, (c) => c.kind === "draw");
    if (t.t === "dump") return indexOf(d, (c) => c.kind === "done");
  },
  /**
   * In spring and autumn, any other Action but a few that cost (v2: 59% at 2 players and 33.6% at 4 against v1).
   * Never Govern or Journey with an Heir or Champion (v11, with a cap of 8: 8.0 points at 4 players and 12.3 at 2).
   */
  busy(g, d, t) {
    if (t.t === "act" && (t.step === "spring" || t.step === "autumn")) return any(g, d, (c) => !SKIP.has(c.kind) && !strong(c));
  },
  /** Otherwise end an Action Step. */
  done(g, d, t) {
    if (t.t === "act") return indexOf(d, (c) => c.kind === "done");
  },
} satisfies Record<string, Step>;

export type StepName = keyof typeof STEPS;

export function heuristic(...steps: (StepName | Step)[]): Policy {
  const fs = steps.map((s) => (typeof s === "string" ? STEPS[s] : s));
  return {
    choose(g, d) {
      const t = g.stack[g.stack.length - 1];
      for (const f of fs) {
        const i = f(g, d, t);
        if (i !== undefined) return i;
      }
      return randomPolicy.choose(g, d);
    },
  };
}

/** The steps in the order the default tries them. */
export const NAMES = Object.keys(STEPS) as StepName[];
export const defaultPolicy = heuristic(...NAMES);
/** The default without `drop`. */
export const without = (drop: StepName) => heuristic(...NAMES.filter((s) => s !== drop));

/** The default with `name` replaced by `step`, or `step` added before `name` if `before`. */
export const replace = (name: StepName, step: Step, before = false) => heuristic(...NAMES.flatMap((s) => (s === name ? (before ? [step, s] : [step]) : [s])));
