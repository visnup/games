import * as Plot from "@observablehq/plot";
import type { FunctionReturnType } from "convex/server";
import { useConvex, useQuery } from "convex/react";
import { useEffect, useMemo, useRef, useState } from "react";
import { api } from "../../convex/_generated/api";
import { key } from "../browser.ts";
import { actName } from "../describe.ts";
import { length } from "./Kind";
import { LEVELS } from "./seats";

export type Row = FunctionReturnType<typeof api.usage.games>["page"][number];
type Level = "Easy" | "Medium" | "Hard" | "Mixed";
export type Device = Row["devices"][number];
type Game = Row & {
  row: string;
  color: string;
  device?: Device;
  pace?: number;
  timed?: boolean;
  who: string;
  first: boolean;
  lineup: string;
  level: Level;
  chosen: boolean;
  next: string;
  far: number;
  minutes: number;
  margin?: number;
  won: boolean;
  over: boolean;
  jitter: number;
};

export const COLOR = { domain: ["Easy", "Medium", "Hard", "Mixed"], range: ["#00a888", "#338ced", "#e76624", "#b9b4d6"] };
export const DAY = 864e5;
/** The first of each chapter's 6 rounds, by act and chapter. A campaign's acts have 3, 3 and 4. */
const BASE = [1, 2, 3, 4, 5].map((c) => ({ act: 0, c, label: `ch ${c}` }));
const CAMPAIGN = [1, 2, 3].flatMap((act) => Array.from({ length: act < 3 ? 3 : 4 }, (_, i) => ({ act, c: i + 1, label: i ? "" : actName(act) })));
export const chapters = (campaign: boolean) => (campaign ? CAMPAIGN : BASE);

/** How many rounds in a game got: all of them once it's over, else halfway through its last. Between acts, a campaign's chapter is one past the act's last. */
export function reach(g: Row) {
  const all = chapters(!!g.campaign);
  const { act = 0, chapter, round } = g.progress!;
  const at = all.findLastIndex((c) => c.act === act && c.c <= chapter);
  return g.winner !== undefined ? all.length * 6 : at * 6 + (all[at].c < chapter ? 6 : Math.min(Math.max(round, 1), 6)) - 0.5;
}

