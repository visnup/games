import * as Plot from "@observablehq/plot";
import { useRouter } from "next/router";
import { useMemo } from "react";
import { actName } from "../describe.ts";
import { length } from "./Kind";
import { chapters, COLOR, DAY, type Device, Drawn, early, form, reach, type Row, useMine } from "./Panels";
import { LEVELS } from "./seats";

/** An error's game, and when it last came up. */
type Failure = { game?: string; last: number };
/** A game someone played, with who sat at it and what each person did next. */
type Play = Row & {
  who: string[];
  kind: string;
  level: string;
  device?: Device;
  first: boolean;
  far: number;
  over: boolean;
  won: boolean;
  /** Unfinished, with a pick in the last day. */
  going: boolean;
  /** With an error within half an hour of its last pick. */
  failed: boolean;
  /** When its first person started their next game. */
  next?: number;
};
type Person = { id: string; name?: string; known: boolean; games: Play[]; y: number };

export const LEVEL = { domain: [...COLOR.domain, "People"], range: [...COLOR.range, "#e24d8b"] };
export const SYMBOL = { domain: ["Base", "Leaders & Lore", "Campaign"], range: ["circle", "diamond", "triangle"] };
const STYLE = "background: transparent; font-size: 10px; overflow: visible; --plot-background: var(--table)";
const HEAT = "#8b66e8";
const LEFT = 70;
/** How solid a game's part of a total is: won, lost, then unfinished. */
export const ENDS: [(g: Pick<Play, "won" | "over">) => boolean, number][] = [
  [(g) => g.won, 1],
  [(g) => g.over && !g.won, 0.62],
  [(g) => !g.over, 0.32],
];
/** The most people the Players chart gives a row. */
const MOST = 150;
/** The first day people played live. */
const LIVE = new Date(2026, 11, 18).getTime();
/** When devices started to carry their browser's id. */
const KNOWN = new Date(2026, 11, 21).getTime();
/** The bots' level in a game: "Mixed" with more than one, "People" with none. */
export const levelOf = (g: Row) => {
  const levels = new Set(g.seats.flatMap((s) => (s.bot ? [LEVELS[s.bot].name] : [])));
  return levels.size > 1 ? "Mixed" : ([...levels][0] ?? "People");
};
/** What a game waits on, by its `step`. Others show as the engine names them. */
export const STEPS: Record<string, string> = {
  lead: "lead",
  follow: "action card",
  seize: "seizing",
  prelude: "start of turn",
  pips: "pips",
  confirm: "ending turn",
  free: "free action",
  extra: "extra action",
  hits: "battle hits",
  reroll: "reroll",
  raid: "raid keys",
  arrange: "arranging",
  mulligan: "mulligan",
  draft: "draft",
  fate: "Fate pick",
  settle: "setup",
  talks: "Summit",
  ask: "Summit",
  answer: "offer",
};
/** A label too wide for the left margin, on two lines. */
const wrapped = (label: string) => label.replace(/^(Leaders|Reach|another|picked|saw a|2\+ lore) /, "$1\n");
const stepName = (g: Row) => STEPS[g.step!] ?? g.step!;

const midnight = (t: number) => new Date(t).setHours(0, 0, 0, 0);
const date = (t: number) => new Date(t).toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" });
const weekday = (t: number) => `${new Date(t).toLocaleDateString(undefined, { weekday: "short" })} ${new Date(t).getDate()}`;
const clock = (t: number) => `${date(t)}, ${new Date(t).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })}`;
const percent = (k: number, n: number) => `${Math.round((100 * k) / n)}%`;
const range = (n: number) => Array.from({ length: n }, (_, i) => i);
const plot = (options: Plot.PlotOptions) => Plot.plot({ style: STYLE, opacity: { type: "identity" }, ...options });
const blank = (text = "") => Object.assign(document.createElement("div"), { className: "px-1 text-xs opacity-60", textContent: text });

const title = (g: Play) =>
  [
    `${g.table}${g.n > 1 ? ` #${g.n}` : ""}, ${clock(g.created)}`,
    `${g.kind}, ${g.seats.length} seats, ${g.level === "People" ? "people only" : `${g.level} bots`}${g.who.length > 1 ? `, ${g.who.length} people` : ""}`,
    `${g.over ? (g.won ? "Won" : "Finished") : `${g.going ? "Now in" : "Stopped in"} ${g.progress!.act ? `${actName(g.progress!.act)}, ` : ""}chapter ${g.progress!.chapter}, round ${g.progress!.round}${g.step ? `, at ${stepName(g)}` : ""}`}`,
    `${length(g.time) || "under a minute"}${g.failed ? ", near an error" : ""}`,
  ].join("\n");
/** Opens the game under the pointer on a double click. */
const opens = <T extends Element>(chart: T) => {
  chart.addEventListener("dblclick", () => {
    const g = (chart as unknown as { value?: Play | null }).value;
    if (g?.table) window.open(`/${g.table}/${g.n}`);
  });
  return chart;
};

/** Every live game a person made a pick in, oldest first, and everyone who did. */
function played(rows: Row[], errors: Failure[], now: number): { games: Play[]; people: Person[] } {
  const people = new Map<string, Person>();
  const failed = new Map(errors.map((e) => [e.game, e.last]));
  const games = rows
    .filter((g) => !g.idle && g.progress && g.created >= LIVE)
    .toSorted((a, b) => a.created - b.created)
    .flatMap((g): Play[] => {
      const seats = g.seats.flatMap((s, i) => (s.id ? [{ i, browser: g.devices.find((d) => d.seat === i)?.browser, id: s.id as string, name: s.name }] : []));
      if (!seats.length) return [];
      const who = [...new Set(seats.map((s) => s.browser ?? s.id))];
      const over = g.winner !== undefined;
      const game: Play = {
        ...g,
        who,
        kind: g.campaign ? "Campaign" : g.leaders ? "Leaders & Lore" : "Base",
        level: levelOf(g),
        device: g.devices.find((d) => d.seat === seats[0].i),
        first: !people.has(who[0]),
        far: reach(g),
        over,
        won: seats.some((s) => s.i === g.winner),
        going: !over && (g.last ?? g.created) > now - DAY,
        failed: Math.abs((failed.get(g.id) ?? 0) - (g.last ?? g.created)) < 30 * 60e3,
      };
      for (const s of seats) {
        const id = s.browser ?? s.id;
        const p = people.get(id) ?? { id, known: !!s.browser, games: [], y: 0 };
        const before = p.games.at(-1);
        if (before === game) continue;
        if (before && before.who[0] === id) before.next = game.created;
        p.games.push(game);
        p.name = s.name || p.name;
        people.set(id, p);
      }
      return [game];
    });
  return { games, people: [...people.values()] };
}

