import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";
import { playersTable } from "kit/players.ts";

/** A bot's kind: medium (the default player) or hard (the learned one with search, `src/search.ts`). */
export const bot = v.union(v.literal("default"), v.literal("hard"));

export default defineSchema({
  players: playersTable,
  games: defineTable({
    table: v.string(),
    seed: v.number(),
    seats: v.array(v.union(v.object({ player: v.id("players") }), v.object({ bot: bot }))),
    leaders: v.optional(v.boolean()),
    split: v.optional(v.boolean()),
    campaign: v.optional(v.boolean()),
    winner: v.optional(v.union(v.number(), v.null())),
    /** A person's seat whose turn ran out of actions. The game waits for them to confirm, so they can still undo. */
    held: v.optional(v.number()),
    /** When the last pick came in. */
    last: v.optional(v.number()),
  })
    .index("byTable", ["table"])
    .index("byLast", ["last"]),
  decisions: defineTable({
    game: v.id("games"),
    n: v.number(),
    choice: v.number(),
    bot: v.boolean(),
  }).index("byGame", ["game", "n"]),
  /** Each distinct error, from a browser, Next's server or a bot, with how often it came up. */
  errors: defineTable({
    where: v.union(v.literal("client"), v.literal("server"), v.literal("bot")),
    message: v.string(),
    stack: v.optional(v.string()),
    url: v.optional(v.string()),
    game: v.optional(v.id("games")),
    count: v.number(),
    last: v.number(),
  }).index("byMessage", ["where", "message", "game"]),
});
