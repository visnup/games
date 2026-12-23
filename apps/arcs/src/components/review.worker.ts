import type { Setup } from "../replay.ts";
import { decisions, review } from "../review.ts";

let next: (j: number) => void;

// Plays out a finished game's decisions off the page's thread. The first message is the game, which it answers with null. Each one after is a decision to review.
self.onmessage = ({ data }: MessageEvent<[Setup, number[], number, string[]] | number>) => {
  if (typeof data === "number") return next(data);
  const [setup, log, seat, names] = data;
  const all = decisions(setup, log, seat, true);
  next = (j) => self.postMessage(review(setup, seat, all[j], log[all[j].n], (s) => names[s] ?? `seat ${s + 1}`));
  self.postMessage(null);
};