/** The days on the x axis that Players and Features share, the newest first. */
function timeline(games: Play[], now: number, width: number) {
  const start = midnight(games[0].created);
  const days = Math.round((midnight(now) - start) / DAY) + 1;
  const every = Math.ceil((days * 40) / (width - LEFT));
  const at = (i: number) => new Date(start).setDate(new Date(start).getDate() + i);
  const x: Plot.ScaleOptions = { domain: [at(days), start] };
  const shown = range(Math.ceil(days / every)).map((i) => at(i * every));
  // a day's name goes under its middle, between the lines at midnight
  return { days, at, x, axis: { ...x, ticks: shown.map((t) => t + DAY / 2), tickSize: 0, tickFormat: weekday, label: null } as Plot.ScaleOptions, lines: Plot.gridX(shown) };
}

type Build = { build: string; t: number; games: number };
/** Each build, from the first game started on it. */
const builds = (games: Play[]): Build[] => [...Map.groupBy(games, (g) => g.build)].flatMap(([build, gs]) => (build ? [{ build, t: gs[0].created, games: gs.length }] : []));

/** Everyone with 2 games or a shared one, a row each, under the days' games and over each first day's returns. */
function players({ games, people }: ReturnType<typeof played>, now: number, cut: number | undefined, onCut: (t: number) => void, width: number) {
  const side = 84;
  const naming = 100;
  const w = width - naming - side * 3;
  const { x, axis, lines, at, days } = timeline(games, now, w);
  const frame = { width: w, marginLeft: LEFT, marginRight: 4 };
  const shared = games.filter((g) => g.who.length > 1);
  const rows = people
    .filter((p) => p.games.length > 1 || p.games[0].who.length > 1)
    .toSorted((a, b) => b.games.at(-1)!.created - a.games.at(-1)!.created)
    .slice(0, MOST)
    .sort((a, b) => a.games[0].created - b.games[0].created);
  rows.forEach((p, i) => (p.y = i));
  const row = new Map(rows.map((p) => [p.id, p.y]));
  const marks = rows.flatMap((p) => p.games.map((g) => ({ ...g, y: p.y })));
  const joins = shared.flatMap((g) => {
    const ys = g.who.flatMap((w) => row.get(w) ?? []);
    return ys.length > 1 ? [{ created: g.created, y1: Math.min(...ys), y2: Math.max(...ys) }] : [];
  });
  const height = rows.length * 9 + 26;
  const y: Plot.ScaleOptions = { domain: [-1, rows.length], axis: null };
  const cuts = cut ? [Plot.ruleX([cut], { stroke: "white", strokeDasharray: "3,2" })] : [];
  const starts = people
    .flatMap((p) => p.games.map((g, i) => ({ t: g.created, which: i ? "another game" : "first game", end: ENDS.findIndex(([ended]) => ended(g)) })))
    // finished games stack under unfinished ones, and first games under later ones
    .sort((a, b) => +(a.end === 2) - +(b.end === 2) || b.which.localeCompare(a.which) || a.end - b.end);
  const edges = range(days * 4 + 1).map((i) => at(0) + (i * DAY) / 4);
  type Bin = { t: number; lines: string[] };
  const bins = edges.slice(1).flatMap((to, i): Bin[] => {
    const within = starts.filter((s) => s.t >= edges[i] && s.t < to);
    const line = (which: string, words: string) => {
      const [won, lost, open] = ENDS.map((_, end) => within.filter((s) => s.which === which && s.end === end).length);
      return `${won + lost + open} played ${words}: ${won} won, ${lost} lost, ${open} unfinished`;
    };
    return within.length ? [{ t: edges[i], lines: [line("first game", "their first game"), line("another game", "another")] }] : [];
  });
  const hour = (t: number) => new Date(t).toLocaleTimeString(undefined, { hour: "numeric" });
  // each of the last 8 days against the same day a week before, and today so far against the same hours
  const played = (from: number, to: number) => starts.filter((s) => s.t >= from && s.t < to).length;
  const growth = range(8).flatMap((i) => {
    const [from, to, before] = [at(days - 1 - i), at(days - i), at(days - 8 - i)];
    const was = days - 8 - i < 0 ? 0 : played(before, i ? at(days - 7 - i) : before + (now - from));
    return was ? [{ t: (from + to) / 2, change: Math.round((played(from, to) / was - 1) * 100) }] : [];
  });
  const top = plot({
    ...frame,
    height: 88,
    marginTop: 16,
    marginBottom: 0,
    x: { ...x, axis: null },
    y: { ticks: 3, label: null, grid: true },
    color: { domain: ["first game", "another game"], range: ["#6b659b", "#f2cf63"] },
    marks: [
      Plot.rectY(
        starts,
        Plot.binX<Plot.RectYOptions>(
          { y: "count", fillOpacity: "first" },
          { x: "t", fill: "which", z: (s: { which: string; end: number }) => `${s.which} ${s.end}`, fillOpacity: (s: { end: number }) => ENDS[s.end][1], thresholds: edges, inset: 0.4 },
        ),
      ),
      ...cuts,
      Plot.text(["↑ games"], { frameAnchor: "top-left", textAnchor: "end", dx: 2, dy: -8 }),
      Plot.text(growth, { x: "t", frameAnchor: "top", dy: -8, text: (d: { change: number }) => `${d.change < 0 ? "−" : "+"}${Math.abs(d.change)}%`, fill: "white", fontWeight: 600 }),
      Plot.tip(
        bins,
        Plot.pointerX({
          x: (b: Bin) => b.t + DAY / 8,
          frameAnchor: "bottom",
          anchor: "top",
          lineWidth: 40,
          title: (b: Bin) => `${hour(b.t)} to ${hour(b.t + DAY / 4)}\n${b.lines.join("\n")}`,
        }),
      ),
    ],
  });
  const made = builds(games);
  const deployed = plot({
    ...frame,
    height: 40,
    marginTop: 10,
    marginBottom: 20,
    x: axis,
    marks: [
      Plot.tickX(made, { x: "t", stroke: "white", strokeOpacity: 0.6 }),
      Plot.text(["builds"], { frameAnchor: "left", dx: -6, textAnchor: "end", fillOpacity: 0.7 }),
      ...cuts,
      Plot.tip(
        made,
        Plot.pointerX({
          x: "t",
          frameAnchor: "bottom",
          anchor: "top",
          lineWidth: 40,
          title: (b: Build) => `${b.build.slice(0, 8)}, first played ${clock(b.t)}\n${b.games} games started on it\nClick to compare games before and after`,
        }),
      ),
    ],
  });
  deployed.style.cursor = "pointer";
  deployed.addEventListener("click", () => {
    const b = (deployed as unknown as { value?: Build | null }).value;
    if (b) onCut(b.t);
  });
  const main = opens(
    plot({
      ...frame,
      height,
      marginTop: 4,
      marginBottom: 20,
      x: axis,
      y,
      color: LEVEL,
      symbol: SYMBOL,
      marks: [
        lines,
        Plot.link(rows, { x1: (p: Person) => p.games[0].created, x2: (p: Person) => p.games.at(-1)!.last ?? p.games.at(-1)!.created, y1: "y", y2: "y", stroke: "white", strokeOpacity: 0.16 }),
        Plot.link(marks, { x1: "created", x2: (g: Play) => g.last ?? g.created, y1: "y", y2: "y", stroke: "level", strokeOpacity: 0.55, strokeWidth: 1.6 }),
        Plot.link(joins, { x1: "created", x2: "created", y1: "y1", y2: "y2", stroke: "#e24d8b", strokeWidth: 1.5 }),
        ...cuts,
        Plot.dot(marks, { x: "created", y: "y", symbol: "kind", r: 2, stroke: "level", fill: "level", fillOpacity: (g: Play) => (g.won ? 1 : g.over ? 0.3 : 0), strokeWidth: 1.2 }),
        Plot.text(rows, {
          x: at(days),
          y: "y",
          text: (p: Person) => (rows[p.y + 1] && midnight(rows[p.y + 1].games[0].created) === midnight(p.games[0].created) ? "" : weekday(p.games[0].created)),
          textAnchor: "end",
          dx: -6,
          fontSize: 8,
          fillOpacity: 0.6,
        }),
        Plot.text(rows, { x: (p: Person) => p.games[0].created, y: "y", text: "name", textAnchor: "start", dx: 6, fontSize: 8, fillOpacity: 0.8 }),
        Plot.tip(marks, Plot.pointer({ x: "created", y: "y", title })),
      ],
    }),
  );
  const daysOf = (g: Play) => new Set([midnight(g.created), midnight(g.last ?? g.created)]);
  // what each game adds. Games share the days they were played on
  const totals: [string, (g: Play, p: Person) => number][] = [
    ["games", () => 1],
    ["days", (g, p) => [...daysOf(g)].reduce((t, d) => t + 1 / p.games.filter((o) => daysOf(o).has(d)).length, 0)],
    ["chapters", (g) => g.far / 6],
  ];
  // the counts that share a bar, each up to the next
  const steps = [0, 1, 2, 3, 4, 6, 9, 13, 18, 25, 35, 50, Infinity];
  const bars = totals.map(([name, adds]) => {
    const each = people.map((p) => ({ n: Math.round(p.games.reduce((t, g) => t + adds(g, p), 0)), again: p.games.length > 1 }));
    const first = steps.indexOf(Math.min(...each.map((e) => e.n)));
    const stacks = steps.slice(1).flatMap((to, i) => {
      const from = steps[i];
      const within = each.filter((e) => e.n >= from && e.n < to);
      const again = within.filter((e) => e.again).length;
      const [low, all] = [Math.sqrt(within.length) * (again / within.length), Math.sqrt(within.length)];
      const words = `${from}${to === Infinity ? " or more" : to - from > 1 ? ` to ${to - 1}` : ""} ${to === 2 ? name.slice(0, -1) : name}`;
      return within.length ? [{ x: i - first, low, all, words: `${within.length === 1 ? "1 person" : `${within.length} people`}: ${words}\n${again} started another game` }] : [];
    });
    type Stack = (typeof stacks)[number];
    const spread = plot({
      width: side,
      height: 88,
      marginLeft: 6,
      marginRight: 22,
      marginTop: 16,
      marginBottom: 0,
      x: { domain: [0, steps.length - 1], axis: null },
      y: { domain: [0, Math.sqrt(people.length)], axis: null },
      marks: [
        Plot.rectY(stacks, { x1: "x", x2: (b: Stack) => b.x + 1, y1: 0, y2: "low", fill: "#f2cf63", inset: 0.4 }),
        Plot.rectY(stacks, { x1: "x", x2: (b: Stack) => b.x + 1, y1: "low", y2: "all", fill: "#6b659b", inset: 0.4 }),
        Plot.text([stacks.reduce((a, b) => (b.all > a.all ? b : a))], { x: (b: Stack) => b.x + 0.5, y: "all", dy: -6, text: (b: Stack) => String(Math.round(b.all ** 2)), fontSize: 8 }),
        Plot.tip(stacks, Plot.pointerX({ x: (b: Stack) => b.x + 0.5, frameAnchor: "bottom", anchor: "top-right", lineWidth: 40, title: "words" })),
      ],
    });
    const heading = plot({
      width: side,
      height: 40,
      marginLeft: 6,
      marginRight: 22,
      marginTop: 2,
      marginBottom: 20,
      x: { domain: [0, steps.length - 1], ticks: [], label: name, labelAnchor: "center", labelArrow: "none" },
      marks: [
        Plot.text(
          stacks.filter((b) => b.x % 3 === 0),
          { x: (b: Stack) => b.x + 0.5, frameAnchor: "top", text: (b: Stack) => String(steps[b.x + first]), fontSize: 8, fillOpacity: 0.6 },
        ),
      ],
    });
    const parts = rows.map((p) => {
      let end = 0;
      const segments = LEVEL.domain.flatMap((level) =>
        ENDS.flatMap(([ended, opacity]) => {
          const k = p.games.filter((g) => g.level === level && ended(g)).reduce((t, g) => t + adds(g, p), 0);
          return k ? [{ y: p.y, level, opacity, from: end, to: (end += k) }] : [];
        }),
      );
      // the bar's length is the root of its total, and its parts share that length
      const scale = Math.sqrt(end) / end;
      return { y: p.y, segments: segments.map((s) => ({ ...s, from: s.from * scale, to: s.to * scale })), length: Math.sqrt(end), total: end };
    });
    const lengths = plot({
      width: side,
      height,
      marginLeft: 6,
      marginRight: 22,
      marginTop: 4,
      marginBottom: 20,
      x: { domain: [0, Math.max(...parts.map((p) => p.length))], label: name, labelAnchor: "center", labelArrow: "none", ticks: [] },
      y,
      color: LEVEL,
      marks: [
        Plot.link(
          parts.flatMap((p) => p.segments),
          { x1: "from", x2: "to", y1: "y", y2: "y", stroke: "level", strokeOpacity: "opacity", strokeWidth: 5 },
        ),
        Plot.text(parts, { x: "length", y: "y", text: (p: { total: number }) => String(Math.round(p.total)), dx: 3, textAnchor: "start", fontSize: 8 }),
      ],
    });
    return [spread, heading, lengths];
  });
  const [spreads, headings, lengths] = range(3).map((i) => bars.map((b) => b[i]));
  const counted = plot({ width: naming, height: 88, marginTop: 16, marginBottom: 0, marginLeft: 0, marginRight: 0, marks: [Plot.text(["↑ people"], { frameAnchor: "top-right", dx: -8, dy: -8 })] });
  const listed = plot({
    width: naming,
    height: 40,
    marginLeft: 8,
    marginRight: 0,
    marginTop: 2,
    marginBottom: 20,
    x: { domain: [0, 1], ticks: [], label: "players", labelAnchor: "center", labelArrow: "none" },
    marks: [Plot.text([`${rows.length} of ${people.length}`], { frameAnchor: "top", fontSize: 8, fillOpacity: 0.6 })],
  });
  const names = plot({
    width: naming,
    height,
    marginLeft: 8,
    marginRight: 0,
    marginTop: 4,
    marginBottom: 20,
    x: { domain: [0, 1], axis: null },
    y,
    marks: [Plot.text(rows, { x: 0.5, y: "y", text: "name", lineWidth: 11, textOverflow: "ellipsis", fontSize: 8, fillOpacity: 0.8 })],
  });
  const cohorts = [
    ...Map.groupBy(
      people.filter((p) => p.known && p.games[0].created >= KNOWN),
      (p) => midnight(p.games[0].created),
    ),
  ].sort(([a], [b]) => b - a);
  type Cell = { from: number; day: number; to: number; n: number; of: number };
  const cells = cohorts.flatMap(([from, ps]) => {
    const on = ps.map((p) => new Set(p.games.flatMap((g) => [...daysOf(g)])));
    return range(days).flatMap((i): Cell[] => (at(i) < from ? [] : [{ from, day: at(i), to: at(i + 1), n: on.filter((s) => s.has(at(i))).length, of: ps.length }]));
  });
  const returns = plot({
    ...frame,
    height: cohorts.length * 15 + 8,
    marginTop: 4,
    marginBottom: 4,
    x: { ...x, axis: null },
    y: { type: "band", domain: cohorts.map(([t]) => t), tickFormat: weekday, label: null, tickSize: 0 },
    marks: [
      Plot.barX(cells, {
        x1: "day",
        x2: "to",
        y: "from",
        inset: 0.5,
        fill: (c: Cell) => (c.day === c.from ? "#8f89c4" : "#d9a92e"),
        fillOpacity: (c: Cell) => (c.day === c.from ? 0.35 : 0.05 + Math.min(0.75, (2.5 * c.n) / c.of)),
        title: (c: Cell) => (c.day === c.from ? `${c.n} people first played on ${date(c.day)}` : `${c.n} of the ${c.of} new on ${date(c.from)} played on ${date(c.day)}`),
        tip: true,
      }),
      Plot.text(cells, {
        x: (c: Cell) => (c.day + c.to) / 2,
        y: "from",
        text: (c: Cell) => (c.day === c.from ? String(c.n) : !c.n ? "·" : (w - LEFT) / days > 50 ? `${c.n}, ${percent(c.n, c.of)}` : String(c.n)),
        fill: "white",
        fillOpacity: (c: Cell) => (c.n ? 0.95 : 0.3),
      }),
    ],
  });
  const ids = new Set(people.map((p) => p.id));
  const others = games.filter((g) => g.who.some((w) => ids.has(w)));
  type Seats = { k: string; n: string; games: number; over: number };
  const seats = [1, 2, 3, 4, 5].flatMap((k) =>
    [2, 3, 4, 5].flatMap((n): Seats[] => {
      const gs = others.filter((g) => g.seats.length === n && g.seats.filter((s) => s.id).length === k);
      return k > n ? [] : [{ k: k === 1 ? "1 person" : `${k} people`, n: `${n} seats`, games: gs.length, over: gs.filter((g) => g.over).length }];
    }),
  );
  const most = Math.max(...seats.map((s) => s.games));
  const table = plot({
    width: naming + side * 3,
    height: 160,
    marginLeft: 60,
    marginRight: 4,
    marginTop: 40,
    marginBottom: 4,
    x: { domain: ["2 seats", "3 seats", "4 seats", "5 seats"], axis: "top", label: null, tickSize: 0 },
    y: { domain: ["1 person", "2 people", "3 people", "4 people", "5 people"], label: null, tickSize: 0 },
    marks: [
      Plot.text(["games started, finished"], { frameAnchor: "top", dy: -34, fillOpacity: 0.6 }),
      Plot.cell(seats, { x: "n", y: "k", inset: 0.5, fill: HEAT, fillOpacity: (s: Seats) => 0.05 + 0.8 * Math.sqrt(s.games / most) }),
      Plot.text(seats, { x: "n", y: "k", text: (s: Seats) => (s.games ? `${s.games}, ${s.over}` : "·"), fill: "white", fillOpacity: (s: Seats) => (s.games ? 1 : 0.3) }),
    ],
  });
  const wide = blank();
  wide.className = "col-span-4";
  wide.append(table);
  return [top, counted, ...spreads, deployed, listed, ...headings, main, names, ...lengths, returns, wide];
}

