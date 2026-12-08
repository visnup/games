import { CARDS, KINGDOM, OATHS, SECRETS } from "../src/cards.ts";
import type { Choice, Decision, Game, Policy } from "../src/game.ts";
import { any, defaultPolicy, estimate, focus, heuristic, NAMES, rival, SKIP, swaps, type Step, type StepName } from "../src/players.ts";

const best = (d: Decision, score: (c: Choice) => number) => {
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
};
const indexOf = (d: Decision, f: (c: Choice) => boolean) => {
  const i = d.options.findIndex(f);
  return i < 0 ? undefined : i;
};

/** Bids the card closest to `target` Strength, never a 0. */
const bidAt =
  (target: (g: Game, seat: number) => number): Step =>
  (g, d, t) => {
    if (t.t !== "bid") return;
    const x = target(g, t.seat);
    return best(d, (c) => (CARDS[c.a!].strength === 0 ? -20 : -Math.abs(CARDS[c.a!].strength - x)));
  };

/** Governs the weakest card with Votes into the Council of Oaths, only if its Strength is at most `max`. */
const governUpTo =
  (max: number): Step =>
  (g, d, t) => {
    if (t.t === "act" && t.step === "autumn") return best(d, (c) => (c.kind === "govern" && CARDS[c.a!].strength <= max ? 10 - CARDS[c.a!].strength : -Infinity));
    if (t.t === "pick" && t.what === "govern") return indexOf(d, (c) => c.a === OATHS);
  };

/** A step name, today's or one v16 deleted. */
type Name = StepName | "always";

/** Actions worth taking whenever they're offered, which v3 to v15 took before the busy step. */
const ALWAYS = new Set(["bothies", "monument", "oaths", "secrets", "banner", "bank", "harbour", "workshop", "reservists", "pardons", "wall", "bringer", "storms", "stones", "streets", "nightRaids", "highCourt"]);

/** Kingdom Cards' worths measured on v17, which v18 to v25 used. */
// prettier-ignore
const W17: Record<number, number> = {
  1: 2.5, 2: 2.6, 3: 2.0, 4: 6.6, 5: 5.9, 6: 2.7, 7: 2.8, 8: 2.8, 9: 4.6, 10: 6.9, 11: 7.2, 12: 2.5, 13: 2.9, 14: 2.6, 15: 2.6, 16: 2.3, 17: 2.5,
  18: 2.2, 19: 2.3, 20: 2.5, 21: 2.3, 22: 2.6, 23: 1.1, 24: 2.7, 25: 2.1, 26: 2.7, 27: 2.1, 28: 3.3, 29: 2.4, 30: 2.3, 31: 2.7, 32: 2.6, 33: 3.3, 34: 4.5,
  35: 3.1, 36: 2.7, 37: 2.5, 38: 2.6, 39: 2.8, 40: 2.3, 41: 2.7, 42: 2.4, 43: 2.8, 44: 2.5, 45: 6.0, 46: 2.8, 47: 2.0, 48: 3.2, 49: 3.8, 50: 3.2, 51: 3.1,
};

