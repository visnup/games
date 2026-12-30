import type { Campaign } from "../campaign.ts";
import type { Court } from "../court.ts";
import type { Resource } from "../map.ts";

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
} & (
  | { /** The field of the game that counts them. */ in: "well" | "sympathy" | "arsenal"; /** The one type it holds. */ of: Resource }
  | { /** The field of the game with the pile. */ in: "hoard" | "vault" | "league" | "trust" | "cells"; of?: undefined }
);

/** A card's rules. */
export type Rule = {
  store?: Store;
  /** When Secured, by `seat`, who had `loyal` agents on it. It says where the card goes. */
  secured?(g: Campaign, seat: number, card: Court, loyal: number): void;
  /** Crisis, while the card is in the Court. */
  crisis?(g: Campaign, card: Court): void;
};
/** The same rules for each id a card is printed under. */
export const copies = (ids: string[], rule: Rule): Record<string, Rule> => Object.fromEntries(ids.map((id) => [id, rule]));
/** A card with two printings: the campaign's, and Campaign Kit One's. */
export const prints = (campaign: Rule, kit: Rule): Rule => ({
  secured: (g, ...rest) => (g.kit ? kit : campaign).secured!(g, ...rest),
  crisis: (g, ...rest) => (g.kit ? kit : campaign).crisis!(g, ...rest),
});