/** A share's 95% range, from Wilson's interval, which holds for a few people too. */
function likely(k: number, n: number): [number, number] {
  const z = 1.96;
  const mid = (k / n + (z * z) / (2 * n)) / (1 + (z * z) / n);
  const half = (z * Math.sqrt((k * (n - k)) / n ** 3 + (z * z) / (4 * n * n))) / (1 + (z * z) / n);
  return [mid - half, mid + half];
}

/** What a first game was like, by group. */
const TRAITS: [string, (g: Play) => boolean][][] = [
  SYMBOL.domain.map((k) => [k, (g) => g.kind === k]),
  LEVEL.domain.map((l) => [l === "People" ? "people only" : `${l} bots`, (g) => g.level === l]),
  [
    ["with friends", (g) => g.who.length > 1],
    ["alone", (g) => g.who.length === 1],
  ],
  [
    ["left in round 1", early],
    ["stopped later", (g) => !g.over && !early(g)],
    ["lost", (g) => g.over && !g.won],
    ["won", (g) => g.won],
  ],
  ["phone", "tablet", "desktop"].map((f) => [f, (g) => !!g.device && form(g.device) === f]),
];

/** Who came back, by what their first game was like: when each next game started, and how many came at all. Each person counts once. */
function returning({ people }: ReturnType<typeof played>, now: number, width: number) {
  const settled = people.filter((p) => p.known && p.games[0].created < now - 2 * DAY);
  if (!settled.length) return [];
  const traits = TRAITS.flatMap((group, i) => group.map(([name, has]) => ({ name, i, ps: settled.filter((p) => has(p.games[0])) })).sort((a, b) => b.ps.length - a.ps.length)).filter((t) => t.ps.length);
  const names = traits.flatMap((t, i) => [...(i && traits[i - 1].i !== t.i ? [`gap ${t.i}`] : []), t.name]);
  const another = (p: Person) => p.games.length > 1;
  const later = (p: Person) => p.games.some((g) => midnight(g.created) > midnight(p.games[0].created));
  const dots = traits.flatMap((t) => t.ps.filter(another).map((p, i) => ({ ...p.games[0], name: t.name, wait: Math.max(1, (p.games[1].created - p.games[0].created) / 60e3), jitter: ((i * 0.618) % 1) * 0.7 - 0.35 })));
  type Dot = (typeof dots)[number];
  const shares = traits.flatMap((t) =>
    (
      [
        ["another game", another],
        ["another day", later],
      ] as const
    ).map(([which, is]) => {
      const k = t.ps.filter(is).length;
      const [low, high] = likely(k, t.ps.length).map((v) => Math.min(1, Math.max(0, v)));
      return { name: t.name, which, k, of: t.ps.length, share: k / t.ps.length, low, high };
    }),
  );
  type Share = (typeof shares)[number];
  const height = names.length * 18 + 40;
  const naming = 100;
  const wait = 0.5 * (width - naming - 60);
  const x: Plot.ScaleOptions = { type: "log", domain: [30 * 1440, 1] };
  const color = { domain: ["another game", "another day"], range: ["#f2cf63", "#53c7d8"] };
  const all = [another, later].map((is, i) => ({ share: settled.filter(is).length / settled.length, which: color.domain[i] }));
  const left = { width: wait, marginLeft: 10, marginRight: 8 };
  const right = { width: wait, marginLeft: 8, marginRight: 16 };
  const every = range(25).map((i) => (30 * 1440) ** (i / 24));
  return [
    plot({
      ...left,
      height: 50,
      marginTop: 6,
      marginBottom: 2,
      x: { ...x, axis: null },
      y: { axis: null },
      color: LEVEL,
      marks: [
        Plot.rectY(
          settled.filter(another).map((p) => ({ level: p.games[0].level, wait: Math.max(1, (p.games[1].created - p.games[0].created) / 60e3) })),
          Plot.binX<Plot.RectYOptions>({ y: "count" }, { x: "wait", fill: "level", thresholds: every, inset: 0.4, tip: true }),
        ),
      ],
    }),
    blank(),
    blank(),
    blank(),
    opens(
      plot({
        ...left,
        height,
        marginTop: 2,
        marginBottom: 36,
        x: {
          ...x,
          grid: true,
          ticks: [1, 10, 60, 360, 1440, 7 * 1440, 28 * 1440],
          tickFormat: (m: number) => (m < 60 ? `${m}m` : m < 1440 ? `${m / 60}h` : `${m / 1440}d`),
          label: "from starting their first game to starting their second",
          labelAnchor: "left",
          labelArrow: "left",
        },
        y: { domain: [-0.5, 0.5], axis: null },
        fy: { domain: names, axis: null, padding: 0.08 },
        color: LEVEL,
        symbol: SYMBOL,
        marks: [
          Plot.frame({ strokeOpacity: 0.05 }),
          Plot.text(names, { fy: (n: string) => n, text: () => "" }), // Plot gives a row without marks an axis of its own
          Plot.dot(dots, { x: "wait", y: "jitter", fy: "name", r: 2, symbol: "kind", stroke: "level", fill: "level", fillOpacity: (d: Dot) => (d.over ? 0.9 : 0) }),
          Plot.tip(dots, Plot.pointer({ x: "wait", y: "jitter", fy: "name", title })),
        ],
      }),
    ),
    plot({
      width: naming,
      height,
      marginLeft: 0,
      marginRight: 0,
      marginTop: 2,
      marginBottom: 36,
      x: { axis: null },
      y: { type: "band", domain: names, axis: null, padding: 0.08 },
      marks: [Plot.text(traits, { y: "name", text: "name" })],
    }),
    plot({
      ...right,
      height,
      marginTop: 2,
      marginBottom: 36,
      x: { domain: [0, Math.max(...shares.map((s) => s.high))], ticks: 10, tickFormat: "%", grid: true, label: "came back for another game, and on another day", labelAnchor: "center", labelArrow: "none" },
      y: { type: "band", domain: names, axis: null, padding: 0.08 },
      color,
      marks: [
        Plot.ruleX(all, { x: "share", stroke: "which", strokeOpacity: 0.6, strokeDasharray: "2,2" }),
        ...color.domain.flatMap((which, i) => {
          const data = shares.filter((s) => s.which === which);
          return [
            Plot.ruleY(data, { x1: "low", x2: "high", y: "name", stroke: "which", strokeOpacity: 0.45, strokeWidth: 3, dy: i ? 4 : -4 }),
            Plot.dot(data, { x: "share", y: "name", fill: "which", r: 2, dy: i ? 4 : -4 }),
            Plot.text(data.slice(0, 1), { x: "high", y: "name", text: "which", fill: "which", textAnchor: "start", dx: 5, dy: i ? 4 : -4, fontSize: 9 }),
          ];
        }),
        Plot.tip(
          shares,
          Plot.pointer({ x: "share", y: "name", title: (s: Share) => `${s.name}: ${s.k} of ${s.of} came back for ${s.which}, ${percent(s.k, s.of)}\nlikely ${percent(s.low, 1)} to ${percent(s.high, 1)}` }),
        ),
      ],
    }),
    plot({
      width: 60,
      height,
      marginLeft: 0,
      marginRight: 4,
      marginTop: 2,
      marginBottom: 36,
      x: { axis: null },
      y: { type: "band", domain: names, axis: null, padding: 0.08 },
      marks: [Plot.text(traits, { y: "name", frameAnchor: "left", text: (t: (typeof traits)[number]) => `${t.ps.length} people` })],
    }),
  ];
}

