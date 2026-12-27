import { v } from "convex/values";
import { mutation, query } from "./_generated/server.js";
import { settings } from "./schema.js";

const defaults = {
  bots: ["default" as const, "default" as const],
  leaders: false,
  lores: undefined,
  campaign: false,
  kit: undefined,
  halls: undefined,
  vaults: undefined,
  artifacts: undefined,
  politics: undefined,
  feature: undefined,
  split: true,
  card: undefined,
  hints: undefined,
};

/** What `table`'s next game will be. A table nobody changed has no document. */
export const get = query({
  args: { table: v.string() },
  handler: async ({ db }, { table }) => {
    const { bots, leaders, lores, campaign, kit, halls, vaults, artifacts, politics, feature, split, card, hints } =
      (await db
        .query("lobbies")
        .withIndex("byTable", (q) => q.eq("table", table))
        .unique()) ?? defaults;
    return { bots, leaders, lores, campaign, kit, halls, vaults, artifacts, politics, feature, split, card, hints };
  },
});

export const set = mutation({
  args: { table: v.string(), changes: v.object(settings).partial() },
  handler: async ({ db }, { table, changes }) => {
    const lobby = await db
      .query("lobbies")
      .withIndex("byTable", (q) => q.eq("table", table))
      .unique();
    if (lobby) await db.patch("lobbies", lobby._id, changes);
    else await db.insert("lobbies", { table, ...defaults, ...changes });
  },
});
