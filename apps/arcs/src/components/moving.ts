import { Campaign } from "../campaign.ts";
import type { Choice, Game } from "../game.ts";

/** A seat's ships on the move. Its Flagship counts among the fresh ones. */
export type Fleet = { seat: number; fresh: number; damaged: number; flagship: boolean };
export type Move = { from: number; to: number; fleets: Fleet[] };

/** The ships `seat`'s pick moves in `game`, before it's made, or null if it moves none. */
export function moving(game: Game, seat: number, c: Choice): Move | null {
  const slip = c.kind === "slipstream" && game instanceof Campaign ? game.flagship[seat] : null;
  if (c.kind !== "move" && !(c.kind === "slipstream" && slip)) return null;
  const fleet = (seat: number, [fresh, damaged, flagship]: readonly [number, number, boolean?]) => ({ seat, fresh, damaged, flagship: !!flagship });
  return {
    from: c.kind === "move" ? c.from : slip!.system,
    to: c.to,
    fleets: [fleet(seat, [c.fresh, c.damaged, c.flagship]), ...(c.imperial ? [fleet(game.n, c.imperial)] : []), ...(c.judged && game instanceof Campaign ? [fleet(game.judge(seat), c.judged)] : [])].filter(
      (f) => f.fresh || f.damaged,
    ),
  };
}