const seated = ["2 seats", "3 seats", "4 seats", "5 seats"];
const RANGE = ["#53c7d8", "#efb118", "#ff725c", "#a463f2"];
/** How to split the games: each group's colors, and a game's group. */
const GROUPS: Record<string, { name: string; color: { domain: string[]; range: string[] }; of: (g: Play, cut: number) => string | undefined }> = {
  bots: { name: "Bots", color: LEVEL, of: (g) => g.level },
  kind: { name: "Game", color: { domain: SYMBOL.domain, range: RANGE }, of: (g) => g.kind },
  seats: { name: "Seats", color: { domain: seated, range: RANGE }, of: (g) => `${g.seats.length} seats` },
  people: { name: "People", color: { domain: ["alone", "with friends"], range: ["#8f89c4", "#e24d8b"] }, of: (g) => (g.who.length > 1 ? "with friends" : "alone") },
  first: { name: "First game or later", color: { domain: ["first game", "another game"], range: ["#8f89c4", "#f2cf63"] }, of: (g) => (g.first ? "first game" : "another game") },
  device: { name: "Device", color: { domain: ["phone", "tablet", "desktop"], range: ["#d28e05", "#e24d8b", "#9887ef"] }, of: (g) => g.device && form(g.device) },
  build: { name: "Before and after a build", color: { domain: ["before", "after"], range: ["#8f89c4", "#53c7d8"] }, of: (g, cut) => (g.created < cut ? "before" : "after") },
};

