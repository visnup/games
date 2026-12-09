import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";
import { playersTable } from "kit/players.ts";

/** A bot's kind: easy (face up only, `src/strategies.ts`), medium (the default player), or hard (`src/hard.ts`). */
export const bot = v.union(v.literal("face up"), v.literal("default"), v.literal("learned"));

export default defineSchema({
  players: playersTable,
  games: defineTable({
    table: v.string(),
    seed: v.number(),
    seats: v.array(v.union(v.object({ player: v.id("players") }), v.object({ bot: bot }))),
    winners: v.optional(v.array(v.number())),
  }).index("byTable", ["table"]),
  decisions: defineTable({
    game: v.id("games"),
    n: v.number(),
    choice: v.any(),
    bot: v.boolean(),
  }).index("byGame", ["game", "n"]),
});
