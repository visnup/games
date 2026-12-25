import { v } from "convex/values";
import type { Doc, Id } from "./_generated/dataModel.js";
import { internalMutation, internalQuery, mutation, type MutationCtx, query, type QueryCtx } from "./_generated/server.js";
import { owner } from "./owner.js";
import { message } from "./schema.js";

type Message = Doc<"chats">["messages"][number];

const chat = ({ db }: QueryCtx, game: Id<"games">) =>
  db
    .query("chats")
    .withIndex("byGame", (q) => q.eq("game", game))
    .unique();

const seated = (g: Doc<"games">, player: Id<"players">) => g.seats.findIndex((s) => "player" in s && s.player === player);

/** Adds what `player` says to `game`'s chat. A new rating replaces their last. */
export async function say(ctx: MutationCtx, { game, player, ...said }: { game: Id<"games">; player: Id<"players">; text: string; pick?: number; rating?: "up" | "down" }) {
  const g = await ctx.db.get("games", game);
  const seat = g ? seated(g, player) : -1;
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
    const seat = g ? seated(g, player) : -1;
    if (c && seat >= 0) await ctx.db.patch("chats", c._id, { seen: c.seen.with(seat, Date.now()) });
  },
});

/** The chats of `games`, leaving out any without one. It doesn't read the games, which would rerun it on each pick. */
export const get = query({
  args: { games: v.array(v.id("games")) },
  handler: async (ctx, { games }) => (await Promise.all(games.slice(0, 200).map((g) => chat(ctx, g)))).filter((c) => c !== null),
});

const newest = ({ db }: QueryCtx) => db.query("chats").order("desc").take(200);

/** `game`'s table, a link to it, and its people's names and devices by seat. */
async function about({ db }: QueryCtx, game: Id<"games">) {
  const g = (await db.get("games", game))!;
  const n = (
    await db
      .query("games")
      .withIndex("byTable", (q) => q.eq("table", g.table).lte("_creationTime", g._creationTime))
      .collect()
  ).length;
  const devices = await db
    .query("devices")
    .withIndex("byGame", (q) => q.eq("game", game))
    .collect();
  const people = g.seats.flatMap((s, seat) => ("player" in s ? [{ seat, name: s.name, device: devices.find((d) => d.seat === seat) }] : []));
  return { game, table: g.table, link: `/${g.table}/${n}`, people };
}

/** The newest chats, for the site's owner to watch. Like `get`, it doesn't read the games. */
export const list = query({
  args: { k: v.string() },
  handler: (ctx, { k }) => {
    owner(k);
    return newest(ctx);
  },
});

/** What `list` leaves out about `games`. Fetch it once: a subscription would rerun on each pick. */
export const details = query({
  args: { games: v.array(v.id("games")), k: v.string() },
  handler: (ctx, { games, k }) => {
    owner(k);
    return Promise.all(games.slice(0, 200).map((g) => about(ctx, g)));
  },
});

/** The newest chats with their details, for `scripts/feedback.ts`. */
export const all = internalQuery({ args: {}, handler: async (ctx) => Promise.all((await newest(ctx)).map(async (c) => ({ ...c, ...(await about(ctx, c.game)) }))) });

/** Says `text` in chat `id` as the site's owner, or with `edit` changes the last thing they said. */
export const reply = mutation({
  args: { id: v.id("chats"), text: v.string(), edit: v.optional(v.boolean()), k: v.string() },
  handler: async ({ db }, { id, text, edit, k }) => {
    owner(k);
    const { messages } = (await db.get("chats", id))!;
    const last = messages.findLastIndex((m) => m.seat === undefined);
    await db.patch("chats", id, { messages: edit && last >= 0 ? messages.with(last, { ...messages[last], text }) : [...messages, { text, at: Date.now() }] });
  },
});

/** Marks chat `id` as needing no reply, or undoes that, as the site's owner. */
export const resolve = mutation({
  args: { id: v.id("chats"), resolved: v.boolean(), k: v.string() },
  handler: async ({ db }, { id, resolved, k }) => {
    owner(k);
    await db.patch("chats", id, { resolved: resolved ? Date.now() : undefined });
  },
});

// TODO: drop once it has run on production, with the `feedback` table. Copies each piece of feedback into its game's chat, and returns those it couldn't place.
export const migrate = internalMutation({
  args: {},
  handler: async (ctx) => {
    const { db } = ctx;
    const feedback = await db.query("feedback").collect();
    const lost = [];
    for (const f of feedback) {
      // an answer to a reply had no game, and came just before its sender dismissed the reply
      const to = f.game ? f : feedback.find((o) => o.game && o.from === f.from && o.seen && Math.abs(o.seen - f._creationTime) < 10e3);
      const g = to?.game && (await db.get("games", to.game));
      if (!to || !g || to.seat === undefined) {
        lost.push({ text: f.text, url: f.url });
        continue;
      }
      const messages: Message[] = [...(f.thread ?? []), f].flatMap(({ text, sent, reply, replied }, i) => [
        ...(text || (i === 0 && f.rating) ? [{ text, seat: to.seat, at: sent ?? f._creationTime + i, pick: f.pick, rating: i === 0 ? f.rating : undefined }] : []),
        ...(reply ? [{ text: reply, at: replied! }] : []),
      ]);
      const c = await chat(ctx, g._id);
      const old = c?.messages ?? [];
      const seen = c?.seen ?? g.seats.map(() => 0);
      const next = {
        messages: [...old, ...messages.filter((m) => !old.some((o) => o.at === m.at && o.seat === m.seat))].sort((a, b) => a.at - b.at),
        seen: seen.with(to.seat, Math.max(seen[to.seat], f.seen ?? 0, f._creationTime)),
      };
      if (c) await db.patch("chats", c._id, next);
      else await db.insert("chats", { game: g._id, ...next });
    }
    return lost;
  },
});
