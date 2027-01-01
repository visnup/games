import { type ObjectType, v } from "convex/values";
import { mutation, query, type QueryCtx } from "./_generated/server.js";
import { settings } from "./schema.js";

const defaults: ObjectType<typeof settings> = { bots: ["default", "default"], leaders: false, campaign: false, split: true };

export const settingsOf = ({ bots, leaders, lores, campaign, kit, halls, vaults, artifacts, politics, feature, split, card, hints, undo, people }: ObjectType<typeof settings>) => ({
  bots,
  leaders,
  lores,
  campaign,
  kit,
  halls,
  vaults,
  artifacts,
  politics,
  feature,
  split,
  card,
  hints,
  undo,
  people,
});

export const lobbyOf = (db: QueryCtx["db"], table: string) =>
  db
    .query("lobbies")
    .withIndex("byTable", (q) => q.eq("table", table))
    .unique();

/** How long someone alone has to look over the settings before the game starts itself. */
export const countdown = 60e3;

/** What `table`'s next game will be, and when it `starts` itself. A table nobody changed has no document. */
export const get = query({
  args: { table: v.string() },
  handler: async ({ db }, { table }) => {
    const lobby = await lobbyOf(db, table);
    return { ...settingsOf(lobby ?? defaults), starts: lobby?.starts };
  },
});

export const set = mutation({
  args: { table: v.string(), changes: v.object(settings).partial() },
  handler: async ({ db }, { table, changes }) => {
    const lobby = await lobbyOf(db, table);
    // a change restarts the countdown, and waiting for someone else ends it
    if (lobby) await db.patch("lobbies", lobby._id, { ...changes, ...(lobby.starts && { starts: "people" in changes ? undefined : Date.now() + countdown }) });
    else await db.insert("lobbies", { table, ...defaults, ...changes });
  },
});

/** Starts the new table `to` with the settings of `from`. */
export const copy = mutation({
  args: { from: v.string(), to: v.string() },
  handler: async ({ db }, { from, to }) => {
    const lobby = await lobbyOf(db, from);
    if (lobby && !(await lobbyOf(db, to))) await db.insert("lobbies", { table: to, ...settingsOf(lobby), people: undefined });
  },
});
