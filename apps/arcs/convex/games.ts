import { ConvexError, v } from "convex/values";
import { shuffle } from "../src/game.ts";
import { campaignExpert, expert } from "../src/search.ts";
import { replay, setup, undoTo } from "../src/replay.ts";
import { internal } from "./_generated/api.js";
import type { Doc, Id } from "./_generated/dataModel";
import { internalAction, internalMutation, internalQuery, mutation, query, type MutationCtx, type QueryCtx } from "./_generated/server.js";
import { window } from "kit/players.ts";
import { bot } from "./schema.js";

/**
 * Checks `made`, picks by people or bots, by replaying with them, then saves them. When a bot is up
 * next, `bots` picks for it in an action, which has the time to search that a mutation lacks.
 */
async function play({ db, scheduler }: MutationCtx, game: Doc<"games">, past: Log, made: number[], bot = false, held = game.held) {
  const log = past.picks;
  const { game: g, decision } = replay({ ...setup(game), bots: [] }, [...log, ...made]);
  if (made.length) await save(db, game._id, past, [...log, ...made], [...past.bots, ...made.map(() => bot)]);
  const { progress, power } = standing(g);
  const changes = {
    ...(made.length && { last: Date.now() }),
    ...(g.over && { winner: g.winner }),
    ...(held !== game.held && { held }),
    ...(JSON.stringify(progress) !== JSON.stringify(game.progress) && { progress }),
    ...(String(power) !== String(game.power) && { power }),
  };
  if (Object.keys(changes).length) await db.patch("games", game._id, changes);
  if (held === undefined && decision && "bot" in game.seats[decision.seat]) await scheduler.runAfter(0, internal.games.bots, { game: game._id, n: log.length + made.length });
}

/** How far `g` got, and each seat's Power. */
const standing = (g: ReturnType<typeof replay>["game"]) => ({
  progress: { ...("era" in g && { act: g.era as number }), chapter: g.chapter, round: g.round },
  power: g.players.map((p) => p.power),
});

/** Saves `progress` and `power` on games from before they were kept, a page at a time. Games whose replay breaks keep neither. */
export const backfill = internalMutation({
  args: { cursor: v.optional(v.union(v.string(), v.null())) },
  handler: async ({ db, scheduler }, { cursor = null }) => {
    const page = await db.query("games").paginate({ cursor, numItems: 20 });
    let saved = 0;
    for (const game of page.page) {
      if (game.progress) continue;
      try {
        await db.patch("games", game._id, standing(replay({ ...setup(game), bots: [] }, await log(db, game._id)).game));
        saved++;
      } catch {
        // decision N has no option M: an engine change broke it
      }
    }
    console.log(`backfill: ${saved} of ${page.page.length}`);
    if (!page.isDone) await scheduler.runAfter(0, internal.games.backfill, { cursor: page.continueCursor });
  },
});

export const state = internalQuery({
  args: { game: v.id("games") },
  handler: async ({ db }, { game }) => ({ game: (await db.get("games", game))!, log: await log(db, game) }),
});

/** The bots' picks from decision `n` up to the next person's. */
export const bots = internalAction({
  args: { game: v.id("games"), n: v.number() },
  handler: async (ctx, { game: id, n }) => {
    const { game, log } = await ctx.runQuery(internal.games.state, { game: id });
    if (log.length !== n || game.winner !== undefined) return;
    const start = Date.now();
    let made: number[];
    try {
      ({ made } = replay(setup(game), log, { hard: expert, "campaign hard": campaignExpert }));
    } catch (e) {
      await ctx.runMutation(internal.errors.bot, { message: String(e), stack: e instanceof Error ? e.stack : undefined, game: id });
      throw e;
    }
    console.log(`bots: ${made.length} picks in ${Date.now() - start} ms${game.campaign ? ", campaign" : ""}`);
    if (made.length) await ctx.runMutation(internal.games.record, { game: id, n, picks: made, seats: JSON.stringify(game.seats) });
  },
});

