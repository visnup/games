import { useEffect, useMemo, useRef, useState } from "react";
import type { Setup } from "../replay.ts";
import { DEALS, decisions, type Reviewed } from "../review.ts";
import { WithIcons } from "./Resource";
import { SEATS } from "./seats";

const signed = (x: number) => `${x >= 0 ? "+" : "−"}${Math.abs(x).toFixed(1)}`;

/** What a saved review depends on: the engine and the bots, by hash. */
const VERSION = JSON.stringify({ ...JSON.parse(process.env.VERSIONS!), git: undefined, deals: DEALS });
const KEY = "reviews";
type Saved = { id: string; version: string; rows: Reviewed[] };
function saved(): Saved[] {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "[]");
  } catch {
    return [];
  }
}
/** Keeps the newest 8 reviews, about 30 KB each. */
function save(id: string, rows: Reviewed[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify([{ id, version: VERSION, rows }, ...saved().filter((r) => r.id !== id)].slice(0, 8)));
  } catch {}
}

export type Study = { all: { n: number; chapter: number; margin: number }[]; rows: Reviewed[]; done: boolean; running: boolean };

/**
 * `seat`'s card and action decisions in a finished game, played out in web workers once `run` is
 * set. The browser keeps the results, by `game`. Null for a game no review covers.
 */
export function useReview(game: string, setup: Setup | null, log: number[], seat: number, names: string[], run: boolean): Study | null {
  const id = `${game} ${seat} ${log.length} ${setup?.seed}`;
  const on = !!setup && seat >= 0;
  // in Chrome, 8 workers took 7.2 s, 12 8.8 s and 20 8.5 s
  const k = Math.min(8, globalThis.navigator?.hardwareConcurrency || 4);
  const kept = useMemo(() => (on ? saved().find((r) => r.id === id && r.version === VERSION)?.rows : undefined), [on, id]);
  const [got, setGot] = useState<{ id: string; rows: Reviewed[]; finished: number[] }>({ id: "", rows: [], finished: [] });
  // a replay of the log, about 15 ms, so the chart's axis is whole before the playouts start
  const all = useMemo(() => (on ? decisions(setup, log, seat).map(({ n, chapter, margin }) => ({ n, chapter, margin })) : []), [on, id]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!on || !run || kept) return;
    const update = (f: (r: { rows: Reviewed[]; finished: number[] }) => { rows?: Reviewed[]; finished?: number[] }) =>
      setGot((g) => {
        const now = g.id === id ? g : { id, rows: [], finished: [] };
        return { ...now, ...f(now) };
      });
    // a worker per core, up to 8, each taking the next play when it finishes one
    const workers: Worker[] = [];
    let next = 0;
    const start = (i: number, retry: boolean, job?: number) => {
      const worker = new Worker(new URL("./review.worker.ts", import.meta.url), { type: "module" });
      const finish = () => update((g) => ({ finished: [...new Set([...g.finished, i])] }));
      worker.onmessage = ({ data }: MessageEvent<Reviewed | null>) => {
        if (data) {
          update((g) => ({ rows: [...g.rows, data].sort((a, b) => a.n - b.n) }));
          job = undefined;
        }
        if (job === undefined && next < all.length) job = next++;
        if (job === undefined) finish();
        else worker.postMessage(job);
      };
      // its script can fail to load, so try once more. One that fails again is done, and the review ends with what the others found.
      worker.onerror = (e) => {
        if (!retry) return finish();
        e.preventDefault();
        start(i, false, job);
      };
      worker.postMessage([setup, log, seat, names]);
      workers[i] = worker;
    };
    for (let i = 0; i < k; i++) start(i, true);
    return () => workers.forEach((w) => w.terminate());
    // a new setup and log arrive with every render, but only these change the review
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [on, run, kept, id, k]);
  const rows = kept ?? (got.id === id ? got.rows : []);
  const done = !!kept || (got.id === id && got.finished.length >= k);
  useEffect(() => {
    if (done && !kept && rows.length === all.length) save(id, rows);
  }, [done, kept, rows, all, id]);
  return on ? { all, rows, done, running: run && !done } : null;
}

const size = (r: Reviewed) => Math.max(r.lost, r.beat);
/** What a flagged play is measured against. */
const than = (r: Reviewed) => (r.lost ? r.best : r.first);

/**
 * The Power margin at the end of each chapter, as each play left it: a red drop where another
 * play had more, a blue rise where theirs beat Hard's first choice, chapters along the bottom and
 * 0 dashed. A click shows the board then, `viewing`. On a touch screen the first tap shows the
 * play in words.
 */
