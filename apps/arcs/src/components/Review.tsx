import { useMutation, useQuery } from "convex/react";
import { useEffect, useEffectEvent, useMemo, useRef, useState } from "react";
import { api } from "../../convex/_generated/api";
import type { Id } from "../../convex/_generated/dataModel";
import type { Past } from "../past.ts";
import type { Setup } from "../replay.ts";
import type { Stretch } from "../stretches.ts";
import { DEALS, decisions, LEAST, type Point, type Reviewed } from "../plays.ts";
import type { Follow, Found } from "./idle.worker.ts";
import { Chevron, WithIcons } from "./Resource";
import { engine, keep, kept, shape } from "./results.ts";
import { SEATS } from "./seats";

const signed = (x: number) => `${x >= 0 ? "+" : "−"}${Math.round(100 * Math.abs(x))}%`;

/**
 * Decisions of a finished game, `seat`'s or everyone's, by pick in `list`. They come from the
 * server if anyone's browser worked them out before. Otherwise web workers play out those this
 * browser didn't get to during the game, if there are no more than `most`, and the server keeps
 * them. `stale` results came from an older engine or bots, and `again` replaces them.
 */
function usePlayouts<T extends Point | Reviewed>(game: string, setup: Setup | null, log: number[], names: string[], seat: number | undefined, list: number[], most: number, again: boolean, engines: Stretch[]) {
  // in Chrome, 8 workers took 7.2 s, 12 8.8 s and 20 8.5 s
  const k = Math.min(8, globalThis.navigator?.hardwareConcurrency || 4);
  const over = !!setup;
  const real = game !== "test";
  const stored = useQuery(api.reviews.get, over && real ? { game: game as Id<"games">, seat } : "skip");
  const store = useMutation(api.reviews.save);
  const ready = over && (!real || stored !== undefined);
  const id = `${game} ${setup?.seed} ${seat ?? ""}`;
  const version = engine();
  const form = over ? shape(log) : "";
  const theirs = useMemo(() => (stored?.version.startsWith(`${form} `) ? (JSON.parse(stored.rows) as T[]) : null), [stored, form]);
  const fresh = !!theirs && stored?.version === `${form} ${version}`;
  const had = useMemo(() => (over ? kept<T>(id, version, log) : []), [over, id, version, form]); // eslint-disable-line react-hooks/exhaustive-deps
  const [got, setGot] = useState<{ id: string; rows: T[]; finished: number[] }>({ id: "", rows: [], finished: [] });
  const mine = got.id === id ? [...had, ...got.rows].sort((a, b) => a.n - b.n) : had;
  const whole = over && mine.length === list.length;
  const use = !!theirs && (fresh || (!again && !whole));
  const missing = list.flatMap((n, j) => (had.some((r) => r.n === n) ? [] : [j]));
  const on = ready && !use && missing.length > 0 && missing.length <= (again ? Infinity : most);
  useEffect(() => {
    if (!on) return;
    const update = (f: (r: { rows: T[]; finished: number[] }) => { rows?: T[]; finished?: number[] }) =>
      setGot((g) => {
        const now = g.id === id ? g : { id, rows: [], finished: [] };
        return { ...now, ...f(now) };
      });
    // a worker per core, up to 8, each taking the next play when it finishes one
    const workers: Worker[] = [];
    const jobs = [...missing];
    const start = (i: number, retry: boolean, job?: number) => {
      const worker = new Worker(new URL("./review.worker.ts", import.meta.url), { type: "module" });
      const finish = () => update((g) => ({ finished: [...new Set([...g.finished, i])] }));
      worker.onmessage = ({ data }: MessageEvent<T | null>) => {
        if (data) {
          keep(id, version, log, data);
          update((g) => ({ rows: [...g.rows.filter((x) => x.n !== data.n), data] }));
          job = undefined;
        }
        job ??= jobs.shift();
        if (job === undefined) finish();
        else worker.postMessage(job);
      };
      // its script can fail to load, so try once more. One that fails again is done, and the review ends with what the others found.
      worker.onerror = (e) => {
        if (!retry) return finish();
        e.preventDefault();
        start(i, false, job);
      };
      worker.postMessage([setup, log, names, seat, engines]);
      workers[i] = worker;
    };
    for (let i = 0; i < k; i++) start(i, true);
    return () => workers.forEach((w) => w.terminate());
    // a new setup and log arrive with every render, but only these change the results
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [on, id, form, k]);
  const sent = useRef("");
  useEffect(() => {
    const as = `${form} ${version}`;
    if (!real || !ready || !whole || fresh || !mine.length || sent.current === id + as) return;
    sent.current = id + as;
    store({ game: game as Id<"games">, seat, version: as, rows: JSON.stringify(mine) }).catch(() => {});
  }, [real, ready, whole, fresh, mine, form, version, id, game, seat, store]);
  const done = use || (ready && whole) || (got.id === id && got.finished.length >= k);
  return { rows: use ? theirs : mine, done, ready, running: on && !done, stale: use && !fresh };
}

/** `all` is everyone's decisions, `lines` what each did to everyone's chances, and `plays` the review of one seat's. */
export type Study = { all: { n: number; chapter: number; seat: number }[]; lines: ReturnType<typeof usePlayouts<Point>>; plays: ReturnType<typeof usePlayouts<Reviewed>>; again: () => void };

/** A finished game's `lines`, and then `seat`'s `plays`, each worked out here only when no more than `most` and `judge` are missing. Null for a game no review covers. */
export function useReview(game: string, setup: Setup | null, log: number[], seat: number, names: string[], most: number, judge: number, engines: Stretch[], past?: Past): Study | null {
  const [again, setAgain] = useState(false);
  // a replay of the log, about 15 ms, so the chart's axis is whole before the playouts start
  const over = !!setup;
  const all = useMemo(() => (over ? decisions(setup, log, undefined, false, past).map(({ n, chapter, d }) => ({ n, chapter, seat: d.seat })) : []), [over, game, setup?.seed, log.length]); // eslint-disable-line react-hooks/exhaustive-deps
  const lines = usePlayouts<Point>(
    game,
    setup,
    log,
    names,
    undefined,
    all.map((a) => a.n),
    most,
    again,
    engines,
  );
  const plays = usePlayouts<Reviewed>(
    game,
    setup,
    log,
    names,
    seat,
    all.filter((a) => a.seat === seat).map((a) => a.n),
    lines.done ? judge : 0,
    again && lines.done,
    engines,
  );
  return setup ? { all, lines, plays, again: () => setAgain(true) } : null;
}

/** Reviews `seat`'s game in one worker while they play, so it's ready at the end. Nothing shows until then: the lines use everyone's real hands. */
export function useIdleReview(game: string, setup: Setup | null, log: number[], seat: number, names: string[], engines: Stretch[]) {
  const worker = useRef<Worker>(null);
  const on = !!setup && seat >= 0;
  const now = useEffectEvent(() => ({ setup: setup!, log, names, engines }));
  useEffect(() => {
    if (!on) return;
    const { setup, log, names, engines } = now();
    const version = engine();
    const key = (line: boolean) => `${game} ${setup.seed} ${line ? "" : seat}`;
    const w = new Worker(new URL("./idle.worker.ts", import.meta.url), { type: "module" });
    w.onmessage = ({ data: { row, log, line } }: MessageEvent<Found>) => keep(key(line), version, log, row);
    // the end of the game works out whatever's missing
    w.onerror = (e) => {
      e.preventDefault();
      w.terminate();
    };
    const have = (line: boolean) => kept(key(line), version, log).map((r) => r.n);
    w.postMessage({ log, names, start: { setup, engines, seat, lines: have(true), plays: have(false) } } satisfies Follow);
    worker.current = w;
    return () => {
      w.terminate();
      worker.current = null;
    };
  }, [on, game, seat]);
  const latest = shape(log);
  useEffect(() => {
    const { log, names } = now();
    worker.current?.postMessage({ log, names } satisfies Follow);
  }, [latest]);
}

const size = (r: Reviewed) => Math.max(r.lost, r.beat);
/** What a flagged play is measured against. */
const than = (r: Reviewed) => (r.lost ? r.best : r.first);

/** The 95% interval of a chance of `p` seen in `DEALS` playouts (Wilson's). */
function interval(p: number): [number, number] {
  const z = 1.96 ** 2 / DEALS;
  const half = 1.96 * Math.sqrt((p * (1 - p)) / DEALS + z / 4 / DEALS);
  return [(p + z / 2 - half) / (1 + z), (p + z / 2 + half) / (1 + z)];
}

/**
 * Each player's chance of winning, or with `of` "power" their Power at the game's end, as each
 * play left it, and where they really ended. A line is solid through its player's own plays and dotted through the others'. A band around `seat`'s line shows how sure it is. Under it, `seat`'s plays from 0: red down by what another play gained over it, blue up by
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
  const hi = of === "win" ? 1 : Math.max(10, ...end, ...lines.flatMap((p) => p.high));
  const at = new Map(all.map((a, i) => [a.n, i]));
  const step = (w - left) / (all.length + 1);
  const px = (j: number) => left + (j + 0.5) * step;
  const x = (n: number) => px(at.get(n)!);
  const y = (v: number) => top + ((hi - Math.min(hi, Math.max(0, v))) * (h - top - bottom)) / hi;
  // the whiskers, in the space under the chapters
  const up = Math.max(0, ...plays.map((r) => (r.lost ? 0 : r.beat)));
  const down = Math.max(0, ...plays.map((r) => r.lost));
  const dy = (v: number) => h - 4 - (32 * (v + down)) / Math.max(0.1, up + down);
  const [hover, setHover] = useState<number | null>(null);
  const tapped = useRef<number | null>(null);
  const firsts = all.flatMap((a, j) => (!j || all[j - 1].chapter !== a.chapter ? [j] : []));
  const p = hover === null ? viewing !== null && lines.findLast((p) => p.n <= viewing + +(p.seat === seat)) : lines.find((p) => p.n === hover);
  const r = p && p.seat === seat && plays.find((r) => r.n === p.n);
  const whole = lines.length === all.length;
  const band = lines.map((p) => [x(p.n), ...(of === "win" ? interval(p.win[seat]) : [p.low[seat], p.high[seat]])]);
  if (whole) band.push([px(all.length), end[seat], end[seat]]);
  /** The parts of `s`'s line that their own plays drew, or everyone else's. The last play's player draws the end. */
  const path = (s: number, own: boolean) => {
    const points = lines.map((p) => ({ by: p.seat, to: `${x(p.n)},${y(p[of][s])}` }));
    if (whole) points.push({ by: all.at(-1)!.seat, to: `${px(all.length)},${y(end[s])}` });
    const drawn = (i: number) => i > 0 && (points[i].by === s) === own;
    return points.map(({ to }, i) => (drawn(i) ? `${drawn(i - 1) ? "" : `M${points[i - 1].to}`}L${to}` : "")).join("");
  };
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
            {j ? all[j].chapter : `Chapter ${all[j].chapter}`}
          </text>
        ))}
        <polygon points={[...band.map(([x, , v]) => `${x},${y(v)}`), ...band.toReversed().map(([x, v]) => `${x},${y(v)}`)].join(" ")} fill={SEATS[seat]} fillOpacity={0.2} />
        {/* the chosen seat's last, on top */}
        {[...names.keys()]
          .sort((a, b) => +(a === seat) - +(b === seat))
          .map((s) => (
            <g key={s} fill="none" stroke={SEATS[s]} strokeOpacity={s === seat ? 1 : 0.6} strokeWidth={s === seat ? 2 : 1.25} strokeLinejoin="round">
              <path d={path(s, true)} />
              <path d={path(s, false)} strokeDasharray="2 1" />
            </g>
          ))}
        {plays.length > 0 && <line x1={left} x2={w} y1={dy(0)} y2={dy(0)} stroke="white" strokeOpacity={0.4} />}
        {[up, -down].map(
          (v) =>
            v !== 0 && (
              <text key={v} x={left - 4} y={dy(v) + 3} textAnchor="end" className="fill-white/60 text-[9px]">
                {signed(v)}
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
          "Red is the chance of winning the best play would have gained, and blue is how much better this one was than Hard's first choice."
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
const Gain = ({ row: r }: { row: Reviewed }) => <b className={r.lost ? "text-[#ff8a8a]" : "text-[#7fb3ff]"}>{signed(r.lost ? -r.lost : r.beat)}</b>;

/** The play about to be made on the board, as the review judged it. */
export function Moment({ row: r, you }: { row: Reviewed; you: string }) {
  return (
    <div className="mt-2 text-sm">
      <Compare row={r} you={you} />
      <p className="mt-1 mb-0">
        {size(r) ? (
          <>
            <Gain row={r} /> <span className="opacity-75">chance of winning, on average.</span>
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
  study: { all, lines, plays, again },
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
      className="panel fixed top-2 left-1/2 z-20 max-h-[45svh] w-[calc(100vw-1rem)] max-w-3xl -translate-x-1/2 overflow-y-auto p-4 pb-2 text-sm shadow-2xl min-[640px]:max-h-[60svh] min-[640px]:max-[900px]:left-[calc(50%+10.25rem)] min-[640px]:max-[900px]:w-[calc(100vw-21.5rem)] min-[900px]:right-[max(21.25rem,calc(50vw-25.25rem))] min-[900px]:left-auto min-[900px]:w-[max(calc(100vw-45rem),min(calc(24rem-10px),calc(100vw-40.25rem)))] min-[900px]:translate-x-0"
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
        <button className="faint absolute top-0 -right-1" onClick={() => setOpen(!open)} title={open ? "Collapse the review" : "Expand the review"}>
          <Chevron className={`block size-4 ${open ? "rotate-180" : ""}`} />
        </button>
      </div>
      {open && explained && (
        <p className="mt-2 mb-0 text-xs opacity-75">
          Medium plays the rest of the game {DEALS} times after each card and action decision, with everyone&apos;s real hands. The lines are how often each player won, or their average Power at the end. A line is solid
          when its player is playing and dotted when others are. The band is how far off the win chance could be from so few games, 19 times in 20, or where Power ended in 8 games of 10. The lines move with luck as well
          as with plays, and early in a game they&apos;re little better than a guess. The marks come from what {own ? "you" : names[seat]} could see then: the most promising options play out on up to {DEALS} deals of the
          rest. Each deal stops at the end of the chapter, where a model trained on 200,000 bot games judges the chance of winning from the board. A mark shows only when {DEALS} fresh deals agree. Hard&apos;s first
          choice is what its models like before it searches.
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
              <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1">
                <div className="flex w-fit rounded-md bg-black/20">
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
                {of === "power" && <span className="text-xs opacity-75">Predicted by game end.</span>}
              </div>
              <Lines of={of} all={all} lines={lines.rows} plays={rows} seat={seat} names={names} end={of === "win" ? power.map((_, s) => +(s === winner)) : power} viewing={viewing} show={show} />
            </>
          )}
          {done && !rows.some((r) => r.lost) && <p className="my-1.5">No play clearly cost {100 * LEAST}% or more of the chance to win.</p>}
          {lines.ready && plays.ready && !lines.running && !running && !done && (
            <button className="quiet my-2 w-full py-1.5" onClick={start}>
              Review {own ? "my" : `${names[seat]}’s`} plays
            </button>
          )}
          {(lines.stale || plays.stale) && (
            <p className="my-1.5 text-xs opacity-75">
              The bots have changed since this was worked out.{" "}
              <button className="quiet px-2 py-0.5" onClick={again}>
                Recalculate
              </button>
            </p>
          )}
        </>
      )}
    </section>
  );
}