/** The share still playing after each round, from the games that reached it. One still in play counts until where it is now. */
function staying(games: Play[], end: number) {
  let share = 1;
  return range(end + 1).flatMap((x) => {
    const there = games.filter((g) => g.far > x - 1 && (x === 0 || g.far >= x - 0.5));
    const stopped = x ? games.filter((g) => !g.over && !g.going && g.far === x - 0.5).length : 0;
    if (!there.length) return [];
    share *= 1 - stopped / there.length;
    return [{ x, share, there: there.length, stopped }];
  });
}

/** Every game as a line to where it stopped, under the share still playing and over what it stopped at. Base games and campaigns sit side by side. */
function stops(games: Play[], group: keyof typeof GROUPS, cut: number, width: number) {
  const { color, of } = GROUPS[group];
  const all = games.flatMap((g) => {
    const key = of(g, cut);
    return key ? [{ ...g, key }] : [];
  });
  type Line = (typeof all)[number] & { y: number };
  const halted = all.filter((g) => !g.over && !g.going && g.step);
  // the ones base games stopped at come first, and theirs is the shorter list
  const based = new Set(halted.filter((g) => !g.campaign).map(stepName));
  const waits = [...Map.groupBy(halted, stepName)].sort(([s, a], [t, b]) => Number(based.has(t)) - Number(based.has(s)) || b.length - a.length).map(([s]) => s);
  const total = 230;
  const sides = [false, true].map((campaign) => {
    const gs = all.filter((g) => !!g.campaign === campaign);
    const parts = chapters(campaign);
    const listed = campaign ? waits : waits.filter((s) => based.has(s));
    const end = parts.length * 6;
    const w = (width - total) * (campaign ? 0.45 : 0.55);
    const frame = { width: w, marginLeft: LEFT, marginRight: 34 };
    const keys = color.domain.filter((k) => gs.some((g) => g.key === k));
    const x: Plot.ScaleOptions = { domain: [0, end] };
    const lines = keys.flatMap((k, i) =>
      gs
        .filter((g) => g.key === k)
        .sort((a, b) => a.far - b.far || a.time - b.time)
        .map((g) => ({ g, i })),
    );
    const gap = Math.max(6, lines.length * 0.05);
    const drawn: Line[] = lines.map(({ g, i }, n) => ({ ...g, y: n + i * gap }));
    const span = Math.max(1, drawn.length + keys.length * gap);
    const curves = keys.flatMap((k) =>
      staying(
        gs.filter((g) => g.key === k),
        end,
      ).map((s) => ({ ...s, k })),
    );
    type Point = (typeof curves)[number];
    const lasts = keys.map((k) => curves.findLast((p) => p.k === k)!).sort((a, b) => a.share - b.share);
    let floor = -1;
    const ends = lasts.map((p) => ({ ...p, y: (floor = Math.max(p.share, floor + 0.08)) }));
    const grid = Plot.ruleX(
      parts.map((_, i) => i * 6),
      { strokeOpacity: 0.13 },
    );
    const name = (i: number) => (i === end ? "end" : parts[i / 6].label || `ch ${parts[i / 6].c}`);
    const chapterNames = Plot.text(range(parts.length + 1), {
      x: (i: number) => i * 6,
      text: (i: number) => name(i * 6),
      frameAnchor: "top",
      dy: -17,
      fillOpacity: (i: number) => (campaign && parts[i] && !parts[i].label ? 0.5 : 1),
    });
    const round = (r: number) => {
      const { act, c } = parts[Math.floor(r / 6)];
      return `${act ? `${actName(act)}, ` : ""}chapter ${c}, round ${(r % 6) + 1}`;
    };
    const cells = [
      ...Map.groupBy(
        gs.filter((g) => halted.includes(g)),
        (g) => `${stepName(g)}|${g.far - 0.5}`,
      ),
    ].map(([k, at]) => ({ step: k.split("|")[0], r: Number(k.split("|")[1]), n: at.length, failed: at.filter((g) => g.failed).length }));
    type Cell = (typeof cells)[number];
    const most = Math.max(1, ...cells.map((c) => c.n));
    return [
      plot({
        ...frame,
        height: 194,
        marginTop: 36,
        marginBottom: 14,
        x: { ...x, axis: null },
        y: { domain: [0, 1], ticks: 5, tickFormat: "%", grid: true, label: null },
        color,
        marks: [
          grid,
          Plot.line(curves, { x: "x", y: "share", stroke: "k", curve: "step-after", strokeWidth: 1.8 }),
          chapterNames,
          Plot.text(ends, { x: end, y: "y", text: (p: Point) => percent(p.share, 1), fill: "k", textAnchor: "start", dx: 5 }),
          Plot.text([`${campaign ? "campaigns" : "base and Leaders & Lore"}, still playing`], { frameAnchor: "top-right", dy: -34, fillOpacity: 0.7 }),
          Plot.tip(curves, Plot.pointer({ x: "x", y: "share", title: (p: Point) => `${p.k}: ${percent(p.share, 1)} still playing\n${p.stopped} of the ${p.there} here stopped in this round` })),
        ],
      }),
      opens(
        plot({
          ...frame,
          height: 300,
          marginTop: 2,
          marginBottom: 2,
          x: { ...x, axis: null },
          y: { domain: [span, -1], axis: null },
          color,
          marks: [
            grid,
            Plot.link(drawn, { x1: 0, x2: "far", y1: "y", y2: "y", stroke: "key", strokeOpacity: 0.45, strokeWidth: Math.min(4, (300 / span) * 0.8) }),
            Plot.text(
              keys.map((k) => ({ k, gs: drawn.filter((g) => g.key === k) })),
              { x: 0, y: (d: { gs: Line[] }) => (d.gs[0].y + d.gs.at(-1)!.y) / 2, text: (d: { k: string; gs: Line[] }) => `${wrapped(d.k)}\n${d.gs.length}`, textAnchor: "end", dx: -6 },
            ),
            Plot.tip(drawn, Plot.pointer({ x: "far", y: "y", title })),
          ],
        }),
      ),
      plot({
        ...frame,
        height: listed.length * 15 + 40,
        marginTop: 36,
        marginBottom: 4,
        x: { ...x, axis: null },
        y: { type: "band", domain: listed, label: null, tickSize: 0 },
        marks: [
          grid,
          chapterNames,
          Plot.text([campaign ? "campaigns" : "base and Leaders & Lore"], { frameAnchor: "top-right", dy: -34, fillOpacity: 0.7 }),
          Plot.barX(cells, { x1: "r", x2: (c: Cell) => c.r + 1, y: "step", inset: 0.5, fill: HEAT, fillOpacity: (c: Cell) => 0.2 + 0.7 * Math.sqrt(c.n / most), stroke: (c: Cell) => (c.failed ? "#ff4d4d" : "none") }),
          Plot.text(cells, { x: (c: Cell) => c.r + 0.5, y: "step", text: (c: Cell) => String(c.n), fill: "white", fontSize: campaign ? 8 : 10 }),
          Plot.tip(cells, Plot.pointer({ x: (c: Cell) => c.r + 0.5, y: "step", title: (c: Cell) => `${c.n} stopped at ${c.step}\n${round(c.r)}${c.failed ? `\n${c.failed} near an error` : ""}` })),
        ],
      }),
    ];
  });
  const counts = waits.map((s) => ({ s, gs: halted.filter((g) => stepName(g) === s) })).map(({ s, gs }) => ({ s, n: gs.length, failed: gs.filter((g) => g.failed).length }));
  const sum = plot({
    width: total,
    height: waits.length * 15 + 40,
    marginLeft: 4,
    marginRight: 116,
    marginTop: 36,
    marginBottom: 4,
    x: { axis: null },
    y: { type: "band", domain: waits, axis: null },
    marks: [
      Plot.text(["games"], { frameAnchor: "top-left", dy: -17 }),
      Plot.barX(counts, { x: "n", y: "s", fill: HEAT, insetTop: 2, insetBottom: 2 }),
      Plot.barX(counts, { x: "failed", y: "s", fill: "#ff4d4d", insetTop: 2, insetBottom: 2 }),
      Plot.text(counts, { x: "n", y: "s", dx: 3, textAnchor: "start", text: (d: (typeof counts)[number]) => `${d.n}${d.failed ? `, ${d.failed} near an error` : ""}` }),
    ],
  });
  const [playing, lines, waiting] = range(3).map((i) => [sides[0][i], sides[1][i]]);
  return { lines: [...playing, ...lines], waits: [...waiting, sum] };
}

