import { declarable } from "../src/cards.ts";
import type { Choice, Decision, Policy } from "../src/game.ts";
import { ahead, heuristic, type Step, STEPS, type StepName } from "../src/players.ts";

const NAMES = Object.keys(STEPS) as StepName[];

/** The option `f` scores highest, skipping those it scores null. */
const pick = (d: Decision, f: (c: Choice) => number | null) => {
  let [i, top] = [-1, -Infinity];
  d.options.forEach((c, j) => {
    const x = f(c);
    if (x !== null && x > top) [i, top] = [j, x];
  });
  return i < 0 ? undefined : i;
};

/** Steps the default has since replaced. */
const PREVIOUS = {
  /** Copy with the fewest pips, keeping 7s. */
  copy: (g, d) => pick(d, (c) => (c.kind === "play" && c.mode === "copy" ? -(c.card.pips + (c.card.number === 7 ? 3 : 0)) : null)),
  /** Guild cards' Prelude actions that only gain. */
  guild: (g, d) => pick(d, (c) => (c.kind !== "prelude" ? null : ["BC23", "BC08", "BC03", "BC06", "BC20"].includes(c.card) ? 1 : (c.count ?? null))),
  /** Seize with the lowest card at any player count. */
  seize: (g, d) => {
    const hand = g.players[d.seat].hand;
    if (hand.length < 2 || !hand.some((c) => declarable(c).some((a) => ahead(g, d.seat, a)))) return undefined;
    return pick(d, (c) => (c.kind === "seize" && c.card ? -c.card.number : null));
  },
  /** All assault dice against ships. */
  assault: battle("assault"),
  /** All skirmish dice against ships, the leader first. */
  skirmish: battle("skirmish"),
  /** Influence a card we can then outnumber the Rivals on, even one we already lead. */
  influence: (g, d) => {
    if (g.players[d.seat].agents < 2) return undefined;
    return pick(d, (c) => {
      if (c.kind !== "influence") return null;
      const { agents } = g.court[c.card];
      const rivals = agents.filter((_, o) => o !== d.seat);
      return agents[d.seat] + 1 > Math.max(...rivals) ? rivals.reduce((x, k) => x + k, 0) : null;
    });
  },
  /** Declare only an ambition we alone lead. */
  declare: (g, d) => pick(d, (c) => (c.kind === "lead" && c.declare && ahead(g, d.seat, c.declare) ? c.card.pips : null)),
  /** Secure the Court card with the most Rival agents. */
  secure: (g, d) => pick(d, (c) => (c.kind === "secure" ? g.court[c.card].agents.reduce((x, k, o) => x + (o === d.seat ? 0 : k), 0) : null)),
} satisfies Record<string, Step>;
const P = PREVIOUS;

/** Battle a Rival with fewer ships, the leader first, with all `dice` against ships and all raid dice against buildings alone. */
function battle(dice: "assault" | "skirmish"): Step {
  return (g, d) =>
    pick(d, (c) => {
      if (c.kind !== "battle") return null;
      const theirs = g.ships(c.system, c.defender);
      if (g.fresh[c.system][d.seat] <= theirs) return null;
      const k = Math.min(6, g.ships(c.system, d.seat));
      if (theirs ? c[dice] !== k : c.raid !== k) return null;
      const leader = g.players.filter((q) => q.seat !== d.seat).sort((a, b) => b.power - a.power)[0].seat;
      return g.players[c.defender].power + (dice === "skirmish" && c.defender === leader ? 10 : 0);
    });
}

/** Steps the guide rules replaced on 2026-12-04. */
const OLD = { declare: [P.declare], secure: [P.secure] };

/** How each earlier default differed from today's, oldest first: the steps in place of each of today's. */
const CHANGES: Partial<Record<StepName, (StepName | Step)[]>>[] = [
  { ...OLD, copy: [P.copy], pivot: [], seize: [], hold: ["hold", P.guild], spend: [], battle: [P.assault], influence: [P.influence] },
  { ...OLD, seize: [], spend: [], battle: [P.assault], influence: [P.influence] },
  { ...OLD, seize: [P.seize], spend: [], battle: [P.assault], influence: [P.influence] },
  { ...OLD, seize: [P.seize], battle: [P.assault], influence: [P.influence] },
  { ...OLD, seize: [P.seize], battle: [P.skirmish], influence: [P.influence] },
  { ...OLD, battle: [P.skirmish], influence: [P.influence] },
  { ...OLD, battle: [P.skirmish] },
  {},
];

/** The earlier defaults, oldest first, then today's. */
export const LEAGUE: Policy[] = CHANGES.map((change) => heuristic(...NAMES.flatMap((s) => change[s] ?? [s])));

export const VARIANTS: Record<string, Policy> = Object.fromEntries(LEAGUE.map((p, i) => [`v${i + 1}`, p]));
