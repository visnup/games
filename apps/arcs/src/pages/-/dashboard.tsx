import Head from "next/head";
import { useConvex, useMutation, useQuery } from "convex/react";
import Link from "next/link";
import { useRouter } from "next/router";
import * as Plot from "@observablehq/plot";
import type { FunctionReturnType } from "convex/server";
import { Fragment, useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { window } from "kit/players.ts";
import { describeAgent } from "../../agent.ts";
import { api } from "../../../convex/_generated/api";
import { Bots, Devices, unsettled } from "../../components/Panels";
import { Bubbles, Composer, THUMBS } from "../../components/Feedback";
import { key, subscribe } from "../../browser.ts";
import { Kind, length } from "../../components/Kind";
import { Progress, STEPS } from "../../components/Progress";
import { Passkey } from "../../components/Passkey";
import { LEVELS, SEAT_NAMES, SEATS } from "../../components/seats";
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
/** The errors list's header for `day`. */
function Day({ day, children }: { day: string; children: React.ReactNode }) {
  return (
    <tr className={STICKY}>
      <th />
      <th className="label text-right! whitespace-nowrap">{day}</th>
      <th colSpan={5} className="font-normal! opacity-75">
        {children}
      </th>
    </tr>
  );
}
/** A small button, for the lists' actions. */
const Action = ({ className = "", ...props }: React.ButtonHTMLAttributes<HTMLButtonElement>) => <button className={`px-2 py-0.5 text-xs ${className}`} {...props} />;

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

const TABS = { games: "Games", errors: "Errors", feedback: "Feedback", progress: "Progress", bots: "Bots", devices: "Devices" };
type Tab = keyof typeof TABS;
const NONE: Failure[] = [];

/** The loaded games in charts. */
function Overview({ games, errors, now, tab }: { games: Row[]; errors: Failure[]; now: number; tab: Tab }) {
  const { query } = useRouter();
  const panels = {
    quick: query.quick !== undefined,
    single: query.single !== undefined,
    children: (
      <>
        <Toggle name="single" label={tab === "progress" ? "Each person once a group" : "Each person once a row"} />
        <Toggle name="quick" label="With games left in round 1" />
      </>
    ),
  };
  if (tab === "progress") return <Progress rows={games} errors={errors} now={now} {...panels} />;
  return tab === "bots" ? <Bots games={games} {...panels} /> : <Devices games={games} {...panels} />;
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

/** Errors from browsers, Next's server and the bots, the most recent first, each linked to its game. Resolved ones hide until asked for. */
function Errors({ errors, patch }: { errors?: Failure[]; patch: (ids: string[], change: Partial<Pick<Failure, "resolved" | "reopened">>) => void }) {
  const resolve = useMutation(api.errors.resolve);
  const [checked, setChecked] = useState(new Set<string>());
  const [all, setAll] = useState(false);
  if (!errors) return <p className="animate-pulse">Loading…</p>;
  const isFixed = (e: Failure) => e.resolved !== undefined;
  const done = errors.filter(isFixed).length;
  const shown = errors.filter((e) => all || !isFixed(e));
  const picked = shown.filter((e) => checked.has(e._id));
  const mark = (to: boolean) => {
    const ids = picked.filter((e) => isFixed(e) !== to).map((e) => e._id);
    void resolve({ ids, fixed: to, key: key() }).then(() => {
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
            <th className="max-sm:hidden">Browser</th>
            <th className="max-sm:hidden">Game</th>
          </tr>
        </thead>
        {[...Map.groupBy(shown, (e) => day(e.last))].map(([d, rows]) => (
          <tbody key={d}>
            <Day day={d}>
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
                    {e.agent && <p className="m-0 text-xs break-words opacity-60">{e.agent}</p>}
                    {e.stack && <pre className="overflow-x-auto text-xs opacity-75">{e.stack}</pre>}
                  </details>
                </td>
                <td className="whitespace-nowrap">{e.agent && describeAgent(e.agent)}</td>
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

/** One game's chat, and a box to reply. A line shows the time after an hour's gap, and the pick on screen when it changes. Pulling left shows each message's time, then snaps back. */
function Talk({ c, back }: { c: Talks; back: () => void }) {
  const send = useMutation(api.chats.reply);
  const resolve = useMutation(api.chats.resolve);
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
              <button className="bg-transparent p-0 text-inherit underline opacity-60 hover:opacity-100" onClick={() => void resolve({ id: c._id, resolved: waiting, key: key() })}>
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
        <Composer key={String(edit)} label="Your reply" placeholder="Reply" focus={edit} initial={edit ? last.text : ""} onSend={(text) => send({ id: c._id, text, edit, key: key() }).then(() => setEdit(false))} />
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
function useTalks(who: string): Talks[] | undefined {
  const convex = useConvex();
  const chats = useQuery(api.chats.list, { key: who });
  const [details, setDetails] = useState<Details[]>([]);
  const missing = JSON.stringify(chats?.map((c) => c.game).filter((g) => !details.some((d) => d.game === g)) ?? []);
  useEffect(() => {
    const games = JSON.parse(missing) as Details["game"][];
    if (games.length) void convex.query(api.chats.details, { games, key: who }).then((more) => setDetails((all) => [...all, ...more]));
  }, [convex, who, missing]);
  if (!chats || (chats.length && !details.length)) return;
  return chats.flatMap((c) =>
    details
      .filter((d) => d.game === c.game)
      .slice(0, 1)
      .map((d) => ({ ...c, ...d })),
  );
}

/** The newest games online, a row each, from Convex, with summaries and errors in tabs. */
function Dashboard({ who }: { who: string }) {
  // fetched once, not subscribed: a live query reran over every game's decisions on each pick or ping anywhere
  const convex = useConvex();
  const router = useRouter();
  const [games, setGames] = useState<Row[]>();
  const [cursor, setCursor] = useState<string | null>(null);
  const [status, setStatus] = useState<"CanLoadMore" | "LoadingMore" | "Exhausted">("LoadingMore");
  const loadMore = useCallback(
    (from: string | null) =>
      convex.query(api.usage.games, { paginationOpts: { numItems: 1000, cursor: from }, key: who }).then((page) => {
        setGames((games) => [...(from ? (games ?? []) : []), ...page.page]);
        setCursor(page.continueCursor);
        setStatus(page.isDone ? "Exhausted" : "CanLoadMore");
      }),
    [convex, who],
  );
  useEffect(() => void loadMore(null), [loadMore]);
  const [now] = useState(Date.now);
  const tab: Tab = String(router.query.tab) in TABS ? (String(router.query.tab) as Tab) : "games";
  const [errors, setErrors] = useState<Failure[]>();
  const chats = useTalks(who);
  useEffect(() => {
    void convex.query(api.errors.list, { key: who }).then(setErrors);
  }, [convex, who]);
  const counts: Partial<Record<string, number>> = { errors: errors?.filter((e) => e.resolved === undefined).length, feedback: chats?.filter(unanswered).length };
  const shown = games ?? [];
  const alarm = useMemo(() => games && unsettled(games, now), [games, now]);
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
      {alarm && <p className="m-0 mb-3 text-sm text-accent">{alarm}</p>}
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
            {tab !== "games" && <Overview games={shown} errors={errors ?? NONE} now={now} tab={tab} />}
            {tab === "games" && (
              <table className={LIST}>
                <thead>
                  <tr>
                    <th className="w-px text-right!">Started</th>
                    <th>Table</th>
                    <th>Game</th>
                    <th>Reached</th>
                    <th>Seats</th>
                    <th className="text-right!">Lasted</th>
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
                          <td>
                            <Kind game={g} />
                          </td>
                          <td className="whitespace-nowrap">{reached(g)}</td>
                          <td>{seated(g)}</td>
                          <td className="text-right whitespace-nowrap tabular-nums">{length(g.time) || "—"}</td>
                          <td>
                            {result(g, gone)}
                            {gone && g.step && <span className="opacity-60"> at {STEPS[g.step] ?? g.step}</span>}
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

/** The dashboard, once the site's owner signs in. */
export default function Owned() {
  const who = useSyncExternalStore(subscribe, key, () => null);
  const mine = useQuery(api.owner.mine, who ? { key: who } : "skip");
  useSky();
  if (!who || mine === undefined) return null;
  if (mine) return <Dashboard key={who} who={who} />;
  return (
    <main className="grid min-h-dvh place-items-center p-4">
      <section className="panel px-6 pb-6">
        <Passkey account={null} ask="This page is for the site's owner." />
      </section>
    </main>
  );
}
