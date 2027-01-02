import "../instrumentation-client.ts";
import type { Campaign } from "../campaign.ts";
import { haggle, type Trade } from "../haggle.ts";
import { pastOf, rerun } from "../past.ts";
import type { Setup } from "../replay.ts";
import type { Stretch } from "../stretches.ts";

export type Ask = { setup: Setup; log: number[]; engines: Stretch[]; to: number; trade: Trade; round: number; open: boolean };

// answers a trade off the page's thread: a reply plays hundreds of chapters out
self.onmessage = async ({ data: { setup, log, engines, to, trade, round, open } }: MessageEvent<Ask>) => {
  const { game, decision } = rerun(setup, log, await pastOf(setup, log, engines));
  self.postMessage(haggle(game as Campaign, decision!, to, trade, round, open));
};
