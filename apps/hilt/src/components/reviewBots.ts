import type { Policy } from "../game.ts";
import { learned } from "../learned.ts";
import type { Setup } from "../replay.ts";
import { STRATEGIES } from "../strategies.ts";
import { unpack } from "kit/trees.ts";

/** The bots a review plays on with. Hard plays by the 200-tree model, loaded only when a game has one. */
export async function reviewBots(setup: Setup) {
  const bots: Record<string, Policy> = { "first default": STRATEGIES["first default"](0) };
  if (setup.bots.includes("learned")) bots.learned = learned(unpack((await import("../packed/rollout.ts")).default));
  return bots;
}
