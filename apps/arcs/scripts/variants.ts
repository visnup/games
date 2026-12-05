import { declarable } from "../src/cards.ts";
import type { Choice, Decision, Game, Policy } from "../src/game.ts";
import { isGate, SLOTS } from "../src/map.ts";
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
  /** Move, leaving one fresh ship behind our buildings. */
  move: (g, d) =>
    pick(d, (c) => {
      if (c.kind !== "move" || c.damaged) return null;
      const f = g.fresh[c.from][d.seat];
      const stay = g.buildings[c.from].some((b) => b?.owner === d.seat) ? 1 : 0;
      if (c.fresh !== f - stay || !c.fresh) return null;
      const rival = Math.max(...g.players.map((q) => (q.seat === d.seat ? 0 : g.fresh[c.to][q.seat])));
      if (g.fresh[c.to][d.seat] + c.fresh <= rival || g.controller(c.to) === d.seat) return null;
      const cities = g.buildings[c.to].filter((b) => b?.kind === "city" && b.owner !== d.seat).length;
      const room = SLOTS[c.to] && g.players[d.seat].cities && g.buildings[c.to].includes(null) ? 1 : 0;
      return 2 * cities + room || null;
    }),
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

/** The steps v1 to v7 had before the strategy guides on 2026-12-04. None had the Union step. */
const OLD = { declare: [P.declare], secure: [P.secure], union: [], move: [P.move] };

/** How each earlier default differed from today's, oldest first: the steps in place of each of today's. */
const CHANGES: Partial<Record<StepName, (StepName | Step)[]>>[] = [
  { ...OLD, copy: [P.copy], pivot: [], seize: [], hold: ["hold", P.guild], spend: [], battle: [P.assault], influence: [P.influence] },
  { ...OLD, seize: [], spend: [], battle: [P.assault], influence: [P.influence] },
  { ...OLD, seize: [P.seize], spend: [], battle: [P.assault], influence: [P.influence] },
  { ...OLD, seize: [P.seize], battle: [P.assault], influence: [P.influence] },
  { ...OLD, seize: [P.seize], battle: [P.skirmish], influence: [P.influence] },
  { ...OLD, battle: [P.skirmish], influence: [P.influence] },
  { ...OLD, battle: [P.skirmish] },
  { union: [], move: [P.move] },
  { move: [P.move] },
  {},
];

/** The earlier defaults, oldest first, then today's. */
export const LEAGUE: Policy[] = CHANGES.map((change) => heuristic(...NAMES.flatMap((s) => change[s] ?? [s])));

/** The default with each step in `swaps` replaced. */
const swap = (swaps: Partial<Record<StepName, Step>>) => heuristic(...NAMES.map((s) => swaps[s] ?? s));

/** Today's `step`, passing when its pick fails `ok`. */
const only =
  (step: StepName, ok: (g: Game, d: Decision, c: Choice) => boolean): Step =>
  (g, d) => {
    const i = STEPS[step](g, d);
    return i !== undefined && ok(g, d, d.options[i]) ? i : undefined;
  };

/** The default with step `s` moved to just before step `before`. */
const before = (s: StepName, next: StepName) => heuristic(...NAMES.filter((x) => x !== s).flatMap((x) => (x === next ? [s, x] : [x])));

/** Before ending the turn, move every fresh ship from a system to a neighbor with a Rival's piece. */
const advance: Step = (g, d) => {
  if (!d.options.some((c) => c.kind === "done")) return undefined;
  let pick: number | undefined;
  let top = 0;
  d.options.forEach((c, i) => {
    if (c.kind !== "move" || c.damaged || c.fresh !== g.fresh[c.from][d.seat]) return;
    const rivals = g.players.reduce((x, q) => x + (q.seat !== d.seat && g.present(c.to, q.seat) ? 1 : 0), 0);
    if (rivals > top) [pick, top] = [i, rivals];
  });
  return pick;
};

/** Cities built, counting the first. */
const built = (g: Game, seat: number) => 5 - g.players[seat].cities;

export const VARIANTS: Record<string, Policy> = {
  ...Object.fromEntries(LEAGUE.map((p, i) => [`v${i + 1}`, p])),
  /** "Park one or two ships in gates": never move the last fresh ship out of a gate. */
  "gate-1": swap({ move: only("move", (g, d, c) => c.kind !== "move" || !isGate(c.from) || g.fresh[c.from][d.seat] > c.fresh) }),
  /** "Build fleets in stacks of six": battle only with 4 or more ships there. */
  "battle-4": swap({ battle: only("battle", (g, d, c) => c.kind !== "battle" || g.ships(c.system, d.seat) >= 4) }),
  /** The same with 6. */
  "battle-6": swap({ battle: only("battle", (g, d, c) => c.kind !== "battle" || g.ships(c.system, d.seat) >= 6) }),
  /** "Don't overbuild cities in Chapter 1": at most one city beyond the first in chapter 1. */
  "city-ch1": swap({ city: only("city", (g, d) => g.chapter > 1 || built(g, d.seat) < 2) }),
  /** "Don't get into court bidding wars": influence only a card with at most 1 agent on it. */
  "influence-empty": swap({ influence: only("influence", (g, d, c) => c.kind !== "influence" || g.court[c.card].agents.reduce((x, k) => x + k, 0) <= 1) }),
  /** decisions.ts: a move often beats an influence. */
  "move-first": before("move", "influence"),
  "move-before-tax": before("move", "tax"),
  "influence-last": before("influence", "repair"),
  /** decisions.ts: ending the turn with pips left loses to a move. */
  advance: heuristic(...NAMES.flatMap((x): (StepName | Step)[] => (x === "done" ? [advance, x] : [x]))),
  /** The same with at most 2. */
  "influence-2": swap({ influence: only("influence", (g, d, c) => c.kind !== "influence" || g.court[c.card].agents.reduce((x, k) => x + k, 0) <= 2) }),
};
