import { paginationOptsValidator } from "convex/server";
import { v } from "convex/values";
import { query } from "./_generated/server.js";

/** The games, newest first, a page at a time, one row each: who sat where, its first and last, how far it got and its people's devices. */
export const games = query({
  args: { paginationOpts: paginationOptsValidator },
  handler: async ({ db }, { paginationOpts }) => {
    const page = await db.query("games").order("desc").paginate(paginationOpts);
    const rows = await Promise.all(
      page.page.map(async (g) => {
        const seats = await Promise.all(
          g.seats.map(async (s) => {
            if (!("player" in s)) return { bot: s.bot };
            const p = await db.get("players", s.player);
            return { id: s.player, name: p?.name ?? null, seen: p?.lastSeen ?? 0 };
          }),
        );
        const devices = await db
          .query("devices")
          .withIndex("byGame", (q) => q.eq("game", g._id))
          .collect();
        return {
          id: g._id,
          table: g.table,
          // which game at its table this is, from 1, for its link
          n: (
            await db
              .query("games")
              .withIndex("byTable", (q) => q.eq("table", g.table).lte("_creationTime", g._creationTime))
              .collect()
          ).length,
          created: g._creationTime,
          last: g.last ?? null,
          seats,
          campaign: !!g.campaign,
          leaders: !!g.leaders,
          idle: !!g.idle,
          winner: g.winner,
          progress: g.progress,
          power: g.power,
          devices: devices.map(({ seat, width, height, coarse, input, browser }) => ({ seat, width, height, coarse, input, browser })),
        };
      }),
    );
    return { ...page, page: rows };
  },
});

/** Each table's newest game: what kind it is, who sits at it and how far it got, for the home page's list of your tables. */
export const tables = query({
  args: { tables: v.array(v.string()) },
  handler: async ({ db }, { tables }) =>
    Promise.all(
      tables.slice(0, 20).map(async (table) => {
        const g = await db
          .query("games")
          .withIndex("byTable", (q) => q.eq("table", table))
          .order("desc")
          .first();
        if (!g) return null;
        const seats = g.seats.map((s) => ("player" in s ? { id: s.player, name: s.name } : { bot: s.bot }));
        return { table, campaign: !!g.campaign, leaders: !!g.leaders, seats, progress: g.progress, winner: g.winner, turn: g.turn };
      }),
    ),
});
