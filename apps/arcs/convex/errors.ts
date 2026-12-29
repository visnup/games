import { type ObjectType, v } from "convex/values";
import { internalMutation, internalQuery, mutation, type MutationCtx, query, type QueryCtx } from "./_generated/server.js";
import { numberOf } from "./tables.js";
import { owner } from "./owner.js";

const error = {
  message: v.string(),
  stack: v.optional(v.string()),
  url: v.optional(v.string()),
  game: v.optional(v.id("games")),
  agent: v.optional(v.string()),
  /** When the reporting page or server was built. Bots run the deployed code, so theirs is now. */
  built: v.optional(v.number()),
};
const clip = (s: string | undefined, n: number) => s?.slice(0, n);

/** Counts a repeat of an error, or saves a new one. */
async function add({ db }: MutationCtx, where: "client" | "server" | "bot", e: ObjectType<typeof error>) {
  const message = clip(e.message, 500)!;
  const seen = await db
    .query("errors")
    .withIndex("byMessage", (q) => q.eq("where", where).eq("message", message).eq("game", e.game))
    .first();
  // a page left open on a build from before the fix doesn't reopen it
  const again = seen?.resolved !== undefined && (e.built ?? Date.now()) > seen.resolved;
  if (seen) return await db.patch("errors", seen._id, { count: seen.count + 1, last: Date.now(), ...(e.agent && { agent: clip(e.agent, 300) }), ...(again && { resolved: undefined, reopened: Date.now() }) });
  await db.insert("errors", { where, message, stack: clip(e.stack, 4000), url: clip(e.url, 300), game: e.game, agent: clip(e.agent, 300), count: 1, last: Date.now() });
}

export const report = mutation({
  args: { where: v.union(v.literal("client"), v.literal("server")), ...error },
  handler: (ctx, { where, ...e }) => add(ctx, where, e),
});

export const bot = internalMutation({ args: error, handler: (ctx, e) => add(ctx, "bot", e) });

/** Marks errors `ids` fixed, or open again, as the site's owner. */
export const resolve = mutation({
  args: { ids: v.array(v.id("errors")), fixed: v.boolean(), key: v.string() },
  handler: async (ctx, { ids, fixed, key }) => {
    await owner(ctx, key);
    for (const id of ids) await ctx.db.patch("errors", id, { resolved: fixed ? Date.now() : undefined, reopened: undefined });
  },
});

/** The newest errors, each with a link to its game: `/<table>/<n>`. */
const newest = async ({ db }: QueryCtx) =>
  Promise.all(
    (await db.query("errors").order("desc").take(200))
      .sort((a, b) => b.last - a.last)
      .map(async (e) => {
        const g = e.game && (await db.get("games", e.game));
        if (!g) return { ...e, link: undefined };
        const n = await numberOf(db, g);
        return { ...e, link: `/${g.table}/${n}` };
      }),
  );

/** `newest`, for the site's owner. */
export const list = query({
  args: { key: v.string() },
  handler: async (ctx, { key }) => {
    await owner(ctx, key);
    return newest(ctx);
  },
});

/** `newest`, for `scripts/errors.ts`. */
export const all = internalQuery({ args: {}, handler: newest });
