import { paginationOptsValidator } from "convex/server";
import { v } from "convex/values";
import type { Doc } from "./_generated/dataModel.js";
import { query, type QueryCtx } from "./_generated/server.js";
import { window } from "kit/players.ts";
import { numberOf } from "./tables.js";
import { owner } from "./owner.js";

/** A game's row: who sat where, its first and last, how far it got and its people's devices. */
async function row({ db }: QueryCtx, g: Doc<"games">) {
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
    ...summary(g),
    id: g._id,
    table: g.table,
    n: await numberOf(db, g),
    created: g._creationTime,
    last: g.last ?? null,
    seats,
    idle: !!g.idle,
    step: g.step,
    build: g.versions?.git,
    power: g.power,
    devices: devices.map(({ seat, width, height, ratio, coarse, hover, input, browser, paces, reviewed }) => ({ seat, width, height, ratio, coarse, hover, input, browser, paces, reviewed })),
  };
}

/** The games that weren't dropped, newest first, a page at a time, one row each. For the site's owner. */
export const games = query({
  args: { paginationOpts: paginationOptsValidator, key: v.string() },
  handler: async (ctx, { paginationOpts, key }) => {
    await owner(ctx, key);
    const page = await ctx.db
      .query("games")
      .order("desc")
      .filter((q) => q.and(q.neq(q.field("dropped"), true), q.or(q.lt(q.field("table"), "test-"), q.gte(q.field("table"), "test.")))) // the browser tests' tables, "test-…"
      .paginate(paginationOpts);
    return { ...page, page: await Promise.all(page.page.map((g) => row(ctx, g))) };
  },
});

/** The unfinished games with someone there now and a pick in the last hour, or that began in it, newest first. For the site's owner. */
export const live = query({
  args: { key: v.string(), now: v.number() },
  handler: async (ctx, { key, now }) => {
    await owner(ctx, key);
    const { db } = ctx;
    const since = now - 3600e3;
    const picked = await db
      .query("games")
      .withIndex("byLast", (q) => q.gt("last", since))
      .collect();
    const begun = await db
      .query("games")
      .withIndex("by_creation_time", (q) => q.gt("_creationTime", since))
      .collect();
    const on = [...begun.filter((g) => g.last === undefined), ...picked].filter((g) => g.winner === undefined && !g.dropped && !g.table.startsWith("test-"));
    const here = await Promise.all(on.map(async (g) => (await Promise.all(g.seats.map(async (s) => "player" in s && ((await db.get("players", s.player))?.lastSeen ?? 0) > now - window))).some(Boolean)));
    return Promise.all(
      on
        .filter((_, i) => here[i])
        .sort((a, b) => b._creationTime - a._creationTime)
        .map((g) => row(ctx, g)),
    );
  },
});

/** How many picks people made in each of `games`. For the site's owner. */
export const picks = query({
  args: { games: v.array(v.id("games")), key: v.string() },
  handler: async (ctx, { games, key }) => {
    await owner(ctx, key);
    return Promise.all(
      games.map(async (game) => {
        const log = await ctx.db
          .query("logs")
          .withIndex("byGame", (q) => q.eq("game", game))
          .unique();
        return { game, picks: log?.bots.filter((b) => !b).length ?? 0 };
      }),
    );
  },
});

const summary = (g: Doc<"games">) => ({
  campaign: !!g.campaign,
  leaders: !!g.leaders,
  lores: g.lores,
  kit: g.kit,
  halls: g.halls,
  vaults: g.vaults,
  artifacts: g.artifacts,
  politics: g.politics,
  feature: g.feature,
  card: g.card,
  seats: g.seats.map((s) => ("player" in s ? { id: s.player, name: s.name, color: s.color } : { bot: s.bot, color: s.color })),
  progress: g.progress,
  winner: g.winner,
  turn: g.turn,
  /** From the start to the last pick, in ms. */
  time: (g.last ?? g._creationTime) - g._creationTime,
});

/** Each table's newest game that wasn't dropped, if it has one: what it's played with, who sits at it and how far it got, for the home page's list of your tables. `finished` is the table's games before it that a review can open, by number. `games` is each one's id and seats. */
export const tables = query({
  args: { tables: v.array(v.string()) },
  handler: async ({ db }, { tables }) =>
    Promise.all(
      tables.slice(0, 200).map(async (table) => {
        const games = await db
          .query("games")
          .withIndex("byTable", (q) => q.eq("table", table))
          .collect();
        if (!games.length) return null;
        const latest = games.findLast((g) => !g.dropped) ?? games.at(-1)!;
        const finished = games.flatMap((g, i) => (g !== latest && g.winner !== undefined && !g.campaign ? [{ ...summary(g), n: i + 1, last: g.last ?? g._creationTime }] : []));
        return { table, ...summary(latest), finished, games: games.map((g) => ({ id: g._id, dropped: !!g.dropped, seats: summary(g).seats })) };
      }),
    ),
});
