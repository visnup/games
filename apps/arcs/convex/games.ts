import { ConvexError, v } from "convex/values";
import { shuffle } from "../src/game.ts";
import { setups } from "../src/map.ts";
import { replay, setup, undoTo } from "../src/replay.ts";
import { internal } from "./_generated/api.js";
import type { Doc, Id } from "./_generated/dataModel";
import { internalMutation, internalQuery, mutation, query, type MutationCtx, type QueryCtx } from "./_generated/server.js";
import { window } from "kit/players.ts";
import { bot } from "./schema.js";

/**
 * Checks `made`, picks by people or bots, by replaying with them, then saves them. When a bot is up
 * next, `bots` picks for it in an action, which has the time to search that a mutation lacks.
 */
async function play({ db, scheduler }: MutationCtx, game: Doc<"games">, past: Log, made: number[], bot = false, held = game.held) {
  const log = past.picks;
  let replayed;
  try {
    replayed = replay({ ...setup(game), bots: [] }, [...log, ...made]);
  } catch (e) {
    throw new ConvexError(String(e)); // else the client sees only "Server Error"
  }
  const { game: g, decision } = replayed;
  if (made.length) await save(db, game._id, past, [...log, ...made], [...past.bots, ...made.map(() => bot)]);
  const { progress, power } = standing(g);
  const turn = held ?? decision?.seat;
  const changes = {
    ...(made.length && { last: Date.now() }),
    ...(made.length && !bot && game.idle && { idle: undefined }),
    ...(g.over && { winner: g.winner }),
    ...(held !== game.held && { held }),
    ...(turn !== game.turn && { turn }),
    ...(JSON.stringify(progress) !== JSON.stringify(game.progress) && { progress }),
    ...(String(power) !== String(game.power) && { power }),
  };
  if (Object.keys(changes).length) await db.patch("games", game._id, changes);
  if (held === undefined && decision && "bot" in game.seats[decision.seat]) await scheduler.runAfter(0, internal.bots.play, { game: game._id, n: log.length + made.length });
}

/** How far `g` got, and each seat's Power. */
const standing = (g: ReturnType<typeof replay>["game"]) => ({
  progress: { ...("era" in g && { act: g.era as number }), chapter: g.chapter, round: g.round },
  power: g.players.map((p) => p.power),
});

