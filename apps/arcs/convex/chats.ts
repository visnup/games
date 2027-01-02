import { v } from "convex/values";
import { colorsOf } from "../src/colors.ts";
import type { Doc, Id } from "./_generated/dataModel.js";
import { internalMutation, internalQuery, mutation, type MutationCtx, query, type QueryCtx } from "./_generated/server.js";
import { numberOf, seatOf } from "./tables.js";
import { owner } from "./owner.js";
import { message } from "./schema.js";

type Message = Doc<"chats">["messages"][number];

const chat = ({ db }: QueryCtx, game: Id<"games">) =>
  db
    .query("chats")
    .withIndex("byGame", (q) => q.eq("game", game))
    .unique();

/** Adds what `player` says to `game`'s chat. A new rating replaces their last. */
export async function say(ctx: MutationCtx, { game, player, ...said }: { game: Id<"games">; player: Id<"players">; text: string; pick?: number; rating?: "up" | "down" }) {
  const g = await ctx.db.get("games", game);
  const seat = g ? seatOf(g, player) : -1;
  if (!g || seat < 0) throw new Error("Only the people at the table can use its chat");
  if (!said.text.trim() && !said.rating) return;
  const at = Date.now();
  const m: Message = { ...said, text: said.text.slice(0, 4000), seat, at };
  const c = await chat(ctx, game);
  if (!c) return void (await ctx.db.insert("chats", { game, messages: [m], seen: g.seats.map((_, s) => (s === seat ? at : 0)) }));
  await ctx.db.patch("chats", c._id, { messages: [...c.messages.filter((o) => !(m.rating && o.rating && o.seat === seat)), m], seen: c.seen.with(seat, at) });
}

/** What a seated `player` says: words, or a 👍 or 👎 at the game's end, with the `pick` on their screen. */
export const send = mutation({
  args: { game: v.id("games"), player: v.id("players"), text: v.string(), pick: v.optional(v.number()), rating: message.rating },
  handler: say,
});

/** Marks `game`'s chat read by `player`. */
export const see = mutation({
  args: { game: v.id("games"), player: v.id("players") },
  handler: async (ctx, { game, player }) => {
    const [g, c] = [await ctx.db.get("games", game), await chat(ctx, game)];
    const seat = g ? seatOf(g, player) : -1;
    if (c && seat >= 0) await ctx.db.patch("chats", c._id, { seen: c.seen.with(seat, Date.now()) });
  },
});

/** The chats of `games`, leaving out any without one. It doesn't read the games, which would rerun it on each pick. */
export const get = query({
  args: { games: v.array(v.id("games")) },
  handler: async (ctx, { games }) => (await Promise.all(games.slice(0, 200).map((g) => chat(ctx, g)))).filter((c) => c !== null),
});

const newest = ({ db }: QueryCtx) => db.query("chats").order("desc").take(200);

/** `game`'s table, a link to it, its people's names and devices by seat, and each seat's color. */
async function about({ db }: QueryCtx, game: Id<"games">) {
  const g = (await db.get("games", game))!;
  const n = await numberOf(db, g);
  const devices = await db
    .query("devices")
    .withIndex("byGame", (q) => q.eq("game", game))
    .collect();
  const people = g.seats.flatMap((s, seat) => ("player" in s ? [{ seat, name: s.name, device: devices.find((d) => d.seat === seat) }] : []));
  return { game, table: g.table, link: `/${g.table}/${n}`, people, colors: colorsOf(g.seats) };
}

/** The newest chats, for the site's owner to watch. Like `get`, it doesn't read the games. */
export const list = query({
  args: { key: v.string() },
  handler: async (ctx, { key }) => {
    await owner(ctx, key);
    return newest(ctx);
  },
});

/** What `list` leaves out about `games`. Fetch it once: a subscription would rerun on each pick. */
export const details = query({
  args: { games: v.array(v.id("games")), key: v.string() },
  handler: async (ctx, { games, key }) => {
    await owner(ctx, key);
    return Promise.all(games.slice(0, 200).map((g) => about(ctx, g)));
  },
});

/** The newest chats with their details, for `scripts/feedback.ts`. */
export const all = internalQuery({ args: {}, handler: async (ctx) => Promise.all((await newest(ctx)).map(async (c) => ({ ...c, ...(await about(ctx, c.game)) }))) });

/** Says `text` in chat `id` as the site's owner, or with `edit` changes the last thing they said. */
async function answer({ db }: MutationCtx, id: Id<"chats">, text: string, edit?: boolean) {
  const { messages } = (await db.get("chats", id))!;
  const last = messages.findLastIndex((m) => m.seat === undefined);
  await db.patch("chats", id, { messages: edit && last >= 0 ? messages.with(last, { ...messages[last], text }) : [...messages, { text, at: Date.now() }] });
}

export const reply = mutation({
  args: { id: v.id("chats"), text: v.string(), edit: v.optional(v.boolean()), key: v.string() },
  handler: async (ctx, { id, text, edit, key }) => {
    await owner(ctx, key);
    await answer(ctx, id, text, edit);
  },
});

/** `reply` for `scripts/feedback.ts`. */
export const respond = internalMutation({ args: { id: v.id("chats"), text: v.string() }, handler: (ctx, { id, text }) => answer(ctx, id, text) });

/** Marks chat `id` as needing no reply, or undoes that, as the site's owner. */
export const resolve = mutation({
  args: { id: v.id("chats"), resolved: v.boolean(), key: v.string() },
  handler: async (ctx, { id, resolved, key }) => {
    await owner(ctx, key);
    await ctx.db.patch("chats", id, { resolved: resolved ? Date.now() : undefined });
  },
});