/** Saves the bots' `picks` from decision `n`, unless the game has moved on since or someone took a seat. */
export const record = internalMutation({
  args: { game: v.id("games"), n: v.number(), picks: v.array(v.number()), seats: v.string() },
  handler: async (ctx, { game: id, n, picks, seats }) => {
    const game = (await ctx.db.get("games", id))!;
    const past = await load(ctx.db, id);
    if (past.picks.length !== n || JSON.stringify(game.seats) !== seats) return;
    await play(ctx, game, past, picks, true);
  },
});

/** Games not over with a pick in the last `hours`, and their logs, for `scripts/preflight.ts`. */
export const live = internalQuery({
  args: { hours: v.optional(v.number()) },
  handler: async ({ db }, { hours = 24 }) => {
    const games = await db
      .query("games")
      .withIndex("byLast", (q) => q.gt("last", Date.now() - hours * 3600e3))
      .collect();
    return Promise.all(games.filter((g) => g.winner === undefined).map(async (game) => ({ game, log: await log(db, game._id) })));
  },
});

type Log = { _id?: Id<"logs">; picks: number[]; bots: boolean[] };

/** `game`'s log, from its `logs` document, or from its rows in `decisions` if it has none yet. */
async function load(db: QueryCtx["db"], game: Id<"games">): Promise<Log> {
  const log = await db
    .query("logs")
    .withIndex("byGame", (q) => q.eq("game", game))
    .unique();
  if (log) return log;
  const rows = await db
    .query("decisions")
    .withIndex("byGame", (q) => q.eq("game", game))
    .collect();
  return { picks: rows.map((d) => d.choice), bots: rows.map((d) => d.bot) };
}

const log = async (db: QueryCtx["db"], game: Id<"games">) => (await load(db, game)).picks;

async function save(db: MutationCtx["db"], game: Id<"games">, log: Log, picks: number[], bots: boolean[]) {
  if (log._id) await db.patch("logs", log._id, { picks, bots });
  else await db.insert("logs", { game, picks, bots });
}

/** Deletes `games` with their log, rows and devices. With `dry`, the default, only counts them. */
export const remove = internalMutation({
  args: { games: v.array(v.id("games")), dry: v.optional(v.boolean()) },
  handler: async ({ db }, { games, dry = true }) =>
    Promise.all(
      games.map(async (id) => {
        const game = await db.get("games", id);
        const rows = await db
          .query("decisions")
          .withIndex("byGame", (q) => q.eq("game", id))
          .collect();
        const logs = await db
          .query("logs")
          .withIndex("byGame", (q) => q.eq("game", id))
          .collect();
        const devices = await db
          .query("devices")
          .withIndex("byGame", (q) => q.eq("game", id))
          .collect();
        if (!dry) {
          for (const x of rows) await db.delete("decisions", x._id);
          for (const x of logs) await db.delete("logs", x._id);
          for (const x of devices) await db.delete("devices", x._id);
          if (game) await db.delete("games", id);
        }
        return { table: game?.table ?? null, rows: rows.length, logs: logs.length, devices: devices.length, deleted: !dry };
      }),
    ),
});

/** Copies each game's rows in `decisions` into a `logs` document, 5 games at a time: a long campaign is over 1,000 rows. */
export const pack = internalMutation({
  args: { cursor: v.optional(v.union(v.string(), v.null())) },
  handler: async ({ db, scheduler }, { cursor = null }) => {
    const page = await db.query("games").paginate({ cursor, numItems: 5 });
    for (const game of page.page) {
      const log = await load(db, game._id);
      if (!log._id && log.picks.length) await save(db, game._id, log, log.picks, log.bots);
    }
    if (!page.isDone) await scheduler.runAfter(0, internal.games.pack, { cursor: page.continueCursor });
  },
});

