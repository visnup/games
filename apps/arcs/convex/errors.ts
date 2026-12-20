import { v, type Infer } from "convex/values";
import { internalMutation, mutation, query, type MutationCtx } from "./_generated/server.js";

const error = {
  message: v.string(),
  stack: v.optional(v.string()),
  url: v.optional(v.string()),
  game: v.optional(v.id("games")),
};
const shape = v.object(error);
const clip = (s: string | undefined, n: number) => s?.slice(0, n);

/** Counts a repeat of an error, or saves a new one. */
async function add({ db }: MutationCtx, where: "client" | "server" | "bot", e: Infer<typeof shape>) {
  const message = clip(e.message, 500)!;
  const seen = await db
    .query("errors")
    .withIndex("byMessage", (q) => q.eq("where", where).eq("message", message).eq("game", e.game))
    .first();
  if (seen) return await db.patch("errors", seen._id, { count: seen.count + 1, last: Date.now() });
  await db.insert("errors", { where, message, stack: clip(e.stack, 4000), url: clip(e.url, 300), game: e.game, count: 1, last: Date.now() });
}

export const report = mutation({
  args: { where: v.union(v.literal("client"), v.literal("server")), ...error },
  handler: (ctx, { where, ...e }) => add(ctx, where, e),
});

export const bot = internalMutation({ args: error, handler: (ctx, e) => add(ctx, "bot", e) });

/** The newest errors, each with a link to its game: `/<table>/<n>`. */
export const list = query({
  args: {},
  handler: async ({ db }) =>
    Promise.all(
      (await db.query("errors").order("desc").take(200))
        .sort((a, b) => b.last - a.last)
        .map(async (e) => {
          const g = e.game && (await db.get("games", e.game));
          if (!g) return { ...e, link: undefined };
          const n = (
            await db
              .query("games")
              .withIndex("byTable", (q) => q.eq("table", g.table).lte("_creationTime", g._creationTime))
              .collect()
          ).length;
          return { ...e, link: `/${g.table}/${n}` };
        }),
    ),
});
