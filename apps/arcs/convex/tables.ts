import type { Doc, Id } from "./_generated/dataModel.js";
import type { QueryCtx } from "./_generated/server.js";

/** `player`'s seat in `game`, or -1. */
export const seatOf = (game: Doc<"games">, player: Id<"players">) => game.seats.findIndex((s) => "player" in s && s.player === player);

/** Which game at its table `game` is, from 1, for its link. */
export const numberOf = async (db: QueryCtx["db"], { table, _creationTime }: Doc<"games">) =>
  (
    await db
      .query("games")
      .withIndex("byTable", (q) => q.eq("table", table).lte("_creationTime", _creationTime))
      .collect()
  ).length;
