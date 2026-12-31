import * as Plot from "@observablehq/plot";
import { memo, useEffect, useRef } from "react";
import { length } from "./Kind";
import { chapters, reach, type Row } from "./Panels";
import { ENDS, LEVEL, levelOf, SYMBOL } from "./Progress";
import { LEVELS } from "./seats";

const kindOf = (g: Row) => (g.campaign ? "Campaign" : g.leaders ? "Leaders & Lore" : "Base");
const color = (level: string) => LEVEL.range[LEVEL.domain.indexOf(level)];
const shade = (g: Row) => color(levelOf(g));
const PEOPLE = color("People");
const ended = (g: Row) => ({ over: g.winner !== undefined, won: typeof g.winner === "number" && !("bot" in g.seats[g.winner]) });
const solid = (g: Row) => ENDS.find(([is]) => is(ended(g)))![1];
/** The best person's Power minus the best bot's, in a game with both, once either has some. */
const margin = (g: Row) => {
  if (!ended(g).over && !g.power?.some(Boolean)) return;
  const best = (bot: boolean) => Math.max(...g.seats.flatMap((s, i) => (!!s.bot === bot ? [g.power![i]] : [])));
  return g.power && g.seats.some((s) => s.bot) && g.seats.some((s) => !s.bot) ? best(false) - best(true) : undefined;
};
/** The most Power the margins' bars show to each side. */
const FAR = 40;
const across = (m: number) => (Math.sign(m) * Math.sqrt(Math.min(Math.abs(m), FAR) / FAR) + 1) / 2;
const ahead = (g: Row) => (margin(g)! > 0 ? PEOPLE : shade(g));
/** The minutes that fill the Lasted column. */
const LONG = 240;
const lasted = (g: Row) => Math.sqrt(Math.min(g.time / 60e3, LONG) / LONG);
const signed = (n: number) => `${n > 0 ? "+" : ""}${n}`.replace("-", "−");
const SEATED = ["People", "Easy", "Medium", "Hard"];
const CELL = 8;
/** How many chapters in a game stopped or ended. */
const far = (g: Row) => (g.progress ? reach({ ...g, winner: undefined }) / 6 : 0);

const SHAPES: Record<string, string> = { circle: "M5 1.5a3.5 3.5 0 1 0 .01 0z", diamond: "M5 .5 8.5 5 5 9.5 1.5 5z", triangle: "M5 1 9 8.5H1z" };
/** A game's mark in the other tabs: its kind's shape in its bots' color, filled once it's over. */
export function Mark({ game: g }: { game: Row }) {
  const { won, over } = ended(g);
  return (
    <svg viewBox="0 0 10 10" className="size-2.5 mt-[5px] shrink-0 self-start overflow-visible" aria-hidden>
      <path d={SHAPES[SYMBOL.range[SYMBOL.domain.indexOf(kindOf(g))]]} fill={shade(g)} fillOpacity={won ? 1 : over ? 0.3 : 0} stroke={shade(g)} strokeWidth="1.4" />
    </svg>
  );
}

/** A cell for each chapter, filled as far as the game got. A finished game has a check in place of the chapters it never played. */
export function Reach({ game: g, failed }: { game: Row; failed: boolean }) {
  return (
    <span className="inline-flex shrink-0" style={{ width: CELL * 10 + 12 }}>
      {chapters(!!g.campaign).map((c, i) => {
        if (ended(g).over && i >= far(g)) return null;
        const part = Math.min(1, Math.max(0, far(g) - i));
        return (
          <span key={i} className={`h-2.5 bg-white/8 ${failed && part && far(g) <= i + 1 ? "outline outline-[#ff4d4d]" : ""}`} style={{ width: CELL - 1, marginRight: 1 }}>
            <span className="block h-full" style={{ width: `${100 * part}%`, background: shade(g), opacity: Math.max(solid(g), 0.45) }} />
          </span>
        );
      })}
      {ended(g).over && (
        <svg viewBox="0 0 10 10" className="ml-0.5 size-2.5" fill="none" stroke="currentColor" strokeWidth="1.6" role="img" aria-label="finished">
          <path d="M1 5.5 4 8.5 9 2" />
        </svg>
      )}
    </span>
  );
}

