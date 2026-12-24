import { ConvexError, v } from "convex/values";
import { mutation, query } from "./_generated/server.js";

/** What someone's browser worked out about a finished game: everyone's lines, or `seat`'s marks. Null until one has. */
export const get = query({
  args: { game: v.id("games"), seat: v.optional(v.number()) },
  handler: async ({ db }, { game, seat }) => {
    const r = await db
      .query("reviews")
      .withIndex("byGame", (q) => q.eq("game", game).eq("seat", seat))
      .unique();
    return r && { version: r.version, rows: r.rows };
  },
});

/** Keeps the first results for a finished game, until another version works them out again. */
export const save = mutation({
  args: { game: v.id("games"), seat: v.optional(v.number()), version: v.string(), rows: v.string() },
  handler: async ({ db }, { game: id, seat, version, rows }) => {
    const game = await db.get("games", id);
    if (!game || game.winner === undefined || game.campaign) throw new ConvexError("no review for that game");
    if (seat !== undefined && !game.seats[seat]) throw new ConvexError("no such seat");
    if (version.length > 500 || rows.length > 3e5) throw new ConvexError("too long");
    const parsed: unknown = JSON.parse(rows);
    if (!Array.isArray(parsed) || !parsed.every((r) => typeof r?.n === "number" && typeof r.chapter === "number")) throw new ConvexError("not a review");
    const had = await db
      .query("reviews")
      .withIndex("byGame", (q) => q.eq("game", id).eq("seat", seat))
      .unique();
    if (!had) await db.insert("reviews", { game: id, seat, version, rows });
    else if (had.version !== version) await db.patch("reviews", had._id, { version, rows });
  },
});
