import { type Forest, scoreAll, scoreFast } from "kit/trees.ts";
import { AMBITIONS, type Card, declarable, DECK, SUITS } from "./cards.ts";
import { type Choice, type Decision, type Game, mulberry32, type Policy } from "./game.ts";
import { COURT } from "./court.ts";
import { isGate, RESOURCES, SLOTS, TYPE } from "./map.ts";
import { defaultPolicy, want } from "./players.ts";

/** The card decisions: leading, following and seizing. The learned player makes only these. */
const CARDS = new Set<Choice["kind"]>(["lead", "pass", "play", "seize"]);
export const isCards = (d: Decision) => d.options.every((c) => CARDS.has(c.kind));

/** What `seat` sees at a decision, as numbers. */
export function board(g: Game, seat: number): number[] {
  const p = g.players[seat];
  const rivals = g.players.filter((q) => q.seat !== seat);
  const declared = AMBITIONS.map((a) => +g.markers.some((m) => m.box === a));
  const mine = AMBITIONS.map((a) => g.count(a, p));
  const theirs = AMBITIONS.map((a) => Math.max(g.neutral?.[a] ?? 0, ...rivals.map((q) => g.count(a, q))));
  const fresh = g.fresh.reduce((x, s) => x + s[seat], 0);
  return [
    g.n,
    g.chapter,
    p.hand.length,
    Math.max(...rivals.map((q) => q.hand.length)),
    p.power,
    Math.max(...rivals.map((q) => q.power)),
    p.power - Math.max(...rivals.map((q) => q.power)),
    +(g.initiative === seat),
    g.seized === null ? -1 : +(g.seized === seat),
    g.lead ? g.leadNumber : -1,
    g.lead ? SUITS.indexOf(g.lead.suit) : -1,
    g.surpass ? g.surpass[1] : -1,
    g.played.length,
    g.markers.filter((m) => !m.box).length,
    ...declared,
    ...mine.map((x, i) => x - theirs[i]),
    ...mine,
    ...SUITS.map((s) => p.hand.filter((c) => c.suit === s).length),
    p.hand.reduce((x, c) => x + c.pips, 0),
    Math.max(0, ...p.hand.map((c) => c.number)),
    unseen(g, seat).filter((c) => c.number >= 6).length,
    ...RESOURCES.map((r) => g.holding(p, r)),
    5 - p.cities,
    fresh,
    p.agents,
    p.guild.length,
  ];
}

/** One option's numbers. The last is whether `pick`, the default's choice, is this option. */
export function option(g: Game, seat: number, c: Choice, pick: boolean): number[] {
  const card: Card | null = c.kind === "lead" || c.kind === "play" ? c.card : c.kind === "seize" ? c.card : null;
  const mode = c.kind === "lead" ? 0 : c.kind === "play" ? 1 + ["surpass", "copy", "pivot"].indexOf(c.mode) : c.kind === "seize" ? (card ? 4 : 5) : c.kind === "pass" ? 6 : 7;
  const declare = c.kind === "lead" && c.declare ? AMBITIONS.indexOf(c.declare) : -1;
  const hand = g.players[seat].hand;
  return [
    mode,
    card ? card.number : -1,
    card ? card.pips : -1,
    card ? SUITS.indexOf(card.suit) : -1,
    declare,
    declare >= 0 ? g.count(AMBITIONS[declare], g.players[seat]) - Math.max(g.neutral?.[AMBITIONS[declare]] ?? 0, ...g.players.filter((q) => q.seat !== seat).map((q) => g.count(AMBITIONS[declare], q))) : 0,
    card ? hand.filter((x) => x.suit === card.suit && x !== card).length : -1,
    card ? declarable(card).length : -1,
    +pick,
  ];
}

/** How many numbers `option` gives. */
const OPTION = 9;

const ACTIONS: Choice["kind"][] = ["tax", "build", "repair", "move", "battle", "influence", "secure"];
const MAIN = new Set(ACTIONS);

/** The action cards `seat` hasn't seen. */
const unseen = (g: Game, seat: number) => {
  const seen = new Set(g.seen);
  return DECK.filter((c) => !seen.has(c) && !g.players[seat].hand.includes(c) && (g.n === 4 || (c.number !== 1 && c.number !== 7)));
};

