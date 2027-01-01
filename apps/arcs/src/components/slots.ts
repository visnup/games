import { type Choice, type Game } from "../game.ts";
import type { Resource } from "../map.ts";
import { Campaign } from "../campaign.ts";

/** A resource, or a Golem by its number in `game.golems`, and the slot it's in. `id` stays with it as it moves. */
export type Chip = { id: number; what: Resource | number; slot: number };

/** The slots `seat` can use, in board order. */
export const usable = (game: Game, seat: number) => game.spots(game.players[seat]).toSorted((a, b) => a - b);

/** What `seat` holds, to start arranging from. */
export function held(game: Game, seat: number): Chip[] {
  const golems = game instanceof Campaign ? game.golems.flatMap((g, k) => (g.seat === seat && g.slot !== null ? [{ what: k, slot: g.slot }] : [])) : [];
  const resources = game.players[seat].slots.flatMap((what, slot) => (what ? [{ what, slot }] : []));
  return [...resources, ...golems].map((c, id) => ({ id, ...c }));
}

/** `chips` with chip `id` in slot `to`. Whatever is there shifts toward the gap it left, as far as the first empty slot. */
export function shift(chips: Chip[], slots: number[], id: number, to: number) {
  const from = slots.indexOf(chips.find((c) => c.id === id)!.slot);
  const out = chips.map((c) => (c.id === id ? { ...c, slot: to } : { ...c }));
  let i = slots.indexOf(to);
  const step = Math.sign(from - i);
  for (let c = out.find((c) => c.slot === to && c.id !== id); c && i !== from;) {
    i += step;
    const next = out.find((x) => x.slot === slots[i] && x.id !== id);
    c.slot = slots[i];
    c = next;
  }
  return out;
}

/** `chips` with chip `id` and whatever is in slot `to` trading places. */
export function swap(chips: Chip[], id: number, to: number) {
  const from = chips.find((c) => c.id === id)!.slot;
  return chips.map((c) => (c.id === id ? { ...c, slot: to } : c.slot === to ? { ...c, slot: from } : c));
}

/** `game` with `chips` where `seat` has them. */
export function laid(game: Game, seat: number, chips: Chip[]) {
  const g = game.clone();
  const p = g.players[seat];
  p.slots = p.slots.map((_, i) => (chips.find((c) => c.slot === i && typeof c.what === "string")?.what as Resource | undefined) ?? null);
  if (g instanceof Campaign) for (const c of chips) if (typeof c.what === "number") g.golems[c.what].slot = c.slot;
  return g;
}

/** The option that puts `chips` where they are. */
export const matching = (options: Choice[], chips: Chip[]) =>
  options.findIndex((c) => {
    if (c.kind !== "arrange") return false;
    const golems = c.golems?.slice() ?? [];
    return chips.toSorted((a, b) => a.id - b.id).every((x) => (typeof x.what === "string" ? c.slots[x.slot] === x.what : golems.shift() === x.slot));
  });
