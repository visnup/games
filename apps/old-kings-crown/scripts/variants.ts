import { CARDS, OATHS, SECRETS } from "../src/cards.ts";
import type { Choice, Decision, Policy } from "../src/game.ts";
import { estimate, focus, heuristic, NAMES, replace, rival, type Step, STEPS } from "../src/players.ts";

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

/** Steps as earlier versions had them, for the league. */
export const PREVIOUS: Record<string, Partial<Record<(typeof NAMES)[number], Step>>> = {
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
};

/** An earlier version: today's steps with that version's in their place. */
const version = (v: string) => heuristic(...NAMES.map((s) => PREVIOUS[v][s] ?? s));

/** Candidate changes to the default, each measured against it. A variant that wins moves into `STEPS`; one that loses is deleted, its result kept in the README. */
export const VARIANTS: Record<string, Policy> = {
  v3: version("v3"),
  /** Spend the one-use Kingdom Cards when behind, and always in the last Round. */
  spend: replace("day", (g, d, t) => {
    if (t.t !== "act" || (t.step !== "day" && t.step !== "fresh")) return;
    const c = g.clash!;
    if (g.round === g.rounds || estimate(g, t.seat, c.region, t.seat) <= rival(g, t.seat, c.region)) {
      const i = indexOf(d, (o) => ["ambush", "sword", "swansong", "spear", "shield"].includes(o.kind));
      if (i !== undefined) return i;
    }
    return indexOf(d, (o) => o.kind === "done");
  }),
  /** Replace the Kingdom Card whose Occupying card is strongest, to get that card back. */
  slotStrong: replace("slot", (g, d, t) => {
    if (t.t !== "slot") return;
    const p = g.players[t.seat];
    return best(d, (c) => (p.kingdom[c.a!] ? CARDS[p.kingdom[c.a!]!.occ].strength : 100));
  }),
  /** At 3 and 4 players, the Herald on the Necropolis unless a rival Herald is there to steal from. */
  heraldNecropolis: replace("herald", (g, d, t) => {
    if (t.t !== "herald" || g.players.length < 3) return STEPS.herald(g, d, t);
    return best(d, (c) => g.players.filter((p) => p.seat !== t.seat && p.herald === c.a).length * 2 + (c.a === 5 ? 1 : 0));
  }),
  /** Council of Secrets markers all on the Location with most of ours, the Herald's on a tie, to reach 4 and claim it. */
  secrets: replace(
    "done",
    (g, d, t) => {
      if (t.t !== "pick" || t.what !== "secrets") return;
      const h = g.players[t.seat].herald;
      return best(d, (c) => g.secrets[c.a!][t.seat] * 10 + (c.a === h ? 5 : 0) + (c.a === 3 ? 1 : 0));
    },
    true,
  ),
  /** Rally (any two) brings back the two strongest Active cards. */
  rally2: replace(
    "done",
    (g, d, t) => {
      if (t.t !== "pick" || t.what !== "rally2") return;
      return best(d, (c) => (c.kind === "card" ? CARDS[c.a!].strength : 0));
    },
    true,
  ),
  /** The Castle Governs the weakest card with Votes into the Council where opponents have the most Votes. */
  castle: replace(
    "done",
    (g, d, t) => {
      if (t.t !== "castle") return;
      const theirs = (b: number) => g.players.reduce((v, p) => v + (p.seat === t.seat ? 0 : g.councilVotes(p.seat, b)), 0);
      return best(d, (c) => (c.kind === "castle" ? 100 * theirs(c.b!) - CARDS[c.a!].strength : -1));
    },
    true,
  ),
};
