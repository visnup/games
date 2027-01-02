import { ConvexError, v } from "convex/values";
import { mutation, query } from "./_generated/server.js";
import { line } from "./schema.js";
import { seatOf } from "./tables.js";

/** What's been said over trades in one of `game`'s Summits. */
export const get = query({
  args: { game: v.id("games"), summit: v.string() },
  handler: ({ db }, { game, summit }) =>
    db
      .query("haggles")
      .withIndex("bySummit", (q) => q.eq("game", game).eq("summit", summit))
      .collect(),
});

/** Adds a line between seats `from` and `to`, unless another came in since the `at` its speaker saw. The page of a bot's Rival works out what the bot says. */
export const say = mutation({
  args: { game: v.id("games"), player: v.id("players"), summit: v.string(), from: v.number(), to: v.number(), at: v.number(), line: v.object(line) },
  handler: async ({ db }, { game: id, player, summit, from, to, at, line }) => {
    const game = (await db.get("games", id))!;
    const seat = seatOf(game, player);
    const other = game.seats[to];
    if (from === to || !other || ![from, to].includes(seat) || (line.seat !== seat && !(line.seat === to && "bot" in other))) throw new ConvexError("not your trade");
    if (JSON.stringify(line).length > 5000) throw new ConvexError("too long");
    const had = await db
      .query("haggles")
      .withIndex("bySummit", (q) => q.eq("game", id).eq("summit", summit).eq("from", from).eq("to", to))
      .unique();
    if ((had?.lines.length ?? 0) !== at || at >= 200) return;
    if (had) await db.patch("haggles", had._id, { lines: [...had.lines, line] });
    else await db.insert("haggles", { game: id, summit, from, to, lines: [line] });
  },
});
