import "../instrumentation-client.ts";
import type { Campaign } from "../campaign.ts";
import { haggle, type Trade } from "../haggle.ts";
import { replay, type Setup } from "../replay.ts";

export type Ask = { setup: Setup; log: number[]; to: number; trade: Trade; round: number; open: boolean };

// answers a trade off the page's thread: a reply plays hundreds of chapters out
self.onmessage = ({ data: { setup, log, to, trade, round, open } }: MessageEvent<Ask>) => {
  const { game, decision } = replay({ ...setup, bots: [] }, log);
  self.postMessage(haggle(game as Campaign, decision!, to, trade, round, open));
};
