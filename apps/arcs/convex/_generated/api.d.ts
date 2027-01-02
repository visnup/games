/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as accounts from "../accounts.js";
import type * as bots from "../bots.js";
import type * as chats from "../chats.js";
import type * as engines_e0ef3d5f3aa2c from "../engines/e0ef3d5f3aa2c.js";
import type * as engines_e1ccbba6b28f5 from "../engines/e1ccbba6b28f5.js";
import type * as engines_e628ac3ea03be from "../engines/e628ac3ea03be.js";
import type * as engines_e62e22c3de504 from "../engines/e62e22c3de504.js";
import type * as engines_e63cb7799ad69 from "../engines/e63cb7799ad69.js";
import type * as engines_e6b6e20137b0d from "../engines/e6b6e20137b0d.js";
import type * as engines_e6fa81e73afbe from "../engines/e6fa81e73afbe.js";
import type * as engines_e703b1c247648 from "../engines/e703b1c247648.js";
import type * as engines_e79566c6a8665 from "../engines/e79566c6a8665.js";
import type * as engines_e7c8a2c0c673d from "../engines/e7c8a2c0c673d.js";
import type * as engines_e8c5b52d7596d from "../engines/e8c5b52d7596d.js";
import type * as engines_e8d6e14f87581 from "../engines/e8d6e14f87581.js";
import type * as engines_e8d8cd704db96 from "../engines/e8d8cd704db96.js";
import type * as engines_e96771e4e3cfa from "../engines/e96771e4e3cfa.js";
import type * as engines_e9fb99a59beab from "../engines/e9fb99a59beab.js";
import type * as engines_ea29b3b79c536 from "../engines/ea29b3b79c536.js";
import type * as engines_eae06cea651c1 from "../engines/eae06cea651c1.js";
import type * as engines_ec078c6c87b6e from "../engines/ec078c6c87b6e.js";
import type * as engines_ec7ca8a361060 from "../engines/ec7ca8a361060.js";
import type * as engines_eceac9b61079d from "../engines/eceac9b61079d.js";
import type * as engines_ecec3b0e5fdd2 from "../engines/ecec3b0e5fdd2.js";
import type * as engines_ed9541c7868fa from "../engines/ed9541c7868fa.js";
import type * as engines_ede6209e03b67 from "../engines/ede6209e03b67.js";
import type * as errors from "../errors.js";
import type * as games from "../games.js";
import type * as haggles from "../haggles.js";
import type * as handoff from "../handoff.js";
import type * as lobbies from "../lobbies.js";
import type * as owner from "../owner.js";
import type * as passkeys from "../passkeys.js";
import type * as players from "../players.js";
import type * as reviews from "../reviews.js";
import type * as tables from "../tables.js";
import type * as test from "../test.js";
import type * as usage from "../usage.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  accounts: typeof accounts;
  bots: typeof bots;
  chats: typeof chats;
  "engines/e0ef3d5f3aa2c": typeof engines_e0ef3d5f3aa2c;
  "engines/e1ccbba6b28f5": typeof engines_e1ccbba6b28f5;
  "engines/e628ac3ea03be": typeof engines_e628ac3ea03be;
  "engines/e62e22c3de504": typeof engines_e62e22c3de504;
  "engines/e63cb7799ad69": typeof engines_e63cb7799ad69;
  "engines/e6b6e20137b0d": typeof engines_e6b6e20137b0d;
  "engines/e6fa81e73afbe": typeof engines_e6fa81e73afbe;
  "engines/e703b1c247648": typeof engines_e703b1c247648;
  "engines/e79566c6a8665": typeof engines_e79566c6a8665;
  "engines/e7c8a2c0c673d": typeof engines_e7c8a2c0c673d;
  "engines/e8c5b52d7596d": typeof engines_e8c5b52d7596d;
  "engines/e8d6e14f87581": typeof engines_e8d6e14f87581;
  "engines/e8d8cd704db96": typeof engines_e8d8cd704db96;
  "engines/e96771e4e3cfa": typeof engines_e96771e4e3cfa;
  "engines/e9fb99a59beab": typeof engines_e9fb99a59beab;
  "engines/ea29b3b79c536": typeof engines_ea29b3b79c536;
  "engines/eae06cea651c1": typeof engines_eae06cea651c1;
  "engines/ec078c6c87b6e": typeof engines_ec078c6c87b6e;
  "engines/ec7ca8a361060": typeof engines_ec7ca8a361060;
  "engines/eceac9b61079d": typeof engines_eceac9b61079d;
  "engines/ecec3b0e5fdd2": typeof engines_ecec3b0e5fdd2;
  "engines/ed9541c7868fa": typeof engines_ed9541c7868fa;
  "engines/ede6209e03b67": typeof engines_ede6209e03b67;
  errors: typeof errors;
  games: typeof games;
  haggles: typeof haggles;
  handoff: typeof handoff;
  lobbies: typeof lobbies;
  owner: typeof owner;
  passkeys: typeof passkeys;
  players: typeof players;
  reviews: typeof reviews;
  tables: typeof tables;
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
