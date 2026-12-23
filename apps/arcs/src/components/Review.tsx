import { useEffect, useMemo, useState } from "react";
import type { Setup } from "../replay.ts";
import { DEALS, decisions, type Reviewed } from "../review.ts";

type Option = Reviewed["options"][number];
type Scored = Reviewed & { best: Option; mine: Option; top: Option; lost: number; beat: number };

/** A difference worth a line: a Power or more at the end of the chapter. */
const POWER = 1;
const signed = (x: number) => `${x >= 0 ? "+" : "−"}${Math.abs(x).toFixed(1)}`;

/**
 * Your Power margin at the end of each chapter, as your plays left it: a red drop where another
 * play had more, a blue dot where you beat Hard's pick, chapters along the bottom and 0 dashed.
 * Clicking a play shows the board then.
 */
function Margins({ all, rows, show }: { all: { n: number; chapter: number; margin: number }[]; rows: Scored[]; show: (n: number) => void }) {
  const [w, h, left, top, bottom] = [352, 150, 28, 8, 18];
  const ys = [...all.map((a) => a.margin), ...rows.flatMap((r) => [r.mine.margin, r.best.margin])];
  const [lo, hi] = [Math.min(-2, ...ys), Math.max(2, ...ys)];
  const at = new Map(all.map((a, i) => [a.n, i]));
  const step = (w - left) / all.length;
  const x = (i: number) => left + (at.get(rows[i].n)! + 0.5) * step;
  const px = (j: number) => left + (j + 0.5) * step;
  const y = (v: number) => top + ((hi - v) * (h - top - bottom)) / (hi - lo);
  const [hover, setHover] = useState<number | null>(null);
  const firsts = all.flatMap((a, j) => (!j || all[j - 1].chapter !== a.chapter ? [j] : []));
  const r = hover === null ? null : rows[hover];
  return (
    <div className="my-2">
      <svg viewBox={`0 0 ${w} ${h}`} className="w-full" aria-label="Your Power margin after each of your plays" onMouseLeave={() => setHover(null)}>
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
        {rows.map((r, i) => r.lost >= POWER && <line key={i} x1={x(i)} x2={x(i)} y1={y(r.best.margin)} y2={y(r.mine.margin)} stroke="#ff8a8a" strokeWidth={2} />)}
        <polyline points={rows.map((r, i) => `${x(i)},${y(r.mine.margin)}`).join(" ")} fill="none" stroke="#f2c94c" strokeWidth={1.5} />
        {rows.map((r, i) => (
          <circle key={i} cx={x(i)} cy={y(r.mine.margin)} r={r.lost >= 3 || r.beat >= 3 ? 3.5 : 2.2} fill={r.lost >= POWER ? "#ff8a8a" : r.beat >= POWER ? "#7fb3ff" : "white"} />
        ))}
        {rows.map((r, i) => (
          <rect key={i} x={x(i) - step / 2} y={0} width={step} height={h} fill="transparent" className="cursor-pointer" onMouseEnter={() => setHover(i)} onClick={() => show(r.n)} />
        ))}
        {hover !== null && <line x1={x(hover)} x2={x(hover)} y1={top} y2={h - bottom} stroke="white" strokeOpacity={0.35} pointerEvents="none" />}
      </svg>
      <p className="m-0 min-h-[2.6em] text-xs opacity-75">
        {r
          ? `Chapter ${r.chapter}: ${r.mine.say}, ${signed(r.mine.margin)}${r.lost >= POWER ? ` · ${r.best.say} had ${signed(r.best.margin)}` : ""}`
          : "Chapters along the bottom. Point at a play to see it, and click to see the board then."}
      </p>
    </div>
  );
}

/**
 * After a game, how each of your card and action plays played out: your Power margin at each
 * chapter's end, the plays that cost you most, and where you beat Hard's pick. Worked out in web
 * workers, a play at a time. Clicking one shows the board as it was.
 */
