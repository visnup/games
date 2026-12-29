import { v } from "convex/values";
import type { Doc } from "./_generated/dataModel.js";
import { accountOf } from "./accounts.js";
import { query, type QueryCtx } from "./_generated/server.js";

/** Whether `key`, which opens `account`, signed in with a passkey to the one `OWNER` names. The account's bare browser id isn't enough: device reports hold those. A local backend with no `OWNER` lets anyone in. */
export function owns(key: string, account: Doc<"accounts"> | null) {
  const { OWNER, CONVEX_CLOUD_URL } = process.env;
  if (!OWNER) return !!CONVEX_CLOUD_URL?.startsWith("http://127.0.0.1:");
  return key.includes(".") && account?._id === OWNER;
}

export const mine = query({ args: { key: v.string() }, handler: async (ctx, { key }) => owns(key, await accountOf(ctx, key)) });

/** Throws unless `key` is the site's owner's. */
export async function owner(ctx: QueryCtx, key: string) {
  if (!owns(key, await accountOf(ctx, key))) throw new Error("Not allowed");
}