export const state = internalQuery({
  args: { game: v.id("games") },
  handler: async ({ db }, { game }) => ({ game: (await db.get("games", game))!, log: await log(db, game) }),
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

/** Rewrites a game's log for a rules change, unless someone picked since `from`. `feedback` moves with the picks it points at. */
export const migrate = internalMutation({
  args: { game: v.id("games"), from: v.array(v.number()), picks: v.array(v.number()), bots: v.array(v.boolean()), feedback: v.array(v.object({ id: v.id("feedback"), pick: v.number() })) },
  handler: async ({ db }, { game, from, picks, bots, feedback }) => {
    const past = await load(db, game);
    if (picks.length !== bots.length || String(past.picks) !== String(from)) return false;
    await save(db, game, past, picks, bots);
    for (const { id, pick } of feedback) await db.patch("feedback", id, { pick });
    return true;
  },
});

/** Games not over with a pick in the last `hours`, or in the last week with two or more people, and their logs, for `scripts/preflight.ts`. */
export const live = internalQuery({
  args: { hours: v.number() },
  handler: async ({ db }, { hours }) => {
    const since = Date.now() - hours * 3600e3;
    const games = await db
      .query("games")
      .withIndex("byLast", (q) => q.gt("last", Math.min(since, Date.now() - 7 * 24 * 3600e3)))
      .collect();
    const live = games.filter((g) => g.winner === undefined && (g.last! > since || g.seats.filter((s) => "player" in s).length > 1));
    return Promise.all(live.map(async (game) => ({ game, log: await log(db, game._id) })));
  },
});

type Log = { _id?: Id<"logs">; picks: number[]; bots: boolean[] };

/** `game`'s log. A game nobody picked in yet has none. */
async function load(db: QueryCtx["db"], game: Id<"games">): Promise<Log> {
  return (
    (await db
      .query("logs")
      .withIndex("byGame", (q) => q.eq("game", game))
      .unique()) ?? { picks: [], bots: [] }
  );
}

const log = async (db: QueryCtx["db"], game: Id<"games">) => (await load(db, game)).picks;

async function save(db: MutationCtx["db"], game: Id<"games">, log: Log, picks: number[], bots: boolean[]) {
  if (log._id) await db.patch("logs", log._id, { picks, bots });
  else await db.insert("logs", { game, picks, bots });
}

export const start = mutation({
  args: {
    table: v.string(),
    players: v.array(v.id("players")),
    bots: v.array(bot),
    leaders: v.optional(v.boolean()),
    lores: v.optional(v.number()),
    campaign: v.optional(v.boolean()),
    split: v.optional(v.boolean()),
    card: v.optional(v.string()),
    hints: v.optional(v.boolean()),
    versions: v.optional(v.record(v.string(), v.string())),
  },
  handler: async (ctx, { table, players, bots, leaders, lores, campaign, split, card, hints, versions }) => {
    const { db } = ctx;
    const people = await Promise.all(players.map(async (player) => ({ player, name: (await db.get("players", player))?.name })));
    const seats = shuffle([...people, ...bots.map((bot) => ({ bot }))], Math.random);
    if (seats.length < 2 || seats.length > (campaign ? 4 : 5)) throw new ConvexError(campaign ? "2 to 4 players" : "2 to 5 players");
    if (card && !setups(seats.length).some((s) => s.name === card)) throw new ConvexError("that setup card is for another player count");
    if (lores !== undefined && ![1, 2, 3, 4, 5].includes(lores)) throw new ConvexError("1 to 5 lore cards each");
    const seed = Math.floor(Math.random() * 2 ** 32);
    const id = await db.insert("games", { table, seed, seats, split, hints, versions, idle: true, ...(campaign ? { campaign } : { leaders, ...(leaders && { lores }), fixed: true, card }) });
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
    if (!decision.options[choice]) throw new ConvexError(`decision ${n} has no option ${choice}`);
    // picks in a row, like a battle's hits, each the same seat's
    let last = decision.options[choice];
    let turn = g.turn; // as of `last`: a pick not to seize comes before the turn
    if (then.length) {
      const h = g.clone();
      h.apply(decision.options[choice]);
      for (const t of then) {
        const d = h.decision();
        if (!d || d.seat !== seat || !d.options[t]) throw new ConvexError("not your decision");
        last = d.options[t];
        turn = h.turn;
        h.apply(last);
      }
    }
    // a turn that ran out of actions waits for its player, unless they chose to end it
    let held: number | undefined;
    if (turn?.seat === seat && last.kind !== "done") {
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
    if (n !== past.length || !undoTo(replay({ ...setup(game), bots: [] }, past), seat, bots).includes(to)) throw new ConvexError("that pick can't be taken back");
    await save(db, id, loaded, past.slice(0, to), loaded.bots.slice(0, to));
    await db.patch("games", id, { held: undefined, turn: seat });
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
    device: v.object({ width: v.number(), height: v.number(), screen: v.array(v.number()), ratio: v.number(), coarse: v.boolean(), hover: v.boolean(), input: v.optional(v.string()), browser: v.optional(v.string()) }),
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

/** Records that `player` opened a moment from `game`'s review. */
export const reviewed = mutation({
  args: { game: v.id("games"), player: v.id("players") },
  handler: async ({ db }, { game: id, player }) => {
    const seat = (await db.get("games", id))?.seats.findIndex((s) => "player" in s && s.player === player) ?? -1;
    const device = await db
      .query("devices")
      .withIndex("byGame", (q) => q.eq("game", id).eq("seat", seat))
      .unique();
    if (device && !device.reviewed) await db.patch("devices", device._id, { reviewed: true });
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
    const name = (await ctx.db.get("players", player))?.name;
    await ctx.db.patch("games", id, { seats: game.seats.map((s, i) => (i === seat ? { player, name } : s)) });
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

// TODO: drop after 2026-12-28. Pages loaded before 2026-12-21 still ask for it.
export const names = query({
  args: { game: v.id("games") },
  handler: async ({ db }, { game }) => (await db.get("games", game))?.seats.map((s) => ("player" in s ? (s.name ?? null) : null)) ?? [],
});