export function Review({ setup, log, seat, names, show }: { setup: Setup; log: number[]; seat: number; names: string[]; show: (n: number) => void }) {
  const [rows, setRows] = useState<Reviewed[]>([]);
  const [finished, setFinished] = useState(0);
  const k = Math.max(1, globalThis.navigator?.hardwareConcurrency || 4);
  const done = finished >= k;
  // a replay of the log, about 15 ms, so the chart's axis is whole before the playouts start
  const all = useMemo(() => decisions(setup, log, seat).map(({ n, chapter, margin }) => ({ n, chapter, margin })), [setup.seed, log.length, seat]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    // a worker per core, each taking every kth play
    const workers: Worker[] = [];
    const start = (i: number, retry: boolean) => {
      const worker = new Worker(new URL("./review.worker.ts", import.meta.url), { type: "module" });
      worker.onmessage = ({ data }: MessageEvent<Reviewed | null>) => (data ? setRows((r) => [...r.filter((x) => x.n !== data.n), data].sort((a, b) => a.n - b.n)) : setFinished((f) => f + 1));
      // its script can fail to load, so try once more. One that fails again is done, and the review ends with what the others found.
      worker.onerror = (e) => {
        if (!retry) return setFinished((f) => f + 1);
        e.preventDefault();
        start(i, false);
      };
      worker.postMessage([setup, log, seat, [i, k], names]);
      workers[i] = worker;
    };
    for (let i = 0; i < k; i++) start(i, true);
    return () => workers.forEach((w) => w.terminate());
    // a new setup and log arrive with every render, but only these change the review
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [setup.seed, log.length, seat, k]);

  const scored = useMemo(
    () =>
      rows.map((r): Scored => {
        const best = r.options.reduce((a, b) => (b.margin > a.margin ? b : a));
        const mine = r.options.find((o) => o.i === r.chose)!;
        const top = r.options.find((o) => o.i === r.hard)!;
        return { ...r, best, mine, top, lost: best.margin - mine.margin, beat: mine.margin - top.margin };
      }),
    [rows],
  );
  const costly = scored.filter((r) => r.lost >= POWER).sort((a, b) => b.lost - a.lost);
  const found = scored.filter((r) => r.beat >= POWER).sort((a, b) => b.beat - a.beat);
  const item = "-mx-1 cursor-pointer rounded-sm px-1 hover:bg-white/5";

  return (
    <section className="mt-3 text-sm">
      <h2 className="label m-0">How you played</h2>
      {!done && <p className="my-1.5 opacity-75">Playing out your decisions… {Math.floor((100 * rows.length) / Math.max(1, all.length))}%</p>}
      {done && scored.length > 0 && (
        <p className="my-1.5">
          You played Hard&apos;s pick {scored.filter((r) => r.chose === r.hard).length} of {scored.length} times, and Medium&apos;s {scored.filter((r) => r.chose === r.hint).length}.
        </p>
      )}
      <Margins all={all} rows={scored} show={show} />
      {costly.length > 0 && (
        <>
          <h3 className="mt-3 mb-1 font-semibold">What cost you most</h3>
          <ul className="m-0 pl-0">
            {costly.slice(0, 4).map((r) => (
              <li key={r.n} className={`${item} list-none`} onClick={() => show(r.n)}>
                Chapter {r.chapter}: {r.mine.say}; {r.best.say} had {r.lost.toFixed(1)} more. <b>−{r.lost.toFixed(1)}</b>
              </li>
            ))}
          </ul>
        </>
      )}
      {found.length > 0 && (
        <>
          <h3 className="mt-3 mb-1 font-semibold">Better than Hard</h3>
          <ul className="m-0 pl-0">
            {found.slice(0, 3).map((r) => (
              <li key={r.n} className={`${item} list-none`} onClick={() => show(r.n)}>
                Chapter {r.chapter}: {r.mine.say} over {r.top.say}. <b>+{r.beat.toFixed(1)}</b>
              </li>
            ))}
          </ul>
        </>
      )}
      {done && scored.length > 0 && costly.length === 0 && <p className="my-1.5">No play cost you a Power or more.</p>}
      <p className="mt-3 mb-0 text-xs opacity-60">
        At each card and action decision, every option Hard&apos;s search weighs played out on up to {DEALS} deals of what you couldn&apos;t see, to the end of the chapter, with Hard&apos;s models playing your seat from
        there and Medium the rest. An option clearly behind stops early. Its number is your Power less the strongest Rival&apos;s then. A game that ends there counts +20 for your win and −20 for a loss. Hard&apos;s pick
        is its models&apos;, before its search.
      </p>
    </section>
  );
}
