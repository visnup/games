import type { RegisteredQuery } from "convex/server";
import { v } from "convex/values";
import { players, window } from "kit/players.ts";
import { most } from "../src/lobby.ts";
import type { Doc } from "./_generated/dataModel.js";
import { mutation, query, type QueryCtx } from "./_generated/server.js";
import { lobbyOf } from "./lobbies.js";
import { color } from "./schema.js";

/** How long the lobby keeps someone after their last ping: friends open a table's link at different times. */
const keep = 12 * 3600e3;
/** How long it keeps them while it waits for more. */
const wait = 7 * 24 * 3600e3;
const kit = players(most, wait);
export const { join, ping } = kit;
export const active = kit.active as RegisteredQuery<"public", { table: string; now: number }, Promise<Doc<"players">[]>>; // the kit's players have no color

/** The last ping that keeps someone in a lobby. One that waits for people keeps whoever was there as it began, and since. */
const oldest = (lobby: Doc<"lobbies"> | null, now: number) => (lobby?.people ? Math.max(now - wait, lobby.since! - keep) : now - keep);

/** The people `table`'s lobby keeps, by seat. */
export async function kept(db: QueryCtx["db"], table: string, now: number) {
  const since = oldest(await lobbyOf(db, table), now);
  const people = await db
    .query("players")
    .withIndex("byLastSeen", (q) => q.eq("table", table).gt("lastSeen", since))
    .collect();
  return people.sort((a, b) => a.seat - b.seat);
}

/** Whether its table's lobby keeps `p`. */
export const keeps = async (db: QueryCtx["db"], p: Doc<"players"> | null, now: number) => !!p && (p.lastSeen > now - keep || (p.lastSeen > now - wait && p.lastSeen > oldest(await lobbyOf(db, p.table), now)));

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
    const held = await Promise.all(players.slice(0, 200).map(async (id) => ((await keeps(db, await db.get("players", id), now)) ? [id] : [])));
    return held.flat();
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
