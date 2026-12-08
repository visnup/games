import type { Policy } from "../src/game.ts";

/** Candidate changes to the default, each measured against it. A variant that wins moves into `STEPS`; one that loses is deleted, its result kept in the README. */
export const VARIANTS: Record<string, Policy> = {};