/** Each version's steps that the next version changed, oldest first, for the league. */
export const PREVIOUS: Record<string, Partial<Record<Name, Step>> & { order?: Name[] }> = {
  v3: {
    supporters(g, d, t) {
      if (t.t === "act" && t.step === "spring") return indexOf(d, (c) => c.kind === "supporters");
      if (t.t !== "pick" || t.what !== "supporters") return;
      const f = focus(g, t.seat);
      return indexOf(d, (c) => c.kind === "to" && c.a === (f >= 0 ? f : 1));
    },
    govern(g, d, t) {
      if (t.t === "act" && t.step === "autumn") return best(d, (c) => (c.kind === "govern" ? 10 - CARDS[c.a!].strength : -Infinity));
      if (t.t === "pick" && t.what === "govern") return indexOf(d, (c) => c.a === (g.councilVotes(t.seat, OATHS) ? SECRETS : OATHS));
    },
    claim(g, d, t) {
      if (t.t !== "claim") return;
      const h = g.players[t.seat].herald;
      return best(d, (c) => (c.a === h ? 10 : c.a === 3 ? 2 : c.a === 2 ? 1 : 0));
    },
  },
  v4: {
    slot(g, d, t) {
      if (t.t !== "slot") return;
      const p = g.players[t.seat];
      return best(d, (c) => (p.kingdom[c.a!] ? 0 : 1));
    },
    day(g, d, t) {
      if (t.t !== "act" || (t.step !== "day" && t.step !== "fresh")) return;
      const c = g.clash!;
      if (estimate(g, t.seat, c.region, t.seat) <= rival(g, t.seat, c.region)) {
        const i = indexOf(d, (o) => o.kind === "ambush" || o.kind === "sword" || o.kind === "swansong");
        if (i !== undefined) return i;
      }
      return indexOf(d, (o) => o.kind === "done");
    },
    rally2: () => undefined,
  },
  v5: {
    resolve(g, d, t) {
      if (t.t !== "resolve") return;
      return best(d, (c) => (c.kind === "steal" ? 3 : c.kind === "take" ? 2 : 0));
    },
  },
  v6: { bid: bidAt(() => 5) },
  v7: {
    day(g, d, t) {
      if (t.t !== "act" || (t.step !== "day" && t.step !== "fresh")) return;
      const c = g.clash!;
      if (g.round === g.rounds || estimate(g, t.seat, c.region, t.seat) <= rival(g, t.seat, c.region)) {
        const i = indexOf(d, (o) => ["ambush", "sword", "swansong", "spear", "shield"].includes(o.kind));
        if (i !== undefined) return i;
      }
      return indexOf(d, (o) => o.kind === "done");
    },
  },
  v8: { govern: governUpTo(Infinity) },
  v9: { order: move(NAMES, "always", "supporters") },
  v10: {
    journey(g, d, t) {
      if (t.t === "act" && t.step === "autumn") return best(d, (c) => (c.kind === "journey" ? 10 - CARDS[c.a!].strength : -Infinity));
    },
    busy(g, d, t) {
      if (t.t === "act" && (t.step === "spring" || t.step === "autumn")) return any(g, d, (c) => !SKIP.has(c.kind));
    },
  },
  v11: { supporters: supportersShare(1) },
  v12: keepUpTo(8),
  v13: {
    spend(g, d, t) {
      if (t.t === "spend") return best(d, (c) => (c.kind === "buy" ? CARDS[c.a!].cost : 0));
    },
  },
  v14: { outBeyond: () => undefined, salt: () => undefined },
  v15: {
    always(g, d, t) {
      if (t.t === "act") return indexOf(d, (c) => ALWAYS.has(c.kind));
    },
    order: move(NAMES, "always", "journey"),
  },
  v16: {
    day(g, d, t) {
      if (t.t !== "act" || (t.step !== "day" && t.step !== "fresh")) return;
      const free = indexOf(d, (o) => ["stars", "book", "outBeyond", "lanes", "door"].includes(o.kind));
      if (free !== undefined) return free;
      const c = g.clash!;
      if (g.round === g.rounds || estimate(g, t.seat, c.region, t.seat) <= rival(g, t.seat, c.region)) {
        const i = indexOf(d, (o) => ["ambush", "sword", "swansong", "spear", "shield"].includes(o.kind));
        if (i !== undefined) return i;
      }
      return indexOf(d, (o) => o.kind === "done");
    },
  },
  // prettier-ignore
  v17: {
    resolve: resolveBy({
      1: 4.8, 2: 4.6, 3: 4.9, 4: 8.4, 5: 6.8, 6: 4.7, 7: 6.0, 8: 4.5, 9: 3.8, 10: -1.1, 11: 7.3, 12: 4.0, 13: 5.3, 14: 4.2, 15: 4.3, 16: 5.2, 17: 4.8,
      18: 3.9, 19: 3.9, 20: 4.3, 21: 4.7, 22: 4.8, 23: 3.5, 24: 4.4, 25: 4.0, 26: 5.2, 27: 4.2, 28: 4.9, 29: 4.3, 30: 4.5, 31: 4.2, 32: 4.3, 33: 5.3, 34: 2.4,
      35: 5.0, 36: 4.5, 37: 4.7, 38: 4.7, 39: 4.6, 40: 5.1, 41: 5.3, 42: 5.3, 43: 5.2, 44: 4.3, 45: 3.2, 46: 4.2, 47: 4.1, 48: 4.2, 49: 4.5, 50: 5.6, 51: 5.8,
    }),
  },
  v18: { resolve: resolveBy(W17, 1) },
  v19: {
    day(g, d, t) {
      if (t.t !== "act" || (t.step !== "day" && t.step !== "fresh")) return;
      const c = g.clash!;
      const free = indexOf(d, (o) => ["stars", "book", "lanes", "door"].includes(o.kind) || (o.kind === "outBeyond" && swaps(g, t.seat, c.region)));
      if (free !== undefined) return free;
      if (g.round === g.rounds || estimate(g, t.seat, c.region, t.seat) <= rival(g, t.seat, c.region)) {
        const i = indexOf(d, (o) => ["ambush", "sword", "swansong", "spear", "shield"].includes(o.kind));
        if (i !== undefined) return i;
      }
      return indexOf(d, (o) => o.kind === "done");
    },
  },
  v20: {
    ambush(g, d, t) {
      if (t.t === "pick" && t.what === "ambush") return best(d, (c) => CARDS[c.a!].strength);
    },
  },
  v21: { bid: bidAt((g) => (g.round === g.rounds ? 0 : g.players.length + 3)) },
  v22: { supporters: supportersShare(2) },
  v23: { herald: heraldTo(3) },
  v24: {
    rally2(g, d, t) {
      if (t.t === "pick" && t.what === "rally2") return best(d, (c) => (c.kind === "card" ? CARDS[c.a!].strength : 0));
    },
  },
  v25: { resolve: resolveBy(W17, 0) },
  v26: {
    herald(g, d, t) {
      if (t.t === "herald") return (g.players.length === 2 ? heraldTo(3) : heraldTo(1))(g, d, t);
    },
  },
  v27: {
    place(g, d, t) {
      if (t.t !== "place") return;
      const f = Math.max(0, focus(g, t.seat));
      const s = (c: Choice) => CARDS[c.a!].strength;
      return best(d, (c) => {
        const rank = (c.b! - f + 3) % 3;
        return rank === 0 ? s(c) * 10 : rank === 1 ? s(c) : -s(c);
      });
    },
  },
};

