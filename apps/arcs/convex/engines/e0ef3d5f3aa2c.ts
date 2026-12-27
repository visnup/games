import { play } from "../../engines/0ef3d5f3aa2c.js";
import { internalQuery } from "../_generated/server.js";
import { handoff, leaving } from "../handoff.js";

/** Plays `picks` on engine 0ef3d5f3aa2c and hands the game on. */
export const leave = internalQuery({ args: leaving, returns: handoff, handler: async (_, { setup, picks, from }) => play(setup, picks, from).leave() });