export const start = mutation({
  args: {
    table: v.string(),
    players: v.array(v.id("players")),
    bots: v.array(bot),
    leaders: v.optional(v.boolean()),
    campaign: v.optional(v.boolean()),
    split: v.optional(v.boolean()),
    versions: v.optional(v.record(v.string(), v.string())),
  },
  handler: async (ctx, { table, players, bots, leaders, campaign, split, versions }) => {
    const { db } = ctx;
    const seats = shuffle([...players.map((player) => ({ player })), ...bots.map((bot) => ({ bot }))], Math.random);
    if (seats.length < 2 || seats.length > (campaign ? 4 : 5)) throw new Error(campaign ? "2 to 4 players" : "2 to 5 players");
    const seed = Math.floor(Math.random() * 2 ** 32);
    const id = await db.insert("games", { table, seed, seats, split, versions, ...(campaign ? { campaign } : { leaders }) });
    await play(ctx, (await db.get("games", id))!, { picks: [], bots: [] }, []);
    return id;
  },
});

/** Makes `player`'s pick at decision `n`, which must be the one the game waits on. */
export const decide = mutation({
  args: { game: v.id("games"), player: v.id("players"), n: v.number(), choice: v.number(), then: v.optional(v.array(v.number())) },
  handler: async (ctx, { game: id, player, n, choice, then = [] }) => {
    const { db } = ctx;
    const game = (await db.get("games", id))!;
    if (game.winner !== undefined) throw new ConvexError("the game is over");
    const loaded = await load(db, id);
    const past = loaded.picks;
    if (n !== past.length) throw new ConvexError("that decision has been made");
    if (game.held !== undefined) throw new ConvexError("the last turn isn't confirmed");
    const { game: g, decision } = replay(setup(game), past);
    const seat = game.seats.findIndex((s) => "player" in s && s.player === player);
    if (!decision || decision.seat !== seat) throw new ConvexError("not your decision");
    // picks in a row, like a battle's hits, each the same seat's
    if (then.length) {
      const h = g.clone();
      h.apply(decision.options[choice]);
      for (const t of then) {
        const d = h.decision();
        if (!d || d.seat !== seat || !d.options[t]) throw new ConvexError("not your decision");
        h.apply(d.options[t]);
      }
    }
    // a turn that ran out of actions waits for its player, unless they chose to end it
    let held: number | undefined;
    if (g.turn?.seat === seat && decision.options[choice]?.kind !== "done") {
      const next = replay({ ...setup(game), bots: [] }, [...past, choice, ...then]);
      if (next.decision && next.decision.seat !== seat && next.game.turn?.seat !== seat) held = seat;
    }
    await play(ctx, game, loaded, [choice, ...then], false, held);
  },
});

/** Ends `player`'s held turn. */
export const confirm = mutation({
  args: { game: v.id("games"), player: v.id("players") },
  handler: async (ctx, { game: id, player }) => {
    const game = (await ctx.db.get("games", id))!;
    const seat = game.seats.findIndex((s) => "player" in s && s.player === player);
    if (game.held === undefined || game.held !== seat) return;
    await ctx.db.patch("games", id, { held: undefined });
    await play(ctx, { ...game, held: undefined }, await load(ctx.db, id), []);
  },
});

/** Takes back `player`'s pick, if it was the last one made and drew nothing hidden. */
export const undo = mutation({
  args: { game: v.id("games"), player: v.id("players"), n: v.number(), to: v.number() },
  handler: async ({ db }, { game: id, player, n, to }) => {
    const game = (await db.get("games", id))!;
    const loaded = await load(db, id);
    const past = loaded.picks;
    const seat = game.seats.findIndex((s) => "player" in s && s.player === player);
    const { bots } = setup(game);
    if (n !== past.length || !undoTo(replay({ ...setup(game), bots: [] }, past), seat, bots).includes(to)) throw new Error("that pick can't be taken back");
    await save(db, id, loaded, past.slice(0, to), loaded.bots.slice(0, to));
    if (game.held !== undefined) await db.patch("games", id, { held: undefined });
  },
});

