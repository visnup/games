import { type Forest, scoreAll } from "kit/trees.ts";
import { AMBITIONS, type Card, declarable, DECK, SUITS } from "./cards.ts";
import type { Choice, Decision, Game, Policy } from "./game.ts";
import { RESOURCES } from "./map.ts";
import { defaultPolicy } from "./players.ts";

/** The card decisions: leading, following and seizing. The learned player makes only these. */
export const CARDS = new Set<Choice["kind"]>(["lead", "pass", "play", "seize"]);
export const isCards = (d: Decision) => d.options.every((c) => CARDS.has(c.kind));

/** What `seat` sees at a decision, as numbers. */
export function board(g: Game, seat: number): number[] {
  const p = g.players[seat];
  const rivals = g.players.filter((q) => q.seat !== seat);
  const declared = AMBITIONS.map((a) => +g.markers.some((m) => m.box === a));
  const mine = AMBITIONS.map((a) => g.count(a, p));
  const theirs = AMBITIONS.map((a) => Math.max(g.neutral?.[a] ?? 0, ...rivals.map((q) => g.count(a, q))));
  const seen = new Set(g.seen);
  const unseen = DECK.filter((c) => !seen.has(c) && !p.hand.includes(c) && (g.n === 4 || (c.number !== 1 && c.number !== 7)));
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
    unseen.filter((c) => c.number >= 6).length,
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

/** Every option's numbers after the board's. */
export function rows(g: Game, d: Decision, pick: number) {
  const b = board(g, d.seat);
  return d.options.map((c, i) => Float64Array.from([...b, ...option(g, d.seat, c, i === pick)]));
}

/** `base`, the default unless given, but making card decisions by `forest`'s scores. */
export function learned(forest: Forest, base: Policy = defaultPolicy): Policy {
  return {
    choose(g, d) {
      const pick = base.choose(g, d);
      if (!isCards(d)) return pick;
      const xs = rows(g, d, pick);
      const scores = scoreAll(forest, xs, xs[0].length - OPTION);
      let best = 0;
      for (let i = 1; i < scores.length; i++) if (scores[i] > scores[best]) best = i;
      return best;
    },
  };
}
