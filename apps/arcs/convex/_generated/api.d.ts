/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as bots from "../bots.js";
import type * as chats from "../chats.js";
import type * as errors from "../errors.js";
import type * as feedback from "../feedback.js";
import type * as games from "../games.js";
import type * as lobbies from "../lobbies.js";
import type * as owner from "../owner.js";
import type * as players from "../players.js";
import type * as reviews from "../reviews.js";
import type * as test from "../test.js";
import type * as usage from "../usage.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  bots: typeof bots;
  chats: typeof chats;
  errors: typeof errors;
  feedback: typeof feedback;
  games: typeof games;
  lobbies: typeof lobbies;
  owner: typeof owner;
  players: typeof players;
  reviews: typeof reviews;
  test: typeof test;
  usage: typeof usage;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {};
