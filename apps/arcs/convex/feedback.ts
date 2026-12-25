import { v } from "convex/values";
import type { Doc } from "./_generated/dataModel.js";
import { internalMutation, internalQuery, mutation, query, type QueryCtx } from "./_generated/server.js";
import { owner } from "./owner.js";

/** When either side last said something. */
const at = (f: Doc<"feedback">) => Math.max(f._creationTime, f.sent ?? 0, f.replied ?? 0);

/** `f`'s thread, with its newest words and their reply moved to the end. */
const threaded = ({ thread = [], text, sent, reply, replied }: Doc<"feedback">) => [...thread, { text, sent, reply: reply!, replied: replied! }];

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
      await db.patch("feedback", before._id, {
        text: text.slice(0, 4000),
        ...(pick !== undefined && gameId === before.game && { pick }),
        ...(before.reply ? { thread: threaded(before), sent: Date.now(), reply: undefined, replied: undefined, seen: undefined } : { rating }),
      });
      return before._id;
    }
    const game = gameId && (await db.get("games", gameId));
    const seat = game?.seats.findIndex((s) => "player" in s && s.player === player);
    return await db.insert("feedback", { text: text.slice(0, 4000), rating, game: gameId, seat: seat !== undefined && seat >= 0 ? seat : undefined, pick, url: url.slice(0, 300), from: from?.slice(0, 64) });
  },
});

/** The newest feedback, each with its sender's name, its device and a link to its game at the pick: `/<table>/<n>?at=<pick>`. */
const newest = async ({ db }: QueryCtx) =>
  Promise.all(
    (await db.query("feedback").order("desc").take(200)).map(async (f) => {
      const g = f.game && (await db.get("games", f.game));
      if (!g) return { ...f, at: at(f), name: undefined, link: undefined, device: undefined };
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
      const s = f.seat === undefined ? undefined : g.seats[f.seat];
      return { ...f, at: at(f), name: s && "name" in s ? s.name : undefined, link: `/${g.table}/${n}${f.pick === undefined ? "" : `?at=${f.pick}`}`, device: device ?? undefined };
    }),
  );

/** `newest`, for the site's owner. */
export const list = query({
  args: { k: v.string() },
  handler: (ctx, { k }) => {
    owner(k);
    return newest(ctx);
  },
});

/** `newest`, for `scripts/feedback.ts`. */
export const all = internalQuery({ args: {}, handler: newest });

/** Answers `id` as the site's owner, whose `k` matches Convex's `SECRET`. The sender sees it until they dismiss it. A second reply follows the first, or replaces it with `edit`. */
export const reply = mutation({
  args: { id: v.id("feedback"), text: v.string(), edit: v.optional(v.boolean()), k: v.string() },
  handler: async ({ db }, { id, text, edit, k }) => {
    owner(k);
    const f = (await db.get("feedback", id))!;
    if (f.reply && !edit) await db.patch("feedback", id, { text: "", sent: undefined, thread: threaded(f) });
    await db.patch("feedback", id, { reply: text.trim() || undefined, replied: Date.now(), seen: undefined });
  },
});

/** What browser `from` sent in words, the latest said last, each with its replies. `unread` until they dismiss the newest. */
export const mine = query({
  args: { from: v.string() },
  handler: async ({ db }, { from }) =>
    (
      await db
        .query("feedback")
        .withIndex("byFrom", (q) => q.eq("from", from))
        .collect()
    )
      .filter((f) => f.text || f.reply)
      .sort((a, b) => at(a) - at(b))
      .map(({ _id, game, text, reply, seen, thread = [] }) => ({ _id, game, unread: !!reply && !seen, thread: [...thread, { text, reply }] })),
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
    await db.patch("feedback", id, { text: a.text, sent: a._creationTime, thread: threaded(f), reply: a.reply, replied: a.replied, seen: a.seen });
    await db.delete("feedback", answer);
  },
});

// TODO: drop after 2026-12-31. Pages opened before 2026-12-25 still subscribe to this.
export const replies = query({
  args: { from: v.optional(v.string()), game: v.optional(v.string()), tables: v.optional(v.array(v.string())) },
  handler: () => [],
});
