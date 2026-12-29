import * as Plot from "@observablehq/plot";
import type { FunctionReturnType } from "convex/server";
import { useEffect, useRef } from "react";
import type { api } from "../../convex/_generated/api";
import { actName } from "../describe.ts";
import { length } from "./Kind";
import { LEVELS } from "./seats";

type Row = FunctionReturnType<typeof api.usage.games>["page"][number];
type Level = "Easy" | "Medium" | "Hard" | "Mixed";
type Game = Row & { who: string; first: boolean; lineup: string; level: Level; chosen: boolean; next: string; far: number; minutes: number; margin?: number; won: boolean; over: boolean; jitter: number };

const COLOR = { domain: ["Easy", "Medium", "Hard", "Mixed"], range: ["#00a888", "#338ced", "#e76624", "#b9b4d6"] };
const DAY = 864e5;
/** The first of each chapter's 6 rounds, by act and chapter. A campaign's acts have 3, 3 and 4. */
const BASE = [1, 2, 3, 4, 5].map((c) => ({ act: 0, c, label: `ch ${c}` }));
const CAMPAIGN = [1, 2, 3].flatMap((act) => Array.from({ length: act < 3 ? 3 : 4 }, (_, i) => ({ act, c: i + 1, label: i ? "" : actName(act) })));
const chapters = (campaign: boolean) => (campaign ? CAMPAIGN : BASE);

/** Everyone's games against bots alone, oldest first, each beside the same person's games before and after it. */
function gamesOf(rows: Row[]): Game[] {
  const last = new Map<string, Game>();
  const games: Game[] = [];
  for (const g of rows.filter((g) => !g.idle && g.progress).toSorted((a, b) => a.created - b.created)) {
    const people = g.seats.flatMap((s, i) => (s.bot ? [] : [{ i, who: g.devices.find((d) => d.seat === i)?.browser ?? s.id! }]));
    const bots = g.seats.flatMap((s) => (s.bot ? [LEVELS[s.bot].name] : []));
    if (people.length !== 1 || !bots.length) {
      for (const { who } of people) {
        const before = last.get(who);
        if (before?.next === "none") before.next = "people";
      }
      continue;
    }
    const [{ i, who }] = people;
    const order = ["Easy", "Medium", "Hard"];
    const lineup = bots
      .toSorted((a, b) => order.indexOf(a) - order.indexOf(b))
      .map((b) => b[0])
      .join("");
    const level = (new Set(bots).size > 1 ? "Mixed" : bots[0]) as Level;
    const before = last.get(who);
    if (before?.next === "none") before.next = level;
    const { act = 0, chapter, round } = g.progress!;
    const over = g.winner !== undefined;
    const all = chapters(!!g.campaign);
    const at = all.findIndex((c) => c.act === act && c.c === chapter);
    const game: Game = {
      ...g,
      who,
      first: !before,
      lineup: !before && lineup === "MM" ? "MM, default" : lineup,
      level,
      chosen: lineup !== (before ? before.lineup.split(",")[0] : "MM"),
      next: "none",
      far: over ? all.length * 6 : at * 6 + Math.min(Math.max(round, 1), 6) - 0.5,
      minutes: Math.max((g.last ?? g.created) - g.created, 18e3) / 60e3,
      margin: g.power && typeof g.winner === "number" && !g.campaign ? g.power[i] - Math.max(...g.power.filter((_, j) => j !== i)) : undefined,
      won: g.winner === i,
      over,
      jitter: ((games.length * 0.618) % 1) * 0.8 - 0.4,
    };
    last.set(who, game);
    games.push(game);
  }
  return games;
}

/** Whether they left in the first round. */
const early = (g: Game) => !g.over && g.progress!.round <= 1 && g.progress!.chapter === 1 && (g.progress!.act ?? 1) === 1;

