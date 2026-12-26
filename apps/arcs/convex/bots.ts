import { v } from "convex/values";
import { replay, setup } from "../src/replay.ts";
import { campaignExpert } from "../src/campaign-search.ts";
import { easy } from "../src/easy.ts";
import { expert } from "../src/search.ts";
import { ENGINE, startOf } from "../src/stretches.ts";
import { internal } from "./_generated/api.js";
import { internalAction } from "./_generated/server.js";
import { leaveBy } from "./handoff.js";

// on its own, so a person's pick doesn't load Hard's models: every call loads its whole module
/** The bots' picks from decision `n` up to the next person's. */
export const play = internalAction({
  args: { game: v.id("games"), n: v.number() },
  handler: async (ctx, { game: id, n }) => {
    const { game, log, engines } = await ctx.runQuery(internal.games.state, { game: id });
    if (log.length !== n || game.winner !== undefined) return;
    const start = Date.now();
    let made: number[];
    try {
      ({ made } = replay(setup(game), log, { easy, hard: expert, "campaign hard": campaignExpert }, undefined, await startOf({ ...setup(game), bots: [] }, log, engines, leaveBy(ctx))));
    } catch (e) {
      await ctx.runMutation(internal.errors.bot, { message: String(e), stack: e instanceof Error ? e.stack : undefined, game: id });
      throw e;
    }
    console.log(`bots: ${made.length} picks in ${Date.now() - start} ms${game.campaign ? ", campaign" : ""}`);
    if (made.length) await ctx.runMutation(internal.games.record, { game: id, n, picks: made, seats: JSON.stringify(game.seats), engine: ENGINE });
  },
});
