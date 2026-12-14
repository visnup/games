import type { Setup } from "../replay.ts";
import { review } from "../review.ts";

// Plays out its share of a finished game's decisions off the page's thread, posting each as it's done, then null.
self.onmessage = ({ data: [setup, log, seat, part, names] }: MessageEvent<[Setup, number[], number, [number, number], string[]]>) => {
  for (const r of review(setup, log, seat, { part, who: (s) => names[s] ?? `seat ${s + 1}` })) self.postMessage(r);
  self.postMessage(null);
};
