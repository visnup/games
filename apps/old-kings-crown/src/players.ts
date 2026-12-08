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

const SKIP = new Set(["done", "retreat", "flank", "palace", "book"]);
const DAY = new Set(["ambush", "sword", "swansong", "spear", "shield"]);

/** The best opponent's estimate in a Region. */
export function rival(g: Game, seat: number, region: number) {
  let best = 0;
  for (const p of g.players) if (p.seat !== seat) best = Math.max(best, estimate(g, p.seat, region, seat));
  return best;
}

export const strength = (c: number) => CARDS[c].strength;
const indexOf = (d: Decision, f: (c: Choice) => boolean) => {
  const i = d.options.findIndex(f);
  return i < 0 ? undefined : i;
};
/** The option with the highest score, ignoring those scored -Infinity. */
function best(d: Decision, score: (c: Choice) => number) {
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

/** Kingdom Cards by number, worth to their holder in Influence over a game, by hand. */
export const KINGDOM_VALUE: Record<number, number> = {};
for (const k of KINGDOM) KINGDOM_VALUE[k.n] = 1;

/** The Region a seat is building towards: its Herald's. */
export const focus = (g: Game, seat: number) => {
  const h = g.players[seat].herald;
  return h >= 0 ? regionOf(h) : -1;
};

/** Actions worth taking whenever they're offered. */
const ALWAYS = new Set(["bothies", "monument", "oaths", "secrets", "banner", "bank", "harbour", "workshop", "reservists", "pardons", "wall", "bringer", "storms", "stones", "streets", "nightRaids", "highCourt"]);

export const STEPS = {
  /** Bid the weakest card that isn't a 0: the bid is tied up Occupying the card it wins. */
  bid(g, d, t) {
    if (t.t !== "bid") return;
    return best(d, (c) => (strength(c.a!) === 0 ? -20 : -Math.abs(strength(c.a!) - 5)));
  },
  /** Steal when it can, else take the most valuable Kingdom Card. */
  resolve(g, d, t) {
    if (t.t !== "resolve") return;
    return best(d, (c) => (c.kind === "steal" ? 2 + KINGDOM_VALUE[KINGDOM[g.players[c.a!].kingdom[c.b!]!.k].n] : c.kind === "take" ? 1 + KINGDOM_VALUE[KINGDOM[c.a!].n] : 0));
  },
  /** Fill an empty space before replacing a Kingdom Card, then replace the least valuable, the one with the strongest Occupying card on a tie, to get that card back (v5: 1.2 points at 4 players and 1.7 at 2). */
  slot(g, d, t) {
    if (t.t !== "slot") return;
    const p = g.players[t.seat];
    return best(d, (c) => {
      const o = p.kingdom[c.a!];
      return o ? strength(o.occ) - 100 * KINGDOM_VALUE[KINGDOM[o.k].n] : Infinity;
    });
  },
  /** Send the Herald where rival Heralds are, to steal from them, else to the Battlefield. */
  herald(g, d, t) {
    if (t.t !== "herald") return;
    return best(d, (c) => g.players.filter((p) => p.seat !== t.seat && p.herald === c.a).length * 2 + (c.a === 3 ? 1 : 0));
  },
  /** The strongest card to the Herald's Region, the next to the Region below it, the weakest to the last (v3: 27.1% at 4 players, even at 2). */
  place(g, d, t) {
    if (t.t !== "place") return;
    const f = Math.max(0, focus(g, t.seat));
    return best(d, (c) => {
      const rank = (c.b! - f + 3) % 3;
      return rank === 0 ? strength(c.a!) * 10 : rank === 1 ? strength(c.a!) : -strength(c.a!);
    });
  },
  /** Supporters to the Herald's Region, an even share of what's left each Round (v4: 7.7 points at 4 players and 1.1 at 2 over all at once). */
  supporters(g, d, t) {
    if (t.t === "act" && t.step === "spring") return indexOf(d, (c) => c.kind === "supporters");
    if (t.t !== "pick" || t.what !== "supporters") return;
    const p = g.players[t.seat];
    let placed = 0;
    for (const r of g.mapSupporters) placed += r[t.seat];
    if (placed >= Math.ceil((p.supporters + placed) / (g.rounds - g.round + 1))) return indexOf(d, (c) => c.kind === "done");
    const f = focus(g, t.seat);
    return indexOf(d, (c) => c.kind === "to" && c.a === (f >= 0 ? f : 1));
  },
  /** Take the Actions that only ever gain. */
  always(g, d, t) {
    if (t.t !== "act") return;
    return indexOf(d, (c) => ALWAYS.has(c.kind));
  },
  /** Govern with the card worth least in a Clash, into the Council of Oaths (v4: 8.2 points at 4 players and 6.6 at 2 over Oaths then Secrets). */
  govern(g, d, t) {
    if (t.t === "act" && t.step === "autumn") return best(d, (c) => (c.kind === "govern" ? 10 - strength(c.a!) : -Infinity));
    if (t.t === "pick" && t.what === "govern") return indexOf(d, (c) => c.a === OATHS);
  },
  /** Journey with the weakest card that has Lore. */
  journey(g, d, t) {
    if (t.t === "act" && t.step === "autumn") return best(d, (c) => (c.kind === "journey" ? 10 - strength(c.a!) : -Infinity));
  },
  /** Buy the most expensive card on the Site of Power it can. */
  spend(g, d, t) {
    if (t.t !== "spend") return;
    return best(d, (c) => (c.kind === "buy" ? CARDS[c.a!].cost : 0));
  },
  /** Claim where its Herald is, else the Battlefield, Harvest Field, Necropolis or Wilderness (v4: 6.7 points at 4 players and 11.4 at 2 over the Shrine and Castle). */
  claim(g, d, t) {
    if (t.t !== "claim") return;
    const h = g.players[t.seat].herald;
    return best(d, (c) => (c.a === h ? 10 : c.a === 3 ? 2 : c.a === 0 || c.a === 4 ? 0 : 1));
  },
  /** Ambush, or spend a one-use Kingdom Card, when behind in the Clash, and always in the last Round (v5 added the Spear, the Shield and the last Round: 1.5 points at 4 players and 1.3 at 2). */
  day(g, d, t) {
    if (t.t !== "act" || (t.step !== "day" && t.step !== "fresh")) return;
    const c = g.clash!;
    if (g.round === g.rounds || estimate(g, t.seat, c.region, t.seat) <= rival(g, t.seat, c.region)) {
      const i = indexOf(d, (o) => DAY.has(o.kind));
      if (i !== undefined) return i;
    }
    return indexOf(d, (o) => o.kind === "done");
  },
  /** Rally (any two) brings back the two strongest Active cards (v5: 0.6 points at 4 players and 1.3 at 2). */
  rally2(g, d, t) {
    if (t.t === "pick" && t.what === "rally2") return best(d, (c) => (c.kind === "card" ? strength(c.a!) : 0));
  },
  /** Ambush with the strongest card in hand. */
  ambush(g, d, t) {
    if (t.t !== "pick" || t.what !== "ambush") return;
    return best(d, (c) => strength(c.a!));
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
  /** In spring and autumn, any other Action but a few that cost (v2: 59% at 2 players and 33.6% at 4 against v1). */
  busy(g, d, t) {
    if (t.t === "act" && (t.step === "spring" || t.step === "autumn")) return any(g, d, (c) => !SKIP.has(c.kind));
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
