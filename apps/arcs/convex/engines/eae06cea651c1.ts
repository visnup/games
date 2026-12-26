import { play } from "../../engines/ae06cea651c1.js";
import { internalQuery } from "../_generated/server.js";
import { handoff, leaving } from "../handoff.js";

/** Plays `picks` on engine ae06cea651c1 and hands the game on. */
export const leave = internalQuery({ args: leaving, returns: handoff, handler: async (_, { setup, picks, from }) => play(setup, picks, from).leave() });
