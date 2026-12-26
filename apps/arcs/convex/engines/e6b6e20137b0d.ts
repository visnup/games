import { play } from "../../engines/6b6e20137b0d.js";
import { internalQuery } from "../_generated/server.js";
import { handoff, leaving } from "../handoff.js";

/** Plays `picks` on engine 6b6e20137b0d and hands the game on. */
export const leave = internalQuery({ args: leaving, returns: handoff, handler: async (_, { setup, picks, from }) => play(setup, picks, from).leave() });
