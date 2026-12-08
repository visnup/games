import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

/** A bot's kind: medium (the default player) or hard (the learned one with search, `src/search.ts`). */
export const bot = v.union(v.literal("default"), v.literal("hard"));

export default defineSchema({
  players: defineTable({
    table: v.string(),
    seat: v.number(),
    lastSeen: v.number(),
    name: v.optional(v.string()),
  }).index("byLastSeen", ["table", "lastSeen"]),
  games: defineTable({
    table: v.string(),
    seed: v.number(),
    seats: v.array(v.union(v.object({ player: v.id("players") }), v.object({ bot: bot }))),
    leaders: v.optional(v.boolean()),
    campaign: v.optional(v.boolean()),
    winner: v.optional(v.union(v.number(), v.null())),
  }).index("byTable", ["table"]),
  decisions: defineTable({
    game: v.id("games"),
    n: v.number(),
    choice: v.number(),
    bot: v.boolean(),
  }).index("byGame", ["game", "n"]),
});