/** The site's owner, by each browser and player they've played as. */
export function useMine(rows: Row[]): Set<string> {
  const tables = useQuery(api.accounts.get, { key: key() })?.tables;
  return useMemo(() => {
    const players = new Set<string>(tables?.map((t) => t.player));
    return new Set(rows.flatMap((g) => g.seats.flatMap((s, i) => (s.id && players.has(s.id) ? [g.devices.find((d) => d.seat === i)?.browser ?? s.id] : []))));
  }, [rows, tables]);
}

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
    const over = g.winner !== undefined;
    const game: Game = {
      ...g,
      row: "",
      color: level,
      device: g.devices.find((d) => d.seat === i),
      who,
      first: !before,
      lineup: !before && lineup === "MM" ? "MM, default" : lineup,
      level,
      chosen: lineup !== (before ? before.lineup.split(",")[0] : "MM"),
      next: "none",
      far: reach(g),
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
export const early = (g: Row) => g.winner === undefined && g.progress!.round <= 1 && g.progress!.chapter === 1 && (g.progress!.act ?? 1) === 1;

const describe = (g: Game) =>
  [
    `${g.table}${g.n > 1 ? ` #${g.n}` : ""}`,
    `${g.campaign ? "Campaign" : g.leaders ? "Leaders & Lore" : "Base"}, ${g.lineup}${g.chosen ? ", chosen" : ""}`,
    `${g.over ? "Finished" : `Left in ${g.progress!.act ? `${actName(g.progress!.act)}, ` : ""}chapter ${g.progress!.chapter}, round ${g.progress!.round}`}, ${length(g.time) || "under a minute"}`,
    ...(g.margin === undefined ? [] : [`${g.won ? "Won" : "Lost"}, ${g.margin > 0 ? "+" : ""}${g.margin}`]),
  ].join("\n");

type Panel = "day" | "base" | "campaign" | "pace" | "time" | "margin";
/** What to draw: a color for each `Game.color`, its rows in order, each panel's share of the width, and the counts on the right. */
type Spec = { color: { domain: string[]; range: string[] }; rows: string[]; panels: [Panel, number][]; label: number; matrix: { title: string; columns: string[]; has: (g: Game, column: string) => boolean } };

/** The panels, `width` wide: a row per `Game.row` and a mark per game, under each panel's histogram. */
function draw(all: Game[], games: Game[], width: number, spec: Spec) {
  const lineups = spec.rows.filter((r) => games.some((g) => g.row === r));
  const by = Map.groupBy(games, (g) => g.row);
  const height = lineups.length * 34 + 46;
  const { label } = spec;
  const next = 210;
  const unit = (width - label - next) / spec.panels.reduce((t, [, share]) => t + share, 0);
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
    const frame = { width: share * unit + (first ? label : 0), marginLeft: first ? label : 6, marginRight: 14, style, color: spec.color };
    const spread = Plot.plot({
      ...frame,
      height: 62,
      marginTop: 6,
      marginBottom: 2,
      x: { ...x, axis: null },
      y: { axis: null },
      marks: [Plot.rectY(data, Plot.binX<Plot.RectYOptions>({ y: "count" }, { x: value, fill: "color", thresholds: bins, inset: 0.4, tip: true }))],
    });
    const chart = Plot.plot({
      ...frame,
      height,
      marginTop: 2,
      marginBottom: 40,
      opacity: { type: "identity" },
      x: { grid: true, label: title, labelAnchor: "center", labelArrow: "none", ...x },
      y: { domain: [-0.5, 0.5], axis: null },
      fy: { domain: lineups, label: null, padding: 0.06, axis: first ? "left" : null, tickFormat: (l: string) => l.replace(", ", "\n") },
      marks: [
        Plot.frame({ strokeOpacity: 0.1 }),
        Plot.text(lineups, { fy: (l: string) => l, text: () => "" }), // Plot drops an empty row's frame and axis
        ...extra,
        Plot.dot(data, { x: value, y: "jitter", fy: "row", r: 2, fill: "color", fillOpacity: (g: Game) => (filled(g) ? 0.9 : 0), stroke: "color", strokeWidth: 1, className: "games" }),
        ...(first ? [] : [Plot.tickX(data, Plot.groupZ({ x: "median" }, { x: value, z: "row", fy: "row", stroke: "white", strokeWidth: 1.5 }))]),
        Plot.tip(data, Plot.pointer({ x: value, y: "jitter", fy: "row", title: describe })),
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
    return { domain: [0, all.length * 7], ticks: [...all.map((_, i) => i * 6), all.length * 6], tickFormat: (t: number) => (t === all.length * 6 ? "end" : all[t / 6].label) };
  };
  /** Beside "end", how many of a row's games finished, those left in the first round included. */
  const finished = (campaign: boolean) =>
    Plot.text(
      lineups.flatMap((l) => {
        const gs = all.filter((g) => g.row === l && !!g.campaign === campaign);
        return gs.length ? [{ l, text: `${Math.round((100 * gs.filter((g) => g.over).length) / gs.length)}%\nof ${gs.length}` }] : [];
      }),
      { x: chapters(campaign).length * 6, fy: "l", text: "text", dx: 6, textAnchor: "start", fontSize: 9, fillOpacity: 0.8 },
    );
  const steps = (campaign: boolean) => Array.from({ length: chapters(campaign).length * 6 + 2 }, (_, i) => i);

  const every = Math.ceil(days / 12);
  const draws: Record<Panel, (share: number) => void> = {
    day: (share) => {
      const shown = Array.from({ length: Math.ceil(days / every) }, (_, i) => start + (days - 1 - i * every) * DAY);
      panel(
        share,
        "day started",
        {
          domain: [start + days * DAY, start - Math.max(1, days / 3) * DAY],
          ticks: shown.map((t) => t + DAY / 2),
          tickSize: 0,
          grid: false,
          tickFormat: (t: number) => String(new Date(t).getDate()),
        },
        (g) => g.created,
        Array.from({ length: Math.min(days * 4, 60) + 1 }, (_, i) => start + (i * days * DAY) / Math.min(days * 4, 60)),
        (g) => g.chosen,
        { first: true, extra: [Plot.gridX(shown), note((gs, l) => `${gs.length} g ${new Set(gs.map((g) => g.who)).size} p\n${all.filter((g) => g.row === l && early(g)).length} early`, "right")] },
      );
    },
    base: (share) => {
      panel(
        share,
        "progress, base and Leaders & Lore",
        rounds(false),
        (g) => g.far,
        steps(false),
        (g) => g.over,
        { shown: (g) => !g.campaign, extra: [finished(false)] },
      );
    },
    campaign: (share) => {
      panel(
        share,
        "progress, campaigns",
        rounds(true),
        (g) => g.far,
        steps(true),
        (g) => g.over,
        { shown: (g) => !!g.campaign, extra: [finished(true)] },
      );
    },
    pace: (share) => {
      panel(
        share,
        "seconds a pick",
        { type: "log", domain: [4, 300], ticks: [5, 10, 20, 60, 120, 300], tickFormat: "d" },
        (g) => g.pace,
        log(4, 300),
        (g) => !!g.timed,
      );
    },
    time: (share) => {
      panel(
        share,
        "first to last pick",
        { type: "log", domain: [0.3, 20000], ticks: [1, 10, 60, 600, 1440, 14400], tickFormat: (m: number) => (m < 60 ? `${m}m` : m < 1440 ? `${m / 60}h` : `${m / 1440}d`) },
        (g) => (g.last ? g.minutes : undefined),
        log(0.3, 20000),
        (g) => g.over,
      );
    },
    margin: (share) => {
      panel(
        share,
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
    },
  };
  for (const [name, share] of spec.panels) draws[name](share);
  const { columns, has, title } = spec.matrix;
  const cells = lineups.flatMap((l) => columns.map((k) => ({ l, k, n: by.get(l)!.filter((g) => has(g, k)).length, of: by.get(l)!.length })));
  const matrix = Plot.plot({
    width: next,
    height,
    marginLeft: 4,
    marginRight: 0,
    marginTop: 2,
    marginBottom: 40,
    style,
    x: { domain: columns, tickSize: 0, label: title, labelAnchor: "center", labelArrow: "none", tickFormat: (k: string) => (k === "Medium" ? "Med" : k) },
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

/** The rows' game that got furthest for each person, so nobody counts twice in one. */
const once = (games: Game[]) => [...Map.groupBy(games, (g) => `${g.who} ${g.row}`).values()].map((gs) => gs.reduce((a, b) => (b.far >= a.far ? b : a)));

/** Redraws `draw`'s charts when their data or width changes. */
export function Drawn({ draw, className }: { draw: (width: number) => Element[]; className: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current!;
    let width = 0;
    let frame = 0;
    // a redraw inside the callback resizes what it observes: "ResizeObserver loop completed with undelivered notifications"
    const resized = new ResizeObserver(() => {
      if (el.clientWidth === width) return;
      width = el.clientWidth;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => el.replaceChildren(...draw(Math.max(width, 1180))));
    });
    resized.observe(el);
    return () => (cancelAnimationFrame(frame), resized.disconnect());
  }, [draw]);
  return <div ref={ref} className={`grid justify-start overflow-x-auto [&_figure]:m-0 [&>:hover]:z-10 [&_svg]:max-w-none! ${className}`} />;
}

/** `quick` keeps games left in the first round, and `single` counts each person once a row. */
type Props = { games: Row[]; quick: boolean; single: boolean; children: React.ReactNode };

function Panels({ all, quick, single, spec, title, note, children }: Omit<Props, "games"> & { all: Game[]; spec: Spec; title: string; note: string }) {
  const draws = useMemo(() => {
    const kept = quick ? all : all.filter((g) => !early(g));
    const shown = single ? once(kept) : kept;
    return (width: number) => (shown.length ? draw(all, shown, width, spec) : []);
  }, [all, quick, single, spec]);
  return (
    <div className="w-full min-w-0">
      <div className="mb-2 flex flex-wrap items-baseline gap-x-4 text-sm">
        <span className="label font-semibold">{title}</span>
        {spec.color.domain.map((name, i) => (
          <span key={name}>
            <span className="mr-1 inline-block size-2.5 rounded-full" style={{ background: spec.color.range[i] }} />
            {name}
          </span>
        ))}
        <span className="opacity-60">{note} White: the median.</span>
        {children}
      </div>
      <Drawn draw={draws} className="grid-flow-col grid-rows-[auto_auto]" />
    </div>
  );
}

const LEVEL_NAMES = [...COLOR.domain, "people", "none"];

/** How people fare with each lineup of bots, a mark for each game one person played against them. */
export function Bots({ games, ...props }: Props) {
  const mine = useMine(games);
  const [all, spec] = useMemo((): [Game[], Spec] => {
    const all = gamesOf(games).flatMap((g) => (mine.has(g.who) ? [] : [{ ...g, row: g.lineup }]));
    const size = (l: string) => ["E", "M", "H"].indexOf(l[0]) * 10 + l.split(",")[0].length + (new Set(l.split(",")[0]).size > 1 ? 50 : 0) - (l.includes(",") ? 0.5 : 0);
    const rows = [...new Set(all.map((g) => g.lineup))].sort((a, b) => size(a) - size(b));
    return [
      all,
      {
        color: COLOR,
        rows,
        label: 48,
        panels: [
          ["day", 22],
          ["base", 20],
          ["campaign", 17],
          ["time", 18],
          ["margin", 23],
        ],
        matrix: { title: "their next game", columns: LEVEL_NAMES, has: (g, k) => g.next === k },
      },
    ];
  }, [games, mine]);
  return <Panels all={all} spec={spec} title="One person against bots" note="Filled: they chose the lineup, finished, finished, finished, won." {...props} />;
}

const FORMS = { domain: ["phone", "tablet", "desktop"], range: ["#d28e05", "#e24d8b", "#9887ef"] };
export const form = (d: Device) => (Math.min(d.width, d.height) < 500 || d.width < 640 ? "phone" : d.coarse ? "tablet" : "desktop");
const SHAPES: [string, (d: Device) => boolean][] = [
  ["phone, portrait", (d) => form(d) === "phone" && d.height > d.width],
  ["phone, landscape", (d) => form(d) === "phone" && d.height <= d.width],
  ["tablet, portrait", (d) => form(d) === "tablet" && d.height > d.width],
  ["tablet, landscape", (d) => form(d) === "tablet" && d.height <= d.width],
  ["desktop, under 800 tall", (d) => form(d) === "desktop" && d.height < 800],
  ["desktop", (d) => form(d) === "desktop" && d.height >= 800 && d.width < 1920],
  ["desktop, 1920+ wide", (d) => form(d) === "desktop" && d.height >= 800 && d.width >= 1920],
];
const DEVICES: Spec = {
  color: FORMS,
  rows: SHAPES.map(([name]) => name),
  label: 78,
  panels: [
    ["day", 24],
    ["base", 22],
    ["campaign", 18],
    ["pace", 22],
    ["time", 20],
  ],
  matrix: {
    title: "played, and played again",
    columns: ["Base", "L&L", "Camp.", "again"],
    has: (g, k) => (k === "again" ? g.next !== "none" : k === "Camp." ? !!g.campaign : k === "L&L" ? !!g.leaders : k === "Base" && !g.campaign && !g.leaders),
  },
};

/** Every game since has its picks timed. */
const TIMED = Date.parse("2027-01-01");

/** How games go on each shape of window, over a map of everyone's windows. */
export function Devices({ games, ...props }: Props) {
  const convex = useConvex();
  const [counts, setCounts] = useState<FunctionReturnType<typeof api.usage.picks>>([]);
  const missing = JSON.stringify(games.filter((g) => !g.idle && g.created < TIMED && g.devices.length && !g.devices.some((d) => d.paces) && !counts.some((c) => c.game === g.id)).map((g) => g.id));
  useEffect(() => {
    const ids = JSON.parse(missing) as Row["id"][];
    if (ids.length) void convex.query(api.usage.picks, { games: ids, key: key() }).then((more) => setCounts((all) => [...all, ...more]));
  }, [convex, missing]);
  const mine = useMine(games);
  const all = useMemo(() => {
    const by = new Map(counts.map((c) => [c.game, c.picks]));
    return gamesOf(games).flatMap((g): Game[] => {
      const { device } = g;
      if (!device || mine.has(g.who)) return [];
      const gaps = Object.values(device.paces ?? {}).flat();
      const timed = gaps.length >= 10;
      const picks = by.get(g.id) ?? 0;
      // games from before picks were timed give an average, if they weren't left and come back to
      const pace = timed ? gaps.sort((a, b) => a - b)[gaps.length >> 1] : picks >= 30 && g.time < 3 * 3600e3 ? g.time / 1e3 / picks : undefined;
      return [{ ...g, row: SHAPES.find(([, is]) => is(device))![0], color: form(device), pace, timed }];
    });
  }, [games, counts, mine]);
  const windows = useMemo(() => {
    const last = new Map<string, Device & { over: boolean }>();
    for (const g of games.filter((g) => !g.idle).toSorted((a, b) => a.created - b.created))
      for (const d of g.devices) if (!mine.has(d.browser ?? g.seats[d.seat].id ?? "")) last.set(d.browser ?? `${g.id} ${d.seat}`, { ...d, over: g.winner !== undefined });
    return (width: number) => (last.size ? map([...last.values()], width) : []);
  }, [games, mine]);
  return (
    <div className="w-full min-w-0">
      <Panels all={all} spec={DEVICES} title="One person against bots, by window" note="Filled: they chose the lineup, finished, finished, each pick was timed, finished." {...props} />
      <Drawn draw={windows} className="mt-4 grid-cols-[auto_auto_auto_auto]" />
    </div>
  );
}

/** Everyone's latest window: width by height, each edge's histogram and running share, and which traits go together. */
function map(people: (Device & { over: boolean })[], width: number) {
  const traits = 520;
  const deep = 48; // of every histogram and running share
  const w = width - traits - 2 * deep - 54;
  const style = "background: transparent; font-size: 10px; overflow: visible; --plot-background: var(--table)";
  const x: Plot.ScaleOptions = { domain: [0, 2700], clamp: true };
  const y: Plot.ScaleOptions = { domain: [0, 1400], clamp: true };
  const height = ((w - 44) * 1400) / 2700 + 36; // a pixel across is a pixel down, inside the margins
  const every = (from: number, to: number, by: number) => Array.from({ length: Math.floor((to - from) / by) + 1 }, (_, i) => from + i * by);
  const [wide, tall] = [every(200, 2600, 200), every(200, 1200, 200)];
  const below = (k: "width" | "height", v: number) => Math.round((100 * people.filter((d) => d[k] < v).length) / people.length);
  const run = (k: "width" | "height", [from, to]: number[]) => every(from, to, 10).map((v) => ({ v, p: below(k, v) }));
  // a bar's length is the square root of its people, split by their share of it
  const bars = (k: "width" | "height", by: number, most: number) =>
    [...Map.groupBy(people, (d) => Math.floor(Math.min(d[k], most - 1) / by) * by)].flatMap(([from, ds]) => {
      let below = 0;
      return FORMS.domain.flatMap((name) => {
        const n = ds.filter((d) => form(d) === name).length;
        const end = (m: number) => (m / ds.length) ** 2 * ds.length;
        const part = { from, to: from + by, low: end(below), high: end((below += n)), name, title: `${from} to ${from + by}\n${n} ${name}${n < ds.length ? ` of ${ds.length}` : ""}` };
        return n ? [part] : [];
      });
    });
  const [byWidth, byHeight] = [bars("width", 40, 2700), bars("height", 25, 1400)];
  const count: Plot.ScaleOptions = { type: "sqrt", domain: [0, Math.max(...[...byWidth, ...byHeight].map((b) => b.high))] };
  // the board's layouts, from `Board.tsx`'s breakpoints
  const [two, three] = [640, 900];
  const breaks = Plot.ruleX([two, three], { stroke: "#f2cf63", strokeOpacity: 0.6 });
  const layouts = [
    { at: two, name: "1 column", is: (d: Device) => d.width < two },
    { at: two, name: "2 columns", is: (d: Device) => d.width >= two && d.width < three },
    { at: three, name: "3 columns", is: (d: Device) => d.width >= three },
  ].map(({ at, name, is }) => ({ at, text: `${name}\n${Math.round((100 * people.filter(is).length) / people.length)}%` }));
  const sizes = [
    [1500, 900],
    [1280, 700],
    [411, 732],
  ];
  const left = { width: w, marginLeft: 40, marginRight: 4, style };
  const right = { height, marginTop: 2, marginBottom: 34, marginLeft: 4, style };
  const label = (text: string) => Object.assign(document.createElement("div"), { className: "self-end px-1 text-xs opacity-60", textContent: text });
  const has: [string, (d: Device) => boolean][] = [
    ...FORMS.domain.map((f): [string, (d: Device) => boolean] => [f, (d) => form(d) === f]),
    ["touch", (d) => d.input === "touch"],
    ["mouse", (d) => d.input === "mouse"],
    ["no hover", (d) => !d.hover],
    ["portrait", (d) => d.height > d.width],
    ["1× pixels", (d) => d.ratio <= 1],
    ["1 to 2×", (d) => d.ratio > 1 && d.ratio < 2],
    ["2×", (d) => d.ratio >= 2 && d.ratio < 2.5],
    ["2.5× and up", (d) => d.ratio >= 2.5],
    ["under 700 tall", (d) => d.height < 700],
    ["under 800 tall", (d) => d.height < 800],
    ["1920+ wide", (d) => d.width >= 1920],
    ["2400+ wide", (d) => d.width >= 2400],
  ];
  type Pair = { a: string; b: string; n: number; of: number };
  const pairs = has.flatMap(([a, isA]) => has.map(([b, isB]): Pair => ({ a, b, n: people.filter((d) => isA(d) && isB(d)).length, of: Math.max(1, people.filter(isA).length) })));
  const names = has.map(([name]) => name);
  const together = Plot.plot({
    width: traits,
    height: Math.min(500, 2 * deep + 22 + height),
    marginLeft: 100,
    marginRight: 30,
    marginTop: 82,
    marginBottom: 2,
    style,
    x: { domain: names, axis: "top", tickRotate: -50, tickSize: 0, label: null },
    y: { domain: names, tickSize: 0, label: null },
    opacity: { type: "identity" },
    marks: [
      Plot.cell(pairs, { x: "b", y: "a", inset: 0.5, fill: "#8b66e8", fillOpacity: (d: Pair) => 0.06 + (0.8 * d.n) / d.of, title: (d: Pair) => `${d.n} of the ${d.of} with ${d.a}: ${d.b}`, tip: true }),
      Plot.text(pairs, { x: "b", y: "a", text: (d: Pair) => (d.n ? String(d.n) : ""), fill: "white" }),
    ],
  });
  const corner = document.createElement("div");
  corner.className = "row-span-3";
  corner.append(together);
  const narrower = Plot.plot({
    ...left,
    height: deep + 14,
    marginTop: 12,
    marginBottom: 2,
    x: { ...x, axis: null },
    y: { domain: [0, 100], ticks: 3, grid: true, label: null, tickFormat: (d: number) => `${d}%` },
    marks: [
      Plot.areaY(run("width", [0, 2700]), { x: "v", y: "p", fill: "#8f89c4", fillOpacity: 0.3 }),
      Plot.text(wide, { x: (d: number) => d, y: (d: number) => below("width", d), text: (d: number) => String(below("width", d)), dy: -6 }),
      breaks,
    ],
  });
  const widths = Plot.plot({
    ...left,
    height: deep + 8,
    marginTop: 6,
    marginBottom: 2,
    x: { ...x, axis: null },
    y: { ...count, ticks: [0, 10, 40], tickFormat: "d", label: null },
    color: FORMS,
    marks: [Plot.rect(byWidth, { x1: "from", x2: "to", y1: "low", y2: "high", fill: "name", inset: 0.4, title: "title", tip: true }), breaks, Plot.text(["people"], { frameAnchor: "top-left", dx: 4, fillOpacity: 0.6 })],
  });
  const scatter = Plot.plot({
    ...left,
    height,
    marginTop: 2,
    marginBottom: 34,
    x: { ...x, ticks: wide, label: "width", labelAnchor: "center", labelArrow: "none" },
    y: { ...y, ticks: tall, grid: true, label: null },
    color: FORMS,
    opacity: { type: "identity" },
    marks: [
      Plot.gridX(wide),
      breaks,
      ...layouts.map((l, i) => Plot.text([l], { x: "at", text: "text", frameAnchor: "top", textAnchor: i ? "start" : "end", dx: i ? 4 : -4, dy: 4, fill: "#f2cf63" })),
      Plot.text(["↑ height"], { frameAnchor: "top-left", textAnchor: "end", dx: 2, dy: 4 }),
      Plot.rect(sizes, { x1: 0, y1: 0, x2: "0", y2: "1", stroke: "white", strokeOpacity: 0.35, strokeDasharray: "4,3" }),
      // the widest box's label goes outside it, clear of the next one's
      ...sizes.map(([a, b], k) => Plot.text([`${a}×${b}`], { x: [a], y: [0], textAnchor: k ? "end" : "start", dx: k ? -4 : 4, dy: -6, fillOpacity: 0.7 })),
      Plot.dot(people, { x: "width", y: "height", r: 2, fill: form, stroke: form, fillOpacity: (d: { over: boolean }) => (d.over ? 0.75 : 0) }),
      Plot.crosshair(people, { x: "width", y: "height", color: "white", ruleStrokeOpacity: 0.5, textFill: "white", textStroke: "var(--table)", textStrokeWidth: 8 }),
    ],
  });
  const heights = Plot.plot({
    ...right,
    width: deep + 24,
    marginRight: 20,
    x: { ...count, axis: null },
    y: { ...y, axis: null },
    color: FORMS,
    marks: [Plot.rect(byHeight, { y1: "from", y2: "to", x1: "low", x2: "high", fill: "name", inset: 0.4, title: "title", tip: true })],
  });
  const shorter = Plot.plot({
    ...right,
    width: deep + 30,
    marginRight: 26,
    x: { domain: [0, 100], axis: null },
    y: { ...y, axis: null },
    marks: [
      Plot.areaX(run("height", [0, 1400]), { y: "v", x: "p", fill: "#8f89c4", fillOpacity: 0.3 }),
      Plot.text(tall, { y: (d: number) => d, x: (d: number) => below("height", d), text: (d: number) => `${below("height", d)}%`, dx: 4, textAnchor: "start" }),
    ],
  });
  // the crosshair runs on through the charts at the edges
  const extend = (chart: typeof scatter, at: (d: Device) => Record<string, number>) => {
    const line = chart.appendChild(document.createElementNS("http://www.w3.org/2000/svg", "line"));
    line.setAttribute("stroke", "white");
    line.setAttribute("stroke-opacity", "0.5");
    scatter.addEventListener("input", () => {
      line.style.display = scatter.value ? "" : "none";
      if (scatter.value) for (const [k, v] of Object.entries(at(scatter.value as Device))) line.setAttribute(k, String(v));
    });
  };
  const across = (d: Device) => scatter.scale("x")!.apply(d.width) as number;
  const down = (d: Device) => scatter.scale("y")!.apply(d.height) as number;
  extend(narrower, (d) => ({ x1: across(d), x2: across(d), y1: 12, y2: deep + 14 }));
  extend(widths, (d) => ({ x1: across(d), x2: across(d), y1: 0, y2: deep + 10 }));
  extend(heights, (d) => ({ x1: -4, x2: deep + 24, y1: down(d), y2: down(d) }));
  extend(shorter, (d) => ({ x1: 0, x2: deep + 4, y1: down(d), y2: down(d) }));
  return [narrower, label(""), label(""), corner, widths, label("people"), label(""), scatter, heights, shorter];
}
