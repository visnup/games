import { v } from "convex/values";
import { internal } from "./_generated/api.js";
import { internalMutation } from "./_generated/server.js";
import { bot } from "./schema.js";

/** Starts a game at `table` already played through `picks`, with the table's last arrival in seat 0. For `Game.spec.ts`. */
export const start = internalMutation({
  args: { table: v.string(), seed: v.number(), picks: v.array(v.number()), bots: v.array(bot), campaign: v.optional(v.boolean()) },
  handler: async ({ db, scheduler }, { table, seed, picks, bots, campaign }) => {
    const player = await db
      .query("players")
      .withIndex("byLastSeen", (q) => q.eq("table", table))
      .order("desc")
      .first();
    const game = await db.insert("games", { table, seed, campaign, seats: [{ player: player!._id }, ...bots.map((bot) => ({ bot }))] });
    await db.insert("logs", { game, picks, bots: picks.map(() => false) });
    await scheduler.runAfter(0, internal.games.bots, { game, n: picks.length });
  },
});
