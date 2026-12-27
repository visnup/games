import type { Game } from "../game.ts";
import type { Move } from "./moving.ts";

/** What a pick did to one spot on the map: a building's slot, or a seat's ships in a system. */
export type Change = { at: string; what: "gain" | "hit" | "loss"; seat: number; piece: "ship" | "city" | "starport"; damaged: boolean };
export const slotAt = (system: number, slot: number) => `slot ${system} ${slot}`;
export const fleetIn = (system: number, seat: number) => `fleet ${system} ${seat}`;

/** More than this at once is a setup or a cleanup, which nobody follows piece by piece. */
const MOST = 8;

/** What changed on the map from `before` to `after`, leaving out the ships that `move` carried. */
export function changes(before: Game, after: Game, move: Move | null): Change[] {
  const out: Change[] = [];
  if (before.fresh.length !== after.fresh.length) return out;
  for (let s = 0; s < after.fresh.length; s++) {
    for (let i = 0; i < Math.max(before.buildings[s].length, after.buildings[s].length); i++) {
      const [a, b] = [before.buildings[s][i], after.buildings[s][i]];
      const add = (what: Change["what"], x: NonNullable<typeof a>) => out.push({ at: slotAt(s, i), what, seat: x.owner, piece: x.kind, damaged: x.damaged });
      if (a && (!b || a.owner !== b.owner || a.kind !== b.kind)) add("loss", a);
      if (b && (!a || a.owner !== b.owner || a.kind !== b.kind || (a.damaged && !b.damaged))) add("gain", b);
      else if (a && b && !a.damaged && b.damaged) add("hit", b);
    }
    for (let seat = 0; seat < after.fresh[s].length; seat++) {
      const carried = move?.fleets.find((f) => f.seat === seat);
      const sign = !carried ? 0 : s === move!.from ? -1 : s === move!.to ? 1 : 0;
      const fresh = after.fresh[s][seat] - before.fresh[s][seat] - sign * (carried?.fresh ?? 0);
      const damaged = after.damaged[s][seat] - before.damaged[s][seat] - sign * (carried?.damaged ?? 0);
      if (!fresh && !damaged) continue;
      const total = fresh + damaged;
      out.push({ at: fleetIn(s, seat), what: total > 0 || (!total && fresh > 0) ? "gain" : total < 0 ? "loss" : "hit", seat, piece: "ship", damaged: total < 0 && damaged < 0 });
    }
  }
  return out.length > MOST ? [] : out;
}
