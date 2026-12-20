import { v } from "convex/values";
import { mutation, query } from "./_generated/server.js";

export const send = mutation({
  args: {
    text: v.string(),
    rating: v.optional(v.union(v.literal("up"), v.literal("down"))),
    game: v.optional(v.id("games")),
    player: v.optional(v.id("players")),
    pick: v.optional(v.number()),
    url: v.string(),
  },
  handler: async ({ db }, { text, rating, game: id, player, pick, url }) => {
    if (!text.trim() && !rating) return;
    const game = id && (await db.get("games", id));
    const seat = game?.seats.findIndex((s) => "player" in s && s.player === player);
    await db.insert("feedback", { text: text.slice(0, 4000), rating, game: id, seat: seat !== undefined && seat >= 0 ? seat : undefined, pick, url: url.slice(0, 300) });
  },
});

/** The newest feedback, each with its device and a link to its game at the pick: `/<table>/<n>?at=<pick>`. */
export const list = query({
  args: {},
  handler: async ({ db }) =>
    Promise.all(
      (await db.query("feedback").order("desc").take(200)).map(async (f) => {
        const g = f.game && (await db.get("games", f.game));
        if (!g) return { ...f, link: undefined, device: undefined };
        const n = (
          await db
            .query("games")
            .withIndex("byTable", (q) => q.eq("table", g.table).lte("_creationTime", g._creationTime))
            .collect()
        ).length;
        const device =
          f.seat === undefined
            ? undefined
            : await db
                .query("devices")
                .withIndex("byGame", (q) => q.eq("game", g._id).eq("seat", f.seat!))
                .unique();
        return { ...f, link: `/${g.table}/${n}${f.pick === undefined ? "" : `?at=${f.pick}`}`, device: device ?? undefined };
      }),
    ),
});
