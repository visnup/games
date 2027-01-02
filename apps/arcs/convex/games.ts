import { ConvexError, type ObjectType, v } from "convex/values";
import { allot } from "../src/colors.ts";
import { type Game, shuffle } from "../src/game.ts";
import { gameOf, most } from "../src/lobby.ts";
import { setups } from "../src/map.ts";
import type { Campaign } from "../src/campaign.ts";
import { propose } from "../src/propose.ts";
import { FEATURES } from "../src/features.ts";
import { POLITICS } from "../src/politics.ts";
import { replay, setup, standing, undoTo } from "../src/replay.ts";
import { ENGINE, extend, FIRST, type Start, startOf, type Stretch, stretchesOf, UPDATED } from "../src/stretches.ts";
import { internal } from "./_generated/api.js";
import type { Doc, Id } from "./_generated/dataModel";
import { internalMutation, internalQuery, mutation, query, type MutationCtx, type QueryCtx } from "./_generated/server.js";
import { window } from "kit/players.ts";
import { leaveBy } from "./handoff.js";
import { countdown, lobbyOf, settingsOf } from "./lobbies.js";
import { kept } from "./players.js";
import { bot, options } from "./schema.js";
import { seatOf } from "./tables.js";

/** `game` after `picks`, with no bot playing on. */
const after = (game: Doc<"games">, picks: number[], start?: Start) => replay({ ...setup(game), bots: [] }, picks, {}, undefined, start);

/** What `g` waits on, for `step` in the schema. */
const stepOf = (g: Game, held?: number) => {
  if (g.over) return undefined;
  if (held !== undefined) return "confirm";
  const t = g.stack.at(-1)?.t;
  return t === "act" ? (g.turn!.prelude ? "prelude" : "pips") : t;
};

/**
 * Checks `made`, picks by people or bots, by replaying with them, then saves them. When a bot is up
 * next, `bots` picks for it in an action, which has the time to search that a mutation lacks.
 */
async function play({ db, scheduler }: MutationCtx, game: Doc<"games">, past: Log, made: number[], bot = false, held = game.held) {
  const log = past.picks;
  let replayed;
  try {
    replayed = after(game, [...log, ...made], past.start);
  } catch (e) {
    throw new ConvexError(String(e)); // else the client sees only "Server Error"
  }
  const { game: g, decision } = replayed;
  if (made.length) await save(db, game._id, past, { picks: [...log, ...made], bots: [...past.bots, ...made.map(() => bot)], engines: extend(past.engines, log.length) });
  const { progress, power } = standing(g);
  const turn = held ?? decision?.seat;
  const step = stepOf(g, held);
  const changes = {
    ...(made.length && { last: Date.now() }),
    ...(made.length && !bot && game.idle && { idle: undefined }),
    ...(g.over && { winner: g.winner }),
    ...(held !== game.held && { held }),
    ...(turn !== game.turn && { turn }),
    ...(step !== game.step && { step }),
    ...(JSON.stringify(progress) !== JSON.stringify(game.progress) && { progress }),
    ...(String(power) !== String(game.power) && { power }),
  };
  if (Object.keys(changes).length) await db.patch("games", game._id, changes);
  if (held === undefined && decision && "bot" in game.seats[decision.seat]) await scheduler.runAfter(0, internal.bots.play, { game: game._id, n: log.length + made.length });
}

export const state = internalQuery({
  args: { game: v.id("games") },
  handler: async ({ db }, { game }) => ({ game: (await db.get("games", game))!, ...(await picksOf(db, game)) }),
});

/** Saves the bots' `picks` from decision `n`, unless the game has moved on since or someone took a seat. */
export const record = internalMutation({
  args: { game: v.id("games"), n: v.number(), picks: v.array(v.number()), seats: v.string(), engine: v.string() },
  handler: async (ctx, { game: id, n, picks, seats, engine }) => {
    const game = (await ctx.db.get("games", id))!;
    const past = await load(ctx, game);
    // bots that started before a deploy picked from the old engine's options
    if (engine !== ENGINE) return void (await ctx.scheduler.runAfter(0, internal.bots.play, { game: id, n: past.picks.length }));
    if (past.picks.length !== n || JSON.stringify(game.seats) !== seats) return;
    await play(ctx, game, past, picks, true);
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
    const live = games.filter((g) => g.winner === undefined && !g.dropped && (g.last! > since || g.seats.filter((s) => "player" in s).length > 1));
    return Promise.all(live.map(async (game) => ({ game, ...(await picksOf(db, game._id)) })));
  },
});

type Log = { _id?: Id<"logs">; picks: number[]; bots: boolean[]; engines: Stretch[]; start?: Start };

