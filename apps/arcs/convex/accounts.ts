import { v } from "convex/values";
import type { Doc, Id } from "./_generated/dataModel.js";
import { mutation, type MutationCtx, query, type QueryCtx } from "./_generated/server.js";
import { owns } from "./owner.js";
import { keep } from "./players.js";
import { color, speed } from "./schema.js";
import { seatOf } from "./tables.js";

type Sat = Doc<"accounts">["tables"][number];

export const hash = async (secret: string) => btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(secret)))));

/** The account `browser` got before any sign-in. */
export const own = ({ db }: QueryCtx, browser: string) =>
  db
    .query("accounts")
    .withIndex("byBrowser", (q) => q.eq("browser", browser))
    .unique();

/** `key`'s account. A key is a browser's id, or once it's signed in, the account's id and a secret, like `<id>.<secret>`. */
export async function accountOf(ctx: QueryCtx, key: string) {
  const [id, secret] = key.split(".");
  if (!secret) return own(ctx, key);
  const account = ctx.db.normalizeId("accounts", id);
  const signedIn = account && (await ctx.db.get("accounts", account));
  return signedIn && signedIn.sessions?.includes(await hash(secret)) ? signedIn : null;
}

/** Changes `key`'s account. A browser with none gets one first. */
async function update(ctx: MutationCtx, key: string, change: (account: Pick<Doc<"accounts">, "name" | "speed" | "tables">) => Partial<Doc<"accounts">>) {
  const account = await accountOf(ctx, key);
  if (account) await ctx.db.patch("accounts", account._id, change(account));
  else if (!key.includes(".")) await ctx.db.insert("accounts", { browser: key, tables: [], ...change({ tables: [] }) });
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

/** `key`'s account: its id, name, speed, color, and tables, the last visited first, whether a passkey saves it, and whether it's the site's owner's. Null until it has one. */
export const get = query({
  args: { key: v.string() },
  handler: async (ctx, { key }) => {
    const account = await accountOf(ctx, key);
    return (
      account && { id: account._id, owner: owns(key, account), saved: !!account.passkeys?.length, name: account.name, speed: account.speed, color: account.color, tables: account.tables.toSorted((a, b) => b.at - a.at) }
    );
  },
});

export const set = mutation({
  args: { key: v.string(), name: v.optional(v.string()), speed: v.optional(speed), color: v.optional(v.union(color, v.null())) },
  handler: (ctx, { key, name, color, ...rest }) =>
    update(ctx, key, () => ({ ...rest, ...(color !== undefined && { color: color ?? undefined }), ...(name !== undefined && { name: name.trim().slice(0, 24) || undefined }) })),
});

/** `tables`, less the lobbies that no longer keep this person. A lobby whose game started without a visit is a game's table. */
async function settled(ctx: QueryCtx, tables: Sat[]) {
  const all = await Promise.all(
    tables.map(async (t) => {
      if (!t.lobby || ((await ctx.db.get("players", t.player))?.lastSeen ?? 0) > Date.now() - keep) return [t];
      return (await gamesAt(ctx, t.table)).some((g) => !g.dropped && seatOf(g, t.player) >= 0) ? [{ ...t, lobby: undefined }] : [];
    }),
  );
  return all.flat();
}

/** Records that `player` sits in a game at `table`, or in its `lobby`, which brings it back from the archive. */
export const visit = mutation({
  args: { key: v.string(), table: v.string(), player: v.id("players"), lobby: v.optional(v.boolean()) },
  handler: async (ctx, { key, table, player, lobby }) => {
    if ((await ctx.db.get("players", player))?.table !== table) return;
    const others = await settled(
      ctx,
      ((await accountOf(ctx, key))?.tables ?? []).filter((t) => t.player !== player),
    );
    await update(ctx, key, () => ({ tables: [...others, { table, player, at: Date.now(), lobby }].map((t) => (t.table === table ? { ...t, archived: undefined } : t)) }));
  },
});

export const archive = mutation({
  args: { key: v.string(), table: v.string(), archived: v.boolean() },
  handler: async (ctx, { key, table, archived }) => {
    const account = await accountOf(ctx, key);
    if (!account) return;
    const tables = await Promise.all(account.tables.map(async (t) => (t.table === table ? { ...t, archived: archived ? { chats: await chatsOf(ctx, t) } : undefined } : t)));
    await ctx.db.patch("accounts", account._id, { tables });
  },
});

// TODO: drop after 2027-03-31. Browsers kept all this in localStorage before 2026-12-30.
/** Moves what a browser kept into its account. It listed only its last 20 `tables`, and none it had removed: any other game its `players` sat in is archived. */
export const move = mutation({
  args: { key: v.string(), name: v.optional(v.string()), speed: v.optional(speed), tables: v.array(v.object({ table: v.string(), at: v.number() })), players: v.array(v.string()) },
  handler: async (ctx, { key, name, speed, tables, players }) => {
    const sat: Sat[] = [];
    const ids = new Map<string, Id<"players">>();
    for (const id of players.slice(0, 500)) {
      const player = ctx.db.normalizeId("players", id);
      const p = player && (await ctx.db.get("players", player));
      if (!p) continue;
      ids.set(p.table, p._id);
      if (!(await gamesAt(ctx, p.table)).some((g) => seatOf(g, p._id) >= 0)) continue;
      const listed = tables.find((t) => t.table === p.table);
      sat.push({ table: p.table, player: p._id, at: listed?.at ?? p.lastSeen, ...(!listed && { archived: { chats: await chatsOf(ctx, { table: p.table, player: p._id }) } }) });
    }
    // until 2026-12-21 a closed tab lost its seat's id. The only person in a game there is this one
    for (const { table, at } of tables.filter((t) => !sat.some((s) => s.table === t.table)).slice(0, 20)) {
      const people = (await gamesAt(ctx, table)).findLast((g) => !g.dropped)?.seats.flatMap((s) => ("player" in s ? [s.player] : [])) ?? [];
      const player = people.length === 1 ? people[0] : ids.get(table);
      if (player) sat.push({ table, player, at });
    }
    await update(ctx, key, (account) => {
      const known = new Set<Id<"players">>(account.tables.map((t) => t.player));
      return { name: account.name ?? (name?.trim().slice(0, 24) || undefined), speed: account.speed ?? speed, tables: [...account.tables, ...sat.filter((t) => !known.has(t.player))] };
    });
  },
});
