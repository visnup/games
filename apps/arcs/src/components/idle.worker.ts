import "../instrumentation-client.ts";
import type { Setup } from "../replay.ts";
import { type Past, pastOf } from "../past.ts";
import { decisions, type Point, type Reviewed } from "../plays.ts";
import { point, review } from "../review.ts";
import type { Stretch } from "../stretches.ts";
import { common } from "./results.ts";

export type Follow = { log: number[]; names: string[]; start?: { setup: Setup; engines: Stretch[]; seat: number; lines: number[]; plays: number[] } };
export type Found = { row: Point | Reviewed; log: number[]; line: boolean };

let setup: Setup;
let seat: number;
let names: string[] = [];
let log: number[] = [];
let lines = new Set<number>();
let plays = new Set<number>();
let all: ReturnType<typeof decisions> | undefined;
let past: Promise<Past | undefined>;
let working = false;

// Reviews a game while it's played, one decision at a time: everyone's lines first, then `seat`'s marks. Each message brings the newest log. An undo drops what it took back.
self.onmessage = ({ data }: MessageEvent<Follow>) => {
  if (data.start) {
    ({ setup, seat } = data.start);
    past = pastOf(setup, data.log, data.start.engines);
    lines = new Set(data.start.lines);
    plays = new Set(data.start.plays);
  } else {
    const n = common(log, data.log);
    for (const done of [lines, plays]) for (const x of done) if (x >= n) done.delete(x);
  }
  ({ log, names } = data);
  all = undefined;
  if (!working) work();
};

async function work() {
  working = true;
  const before = await past;
  all ??= decisions(setup, log, undefined, true, before);
  const line = all.find((x) => !lines.has(x.n));
  const next = line ?? all.find((x) => x.d.seat === seat && !plays.has(x.n));
  working = !!next;
  if (!next) return;
  const who = (s: number) => names[s] ?? `seat ${s + 1}`;
  const row = line ? point(setup, next, log[next.n], who) : review(setup, seat, next, log[next.n], who);
  (line ? lines : plays).add(next.n);
  self.postMessage({ row, log, line: !!line } satisfies Found);
  // lets a newer log in first
  setTimeout(work);
}
