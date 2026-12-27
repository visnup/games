import { Campaign } from "../campaign.ts";
import { fated } from "../fated.ts";
import type { Policy } from "../game.ts";
import { defaultPolicy } from "../players.ts";
import { replay, type Setup } from "../replay.ts";

// Plays a test game's bots off the page's thread, up to `stop` picks if given: posts every tenth pick's number, chapter and Act, then the picks.
// It replays `cached` picks first, and the bots go on from there. Cached picks that no longer replay start the bots over.
// The bots take any option in `take` when it's offered: a Fate, or a leader or lore card, by its id, or an option by its kind.
self.onmessage = ({ data: [setup, stop, take, cached] }: MessageEvent<[Setup, number | undefined, string[], number[]]>) => {
  let made: number[] = [];
  const done = new Error("stop");
  const medium = fated();
  const taker = (bot: Policy): Policy => ({
    choose: (g, d) => {
      const i = d.options.findIndex((c) => take.includes(c.kind) || (c.kind === "fate" && take.includes(c.fate)) || (c.kind === "draft" && take.includes(c.card)));
      return i < 0 ? bot.choose(g, d) : i;
    },
  });
  const bots: Record<string, Policy> = take.length ? { "campaign default": taker(medium), default: taker(defaultPolicy) } : {};
  const play = (log: number[]) => {
    made = [];
    try {
      replay(setup, log, bots, (g, d, choice) => {
        if (made.length === stop) throw done;
        made.push(d.options.indexOf(choice));
        if (made.length % 10 === 0) self.postMessage({ n: made.length, chapter: g.chapter, act: g instanceof Campaign ? g.era : undefined });
      });
    } catch (e) {
      if (e !== done) throw e;
    }
  };
  try {
    play(cached.slice(0, stop));
  } catch {
    play([]);
  }
  self.postMessage({ made });
};
