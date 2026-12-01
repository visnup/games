import type { Choice, Setup } from "../replay.ts";
import { deals, review } from "../review.ts";
import { reviewBots } from "./reviewBots.ts";

// Plays out its share of a finished game's decisions off the page's thread, posting each as it's
// done, then null.
self.onmessage = async ({ data: [setup, log, seat, part] }: MessageEvent<[Setup, Choice[], number, [number, number]]>) => {
  const bots = await reviewBots(setup);
  for (const r of review(setup, log, seat, { deals: deals(setup), bots, part })) self.postMessage(r);
  self.postMessage(null);
};
