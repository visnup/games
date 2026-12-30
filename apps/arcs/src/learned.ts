import { type Forest, scoreAll, scoreFast } from "kit/trees.ts";
import { AMBITIONS, type Card, declarable, DECK, SUITS } from "./cards.ts";
import { type Choice, type Decision, type Game, type Policy } from "./game.ts";
import { COURT } from "./court.ts";
import { isGate, RESOURCES, SLOTS } from "./map.ts";
import { creative, defaultPolicy, expansionist, inverted, prize, rigid, want, wasted } from "./players.ts";

/** The card decisions: leading, following and seizing. The learned player makes only these. */
const CARDS = new Set<Choice["kind"]>(["lead", "pass", "play", "seize"]);
export const isCards = (d: Decision) => d.options.every((c) => CARDS.has(c.kind));

/** What `seat` sees at a decision, as numbers. */
function board(g: Game, seat: number): number[] {
  const p = g.players[seat];
  const rivals = g.players.filter((q) => q.seat !== seat);
  const declared = AMBITIONS.map((a) => +g.markers.some((m) => m.box === a));
  const mine = AMBITIONS.map((a) => g.count(a, p.seat));
  const theirs = AMBITIONS.map((a) => Math.max(g.neutral?.[a] ?? 0, ...rivals.map((q) => g.count(a, q.seat))));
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
    ...RESOURCES.map((r) => g.holding(p.seat, r)),
    5 - p.cities,
    fresh,
    p.agents,
    p.guild.length,
  ];
}

/** One option's numbers. The last is whether `pick`, the default's choice, is this option. */
function option(g: Game, seat: number, c: Choice, pick: boolean): number[] {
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
    declare >= 0 ? g.count(AMBITIONS[declare], seat) - Math.max(g.neutral?.[AMBITIONS[declare]] ?? 0, ...g.players.filter((q) => q.seat !== seat).map((q) => g.count(AMBITIONS[declare], q.seat))) : 0,
    card ? hand.filter((x) => x.suit === card.suit && x !== card).length : -1,
    card ? declarable(card).length : -1,
    +pick,
  ];
}

/** How many numbers `option` gives. */
export const OPTION = 9;

const ACTIONS: Choice["kind"][] = ["tax", "build", "repair", "move", "battle", "influence", "secure"];
const MAIN = new Set(ACTIONS);

/** The action cards `seat` hasn't seen. */
const unseen = (g: Game, seat: number) => {
  const seen = new Set(g.seen);
  return DECK.filter((c) => !seen.has(c) && !g.players[seat].hand.includes(c) && (g.n >= 4 || (c.number !== 1 && c.number !== 7)));
};

/** Every option's numbers after the board's. */
export function rows(g: Game, d: Decision, pick: number) {
  const b = board(g, d.seat);
  return d.options.map((c, i) => {
    const x = new Float64Array(b.length + OPTION);
    x.set(b);
    x.set(option(g, d.seat, c, i === pick), b.length);
    return x;
  });
}
const KINDS: Choice["kind"][] = [...ACTIONS, "spend", "prelude", "done"];
const PIECES = ["city", "starport", "ship"];

/** The action decisions: two or more options, one of them an action. */
export const isAction = (d: Decision) => d.options.length > 1 && !isCards(d) && d.options.some((c) => MAIN.has(c.kind));

/**
 * The options the action model weighs: `pick`, and the rest but for moves of some ships (all
 * fresh, all but one fresh, or everything stay), battles that mix assault dice in and battles with no dice.
 */
export function candidates(g: Game, d: Decision, pick: number, assault = false): number[] {
  const out: number[] = [];
  d.options.forEach((c, i) => {
    if (i !== pick) {
      if (wasted(g, c)) return;
      if (c.kind === "move") {
        const f = g.fresh[c.from][d.seat];
        const everything = c.fresh === f && c.damaged === g.ships(c.from, d.seat) - f;
        if (!everything && (c.damaged || !c.fresh || (c.fresh !== f && c.fresh !== f - 1))) return;
      }
      if (c.kind === "battle" && ((!assault && (c.assault || (c.raid && c.skirmish))) || !(c.assault || c.skirmish || c.raid))) return;
    }
    out.push(i);
  });
  return out;
}

