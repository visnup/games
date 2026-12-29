import "../instrumentation-client.ts";
import type { Setup } from "../replay.ts";
import { pastOf } from "../past.ts";
import { decisions } from "../plays.ts";
import { point, review } from "../review.ts";
import type { Stretch } from "../stretches.ts";

let next: (j: number) => void;

// Plays out a finished game's decisions off the page's thread: what each did to everyone's Power, or with a seat, a review of theirs. The first message is the game, which it answers with null. Each one after is a decision.
self.onmessage = async ({ data }: MessageEvent<[Setup, number[], string[], number | undefined, Stretch[]] | number>) => {
  if (typeof data === "number") return next(data);
  const [setup, log, names, seat, engines] = data;
  const all = decisions(setup, log, seat, true, await pastOf(setup, log, engines));
  const who = (s: number) => names[s] ?? `seat ${s + 1}`;
  next = (j) => self.postMessage(seat === undefined ? point(setup, all[j], log[all[j].n], who) : review(setup, seat, all[j], log[all[j].n], who));
  self.postMessage(null);
};
