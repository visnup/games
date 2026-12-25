import { paginationOptsValidator } from "convex/server";
import { v } from "convex/values";
import type { Doc } from "./_generated/dataModel.js";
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
          devices: devices.map(({ seat, width, height, coarse, input, browser, reviewed }) => ({ seat, width, height, coarse, input, browser, reviewed })),
        };
      }),
    );
    return { ...page, page: rows };
  },
});

const summary = (g: Doc<"games">) => ({
  campaign: !!g.campaign,
  leaders: !!g.leaders,
  seats: g.seats.map((s) => ("player" in s ? { id: s.player, name: s.name } : { bot: s.bot })),
  progress: g.progress,
  winner: g.winner,
  turn: g.turn,
  /** From the start to the last pick, in ms. */
  time: (g.last ?? g._creationTime) - g._creationTime,
});

/** Each table's newest game: what kind it is, who sits at it and how far it got, for the home page's list of your tables. `finished` is the table's games before it that a review can open, by number. `feedback` is what browser `from` sent from any of them. */
export const tables = query({
  args: { tables: v.array(v.string()), from: v.optional(v.string()) },
  handler: async ({ db }, { tables, from }) => {
    const sent = from
      ? await db
          .query("feedback")
          .withIndex("byFrom", (q) => q.eq("from", from))
          .collect()
      : [];
    return Promise.all(
      tables.slice(0, 20).map(async (table) => {
        const games = await db
          .query("games")
          .withIndex("byTable", (q) => q.eq("table", table))
          .collect();
        if (!games.length) return null;
        const finished = games.slice(0, -1).flatMap((g, i) => (g.winner !== undefined && !g.campaign ? [{ ...summary(g), n: i + 1, last: g.last ?? g._creationTime }] : []));
        const feedback = sent.filter((f) => f.text && games.some((g) => g._id === f.game)).map(({ _id, text, reply, thread = [] }) => ({ _id, thread: [...thread, { text, reply }] }));
        return { table, ...summary(games.at(-1)!), finished, feedback };
      }),
    );
  },
});