/** An earlier version: today's steps with that version's, and those of every version since, in their place and order. */
const version = (v: string) => {
  const since = Object.keys(PREVIOUS).slice(Object.keys(PREVIOUS).indexOf(v));
  const order = since.map((w) => PREVIOUS[w].order).find((o) => o) ?? NAMES;
  return heuristic(...order.map((s) => since.map((w) => PREVIOUS[w][s]).find((f) => f) ?? (s as StepName)));
};

/** A default from every version, today's included, for a `league` field. */
export const LEAGUE: Policy[] = [...Object.keys(PREVIOUS).map(version), defaultPolicy];

/** Candidate changes to the default, each measured against it. A variant that wins moves into `STEPS`; one that loses is deleted, its result kept in the README. */
export const VARIANTS: Record<string, Policy> = {
  ...Object.fromEntries(Object.keys(PREVIOUS).map((v) => [v, version(v)])),
};

/** A herald step that goes where rival Heralds are, else to `loc`. */
function heraldTo(loc: number): Step {
  return (g, d, t) => {
    if (t.t !== "herald") return;
    return best(d, (c) => g.players.filter((p) => p.seat !== t.seat && p.herald === c.a).length * 2 + (c.a === loc ? 1 : 0));
  };
}

/** A resolve step that takes or steals the Kingdom Card worth most by `worth`, by number, a steal adding `steal`. */
function resolveBy(worth: Record<number, number>, steal = 1): Step {
  return (g, d, t) => {
    if (t.t !== "resolve") return;
    const w = (k: number) => worth[KINGDOM[k].n];
    return best(d, (c) => (c.kind === "steal" ? steal + w(g.players[c.a!].kingdom[c.b!]!.k) : c.kind === "take" ? w(c.a!) : -10));
  };
}

/** Govern, journey and busy steps that never Govern or Journey with a card stronger than `max`. */
function keepUpTo(max: number): Partial<Record<StepName, Step>> {
  const strong = (c: Choice) => (c.kind === "govern" || c.kind === "journey") && CARDS[c.a!].strength > max;
  return {
    govern(g, d, t) {
      if (t.t === "act" && t.step === "autumn") return best(d, (c) => (c.kind === "govern" && !strong(c) ? 10 - CARDS[c.a!].strength : -Infinity));
      if (t.t === "pick" && t.what === "govern") return indexOf(d, (c) => c.a === OATHS);
    },
    journey(g, d, t) {
      if (t.t === "act" && t.step === "autumn") return best(d, (c) => (c.kind === "journey" && !strong(c) ? 10 - CARDS[c.a!].strength : -Infinity));
    },
    busy(g, d, t) {
      if (t.t === "act" && (t.step === "spring" || t.step === "autumn")) return any(g, d, (c) => !SKIP.has(c.kind) && !strong(c));
    },
  };
}

/** Supporters to the Herald's Region, `m` times an even share of what's left each Round. */
function supportersShare(m: number): Step {
  return (g, d, t) => {
    if (t.t === "act" && t.step === "spring") return indexOf(d, (c) => c.kind === "supporters");
    if (t.t !== "pick" || t.what !== "supporters") return;
    const p = g.players[t.seat];
    let placed = 0;
    for (const r of g.mapSupporters) placed += r[t.seat];
    if (placed >= Math.ceil(((p.supporters + placed) / (g.rounds - g.round + 1)) * m)) return indexOf(d, (c) => c.kind === "done");
    const f = focus(g, t.seat);
    return indexOf(d, (c) => c.kind === "to" && c.a === (f >= 0 ? f : 1));
  };
}

/** `names` with `step` moved to just after `after`. */
function move(names: Name[], step: Name, after: Name): Name[] {
  const out = names.filter((s) => s !== step);
  out.splice(out.indexOf(after) + 1, 0, step);
  return out;
}
