import { v } from "convex/values";
import { players } from "kit/players.ts";
import { mutation } from "./_generated/server.js";

export const { join, ping, active } = players(5);

/** Names `id`, and their seat in their table's latest game. */
export const rename = mutation({
  args: { id: v.id("players"), name: v.string() },
  handler: async ({ db }, { id, name: given }) => {
    const player = await db.get("players", id);
    if (!player) return;
    const name = given.trim().slice(0, 24) || undefined;
    await db.patch("players", id, { name });
    const game = await db
      .query("games")
      .withIndex("byTable", (q) => q.eq("table", player.table))
      .order("desc")
      .first();
    if (game?.seats.some((s) => "player" in s && s.player === id && s.name !== name)) await db.patch("games", game._id, { seats: game.seats.map((s) => ("player" in s && s.player === id ? { ...s, name } : s)) });
  },
});
