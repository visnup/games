import type { RegisteredQuery } from "convex/server";
import { v } from "convex/values";
import { players, window } from "kit/players.ts";
import { most } from "../src/lobby.ts";
import type { Doc } from "./_generated/dataModel.js";
import { mutation, query, type QueryCtx } from "./_generated/server.js";
import { color } from "./schema.js";

/** How long the lobby keeps someone after their last ping: friends open a table's link at different times. */
export const keep = 12 * 3600e3;
const kit = players(most, keep);
export const { join, ping } = kit;
export const active = kit.active as RegisteredQuery<"public", { table: string; now: number }, Promise<Doc<"players">[]>>; // the kit's players have no color

/** The people `table`'s lobby keeps, by seat. */
export async function kept(db: QueryCtx["db"], table: string, now: number) {
  const people = await db
    .query("players")
    .withIndex("byLastSeen", (q) => q.eq("table", table).gt("lastSeen", now - keep))
    .collect();
  return people.sort((a, b) => a.seat - b.seat);
}

/** The people at `table` and those who stopped pinging lately, who are `away`, and for how many minutes. */
export const around = query({
  args: { table: v.string(), now: v.number() },
  handler: async ({ db }, { table, now }) =>
    (await kept(db, table, now)).map(({ _id, seat, name, color, lastSeen }) => ({ _id, seat, name, color, away: lastSeen <= now - window, minutes: Math.floor((now - lastSeen) / 60e3) })),
});

/** Which of `players` the lobby still keeps, for the home page to list. */
export const held = query({
  args: { players: v.array(v.id("players")), now: v.number() },
  handler: async ({ db }, { players, now }) => {
    const docs = await Promise.all(players.slice(0, 200).map((id) => db.get("players", id)));
    return docs.flatMap((p) => (p && p.lastSeen > now - keep ? [p._id] : []));
  },
});

/** Marks `id` away now, as if their pings had stopped. */
export const leave = mutation({
  args: { id: v.id("players") },
  handler: ({ db }, { id }) => db.patch("players", id, { lastSeen: Date.now() - window - 10e3 }), // the queries ask as of up to 10 seconds ago
});

/** Takes `id` off the table. */
export const remove = mutation({
  args: { id: v.id("players") },
  handler: ({ db }, { id }) => db.patch("players", id, { lastSeen: 0 }),
});

/** Sets the color `id` wants in their table's next game, or none. */
export const paint = mutation({
  args: { id: v.id("players"), color: v.optional(color) },
  handler: ({ db }, { id, color }) => db.patch("players", id, { color }),
});

/** Names `id`, and their seat in their table's latest game. */
export const rename = mutation({
  args: { id: v.id("players"), name: v.string() },
  handler: async ({ db }, { id, name: given }) => {
    const player = await db.get("players", id);
    if (!player) return;
    const name = given.trim().slice(0, 24) || undefined;
    await db.patch("players", id, { name });
    const game = await db
      .query("games")
      .withIndex("byTable", (q) => q.eq("table", player.table))
      .order("desc")
      .first();
    if (game?.seats.some((s) => "player" in s && s.player === id && s.name !== name)) await db.patch("games", game._id, { seats: game.seats.map((s) => ("player" in s && s.player === id ? { ...s, name } : s)) });
  },
});