/** A dot for each seat, people first and then bots by level, with a ring on the winner's. */
export const Seats = ({ game: g }: { game: Row }) => (
  <span className="inline-flex w-16 shrink-0 gap-1">
    {g.seats
      .map((s, i) => ({ i, level: s.bot ? LEVELS[s.bot].name : "People" }))
      .sort((a, b) => SEATED.indexOf(a.level) - SEATED.indexOf(b.level))
      .map(({ i, level }) => (
        <span key={i} className={`size-2 rounded-full ${g.winner === i ? "outline-[1.5px] outline-offset-1 outline-white" : ""}`} style={{ background: color(level) }} />
      ))}
  </span>
);

export const Lasted = ({ game: g }: { game: Row }) => (
  <span className="relative block">
    {length(g.time) || "—"}
    <span className="absolute bottom-0 left-0 h-0.5" style={{ width: `${100 * lasted(g)}%`, background: shade(g), opacity: Math.max(solid(g), 0.45) }} />
  </span>
);

/** Who's ahead and by how much Power: people to the right of the middle, bots to the left. */
export function Margin({ game: g }: { game: Row }) {
  const m = margin(g);
  if (m === undefined) return null;
  const [from, to] = [0.5, across(m)].sort((a, b) => a - b);
  return (
    <span className="flex items-center gap-2">
      <span className="relative h-2.5 w-16 shrink-0 bg-[linear-gradient(rgb(255_255_255/0.3)_0_0)] bg-size-[1px_100%] bg-center bg-no-repeat">
        <span className="absolute inset-y-0" style={{ left: `${100 * from}%`, width: `${100 * (to - from)}%`, background: ahead(g), opacity: Math.max(solid(g), 0.45) }} />
      </span>
      <span className="tabular-nums opacity-75">{signed(m)}</span>
    </span>
  );
}

/** A small Plot, drawn into its cell at the cell's width. */
function Chart({ plot }: { plot: (width: number) => Element }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current!;
    // every cell's width comes at once: reading clientWidth between draws laid the whole table out each time
    const resized = new ResizeObserver(([{ contentRect }]) => el.replaceChildren(plot(contentRect.width)));
    resized.observe(el);
    return () => resized.disconnect();
  }, [plot]);
  return <div ref={ref} className="relative h-6 w-full [&>svg]:absolute font-sans font-normal tracking-normal normal-case [font-variant-caps:normal] hover:z-20" />;
}

const small = { height: 24, margin: 0, marginBottom: 1, color: LEVEL, opacity: { type: "identity" as const }, style: "background: transparent; --plot-background: var(--table); overflow: visible" };
/** The day's games by level, then won, lost and unfinished. */
const parts = (games: Row[]) =>
  LEVEL.domain.flatMap((level) => ENDS.map(([, opacity], i) => ({ level, opacity, end: ["won", "lost", "unfinished"][i], games: games.filter((g) => levelOf(g) === level && solid(g) === opacity) })));

