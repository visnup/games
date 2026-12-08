import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

/** A bot's kind: easy or medium (the default player). Games from before 2026-12-08 have hard bots, which now play as Medium. */
export const bot = v.union(v.literal("easy"), v.literal("default"), v.literal("hard"));
export const mode = v.union(v.literal("simple"), v.literal("spicy"));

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
    mode,
    seats: v.array(v.union(v.object({ player: v.id("players") }), v.object({ bot: bot }))),
    winner: v.optional(v.union(v.number(), v.null())),
  }).index("byTable", ["table"]),
  decisions: defineTable({
    game: v.id("games"),
    n: v.number(),
    choice: v.number(),
    bot: v.boolean(),
  }).index("byGame", ["game", "n"]),
});
