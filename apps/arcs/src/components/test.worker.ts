import { Campaign } from "../campaign.ts";
import { fated } from "../fated.ts";
import type { Policy } from "../game.ts";
import { replay, type Setup } from "../replay.ts";

// Plays a test game's bots off the page's thread, up to `stop` picks if given: posts every tenth pick's number, chapter and Act, then the picks.
// The bots take any option in `take` when it's offered: a Fate by its id, or an option by its kind.
self.onmessage = ({ data: [setup, stop, take] }: MessageEvent<[Setup, number | undefined, string[]]>) => {
  const made: number[] = [];
  const done = new Error("stop");
  const medium = fated();
  const bots: Record<string, Policy> = take.length
    ? {
        "campaign default": {
          choose: (g, d) => {
            const i = d.options.findIndex((c) => take.includes(c.kind) || (c.kind === "fate" && take.includes(c.fate)));
            return i < 0 ? medium.choose(g, d) : i;
          },
        },
      }
    : {};
  try {
    replay(setup, [], bots, (g, d, choice) => {
      if (made.length === stop) throw done;
      made.push(d.options.indexOf(choice));
      if (made.length % 10 === 0) self.postMessage({ n: made.length, chapter: g.chapter, act: g instanceof Campaign ? g.era : undefined });
    });
  } catch (e) {
    if (e !== done) throw e;
  }
  self.postMessage({ made });
};
