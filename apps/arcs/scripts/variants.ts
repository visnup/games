import { declarable } from "../src/cards.ts";
import type { Choice, Decision, Policy } from "../src/game.ts";
import { SLOTS } from "../src/map.ts";
import { ahead, heuristic, NAMES, type Step, type StepName } from "../src/players.ts";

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
  /** At 4 players, seize with the lowest card that leaves one in hand declaring an ambition we alone lead, with a marker free. */
  seize4: (g, d) => {
    const hand = g.players[d.seat].hand;
    if (g.n < 4 || hand.length < 2 || g.markers.every((m) => m.box)) return undefined;
    const declares = hand.filter((c) => declarable(c).some((a) => ahead(g, d.seat, a)));
    return pick(d, (c) => (c.kind === "seize" && c.card && declares.some((x) => x.suit !== c.card!.suit || x.number !== c.card!.number) ? -c.card.number : null));
  },
  /** Influence a card we don't outnumber the Rivals on, where one more agent outnumbers or ties them. */
  influence2: (g, d) => {
    if (g.players[d.seat].agents < 2) return undefined;
    return pick(d, (c) => {
      if (c.kind !== "influence") return null;
      const { agents } = g.court[c.card];
      const most = Math.max(...agents.filter((_, o) => o !== d.seat));
      const mine = agents[d.seat];
      return mine <= most && mine + 1 >= most ? most + (mine + 1 > most ? 10 : 0) : null;
    });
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
  /** Lead the card with the most pips, without declaring. */
  lead: (g, d) => pick(d, (c) => (c.kind === "lead" && !c.declare ? c.card.pips + c.card.number / 10 : null)),
  /** Pivot with a 1 or 2, the lowest first. */
  pivot: (g, d) => pick(d, (c) => (c.kind === "play" && c.mode === "pivot" && c.card.number <= 2 ? -c.card.number : null)),
  /** Pivot with an Aggression card, the lowest first. */
  aggression: (g, d) => pick(d, (c) => (c.kind === "play" && c.mode === "pivot" && c.card.suit === "aggression" ? -c.card.number : null)),
  /** Pivot with an Aggression card, the lowest first, and on a Mobilization or Construction lead an Administration card. */
  aggression15: (g, d) =>
    pick(d, (c) => (c.kind === "play" && c.mode === "pivot" && c.card.suit === "aggression" ? -c.card.number : null)) ??
    (g.lead?.suit === "mobilization" || g.lead?.suit === "construction" ? pick(d, (c) => (c.kind === "play" && c.mode === "pivot" && c.card.suit === "administration" ? -c.card.number : null)) : undefined),
  /** Copy with the lowest card. */
  copy15: (g, d) => pick(d, (c) => (c.kind === "play" && c.mode === "copy" ? -c.card.number : null)),
  /** End the turn. */
  done: (g, d) => pick(d, (c) => (c.kind === "done" ? 0 : null)),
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

/** v1 to v10 had no Guild Preludes but the Unions', and ended the turn with pips left. */
const PRE11 = { muster: [], interests: [], silver: [], take: [], advance: [P.done], gate: [], aggression: [] };
/** v11 didn't move into gates. */
const PRE12 = { gate: [], aggression: [] };
/** v6 to v12 seized at 4 players, and v7 to v12 influenced without regard to declared ambitions. */
const PRE13 = { hold: [P.seize4, "hold"], influence: [P.influence2], aggression: [] } satisfies Partial<Record<StepName, (StepName | Step)[]>>;
/** v1 to v14 led the most pips at every player count, pivoted on any lead, and pivoted only Aggression cards beyond 1s and 2s. */
const PRE15 = { lead: [P.lead], pivot: [P.pivot], aggression: [P.aggression], copy: [P.copy15] } satisfies Partial<Record<StepName, (StepName | Step)[]>>;
/** v15 pivoted Aggression on an Administration lead, and copied with the lowest card of any suit. */
const PRE16 = { aggression: [P.aggression15], copy: [P.copy15] } satisfies Partial<Record<StepName, (StepName | Step)[]>>;
const OLD = { ...PRE11, declare: [P.declare], secure: [P.secure], union: [], move: [P.move] };

/** How each earlier default differed from today's, oldest first: the steps in place of each of today's. */
const CHANGES: Partial<Record<StepName, (StepName | Step)[]>>[] = [
  { ...PRE15, ...OLD, copy: [P.copy], pivot: [], hold: ["hold", P.guild], spend: [], battle: [P.assault], influence: [P.influence] },
  { ...PRE15, ...OLD, spend: [], battle: [P.assault], influence: [P.influence] },
  { ...PRE15, ...OLD, hold: [P.seize, "hold"], spend: [], battle: [P.assault], influence: [P.influence] },
  { ...PRE15, ...OLD, hold: [P.seize, "hold"], battle: [P.assault], influence: [P.influence] },
  { ...PRE15, ...OLD, hold: [P.seize, "hold"], battle: [P.skirmish], influence: [P.influence] },
  { ...PRE15, ...OLD, hold: [P.seize4, "hold"], battle: [P.skirmish], influence: [P.influence] },
  { ...PRE15, ...OLD, ...PRE13, battle: [P.skirmish] },
  { ...PRE15, ...PRE11, ...PRE13, union: [], move: [P.move] },
  { ...PRE15, ...PRE11, ...PRE13, move: [P.move] },
  { ...PRE15, ...PRE11, ...PRE13 },
  { ...PRE15, ...PRE12, ...PRE13 },
  { ...PRE15, ...PRE13 },
  { ...PRE15, aggression: [] },
  PRE15,
  PRE16,
  {},
];

/** The earlier defaults, oldest first, then today's. */
export const LEAGUE: Policy[] = CHANGES.map((change) => heuristic(...NAMES.flatMap((s) => change[s] ?? [s])));

/**
 * On an Administration lead, holding a psionic and a relic: spend the psionic to influence a card
 * one agent short of outnumbering the Rivals, the one with the most Rival agents, then the relic to
 * secure it.
 */
const combo: Step = (g, d) => {
  const turn = g.turn;
  if (g.lead?.suit !== "administration" || turn?.seat !== d.seat) return undefined;
  const short = (i: number) => {
    const { agents } = g.court[i];
    const most = Math.max(...agents.filter((_, o) => o !== d.seat));
    return agents[d.seat] <= most && agents[d.seat] + 1 > most ? most : null;
  };
  const spend = (r: "psionic" | "relic") => pick(d, (c) => (c.kind === "spend" && c.as === r && g.players[d.seat].slots[c.slot] === r ? 1 : null));
  if (g.stack.at(-1)?.t === "free" && turn.spent.at(-1) === "psionic") return pick(d, (c) => (c.kind === "influence" ? short(c.card) : null));
  if (turn.spent.includes("psionic")) return g.actions(d.seat, ["secure"]).length ? spend("relic") : undefined;
  const p = g.players[d.seat];
  if (!p.slots.includes("relic") || !p.agents || !g.court.some((_, i) => short(i) !== null)) return undefined;
  return spend("psionic");
};

export const VARIANTS: Record<string, Policy> = {
  ...Object.fromEntries(LEAGUE.map((p, i) => [`v${i + 1}`, p])),
  combo: heuristic(...NAMES.flatMap((s): (StepName | Step)[] => (s === "spend" ? [combo, s] : [s]))),
};
