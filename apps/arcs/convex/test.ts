import { v } from "convex/values";
import { ENGINE } from "../src/stretches.ts";
import { internal } from "./_generated/api.js";
import { internalMutation } from "./_generated/server.js";
import { lobbyOf } from "./lobbies.js";
import { bot, options } from "./schema.js";

/** Starts a game at `table` already played through `picks`, with the table's last arrivals in the first seats, one unless `people` says. The game waits on seat `held` to end its turn. `engine` made the picks, or else today's. For `Game.spec.ts`. */
export const start = internalMutation({
  args: {
    table: v.string(),
    seed: v.number(),
    picks: v.array(v.number()),
    bots: v.array(bot),
    campaign: v.optional(v.boolean()),
    people: v.optional(v.number()),
    held: v.optional(v.number()),
    engine: v.optional(v.string()),
    undo: options.undo,
  },
  handler: async ({ db, scheduler }, { table, seed, picks, bots, campaign, people = 1, held, engine = ENGINE, undo }) => {
    const players = (
      await db
        .query("players")
        .withIndex("byLastSeen", (q) => q.eq("table", table))
        .collect()
    )
      .sort((a, b) => b._creationTime - a._creationTime)
      .slice(0, people);
    const game = await db.insert("games", { table, seed, campaign, held, undo, seats: [...players.map((p) => ({ player: p._id })), ...bots.map((bot) => ({ bot }))] });
    await db.insert("logs", { game, picks, bots: picks.map(() => false), engines: [{ engine, from: 0 }] });
    await scheduler.runAfter(0, internal.bots.play, { game, n: picks.length });
  },
});

/** Ends `table`'s countdown now. For `Game.spec.ts`. */
export const hurry = internalMutation({
  args: { table: v.string() },
  handler: async ({ db, scheduler }, { table }) => {
    await db.patch("lobbies", (await lobbyOf(db, table))!._id, { starts: Date.now() });
    await scheduler.runAfter(0, internal.games.launch, { table });
  },
});

/** Replies in the chat where someone said `text`. For `Game.spec.ts`. */
export const reply = internalMutation({
  args: { text: v.string(), reply: v.string() },
  handler: async ({ db }, { text, reply }) => {
    const c = (await db.query("chats").order("desc").take(20)).find((c) => c.messages.some((m) => m.text === text))!;
    await db.patch("chats", c._id, { messages: [...c.messages, { text: reply, at: Date.now() }] });
  },
});

const PREFIX = "smoke-test-";

/** Deletes everything at the tables `scripts/smoke.ts` made, and returns how many games that was. */
export const clear = internalMutation({
  args: {},
  handler: async ({ db }) => {
    const end = PREFIX.slice(0, -1) + ".";
    const games = await db
      .query("games")
      .withIndex("byTable", (q) => q.gte("table", PREFIX).lt("table", end))
      .collect();
    for (const { _id: game } of games) {
      for (const table of ["logs", "devices", "reviews", "chats"] as const) {
        const rows = await db
          .query(table)
          .withIndex("byGame", (q) => q.eq("game", game))
          .collect();
        for (const { _id } of rows) await db.delete(table, _id);
      }
      const haggles = await db
        .query("haggles")
        .withIndex("bySummit", (q) => q.eq("game", game))
        .collect();
      for (const { _id } of haggles) await db.delete("haggles", _id);
      await db.delete("games", game);
    }
    const lobbies = await db
      .query("lobbies")
      .withIndex("byTable", (q) => q.gte("table", PREFIX).lt("table", end))
      .collect();
    for (const { _id } of lobbies) await db.delete("lobbies", _id);
    const players = await db
      .query("players")
      .withIndex("byLastSeen", (q) => q.gte("table", PREFIX).lt("table", end))
      .collect();
    for (const { _id } of players) await db.delete("players", _id);
    for (const { _id, tables } of await db.query("accounts").collect()) if (tables.length && tables.every((t) => t.table.startsWith(PREFIX))) await db.delete("accounts", _id);
    return games.length;
  },
});
