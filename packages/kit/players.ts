import { type DataModelFromSchemaDefinition, defineSchema, defineTable, type MutationBuilder, mutationGeneric, type QueryBuilder, queryGeneric } from "convex/server";
import { v } from "convex/values";

/** An app's `players` table: who sits where at each table, and when they last pinged. */
export const playersTable = defineTable({
  table: v.string(),
  seat: v.number(),
  lastSeen: v.number(),
  name: v.optional(v.string()),
}).index("byLastSeen", ["table", "lastSeen"]);

type DataModel = DataModelFromSchemaDefinition<ReturnType<typeof defineSchema<{ players: typeof playersTable }, true>>>;
const mutation = mutationGeneric as MutationBuilder<DataModel, "public">;
const query = queryGeneric as QueryBuilder<DataModel, "public">;

/** How long since a ping a player still counts as at the table. */
export const window = 30e3;

/** The Convex functions that seat people at a table of up to `seats`, for an app's `convex/players.ts`. A player keeps their seat until `keep` after their last ping, unless the table is full and someone new comes. */
export function players(seats: number, keep = window) {
  return {
    join: mutation({
      args: { table: v.string(), id: v.optional(v.id("players")) },
      handler: async ({ db }, { table, id }) => {
        const now = Date.now();
        const previous = id ? await db.get("players", id) : null;
        const returning = previous?.table === table ? previous : null;
        const active = await db
          .query("players")
          .withIndex("byLastSeen", (q) => q.eq("table", table).gt("lastSeen", now - keep))
          .collect();
        const taken = new Set(active.filter((p) => p._id !== returning?._id).map((p) => p.seat));
        let seat = returning && !taken.has(returning.seat) ? returning.seat : Array.from({ length: seats }, (_, n) => n).find((n) => !taken.has(n));
        if (seat === undefined) {
          // whoever has been away longest
          const [away] = active; // the index sorts by `lastSeen`
          if (away.lastSeen > now - window) return null;
          await db.patch("players", away._id, { lastSeen: 0 });
          seat = away.seat;
        }
        if (returning) {
          await db.patch("players", returning._id, { seat, lastSeen: now });
          return { id: returning._id, table, seat };
        }
        return { id: await db.insert("players", { table, seat, lastSeen: now }), table, seat };
      },
    }),
    ping: mutation({
      args: { id: v.id("players") },
      handler: ({ db }, { id }) => db.patch("players", id, { lastSeen: Date.now() }),
    }),
    rename: mutation({
      args: { id: v.id("players"), name: v.string() },
      handler: ({ db }, { id, name }) => db.patch("players", id, { name: name.trim().slice(0, 24) || undefined }),
    }),
    active: query({
      args: { table: v.string(), now: v.number() },
      handler: async ({ db }, { table, now }) =>
        (
          await db
            .query("players")
            .withIndex("byLastSeen", (q) => q.eq("table", table).gt("lastSeen", now - window))
            .collect()
        ).sort((a, b) => a.seat - b.seat),
    }),
  };
}