const describe = (g: Game) =>
  [
    `${g.table}${g.n > 1 ? ` #${g.n}` : ""}`,
    `${g.campaign ? "Campaign" : g.leaders ? "Leaders & Lore" : "Base"}, ${g.lineup}${g.chosen ? ", chosen" : ""}`,
    `${g.over ? "Finished" : `Left in ${g.progress!.act ? `${actName(g.progress!.act)}, ` : ""}chapter ${g.progress!.chapter}, round ${g.progress!.round}`}, ${length(g.time) || "under a minute"}`,
    ...(g.margin === undefined ? [] : [`${g.won ? "Won" : "Lost"}, ${g.margin > 0 ? "+" : ""}${g.margin}`]),
  ].join("\n");

/** The panels, `width` wide: a row per lineup and a mark per game, under each panel's histogram. */
function draw(all: Game[], games: Game[], width: number) {
  const size = (l: string) => ["E", "M", "H"].indexOf(l[0]) * 10 + l.split(",")[0].length + (new Set(l.split(",")[0]).size > 1 ? 50 : 0) - (l.includes(",") ? 0.5 : 0);
  const lineups = [...new Set(games.map((g) => g.lineup))].sort((a, b) => size(a) - size(b));
  const by = Map.groupBy(games, (g) => g.lineup);
  const height = lineups.length * 34 + 46;
  const label = 76;
  const next = 210;
  const unit = (width - label - next) / 100;
  const style = "background: transparent; font-size: 10px; overflow: visible; --plot-background: var(--table)";
  const start = new Date(Math.min(...games.map((g) => g.created))).setHours(0, 0, 0, 0);
  const days = Math.ceil((Date.now() - start) / DAY);
  const log = (a: number, b: number) => Array.from({ length: 25 }, (_, i) => a * (b / a) ** (i / 24));
  const charts: (SVGSVGElement | HTMLElement)[] = [];
  const marks: { node: SVGElement; who: string }[] = [];

  const panel = (
    share: number,
    title: string,
    x: Plot.ScaleOptions,
    value: (g: Game) => number | undefined,
    bins: number[],
    filled: (g: Game) => boolean,
    { shown = () => true, extra = [], first = false }: { shown?: (g: Game) => boolean; extra?: Plot.Markish[]; first?: boolean } = {},
  ) => {
    const data = games.filter((g) => shown(g) && value(g) !== undefined);
    const frame = { width: share * unit + (first ? label : 0), marginLeft: first ? label : 6, marginRight: 14, style, color: COLOR };
    const spread = Plot.plot({
      ...frame,
      height: 62,
      marginTop: 6,
      marginBottom: 2,
      x: { ...x, axis: null },
      y: { axis: null },
      marks: [Plot.rectY(data, Plot.binX<Plot.RectYOptions>({ y: "count" }, { x: value, fill: "level", thresholds: bins, inset: 0.4, tip: true }))],
    });
    const chart = Plot.plot({
      ...frame,
      height,
      marginTop: 2,
      marginBottom: 40,
      opacity: { type: "identity" },
      x: { grid: true, label: title, labelAnchor: "center", labelArrow: "none", ...x },
      y: { domain: [-0.5, 0.5], axis: null },
      fy: { domain: lineups, label: null, padding: 0.06, axis: first ? "left" : null },
      marks: [
        Plot.frame({ strokeOpacity: 0.1 }),
        Plot.text(lineups, { fy: (l: string) => l, text: () => "" }), // Plot drops an empty row's frame and axis
        ...extra,
        Plot.dot(data, { x: value, y: "jitter", fy: "lineup", r: 2.4, fill: "level", fillOpacity: (g: Game) => (filled(g) ? 0.9 : 0), stroke: "level", strokeWidth: 1, className: "games" }),
        ...(first ? [] : [Plot.tickX(data, Plot.groupZ({ x: "median" }, { x: value, z: "lineup", fy: "lineup", stroke: "white", strokeWidth: 1.5 }))]),
        Plot.tip(data, Plot.pointer({ x: value, y: "jitter", fy: "lineup", title: describe })),
      ],
    });
    // Plot binds each dot to its index in the data
    for (const node of chart.querySelectorAll<SVGElement>(".games circle")) marks.push({ node, who: data[(node as unknown as { __data__: number }).__data__].who });
    chart.addEventListener("input", () => {
      const who = (chart.value as Game | null)?.who;
      for (const m of marks) m.node.style.opacity = who === undefined || m.who === who ? "" : "0.12";
    });
    chart.addEventListener("dblclick", () => {
      const g = chart.value as Game | null;
      if (g) window.open(`/${g.table}/${g.n}`);
    });
    charts.push(spread, chart);
  };
  const note = (text: (gs: Game[], l: string) => string, anchor: Plot.TextOptions["frameAnchor"]) =>
    Plot.text(lineups, {
      fy: (l: string) => l,
      text: (l: string) => text(by.get(l)!, l),
      frameAnchor: anchor,
      dx: anchor === "right" ? 6 : -2,
      dy: anchor === "right" ? 0 : 2,
      textAnchor: "end",
      fontSize: 9,
      fillOpacity: 0.8,
    });
  const rounds = (campaign: boolean): Plot.ScaleOptions => {
    const all = chapters(campaign);
    return { domain: [0, all.length * 6 + 0.5], ticks: [...all.map((_, i) => i * 6), all.length * 6], tickFormat: (t: number) => (t === all.length * 6 ? "end" : all[t / 6].label) };
  };
  const steps = (campaign: boolean) => Array.from({ length: chapters(campaign).length * 6 + 2 }, (_, i) => i);

  const every = Math.ceil(days / 12);
  panel(
    22,
    "day started",
    { domain: [start, start + (days + Math.max(1, days / 3)) * DAY], ticks: Array.from({ length: Math.ceil(days / every) }, (_, i) => start + i * every * DAY), tickFormat: (t: number) => String(new Date(t).getDate()) },
    (g) => g.created,
    Array.from({ length: Math.min(days * 4, 60) + 1 }, (_, i) => start + (i * days * DAY) / Math.min(days * 4, 60)),
    (g) => g.chosen,
    { first: true, extra: [note((gs, l) => `${gs.length} g ${new Set(gs.map((g) => g.who)).size} p\n${all.filter((g) => g.lineup === l && early(g)).length} early`, "right")] },
  );
  panel(
    20,
    "how far, base and Leaders & Lore",
    rounds(false),
    (g) => g.far,
    steps(false),
    (g) => g.over,
    { shown: (g) => !g.campaign },
  );
  panel(
    17,
    "how far, campaigns",
    rounds(true),
    (g) => g.far,
    steps(true),
    (g) => g.over,
    { shown: (g) => !!g.campaign },
  );
  panel(
    18,
    "first to last pick",
    { type: "log", domain: [0.3, 20000], ticks: [1, 10, 60, 600, 1440, 14400], tickFormat: (m: number) => (m < 60 ? `${m}m` : m < 1440 ? `${m / 60}h` : `${m / 1440}d`) },
    (g) => (g.last ? g.minutes : undefined),
    log(0.3, 20000),
    (g) => g.over,
  );
  panel(
    23,
    "Power over the best bot",
    { domain: [-50, 95], ticks: [-40, -20, 0, 20, 40] },
    (g) => g.margin,
    Array.from({ length: 22 }, (_, i) => -50 + i * 5),
    (g) => g.won,
    {
      extra: [
        Plot.ruleX([0], { strokeOpacity: 0.4 }),
        note((gs) => {
          const done = gs.filter((g) => g.margin !== undefined);
          return done.length ? `won ${done.filter((g) => g.won).length}/${done.length}, fair ${done.reduce((t, g) => t + 1 / g.seats.length, 0).toFixed(1)}` : "";
        }, "top-right"),
      ],
    },
  );
  const nexts = ["Easy", "Medium", "Hard", "Mixed", "people", "none"];
  const cells = lineups.flatMap((l) => nexts.map((k) => ({ l, k, n: by.get(l)!.filter((g) => g.next === k).length, of: by.get(l)!.length })));
  const matrix = Plot.plot({
    width: next,
    height,
    marginLeft: 4,
    marginRight: 0,
    marginTop: 2,
    marginBottom: 40,
    style,
    x: { domain: nexts, tickSize: 0, label: "their next game", labelAnchor: "center", labelArrow: "none", tickFormat: (k: string) => (k === "Medium" ? "Med" : k) },
    y: { domain: lineups, axis: null, padding: 0.06 },
    opacity: { type: "identity" },
    marks: [
      Plot.cell(cells, { x: "k", y: "l", inset: 0.5, fill: "#8b66e8", fillOpacity: (d: (typeof cells)[number]) => 0.06 + (0.85 * d.n) / d.of, title: (d: (typeof cells)[number]) => `${d.n} of ${d.of}`, tip: true }),
      Plot.text(cells, { x: "k", y: "l", text: (d: (typeof cells)[number]) => (d.n ? String(d.n) : ""), fill: "white" }),
    ],
  });
  charts.push(document.createElement("div"), matrix);
  return charts;
}

