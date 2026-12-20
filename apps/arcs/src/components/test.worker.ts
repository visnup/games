import { Campaign } from "../campaign.ts";
import { replay, type Setup } from "../replay.ts";

// Plays a test game's bots off the page's thread, up to `stop` picks if given: posts every tenth pick's number, chapter and Act, then the picks.
self.onmessage = ({ data: [setup, stop] }: MessageEvent<[Setup, number | undefined]>) => {
  const made: number[] = [];
  const done = new Error("stop");
  try {
    replay(setup, [], {}, (g, d, choice) => {
      if (made.length === stop) throw done;
      made.push(d.options.indexOf(choice));
      if (made.length % 10 === 0) self.postMessage({ n: made.length, chapter: g.chapter, act: g instanceof Campaign ? g.era : undefined });
    });
  } catch (e) {
    if (e !== done) throw e;
  }
  self.postMessage({ made });
};