/** `game`'s log. A game nobody picked in yet has none. */
async function read(db: QueryCtx["db"], game: Id<"games">): Promise<Log> {
  const log = await db
    .query("logs")
    .withIndex("byGame", (q) => q.eq("game", game))
    .unique();
  return { picks: [], bots: [], ...log, engines: stretchesOf(log ?? { picks: [] }) };
}

/** `game`'s log, and where this engine takes it over. */
async function load(ctx: QueryCtx, game: Doc<"games">): Promise<Log> {
  const log = await read(ctx.db, game._id);
  return { ...log, start: await startOf({ ...setup(game), bots: [] }, log.picks, log.engines, leaveBy(ctx)) };
}

/** `table`'s newest game. */
const latest = (db: QueryCtx["db"], table: string) =>
  db
    .query("games")
    .withIndex("byTable", (q) => q.eq("table", table))
    .order("desc")
    .first();

const picksOf = async (db: QueryCtx["db"], game: Id<"games">) => {
  const { picks, engines } = await read(db, game);
  return { log: picks, engines };
};

/** Refuses a page built with another engine: its option numbers may not be this one's. */
function sameEngine(engine: string = FIRST) {
  if (engine !== ENGINE) throw new ConvexError(UPDATED);
}

async function save(db: MutationCtx["db"], game: Id<"games">, { _id }: Log, log: Pick<Log, "picks" | "bots" | "engines">) {
  if (_id) await db.patch("logs", _id, log);
  else await db.insert("logs", { game, ...log });
}

const starting = { table: v.string(), players: v.array(v.id("players")), bots: v.array(bot), ...options, versions: v.optional(v.record(v.string(), v.string())) };

/** Starts a game at a table, which then waits for nobody. */
async function deal(ctx: MutationCtx, { table, players, bots, leaders, lores, campaign, kit, halls, vaults, artifacts, politics, feature, split, card, hints, undo, versions }: ObjectType<typeof starting>) {
  const { db } = ctx;
  const docs = await Promise.all(players.map((player) => db.get("players", player)));
  const colors = allot(
    docs.map((p) => p?.color),
    campaign,
  );
  const people = players.map((player, i) => ({ player, name: docs[i]?.name, color: colors[i] }));
  const seats = shuffle([...people, ...bots.map((bot) => ({ bot }))], Math.random);
  if (seats.length < 2 || seats.length > (campaign ? 4 : 5)) throw new ConvexError(campaign ? "2 to 4 players" : "2 to 5 players");
  if (card && !setups(seats.length).some((s) => s.name === card)) throw new ConvexError("that setup card is for another player count");
  if (lores !== undefined && ![1, 2, 3, 4, 5].includes(lores)) throw new ConvexError("1 to 5 lore cards each");
  if (politics && politics !== "random" && !POLITICS.some((x) => x.id === politics)) throw new ConvexError("no such Politics card");
  if (feature && feature !== "random" && !FEATURES.some((x) => x.id === feature)) throw new ConvexError("no such Reach Feature");
  const seed = Math.floor(Math.random() * 2 ** 32);
  const id = await db.insert("games", {
    table,
    seed,
    seats,
    split,
    hints,
    undo,
    versions,
    idle: true,
    ...(campaign
      ? { campaign, ...(kit && { kit, ...(halls && { halls }) }) }
      : { leaders, ...(leaders && { lores, ...(artifacts && { artifacts }) }), ...(vaults && { vaults }), ...(politics && { politics }), ...(feature && { feature }), fixed: true, card }),
  });
  await play(ctx, (await db.get("games", id))!, { picks: [], bots: [], engines: [] }, []);
  const lobby = await lobbyOf(db, table);
  if (lobby?.people) await db.patch("lobbies", lobby._id, { people: undefined, starts: undefined });
  return id;
}

export const start = mutation({ args: starting, handler: deal });

/** The lobby of a table that waited for people who all have a seat now, and those people, if no game is on there. */
async function full(db: QueryCtx["db"], table: string) {
  const lobby = await lobbyOf(db, table);
  if (!lobby?.people) return null;
  const last = await latest(db, table);
  if (last && !last.dropped && last.winner === undefined) return null;
  const people = await kept(db, table, Date.now());
  return people.length >= Math.max(2, lobby.people) && people.length <= (lobby.campaign ? 4 : most) ? { lobby, people } : null;
}

