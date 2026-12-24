import { useEffect, useMemo, useRef, useState } from "react";
import type { Setup } from "../replay.ts";
import { DEALS, decisions, type Point, type Reviewed } from "../review.ts";
import { WithIcons } from "./Resource";
import { SEATS } from "./seats";

const signed = (x: number) => `${x >= 0 ? "+" : "−"}${Math.abs(x).toFixed(1)}`;

/** What a saved review depends on: the engine and the bots, by hash, and its shape here. */
const VERSION = JSON.stringify({ ...JSON.parse(process.env.VERSIONS!), git: undefined, deals: DEALS, shape: 3 });
const KEY = "reviews";
type Saved = { id: string; version: string; rows: unknown[] };
function saved(): Saved[] {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "[]");
  } catch {
    return [];
  }
}
/** Keeps the newest 16, about 30 KB each. */
function save(id: string, rows: unknown[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify([{ id, version: VERSION, rows }, ...saved().filter((r) => r.id !== id)].slice(0, 16)));
  } catch {}
}

/** `count` decisions of a finished game, `seat`'s or everyone's, played out in web workers once `run` is set. The browser keeps the results, by `id`. */
function usePlayouts<T extends { n: number }>(id: string, setup: Setup | null, log: number[], names: string[], seat: number | undefined, count: number, run: boolean) {
  // in Chrome, 8 workers took 7.2 s, 12 8.8 s and 20 8.5 s
  const k = Math.min(8, globalThis.navigator?.hardwareConcurrency || 4);
  const over = !!setup;
  const kept = useMemo(() => (over ? (saved().find((r) => r.id === id && r.version === VERSION)?.rows as T[] | undefined) : undefined), [over, id]);
  const [got, setGot] = useState<{ id: string; rows: T[]; finished: number[] }>({ id: "", rows: [], finished: [] });
  const on = over && run && !kept;
  useEffect(() => {
    if (!on) return;
    const update = (f: (r: { rows: T[]; finished: number[] }) => { rows?: T[]; finished?: number[] }) =>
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
      worker.onmessage = ({ data }: MessageEvent<T | null>) => {
        if (data) {
          update((g) => ({ rows: [...g.rows.filter((x) => x.n !== data.n), data].sort((a, b) => a.n - b.n) }));
          job = undefined;
        }
        if (job === undefined && next < count) job = next++;
        if (job === undefined) finish();
        else worker.postMessage(job);
      };
      // its script can fail to load, so try once more. One that fails again is done, and the review ends with what the others found.
      worker.onerror = (e) => {
        if (!retry) return finish();
        e.preventDefault();
        start(i, false, job);
      };
      worker.postMessage([setup, log, names, seat]);
      workers[i] = worker;
    };
    for (let i = 0; i < k; i++) start(i, true);
    return () => workers.forEach((w) => w.terminate());
    // a new setup and log arrive with every render, but only these change the results
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [on, id, k]);
  const rows = kept ?? (got.id === id ? got.rows : []);
  const done = !!kept || (got.id === id && got.finished.length >= k);
  useEffect(() => {
    if (done && !kept && rows.length === count) save(id, rows);
  }, [done, kept, rows, count, id]);
  return { rows, done, running: on && !done };
}

/** `all` is everyone's decisions, `lines` what each did to everyone's chances, and `plays` the review of one seat's. */
export type Study = { all: { n: number; chapter: number; seat: number }[]; lines: ReturnType<typeof usePlayouts<Point>>; plays: ReturnType<typeof usePlayouts<Reviewed>> };

