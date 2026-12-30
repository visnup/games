/** The four base suits, a Faithful card's two sides in the campaign, a 5-player game's Mandate, and the Machine's Introspection. */
export type Suit = "administration" | "aggression" | "construction" | "mobilization" | "zeal" | "wisdom" | "mandate" | "introspection";
export const SUITS: readonly Suit[] = ["administration", "aggression", "construction", "mobilization"];

export type Ambition = "tycoon" | "tyrant" | "warlord" | "keeper" | "empath";
export const AMBITIONS: readonly Ambition[] = ["tycoon", "tyrant", "warlord", "keeper", "empath"];

export type Action = "tax" | "build" | "repair" | "move" | "battle" | "influence" | "secure";

/** What each suit's pips can do. */
export const ACTIONS: Record<Suit, readonly Action[]> = {
  administration: ["tax", "repair", "influence"],
  aggression: ["battle", "move", "secure"],
  construction: ["build", "repair"],
  mobilization: ["move", "influence"],
  zeal: ["move", "influence", "battle", "tax"],
  wisdom: ["build", "repair", "secure"],
  mandate: ["tax", "build", "repair", "move", "battle", "influence", "secure"],
  introspection: ["build", "repair", "tax", "influence"],
};

/** An action card. Its ambition is the one its number declares: none on a 1, any on a 7 or a `machine` card. */
export type Card = { suit: Suit; number: number; pips: number; event?: true; faithful?: true; mandate?: true; machine?: true };

/** A hand's order: by suit, then number. */
export const byHand = (a: Card, b: Card) => SUITS.indexOf(a.suit) - SUITS.indexOf(b.suit) || a.number - b.number;

/** Pips by number, 1 to 7, read off the cards. */
const PIPS: Record<string, number[]> = {
  administration: [4, 4, 3, 3, 3, 2, 1],
  aggression: [3, 3, 2, 2, 2, 2, 1],
  construction: [4, 4, 3, 3, 2, 2, 1],
  mobilization: [4, 4, 3, 3, 2, 2, 1],
};

/** The 28 action cards. With 2 or 3 players the 1s and 7s stay in the box. */
export const DECK: readonly Card[] = SUITS.flatMap((suit) => PIPS[suit].map((pips, i) => ({ suit, number: i + 1, pips })));
export const deck = (players: number) => (players >= 4 ? DECK : DECK.filter((c) => c.number !== 1 && c.number !== 7));

/** The ambitions a lead card lets you declare. */
export const declarable = (c: Card): readonly Ambition[] => (c.faithful || c.mandate || c.machine || c.number === 7 ? AMBITIONS : c.number === 1 ? [] : [AMBITIONS[c.number - 2]]);

/** The campaign's 9 Faithful action cards, Zeal side up. Pips by number, 1 to 9, read off arcs-ttpg's `f08.jpg`. */
export const FAITHFUL: readonly Card[] = [4, 4, 3, 3, 3, 2, 2, 1, 1].map((pips, i) => ({ suit: "zeal", number: i + 1, pips, faithful: true }));

/**
 * Each player's Mandate in a 5-player game: any action and any ambition when it leads, and any card Surpasses
 * it. Pivoting, it takes the lead card's suit and pips. It comes back to its owner's hand each chapter.
 */
export const MANDATE: Card = { suit: "mandate", number: 0, pips: 1, mandate: true };

/** The Machine's action cards in the campaign, its Event last. */
export const MACHINES: readonly Card[] = [
  ...(["construction", "administration", "aggression", "mobilization"] as const).map((suit): Card => ({ suit, number: 8, pips: 2, machine: true })),
  { suit: "introspection", number: 0, pips: 4, machine: true },
  { suit: "administration", number: -9, pips: 0, event: true, machine: true },
];

export const label = (c: Card) => (c.mandate ? "M" : `${c.number}${c.suit[0].toUpperCase()}${c.suit.slice(1, 3)}`);
/** The cards tied for the highest number in `hand`. Event cards have no number. */
export function highest(hand: readonly Card[]) {
  const cards = hand.filter((c) => !c.event);
  const top = Math.max(...cards.map((c) => c.number));
  return cards.filter((c) => c.number === top);
}