/** Version 2's numbers for an option, before `option`'s: how many unseen cards could surpass its card, and how many of each action the seat could take right after it. */
function reach(g: Game, seat: number, c: Choice, hidden: Card[]): number[] {
  const out = [-1, ...ACTIONS.map(() => -1)];
  if (c.kind !== "lead" && c.kind !== "play") return out;
  const suit = c.kind === "lead" ? c.card.suit : g.lead!.suit;
  out[0] = c.kind === "play" && c.mode !== "surpass" ? -1 : hidden.filter((x) => x.suit === suit && x.number > c.card.number).length;
  const h = g.clone();
  h.rng = mulberry32(0);
  try {
    h.decision();
    h.apply(c);
    const e = h.decision();
    if (e?.seat === seat) ACTIONS.forEach((k, i) => (out[i + 1] = e.options.filter((o) => o.kind === k).length));
  } catch {
    // a lone option the clone can't take
  }
  return out;
}
const REACH = 1 + ACTIONS.length;

/** Every option's numbers after the board's, in `forest`'s version. */
export function rows(g: Game, d: Decision, pick: number, v = 1) {
  const b = board(g, d.seat);
  if (v === 1)
    return d.options.map((c, i) => {
      const x = new Float64Array(b.length + OPTION);
      x.set(b);
      x.set(option(g, d.seat, c, i === pick), b.length);
      return x;
    });
  const hidden = unseen(g, d.seat);
  b.push(g.surpass && g.lead ? hidden.filter((x) => x.suit === g.lead!.suit && x.number > g.surpass![1]).length : -1);
  return d.options.map((c, i) => {
    const x = new Float64Array(b.length + REACH + OPTION);
    x.set(b);
    x.set(reach(g, d.seat, c, hidden), b.length);
    x.set(option(g, d.seat, c, i === pick), b.length + REACH);
    return x;
  });
}
const KINDS: Choice["kind"][] = ["tax", "build", "repair", "move", "battle", "influence", "secure", "spend", "prelude", "done"];
const PIECES = ["city", "starport", "ship"];

/** The action decisions: two or more options, one of them an action. */
export const isAction = (d: Decision) => d.options.length > 1 && !isCards(d) && d.options.some((c) => MAIN.has(c.kind));

/**
 * The options the action model weighs: `pick`, and the rest but for moves of some ships (all
 * fresh, all but one fresh, or everything stay) and battles that mix assault dice in.
 */
export function candidates(g: Game, d: Decision, pick: number): number[] {
  const out: number[] = [];
  d.options.forEach((c, i) => {
    if (i !== pick) {
      if (c.kind === "move") {
        const f = g.fresh[c.from][d.seat];
        const everything = c.fresh === f && c.damaged === g.ships(c.from, d.seat) - f;
        if (!everything && (c.damaged || !c.fresh || (c.fresh !== f && c.fresh !== f - 1))) return;
      }
      if (c.kind === "battle" && (c.assault || (c.raid && c.skirmish))) return;
    }
    out.push(i);
  });
  return out;
}

/** One action option's numbers. The last is whether `pick`, the default's choice, is this option. */
export function action(g: Game, seat: number, c: Choice, pick: boolean): number[] {
  const p = g.players[seat];
  const s = c.kind === "move" ? c.to : c.kind === "tax" || c.kind === "build" || c.kind === "repair" || c.kind === "battle" ? c.system : -1;
  let rivals = 0;
  let fresh = 0;
  if (s >= 0) for (const q of g.players) if (q.seat !== seat) [rivals, fresh] = [Math.max(rivals, g.ships(s, q.seat)), fresh + g.fresh[s][q.seat]];
  const control = s < 0 ? -2 : g.controller(s);
  const buildings = s < 0 ? [] : g.buildings[s];
  const from = c.kind === "move" ? c.from : -1;
  const card = c.kind === "influence" || c.kind === "secure" ? g.court[c.card] : null;
  const resource = c.kind === "tax" ? (c.as ?? TYPE[c.system]) : c.kind === "spend" ? p.slots[c.slot] : null;
  return [
    KINDS.indexOf(c.kind),
    s >= 0 ? g.ships(s, seat) : -1,
    s >= 0 ? g.fresh[s][seat] : -1,
    s >= 0 ? rivals : -1,
    s >= 0 ? fresh : -1,
    control === -2 ? -2 : control === null ? 0 : control === seat ? 1 : -1,
    buildings.filter((b) => b?.owner === seat).length,
    buildings.filter((b) => b && b.owner !== seat && b.kind === "city").length,
    buildings.filter((b) => b && b.owner !== seat && b.kind === "starport").length,
    s >= 0 ? (SLOTS[s] ? buildings.filter((b) => !b).length : -1) : -1,
    s >= 0 ? +isGate(s) : -1,
    s >= 0 && TYPE[s] ? want(g, TYPE[s]!) : 0,
    c.kind === "move" ? c.fresh : -1,
    c.kind === "move" ? c.damaged : -1,
    c.kind === "move" ? +(c.fresh === g.fresh[from][seat]) : -1,
    from >= 0 ? g.buildings[from].filter((b) => b?.owner === seat).length : -1,
    from >= 0 ? g.players.reduce((x, q) => x + (q.seat === seat ? 0 : g.ships(from, q.seat)), 0) : -1,
    c.kind === "battle" ? g.players[c.defender].power - p.power : 0,
    c.kind === "battle" ? g.ships(c.system, c.defender) : -1,
    c.kind === "battle" ? c.skirmish : -1,
    c.kind === "battle" ? c.raid : -1,
    card ? card.agents[seat] : -1,
    card ? Math.max(...card.agents.filter((_, o) => o !== seat)) : -1,
    card ? +(card.card.kind === "guild") : -1,
    card?.card.suit ? want(g, card.card.suit) : 0,
    p.agents,
    resource ? want(g, resource) : 0,
    c.kind === "tax" ? +(g.buildings[c.system][c.slot]!.owner !== seat) : -1,
    c.kind === "prelude" ? COURT.findIndex((x) => x.id === c.card) : -1,
    c.kind === "build" || c.kind === "repair" ? PIECES.indexOf(c.piece) : -1,
    +pick,
  ];
}

