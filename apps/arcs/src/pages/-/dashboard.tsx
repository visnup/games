import Head from "next/head";
import { useConvex, useMutation, useQuery } from "convex/react";
import type { GetServerSideProps } from "next";
import Link from "next/link";
import { useRouter } from "next/router";
import * as Plot from "@observablehq/plot";
import type { FunctionReturnType } from "convex/server";
import { Fragment, useCallback, useEffect, useRef, useState } from "react";
import { window } from "kit/players.ts";
import { api } from "../../../convex/_generated/api";
import { LEVELS } from "../../components/seats";
import { Bubbles, Composer, THUMBS } from "../../components/Feedback";
import { SEAT_NAMES, SEATS } from "../../components/seats";
import { useSky } from "../../components/Sky";
import { actName } from "../../describe.ts";

// Plot draws its tips on --plot-background, white unless set
const dark = "background: transparent; --plot-background: var(--table)";

const day = (t: number) => new Date(t).toLocaleDateString(undefined, { weekday: "short", month: "numeric", day: "numeric" }).replace(",", "");
const time = (t: number) => new Date(t).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" }).replace(/\s?([AP])M$/i, (_, m) => m.toLowerCase());
/** The games and errors lists' table, and their sticky day headers. */
const LIST =
  "w-full border-collapse text-sm [&_td]:px-2 [&_td]:py-1 [&_td]:align-top [&_th]:px-2 [&_td:first-child]:pl-0 [&_th:first-child]:pl-0 [&_th]:py-1 [&_th]:text-left [&_th]:font-semibold [&_tr]:border-b [&_tr]:border-white/10";
/** On a phone, the errors list's rows stack: the small facts on one line, and the `WIDE` cell under them. */
const STACK =
  "max-sm:block max-sm:[&_:is(thead,tbody)]:block max-sm:[&_tr]:flex max-sm:[&_tr]:flex-wrap max-sm:[&_tr]:items-center max-sm:[&_tr]:gap-x-3 max-sm:[&_tr]:py-1.5 max-sm:[&_:is(td,th)]:p-0! max-sm:[&_:is(td,th):empty]:hidden max-sm:[&_input]:block max-sm:[&_input]:size-5";
const WIDE = "w-full max-w-0 max-sm:order-last max-sm:max-w-none";
const LINK = "whitespace-nowrap max-sm:min-w-0 max-sm:flex-1 max-sm:truncate max-sm:text-right";
const STICKY = "sticky -top-4 z-10 bg-[rgb(32_27_61/0.85)] backdrop-blur-xl";
/** A list's header for `day`: `before` empty columns, the day, then `children` across `after` columns. */
function Day({ day, before = 0, after, children }: { day: string; before?: number; after: number; children: React.ReactNode }) {
  return (
    <tr className={STICKY}>
      {before > 0 && <th colSpan={before} />}
      <th className="label text-right! whitespace-nowrap">{day}</th>
      <th colSpan={after} className="font-normal! opacity-75">
        {children}
      </th>
    </tr>
  );
}
/** A small button, for the lists' actions. */
const Action = ({ className = "", ...props }: React.ButtonHTMLAttributes<HTMLButtonElement>) => <button className={`px-2 py-0.5 text-xs ${className}`} {...props} />;
const span = (ms: number) => (ms < 3600e3 ? `${Math.round(ms / 60e3)} min` : `${(ms / 3600e3).toFixed(1)} h`);

type Row = FunctionReturnType<typeof api.usage.games>["page"][number];
type Failure = FunctionReturnType<typeof api.errors.list>[number];
type Details = FunctionReturnType<typeof api.chats.details>[number];
type Talks = FunctionReturnType<typeof api.chats.list>[number] & Details;
/** Someone at the table had the last word, and you haven't resolved it since. A bare 👍 or 👎 needs no reply. */
const unanswered = (c: Talks) => {
  const last = c.messages.findLast((m) => m.text);
  return !!last && last.seat !== undefined && last.at > (c.resolved ?? 0);
};
/** How many seats, the people with names, then the bots by level: "3p: Ann, 2H". One unnamed person against one level is "4p: Hard". */
const seated = (g: Row) => {
  const named = g.seats.flatMap((s) => (!s.bot && s.name ? [s.name] : []));
  const bots = (["easy", "default", "hard"] as const).flatMap((level) => {
    const k = g.seats.filter((s) => s.bot === level).length;
    const { name } = LEVELS[level];
    return k ? [!named.length && k === g.seats.length - 1 ? name : `${k}${name[0]}`] : [];
  });
  return [`${g.seats.length}p`, [...named, ...bots].join(", ")].filter(Boolean).join(": ");
};
/** The change in games from a week before `t`'s day, as a fraction. Today compares with last week up to this time. Undefined when that day had none, or isn't all loaded. */
const weekly = (games: Row[], t: number, now: number, all: boolean) => {
  const at = (days: number, from = t) => new Date(from).setDate(new Date(from).getDate() + days);
  const start = new Date(t).setHours(0, 0, 0, 0);
  const count = (from: number, to: number) => games.filter((g) => g.created >= from && g.created < to).length;
  if (!all && !games.some((g) => g.created < at(-7, start))) return undefined;
  const before = count(at(-7, start), at(-7, Math.min(now, at(1, start))));
  return before ? count(start, at(1, start)) / before - 1 : undefined;
};
const kind = (g: Row) => (g.campaign ? "Campaign" : g.leaders ? "Leaders & Lore" : "Base");
/** A Leaders & Lore game's kind with its lore cards each, like "Leaders & 3 Lore". */
const lored = (g: Row) => (g.lores > 1 ? `Leaders & ${g.lores} Lore` : kind(g));
const extras = (g: Row) => [
  ...(g.artifacts ? ["new leaders"] : []),
  ...(g.vaults ? ["new Court"] : []),
  ...(g.politics ? ["Politics"] : []),
  ...(g.feature ? ["map feature"] : []),
  ...(g.kit ? ["Kit One"] : []),
  ...(g.halls ? ["new Fates"] : []),
];
const isGone = (g: Row, now: number) => g.winner === undefined && g.seats.some((s) => "seen" in s && (s.seen ?? 0) <= now - window);
/** The best person's Power minus the best bot's, in a game with both. */
const margin = (g: Row) => {
  const best = (bot: boolean) => Math.max(...g.seats.flatMap((s, i) => (!!s.bot === bot ? [g.power![i]] : [])));
  return g.power && g.seats.some((s) => s.bot) && g.seats.some((s) => !s.bot) ? best(false) - best(true) : undefined;
};
const result = (g: Row, gone: boolean) => (g.winner === undefined ? (gone ? "gone" : "playing") : g.winner === null ? "ended" : `${"bot" in g.seats[g.winner] ? "bot" : "person"} won`);
const people = (g: Row) => g.seats.filter((s) => !("bot" in s)).length;
const minutes = (g: Row) => (g.last ? (g.last - g.created) / 60e3 : 0);
const reached = (g: Row) => (!g.progress ? "—" : g.progress.act ? `${actName(g.progress.act)}, ch ${g.progress.chapter}` : `Ch ${g.progress.chapter}`);
const pct = (k: number, n: number) => (n ? `${Math.round((100 * k) / n)}%` : "—");

