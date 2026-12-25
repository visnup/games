// TODO: drop after 2026-12-31. Pages opened before 2026-12-25 still call these.
import { v } from "convex/values";
import { mutation, query } from "./_generated/server.js";
import { say } from "./chats.js";
import { message } from "./schema.js";

export const send = mutation({
  args: {
    id: v.optional(v.id("feedback")),
    text: v.string(),
    rating: message.rating,
    game: v.optional(v.id("games")),
    player: v.optional(v.id("players")),
    pick: v.optional(v.number()),
    url: v.string(),
    from: v.optional(v.string()),
  },
  handler: async (ctx, { game, player, text, pick, rating }) => {
    if (game && player) await say(ctx, { game, player, text, pick, rating });
  },
});

export const replies = query({
  args: { from: v.optional(v.string()), game: v.optional(v.string()), tables: v.optional(v.array(v.string())) },
  handler: () => [],
});
