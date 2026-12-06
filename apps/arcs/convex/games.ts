import { v } from "convex/values";
import { shuffle } from "../src/game.ts";
import { expert } from "../src/search.ts";
import { replay, setup } from "../src/replay.ts";
import type { Doc, Id } from "./_generated/dataModel";
import { mutation, query, type MutationCtx, type QueryCtx } from "./_generated/server.js";
import { window } from "./players.js";
import { bot } from "./schema.js";

/** Checks `made`, people's new picks, by replaying with them, then saves them and the bots' picks up to the next person's. */
async function play(db: MutationCtx["db"], game: Doc<"games">, log: number[], made: number[]) {
  const { game: g, made: bots } = replay(setup(game), [...log, ...made], { hard: expert });
  const saved = [...made.map((choice) => ({ choice, bot: false })), ...bots.map((choice) => ({ choice, bot: true }))];
  for (const [i, d] of saved.entries()) await db.insert("decisions", { game: game._id, n: log.length + i, ...d });
  if (g.over) await db.patch("games", game._id, { winner: g.winner });
}

const log = async (db: QueryCtx["db"], game: Id<"games">) =>
  (
    await db
      .query("decisions")
      .withIndex("byGame", (q) => q.eq("game", game))
      .collect()
  ).map((d) => d.choice);

export const start = mutation({
  args: { table: v.string(), players: v.array(v.id("players")), bots: v.array(bot) },
  handler: async ({ db }, { table, players, bots }) => {
    const seats = shuffle([...players.map((player) => ({ player })), ...bots.map((bot) => ({ bot }))], Math.random);
    if (seats.length < 2 || seats.length > 4) throw new Error("2 to 4 players");
    const seed = Math.floor(Math.random() * 2 ** 32);
    const id = await db.insert("games", { table, seed, seats });
    await play(db, (await db.get("games", id))!, [], []);
    return id;
  },
});

/** Makes `player`'s pick at decision `n`, which must be the one the game waits on. */
export const decide = mutation({
  args: { game: v.id("games"), player: v.id("players"), n: v.number(), choice: v.number() },
  handler: async ({ db }, { game: id, player, n, choice }) => {
    const game = (await db.get("games", id))!;
    if (game.winner !== undefined) throw new Error("the game is over");
    const past = await log(db, id);
    if (n !== past.length) throw new Error("that decision has been made");
    const { decision } = replay(setup(game), past);
    const seat = game.seats.findIndex((s) => "player" in s && s.player === player);
    if (!decision || decision.seat !== seat) throw new Error("not your decision");
    await play(db, game, past, [choice]);
  },
});

/** Seats a bot for every player who's stopped pinging, and plays any bots that are up. */
export const replaceGone = mutation({
  args: { game: v.id("games") },
  handler: async ({ db }, { game: id }) => {
    const game = (await db.get("games", id))!;
    if (game.winner !== undefined) return;
    const now = Date.now();
    let seats = await Promise.all(
      game.seats.map(async (s) => {
        if (!("player" in s)) return s;
        const p = await db.get("players", s.player);
        return p && p.lastSeen > now - window ? s : { bot: "default" as const };
      }),
    );
    // the last person at the table keeps their seat, gone or not
    if (!seats.some((s) => "player" in s)) seats = game.seats;
    if (seats.some((s, i) => s !== game.seats[i])) await db.patch("games", id, { seats });
    await play(db, { ...game, seats }, await log(db, id), []);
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
    const names = await Promise.all(game.seats.map(async (s) => ("player" in s ? ((await db.get("players", s.player))?.name ?? null) : null)));
    return { ...game, log: await log(db, game._id), names };
  },
});