/** One action option's numbers. The last is whether `pick`, the default's choice, is this option. */
function action(g: Game, seat: number, c: Choice, pick: boolean): number[] {
  const p = g.players[seat];
  const s = c.kind === "move" ? c.to : c.kind === "tax" || c.kind === "build" || c.kind === "repair" || c.kind === "battle" ? c.system : -1;
  let rivals = 0;
  let fresh = 0;
  if (s >= 0) for (const q of g.players) if (q.seat !== seat) [rivals, fresh] = [Math.max(rivals, g.ships(s, q.seat)), fresh + g.fresh[s][q.seat]];
  const control = s < 0 ? -2 : g.controller(s);
  const buildings = s < 0 ? [] : g.buildings[s];
  const from = c.kind === "move" ? c.from : -1;
  const card = c.kind === "influence" ? g.court[c.card] : c.kind === "secure" ? prize(g, c) : null;
  const resource = c.kind === "tax" ? (c.as ?? g.planet(c.system)) : c.kind === "spend" ? p.slots[c.slot] : null;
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
    s >= 0 && g.planet(s) ? want(g, g.planet(s)!) : 0,
    c.kind === "move" ? c.fresh : -1,
    c.kind === "move" ? c.damaged : -1,
    c.kind === "move" ? +(c.fresh === g.fresh[from][seat]) : -1,
    from >= 0 ? g.buildings[from].filter((b) => b?.owner === seat).length : -1,
    from >= 0 ? g.players.reduce((x, q) => x + (q.seat === seat ? 0 : g.ships(from, q.seat)), 0) : -1,
    c.kind === "battle" ? (g.players[c.defender]?.power ?? 0) - p.power : 0, // the Empire, Blight and Free States have no Power
    c.kind === "battle" ? g.ships(c.system, c.defender) : -1,
    c.kind === "battle" ? c.skirmish : -1,
    c.kind === "battle" ? c.raid : -1,
    card ? card.agents[seat] : -1,
    card ? Math.max(...card.agents.filter((_, o) => o !== seat)) : -1,
    card ? +(card.card.kind === "guild") : -1,
    card?.card.suit ? want(g, card.card.suit) : 0,
    p.agents,
    resource ? want(g, resource) : 0,
    c.kind === "tax" ? +((g.buildings[c.system][c.slot]?.owner ?? seat) !== seat) : -1,
    c.kind === "prelude" ? COURT.findIndex((x) => x.id === c.card) : -1,
    c.kind === "build" || c.kind === "repair" ? PIECES.indexOf(c.piece) : -1,
    +pick,
  ];
}

/** How many numbers `action` gives. */
export const ACTION = 31;

/** The numbers of each of `d`'s `candidates`, after the board's. */
export function actionRows(g: Game, d: Decision, pick: number, which: number[]) {
  const b = board(g, d.seat);
  return which.map((i) => {
    const x = new Float64Array(b.length + ACTION);
    x.set(b);
    x.set(action(g, d.seat, d.options[i], i === pick), b.length);
    return x;
  });
}

const argmax = (xs: ArrayLike<number>) => {
  let best = 0;
  for (let i = 1; i < xs.length; i++) if (xs[i] > xs[best]) best = i;
  return best;
};

/** `score`, remembering what it gave each set of rows, by a 53-bit hash of their numbers. */
function memoize(score: typeof scoreAll): typeof scoreAll {
  const known = new Map<number, Float64Array>();
  return (forest, xs, shared) => {
    let [a, b] = [xs.length, 7];
    xs.forEach((x, k) => {
      const words = new Uint32Array(x.buffer);
      for (let i = k ? 2 * shared : 0; i < words.length; i++) {
        a = Math.imul(a ^ words[i], 0x9e3779b1);
        a ^= a >>> 15;
        b = Math.imul(b ^ words[i], 0x85ebca6b);
        b ^= b >>> 13;
      }
    });
    const key = (a >>> 0) * 2 ** 21 + (b >>> 11);
    let s = known.get(key);
    if (!s) {
      if (known.size > 5e4) known.clear();
      known.set(key, (s = score(forest, xs, shared)));
    }
    return s.slice();
  };
}

/**
 * `base`, the default unless given, but making card decisions by `forest`'s scores, and with
 * `actions`, action decisions by its scores. `remember` keeps the scores, for playouts that meet
 * the same boards again.
 */
export function learned(forest: Forest, base: Policy = defaultPolicy, actions?: Forest, remember = false): Policy {
  const [cards, acts] = remember ? [memoize(scoreAll), memoize(scoreFast)] : [scoreAll, scoreFast];
  return {
    choose(g, d) {
      const pick = base.choose(g, d);
      if (isCards(d)) {
        const xs = rows(g, d, pick);
        const s = cards(forest, xs, xs[0].length - OPTION);
        // At 4, 3 and 2 players (100,000 Hard games each): Warrior +0.8, +0.9 and +1.0 points, Elder +0.5, +0.6 and +1.9
        d.options.forEach((c, i) => c.kind === "lead" && c.declare && inverted(g, d.seat, c.declare) && (s[i] = -Infinity));
        d.options.forEach((c, i) => rigid(g, d.seat, c) && (s[i] = -Infinity));
        const i = argmax(s);
        const c = d.options[i];
        return c.kind === "play" && c.mode !== "surpass" ? (creative(g, d) ?? i) : i;
      }
      if (!actions || !isAction(d)) return pick;
      const which = candidates(g, d, pick);
      const xs = actionRows(g, d, pick, which);
      const i = which[argmax(acts(actions, xs, xs[0].length - ACTION))];
      const c = d.options[i];
      return c.kind === "build" && c.piece === "city" ? (expansionist(g, d, c.system) ?? i) : i;
    },
  };
}