/** Plays any bots that are up, in case one stalled. */
export const nudge = mutation({
  args: { game: v.id("games") },
  handler: async (ctx, { game: id }) => {
    const game = (await ctx.db.get("games", id))!;
    if (game.winner === undefined) await play(ctx, game, await load(ctx.db, id), []);
  },
});

/** Saves the device `player` plays on, at their seat. */
export const device = mutation({
  args: {
    game: v.id("games"),
    player: v.id("players"),
    device: v.object({ width: v.number(), height: v.number(), screen: v.array(v.number()), ratio: v.number(), coarse: v.boolean(), hover: v.boolean(), input: v.optional(v.string()) }),
  },
  handler: async ({ db }, { game: id, player, device }) => {
    const game = await db.get("games", id);
    const seat = game?.seats.findIndex((s) => "player" in s && s.player === player) ?? -1;
    if (seat < 0) return;
    const had = await db
      .query("devices")
      .withIndex("byGame", (q) => q.eq("game", id).eq("seat", seat))
      .unique();
    if (had) await db.patch("devices", had._id, device);
    else await db.insert("devices", { game: id, seat, ...device });
  },
});

/** The seat `seat`'s person, if they've stopped pinging. */
async function gone({ db }: MutationCtx, game: Doc<"games">, seat: number) {
  const s = game.seats[seat];
  if (game.winner !== undefined || !s || !("player" in s)) return false;
  const p = await db.get("players", s.player);
  return !p || p.lastSeen <= Date.now() - window;
}

/** Seats Medium for `seat`'s person, who's gone, at `player`'s asking. `player` must hold a seat. */
export const replace = mutation({
  args: { game: v.id("games"), player: v.id("players"), seat: v.number() },
  handler: async (ctx, { game: id, player, seat }) => {
    const game = (await ctx.db.get("games", id))!;
    if (!game.seats.some((s) => "player" in s && s.player === player) || !(await gone(ctx, game, seat))) return;
    const seats = game.seats.map((s, i) => (i === seat ? { bot: "default" as const } : s));
    await ctx.db.patch("games", id, { seats });
    await play(ctx, { ...game, seats }, await load(ctx.db, id), [], false, game.held === seat ? undefined : game.held);
  },
});

/** Gives `seat`, a bot's or a gone person's, to `player`, who's watching. */
export const take = mutation({
  args: { game: v.id("games"), player: v.id("players"), seat: v.number() },
  handler: async (ctx, { game: id, player, seat }) => {
    const game = (await ctx.db.get("games", id))!;
    if (game.seats.some((s) => "player" in s && s.player === player) || game.winner !== undefined || !game.seats[seat] || !("bot" in game.seats[seat] || (await gone(ctx, game, seat)))) return;
    await ctx.db.patch("games", id, { seats: game.seats.map((s, i) => (i === seat ? { player } : s)) });
  },
});

export const get = query({
  args: { table: v.string() },
  handler: async ({ db }, { table }) => {
    const game = await db
      .query("games")
      .withIndex("byTable", (q) => q.eq("table", table))
      .order("desc")
      .first();
    if (!game) return game;
    return { ...game, log: await log(db, game._id) };
  },
});

/** The `n`th game at `table`, counting from 1, with its log. */
export const nth = query({
  args: { table: v.string(), n: v.number() },
  handler: async ({ db }, { table, n }) => {
    if (!Number.isInteger(n) || n < 1 || n > 1000) return null;
    const game = (
      await db
        .query("games")
        .withIndex("byTable", (q) => q.eq("table", table))
        .take(n)
    )[n - 1];
    return game ? { ...game, log: await log(db, game._id) } : null;
  },
});

/** The names of `game`'s people, by seat. Apart from `get`: every ping rewrites a player, and would reload the whole log. */
export const names = query({
  args: { game: v.id("games") },
  handler: async ({ db }, { game }) => {
    const g = await db.get("games", game);
    return g ? Promise.all(g.seats.map(async (s) => ("player" in s ? ((await db.get("players", s.player))?.name ?? null) : null))) : [];
  },
});