/** As someone sits down at `table`: once everyone it waits for has a seat, counts down to its game if nobody else is there. With someone else there, they press Start. */
export const fill = mutation({
  args: { table: v.string(), versions: v.optional(v.record(v.string(), v.string())) },
  handler: async (ctx, { table, versions }) => {
    const ready = await full(ctx.db, table);
    if (!ready) return;
    const { lobby, people } = ready;
    const now = Date.now();
    const company = people.filter((p) => p.lastSeen > now - window).length > 1;
    if (company) await ctx.db.patch("lobbies", lobby._id, { starts: undefined });
    else if (!lobby.starts) {
      await ctx.db.patch("lobbies", lobby._id, { starts: now + countdown });
      await ctx.scheduler.runAfter(countdown, internal.games.launch, { table, versions });
    }
  },
});

/** Starts `table`'s game with its lobby's settings once its countdown ends, whether or not anyone is still there. */
export const launch = internalMutation({
  args: { table: v.string(), versions: v.optional(v.record(v.string(), v.string())) },
  handler: async (ctx, { table, versions }) => {
    const lobby = await lobbyOf(ctx.db, table);
    if (!lobby?.starts) return;
    if (lobby.starts > Date.now()) return void (await ctx.scheduler.runAt(lobby.starts, internal.games.launch, { table, versions }));
    const ready = await full(ctx.db, table);
    if (ready) await deal(ctx, { ...gameOf(settingsOf(lobby), ready.people.length), table, players: ready.people.map((p) => p._id), versions });
    else await ctx.db.patch("lobbies", lobby._id, { starts: undefined });
  },
});

/** Saves how long `seat` took over the pick that `game`, as it was, waited on. */
async function time({ db }: MutationCtx, { _id, _creationTime, last = _creationTime, step }: Doc<"games">, seat: number) {
  const device = await db
    .query("devices")
    .withIndex("byGame", (q) => q.eq("game", _id).eq("seat", seat))
    .unique();
  if (!device || !step) return;
  const { paces = {} } = device;
  await db.patch("devices", device._id, { paces: { ...paces, [step]: [...(paces[step] ?? []), Math.round((Date.now() - last) / 100) / 10] } });
}

/** Makes `player`'s pick at decision `n`, which must be the one the game waits on. */
export const decide = mutation({
  args: { game: v.id("games"), player: v.id("players"), n: v.number(), choice: v.number(), then: v.optional(v.array(v.number())), engine: v.optional(v.string()) },
  handler: async (ctx, { game: id, player, n, choice, then = [], engine }) => {
    sameEngine(engine);
    const { db } = ctx;
    const game = (await db.get("games", id))!;
    if (game.winner !== undefined || game.dropped) throw new ConvexError("the game is over");
    const loaded = await load(ctx, game);
    const past = loaded.picks;
    if (n !== past.length) throw new ConvexError("that decision has been made");
    if (game.held !== undefined) throw new ConvexError("the last turn isn't confirmed");
    const { game: g, decision } = replay(setup(game), past, {}, undefined, loaded.start);
    const seat = seatOf(game, player);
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
      const next = after(game, [...past, choice, ...then], loaded.start);
      if (next.decision && next.decision.seat !== seat && next.game.turn?.seat !== seat) held = seat;
    }
    await play(ctx, game, loaded, [choice, ...then], false, held);
    await time(ctx, game, seat);
  },
});

/** Makes the trade that seats `from` and `to` agreed on at a Summit: one offered it last, and `player` takes it. */
export const strike = mutation({
  args: { game: v.id("games"), player: v.id("players"), n: v.number(), summit: v.string(), from: v.number(), to: v.number(), engine: v.optional(v.string()) },
  handler: async (ctx, { game: id, player, n, summit, from, to, engine }) => {
    sameEngine(engine);
    const game = (await ctx.db.get("games", id))!;
    if (game.winner !== undefined || game.dropped) throw new ConvexError("the game is over");
    const loaded = await load(ctx, game);
    if (n !== loaded.picks.length) throw new ConvexError("that decision has been made");
    const haggle = await ctx.db
      .query("haggles")
      .withIndex("bySummit", (q) => q.eq("game", id).eq("summit", summit).eq("from", from).eq("to", to))
      .unique();
    const last = haggle?.lines.at(-1);
    const seat = seatOf(game, player);
    if (!last || last.n !== n || last.says !== "offer" || last.seat === seat || ![from, to].includes(seat)) throw new ConvexError("nobody offered that");
    const { game: g, decision } = after(game, loaded.picks, loaded.start);
    const put = decision?.seat === from && propose(g as Campaign, decision, to, [last.trade.give, last.trade.get], String);
    const accept = put && put.decision?.seat === to ? put.decision.options.findIndex((c) => c.kind === "answer" && c.accept) : -1;
    if (!put || accept < 0) throw new ConvexError("that trade can't be made");
    await play(ctx, game, loaded, [...put.picks, accept]);
  },
});