const FEATURES: [string, (g: Play) => boolean][] = [
  ...SYMBOL.domain.map((k): [string, (g: Play) => boolean] => [k, (g) => g.kind === k]),
  ["with friends", (g) => g.who.length > 1],
  ["2+ lore cards", (g) => (g.lores ?? 1) > 1],
  ["new leaders", (g) => !!g.artifacts],
  ["new Court", (g) => !!g.vaults],
  ["Politics", (g) => !!g.politics],
  ["Reach Feature", (g) => !!g.feature],
  ["picked setup", (g) => !!g.card],
  ["Kit One", (g) => !!g.kit],
  ["new Fates", (g) => !!g.halls],
  ["saw a review", (g) => g.devices.some((d) => d.reviewed)],
  ...seated.map((s): [string, (g: Play) => boolean] => [s, (g) => `${g.seats.length} seats` === s]),
];

/** Every game with each option, on the day it started, beside how far they got and which options go together. */
function features(games: Play[], everyone: Play[], now: number, cut: number | undefined, width: number) {
  const shown = FEATURES.filter(([, has]) => games.some(has));
  const names = shown.map(([f]) => f);
  const [counts, pairs] = [250, names.length * 24 + 28];
  const naming = 74;
  const w = Math.max(480, width - naming - counts - pairs);
  const { x, axis, lines, at, days } = timeline(everyone, now, w);
  const frame = { width: w, marginLeft: LEFT, marginRight: 4 };
  const height = names.length * 25 + 22;
  const marks = shown.flatMap(([f, has]) => games.flatMap((g, i) => (has(g) ? [{ ...g, f, jitter: ((i * 0.618) % 1) * 0.8 - 0.4 }] : [])));
  const cuts = cut ? [Plot.ruleX([cut], { stroke: "white", strokeDasharray: "3,2" })] : [];
  const stages: [string, (g: Play) => boolean][] = [
    ["ch 2", (g) => g.far > 6],
    ["halfway", (g) => g.far > chapters(!!g.campaign).length * 3],
    ["the end", (g) => g.over],
    ["again", (g) => g.next !== undefined],
  ];
  type Count = { f: string; k: string; n: number; of?: number };
  const rows = shown.flatMap(([f, has]): Count[] => {
    const gs = games.filter(has);
    return [{ f, k: "games", n: gs.length }, { f, k: "people", n: new Set(gs.flatMap((g) => g.who)).size }, ...stages.map(([k, is]) => ({ f, k, n: gs.filter(is).length, of: gs.length }))];
  });
  type Pair = { a: string; b: string; n: number; of: number };
  const together = shown.flatMap(([a, isA]) => shown.map(([b, isB]): Pair => ({ a, b, n: games.filter((g) => isA(g) && isB(g)).length, of: games.filter(isA).length })));
  const every = (p: Pair) => p.a !== p.b && p.n === p.of;
  const matrix = plot({
    width: pairs,
    height: height + 72,
    marginLeft: 4,
    marginRight: 24,
    marginTop: 74,
    marginBottom: 20,
    x: { domain: names, axis: "top", tickRotate: -55, tickSize: 0, label: null },
    y: { domain: names, axis: null, padding: 0.08, round: false },
    marks: [
      Plot.cell(together, {
        x: "b",
        y: "a",
        inset: 0.5,
        fill: HEAT,
        fillOpacity: (p: Pair) => (p.a === p.b ? 0.15 : every(p) ? 0 : 0.05 + (0.85 * p.n) / p.of),
        stroke: (p: Pair) => (every(p) ? HEAT : "none"),
        strokeOpacity: 0.6,
        title: (p: Pair) => `${p.n} of the ${p.of} with ${p.a}: ${p.b}`,
        tip: true,
      }),
      Plot.text(together, {
        x: "b",
        y: "a",
        text: (p: Pair) => (!p.n ? "" : every(p) ? "✓" : p.a === p.b ? String(p.n) : p.n / p.of < 0.005 ? "<1%" : percent(p.n, p.of)),
        fill: "white",
        fillOpacity: (p: Pair) => (every(p) ? 0.5 : 1),
        fontSize: 8,
      }),
    ],
  });
  const tall = blank();
  tall.className = "row-span-2";
  tall.append(matrix);
  return [
    plot({
      ...frame,
      height: 72,
      marginTop: 6,
      marginBottom: 2,
      x: { ...x, axis: null },
      y: { ticks: 3, label: null, grid: true },
      color: LEVEL,
      marks: [Plot.rectY(games, Plot.binX<Plot.RectYOptions>({ y: "count" }, { x: "created", fill: "level", thresholds: range(days * 4 + 1).map((i) => at(0) + (i * DAY) / 4), inset: 0.4, tip: true })), ...cuts],
    }),
    blank(),
    blank(),
    tall,
    opens(
      plot({
        ...frame,
        height,
        marginTop: 2,
        marginBottom: 20,
        x: axis,
        y: { domain: [-0.5, 0.5], axis: null },
        fy: { domain: names, label: null, tickSize: 0, axis: "left", tickFormat: wrapped, padding: 0.08, round: false },
        color: LEVEL,
        marks: [
          lines,
          Plot.frame({ strokeOpacity: 0.06 }),
          Plot.dot(marks, { x: "created", y: "jitter", fy: "f", r: 2, stroke: "level", strokeWidth: 0.8, fill: "level", fillOpacity: (g: Play) => (g.over ? 1 : 0) }),
          ...cuts,
          Plot.tip(marks, Plot.pointer({ x: "created", y: "jitter", fy: "f", title })),
        ],
      }),
    ),
    plot({
      width: counts,
      height,
      marginLeft: 4,
      marginRight: 6,
      marginTop: 2,
      marginBottom: 20,
      x: { domain: ["games", "people", ...stages.map(([k]) => k)], tickFormat: (k: string) => k.replace("the ", ""), label: null, tickSize: 0 },
      y: { domain: names, axis: null, padding: 0.08, round: false },
      marks: [
        Plot.cell(rows, { x: "k", y: "f", inset: 0.5, fill: (c: Count) => (c.of ? "#1f8f6f" : "white"), fillOpacity: (c: Count) => (c.of ? 0.08 + (0.9 * c.n * Math.min(1, c.of / 8)) / c.of : 0.04) }),
        Plot.text(rows, { x: "k", y: "f", text: (c: Count) => (c.of ? percent(c.n, c.of) : String(c.n)), fill: "white" }),
        Plot.tip(rows, Plot.pointer({ x: "k", y: "f", title: (c: Count) => (c.of ? `${c.f}: ${c.n} of ${c.of} ${c.k === "again" ? "were followed by another game" : `reached ${c.k}`}` : `${c.f}: ${c.n} ${c.k}`) })),
      ],
    }),
    plot({
      width: naming,
      height,
      marginLeft: 0,
      marginRight: 0,
      marginTop: 2,
      marginBottom: 20,
      x: { axis: null },
      y: { type: "band", domain: names, axis: null, padding: 0.08, round: false },
      marks: [Plot.text(names, { y: (n: string) => n, text: (n: string) => n })],
    }),
  ];
}

