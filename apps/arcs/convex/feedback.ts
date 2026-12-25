import { v } from "convex/values";
import { internalMutation, mutation, query } from "./_generated/server.js";

/** Saves feedback and returns its id. With `id`, changes what the same browser sent: a rating saves on its click, and any words come later. Words sent after a reply answer it. */
export const send = mutation({
  args: {
    id: v.optional(v.id("feedback")),
    text: v.string(),
    rating: v.optional(v.union(v.literal("up"), v.literal("down"))),
    game: v.optional(v.id("games")),
    player: v.optional(v.id("players")),
    pick: v.optional(v.number()),
    url: v.string(),
    from: v.optional(v.string()),
  },
  handler: async ({ db }, { id, text, rating, game: gameId, player, pick, url, from }) => {
    if (!text.trim() && !rating) return;
    const before = id && (await db.get("feedback", id));
    if (before && before.from !== undefined && before.from === from) {
      const { reply, replied, thread = [] } = before;
      await db.patch("feedback", before._id, {
        text: text.slice(0, 4000),
        ...(reply ? { thread: [...thread, { text: before.text, reply, replied: replied! }], reply: undefined, replied: undefined, seen: undefined } : { rating }),
      });
      return before._id;
    }
    const game = gameId && (await db.get("games", gameId));
    const seat = game?.seats.findIndex((s) => "player" in s && s.player === player);
    return await db.insert("feedback", { text: text.slice(0, 4000), rating, game: gameId, seat: seat !== undefined && seat >= 0 ? seat : undefined, pick, url: url.slice(0, 300), from: from?.slice(0, 64) });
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

/** Answers `id` as the site's owner, whose `k` matches Convex's `SECRET`. The sender sees it until they dismiss it. */
export const reply = mutation({
  args: { id: v.id("feedback"), text: v.string(), k: v.string() },
  handler: async ({ db }, { id, text, k }) => {
    if (!process.env.SECRET || k !== process.env.SECRET) throw new Error("Not allowed");
    await db.patch("feedback", id, { reply: text.trim() || undefined, replied: Date.now(), seen: undefined });
  },
});

/** Replies not yet dismissed: to feedback sent from this browser, and to older feedback, sent before browsers had an id, from `game` or any game at `tables`. */
export const replies = query({
  // `game` is a string: the test pages pass "test"
  args: { from: v.optional(v.string()), game: v.optional(v.string()), tables: v.optional(v.array(v.string())) },
  handler: async ({ db }, { from, game, tables = [] }) => {
    const id = game && db.normalizeId("games", game);
    const games = [
      ...(id ? [id] : []),
      ...(
        await Promise.all(
          tables.slice(0, 20).map((table) =>
            db
              .query("games")
              .withIndex("byTable", (q) => q.eq("table", table))
              .collect(),
          ),
        )
      )
        .flat()
        .map((g) => g._id),
    ];
    const mine = [
      ...(from
        ? await db
            .query("feedback")
            .withIndex("byFrom", (q) => q.eq("from", from))
            .collect()
        : []),
      ...(
        await Promise.all(
          games.map((g) =>
            db
              .query("feedback")
              .withIndex("byGame", (q) => q.eq("game", g))
              .collect(),
          ),
        )
      )
        .flat()
        .filter((f) => f.from === undefined),
    ];
    const open = new Map(mine.filter((f) => f.reply && !f.seen).map((f) => [f._id, { _id: f._id, thread: [...(f.thread ?? []), { text: f.text, reply: f.reply! }] }]));
    return [...open.values()];
  },
});

export const dismiss = mutation({
  args: { id: v.id("feedback") },
  handler: ({ db }, { id }) => db.patch("feedback", id, { seen: Date.now() }),
});

// TODO: drop once it has run on production. Moves an answer saved as its own feedback, `answer`, onto the feedback it answers.
export const join = internalMutation({
  args: { id: v.id("feedback"), answer: v.id("feedback") },
  handler: async ({ db }, { id, answer }) => {
    const [f, a] = [(await db.get("feedback", id))!, (await db.get("feedback", answer))!];
    if (!f.reply || f.from !== a.from) throw new Error("Not an answer to that reply");
    await db.patch("feedback", id, { text: a.text, thread: [...(f.thread ?? []), { text: f.text, reply: f.reply, replied: f.replied! }], reply: a.reply, replied: a.replied, seen: a.seen });
    await db.delete("feedback", answer);
  },
});
