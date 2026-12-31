import { type ObjectType, v } from "convex/values";
import type { Id } from "./_generated/dataModel.js";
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

/** Counts a repeat of an error and keeps its latest details, or saves a new one. */
async function add({ db }: MutationCtx, where: "client" | "server" | "bot", e: ObjectType<typeof error>) {
  const message = clip(e.message, 500)!;
  const latest = Object.fromEntries(Object.entries({ stack: clip(e.stack, 4000), url: clip(e.url, 300), agent: clip(e.agent, 300) }).filter(([, x]) => x));
  const seen = await db
    .query("errors")
    .withIndex("byMessage", (q) => q.eq("where", where).eq("message", message).eq("game", e.game))
    .first();
  // a page left open on a build from before the fix doesn't reopen it
  const again = seen?.resolved !== undefined && (e.built ?? Date.now()) > seen.resolved;
  if (seen) return await db.patch("errors", seen._id, { count: seen.count + 1, last: Date.now(), ...latest, ...(again && { resolved: undefined, reopened: Date.now() }) });
  await db.insert("errors", { where, message, game: e.game, ...latest, count: 1, last: Date.now() });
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

const newest = async ({ db }: QueryCtx) => (await db.query("errors").order("desc").take(200)).sort((a, b) => b.last - a.last);

/** `game`'s link: `/<table>/<n>`. */
const link = async ({ db }: QueryCtx, game: Id<"games">) => {
  const g = await db.get("games", game);
  return g ? `/${g.table}/${await numberOf(db, g)}` : undefined;
};

/** The newest errors, for the site's owner. It reads no games: a subscription would rerun on each pick. */
export const list = query({
  args: { key: v.string() },
  handler: async (ctx, { key }) => {
    await owner(ctx, key);
    return newest(ctx);
  },
});

/** Links to `games`. Fetch it once: a subscription would rerun on each pick. */
export const links = query({
  args: { games: v.array(v.id("games")), key: v.string() },
  handler: async (ctx, { games, key }) => {
    await owner(ctx, key);
    return Promise.all(games.slice(0, 200).map(async (game) => ({ game, link: await link(ctx, game) })));
  },
});

/** The newest errors with their links, for `scripts/errors.ts`. */
export const all = internalQuery({ args: {}, handler: async (ctx) => Promise.all((await newest(ctx)).map(async (e) => ({ ...e, link: e.game && (await link(ctx, e.game)) }))) });

/** The last day's games that have waited on a bot for over 5 minutes, which its action's `catch` can't report. */
export const stuck = internalQuery({
  args: {},
  handler: async ({ db }) => {
    const day = Date.now() - 24 * 3600e3;
    const picked = await db
      .query("games")
      .withIndex("byLast", (q) => q.gt("last", day))
      .collect();
    const fresh = await db
      .query("games")
      .withIndex("byLast", (q) => q.eq("last", undefined).gt("_creationTime", day))
      .collect();
    return [...picked, ...fresh].flatMap((g) => {
      const since = g.last ?? g._creationTime;
      return g.winner === undefined && !g.dropped && g.turn !== undefined && "bot" in g.seats[g.turn] && since < Date.now() - 5 * 60e3 ? [{ table: g.table, step: g.step, since }] : [];
    });
  },
});