export function Legend({ color }: { color: { domain: string[]; range: string[] } }) {
  return color.domain.map((name, i) => (
    <span key={name} className="whitespace-nowrap">
      <span className="mr-1 inline-block size-2.5 rounded-full" style={{ background: color.range[i] }} />
      {name}
    </span>
  ));
}

function Section({
  title,
  note,
  color,
  children,
  draw,
  className,
}: {
  title: string;
  note: string;
  color?: { domain: string[]; range: string[] };
  children?: React.ReactNode;
  draw: (width: number) => Element[];
  className: string;
}) {
  return (
    <section className="w-full min-w-0">
      <div className="mb-2 flex flex-wrap items-baseline gap-x-4 text-sm">
        <h2 className="label m-0 font-semibold">{title}</h2>
        {color && <Legend color={color} />}
        {children}
        <span className="opacity-60">{note}</span>
      </div>
      <Drawn draw={draw} className={className} />
    </section>
  );
}

/** Who plays and comes back, how far their games get and what stops them, and what they play with. `quick` keeps games left in the first round, and `single` counts each person's furthest game once a group. */
export function Progress({ rows, errors, now, quick, single, children }: { rows: Row[]; errors: Failure[]; now: number; quick: boolean; single: boolean; children: React.ReactNode }) {
  const router = useRouter();
  const all = useMemo(() => played(rows, errors, now), [rows, errors, now]);
  const mine = useMine(rows);
  const people = useMemo(() => all.people.filter((p) => !mine.has(p.id)), [all, mine]);
  const cut = Number(router.query.cut) || undefined;
  const made = cut ? builds(all.games).find((b) => b.t === cut) : undefined;
  const asked = String(router.query.group);
  const group = asked in GROUPS && (asked !== "build" || cut) ? asked : "bots";
  const go = (change: Record<string, string | undefined>) => {
    const query = Object.fromEntries(Object.entries({ ...router.query, ...change }).filter(([, v]) => v !== undefined));
    void router.replace({ query }, undefined, { shallow: true });
  };
  const onCut = (t: number) => go({ cut: String(t), group: "build" });
  const draws = useMemo(() => {
    const kept = quick ? all.games : all.games.filter((g) => !early(g));
    const furthest = (by: (g: Play) => string | undefined) => (single ? [...Map.groupBy(kept, (g) => `${g.who} ${g.campaign} ${by(g)}`).values()].map((gs) => gs.reduce((a, b) => (b.far >= a.far ? b : a))) : kept);
    const none = () => [];
    const stopped = (width: number) =>
      stops(
        furthest((g) => GROUPS[group].of(g, cut ?? 0)),
        group,
        cut ?? 0,
        width,
      );
    return {
      players: all.games.length ? (width: number) => players({ games: all.games, people }, now, cut, onCut, width) : none,
      returning: (width: number) => returning(all, now, width),
      lines: kept.length ? (width: number) => stopped(width).lines : none,
      waits: kept.length ? (width: number) => stopped(width).waits : none,
      features: kept.length ? (width: number) => features(kept, all.games, now, cut, width) : none,
    };
  }, [all, people, now, cut, quick, single, group]); // eslint-disable-line react-hooks/exhaustive-deps -- onCut only changes the URL
  const failed = all.games.filter((g) => g.failed && !g.over && !g.going && (g.last ?? g.created) > now - 7 * DAY);
  return (
    <div className="flex w-full min-w-0 flex-col gap-10">
      {failed.length > 0 && (
        <p className="m-0 text-sm text-accent">
          {failed.length === 1 ? "A game" : `${failed.length} games`} stopped near an error this week:{" "}
          {failed.map((g, i) => (
            <span key={g.id}>
              {i > 0 && ", "}
              <a href={`/${g.table}/${g.n}`}>{g.table}</a>
              {g.step && ` at ${stepName(g)}`}
            </span>
          ))}
        </p>
      )}
      <Section
        title="Players"
        color={LEVEL}
        note="● base, ◆ Leaders & Lore, ▲ campaign. Bars: solid won, dimmer lost, faint unfinished. Bars on the right have square root lengths. Percentages are week over week, today's up to this hour."
        draw={draws.players}
        className="grid-cols-[repeat(5,auto)]"
      />
      <Section
        title="What brings people back"
        note="Everyone once, by what their first game was like, from 2 days ago and earlier. Bars: the likely range. Dashed: everyone."
        draw={draws.returning}
        className="grid-cols-[repeat(4,auto)]"
      />
      <Section title="Games" color={GROUPS[group].color} note="A line for each game, to where it stopped." draw={draws.lines} className="grid-cols-[repeat(2,auto)] justify-start">
        <label className="opacity-75">
          Group by{" "}
          <select className="rounded-lg bg-black/30 pr-8 pl-3" value={group} onChange={(e) => go({ group: e.target.value })}>
            {Object.entries(GROUPS)
              .filter(([g]) => g !== "build" || cut)
              .map(([g, { name }]) => (
                <option key={g} value={g}>
                  {name}
                </option>
              ))}
          </select>
        </label>
        {children}
        {cut && (
          <span>
            Build{" "}
            <a href={made && `https://github.com/visnup/games/commit/${made.build}`} target="_blank" rel="noreferrer">
              {made?.build.slice(0, 8) ?? "?"}
            </a>
            , {clock(cut)}{" "}
            <button className="faint" onClick={() => go({ cut: undefined, group: undefined })}>
              Clear
            </button>
          </span>
        )}
      </Section>
      <Section
        title="Where games stop"
        note="What each unfinished game was waiting on, by round, once nobody has played it for a day. Red: an error near its last pick."
        draw={draws.waits}
        className="grid-cols-[repeat(3,auto)] justify-start"
      />
      <Section
        title="Features"
        color={LEVEL}
        note="A dot for each game with the option. Filled: finished. Purple: of the row's games, the share that also had the column's option."
        draw={draws.features}
        className="grid-cols-[repeat(4,auto)]"
      />
    </div>
  );
}
