import { useConvex, useMutation } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { api } from "../../convex/_generated/api";
import { tick } from "./active";

type Player = FunctionReturnType<typeof api.players.join>;
type Seat = { joined: Promise<Player>; player?: Player };

/** The seats taken from the home page, by table, until `Game` picks them up. */
export const opening = new Map<string, Seat>();

/** Takes a seat at the new table `to`, with the settings of `from`, and loads its lobby so the page can draw it at once. */
export function useOpen() {
  const convex = useConvex();
  const join = useMutation(api.players.join);
  const copy = useMutation(api.lobbies.copy);
  return async (to: string, from?: string) => {
    convex.prewarmQuery({ query: api.games.get, args: { table: to } });
    convex.prewarmQuery({ query: api.lobbies.get, args: { table: to } });
    convex.prewarmQuery({ query: api.players.around, args: { table: to, now: tick() } });
    if (from) void copy({ from, to });
    const seat: Seat = { joined: join({ table: to }) };
    opening.set(to, seat);
    // a slow connection shows "Joining…" after a second
    await Promise.race([seat.joined.then((p) => (seat.player = p)), new Promise((r) => setTimeout(r, 1000))]);
  };
}
