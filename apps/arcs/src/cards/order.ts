import { ROGUES } from "../fates.ts";
import { HERALD_EDICTS } from "../halls.ts";

/**
 * The order the engine asks cards in when several act at one moment. Rule 22.1.2 lets the player taking their turn choose that order. The engine never asks them, and takes this one.
 * A card this doesn't name comes after the ones it does, in its place in `records(seat)`. Cards in one array keep that place among themselves.
 * A declared ambition and a battle's end stack their tasks: the card asked last goes first.
 */
const ORDER: (string | string[])[] = [
  // before the attacker collects dice
  "L15",
  "L12",
  // a battle's end
  "LEAD16",
  "LEAD01",
  "L07",
  // an attacker's rerolls
  "L19",
  "L14",
  "F107",
  "BC13",
  "LEAD11",
  // a declared ambition, then Crises: Merchant League's discards change which Monopoly has the fewest
  "BC17",
  "RA04",
  "RA21",
  "F617",
  "F214",
  "F202",
  "F302",
  ["F417", "F418", "F419", "F420", "F421"],
  "F504",
  "F802",
  "F503",
  "F513",
  "F319",
  ROGUES,
  "CO03",
  "SP03",
  "F1602",
  // Edicts of one printed number
  "F215",
  "F226",
  ...HERALD_EDICTS,
  "RA19",
];
const RANK = new Map(ORDER.flatMap((x, i) => [x].flat().map((id): [string, number] => [id, i])));
/** `cards` in the order one moment asks them, each with its id first. */
export const ordered = <T extends readonly [string, ...unknown[]]>(cards: Iterable<T>): T[] => [...cards].sort(([x], [y]) => (RANK.get(x) ?? ORDER.length) - (RANK.get(y) ?? ORDER.length));