function Margins({ all, rows, viewing, show }: { all: Study["all"]; rows: Reviewed[]; viewing?: number; show: (n: number) => void }) {
  const [w, setW] = useState(352);
  const [h, left, top, bottom] = [150, 28, 8, 18];
  // a finished game scores 20 either way, which would flatten every chapter before the last
  const last = all.at(-1)?.chapter;
  const ys = [...all, ...rows.map((r) => ({ chapter: r.chapter, margin: r.chose.margin })), ...rows.flatMap((r) => (size(r) ? [{ chapter: r.chapter, margin: than(r).margin }] : []))]
    .filter((a) => a.chapter !== last)
    .map((a) => a.margin);
  const [lo, hi] = [Math.min(-5, ...ys), Math.max(5, ...ys)];
  const at = new Map(all.map((a, i) => [a.n, i]));
  const step = (w - left) / all.length;
  const px = (j: number) => left + (j + 0.5) * step;
  const x = (i: number) => px(at.get(rows[i].n)!);
  const y = (v: number) => top + ((hi - Math.min(hi, Math.max(lo, v))) * (h - top - bottom)) / (hi - lo);
  const [hover, setHover] = useState<number | null>(null);
  const tapped = useRef<number | null>(null);
  const firsts = all.flatMap((a, j) => (!j || all[j - 1].chapter !== a.chapter ? [j] : []));
  const shown = hover ?? rows.findIndex((r) => r.n === viewing);
  const r = rows[shown];
  return (
    <div
      className="my-2"
      ref={(e) => {
        const observer = new ResizeObserver(([{ contentRect }]) => setW(Math.max(200, contentRect.width)));
        observer.observe(e!);
        return () => observer.disconnect();
      }}
    >
      <svg viewBox={`0 0 ${w} ${h}`} className="w-full" aria-label="The Power margin after each play" onPointerLeave={(e) => e.pointerType === "mouse" && setHover(null)}>
        {[lo, 0, hi].map((v) => (
          <g key={v}>
            <line x1={left} x2={w} y1={y(v)} y2={y(v)} stroke="white" strokeOpacity={v ? 0.1 : 0.4} strokeDasharray={v ? undefined : "3 3"} />
            <text x={left - 4} y={y(v) + 3} textAnchor="end" className="fill-white/60 text-[9px]">
              {v ? signed(v).replace(".0", "") : 0}
            </text>
          </g>
        ))}
        {firsts.map((j) => (
          <text key={j} x={px(j)} y={h - 4} textAnchor="middle" className="fill-white/60 text-[9px]">
            {all[j].chapter}
          </text>
        ))}
        {rows.map((r, i) => size(r) > 0 && <line key={i} x1={x(i)} x2={x(i)} y1={y(than(r).margin)} y2={y(r.chose.margin)} stroke={r.lost ? "#ff8a8a" : "#7fb3ff"} strokeWidth={2} />)}
        <polyline points={rows.map((r, i) => `${x(i)},${y(r.chose.margin)}`).join(" ")} fill="none" stroke="#f2c94c" strokeWidth={1.5} />
        {rows.map((r, i) => (
          <rect
            key={i}
            x={x(i) - step / 2}
            y={0}
            width={step}
            height={h}
            fill="transparent"
            className="cursor-pointer"
            onPointerEnter={(e) => e.pointerType === "mouse" && setHover(i)}
            onPointerDown={(e) => {
              tapped.current = e.pointerType === "mouse" ? null : i;
            }}
            onClick={() => {
              if (tapped.current === i && hover !== i) setHover(i);
              else show(r.n);
            }}
          />
        ))}
        {r && <line x1={x(shown)} x2={x(shown)} y1={top} y2={h - bottom} stroke="white" strokeOpacity={0.35} pointerEvents="none" />}
      </svg>
      <p className="m-0 min-h-[2.6em] text-xs opacity-75">
        {r ? (
          <WithIcons text={`Chapter ${r.chapter}: ${r.chose.say}${r.lost ? `. Better: ${r.best.say}, ${signed(r.lost)}` : r.beat ? `, ${signed(r.beat)} over Hard's first choice` : ""}`} />
        ) : (
          "The Power margin each play led to at its chapter's end. Red marks where another play did better, and blue where this one beat Hard's first choice."
        )}
      </p>
    </div>
  );
}

/** A play and what it's measured against: what did better, or Hard's first choice that it beat. */
function Compare({ row: r, you }: { row: Reviewed; you: string }) {
  return (
    <>
      <span className="block">
        <span className="opacity-60">{you} played:</span> <WithIcons text={r.chose.say} />
      </span>
      {size(r) > 0 && (
        <span className="block">
          <span className="opacity-60">{r.lost ? "Better:" : "Hard's first choice:"}</span> <WithIcons text={than(r).say} />
        </span>
      )}
    </>
  );
}
const Gain = ({ row: r }: { row: Reviewed }) => <b className={r.lost ? "text-[#ff8a8a]" : "text-[#7fb3ff]"}>{signed(r.lost ? -r.lost : r.beat)} Power</b>;

/** The play about to be made on the board, as the review judged it. */
export function Moment({ row: r, you }: { row: Reviewed; you: string }) {
  return (
    <div className="mt-2 text-sm">
      <Compare row={r} you={you} />
      <p className="mt-1 mb-0">
        {size(r) ? (
          <>
            <Gain row={r} /> <span className="opacity-75">by the end of chapter {r.chapter}, on average.</span>
          </>
        ) : (
          <span className="opacity-75">Nothing else did clearly better.</span>
        )}
      </p>
    </div>
  );
}

/**
 * A finished game's plays by one seat: the biggest moments, the chart and how it's worked out.
 * `pick` changes the seat, `start` plays the decisions out, and clicking a moment shows the board then, `viewing`.
 */
export function Review({
  study: { all, rows, done, running },
  seat,
  you,
  names,
  viewing,
  pick,
  start,
  show,
}: {
  study: Study;
  seat: number;
  you: number;
  names: string[];
  viewing?: number;
  pick: (s: number) => void;
  start: () => void;
  show: (n: number) => void;
}) {
  const [open, setOpen] = useState(true);
  const own = seat === you;
  const name = own ? "You" : names[seat];
  const moments = rows
    .filter(size)
    .sort((a, b) => size(b) - size(a))
    .slice(0, 3);
  return (
    <section
      className="panel @container fixed top-2 left-1/2 z-20 max-h-[45svh] w-[calc(100vw-1rem)] max-w-3xl -translate-x-1/2 overflow-y-auto p-4 text-sm shadow-2xl min-[640px]:max-h-[60svh] min-[640px]:max-[900px]:left-[calc(50%-10rem)] min-[640px]:max-[900px]:w-[calc(100vw-22rem)] min-[900px]:w-[calc(100vw-46rem)] min-[900px]:min-w-72"
      aria-label="Review"
    >
      <div className="flex flex-wrap items-center gap-1">
        <h2 className="label m-0 mr-auto">How {own ? "you" : names[seat]} played</h2>
        {names.map((n, s) => (
          <button
            key={s}
            aria-pressed={s === seat}
            className={`max-w-24 truncate rounded-md px-2 py-0.5 text-xs ${s === seat ? "bg-white/20 font-semibold" : "bg-transparent opacity-75 hover:opacity-100"}`}
            style={{ color: SEATS[s] }}
            onClick={() => pick(s)}
          >
            {s === you ? "You" : n}
          </button>
        ))}
        <button className="bg-transparent p-1 text-white opacity-50 hover:opacity-100" onClick={() => setOpen(!open)} title={open ? "Collapse the review" : "Expand the review"}>
          <svg viewBox="0 0 16 16" className={`block size-4 ${open ? "rotate-180" : ""}`} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
            <path d="M3 6l5 5 5-5" />
          </svg>
        </button>
      </div>
      {!open ? null : !running && !done ? (
        <button className="quiet mt-2 w-full py-1.5" onClick={start}>
          Find {own ? "my" : `${names[seat]}’s`} biggest moments
        </button>
      ) : (
        <>
          {!done && <p className="my-1.5 opacity-75">Playing out each decision… {Math.floor((100 * rows.length) / Math.max(1, all.length))}%</p>}
          {moments.length > 0 && (
            <ol className="m-0 mt-2 grid list-none gap-1 p-0 @sm:grid-cols-3">
              {moments.map((r) => (
                <li key={r.n}>
                  <button className={`option flex h-full w-full flex-col items-stretch justify-start px-2 py-1.5 text-left text-xs ${r.n === viewing ? "bg-white/25" : ""}`} onClick={() => show(r.n)}>
                    <span className="flex flex-wrap justify-between whitespace-nowrap">
                      <span className="opacity-60">Chapter {r.chapter}</span>
                      <Gain row={r} />
                    </span>
                    <Compare row={r} you={name} />
                  </button>
                </li>
              ))}
            </ol>
          )}
          {done && !moments.some((r) => r.lost) && <p className="my-1.5">No play clearly cost a Power or more.</p>}
          <Margins all={all} rows={rows} viewing={viewing} show={show} />
          <details className="text-xs opacity-60">
            <summary className="cursor-pointer">How this works</summary>
            <p className="mt-1 mb-0">
              Each card and action decision plays out to the end of its chapter on up to {DEALS} deals of what {own ? "you" : names[seat]} couldn&apos;t see. The number is the Power gained on the strongest Rival, where
              winning the game counts as 20 and losing it as −20. It shows only when {DEALS} fresh deals agree. A play that sets up a later chapter can look worse than it is. Hard&apos;s first choice is what its models
              like before it searches.
              {done && ` ${name} made it ${rows.filter((r) => r.hard).length} times out of ${rows.length}, and Medium's choice ${rows.filter((r) => r.medium).length} times.`}
            </p>
          </details>
        </>
      )}
    </section>
  );
}