/** How many numbers `action` gives. */
export const ACTION = 31;

const INDEX = new Map(COURT.map((c, i) => [c.id, i]));

/** Version 2's Court standings for `seat`: its Guild cards less the most a Rival holds, and how many Court cards it and a Rival lead in agents. */
function standing(g: Game, seat: number): number[] {
  const p = g.players[seat];
  let mine = 0;
  let theirs = 0;
  for (const { agents } of g.court) {
    const rival = Math.max(...agents.filter((_, o) => o !== seat));
    if (agents[seat] > rival) mine++;
    else if (rival > agents[seat]) theirs++;
  }
  return [p.guild.length - Math.max(...g.players.filter((q) => q.seat !== seat).map((q) => q.guild.length)), mine, theirs];
}

/** Version 2's numbers for an action option, before `action`'s: the Court card it influences or secures, the Rival agents on it, and how many players have agents on it. */
function court(g: Game, seat: number, c: Choice): number[] {
  if (c.kind !== "influence" && c.kind !== "secure") return [-1, -1, -1];
  const { card, agents } = g.court[c.card];
  return [INDEX.get(card.id)!, agents.reduce((x, a, o) => x + (o === seat ? 0 : a), 0), agents.filter((a) => a > 0).length];
}
const COURT_OPTION = 3;

/** How many numbers each action option has after the shared ones, in version `v`. */
export const optionColumns = (v = 1) => ACTION + (v === 1 ? 0 : COURT_OPTION);

/** The numbers of each of `d`'s `candidates`, after the board's, in version `v`. */
export function actionRows(g: Game, d: Decision, pick: number, which: number[], v = 1) {
  const b = board(g, d.seat);
  if (v !== 1) b.push(...standing(g, d.seat));
  return which.map((i) => {
    const x = new Float64Array(b.length + optionColumns(v));
    x.set(b);
    if (v !== 1) x.set(court(g, d.seat, d.options[i]), b.length);
    x.set(action(g, d.seat, d.options[i], i === pick), x.length - ACTION);
    return x;
  });
}

const argmax = (xs: ArrayLike<number>) => {
  let best = 0;
  for (let i = 1; i < xs.length; i++) if (xs[i] > xs[best]) best = i;
  return best;
};

/**
 * `base`, the default unless given, but making card decisions by `forest`'s scores, and with
 * `actions`, action decisions by its scores.
 */
export function learned(forest: Forest, base: Policy = defaultPolicy, actions?: Forest): Policy {
  return {
    choose(g, d) {
      const pick = base.choose(g, d);
      if (isCards(d)) {
        const xs = rows(g, d, pick, forest.v);
        return argmax(scoreAll(forest, xs, xs[0].length - OPTION - (forest.v === 1 ? 0 : REACH)));
      }
      if (!actions || !isAction(d)) return pick;
      const which = candidates(g, d, pick);
      const xs = actionRows(g, d, pick, which, actions.v);
      return which[argmax(scoreFast(actions, xs, xs[0].length - optionColumns(actions.v)))];
    },
  };
}
