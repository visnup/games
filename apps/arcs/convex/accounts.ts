import { v } from "convex/values";
import type { Doc, Id } from "./_generated/dataModel.js";
import { mutation, type MutationCtx, query, type QueryCtx } from "./_generated/server.js";
import { speed } from "./schema.js";
import { seatOf } from "./tables.js";

type Sat = Doc<"accounts">["tables"][number];

const accountOf = ({ db }: QueryCtx, browser: string) =>
  db
    .query("accounts")
    .withIndex("byBrowser", (q) => q.eq("browser", browser))
    .unique();

/** Changes `browser`'s account, and makes it one first if it has none. */
async function update(ctx: MutationCtx, browser: string, change: (account: Pick<Doc<"accounts">, "name" | "speed" | "tables">) => Partial<Doc<"accounts">>) {
  const account = await accountOf(ctx, browser);
  if (account) await ctx.db.patch("accounts", account._id, change(account));
  else await ctx.db.insert("accounts", { browser, tables: [], ...change({ tables: [] }) });
}

const gamesAt = ({ db }: QueryCtx, table: string) =>
  db
    .query("games")
    .withIndex("byTable", (q) => q.eq("table", table))
    .collect();

/** The chats `player` is in at `table`, for the home page to watch once it's archived. */
async function chatsOf(ctx: QueryCtx, { table, player }: Pick<Sat, "table" | "player">) {
  const seats = (await gamesAt(ctx, table)).map((g) => ({ game: g._id, seat: seatOf(g, player) })).filter((s) => s.seat >= 0);
  const chats = await Promise.all(
    seats.map((s) =>
      ctx.db
        .query("chats")
        .withIndex("byGame", (q) => q.eq("game", s.game))
        .unique(),
    ),
  );
  return seats.filter((_, i) => chats[i]);
}

/** `browser`'s account: its name, its speed and its tables, the last visited first. Null until it has one. */
export const get = query({
  args: { browser: v.string() },
  handler: async (ctx, { browser }) => {
    const account = await accountOf(ctx, browser);
    return account && { name: account.name, speed: account.speed, tables: account.tables.toSorted((a, b) => b.at - a.at) };
  },
});

export const set = mutation({
  args: { browser: v.string(), name: v.optional(v.string()), speed: v.optional(speed) },
  handler: (ctx, { browser, name, ...rest }) => update(ctx, browser, () => ({ ...rest, ...(name !== undefined && { name: name.trim().slice(0, 24) || undefined }) })),
});

/** Records that `player` sits in a game at `table`, which brings it back from the archive. */
export const visit = mutation({
  args: { browser: v.string(), table: v.string(), player: v.id("players") },
  handler: async (ctx, { browser, table, player }) => {
    if ((await ctx.db.get("players", player))?.table !== table) return;
    await update(ctx, browser, ({ tables }) => ({ tables: [...tables.filter((t) => t.player !== player), { table, player, at: Date.now() }].map((t) => (t.table === table ? { ...t, archived: undefined } : t)) }));
  },
});

export const archive = mutation({
  args: { browser: v.string(), table: v.string(), archived: v.boolean() },
  handler: async (ctx, { browser, table, archived }) => {
    const account = await accountOf(ctx, browser);
    if (!account) return;
    const tables = await Promise.all(account.tables.map(async (t) => (t.table === table ? { ...t, archived: archived ? { chats: await chatsOf(ctx, t) } : undefined } : t)));
    await ctx.db.patch("accounts", account._id, { tables });
  },
});

// TODO: drop after 2027-03-31. Browsers kept all this in localStorage before 2026-12-30.
/** Moves what a browser kept into its account. It listed only its last 20 `tables`, and none it had removed: any other game its `players` sat in is archived. */
export const move = mutation({
  args: { browser: v.string(), name: v.optional(v.string()), speed: v.optional(speed), tables: v.array(v.object({ table: v.string(), at: v.number() })), players: v.array(v.string()) },
  handler: async (ctx, { browser, name, speed, tables, players }) => {
    const sat: Sat[] = [];
    for (const id of players.slice(0, 500)) {
      const player = ctx.db.normalizeId("players", id);
      const p = player && (await ctx.db.get("players", player));
      if (!p || !(await gamesAt(ctx, p.table)).some((g) => seatOf(g, p._id) >= 0)) continue;
      const listed = tables.find((t) => t.table === p.table);
      sat.push({ table: p.table, player: p._id, at: listed?.at ?? p.lastSeen, ...(!listed && { archived: { chats: await chatsOf(ctx, { table: p.table, player: p._id }) } }) });
    }
    await update(ctx, browser, (account) => {
      const known = new Set<Id<"players">>(account.tables.map((t) => t.player));
      return { name: account.name ?? (name?.trim().slice(0, 24) || undefined), speed: account.speed ?? speed, tables: [...account.tables, ...sat.filter((t) => !known.has(t.player))] };
    });
  },
});