/** A bar of games for each of `rows`, in proportion to the busiest day's. */
const bars = (games: Row[], rows: string[], of: (g: Row) => string, most: number) => (width: number) => {
  const segments = rows.flatMap((row) => {
    let end = 0;
    return parts(games.filter((g) => of(g) === row)).flatMap((p) => (p.games.length ? [{ ...p, row, from: end, to: (end += p.games.length) }] : []));
  });
  return Plot.plot({
    ...small,
    width,
    x: { axis: null, domain: [0, most] },
    y: { axis: null, domain: rows, padding: 0.2 },
    marginLeft: rows.length > 1 ? 22 : 0, // the bars start with the text under them, and the shapes sit over the marks
    symbol: SYMBOL,
    marks: [
      rows.length > 1 ? Plot.dot(rows, { y: (k: string) => k, symbol: (k: string) => k, frameAnchor: "left", dx: -17, r: 1.9, fill: "currentColor", fillOpacity: 0.75 }) : null,
      Plot.barX(segments, {
        x1: "from",
        x2: "to",
        y: "row",
        fill: "level",
        fillOpacity: "opacity",
        title: (s) => `${s.row && `${s.row}, `}${s.level}, ${s.end}: ${s.games.length}`,
        tip: true,
      }),
    ],
  });
};
/** How many games fall in each of `bins` equal parts of the column, `at` 0 to 1 across it. A bar's height is the square root of its games, split by their share of it when they have an `ink`. */
const histogram =
  (games: Row[], bins: number, at: (g: Row) => number, { span = (w) => w, ink }: { span?: (width: number) => number; ink?: (g: Row) => string } = {}) =>
  (width: number) => {
    const parts = [...Map.groupBy(games, (g) => Math.min(bins - 1, Math.floor(at(g) * bins)))].flatMap(([k, gs]) => {
      let low = 0;
      return [...Map.groupBy(gs, ink ?? (() => "white"))].sort(([a], [b]) => LEVEL.range.indexOf(a) - LEVEL.range.indexOf(b)).map(([fill, part]) => ({ k, fill, low, high: (low += part.length / Math.sqrt(gs.length)) }));
    });
    return Plot.plot({
      ...small,
      color: { type: "identity" },
      width,
      x: { axis: null, domain: [0, bins], range: [0, span(width)] },
      y: { axis: null },
      marks: [
        Plot.rect(parts, { x1: "k", x2: (d: { k: number }) => d.k + 1, y1: "low", y2: "high", fill: "fill", fillOpacity: ink ? 0.85 : 0.5, insetRight: 1, shapeRendering: "crispEdges" }),
        Plot.ruleY([0], { strokeOpacity: 0.3 }),
      ],
    });
  };

/** The day's row, over its games: each column's spread, lined up with the marks under it. */
export const Summary = memo(function Summary({ className, day, games, most, change }: { className: string; day: string; games: Row[]; most: number; change?: number }) {
  const hour = (g: Row) => new Date(g.created).getHours();
  return (
    <tr className={`${className} align-bottom`}>
      <th className="label text-right! whitespace-pre-line">
        {day.replace(" ", "\n")}
        <Chart plot={histogram(games, 24, (g) => hour(g) / 24, { span: () => 48 })} />
      </th>
      <th className="font-normal! opacity-75">
        {games.length} {games.length === 1 ? "game" : "games"}
        {change !== undefined && (
          <span className="whitespace-nowrap" title="Against the same day last week. Today, against last week by this time.">
            {" "}
            {signed(Math.round(100 * change))}%
          </span>
        )}
      </th>
      <th>
        <Chart plot={bars(games, SYMBOL.domain, kindOf, most)} />
      </th>
      <th>
        <Chart
          plot={histogram(
            games.filter((g) => g.progress),
            10,
            (g) => far(g) / 10,
            { span: () => CELL * 10, ink: shade },
          )}
        />
      </th>
      <th>
        <Chart plot={bars(games, [""], () => "", most)} />
      </th>
      <th>
        <Chart
          plot={histogram(
            games.filter((g) => g.time),
            12,
            lasted,
            { ink: shade },
          )}
        />
      </th>
      <th className="font-normal! whitespace-nowrap opacity-75">
        {games.filter((g) => ended(g).won).length} won, {games.filter((g) => ended(g).over && !ended(g).won).length} lost
      </th>
      <th>
        <Chart
          plot={histogram(
            games.filter((g) => margin(g) !== undefined),
            16,
            (g) => across(margin(g)!),
            { span: () => 64, ink: (g) => (margin(g) ? ahead(g) : "white") },
          )}
        />
      </th>
    </tr>
  );
});
