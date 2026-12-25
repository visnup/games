import { v } from "convex/values";
import { internal } from "./_generated/api.js";
import { internalMutation } from "./_generated/server.js";
import { bot } from "./schema.js";

/** Starts a game at `table` already played through `picks`, with the table's last arrivals in the first seats, one unless `people` says. The game waits on seat `held` to end its turn. For `Game.spec.ts`. */
export const start = internalMutation({
  args: { table: v.string(), seed: v.number(), picks: v.array(v.number()), bots: v.array(bot), campaign: v.optional(v.boolean()), people: v.optional(v.number()), held: v.optional(v.number()) },
  handler: async ({ db, scheduler }, { table, seed, picks, bots, campaign, people = 1, held }) => {
    const players = (
      await db
        .query("players")
        .withIndex("byLastSeen", (q) => q.eq("table", table))
        .collect()
    )
      .sort((a, b) => b._creationTime - a._creationTime)
      .slice(0, people);
    const game = await db.insert("games", { table, seed, campaign, held, seats: [...players.map((p) => ({ player: p._id })), ...bots.map((bot) => ({ bot }))] });
    await db.insert("logs", { game, picks, bots: picks.map(() => false) });
    await scheduler.runAfter(0, internal.bots.play, { game, n: picks.length });
  },
});

/** Replies to the feedback that says `text`, and returns its id. For `Game.spec.ts`. */
export const reply = internalMutation({
  args: { text: v.string(), reply: v.string() },
  handler: async ({ db }, { text, reply }) => {
    const f = (await db.query("feedback").order("desc").take(20)).find((f) => f.text === text)!;
    await db.patch("feedback", f._id, { reply, replied: Date.now() });
    return f._id;
  },
});