/** Sends `game`'s table back to its lobby at `player`'s asking, if no person has picked yet. */
export const drop = mutation({
  args: { game: v.id("games"), player: v.id("players") },
  handler: async ({ db }, { game: id, player }) => {
    const game = (await db.get("games", id))!;
    if (game.idle && seatOf(game, player) >= 0) await db.patch("games", id, { dropped: true });
  },
});

/** Drops `game` like `drop`, and starts another at its table with the same people, bots and settings. */
export const redeal = mutation({
  args: { game: v.id("games"), player: v.id("players") },
  handler: async (ctx, { game: id, player }) => {
    const { db } = ctx;
    const game = (await db.get("games", id))!;
    if (!game.idle || game.dropped || seatOf(game, player) < 0) return;
    await db.patch("games", id, { dropped: true });
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { _id, _creationTime, last, turn, step, held, progress, power, winner, ...settings } = game;
    const next = await db.insert("games", { ...settings, seed: Math.floor(Math.random() * 2 ** 32), seats: shuffle(game.seats, Math.random) });
    await play(ctx, (await db.get("games", next))!, { picks: [], bots: [], engines: [] }, []);
  },
});

/** Ends `player`'s held turn. */
export const confirm = mutation({
  args: { game: v.id("games"), player: v.id("players") },
  handler: async (ctx, { game: id, player }) => {
    const game = (await ctx.db.get("games", id))!;
    const seat = seatOf(game, player);
    if (game.held === undefined || game.held !== seat) return;
    await ctx.db.patch("games", id, { held: undefined });
    await play(ctx, { ...game, held: undefined }, await load(ctx, game), []);
  },
});

/** Takes `player`'s game back to before their pick `to`, if its table lets them. */
export const undo = mutation({
  args: { game: v.id("games"), player: v.id("players"), n: v.number(), to: v.number(), engine: v.optional(v.string()) },
  handler: async (ctx, { game: id, player, n, to, engine }) => {
    sameEngine(engine);
    const { db } = ctx;
    const game = (await db.get("games", id))!;
    const loaded = await load(ctx, game);
    const past = loaded.picks;
    const seat = seatOf(game, player);
    const { bots } = setup(game);
    if (n !== past.length || !undoTo(after(game, past, loaded.start), seat, bots, game.undo).includes(to)) throw new ConvexError("that pick can't be taken back");
    const picks = past.slice(0, to);
    await save(db, id, loaded, { picks, bots: loaded.bots.slice(0, to), engines: loaded.engines });
    const { game: g } = after(game, picks, loaded.start);
    await db.patch("games", id, { held: undefined, turn: seat, step: stepOf(g), ...standing(g) });
  },
});

/** Plays any bots that are up, in case one stalled. */
export const nudge = mutation({
  args: { game: v.id("games") },
  handler: async (ctx, { game: id }) => {
    const game = (await ctx.db.get("games", id))!;
    if (game.winner === undefined) await play(ctx, game, await load(ctx, game), []);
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
    const seat = game ? seatOf(game, player) : -1;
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
    const game = await db.get("games", id);
    const seat = game ? seatOf(game, player) : -1;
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
    if (seatOf(game, player) < 0 || !(await gone(ctx, game, seat))) return;
    const seats = game.seats.map((s, i) => (i === seat ? { bot: "default" as const, color: s.color } : s));
    const held = game.held === seat ? undefined : game.held;
    await ctx.db.patch("games", id, { seats, held });
    await play(ctx, { ...game, seats, held }, await load(ctx, game), []);
  },
});

/** Gives `seat`, a bot's or a gone person's, to `player`, who's watching. */
export const take = mutation({
  args: { game: v.id("games"), player: v.id("players"), seat: v.number() },
  handler: async (ctx, { game: id, player, seat }) => {
    const game = (await ctx.db.get("games", id))!;
    if (seatOf(game, player) >= 0 || game.winner !== undefined || !game.seats[seat] || !("bot" in game.seats[seat] || (await gone(ctx, game, seat)))) return;
    const name = (await ctx.db.get("players", player))?.name;
    await ctx.db.patch("games", id, { seats: game.seats.map((s, i) => (i === seat ? { player, name, color: s.color } : s)) });
  },
});

export const get = query({
  args: { table: v.string() },
  handler: async ({ db }, { table }) => {
    const game = await latest(db, table);
    if (!game || game.dropped) return null;
    return { ...game, ...(await picksOf(db, game._id)) };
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
    return game ? { ...game, ...(await picksOf(db, game._id)) } : null;
  },
});
