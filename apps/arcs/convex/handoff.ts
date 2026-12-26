import { makeFunctionReference } from "convex/server";
import { v } from "convex/values";
import type { Handoff } from "../src/frozen.ts";
import type { Leave } from "../src/stretches.ts";
import type { ActionCtx } from "./_generated/server.js";

/** What one engine leaves the next (`src/frozen.ts`). */
export const handoff = v.object({ board: v.string(), draws: v.number() });
/** A setup and the picks to play, for `engines/`. */
export const leaving = { setup: v.any(), picks: v.array(v.number()), from: v.optional(handoff) };

/** Runs an earlier engine. Each is a query in its own file, so a call loads only those its game needs. Mutations can't `import()`. */
export const leaveBy =
  (ctx: Pick<ActionCtx, "runQuery">): Leave =>
  (engine, setup, picks, from) =>
    ctx.runQuery(makeFunctionReference<"query", { setup: unknown; picks: number[]; from?: Handoff }, Handoff>(`engines/e${engine}:leave`), { setup, picks, from });