/** A finished game's `lines`, worked out once `run` is set, and then `seat`'s `plays`, once `judge` is. Null for a game no review covers. */
export function useReview(game: string, setup: Setup | null, log: number[], seat: number, names: string[], run: boolean, judge: boolean): Study | null {
  const id = `${game} ${log.length} ${setup?.seed}`;
  // a replay of the log, about 15 ms, so the chart's axis is whole before the playouts start
  const over = !!setup;
  const all = useMemo(() => (over ? decisions(setup, log).map(({ n, chapter, d }) => ({ n, chapter, seat: d.seat })) : []), [over, id]); // eslint-disable-line react-hooks/exhaustive-deps
  const lines = usePlayouts<Point>(id, setup, log, names, undefined, all.length, run);
  const plays = usePlayouts<Reviewed>(`${id} ${seat}`, setup, log, names, seat, all.filter((a) => a.seat === seat).length, judge && lines.done);
  return setup ? { all, lines, plays } : null;
}

const size = (r: Reviewed) => Math.max(r.lost, r.beat);
/** What a flagged play is measured against. */
const than = (r: Reviewed) => (r.lost ? r.best : r.first);

/**
 * Each player's chance of winning, or with `of` "power" their Power at the game's end, as each
 * play left it, and where they really ended. Under it, `seat`'s plays from 0: red down by what another play gained over it, blue up by
 * what it gained over Hard's first choice. A click shows the board: before `seat`'s play, or after anyone else's.
 * On a touch screen the first tap shows the play in words.
 */
