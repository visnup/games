import { Campaign } from "../campaign.ts";
import { replay, type Setup } from "../replay.ts";

// Plays a test game's bots off the page's thread: posts every tenth pick's number, chapter and Act, then the picks.
self.onmessage = ({ data: setup }: MessageEvent<Setup>) => {
  let n = 0;
  const { made } = replay(setup, [], {}, (g) => {
    if (++n % 10 === 0) self.postMessage({ n, chapter: g.chapter, act: g instanceof Campaign ? g.era : undefined });
  });
  self.postMessage({ made });
};
