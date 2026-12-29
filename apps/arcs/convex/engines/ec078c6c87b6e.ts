import { play } from "../../engines/c078c6c87b6e.js";
import { internalQuery } from "../_generated/server.js";
import { handoff, leaving } from "../handoff.js";

/** Plays `picks` on engine c078c6c87b6e and hands the game on. */
export const leave = internalQuery({ args: leaving, returns: handoff, handler: async (_, { setup, picks, from }) => play(setup, picks, from).leave() });