/**
 * People look at a game, then decide whether to give it the next 20 minutes to 3 hours, so many leave in the first
 * round, nearly all within a minute or two. This says when the last week's newcomers stop fitting that, or nothing.
 * To 2026-12-29, 154 of 389 left in the first round, and 11 of those had stayed 5 minutes.
 */
export function unsettled(rows: Row[], now: number): string | undefined {
  const fresh = gamesOf(rows).filter((g) => g.first && g.created > now - 7 * DAY);
  const left = fresh.filter(early);
  const slow = left.filter((g) => g.minutes >= 5);
  if (left.length >= 20 && slow.length / left.length > 0.2)
    return `${slow.length} of the ${left.length} newcomers who left in round 1 this week had stayed 5 minutes or more. Usually it's 7%. Something may be stopping them.`;
  if (fresh.length >= 40 && left.length / fresh.length > 0.6) return `${left.length} of this week's ${fresh.length} newcomers left in round 1. Usually it's 40%.`;
}

/** How people fare with each lineup of bots, a mark for each game one person played against them. Games they left in the first round stay out unless `quick`. */
export function Bots({ games, quick, children }: { games: Row[]; quick: boolean; children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current!;
    const all = gamesOf(games);
    const shown = quick ? all : all.filter((g) => !early(g));
    let width = 0;
    let frame = 0;
    // a redraw inside the callback resizes what it observes: "ResizeObserver loop completed with undelivered notifications"
    const resized = new ResizeObserver(() => {
      if (el.clientWidth === width) return;
      width = el.clientWidth;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => el.replaceChildren(...(shown.length ? draw(all, shown, Math.max(width, 1180)) : [])));
    });
    resized.observe(el);
    return () => (cancelAnimationFrame(frame), resized.disconnect());
  }, [games, quick]);
  return (
    <div className="w-full min-w-0">
      <div className="mb-2 flex flex-wrap items-baseline gap-x-4 text-sm">
        <span className="label font-semibold">One person against bots</span>
        {COLOR.domain.map((level, i) => (
          <span key={level}>
            <span className="mr-1 inline-block size-2.5 rounded-full" style={{ background: COLOR.range[i] }} />
            {level}
          </span>
        ))}
        <span className="opacity-60">Filled: they chose the lineup, finished, finished, finished, won. White: the median.</span>
        {children}
      </div>
      <div ref={ref} className="grid grid-flow-col grid-rows-[auto_auto] justify-start overflow-x-auto [&_figure]:m-0 [&_svg]:max-w-none!" />
    </div>
  );
}