function Lines({
  of,
  all,
  lines,
  plays,
  seat,
  names,
  end,
  viewing,
  show,
}: {
  of: "win" | "power";
  all: Study["all"];
  lines: Point[];
  plays: Reviewed[];
  seat: number;
  names: string[];
  end: number[];
  viewing: number | null;
  show: (n: number) => void;
}) {
  const [w, setW] = useState(352);
  const [h, left, top, bottom] = [165, 28, 8, 58];
  const hi = of === "win" ? 1 : Math.max(10, ...end, ...lines.flatMap((p) => p.power));
  const at = new Map(all.map((a, i) => [a.n, i]));
  const step = (w - left) / (all.length + 1);
  const px = (j: number) => left + (j + 0.5) * step;
  const x = (n: number) => px(at.get(n)!);
  const y = (v: number) => top + ((hi - Math.min(hi, Math.max(0, v))) * (h - top - bottom)) / hi;
  // the whiskers, in the space under the chapters
  const up = Math.max(0, ...plays.map((r) => (r.lost ? 0 : r.beat)));
  const down = Math.max(0, ...plays.map((r) => r.lost));
  const dy = (v: number) => h - 4 - (32 * (v + down)) / Math.max(5, up + down);
  const [hover, setHover] = useState<number | null>(null);
  const tapped = useRef<number | null>(null);
  const firsts = all.flatMap((a, j) => (!j || all[j - 1].chapter !== a.chapter ? [j] : []));
  const p = hover === null ? viewing !== null && lines.findLast((p) => p.n <= viewing + +(p.seat === seat)) : lines.find((p) => p.n === hover);
  const r = p && p.seat === seat && plays.find((r) => r.n === p.n);
  const whole = lines.length === all.length;
  return (
    <div
      className="mt-1"
      ref={(e) => {
        const observer = new ResizeObserver(([{ contentRect }]) => setW(Math.max(200, contentRect.width)));
        observer.observe(e!);
        return () => observer.disconnect();
      }}
    >
      <svg
        viewBox={`0 0 ${w} ${h}`}
        className="w-full"
        aria-label={`Everyone's ${of === "win" ? "chance of winning" : "Power at the end"}, after each play`}
        onPointerLeave={(e) => e.pointerType === "mouse" && setHover(null)}
      >
        {[0, hi].map((v) => (
          <g key={v}>
            <line x1={left} x2={w} y1={y(v)} y2={y(v)} stroke="white" strokeOpacity={v ? 0.1 : 0.4} />
            <text x={left - 4} y={y(v) + 3} textAnchor="end" className="fill-white/60 text-[9px]">
              {of === "win" ? `${100 * v}%` : Math.round(v)}
            </text>
          </g>
        ))}
        {firsts.map((j) => (
          <text key={j} x={px(j)} y={h - bottom + 14} textAnchor="middle" className="fill-white/60 text-[9px]">
            {all[j].chapter}
          </text>
        ))}
        {/* the chosen seat's last, on top */}
        {[...names.keys()]
          .sort((a, b) => +(a === seat) - +(b === seat))
          .map((s) => (
            <polyline
              key={s}
              points={[...lines.map((p) => `${x(p.n)},${y(p[of][s])}`), ...(whole ? [`${px(all.length)},${y(end[s])}`] : [])].join(" ")}
              fill="none"
              stroke={SEATS[s]}
              strokeOpacity={s === seat ? 1 : 0.6}
              strokeWidth={s === seat ? 2 : 1.25}
              strokeLinejoin="round"
            />
          ))}
        {plays.length > 0 && <line x1={left} x2={w} y1={dy(0)} y2={dy(0)} stroke="white" strokeOpacity={0.4} />}
        {[up, -down].map(
          (v) =>
            Math.abs(v) >= 1 && (
              <text key={v} x={left - 4} y={dy(v) + 3} textAnchor="end" className="fill-white/60 text-[9px]">
                {signed(v).replace(/\.\d/, "")}
              </text>
            ),
        )}
        {plays.map((r) => size(r) > 0 && <line key={r.n} x1={x(r.n)} x2={x(r.n)} y1={dy(0)} y2={dy(r.lost ? -r.lost : r.beat)} stroke={r.lost ? "#ff8a8a" : "#7fb3ff"} strokeWidth={2} />)}
        {lines.map((p) => (
          <rect
            key={p.n}
            x={x(p.n) - step / 2}
            y={0}
            width={step}
            height={h}
            fill="transparent"
            className="cursor-pointer"
            onPointerEnter={(e) => e.pointerType === "mouse" && setHover(p.n)}
            onPointerDown={(e) => {
              tapped.current = e.pointerType === "mouse" ? null : p.n;
            }}
            onClick={() => {
              if (tapped.current === p.n && hover !== p.n) setHover(p.n);
              else show(p.seat === seat ? p.n : p.n + 1);
            }}
          />
        ))}
        {p && <line x1={x(p.n)} x2={x(p.n)} y1={top} y2={h} stroke="white" strokeOpacity={0.35} pointerEvents="none" />}
      </svg>
      <p className="m-0 min-h-[2.6em] text-xs opacity-75">
        {p ? (
          <>
            <span style={{ color: SEATS[p.seat] }}>{names[p.seat]}</span>:{" "}
            <WithIcons text={`${p.say}${r && r.lost ? `. Better: ${r.best}, ${signed(r.lost)}` : r && r.beat ? `, ${signed(r.beat)} over Hard's first choice` : ""}`} />
          </>
        ) : (
          `Each player's ${of === "win" ? "chance of winning" : "Power at the end of the game"}, as each play left it. Below, red is the Power a better play would have gained, and blue what this one gained over Hard's first choice.`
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
        <span className="opacity-60">{you} played:</span> <WithIcons text={r.chose} />
      </span>
      {size(r) > 0 && (
        <span className="block">
          <span className="opacity-60">{r.lost ? "Better:" : "Hard's first choice:"}</span> <WithIcons text={than(r)} />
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
 * A finished game's chart, one seat's plays marked on it, and how it's worked out. `power` is everyone's at the end.
 * `pick` changes the seat, `start` plays the decisions out, and clicking a play shows the board then, `viewing`.
 */
export function Review({
  study: { all, lines, plays },
  seat,
  you,
  names,
  power,
  winner,
  viewing,
  pick,
  start,
  show,
}: {
  study: Study;
  seat: number;
  you: number;
  names: string[];
  power: number[];
  winner: number | null;
  viewing: number | null;
  pick: (s: number) => void;
  start: () => void;
  show: (n: number) => void;
}) {
  const [open, setOpen] = useState(true);
  const [explained, setExplained] = useState(false);
  const [of, setOf] = useState<"win" | "power">("win");
  const own = seat === you;
  const name = own ? "You" : names[seat];
  const { rows, done, running } = plays;
  const waiting = lines.running ? lines : plays;
  return (
    <section
      className="panel fixed top-2 left-1/2 z-20 max-h-[45svh] w-[calc(100vw-1rem)] max-w-3xl -translate-x-1/2 overflow-y-auto p-4 pb-2 text-sm shadow-2xl min-[640px]:max-h-[60svh] min-[640px]:max-[900px]:left-[calc(50%-10rem)] min-[640px]:max-[900px]:w-[calc(100vw-22rem)] min-[900px]:w-[calc(100vw-46rem)] min-[900px]:min-w-72"
      aria-label="Review"
    >
      <div className="relative flex flex-wrap items-center gap-1 pr-6">
        <h2 className="label m-0">How {own ? "you" : names[seat]} played</h2>
        {open && (
          <button className="bg-transparent px-1 py-0.5 text-xs whitespace-nowrap text-white opacity-60 hover:opacity-100" aria-expanded={explained} onClick={() => setExplained(!explained)}>
            How this works
          </button>
        )}
        <div className="ml-auto flex flex-wrap gap-1">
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
        </div>
        <button className="absolute top-0 -right-1 bg-transparent p-1 text-white opacity-50 hover:opacity-100" onClick={() => setOpen(!open)} title={open ? "Collapse the review" : "Expand the review"}>
          <svg viewBox="0 0 16 16" className={`block size-4 ${open ? "rotate-180" : ""}`} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
            <path d="M3 6l5 5 5-5" />
          </svg>
        </button>
      </div>
      {open && explained && (
        <p className="mt-2 mb-0 text-xs opacity-75">
          Medium plays the rest of the game {DEALS} times after each card and action decision, with everyone&apos;s real hands. The lines are how often each player won, or their average Power at the end. They move with
          luck as well as with plays, and early in a game they&apos;re little better than a guess. The marks come from what {own ? "you" : names[seat]} could see then: the most promising options play out on up to {DEALS}{" "}
          deals of the rest. They measure Power gained on the strongest Rival, where winning the game counts as 20 and losing it as −20, and show only when {DEALS} fresh deals agree. A play that sets up a later chapter
          can look worse than it is. Hard&apos;s first choice is what its models like before it searches.
          {done && ` ${name} made it ${rows.filter((r) => r.hard).length} times out of ${rows.length}, and Medium's choice ${rows.filter((r) => r.medium).length} times.`}
        </p>
      )}
      {open && (
        <>
          {(lines.running || running) && (
            <p className="mt-1.5 mb-0 opacity-75">
              {lines.running ? "Playing out the game" : `Reviewing ${own ? "your" : `${names[seat]}’s`} plays`}…{" "}
              {Math.floor((100 * waiting.rows.length) / Math.max(1, lines.running ? all.length : all.filter((a) => a.seat === seat).length))}%
            </p>
          )}
          {lines.rows.length > 0 && (
            <>
              <div className="mt-2 flex w-fit rounded-md bg-black/20">
                {(["win", "power"] as const).map((k) => (
                  <button
                    key={k}
                    aria-pressed={k === of}
                    className={`rounded-md px-2 py-0.5 text-xs text-white ${k === of ? "bg-white/20 font-semibold" : "bg-transparent opacity-60 hover:opacity-100"}`}
                    onClick={() => setOf(k)}
                  >
                    {k === "win" ? "Win chance" : "Power"}
                  </button>
                ))}
              </div>
              <Lines of={of} all={all} lines={lines.rows} plays={rows} seat={seat} names={names} end={of === "win" ? power.map((_, s) => +(s === winner)) : power} viewing={viewing} show={show} />
            </>
          )}
          {done && !rows.some((r) => r.lost) && <p className="my-1.5">No play clearly cost a Power or more.</p>}
          {!lines.running && !running && !done && (
            <button className="quiet my-2 w-full py-1.5" onClick={start}>
              Review {own ? "my" : `${names[seat]}’s`} plays
            </button>
          )}
        </>
      )}
    </section>
  );
}
