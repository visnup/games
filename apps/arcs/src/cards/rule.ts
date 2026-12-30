import type { Campaign } from "../campaign.ts";
import type { Action, Ambition } from "../cards.ts";
import type { Court } from "../court.ts";
import type { Box, Choice, Of } from "../game.ts";
import { type Resource, SYSTEMS } from "../map.ts";

/** Where each store's `steal` and `spend` slots start. A player board's slots come first. */
export const WELL = 7;
export const HOARD = 8;
/** Council Sympathizer's Psionic. */
export const SYMPATHY = 98;
export const ARSENAL = 99;
export const VAULT = 100;
export const TRUST = 200;
/** Merchant League. */
export const LEAGUE = 300;
/** Unfrozen resources in a player's Captives, from War's Demand. */
export const CELLS = 400;

/** The Twisted Passage, as a system. */
export const TWISTED = SYSTEMS;

/** A card or tile that holds resources. The engine's verbs do the moving. */
export type Store = {
  /** Its first slot. A pile's resource `i` is at `at + i`. */
  at: number;
  /** Whose play area it's in. A card's store is its holder's unless this says otherwise. */
  held?(g: Campaign, seat: number): boolean;
  /** Only Rivals take from it (13.3.1). */
  frozen?(g: Campaign, seat: number): boolean;
  /** The types its holder may place here as they get them, any number of them. */
  takes?: readonly Resource[];
  /** Outrage doesn't discard what's here. */
  spared?: true;
  /** Whether its holder may place here what they steal. */
  steals?: true;
  /** The keys a raid pays for one, and the Favors that force one in a Summit. Without it, no raid reaches the store. */
  keys?: number;
  /** Whether an `r` here adds to what its holder has for ambition `a`. */
  counts?(a: Ambition, r: Resource): boolean;
} & (
  | { /** The field of the game that counts them. */ in: "well" | "sympathy" | "arsenal"; /** The one type it holds. */ of: Resource }
  | { /** The field of the game with the pile. */ in: "hoard" | "vault" | "league" | "trust" | "cells"; of?: undefined }
);

/** The ambition a resource's type adds to. */
export const box = (r: Resource): Ambition => (r === "material" || r === "fuel" ? "tycoon" : r === "weapon" ? "warlord" : r === "relic" ? "keeper" : "empath");
/** A store whose resources add to the ambitions of their types. Weapons add to none (6.2.1). */
export const TYPED: Store["counts"] = (a, r) => r !== "weapon" && box(r) === a;
/** A store in the Captives box: its resources add to Tyrant and Tycoon. */
export const CAPTIVE: Store["counts"] = (a) => a === "tyrant" || a === "tycoon";

/** Where a card goes when it's done. "conspire" is Guild Conspiracy's: the Court refills from the discard pile, and the Court deck is shuffled with the card in it. "tuck" is the Radical's. */
export type Goes = "bury" | "discard" | "shuffle" | "scrap" | "conspire" | "tuck";
/** The card's own words that a part of its record carries out, without their markup. A test holds each to the card's text. */
type Quote = { says: string | string[] };
/** A step of a When Secured, for `seat`, who had `loyal` agents on the card. */
export type Secured = Quote & ({ does(g: Campaign, seat: number, card: Court, loyal: number): unknown } | { goes: Goes });
/** A step of a Crisis: `does` for a card in the Court, `holder` for a card in a play area. A Law's holder is the player with initiative. */
export type Crisis = Quote & ({ does(g: Campaign, card: Court): unknown } | { goes: Goes } | { holder(g: Campaign, seat: number): unknown });
/** Something a card's holder cannot do: declare `a`, or tax their Loyal cities in `s`. */
export type Cannot = Quote & ({ declare(g: Campaign, seat: number, a: Ambition): boolean } | { tax(g: Campaign, seat: number, s: number): boolean });
/** A Guild card's Prelude action. */
export type Prelude = Quote & {
  /** Adds its choices to `out`, for Guild card `i` of `seat`'s. */
  offers(g: Campaign, seat: number, card: Court, i: number, out: Choice[]): void;
  does(g: Campaign, seat: number, c: Of<"prelude">): void;
};
/** An action a card adds: its choices for the standard action it's taken as, and what one of them does. */
export type Act = Quote & {
  as: Action;
  /** The kind of choice it adds. */
  kind: Choice["kind"];
  offers(g: Campaign, seat: number, out: Choice[]): unknown;
  does(g: Campaign, seat: number, c: Choice): unknown;
};
/** An `Act` whose `does` takes its own kind of choice. */
export const act = <K extends Choice["kind"]>(x: Quote & { as: Action; kind: K; offers(g: Campaign, seat: number, out: Choice[]): unknown; does(g: Campaign, seat: number, c: Of<K>): unknown }) => x as unknown as Act;
/** What a card changes for every player while it's in the Court. */
export type Sitting = Quote & {
  /** The ambitions a player may declare with any card number. */
  declare?: readonly Ambition[];
  /** The Available marker a declaring player places. */
  marker?: "lowest";
  /** How starports build ships. */
  build?: "damaged";
  /** What taxing a Loyal city costs: a Loyal agent, into the taxer's own Captives. */
  tax?: "agent";
  /** What the Power of ambition `a`'s markers is multiplied by when it scores. */
  scores?(a: Ambition): number;
  /** What infiltrating costs. */
  infiltrate?: "free";
  /** Whether players cannot harm each other in system `s`. */
  calm?(g: Campaign, s: number): boolean;
};
/** A card's rules as one print has them. */
type Print = {
  store?: Store & Quote;
  cannot?: Cannot[];
  /** Null on a print that has none. */
  prelude?: Prelude | null;
  /** When its holder declares an ambition, in box `a`. A Law's holder is every player. */
  declared?: Quote & { does(g: Campaign, seat: number, a: Box): unknown };
  /** After ambition `a` scores, for its holder: `place` is each seat's place, and `before` each seat's Power before it scored. */
  scored?: Quote & { does(g: Campaign, seat: number, a: Ambition, place: number[], before: number[]): unknown };
  /** When Drawn, for the Court's slot `i`. */
  drawn?: Quote & { does(g: Campaign, card: Court, i: number): unknown };
  /** "Scrap this if": whether it leaves the Court now. */
  moot?: Quote & { if(g: Campaign): boolean };
  /** When Secured, a step at a time. */
  secured?: Secured[];
  /** Crisis, a step at a time. */
  crisis?: Crisis[];
  /** While in the Court. */
  court?: Sitting;
  /** When its holder Copies to take the standard action `taken`. */
  copied?: Quote & { does(g: Campaign, seat: number, taken: Action): unknown };
  /** The actions it adds for its holder. A Law adds them for every player. */
  actions?: Act[];
};
/** A card's rules. */
export type Rule = Print & {
  /** Campaign Kit One's print, where its words differ. */
  kit?: Print;
};
/** The same rules for each id a card is printed under. */
export const copies = (ids: string[], rule: Rule): Record<string, Rule> => Object.fromEntries(ids.map((id) => [id, rule]));
export const BURY = { says: "Bury this card.", goes: "bury" } as const;
/** Tax Riots, in both Court decks that have it. */
export const RIOTS: Sitting = {
  says: ["Tyrant scores negative Power for its ambition markers.", "To tax a Loyal city, you must place a Loyal agent in your own Captives."],
  tax: "agent",
  scores: (a) => (a === "tyrant" ? -1 : 1),
};
/** Starport Strikes, in both. */
export const STRIKES: Sitting = { says: "Starports always build damaged ships.", build: "damaged" };
export const DISCARD = { says: "Discard this card.", goes: "discard" } as const;