/** A table of counts by key. With `heat`, each percentage cell shades by its value. */
function Counts({ title, columns, rows, heat }: { title: string; columns: string[]; rows: [string, ...(string | number)[]][]; heat?: boolean }) {
  if (!rows.length) return null;
  return (
    <table className="text-sm [&_td]:px-2 [&_td]:py-0.5 [&_td:first-child]:pl-0 [&_td:not(:first-child)]:text-right [&_td]:tabular-nums [&_th]:px-2 [&_th]:py-0.5 [&_th:first-child]:pl-0 [&_th:not(:first-child)]:text-right [&_th]:font-semibold">
      <thead>
        <tr>
          <th className="label text-left">{title}</th>
          {columns.map((c) => (
            <th key={c}>{c}</th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map(([key, ...cells]) => (
          <tr key={key}>
            <td>{key}</td>
            {cells.map((c, i) => (
              <td key={i} style={heat && typeof c === "string" && c.endsWith("%") ? { background: `rgb(66 146 198 / ${parseInt(c) / 100})` } : undefined}>
                {c}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** People's window sizes, as a heatmap of width by height in 100-pixel cells. */
function Windows({ devices }: { devices: { width: number; height: number }[] }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const cells = Array.from({ length: 27 }, (_, i) => i * 100);
    ref.current!.replaceChildren(
      Plot.plot({
        width: 320,
        height: 240,
        marginLeft: 40,
        style: dark,
        x: { label: "width", domain: [0, 2600] },
        y: { label: "height", domain: [0, 1600] },
        color: { scheme: "blues", type: "sqrt", legend: false },
        marks: [
          Plot.rect(devices, { ...Plot.bin({ fill: "count" }, { x: { value: "width", thresholds: cells }, y: { value: "height", thresholds: cells } }), inset: 0.5, tip: true }),
          Plot.ruleX([640, 900], { stroke: "currentColor", strokeOpacity: 0.2 }),
        ],
      }),
    );
  }, [devices]);
  return (
    <div>
      <div className="label text-sm font-semibold">Windows</div>
      <div ref={ref} />
    </div>
  );
}

/** Every chapter a game can reach, as `act chapter`: a base game's 5, and a campaign's 3, 3 and 4 by act. */
const BASE_CHAPTERS = [1, 2, 3, 4, 5].map((c) => `0 ${c}`);
const CAMPAIGN_CHAPTERS = [1, 2, 3].flatMap((act) => Array.from({ length: act < 3 ? 3 : 4 }, (_, c) => `${act} ${c + 1}`));
/** A checkbox kept in the URL's query, as `&name`. */
function Toggle({ name, label }: { name: string; label: string }) {
  const router = useRouter();
  return (
    <label className="opacity-75">
      <input
        type="checkbox"
        checked={router.query[name] !== undefined}
        onChange={(e) => {
          const query = Object.fromEntries(Object.entries(router.query).filter(([k]) => k !== name));
          void router.replace({ query: e.target.checked ? { ...query, [name]: "" } : query }, undefined, { shallow: true });
        }}
      />{" "}
      {label}
    </label>
  );
}

/** How many calendar days ago a game started: "today", "1 day ago", "2 days ago". */
const ago = (g: Row) => {
  const n = Math.round((new Date().setHours(0, 0, 0, 0) - new Date(g.created).setHours(0, 0, 0, 0)) / 864e5);
  return n === 0 ? "today" : n === 1 ? "1 day ago" : `${n} days ago`;
};
/** How to split the progress chart's lines. */
const GROUPS = { none: "None", kind: "Game", seats: "Seats", bots: "Bots", day: "Day" };
type Group = keyof typeof GROUPS;

/**
 * How many games got to each round, a line per group: a retention curve. Campaigns run left from the
 * middle and the other games right, each side scaled to its own length. A finished game counts all
 * the way out, so the lines fall only where people left. Each side runs six rounds to a chapter,
 * through every chapter a game can reach.
 */
function Progress({ games }: { games: Row[] }) {
  const ref = useRef<HTMLDivElement>(null);
  const router = useRouter();
  const group: Group = String(router.query.group) in GROUPS ? (String(router.query.group) as Group) : "none";
  const percent = router.query.percent !== undefined;
  const started = router.query.started !== undefined;
  useEffect(() => {
    const by = { none: () => "All games", kind, seats: bySeats, bots: strongest, day: ago }[group];
    const sides = [-1, 1].map((side) => {
      const known = games.filter((g) => g.progress && !!g.campaign === side < 0 && (!started || over(g) || g.progress.round > 1 || g.progress.chapter > 1 || (g.progress.act ?? 1) > 1));
      const chapters = side < 0 ? CAMPAIGN_CHAPTERS : BASE_CHAPTERS;
      const end = chapters.length * 6;
      const at = (g: Row) => (over(g) ? end : chapters.indexOf(`${g.progress!.act ?? 0} ${g.progress!.chapter}`) * 6 + Math.min(g.progress!.round, 6));
      // each side spans 0 to 1 of its half, whatever its length
      const points = [...Map.groupBy(known, by)].flatMap(([k, gs]) => {
        const reached = gs.map(at);
        return Array.from({ length: Math.max(...reached) + 1 }, (_, x) => ({
          key: k,
          line: `${side} ${k}`,
          x: (side * x) / end,
          games: reached.filter((r) => r >= x).length,
          percent: reached.filter((r) => r >= x).length / reached.length,
        }));
      });
      const ticks = chapters.flatMap((c, i) => {
        const [act, chapter] = c.split(" ");
        return act === "0" ? [{ x: (side * i * 6) / end, label: `Ch ${chapter}` }] : [{ x: (side * i * 6) / end, label: chapter === "1" ? actName(+act) : `ch ${chapter}` }];
      });
      return { points, ticks };
    });
    const points = sides.flatMap((d) => d.points);
    const ticks = sides.flatMap((d) => d.ticks);
    // each line's farthest point: how many finished, or got as far as any did
    const ends = [...Map.groupBy(points, (p) => p.line).values()].map((ps) => ps.reduce((a, b) => (Math.abs(b.x) > Math.abs(a.x) ? b : a)));
    const milestones = new Set(ticks.filter((t) => /^(Ch [2-5]|Act [23])$/.test(t.label)).map((t) => t.x));
    const label = (d: (typeof points)[number]) => (percent ? `${Math.round(100 * d.percent)}%` : String(d.games));
    const keys = [...new Set(points.map((p) => p.key))].sort((a, b) =>
      COLORS[a] && COLORS[b] ? Object.keys(COLORS).indexOf(a) - Object.keys(COLORS).indexOf(b) : group === "day" ? parseInt(b) - parseInt(a) || (a === "today" ? 1 : -1) : a.localeCompare(b, undefined, { numeric: true }),
    );
    const el = ref.current!;
    const draw = () =>
      el.replaceChildren(
        Plot.plot({
          width: el.clientWidth,
          height: 300,
          marginBottom: 44,
          style: dark,
          x: { domain: [-1, 1], axis: null },
          y: percent ? { grid: true, domain: [0, 1], axis: null } : { grid: true, zero: true, axis: null },
          color: keys.every((k) => COLORS[k]) ? { domain: keys, range: keys.map((k) => COLORS[k]), legend: true } : { domain: keys, scheme: group === "day" ? "warm" : "observable10", legend: true },
          marks: [
            Plot.gridY({ strokeOpacity: 0.1 }),
            Plot.axisY({ x: 0, anchor: "left", label: percent ? "% of games" : "games", labelAnchor: "top", tickSize: 0, dx: -4, tickFormat: percent ? "%" : undefined }),
            Plot.ruleX([0], { strokeOpacity: 0.4 }),
            Plot.axisX({ ticks: ticks.map((t) => t.x), tickFormat: (x: number) => (x === 0 ? "start" : (ticks.find((t) => t.x === x)?.label ?? "")), label: null }),
            Plot.text(["← Campaigns"], { x: -1, frameAnchor: "bottom", dy: 38, textAnchor: "start", fillOpacity: 0.6 }),
            Plot.text(["Base and Leaders & Lore →"], { x: 1, frameAnchor: "bottom", dy: 38, textAnchor: "end", fillOpacity: 0.6 }),
            Plot.line(points, {
              x: "x",
              y: percent ? "percent" : "games",
              z: "line",
              stroke: "key",
              curve: "step-after",
              tip: { format: { x: false, percent: ".0%", games: true } },
              channels: { games: "games", percent: "percent" },
            }),
            ...(["start", "end"] as const).map((anchor) =>
              Plot.text(
                ends.filter((d) => d.x < 0 === (anchor === "start")),
                { x: "x", y: percent ? "percent" : "games", text: label, fill: "key", dy: -7, stroke: "#14112a", strokeWidth: 3, textAnchor: anchor },
              ),
            ),
            Plot.text(
              points.filter((d) => milestones.has(d.x)),
              { x: "x", y: percent ? "percent" : "games", text: label, fill: "key", dy: -7, stroke: "#14112a", strokeWidth: 3 },
            ),
          ],
        }),
      );
    let width = 0;
    let frame = 0;
    // a redraw inside the callback resizes what it observes: "ResizeObserver loop completed with undelivered notifications"
    const resized = new ResizeObserver(() => {
      if (el.clientWidth === width) return;
      width = el.clientWidth;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(draw);
    });
    resized.observe(el);
    return () => (cancelAnimationFrame(frame), resized.disconnect());
  }, [games, group, percent, started]);
  return (
    <div className="w-full min-w-0">
      <div className="flex items-baseline gap-3 text-sm">
        <span className="label font-semibold">How far games got</span>
        <label className="opacity-75">
          Group by{" "}
          <select className="rounded-lg bg-black/30 px-2" value={group} onChange={(e) => void router.replace({ query: { ...router.query, group: e.target.value } }, undefined, { shallow: true })}>
            {Object.entries(GROUPS).map(([g, name]) => (
              <option key={g} value={g}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <Toggle name="percent" label="%" />
        <Toggle name="started" label="Past round 1" />
      </div>
      <div ref={ref} />
    </div>
  );
}

const over = (g: Row) => g.winner !== undefined;
const bySeats = (g: Row) => `${g.seats.length} seats`;
const strongest = (g: Row) => (g.seats.some((s) => s.bot === "hard") ? "Hard" : g.seats.some((s) => s.bot === "default") ? "Medium" : g.seats.some((s) => s.bot) ? "Easy" : "No bots");

/** Each level's games against bots, then the same games by how many seats: "Medium", "Medium, 2 seats", "Medium, 3 seats". */
const byLevel = (games: Row[]) =>
  Object.keys(SHADES).flatMap((level) => {
    const gs = games.filter((g) => strongest(g) === level);
    return [[level, gs] as const, ...[2, 3, 4, 5].map((n) => [`${level}, ${n} seats`, gs.filter((g) => g.seats.length === n)] as const)].filter(([, gs]) => gs.length);
  });
/** Each level's color at 2 to 5 seats. */
const SHADES: Record<string, string[]> = { Easy: ["#2f5fa8", "#4c8ae0", "#93baf0", "#d3e3fa"], Medium: ["#237a35", "#3ca951", "#86d494", "#cdf0d3"], Hard: ["#c2407c", "#ff8ab7", "#ffb8d3", "#ffe0ec"] };

/** Each finished base or Leaders & Lore game's best person's Power minus its best bot's, by the table's strongest bot and its seats: more seats play to less Power. */
function Margins({ margins }: { margins: { level: string; seats: number; margin: number }[] }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const all = Object.entries(SHADES).flatMap(([level, shades]) => shades.map((color, i) => ({ key: `${level}, ${i + 2} seats`, color })));
    const keyed = margins.map((d) => ({ key: `${d.level}, ${d.seats} seats`, level: d.level, margin: Math.max(-40, Math.min(d.margin, 39.9)) }));
    const shown = all.filter(({ key }) => keyed.some((d) => d.key === key));
    const levels = Object.keys(SHADES)
      .filter((level) => keyed.some((d) => d.level === level))
      .reverse();
    const last = levels.at(-1);
    ref.current!.replaceChildren(
      Plot.plot({
        width: 420,
        height: 50 + 110 * levels.length,
        marginBottom: 44,
        marginRight: 60,
        style: dark,
        x: { label: null, domain: [-40, 40] },
        y: { label: "games", grid: true, ticks: 4 },
        fy: { label: null, domain: levels },
        color: { domain: shown.map((x) => x.key), range: shown.map((x) => x.color) },
        marks: [
          Plot.rectY(
            shown.flatMap(({ key }) => keyed.filter((d) => d.key === key)),
            Plot.binX<Plot.RectYOptions>({ y: "count" }, { x: "margin", fy: "level", fill: "key", thresholds: Array.from({ length: 17 }, (_, i) => -40 + i * 5), inset: 0.5, tip: true }),
          ),
          Plot.ruleX([0], { stroke: "currentColor", strokeOpacity: 0.5 }),
          Plot.ruleY([0], { strokeOpacity: 0.3 }),
          Plot.text(["← Bot wins"], { x: -40, fy: [last], frameAnchor: "bottom", dy: 38, textAnchor: "start", fillOpacity: 0.6 }),
          Plot.text(["Player wins →"], { x: 40, fy: [last], frameAnchor: "bottom", dy: 38, textAnchor: "end", fillOpacity: 0.6 }),
        ],
      }),
    );
  }, [margins]);
  return (
    <div hidden={!margins.length}>
      <div className="label text-sm font-semibold">Power margin</div>
      <div ref={ref} />
    </div>
  );
}

/** Games by how many people sat at them (rows) and how many seats they had (columns): started · finished. */
function Tables({ games }: { games: Row[] }) {
  const cell = Map.groupBy(games, (g) => `${people(g)} ${g.seats.length}`);
  const seats = [2, 3, 4, 5];
  const most = Math.max(1, ...[...cell.values()].map((gs) => gs.length));
  return (
    <table className="text-sm whitespace-nowrap [&_td]:px-2 [&_td]:py-0.5 [&_td]:text-right [&_td]:tabular-nums [&_th]:px-2 [&_th]:py-0.5 [&_th]:text-right [&_th]:font-semibold">
      <thead>
        <tr>
          <th className="label text-left!">Tables</th>
          {seats.map((n) => (
            <th key={n}>{n} seats</th>
          ))}
        </tr>
      </thead>
      <tbody>
        {[1, 2, 3, 4, 5].map((k) => (
          <tr key={k}>
            <th className="font-normal!">
              {k} {k === 1 ? "person" : "people"}
            </th>
            {seats.map((n) => {
              const gs = cell.get(`${k} ${n}`) ?? [];
              return (
                // shaded by games started, on a square-root scale like the histograms
                <td key={n} style={gs.length ? { background: `rgb(66 105 208 / ${Math.sqrt(gs.length / most) * 0.8})` } : undefined}>
                  {k > n ? (
                    ""
                  ) : gs.length ? (
                    <>
                      {gs.length} <span className="opacity-60">· {gs.filter(over).length}</span>
                    </>
                  ) : (
                    <span className="opacity-30">0</span>
                  )}
                </td>
              );
            })}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
// observable10's first three, as the day rows' kind bars show them
const COLORS: Record<string, string> = { Base: "#4269d0", "Leaders & Lore": "#efb118", Campaign: "#ff725c" };

const TABS = { games: "Games", progress: "Progress", bots: "Bots", devices: "Devices", errors: "Errors", feedback: "Feedback" };
type Tab = keyof typeof TABS;

/** The loaded games summed up: how far they got, how people fare against the bots, and on what devices. */
function Overview({ games, tab }: { games: Row[]; tab: Tab }) {
  // a person against bots, decided by a winner
  const contests = games.filter((g) => typeof g.winner === "number" && people(g) > 0 && people(g) < g.seats.length);
  const devices = games.flatMap((g) => g.devices.map((d) => ({ ...d, over: over(g) })));
  const rates = (groups: Map<string, { over: boolean }[]>): [string, ...(string | number)[]][] =>
    [...groups].sort(([a], [b]) => a.localeCompare(b)).map(([k, ds]) => [k, ds.length, ds.filter((d) => d.over).length, pct(ds.filter((d) => d.over).length, ds.length)]);
  // each person's games, by browser, or by seat where no device reported one
  const players = [
    ...Map.groupBy(
      games.flatMap((g) => g.seats.flatMap((s, i) => (s.id ? [[g.devices.find((d) => d.seat === i)?.browser ?? s.id, g] as const] : []))),
      ([id]) => id,
    ),
  ].map(([id, pairs]) => [id, pairs.map(([, g]) => g)] as const);
  // people known by their browser's id, by the day they first played: the days each started or last played a game
  const cohorts = [
    ...Map.groupBy(
      games.flatMap((g) => g.devices.flatMap((d) => (d.browser ? [[d.browser, g] as const] : []))),
      ([b]) => b,
    ).values(),
  ].map((pairs) => {
    const days = pairs.flatMap(([, g]) => [g.created, g.last ?? g.created]).map((t) => new Date(t).setHours(0, 0, 0, 0));
    const first = Math.min(...days);
    return { first, after: new Set(days.map((d) => Math.round((d - first) / 864e5))) };
  });
  const today = new Date().setHours(0, 0, 0, 0);
  const age = (first: number) => Math.round((today - first) / 864e5);
  const span = cohorts.length ? age(Math.min(...cohorts.map((c) => c.first))) : 0;
  const finished = games.filter((g) => over(g) && !g.campaign && people(g) > 0 && (g.last ?? 0) >= Date.UTC(2026, 11, 24));
  const byInput = Map.groupBy(devices, (d) => d.input ?? (d.coarse ? "touch screen, no taps yet" : "mouse, no clicks yet"));
  return (
    <div className="flex flex-wrap items-start gap-x-10 gap-y-6">
      {tab === "progress" && (
        <>
          <Progress games={games} />
          <Tables games={games} />
          <Counts
            title="Options"
            columns={["games", "of their kind", "finished"]}
            rows={[
              ...Map.groupBy(
                games.filter((g) => !g.idle).flatMap((g) => [...(g.lores ? [lored(g)] : []), ...extras(g).map((x) => `${kind(g)}, ${x}`)].map((k) => [k, g] as const)),
                ([k]) => k,
              ),
            ]
              .sort(([a], [b]) => a.localeCompare(b))
              .map(([k, pairs]) => {
                const same = games.filter((g) => !g.idle && kind(g) === kind(pairs[0][1]));
                return [k, pairs.length, pct(pairs.length, same.length), pct(pairs.filter(([, g]) => over(g)).length, pairs.length)];
              })}
          />
          <Counts
            title="Reviews, since they were counted"
            columns={["finished", "opened a moment"]}
            rows={[...Map.groupBy(finished, (g) => (g.leaders ? "Leaders & Lore" : "Base game"))].map(([k, gs]) => [k, gs.length, pct(gs.filter((g) => g.devices.some((d) => d.reviewed)).length, gs.length)])}
          />
          <Counts
            title="Players"
            columns={["people", "came back another day"]}
            rows={[...Map.groupBy(players, ([, gs]) => (gs.length >= 6 ? "6 or more games" : gs.length >= 3 ? "3 to 5 games" : gs.length === 2 ? "2 games" : "1 game"))]
              .sort(([a], [b]) => a.localeCompare(b, undefined, { numeric: true }))
              .map(([k, ps]) => [k, ps.length, ps.filter(([, gs]) => new Set(gs.map((g) => day(g.created))).size > 1).length])}
          />
          <Counts
            title="Came back"
            heat
            columns={["people", ...Array.from({ length: span }, (_, k) => `day ${k + 1}`)]}
            rows={[...Map.groupBy(cohorts, (c) => c.first)]
              .sort(([a], [b]) => b - a)
              .map(([first, cs]) => [day(first), cs.length, ...Array.from({ length: span }, (_, k) => (k < age(first) ? pct(cs.filter((c) => c.after.has(k + 1)).length, cs.length) : ""))])}
          />
        </>
      )}
      {tab === "bots" && (
        <>
          <Counts
            title="People against bots"
            columns={["finished", "people won", "fair share"]}
            rows={byLevel(contests).map(([level, gs]) => {
              const won = gs.filter((g) => !g.seats[g.winner as number].bot).length;
              const fair = gs.reduce((x, g) => x + people(g) / g.seats.length, 0) / gs.length;
              return [level, gs.length, pct(won, gs.length), pct(fair * gs.length, gs.length)];
            })}
          />
          <Counts
            title="People's finishing place"
            columns={["1st", "2nd", "3rd", "4th", "5th"]}
            rows={byLevel(contests.filter((g) => g.power && !g.campaign)).map(([level, gs]) => {
              const places = gs.flatMap((g) => g.seats.flatMap((s, i) => (s.bot ? [] : [i === g.winner ? 1 : 1 + g.power!.filter((p, j) => j !== i && (j === g.winner || p > g.power![i])).length])));
              return [level, ...[1, 2, 3, 4, 5].map((n) => places.filter((p) => p === n).length || "")];
            })}
          />
          <Margins margins={contests.filter((g) => !g.campaign && margin(g) !== undefined).map((g) => ({ level: strongest(g), seats: g.seats.length, margin: margin(g)! }))} />
        </>
      )}
      {tab === "devices" && (
        <>
          {devices.length > 0 && <Windows devices={devices} />}
          <Counts
            title="Window"
            columns={["people", "finished", "finish rate"]}
            rows={rates(Map.groupBy(devices, (d) => (d.width < 640 ? "Phone, under 640" : d.width < 1024 ? "Tablet, 640 to 1024" : "Desktop, 1024 and up")))}
          />
          <Counts title="Pointer" columns={["people", "finished", "finish rate"]} rows={rates(byInput)} />
        </>
      )}
    </div>
  );
}

/** A small Plot, drawn into its cell at the cell's width. */
function Chart({ plot }: { plot: (width: number) => Element }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current!;
    const chart = plot(el.clientWidth);
    el.replaceChildren(chart);
  });
  return <div ref={ref} className="relative h-6 w-full font-sans font-normal tracking-normal normal-case [font-variant-caps:normal] hover:z-20" />;
}

const small = { height: 24, margin: 0, marginBottom: 1, style: `${dark}; overflow: visible` };
/** How `values` spread, as a histogram with `[lo, hi]` fixed so days compare. */
const histogram = (values: number[], domain: [number, number], unit: string) => (width: number) =>
  Plot.plot({
    ...small,
    width,
    x: { domain, axis: null, label: unit },
    y: { type: "sqrt", axis: null, label: "games" },
    marks: [
      Plot.rectY(values, {
        ...Plot.binX({ y: "count" }, { x: (d: number) => Math.min(d, domain[1] - 1e-6), thresholds: Array.from({ length: 13 }, (_, i) => domain[0] + ((domain[1] - domain[0]) * i) / 12) }),
        fill: "currentColor",
        fillOpacity: 0.6,
        inset: 0.5,
        tip: true,
      }),
      Plot.ruleY([0], { strokeOpacity: 0.3 }),
    ],
  });
/** How `values` split, as one bar in segments, in `domain`'s order and colors. */
const segments = (values: string[], domain: string[], label: string, most: number) => (width: number) =>
  Plot.plot({
    ...small,
    width,
    x: { axis: null, label: "games", domain: [0, most] },
    color: { domain, scheme: "observable10", label },
    marks: [Plot.barX(values, Plot.groupZ({ x: "count" }, { fill: (d: string) => d, sort: { value: "fill" }, order: domain, insetTop: 8, insetBottom: 8, tip: true }))],
  });

/** The day's row: its date, then each column's spread over its games. */
function Summary({ day, games, now, most, change }: { day: string; games: Row[]; now: number; most: number; change?: number }) {
  const hour = (t: number) => new Date(t).getHours() + new Date(t).getMinutes() / 60;
  return (
    <tr className={`${STICKY} align-bottom`}>
      <th className="label text-right! whitespace-pre-line">
        {day.replace(" ", "\n")}
        <Chart
          plot={histogram(
            games.map((g) => hour(g.created)),
            [0, 24],
            "h",
          )}
        />
      </th>
      <th className="font-normal! opacity-75">
        {games.length} {games.length === 1 ? "game" : "games"}
        {change !== undefined && (
          <span className="whitespace-nowrap" title="Against the same day last week. Today, against last week by this time.">
            {" "}
            {change < 0 ? "↓" : "↑"}
            {Math.abs(Math.round(100 * change))}%
          </span>
        )}
      </th>
      <th>
        <Chart plot={segments(games.map(kind), ["Base", "Leaders & Lore", "Campaign"], "game", most)} />
      </th>
      <th>
        <Chart
          plot={segments(
            games.map((g) => `${people(g)} of ${g.seats.length}`),
            ["1 of 2", "1 of 3", "1 of 4", "1 of 5", "2 of 2", "2 of 3", "2 of 4", "2 of 5", "3 of 3", "3 of 4", "3 of 5", "4 of 4", "4 of 5", "5 of 5"],
            "people",
            most,
          )}
        />
      </th>
      <th>
        <Chart plot={histogram(games.map(minutes), [0, 120], "min")} />
      </th>
      <th>
        <Chart
          plot={segments(
            games.map((g) => (g.progress ? (g.campaign ? actName(g.progress.act!) : `ch ${g.progress.chapter}`) : "unknown")),
            ["ch 1", "ch 2", "ch 3", "ch 4", "ch 5", "ch 6", ...[1, 2, 3].map(actName), "unknown"],
            "reached",
            most,
          )}
        />
      </th>
      <th>
        <Chart
          plot={segments(
            games.map((g) => result(g, isGone(g, now))),
            ["playing", "gone", "person won", "bot won", "ended"],
            "result",
            most,
          )}
        />
      </th>
    </tr>
  );
}

/** Without `?k=` matching `SECRET`, a 404. With no `SECRET` set, the page is public. */
export const getServerSideProps: GetServerSideProps = async ({ query }) => (!process.env.SECRET || query.k === process.env.SECRET ? { props: {} } : { notFound: true });

/** Errors from browsers, Next's server and the bots, the most recent first, each linked to its game. Resolved ones hide until asked for. */
function Errors({ errors, patch }: { errors?: Failure[]; patch: (ids: string[], change: Partial<Pick<Failure, "resolved" | "reopened">>) => void }) {
  const resolve = useMutation(api.errors.resolve);
  const router = useRouter();
  const [checked, setChecked] = useState(new Set<string>());
  const [all, setAll] = useState(false);
  if (!errors) return <p className="animate-pulse">Loading…</p>;
  const isFixed = (e: Failure) => e.resolved !== undefined;
  const done = errors.filter(isFixed).length;
  const shown = errors.filter((e) => all || !isFixed(e));
  const picked = shown.filter((e) => checked.has(e._id));
  const mark = (to: boolean) => {
    const ids = picked.filter((e) => isFixed(e) !== to).map((e) => e._id);
    void resolve({ ids, fixed: to, k: String(router.query.k ?? "") }).then(() => {
      patch(ids, { resolved: to ? Date.now() : undefined, reopened: undefined });
      setChecked(new Set());
    });
  };
  return (
    <div className="text-sm">
      <div className="mb-3 flex items-center gap-2">
        <Action disabled={!picked.some((e) => !isFixed(e))} onClick={() => mark(true)}>
          Resolve{picked.length ? ` ${picked.filter((e) => !isFixed(e)).length}` : ""}
        </Action>
        {all && (
          <Action disabled={!picked.some(isFixed)} onClick={() => mark(false)}>
            Reopen
          </Action>
        )}
        {done > 0 && (
          <Action className="ml-auto" onClick={() => setAll(!all)}>
            {all ? "Hide" : "Show"} {done} resolved
          </Action>
        )}
      </div>
      <table className={`${LIST} ${STACK}`}>
        <thead>
          <tr>
            <th>
              <input type="checkbox" aria-label="Check all" checked={picked.length > 0 && picked.length === shown.length} onChange={(ev) => setChecked(new Set(ev.target.checked ? shown.map((e) => e._id) : []))} />
            </th>
            <th className="w-px text-right! max-sm:hidden">Last</th>
            <th className="max-sm:hidden">Where</th>
            <th className="text-right! max-sm:hidden">Count</th>
            <th>Error</th>
            <th className="max-sm:hidden">Game</th>
          </tr>
        </thead>
        {[...Map.groupBy(shown, (e) => day(e.last))].map(([d, rows]) => (
          <tbody key={d}>
            <Day day={d} after={4} before={1}>
              {rows.length} {rows.length === 1 ? "error" : "errors"}
            </Day>
            {rows.map((e) => (
              <tr key={e._id} className={isFixed(e) ? "opacity-50" : undefined}>
                <td>
                  <input type="checkbox" aria-label="Check" checked={checked.has(e._id)} onChange={(ev) => setChecked((c) => (ev.target.checked ? new Set(c).add(e._id) : new Set([...c].filter((id) => id !== e._id))))} />
                </td>
                <td className="text-right whitespace-nowrap tabular-nums">{time(e.last)}</td>
                <td>{e.where}</td>
                <td className="text-right tabular-nums max-sm:before:content-['×']">{e.count}</td>
                <td className={WIDE}>
                  <details>
                    <summary className="cursor-pointer break-words">
                      {e.reopened && !isFixed(e) && <span className="text-accent">reopened · </span>}
                      <b>{e.message}</b>
                    </summary>
                    {e.url && <p className="m-0 text-xs break-all opacity-60">{e.url}</p>}
                    {e.stack && <pre className="overflow-x-auto text-xs opacity-75">{e.stack}</pre>}
                  </details>
                </td>
                <td className={LINK}>{e.link && <Link href={e.link}>{e.link}</Link>}</td>
              </tr>
            ))}
          </tbody>
        ))}
      </table>
    </div>
  );
}

const lastSaid = (c: Talks) => c.messages.at(-1)!;
/** The people at a chat's table, or their seat's color where they have no name. */
const named = (c: Talks, seat?: number) => c.people.find((p) => p.seat === seat)?.name ?? (seat === undefined ? "You" : SEAT_NAMES[seat]);

/** One game's chat, and a box to reply, saved with `?k=`. A line shows the time after an hour's gap, and the pick on screen when it changes. Pulling left shows each message's time, then snaps back. */
function Talk({ c, back }: { c: Talks; back: () => void }) {
  const send = useMutation(api.chats.reply);
  const resolve = useMutation(api.chats.resolve);
  const k = String(useRouter().query.k ?? "");
  const waiting = unanswered(c);
  const [edit, setEdit] = useState(false);
  const last = lastSaid(c);
  const readers = c.people.filter((p) => c.seen[p.seat] >= last.at);
  return (
    <>
      <header className="flex items-baseline gap-3 border-b border-white/10 px-4 py-2.5">
        <button className="bg-transparent p-0 text-inherit sm:hidden" onClick={back}>
          ‹ All
        </button>
        <Link href={c.link} className="font-bold">
          {c.table}
        </Link>
        <span className="ml-auto flex gap-3 truncate text-xs tabular-nums">
          {c.people.map(({ seat, device }) => (
            <span key={seat}>
              <span style={{ color: SEATS[seat] }}>{named(c, seat)}</span>
              {device && (
                <span className="opacity-60">
                  {" "}
                  {device.width}×{device.height}
                  {device.coarse && ", touch"}
                </span>
              )}
            </span>
          ))}
        </span>
      </header>
      <div className="flex min-h-0 flex-1 snap-x snap-mandatory flex-col-reverse overflow-auto overscroll-x-contain px-4 [scrollbar-width:none]">
        <div className="mb-auto snap-start scroll-ml-4 pb-3">
          <Bubbles
            messages={c.messages}
            time={time}
            names={c.people.length > 1 ? SEATS.map((_, seat) => c.people.find((p) => p.seat === seat)?.name) : undefined}
            above={(m, before) => {
              const later = !before || m.at - before.at > 3600e3;
              const moved = m.pick !== undefined && m.pick >= 0 && m.pick !== c.messages.slice(0, c.messages.indexOf(m)).findLast((o) => o.pick !== undefined)?.pick;
              return (
                (later || moved) && (
                  <p className="m-0 mt-4 mb-1 text-center text-xs opacity-60">
                    {later && `${day(m.at)}, ${time(m.at)}`}
                    {later && moved && " · "}
                    {moved && <Link href={`${c.link}?at=${m.pick}`}>pick {m.pick}</Link>}
                  </p>
                )
              );
            }}
          />
          {(waiting || (c.resolved && last.seat !== undefined)) && (
            <p className="m-0 mt-1 text-right text-xs">
              {!waiting && <span className="opacity-60">Resolved · </span>}
              <button className="bg-transparent p-0 text-inherit underline opacity-60 hover:opacity-100" onClick={() => void resolve({ id: c._id, resolved: waiting, k })}>
                {waiting ? "Resolve" : "Reopen"}
              </button>
            </p>
          )}
          {last.seat === undefined && (
            <p className="m-0 mt-1 text-right text-xs">
              <span className="opacity-60">{readers.length ? `Seen${c.people.length > 1 ? ` by ${readers.map((p) => named(c, p.seat)).join(", ")}` : ` ${time(c.seen[readers[0].seat])}`}` : "Not seen yet"} · </span>
              <button className="bg-transparent p-0 text-inherit underline opacity-60 hover:opacity-100" onClick={() => setEdit(!edit)}>
                {edit ? "Cancel edit" : "Edit"}
              </button>
            </p>
          )}
        </div>
      </div>
      <div className="border-t border-white/10 p-3">
        <Composer key={String(edit)} label="Your reply" placeholder="Reply" focus={edit} initial={edit ? last.text : ""} onSend={(text) => send({ id: c._id, text, edit, k }).then(() => setEdit(false))} />
      </div>
    </>
  );
}

/** The games' chats, as a messages app: a list, the latest first, beside the open one. On a phone, one or the other. */
function Feedback({ chats, now }: { chats: Talks[]; now: number }) {
  const [id, setId] = useState<string>();
  const all = chats.toSorted((a, b) => lastSaid(b).at - lastSaid(a).at);
  // kept, so a new message elsewhere doesn't swap the open chat
  const [first] = useState(all[0]?._id);
  const open = all.find((c) => c._id === (id ?? first)) ?? all[0];
  if (!open) return <p className="p-4 opacity-60">None yet.</p>;
  return (
    <div className="flex h-full text-sm">
      <ul className={`m-0 w-72 shrink-0 list-none overflow-y-auto border-r border-white/10 p-2 max-sm:w-full max-sm:border-0 ${id ? "max-sm:hidden" : ""}`}>
        {all.map((c) => {
          const { at, seat, text, rating } = lastSaid(c);
          return (
            <li key={c._id}>
              <button
                className={`grid w-full grid-cols-[0.5rem_1fr_auto] items-center gap-x-2 rounded-lg px-2 py-2 text-left font-normal text-inherit ${c === open ? "bg-white/15 max-sm:bg-transparent" : "bg-transparent hover:bg-white/5"}`}
                aria-current={c === open}
                onClick={() => setId(c._id)}
              >
                <span>{unanswered(c) && <span role="img" aria-label="Waiting for a reply" className="block size-2 rounded-full bg-accent" />}</span>
                <b className="truncate">
                  {c.people.some((p) => p.name)
                    ? c.people
                        .filter((p) => p.name)
                        .map((p, i) => (
                          <Fragment key={p.seat}>
                            {i > 0 && ", "}
                            <span style={{ color: SEATS[p.seat] }}>{p.name}</span>
                          </Fragment>
                        ))
                    : c.table}
                </b>
                <span className="text-xs tabular-nums opacity-60">{day(at) === day(now) ? time(at) : day(at)}</span>
                <span className="col-[2/-1] line-clamp-2 text-xs break-words opacity-60">
                  {(seat === undefined || c.people.length > 1) && `${named(c, seat)}: `}
                  {rating && THUMBS[rating]} {text}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      <section className={`flex min-w-0 flex-1 flex-col ${id ? "" : "max-sm:hidden"}`}>
        <Talk key={open._id} c={open} back={() => setId(undefined)} />
      </section>
    </div>
  );
}

/** The chats, live. Each new one waits for its game's details. */
function useTalks(k: string): Talks[] | undefined {
  const convex = useConvex();
  const chats = useQuery(api.chats.list, { k });
  const [details, setDetails] = useState<Details[]>([]);
  const missing = JSON.stringify(chats?.map((c) => c.game).filter((g) => !details.some((d) => d.game === g)) ?? []);
  useEffect(() => {
    const games = JSON.parse(missing) as Details["game"][];
    if (games.length) void convex.query(api.chats.details, { games, k }).then((more) => setDetails((all) => [...all, ...more]));
  }, [convex, k, missing]);
  if (!chats || (chats.length && !details.length)) return;
  return chats.flatMap((c) =>
    details
      .filter((d) => d.game === c.game)
      .slice(0, 1)
      .map((d) => ({ ...c, ...d })),
  );
}

/** The newest games online, a row each, from Convex, with summaries and errors in tabs. */
export default function Dashboard() {
  // fetched once, not subscribed: a live query reran over every game's decisions on each pick or ping anywhere
  const convex = useConvex();
  const router = useRouter();
  const k = String(router.query.k ?? "");
  const [games, setGames] = useState<Row[]>();
  useSky();
  const [cursor, setCursor] = useState<string | null>(null);
  const [status, setStatus] = useState<"CanLoadMore" | "LoadingMore" | "Exhausted">("LoadingMore");
  const loadMore = useCallback(
    (from: string | null) =>
      convex.query(api.usage.games, { paginationOpts: { numItems: 1000, cursor: from }, k }).then((page) => {
        setGames((games) => [...(from ? (games ?? []) : []), ...page.page]);
        setCursor(page.continueCursor);
        setStatus(page.isDone ? "Exhausted" : "CanLoadMore");
      }),
    [convex, k],
  );
  useEffect(() => void loadMore(null), [loadMore]);
  const [now] = useState(Date.now);
  const tab: Tab = String(router.query.tab) in TABS ? (String(router.query.tab) as Tab) : "games";
  const [errors, setErrors] = useState<Failure[]>();
  const chats = useTalks(k);
  useEffect(() => {
    void convex.query(api.errors.list, { k }).then(setErrors);
  }, [convex, k]);
  const counts: Partial<Record<string, number>> = { errors: errors?.filter((e) => e.resolved === undefined).length, feedback: chats?.filter(unanswered).length };
  const shown = games ?? [];
  const days = Map.groupBy(shown, (g) => day(g.created));
  // the busiest day's bars run the full width, and the others in proportion
  const most = Math.max(...[...days.values()].map((d) => d.length));
  return (
    <main className="flex h-dvh flex-col p-6 max-sm:p-3">
      <Head>
        <title>Dashboard · Arcs</title>
      </Head>
      <nav className="mb-4 flex gap-1 overflow-x-auto text-sm shadow-[inset_0_-1px_0_rgb(255_255_255/0.1)]">
        {Object.entries(TABS).map(([t, name]) => (
          <Link
            key={t}
            ref={(e) => {
              if (t === tab) e?.scrollIntoView({ block: "nearest", inline: "center" });
            }}
            href={{ query: { ...router.query, tab: t } }}
            shallow
            replace
            className={`shrink-0 border-b-2 px-3 py-1.5 whitespace-nowrap no-underline ${t === tab ? "border-current font-semibold" : "border-transparent opacity-60"}`}
          >
            {name}
            {!!counts[t] && <span className="font-numbers ml-1 text-accent">{counts[t]}</span>}
          </Link>
        ))}
      </nav>
      <section className={`panel min-h-0 flex-1 ${tab === "feedback" ? "overflow-hidden" : "overflow-auto p-4"}`}>
        {tab === "errors" ? (
          <Errors errors={errors} patch={(ids, change) => setErrors((all) => all?.map((e) => (ids.includes(e._id) ? { ...e, ...change } : e)))} />
        ) : tab === "feedback" ? (
          chats ? (
            <Feedback chats={chats} now={now} />
          ) : (
            <p className="animate-pulse p-4">Loading…</p>
          )
        ) : !games ? (
          <p className="animate-pulse">Loading…</p>
        ) : (
          <>
            {tab !== "games" && <Overview games={shown} tab={tab} />}
            {tab === "games" && (
              <table className={LIST}>
                <thead>
                  <tr>
                    <th className="w-px text-right!">Started</th>
                    <th>Table</th>
                    <th>Game</th>
                    <th>Seats</th>
                    <th className="text-right!">Lasted</th>
                    <th>Reached</th>
                    <th>Result</th>
                  </tr>
                </thead>
                {[...days].map(([d, games]) => (
                  <tbody key={d}>
                    <Summary day={d} games={games} now={now} most={most} change={weekly(shown, games[0].created, now, status === "Exhausted")} />
                    {games.map((g) => {
                      const gone = isGone(g, now);
                      return (
                        <tr key={g.id} className={g.idle ? "opacity-50" : undefined}>
                          <td className="text-right whitespace-nowrap tabular-nums">{time(g.created)}</td>
                          <td>
                            <Link href={`/${g.table}/${g.n}`}>{g.table}</Link>
                            {g.n > 1 && <span className="opacity-60"> #{g.n}</span>}
                          </td>
                          <td>{[lored(g), ...extras(g)].join(", ")}</td>
                          <td>{seated(g)}</td>
                          <td className="text-right whitespace-nowrap tabular-nums">{g.last ? span(g.last - g.created) : "—"}</td>
                          <td className="whitespace-nowrap">{reached(g)}</td>
                          <td>
                            {result(g, gone)}
                            {margin(g) !== undefined && (
                              <span className="opacity-60 tabular-nums">
                                {" "}
                                {margin(g)! > 0 ? "+" : ""}
                                {String(margin(g)).replace("-", "−")}
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                ))}
              </table>
            )}
          </>
        )}
        {status === "CanLoadMore" && tab !== "errors" && tab !== "feedback" && (
          <button className="mx-auto mt-4 block" onClick={() => (setStatus("LoadingMore"), loadMore(cursor))}>
            Older games
          </button>
        )}
        {status === "LoadingMore" && games && <p className="mt-4 animate-pulse text-center">Loading…</p>}
      </section>
    </main>
  );
}
