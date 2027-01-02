import { useMutation } from "convex/react";
import { ConvexError } from "convex/values";
import { type Speed, SPEEDS, stepSpeed } from "kit/speed.ts";
import { type ComponentProps, Fragment, memo, type ReactNode, type SVGProps, useCallback, useContext, useEffect, useEffectEvent, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import Head from "next/head";
import Link from "next/link";
import { useRouter } from "next/router";
import { api } from "../../convex/_generated/api";
import { useActive } from "./active";
import type { Doc, Id } from "../../convex/_generated/dataModel";
import { allColors, colorsOf } from "../colors.ts";
import { ARMOR_AT, Campaign, CARTELS as FATE_CARTELS, GOLEMS, UPGRADE_AT, SEATS as COUNCIL_SEATS } from "../campaign.ts";
import { dealtIn, DEMAND, type Govern, GRAND, UPGRADE_CARDS } from "../fates.ts";
import { goals, objective } from "./goals.ts";
import { asleep, unpaid } from "../blocks.ts";
import type { Side, Trove } from "../artifacts.ts";
import { ACTIONS, type Ambition, AMBITIONS, byHand, type Card as CardType, FAITHFUL, SUITS } from "../cards.ts";
import { dice, type Tally as Rolled, tally } from "../dice.ts";
import { ACT_ENDS, actName, asks, capitalize, cardName, cardTitle, describe, ended, faceDown, faithTitle, FATE_NAMES, kitCard, place, prints, REGIMES, say, SCORED, systems, unsaid } from "../describe.ts";
import { type Box, CARTELS as BASE_CARTELS, type Choice, type Decision, type Face, type Game, RAID, TARGET, TROPHIES } from "../game.ts";
import { cluster, RESOURCES, type Resource as ResourceType, SYSTEMS, TYPE } from "../map.ts";
import { FEATURES } from "../features.ts";
import { POLITICS } from "../politics.ts";
import { begins, type Line, look, type Look, recap } from "../recap.ts";
import { knows, type Past, rerun, slowly } from "../past.ts";
import { replay, setup, undoTo, unseized } from "../replay.ts";
import { ENGINE, type Stretch, UPDATED } from "../stretches.ts";
import { Canvas } from "./Canvas";
import { taken } from "./keys.ts";
import { type Flight, Map, MAP_SIZE, MapMenu, Marks, spotsNow } from "./Map";
import { agentsOn, bankOf, courtAt, type Crossing, crossing, guildAt, resourceAt, spentAt, steps, supplyOf } from "./changes.ts";
import { type Move, moving } from "./moving.ts";
import { CAMPAIGN_NAMES, Colors, HUE_NAMES, HUES, type Level, LEVELS, SEATS, shape, SUIT_COLORS, tint, VAULTS_NAME } from "./seats";
import { laid as laidOut } from "./slots.ts";
import { aboard, type Dice, Fighters, hitting, how, lit, onward, pick, type Picking, type Pieces as Snapshot, pieces, played, Prompt, type Slot, unpick } from "./Prompt";
import { Roll, spread, Tally } from "./Dice";
import { loadDice } from "./throw.ts";
import { Moment, Review, useIdleReview, useReview } from "./Review";
import { Tip } from "./Tip";
import { usePast } from "./past.ts";
import { useStored } from "./stored.ts";
import { useUpdate } from "./update";
import { useDevice } from "./device";
import { useSky } from "./Sky";
import { Haggle, useHaggling } from "./Haggle";
import { showing } from "./Errors";
import { Chat, Rate, Unread, useChats } from "./Feedback";
import { AmbitionIcon, Building, cardImage, Chevron, Pieces, CourtName, CourtSuit, Prints, fateImage, Icon, kitImage, Initiative, KeyIcon, literal, objectiveImage, Pip, Resource, Token, WithIcons } from "./Resource";

type Saved = Doc<"games"> & { log: number[]; engines: Stretch[] };
type Told = { out: Pick[]; starts: globalThis.Map<number, number[]>; at: { chapter: number; hand: number }; end: Game; begun: Begun[] };
/** A turn that began with pick `n`, and the board then. */
type Begun = { n: number; seat: number; look: Look };
/** A pick, and where it fell: a campaign's Act (0 outside one), the chapter and the hand. */
type Pick = {
  seat: number;
  choice: Choice;
  text: string;
  lines: string[];
  act: number;
  chapter: number;
  hand: number;
  /** What its dice came to, once no reroll is left. */ roll?: Rolled;
  /** The hits an intercept in it would land. */ intercept?: number;
};

/** No line under a count in no place, a solid one in first, a dotted one in second and a wavy one in third. */
const UNDERLINES = ["", "underline decoration-1 underline-offset-4", "underline decoration-dotted decoration-1 underline-offset-4", "underline decoration-wavy decoration-1 underline-offset-4"];
/** A marker's Power by place: first/second, and /third at 5 players. */
const Payout = ({ m, n }: { m: { first: number; second: number; third: number }; n: number }) => (
  <>
    <span className={UNDERLINES[1]}>{m.first}</span>/<span className={UNDERLINES[2]}>{m.second}</span>
    {n === 5 && (
      <>
        /<span className={UNDERLINES[3]}>{m.third}</span>
      </>
    )}
  </>
);
/** The Empire's purple, for the 2-player game's out-of-play resources. */
const EMPIRE = "#a58cf0";
const AMBITION_OF: Record<ResourceType, Ambition> = { material: "tycoon", fuel: "tycoon", weapon: "warlord", relic: "keeper", psionic: "empath" };
/** 2 players: the resources on the ambition boxes, the out-of-play planets' in the base game. */
const removed = (game: Game) =>
  (game instanceof Campaign ? game.boxed : Array.from({ length: SYSTEMS }, (_, s) => (game.setup.blocked.includes(cluster(s)) ? TYPE[s] : null)))
    .filter((r) => r !== null)
    .sort((a, b) => RESOURCES.indexOf(a) - RESOURCES.indexOf(b));

/** Each color's Conspiracy token on `set.jpg`: Red, Teal, Gold and White. */
const PLOTS = [33, 32, 31, 34];

/** The campaign's tokens on an ambition box: the Believer's Ideal, the Commonwealth's marker, the Sponsored token and the Conspiracies, face up only to the Conspirator. */
function BoxTokens({ game, a, you }: { game: Campaign; a: Box; you: number }) {
  const mine = you >= 0 && game.fate[you] === "F23";
  const colors = useContext(Colors);
  const ideal = game.ideal(a);
  return (
    <div className={`text-xs *:opacity-75 ${LINE_AROUND}`}>
      {ideal && <Token cell={7} back={ideal === "wisdom"} tip={`The Ideal of ${ideal === "zeal" ? "Zeal" : "Wisdom"}`} />}
      {game.commonwealth === a && <Token cell={1} tip="The Commonwealth's ambition marker" />}
      {game.sponsored === a && <Token cell={0} tip="Imperial Sponsor's Sponsored token" />}
      {game.plots.map((x, k) => x.box === a && <Token key={k} cell={mine ? PLOTS[colors[x.of]] : 31} back={!mine} tip={`Conspiracy ${k + 1}${mine ? "" : ", facedown"}`} />)}
      <Marked game={game} box={a} />
    </div>
  );
}
/** The Machine Ambition tokens in a box. */
const Marked = ({ game, box }: { game: Campaign; box: Box }) => {
  const k = game.marked.filter((x) => x === box).length;
  return k > 0 && <span style={{ color: SEATS[game.fate.indexOf("F30")] }} data-tip="The Machine declared this. Its Power moves the Machine's objective.">{`Machine${k > 1 ? ` ×${k}` : ""}`}</span>;
};
/** The Doctrine's marker on an ambition box. */
const Doctrine = ({ side }: { side: Side }) => <Token cell={7} back={side === "wisdom"} tip={`The Doctrine's marker: ${side === "zeal" ? "Zeal" : "Wisdom"}`} />;

/** The Fated Leaders' rules cards in play. */
function Rules({ trove }: { trove: Trove }) {
  const { creed, seizing, crates, profit } = trove;
  const cards = [creed && ["FL08", ` of ${creed.side}`], seizing?.shown && [`FL${String(9 + RESOURCES.indexOf(seizing.shown)).padStart(2, "0")}`], crates && ["FL14"], profit && ["FL16"]].filter((x) => !!x);
  return cards.map(([id, side]) => (
    <Fragment key={id}>
      {" · "}
      <CourtName name={cardTitle(id)} />
      {side}
    </Fragment>
  ));
}

/** Picks that show for a full step. */
const MAJOR = new Set<Choice["kind"]>(["lead", "play", "pass", "seize", "tax", "build", "repair", "move", "battle", "influence", "secure", "prelude", "declare", "arrange"]);

/** `SPEEDS`, with a slower Slow: a play here can change more than in the other games. */
const STEPS = { ...SPEEDS, slow: 2400 };
/** On Slow, how long each line that followed from a pick, like a crisis or a round's end, holds the next pick, and the most they hold it, in ms. */
const LINE = 800;
const LINES = 8000;
/** How long each step of what followed from a pick shows, in ms. */
const SCENE = { ...SPEEDS, slow: 1200 };
/** How many times as long the motion after others' picks takes on Slow, and the dice. */
const DRAWN = 2.5;

/** How long to wait before a pick shows, in ms. Slow gives small ones that change something, like a hit, longer than Fast's third of a step. */
const showFor = ({ kind, card }: { kind: Choice["kind"]; card?: unknown }, speed: Speed) => {
  const idle = kind === "stop" || kind === "done" || (kind === "seize" && !card);
  return STEPS[speed] * (MAJOR.has(kind) && !idle ? 1 : speed !== "slow" ? 0.3 : idle ? 0.4 : 2 / 3);
};

/** The most decisions a phone reviews on its own at a game's end. More take a click, since they run hot. */
const FEW = 40;

/** Picks that start a turn. */
const TURN = new Set<Choice["kind"]>(["lead", "play", "pass"]);

/** Whether the screen matches `query`. */
const useMedia = (query: string) =>
  useSyncExternalStore(
    (changed) => {
      const q = matchMedia(query);
      q.addEventListener("change", changed);
      return () => q.removeEventListener("change", changed);
    },
    () => matchMedia(query).matches,
    () => false,
  );

/** The most a column can grow: twice its size, or less in a narrow window, to leave the map room. */
const useMost = () =>
  useSyncExternalStore(
    (changed) => {
      addEventListener("resize", changed);
      return () => removeEventListener("resize", changed);
    },
    () => Math.min(2, Math.max(1, innerWidth / 1067)),
    () => 1,
  );

/** How large a column is drawn, as this browser remembers under `key`, and the `steps` that make it smaller or bigger. */
function useSize(key: string) {
  const [picked, setPicked] = useState(() => Number(typeof window !== "undefined" && localStorage.getItem(key)) || 1);
  const most = useMost();
  const size = Math.min(picked, most);
  const pick = (to: number) => () => {
    const next = Math.round(Math.max(1, to) * 10) / 10;
    localStorage.setItem(key, String(next));
    setPicked(next);
  };
  return { size, steps: { less: size > 1 ? pick(size - 0.1) : undefined, more: size < most ? pick(size + 0.1) : undefined } };
}

/** A bare − and +, or + over − when `stacked`, each faint without its step. Without either, there's nothing. */
const Steps = ({ less, more, tips, stacked }: { less?: () => void; more?: () => void; tips: [less: string, more: string]; stacked?: boolean }) =>
  (less || more) && (
    <div className={`flex shrink-0 ${stacked ? "flex-col-reverse" : ""}`}>
      {[less, more].map((step, i) => (
        <button
          key={i}
          className="size-5 rounded-sm bg-transparent p-0 text-base leading-none text-white opacity-60 enabled:hover:bg-white/10 enabled:hover:opacity-100 disabled:pointer-events-none disabled:opacity-20"
          disabled={!step}
          onClick={step}
          aria-label={tips[i]}
          data-tip={tips[i]}
        >
          {"−+"[i]}
        </button>
      ))}
    </div>
  );

/** A column's `Steps`, level with your hand (`spot`) and shown while the mouse is over the column, its `peer`. Once clicked, they hold still until the mouse leaves them. */
function Sizer({
  spot,
  column,
  size,
  seat,
  className,
  children,
}: {
  spot: React.RefObject<HTMLElement | null>;
  column: React.RefObject<HTMLElement | null>;
  size: number;
  seat: number;
  className: string;
  children: ReactNode;
}) {
  const [top, setTop] = useState(0);
  const [held, setHeld] = useState<{ left: number; top: number } | null>(null);
  useLayoutEffect(() => {
    const el = column.current!;
    const measure = () => {
      const r = spot.current!.getBoundingClientRect();
      setTop(r.top + r.height / 2 - el.getBoundingClientRect().top);
    };
    measure();
    const observer = new ResizeObserver(measure);
    for (const e of [el, ...el.children]) observer.observe(e);
    el.addEventListener("scroll", measure);
    return () => {
      observer.disconnect();
      el.removeEventListener("scroll", measure);
    };
  }, [spot, column, size, seat]);
  return (
    <div
      className={`pointer-events-auto z-20 hidden px-2 opacity-0 peer-hover/column:opacity-100 hover:opacity-100 has-focus-visible:opacity-100 min-[900px]:[@media(hover:hover)]:block ${held ? "fixed *:rounded-sm *:bg-(--table)/80" : `absolute -translate-y-1/2 ${className}`}`}
      style={held ?? { top: `min(${top}px, 100% - 1.25rem)` }}
      onClickCapture={(e) => {
        const { left, top } = e.currentTarget.getBoundingClientRect();
        if (e.currentTarget.matches(":hover")) setHeld({ left, top });
      }}
      onPointerLeave={() => setHeld(null)}
    >
      {children}
    </div>
  );
}

/** How much larger than its own px `e` is drawn, in a column that's sized up. */
const sized = (e: HTMLElement) => e.getBoundingClientRect().width / e.offsetWidth;

/** Orders chapters across a campaign's Acts. */
const chapterOf = (g: Game) => (g instanceof Campaign ? g.era : 0) * 100 + g.chapter;
const keyOf = (p: Pick) => p.act * 100 + p.chapter;
/** Whether `p` is an Intermission's, which the engine counts as Act I or II's 4th chapter. */
const between = (p: Pick) => (p.act === 1 || p.act === 2) && p.chapter > 3;

const previous = new globalThis.Map<string, Pick[]>();
const same = (a: Pick, b: Pick) =>
  a.seat === b.seat && a.text === b.text && a.act === b.act && a.chapter === b.chapter && a.hand === b.hand && a.lines.length === b.lines.length && a.lines.every((l, i) => l === b.lines[i]);

/** The width and place across the map that the decision and feedback boxes share. */
const MIDDLE =
  "left-1/2 w-[calc(24rem-10px)] max-w-[calc(100vw-1rem)] -translate-x-1/2 min-[640px]:max-[900px]:left-[calc(50%+10.25rem)] min-[640px]:max-[900px]:max-w-[calc(100vw-21.5rem)] min-[900px]:left-[calc(50%+9rem*var(--left)-9rem*var(--right))]";

type Props = { game: Saved; me?: Id<"players">; onNewGame?: () => void; at?: number; pace?: Speed };

/** A game's table, in its people's colors. */
export function Board(props: Props) {
  const colors = allColors(props.game.seats);
  return (
    <Colors value={colors}>
      <style>{`:root { ${colors.map((c, seat) => `--seat${seat}: ${HUES[c]};`).join(" ")} }`}</style>
      <Loaded {...props} />
    </Colors>
  );
}

/** The table, once any earlier engines the game was played on load. */
function Loaded(props: Props) {
  const earlier = usePast(props.game);
  const [refused, setRefused] = useState(false);
  // someone picked on an engine this page doesn't have
  const lost = !knows(props.game.engines);
  const updated = useUpdate(props.game.log.length, refused || lost);
  useEffect(() => {
    if (lost && updated) location.reload();
  }, [lost, updated]);
  if (earlier === null) return <p className="m-0 grid min-h-dvh animate-pulse place-items-center text-xl font-semibold tracking-wide opacity-80">{lost ? "Updating…" : "Loading…"}</p>;
  if (earlier === "unplayable") return <Closed {...props} />;
  return (
    <>
      <Table {...props} earlier={earlier} onRefused={() => setRefused(true)} />
      {(refused || (updated && props.game.winner === undefined)) && <Updated ready={updated} refused={refused} />}
    </>
  );
}

/** What's left of a game that no engine can replay: how it ended. */
function Closed({ game: { seats, winner, power }, onNewGame }: Props) {
  useSky();
  const router = useRouter();
  const colors = useContext(Colors);
  const name = (s: number) => <span style={{ color: SEATS[s] }}>{("name" in seats[s] && seats[s].name) || HUE_NAMES[colors[s]]}</span>;
  return (
    <div className="grid min-h-dvh place-items-center p-4">
      <section className="panel w-96 max-w-full p-5 text-center">
        <h1 className="m-0 text-lg">This game can’t be opened anymore</h1>
        <p className="mt-2 mb-0 text-sm">A rules fix changed one of its moves.</p>
        {winner !== undefined && (
          <p className="mt-2 mb-0 text-sm">
            {winner === null ? "Nobody" : name(winner)} won.
            {power && " Power: "}
            {power?.map((p, s) => (
              <Fragment key={s}>
                {s > 0 && ", "}
                {name(s)} {p}
              </Fragment>
            ))}
          </p>
        )}
        <div className="mt-4 flex gap-2">
          {onNewGame && winner !== undefined && (
            <button className="primary flex-1 py-1.5" onClick={onNewGame}>
              Start a new game
            </button>
          )}
          <button className="quiet flex-1 py-1.5" onClick={() => router.push("/")}>
            Home
          </button>
        </div>
      </section>
    </div>
  );
}

/** Stops the game until the player reloads for a new engine, once its page is `ready`. */
function Updated({ ready, refused }: { ready: boolean; refused: boolean }) {
  return (
    <dialog
      aria-labelledby="updated"
      ref={(d) => void (d?.open || d?.showModal())}
      onCancel={(e) => e.preventDefault()}
      onClose={(e) => e.currentTarget.showModal()}
      className="panel m-auto w-80 max-w-[calc(100vw-2rem)] p-5 text-center text-white backdrop:bg-black/60"
    >
      <h2 id="updated" className="m-0 text-lg">
        Engine updated
      </h2>
      <p className="mt-2 mb-4 text-sm">{refused ? "Your last pick didn’t go through. Reload, then pick again." : "Reload to keep playing. Your game is saved."}</p>
      <button className="primary w-full px-4 py-2" disabled={!ready} onClick={() => location.reload()}>
        {ready ? "Reload" : "Updating…"}
      </button>
    </dialog>
  );
}

function Table({ game: saved, me, onNewGame, at: opened, pace, earlier, onRefused }: Props & { earlier?: Past; onRefused: () => void }) {
  const seat = saved.seats.findIndex((s) => "player" in s && s.player === me);
  useDevice(saved._id, seat >= 0 ? me : undefined);
  const people = useMemo(() => ({ ...setup(saved), bots: saved.seats.map(() => false as const) }), [saved]);
  // by value, since every update from the server brings new arrays
  const roster = JSON.stringify(saved.seats);
  const { campaign } = saved;
  const who = useMemo(() => {
    const seats: Saved["seats"] = JSON.parse(roster);
    const people = seats.flatMap((x, i) => ("player" in x ? [i] : []));
    const unnamed = (s: number) => (people.length > 1 ? `Player ${people.indexOf(s) + 1}` : "Player");
    return (s: number) =>
      s < 0
        ? HUE_NAMES[allColors(seats)[~s]]
        : s >= seats.length
          ? campaign
            ? CAMPAIGN_NAMES[s - seats.length]
            : VAULTS_NAME
          : ("name" in seats[s] && seats[s].name) || ("bot" in seats[s] ? HUE_NAMES[colorsOf(seats)[s]] : unnamed(s));
  }, [roster, campaign]);
  const bot = (s: number) => ("bot" in saved.seats[s] ? LEVELS[(saved.seats[s] as { bot: Level }).bot].name : null);
  // what each of `log`'s picks says, after the `before` of an earlier engine's
  const tell = (log: number[], before?: Told): Told => {
    const out: Pick[] = before ? before.out.map((p) => ({ ...p, lines: [...p.lines] })) : [];
    const starts = new globalThis.Map(before?.starts);
    const begun = [...(before?.begun ?? [])];
    const at = before ? { ...before.at } : { chapter: 0, hand: 0 };
    const each = (g: Game, d: Decision, choice: Choice, live: Game) => {
      if (g.chapter !== at.chapter) Object.assign(at, { chapter: g.chapter, hand: 0 });
      if (choice.kind === "lead") at.hand++;
      if (seat >= 0 && begins(g, d.seat, begun.at(-1)?.seat)) begun.push({ n: out.length, seat: d.seat, look: look(g, seat) });
      if (!starts.has(chapterOf(g)))
        starts.set(
          chapterOf(g),
          g.players.map((p) => p.power),
        );
      // what follows from each pick: dice, hits, captures, scoring
      // `live` can be an earlier engine's, which lacks what `unpaid` calls
      live.log ??= (line) => {
        const p = out.at(-1);
        if (p && live.battle && /^\d battles /.test(line)) {
          p.roll = tally(out, live);
          line = line.replace(/\{.*/, JSON.stringify(p.roll));
        } else if (p && live.battle && line.startsWith("die ")) p.intercept = live.interception();
        p?.lines.push(line, ...(live === g ? unpaid(g, line).map((x) => `note ${x}`) : []));
      };
      const act = g instanceof Campaign ? g.era : 0;
      out.push({ seat: d.seat, choice, text: (d.seat !== seat && faceDown(g, choice, seat, who)) || describe(g, d.seat, choice, who), lines: [], act, chapter: at.chapter, hand: at.hand });
    };
    const { game: end } = before ? replay(people, log, {}, (g, d, c) => each(g, d, c, g), earlier!.start) : rerun(people, log, earlier, each);
    return { out, starts, at, end, begun };
  };
  // a pick redraws the whole log, and an earlier engine's part of it takes longest and never changes
  const before = useMemo(() => earlier && tell(saved.log.slice(0, earlier.start.n)), [earlier, seat, who]); // eslint-disable-line react-hooks/exhaustive-deps
  const { picks, now, starts, begun } = useMemo(() => {
    const { out, starts, end, begun } = tell(saved.log, before);
    // Fates are chosen secretly and revealed together (21.6.2): others' picks hide until the last one
    for (let i = out.length - 1, k = end instanceof Campaign ? end.picked.filter(Boolean).length : 0; i >= 0 && k > 0; i--)
      if (out[i].choice.kind === "fate") {
        if (out[i].seat !== seat) out[i].text = "Choose a Fate";
        k--;
      }
    // an unchanged pick keeps its object from the last replay, so its log entry doesn't re-render
    const old = previous.get(saved._id) ?? [];
    const kept = out.map((p, i) => (old[i] && same(old[i], p) ? old[i] : p));
    previous.set(saved._id, kept);
    return { picks: kept, now: chapterOf(end), starts, begun };
  }, [people, saved.log, seat, who, saved._id, before]); // eslint-disable-line react-hooks/exhaustive-deps
  // Others' picks show one at a time: `shown` of them so far.
  const [speed] = useState(() => pace ?? stepSpeed());
  const step = STEPS[speed];
  const seen = me && saved._id !== "test" ? `seen ${saved._id}` : null;
  /** The pick to resume from: the last this browser showed, else your last. */
  const resume = () => {
    const kept = seen && localStorage.getItem(seen);
    return Math.min(kept ? Number(kept) : (seen && picks.findLastIndex((p) => p.seat === seat) + 1) || saved.log.length, saved.log.length);
  };
  const [shown, setShown] = useState(resume);
  // where the log's line goes, if there was anything to catch up on
  const [left, setLeft] = useState(shown < saved.log.length ? shown : null);
  // the replay stops at a new chapter's first pick until the player starts it
  const after = (k: number) => (k < picks.length ? keyOf(picks[k]) : now);
  const [started, setStarted] = useState(() => after(shown));
  // an undo goes back before what showed
  if (shown > saved.log.length) setShown(saved.log.length);
  if (started > now) setStarted(now);
  const next = seat < 0 ? -1 : picks.findIndex((p, k) => after(k + 1) > started && after(k + 1) !== keyOf(p) && !between(p)) + 1 || -1;
  const end = next > 0 ? next : saved.log.length;
  const at = step ? Math.min(shown, end) : end;
  // the pick whose state the board shows, from a click in the log
  const [viewed, setViewing] = useState<number | null>(opened ?? null);
  // an undo can take back the pick on view
  const viewing = viewed !== null && picks[viewed] ? viewed : null;
  if (viewing !== viewed) setViewing(null);
  // the last pick that showed by itself: the board before it, and where its card and the map's pieces were
  const [stepped, setStepped] = useState<{
    n: number;
    from: Dealt;
    hand: Record<string, number>;
    before: Game;
    move: Move | null;
    spots: Record<string, number[]>;
    pick: Pick;
    ends: Record<string, DOMRect>;
    pace: number;
    /** How many of `scenes` have shown. */
    scene: number;
  } | null>(null);
  // back from the log, its motion doesn't play again
  if (viewing !== null && stepped) setStepped(null);
  const replayed = useMemo(() => {
    const { boards, ...end } = slowly(people, saved.log.slice(0, at), earlier);
    return { ...end, scenes: steps(boards) };
  }, [people, saved.log, at, earlier]);
  const arrived = stepped?.n === at && viewing === null ? stepped : null;
  /** The board partway through what followed from the last pick. */
  const scene = arrived ? replayed.scenes[arrived.scene] : undefined;
  const { decision, n } = replayed;
  // kept with its decision's number, so a pick never outlives the decision it was for
  const [kept, setKept] = useState<Picking & { n: number }>({ at: null, to: null, n });
  const picking: Picking = kept.n === n ? kept : { at: null, to: null };
  const setPicking = (p: Picking) => setKept({ ...p, n });
  const layout = picking.layouts?.at(-1);
  // your board follows the resources as you move them
  const arranged = layout ? laidOut(replayed.game, seat, layout) : null;
  const scoring = at === next && !scene;
  // the board waits at the pick before a roll until the dice land
  const thrown = at < end && viewing === null && !scene ? dice(picks, at) : [];
  const rolling = thrown.length > 0;
  useEffect(() => void loadDice().catch(() => {}), []);
  // what shows while the tab is hidden isn't seen, and shows again on return
  useEffect(() => {
    if (seen && !document.hidden) localStorage.setItem(seen, String(at));
  }, [seen, at]);
  const returned = useEffectEvent(() => {
    if (!seen || document.hidden) return;
    const k = resume();
    if (k < at) {
      setLeft(k);
      setShown(k);
      setStepped(null);
    }
  });
  useEffect(() => {
    document.addEventListener("visibilitychange", returned);
    return () => document.removeEventListener("visibilitychange", returned);
  }, []);
  // a pick's ships fly while it waits to show, and the board follows as they land
  const calm = useMedia("(prefers-reduced-motion: reduce)");
  const pending = at < end && !scene ? picks[at] : undefined;
  /** Whether pick `k` shows together with the rearrange after it. Yours don't: you rearrange once you've seen what you took. */
  const joined = (k: number) => {
    const [p, q] = [picks[k], picks[k + 1]];
    return k + 1 < end && q.choice.kind === "arrange" && p.seat === q.seat && !p.roll && (p.seat !== seat || saved._id === "test");
  };
  const advance = (p: Pick) => {
    const n = at + (joined(at) ? 2 : 1);
    setStepped(
      calm
        ? null
        : {
            n,
            from: dealt(p, seat),
            hand: handNow(),
            before: arranged ?? replayed.game,
            move: moving(replayed.game, p.seat, p.choice),
            spots: spotsNow(),
            pick: p,
            ends: endsNow(),
            pace: speed === "slow" && (p.seat !== seat || saved._id === "test") ? DRAWN : 1,
            scene: 0,
          },
    );
    setShown(n);
  };
  const stepOn = useEffectEvent(advance);
  const nextScene = useEffectEvent(() => stepped && setStepped({ ...stepped, scene: stepped.scene + 1, spots: spotsNow(), pace: speed === "slow" ? DRAWN : 1 }));
  useEffect(() => {
    if (!scene) return;
    const timeout = setTimeout(nextScene, SCENE[speed]);
    return () => clearTimeout(timeout);
  }, [scene, speed]);
  // a roll already took its time
  const latest = picks.slice(Math.max(0, at - (at > 1 && joined(at - 2) ? 2 : 1)), at);
  const news = speed === "slow" && !(arrived && replayed.scenes.length) ? latest.flatMap((p) => (p.roll ? [] : p.lines)).filter((l) => say(l, who)).length : 0;
  const hold = Math.min(LINES, news * LINE);
  const own = pending?.seat === seat && saved._id !== "test";
  const flight = useMemo((): Flight | null => {
    const move = pending && !calm && moving(replayed.game, pending.seat, pending.choice);
    if (!move) return null;
    const wait = own ? 300 : hold + showFor(pending.choice, speed);
    const duration = Math.min(wait, speed === "slow" ? 1200 : 600);
    return { ...move, duration, delay: wait - duration };
  }, [pending, calm, own, speed, hold]); // eslint-disable-line react-hooks/exhaustive-deps -- a new replay of the same picks mustn't restart it
  useEffect(() => {
    if (!pending || rolling) return;
    const timeout = setTimeout(() => stepOn(pending), flight ? flight.delay + flight.duration : own ? 0 : hold + showFor(pending.choice, speed));
    return () => clearTimeout(timeout);
  }, [pending, flight, at, own, speed, rolling, hold]);
  const [feedback, setFeedback] = useState(false);
  const past = useMemo(() => (viewing === null ? null : rerun(people, saved.log.slice(0, viewing + 1), earlier).game), [people, saved.log, viewing, earlier]);
  const caught = at === saved.log.length && viewing === null && !scene;
  // few seize, so your turn's first options show at once, with seizing one of them
  const [seizing, setSeizing] = useState(-1);
  const unseize = useMemo(() => unseized(replayed.game, replayed.decision), [replayed]);
  const early = caught && decision?.seat === seat && seizing !== n ? unseize : null;
  const game = past ?? early?.game ?? scene ?? replayed.game;
  const cards = useMemo(() => prints(game), [game]);
  const last = viewing !== null ? picks[viewing] : (latest[0] ?? null);
  const decide = useMutation(api.games.decide);
  const drop = useMutation(api.games.drop);
  const redeal = useMutation(api.games.redeal);
  const nudge = useMutation(api.games.nudge);
  const replace = useMutation(api.games.replace);
  const take = useMutation(api.games.take);
  const undo = useMutation(api.games.undo);
  // taking back a turn's first pick takes back not seizing too
  const back = (at === saved.log.length ? undoTo(replayed, seat, setup(saved).bots, saved.undo) : []).filter((k, i, all) => {
    const before = picks[k - 1]?.choice;
    return !(all[i + 1] === k - 1 && before.kind === "seize" && !before.card);
  });
  // a double click, or a pick sent just after a bot's
  const late = (e: unknown) => {
    if (e instanceof ConvexError && e.data === UPDATED) return onRefused();
    if (!(e instanceof ConvexError && ["that decision has been made", "that pick can't be taken back"].includes(e.data))) throw e;
  };
  const undoBack = (to: number) => (setSeizing(-1), undo({ game: saved._id, player: me!, n, to, engine: ENGINE }).catch(late));
  // the dice picked for a battle lie on the map, through the pick, until they roll
  const [laid, setLaid] = useState<{ n: number; at: number; dice: Dice } | null>(null);
  // a turn that ran out of actions, until its player confirms it
  const held = caught ? saved.held : undefined;
  const router = useRouter();
  const confirm = useMutation(api.games.confirm);
  // your own move leaves its box up while it flies
  const mine = ((caught && held === undefined) || (own && flight && viewing === null)) && decision && decision.seat === seat && !scoring ? (early?.decision ?? decision) : null;
  useEffect(() => {
    showing(saved._id);
    return () => showing();
  }, [saved._id]);
  const chooseAll = (picks: number[]) => {
    const [choice, ...then] = early ? [early.pass, ...picks] : picks;
    return decide({ game: saved._id, player: me!, n, choice, then, engine: ENGINE }).catch(late);
  };
  const choose = (i: number) => chooseAll([i]);
  const [open, setOpen] = useState(true);
  const box = useRef<HTMLElement>(null);
  // folds the box to its heading while the mouse is elsewhere
  const [hides] = useStored("hideDecisions");
  const [outside, setOutside] = useState(false);
  useEffect(() => {
    if (!hides) return;
    let wait = 0;
    const over = (e: PointerEvent) => {
      clearTimeout(wait);
      if (e.pointerType !== "mouse" || box.current?.contains(e.target as Node)) setOutside(false);
      else wait = window.setTimeout(() => setOutside(true), 400);
    };
    document.addEventListener("pointerover", over);
    return () => {
      clearTimeout(wait);
      document.removeEventListener("pointerover", over);
    };
  }, [hides]);
  const hidden = hides && outside && !!mine && open;
  useLayoutEffect(() => {
    const el = box.current;
    if (!hidden || !el) return;
    const at = el.scrollTop;
    el.scrollTop = 0;
    return () => void (el.scrollTop = at);
  }, [hidden]);
  const folds = viewing === null && (!!mine || !!scoring || game.over);
  const unpicked = unpick(picking);
  const undoes = viewing === null && (!!unpicked || seizing === n || back.length > 0);
  const takeBack = () => (unpicked ? setPicking(unpicked) : seizing === n ? setSeizing(-1) : setViewing(back[0]));
  const keyed = useRef(false); // whether the keyboard moved the focus: a clicked button turns :focus-visible at the next key
  const press = useEffectEvent((e: KeyboardEvent) => {
    if (e.altKey || e.repeat || feedback || taken(e)) return;
    if ((e.metaKey || e.ctrlKey) && !e.shiftKey && e.key.toLowerCase() === "z") {
      e.preventDefault();
      if (viewing !== null && back.includes(viewing)) (setViewing(null), undoBack(viewing));
      else if (undoes) takeBack();
    } else if (e.metaKey || e.ctrlKey) return;
    else if (e.key === "Escape") {
      if (viewing !== null) setViewing(null);
      else if (unpicked && picking.to === null && !layout) setPicking(unpicked);
      else if (folds) setOpen(!open);
    } else if ((e.key === "Enter" || e.key === " ") && !(keyed.current && document.activeElement !== document.body)) {
      const button = box.current!.querySelector<HTMLButtonElement>("[data-enter]");
      if (!button) return;
      e.preventDefault();
      (document.activeElement as HTMLElement | null)?.blur(); // or Space presses the clicked button on keyup
      button.click();
    }
  });
  useEffect(() => {
    const focused = (e: FocusEvent) => (keyed.current = (e.target as Element).matches(":focus-visible"));
    addEventListener("keydown", press);
    addEventListener("focusin", focused);
    return () => {
      removeEventListener("keydown", press);
      removeEventListener("focusin", focused);
    };
  }, []);
  const pad = ["", "pr-6", "pr-14"][+folds + +undoes];
  const [all, setAll] = useStored("showOutOfPlay");
  const [invert, setInvert] = useStored("invertZoom");
  const [counts, setCounts] = useStored("countShips", true);
  const [planets, setPlanets] = useStored("showPlanets", true);
  const [logFolded] = useStored("foldLog");

  useEffect(() => {
    // /-/test/game's games aren't in Convex
    if (!decision || mine || saved._id === "test") return;
    const timeout = setTimeout(() => nudge({ game: saved._id }), 35e3);
    return () => clearTimeout(timeout);
  }, [decision, mine, nudge, saved._id]);
  const active = useActive(saved.table);
  const awaited = held ?? decision?.seat;
  const gone = saved.seats.flatMap((s, i) => (active && "player" in s && !active.some((p) => p._id === s.player) ? [i] : []));
  const away = awaited !== undefined && gone.includes(awaited);
  const haggling = useHaggling(saved, seat >= 0 ? me : undefined, replayed.game, caught);
  const offered = !!haggling && haggling.from !== seat && haggling.talks.some((t) => t.to === seat && t.lines.at(-1)!.n === haggling.n);

  // a finished game's review, of your seat until you pick another
  const [self] = useState(() => (seat >= 0 ? seat : saved.seats.findIndex((s) => "player" in s && s.player === localStorage.getItem(`player ${saved.table}`))));
  const [place] = useState(() => {
    const player = me ?? (localStorage.getItem(`player ${saved.table}`) as Id<"players"> | null);
    return player && self >= 0 ? { game: saved._id, player, seat: self, names: [], shared: saved.seats.filter((s) => "player" in s).length > 1 } : undefined;
  });
  const [[chat], see] = useChats(place ? [place] : []);
  const closeFeedback = () => (setFeedback(false), chat && place && see(place));
  const [studied, setStudied] = useState(() => Math.max(0, self >= 0 ? self : saved.seats.findIndex((s) => "player" in s)));
  const [asked, setAsked] = useState<number[]>([]);
  const touch = useMedia("(pointer: coarse)");
  const names = saved.seats.map((_, s) => who(s));
  const study = useReview(
    saved._id,
    replayed.game.over && !saved.campaign ? setup(saved) : null,
    saved.log,
    studied,
    names,
    asked.length > 0 ? Infinity : seat < 0 ? 0 : touch ? FEW : Infinity,
    asked.includes(studied) ? Infinity : studied !== seat ? 0 : touch ? FEW : Infinity,
    saved.engines,
    earlier,
  );
  useIdleReview(saved._id, !replayed.game.over && !saved.campaign ? setup(saved) : null, saved.log, seat, names, saved.engines);
  const moment = viewing !== null ? study?.plays.rows.find((r) => r.n === viewing + 1 || (r.n === 0 && viewing === 0)) : undefined;
  const reviewed = useMutation(api.games.reviewed);
  const counted = useRef(false);
  const showMoment = (k: number) => {
    setViewing(Math.max(0, k - 1));
    const player = me ?? (localStorage.getItem(`player ${saved.table}`) as Id<"players"> | null);
    if (!counted.current && player && saved._id !== "test") reviewed({ game: saved._id, player }).catch(() => {});
    counted.current = true;
  };
  // past a finished game, the hand is the reviewed seat's
  const eye = viewing !== null && study ? studied : seat;

  // what's changed since your turn, or during it once it's over
  const turns = begun.filter((b) => b.n < at);
  const yours = turns.findLastIndex((b) => b.seat === seat);
  const since = (held === seat ? turns.slice(yours) : turns.slice(yours + 1)).map((b, i, all) => ({
    seat: b.seat,
    from: b.look,
    to: all[i + 1]?.look ?? look(game, seat),
    lines: picks.slice(b.n, all[i + 1]?.n ?? at).flatMap((p) => p.lines),
  }));
  const recapped = seat >= 0 && !game.over && (
    <Recap lines={recap(since, seat, who, game instanceof Campaign && game.kit)} game={game} who={who} title={held === seat ? undefined : yours < 0 ? "So far" : "Since your turn"} />
  );
  const waiting = held !== undefined ? who(held) : decision ? who(decision.seat) : "…";
  const frame = useRef<HTMLDivElement>(null);
  const [column, spot] = [useRef<HTMLDivElement>(null), useRef<HTMLDivElement>(null)];
  const boards = useSize("leftSize");
  const others = useSize("rightSize");
  const lying = !rolling && laid?.n === at && viewing === null && (mine ? picking.to === null && (picking.at ?? onward(mine)) === laid.at : at < end);
  const stays = useMemo(() => rolling && resting(rerun(people, saved.log.slice(0, at + 1), earlier)), [rolling, people, saved.log, at, earlier]);
  const landed = !rolling && viewing === null && resting(replayed);
  const threw = landed ? picks.findLastIndex((p, k) => k < at && p.lines.some((l) => l.startsWith("die "))) : at;
  /** What the battle under way has rolled so far. */
  const rolled = replayed.game.battle?.rolled ? picks.slice(0, at).findLast((p) => p.roll)?.roll : replayed.game.battle?.roll;
  /** The middle of the map that's in view, above the box. */
  const middle = (): [number, number] => {
    const map = frame.current!.getBoundingClientRect();
    const y = (Math.max(0, map.top) + Math.min(map.bottom, box.current!.getBoundingClientRect().top)) / 2;
    return [map.left + map.width / 2, Math.min(innerHeight - 160, Math.max(160, y))];
  };
  const hand = eye >= 0 && <Hand n={n} seat={eye} cards={game.players[eye].hand} decision={mine} choose={choose} were={arrived?.hand ?? null} />;
  const log = (
    <Log
      game={game}
      picks={picks.slice(0, at)}
      who={who}
      back={back}
      updates={saved.engines.slice(1).map((s) => s.from)}
      viewing={viewing}
      left={left !== null && !picks.slice(left, at).some((p) => p.seat === seat) ? left : null}
      view={(k) => setViewing(k === viewing || (k === at - 1 && !back.includes(k)) ? null : k)}
      onFeedback={place && (() => setFeedback(true))}
      unread={!feedback && !!chat?.unread}
    />
  );
  const result = ended(game, who);
  const seats = {
    game,
    who,
    bot,
    turn: awaited ?? null,
    you: seat,
    gone,
    decision: mine,
    pass: seizing === n ? -1 : (mine?.options.findIndex((c) => c.kind === "seize" && !c.card) ?? -1),
    choose,
    dealt: arrived?.from ?? null,
    pace: arrived?.pace ?? 1,
    aboard: picking.aboard,
    setAboard: (aboard?: Slot) => setPicking({ at: null, to: null, aboard }),
  };
  const table = (
    <div
      className="mx-auto grid max-w-[max(56rem,calc(42rem+150svh))] grid-cols-[minmax(0,1fr)] gap-3 p-2 min-[640px]:grid-cols-[20rem_minmax(0,1fr)] min-[640px]:gap-2 min-[900px]:grid-cols-[minmax(0,1fr)_calc(17.5rem*var(--right))]"
      style={{ ["--accent" as string]: SEATS[seat], ["--left" as string]: boards.size, ["--right" as string]: others.size }}
    >
      {me && (
        <Head>
          <title>{`${game.over ? "Game over" : mine || held === seat ? "Your turn" : `Waiting on ${waiting}`} · ${saved.table} · Arcs`}</title>
        </Head>
      )}
      <Tip kit={game instanceof Campaign && game.kit} />
      <div className="relative flex flex-col gap-3 min-[640px]:max-[900px]:contents min-[900px]:pointer-events-none min-[900px]:gap-2 min-[900px]:sticky min-[900px]:top-2 min-[900px]:grid min-[900px]:h-[calc(100svh-1rem)] min-[900px]:grid-cols-[calc(20rem*var(--left))_minmax(0,1fr)]">
        {/* wider than its grid column: played cards overlap the map. iOS won't scroll a box with pointer-events: none, even from its children */}
        <div
          ref={column}
          className="peer/column relative z-10 flex flex-col gap-2 min-[640px]:w-90 min-[640px]:pointer-events-none min-[640px]:max-[900px]:col-start-1 min-[640px]:max-[900px]:row-start-1 min-[900px]:h-[calc((100svh-1rem)/var(--left))] min-[900px]:origin-top-left min-[900px]:scale-(--left) min-[900px]:overflow-y-auto min-[900px]:pointer-coarse:pointer-events-auto"
        >
          <Seats {...seats} take={seat < 0 && me && !game.over ? (s) => take({ game: saved._id, player: me, seat: s }) : undefined} only={seat >= 0 ? "others" : undefined} />
          <div ref={spot} className={`relative mt-auto min-[640px]:w-70 ${hand ? "-mb-1" : "pt-10 max-[900px]:hidden"}`}>
            {hand && <div className="glass pointer-events-auto min-[640px]:pb-1">{hand}</div>}
          </div>
          {seat >= 0 && <Seats {...seats} game={viewing === null ? (arranged ?? game) : game} only="you" />}
        </div>
        <Sizer spot={spot} column={column} size={boards.size} seat={seat} className="left-[calc(17.5rem*var(--left))]">
          <Steps stacked {...boards.steps} tips={["Smaller boards and hand", "Bigger boards and hand"]} />
        </Sizer>
        {/* on a phone, the map takes a square under the seats, at most most of the screen's height */}
        <div className="relative -mx-2 h-[min(100vw,75svh)] min-[640px]:contents">
          <div
            ref={frame}
            className="min-h-0 max-[640px]:h-full min-[640px]:flex-1 min-[640px]:max-[900px]:sticky min-[640px]:max-[900px]:top-2 min-[640px]:max-[900px]:col-start-2 min-[640px]:max-[900px]:row-span-2 min-[640px]:max-[900px]:row-start-1 min-[640px]:max-[900px]:h-[calc(100svh-1rem)]"
          />
          <Canvas
            width={MAP_SIZE}
            height={MAP_SIZE}
            frame={frame}

            className="pointer-events-auto absolute! inset-0 bg-(--void) min-[640px]:fixed!"
            invert={invert}
            controls={
              <MapMenu all={all} setAll={game.setup.blocked.length > 0 ? setAll : undefined} invert={invert} setInvert={setInvert} counts={counts} setCounts={setCounts} planets={planets} setPlanets={setPlanets} />
            }
          >
            <Map
              game={game}
              all={all}
              counts={counts}
              planets={planets}
              seed={saved.seed}
              seat={seat}
              who={who}
              lit={lit(game, mine, picking)}
              picked={mine || !last ? [picking.at ?? onward(mine), picking.to] : systems(last.choice)}
              onPick={(s) => setPicking(pick(mine, picking, s))}
              flight={viewing === null ? flight : null}
              step={arrived?.move && !arrived.scene ? null : arrived}
            />
            {arrived && (
              <Marks key={`${at} ${arrived.scene}`} before={replayed.scenes[arrived.scene - 1] ?? arrived.before} game={game} move={arrived.scene ? null : arrived.move} spots={arrived.spots} pace={arrived.pace} />
            )}
          </Canvas>
        </div>
      </div>
      {arrived && <Crossings key={at} before={arrived.before} game={game} pick={arrived.pick} ends={arrived.ends} pace={arrived.pace} />}
      {feedback && place && (
        <div className={`panel fixed top-1/2 z-30 ${MIDDLE} -translate-y-1/2 p-4 shadow-2xl`} onKeyDown={(e) => e.key === "Escape" && !e.nativeEvent.isComposing && closeFeedback()}>
          <div className="mb-2 flex items-center justify-between">
            <h2 className="label m-0">Feedback</h2>
            <button className="faint" onClick={closeFeedback} title="Close">
              ✕
            </button>
          </div>
          <p className="m-0 mb-3 text-sm opacity-75">Report a bug or suggest a change.</p>
          <Chat messages={chat?.messages ?? []} place={{ ...place, names, colors: colorsOf(saved.seats) }} pick={viewing ?? saved.log.length - 1} focus />
        </div>
      )}
      {study && (
        <Review
          study={study}
          seat={studied}
          you={self}
          names={names}
          power={replayed.game.players.map((p) => p.power)}
          winner={replayed.game.winner}
          viewing={viewing}
          pick={setStudied}
          start={() => setAsked([...asked, studied])}
          show={showMoment}
        />
      )}
      <section
        ref={box}
        data-decision={scoring ? "chapter" : held === seat ? "held" : mine ? (seizing === n ? `${n} seize` : n) : undefined}
        className={`panel fixed bottom-2 z-20 ${scoring || (game.over && !study) ? "max-h-[calc(100svh-1rem)]" : study ? "max-h-[45svh]" : hidden ? "max-h-[3.4rem]" : "max-h-[70vh]"} ${MIDDLE} ${hidden ? "overflow-hidden" : "overflow-y-auto"} border-2 border-transparent p-4 shadow-2xl ${mine ? (open ? "pt-2.5" : "animate-pulse") : ""}`}
        style={mine || offered ? { borderColor: SEATS[seat] } : undefined}
      >
        <div className={`absolute right-3 z-10 flex gap-1 ${mine && open ? "top-3" : "top-[1.2rem]"}`}>
          {undoes && (
            <button className="faint" onClick={takeBack} title="Take back your last pick">
              <Undo className="block size-4" />
            </button>
          )}
          {folds && (
            <button className="faint" onClick={() => setOpen(!open)} title={open ? "Collapse" : "Expand"}>
              <Chevron className={`block size-4 ${open ? "" : "rotate-180"}`} />
            </button>
          )}
        </div>
        {open && viewing === null && !game.over && !scoring && !mine && game.battle && <Fight game={game} who={who} roll={rolled!} />}
        {viewing !== null ? (
          <>
            <div className={`flex flex-wrap items-center gap-2 ${pad}`}>
              <span className="flex-1 whitespace-nowrap">{moment ? `Chapter ${moment.chapter}` : `After ${who(picks[viewing].seat)}’s pick`}</span>
              {back.includes(viewing) && (
                <button className="quiet px-2 py-0.5 text-sm" onClick={() => (setViewing(null), undoBack(viewing))} title="Take back this pick and everything after it">
                  Undo
                </button>
              )}
              <button className="primary px-2 py-0.5 text-sm" onClick={() => setViewing(null)}>
                {study ? "Back to the end" : "Back to now"}
              </button>
            </div>
            {moment && <Moment row={moment} you={studied === self ? "You" : who(studied)} />}
            {(game.over || after(viewing + 1) !== keyOf(picks[viewing])) && !between(picks[viewing]) && (
              <div className="mt-3">
                <h2 className="label m-0 mb-2">{heading(picks[viewing])}</h2>
                <Scored picks={picks.slice(0, viewing + 1)} starts={starts} game={game} who={who} />
              </div>
            )}
          </>
        ) : !open && folds ? (
          <button
            className={`label m-0 flex min-h-[1.9rem] w-full items-center bg-transparent p-0 text-left ${(mine || held === seat) && !game.over ? "text-accent opacity-100" : "text-inherit"} ${pad}`}
            onClick={() => setOpen(true)}
          >
            {game.over ? "Game over" : scoring ? heading(picks[at - 1]) : held === seat ? "End your turn?" : mine ? (asks(game, who) ?? "Your decision") : `Waiting for ${waiting}`}
          </button>
        ) : game.over ? (
          <>
            <p className="m-0 mb-1 text-lg leading-snug font-semibold">{result ? result[0] : "The game ended"}</p>
            {result && <p className="mt-1 mb-2 text-sm text-pretty opacity-75">{result[1]}</p>}
            <Scored picks={picks} starts={starts} game={game} who={who} />
            <div className="mt-3 flex gap-2">
              {onNewGame && (
                <button className="primary flex-1 py-1.5" onClick={onNewGame}>
                  Start a new game
                </button>
              )}
              <button className="quiet flex-1 py-1.5" onClick={() => router.push("/")}>
                Home
              </button>
            </div>
            {place && (
              <div className="mt-3 border-t border-white/10 pt-3">
                <Rate place={place} pick={saved.log.length - 1} />
              </div>
            )}
          </>
        ) : scoring ? (
          <>
            <h2 className={`label m-0 mb-2 flex min-h-[1.9rem] items-center text-accent opacity-100 ${pad}`}>{heading(picks[at - 1])}</h2>
            <Scored picks={picks.slice(0, at)} starts={starts} game={game} who={who} />
            <button
              className="primary mt-3 w-full py-1.5"
              data-enter
              onClick={() => {
                setStarted(after(at));
                if (held === seat) void confirm({ game: saved._id, player: me! });
              }}
            >
              {act(picks[at - 1]) ? "Continue" : "Start the next chapter"}
            </button>
          </>
        ) : held === seat ? (
          <>
            <h2 className={`label m-0 mb-2 flex min-h-[1.9rem] items-center text-accent opacity-100 ${pad}`}>Out of actions</h2>
            {recapped}
            <button className="primary w-full py-1.5" data-enter onClick={() => confirm({ game: saved._id, player: me! })}>
              End my turn
            </button>
          </>
        ) : mine ? (
          <Prompt
            key={`${n} ${!!early}`}
            game={game}
            seat={seat}
            who={who}
            decision={mine}
            picking={picking}
            setPicking={setPicking}
            choose={choose}
            chooseAll={chooseAll}
            isBot={(s) => bot(s) !== null}
            isGone={(s) => gone.includes(s)}
            haggling={haggling}
            seize={early ? () => (setPicking({ at: null, to: null }), setSeizing(n)) : undefined}
            seizing={seizing === n}
            hints={saved.hints !== false}
            lay={(at, dice) => setLaid({ n, at, dice })}
            battle={game.battle ? <Fight game={game} who={who} roll={rolled!} at={hitting(mine) ? game.battle.rolled : undefined} /> : begins(game, seat, turns.at(-1)?.seat) && recapped}
          />
        ) : (
          <div className={`flex flex-wrap items-center gap-2 ${pad}`}>
            <h2 className="label m-0 flex min-h-[1.9rem] flex-1 animate-pulse items-center">
              {rolling ? "Rolling…" : scene ? "Resolving…" : offered ? `Summit: ${capitalize(who(haggling.from))}’s offer` : `Waiting for ${waiting}`}
            </h2>
            {(at < saved.log.length || scene) && (
              <button className="quiet px-2 py-0.5 text-sm" onClick={() => (setShown(saved.log.length), setStepped(null))}>
                Skip ahead
              </button>
            )}
            {away && me && (
              <button className="quiet px-2 py-0.5 text-sm" onClick={() => (seat >= 0 ? replace : take)({ game: saved._id, player: me, seat: awaited! })}>
                {seat >= 0 ? "Replace with bot" : "Take seat"}
              </button>
            )}
            {recapped}
            {offered && (
              <div className="w-full px-2">
                <Haggle game={game as Campaign} who={who} me={seat} haggling={haggling} isBot={(s) => bot(s) !== null} isGone={(s) => gone.includes(s)} />
              </div>
            )}
          </div>
        )}
        {open && !scoring && (folds || held === seat) && at < saved.log.length && (
          <button className="quiet mt-2 px-2 py-0.5 text-sm" onClick={() => setShown(saved.log.length)}>
            Skip ahead
          </button>
        )}
        {open && saved.idle && seat >= 0 && viewing === null && (
          <div className="mt-3 flex flex-wrap justify-center gap-2">
            {(saved.campaign || saved.leaders) && (
              <button
                className="quiet flex items-center gap-1.5 px-2 py-0.5 text-sm"
                onClick={() => redeal({ game: saved._id, player: me! })}
                title={`Start over with the same settings and new ${saved.campaign ? "Fates" : "leaders"}. Nobody has picked yet, so this game is dropped.`}
              >
                <Undo className="size-3.5 -scale-x-100" />
                Redeal
              </button>
            )}
            <button className="quiet flex items-center gap-1.5 px-2 py-0.5 text-sm" onClick={() => drop({ game: saved._id, player: me! })} title="Go back to the lobby. Nobody has picked yet, so this game is dropped.">
              <Undo className="size-3.5" />
              Change game settings
            </button>
          </div>
        )}
      </section>
      {(rolling || landed || lying) && (
        <Roll
          dice={rolling ? thrown : landed ? dice(picks, threw) : spread(laid!.dice)}
          rolled={rolling || landed ? threw : undefined}
          roll={landed ? rolled : picks[at]?.roll}
          intercept={picks[threw]?.intercept}
          title={rolling && <Named text={`${who(picks[at].seat)}: ${picks[at].text}`} players={game.players.length} who={who} />}
          center={middle}
          stays={stays}
          landed={landed}
          pace={speed === "slow" ? DRAWN : 1}
          onDone={() => advance(picks[at])}
        />
      )}
      <div
        className={`min-[640px]:max-[900px]:relative min-[640px]:max-[900px]:z-10 min-[640px]:max-[900px]:col-start-1 min-[640px]:max-[900px]:row-start-2 min-[640px]:max-[900px]:w-70 min-[900px]:sticky min-[900px]:top-2 min-[900px]:h-[calc(100svh-1rem)] ${logFolded ? "min-[900px]:pointer-events-none" : ""}`}
      >
        <div
          className={`peer/column glass pointer-events-auto flex flex-col gap-3 min-[900px]:w-70 min-[900px]:origin-top-left min-[900px]:scale-(--right) min-[900px]:overflow-y-auto ${logFolded ? "min-[900px]:max-h-[calc((100svh-1rem)/var(--right))]" : "min-[900px]:h-[calc((100svh-1rem)/var(--right))]"}`}
        >
          <Ambitions game={game} you={seat} />
          {game instanceof Campaign && <Empire game={game} who={who} />}
          <Court game={game} decision={mine} choose={choose} were={arrived?.ends ?? null} pace={arrived?.pace ?? 1} />
          {log}
        </div>
        <Sizer spot={spot} column={column} size={boards.size} seat={seat} className="right-full">
          <Steps stacked {...others.steps} tips={["Smaller Court and log", "Bigger Court and log"]} />
        </Sizer>
      </div>
    </div>
  );
  return <Prints value={cards}>{table}</Prints>;
}

type Scoring = { of: ComponentProps<typeof AmbitionIcon>["a"]; gain: number[]; after?: number[] }[];

/** What each ambition, then a campaign's grand ambitions, gave each seat in the last chapter of `picks`. */
function scores(picks: Pick[]): Scoring {
  const last = picks.at(-1)!;
  const grand: number[] = [];
  const out = picks
    .slice(picks.findIndex((p) => keyOf(p) === keyOf(last)))
    .flatMap((p) => p.lines)
    .flatMap((l) => {
      const g = l.match(/^(\d) fulfills (a|both) grand/);
      if (g) grand[+g[1]] = GRAND[last.chapter - 1][g[2] === "both" ? 1 : 0];
      const m = l.match(SCORED);
      return m ? [{ of: m[1] as Scoring[number]["of"], after: m[4].split(" ").map(Number), gain: (m[5] ?? "").split(" ").map(Number) }] : [];
    });
  return grand.length ? [...out, { of: "grand", gain: grand }] : out;
}

/** Act I or II's end after `p`: everyone's Power, what their objectives had left, and their Power once those are paid and the rest is halved. */
function act(p: Pick) {
  const m = p.lines.map((l) => l.match(ACT_ENDS)).find(Boolean);
  if (!m) return null;
  const [power, left, then] = m.slice(1).map((x) => x.split(" ").map(Number));
  return { power, left, then };
}
/** What `p` ended. */
const heading = (p: Pick) => (act(p) ? `${actName(p.act)} ended` : `Chapter ${p.chapter} scored`);

/** The scoring of the chapter `picks` end: a table, or at an Act's end a chart of the Act. */
function Scored({ picks, starts, game, who }: { picks: Pick[]; starts: globalThis.Map<number, number[]>; game: Game; who: (s: number) => string }) {
  const last = picks.at(-1)!;
  const end = act(last);
  const scoring = scores(picks);
  return (
    <>
      {!scoring.length && <p className="m-0 mb-2 text-sm">No ambition scored.</p>}
      {game instanceof Campaign && (end || game.over) ? (
        <Powers
          last={last}
          end={end}
          chapters={[...[...starts].filter(([k]) => Math.floor(k / 100) === last.act && k <= keyOf(last)).map(([, p]) => p), end ? end.power : game.players.map((p) => p.power)]}
          game={game}
          who={who}
        />
      ) : (
        <Scores scoring={scoring} last={last} game={game} who={who} />
      )}
    </>
  );
}

/** `ys` moved at least `gap` apart, in order, between `lo` and `hi`. */
function dodge(ys: number[], gap: number, lo: number, hi: number) {
  const order = ys.map((_, i) => i).sort((a, b) => ys[a] - ys[b]);
  const out = [...ys];
  order.forEach((i, k) => (out[i] = Math.max(ys[i], k ? out[order[k - 1]] + gap : lo)));
  order.reverse().forEach((i, k) => (out[i] = Math.min(out[i], k ? out[order[k - 1]] - gap : hi)));
  return out;
}

/** An Act as a chart: everyone's Power at its start, at each chapter's end, once their objective is paid, then halved for the next Act. Under it, what each objective changed. */
function Powers({ last, end, chapters, game, who }: { last: Pick; end: ReturnType<typeof act>; chapters: number[][]; game: Campaign; who: (s: number) => string }) {
  const of = end ? [...chapters, end.power.map((p, s) => p - end.left[s]), end.then] : chapters;
  const [left, right, top, base] = [12, 256, 14, 92];
  const [lo, hi] = [Math.min(0, ...of.flat()), Math.max(5, ...of.flat())];
  const x = (k: number) => left + (k * (right - left)) / (of.length - 1);
  const y = (v: number) => base - ((v - lo) * (base - top)) / (hi - lo);
  const names = dodge(
    of.at(-1)!.map((v) => y(v)),
    15,
    top,
    base,
  );
  const seats = game.players.map((p) => p.seat).sort((a, b) => of.at(-1)![b] - of.at(-1)![a]);
  return (
    <>
      <svg viewBox={`0 0 352 ${base + 18}`} className="w-full" role="img" aria-label="Everyone's Power through the Act">
        <line x1={left} x2={right} y1={y(0)} y2={y(0)} stroke="white" strokeOpacity={0.3} />
        {of.map((_, k) => (
          <text key={k} x={x(k)} y={base + 14} textAnchor={k ? "middle" : "start"} dx={k ? 0 : -left} className="fill-white/60 text-[10px]">
            {!k ? actName(last.act) : k < chapters.length ? `Ch ${k}` : k === chapters.length ? "Obj" : actName(last.act + 1)}
          </text>
        ))}
        {seats.map((s) => (
          <g key={s} stroke={SEATS[s]} fill={SEATS[s]}>
            <polyline points={of.map((p, k) => `${x(k)},${y(p[s])}`).join(" ")} fill="none" strokeWidth={2} strokeLinejoin="round" />
            {of.map((p, k) => (
              <circle key={k} cx={x(k)} cy={y(p[s])} r={2.5} stroke="none" />
            ))}
          </g>
        ))}
        {of.slice(0, -1).map((p, k) => {
          // negated, so a crowded number moves up, off the points
          const at = dodge(
            p.map((v) => 5 - y(v)),
            11,
            4 - base,
            -8,
          );
          return seats.map((s) => (
            <text key={`${k} ${s}`} x={x(k)} y={-at[s]} textAnchor="middle" fill={SEATS[s]} stroke="#1b1930" strokeWidth={3} paintOrder="stroke" className="text-[10px] font-semibold tabular-nums">
              {p[s]}
            </text>
          ));
        })}
        {seats.map((s) => (
          <foreignObject key={s} x={right + 6} y={names[s] - 9} width={352 - right - 6} height={16}>
            <div className="flex gap-1.5 text-xs leading-tight" style={{ color: SEATS[s] }}>
              <b className="w-4 text-right tabular-nums">{of.at(-1)![s]}</b>
              <span className="min-w-0 truncate">{who(s)}</span>
              {game.over && s === game.winner && "🎉"}
            </div>
          </foreignObject>
        ))}
      </svg>
      {end && (
        <ul className="m-0 my-1 flex list-none flex-col gap-1 p-0 text-xs">
          {seats.map((s) => {
            const objective = last.lines.find((l) => l.startsWith(`${s} `) && / their objective/.test(l));
            return (
              objective && (
                <li key={s}>
                  <Named text={say(objective, who, game.kit)!.replace("their objective", `${FATE_NAMES[game.fate[s]!]}'s objective${end.left[s] ? ` (${end.left[s]} to go)` : ""}`)} players={game.n} who={who} />
                </li>
              )
            );
          })}
        </ul>
      )}
    </>
  );
}

/** A chapter's scoring as a table: each player's Power before, what each ambition gave them, and their Power after. A campaign's names each Fate and how far its objective is. */
function Scores({ scoring, last, game, who }: { scoring: Scoring; last: Pick; game: Game; who: (s: number) => string }) {
  const campaign = game instanceof Campaign ? game : null;
  const gained = (s: number) => scoring.reduce((x, { gain }) => x + (gain[s] ?? 0), 0);
  const first = scoring.find((x) => x.after);
  const before = game.players.map((p) => (first ? first.after![p.seat] - (first.gain[p.seat] ?? 0) : p.power - gained(p.seat)));
  const after = game.players.map((p) => (game.over ? p.power : before[p.seat] + gained(p.seat)));
  const won = (s: number) => +(game.over && s === game.winner);
  const cell = "py-0.5 pl-2 text-right tabular-nums";
  return (
    <>
      <table className="mb-1 w-full border-collapse text-sm">
        <thead>
          <tr className="align-bottom opacity-60">
            <th />
            <th className={`${cell} font-normal`}>From</th>
            {scoring.map(({ of }) => (
              <th key={of} className={`${cell} font-normal`} data-tip={of === "grand" ? "Grand ambitions" : capitalize(of)}>
                <AmbitionIcon a={of} className="pointer-events-none size-4" />
              </th>
            ))}
            <th className={`${cell} font-normal whitespace-nowrap`} data-tip={`Power after chapter ${last.chapter}`}>
              Ch {last.chapter}
            </th>
          </tr>
        </thead>
        <tbody>
          {game.players
            .map((p) => p.seat)
            .sort((a, b) => won(b) - won(a) || after[b] - after[a])
            .map((s) => (
              <tr key={s} className="group">
                <th className="py-0.5 text-left leading-tight font-normal whitespace-nowrap">
                  <div className={LINE_AFTER}>
                    <div>
                      <span className="flex gap-1.5" style={{ color: SEATS[s] }}>
                        <span className="max-w-28 truncate">{who(s)}</span>
                        {won(s) > 0 && "🎉"}
                      </span>
                      {campaign?.fate[s] && (
                        <span className="block text-xs opacity-60">
                          {FATE_NAMES[campaign.fate[s]!]}
                          {togo(campaign, s) && ` · ${togo(campaign, s)}`}
                        </span>
                      )}
                    </div>
                  </div>
                </th>
                {[before[s], ...scoring.map(({ gain }) => gain[s] && `+${gain[s]}`), after[s]].map((x, k, all) => (
                  <td key={k} className="py-0.5 text-right tabular-nums">
                    <div className={`${LINE_BEFORE} ${k && (all[k - 1] || k === 1) ? "before:ml-1" : ""}`}>
                      {(x || k === 0 || k === all.length - 1) && <span className={k === 0 ? "opacity-60" : k === all.length - 1 ? "font-semibold" : ""}>{x}</span>}
                    </div>
                  </td>
                ))}
              </tr>
            ))}
        </tbody>
      </table>
    </>
  );
}

/** How far `seat`'s objective is, or null for an A or B Fate kept into Act III, which has none. */
const togo = (g: Campaign, seat: number) => (g.objective[seat] ? `${g.objective[seat]} to go` : g.era < 3 || dealtIn(g.fate[seat]!) === 3 ? "done" : null);

/** Whether a battle's dice lie on the map as they fell: while they're rerolled, then while their hits land. */
const resting = ({ game: { battle }, decision: d }: { game: Game; decision: Decision | null }) =>
  !!battle && !!d && (d.options.some((c) => c.kind === "reroll" || c.kind === "torpedo" || c.kind === "recast") || (!!battle.rolled && hitting(d)));

/** `text` with each seat's name in its color. */
function Named({ text, players, who }: { text: string; players: number; who: (s: number) => string }) {
  const seats = Array.from({ length: players }, (_, s) => s);
  const names = new RegExp(`(${seats.map((s) => literal(who(s))).join("|")})`);
  return text.split(names).map((run, i) => {
    const s = seats.find((x) => who(x) === run);
    return s === undefined ? (
      <WithIcons key={i} text={run} />
    ) : (
      <span key={i} style={{ color: SEATS[s] }}>
        {run}
      </span>
    );
  });
}

/** What turns changed for you. */
export function Recap({ lines, game, who, title }: { lines: Line[]; game: Game; who: (s: number) => string; title?: string }) {
  if (!lines.length) return null;
  return (
    <div className="mb-2 w-full text-sm" data-recap>
      {title && <div className="mb-1 text-xs opacity-60">{title}</div>}
      {lines.map((l, i) => (
        <div key={i} className="border-l-2 pl-2" style={{ borderColor: l.by === undefined ? "rgb(255 255 255 / 0.3)" : SEATS[l.by] }}>
          {l.ambition && (
            <>
              <AmbitionIcon a={l.ambition} className="size-4" />{" "}
            </>
          )}
          <Named text={l.text} players={game.players.length} who={who} />
          {l.markers && (
            <span className="ml-2 text-xs">
              <Payouts markers={l.markers} n={game.n} />
            </span>
          )}
          {l.counts?.map(({ seat, k, place }) => (
            <span key={seat} className={`ml-2 font-semibold ${UNDERLINES[place]}`} style={{ color: SEATS[seat] }}>
              {k}
            </span>
          ))}
          {l.gains?.map(({ seat, k }) => (
            <span key={seat} className="ml-2 font-semibold" style={{ color: SEATS[seat] }}>
              {k > 0 ? `+${k}` : `−${-k}`}
            </span>
          ))}
          {!!l.ships?.length && (
            <span className="ml-2 inline-flex gap-2 align-[-2px]">
              {l.ships.map(({ seat, fresh, damaged }) => (
                <span key={seat} className="flex gap-1">
                  {fresh > 0 && <Pieces color={tint(game, seat)} k={fresh} kind={shape(game, seat, "ship")} />}
                  {damaged > 0 && (
                    <span className="flex opacity-50" data-tip={`${damaged} damaged`}>
                      <Pieces color={tint(game, seat)} k={damaged} kind={shape(game, seat, "broken")} />
                    </span>
                  )}
                </span>
              ))}
            </span>
          )}
          {l.more && `, ${l.more}`}
        </div>
      ))}
    </div>
  );
}

/** A pick in the log, and what followed it. */
const Entry = memo(function Entry({
  p,
  k,
  bold,
  picked,
  back,
  players,
  who,
  kit,
  hollow,
  view,
}: {
  p: Pick;
  k: number;
  bold: boolean;
  picked: boolean;
  back: boolean;
  players: number;
  who: (s: number) => string;
  kit?: boolean;
  /** Whether the Void is in play. */
  hollow?: boolean;
  view: (k: number) => void;
}) {
  return (
    <li aria-current={picked || undefined} className={`-mx-1 cursor-pointer rounded-sm px-1 hover:bg-white/5 ${bold ? "font-semibold" : "opacity-75"} ${picked ? "bg-white/10" : ""}`} onClick={() => view(k)}>
      {back && <Undo className="float-right mt-1 size-3 opacity-40" aria-label="You can take this pick back" />}
      <span style={{ color: SEATS[p.seat] }}>{who(p.seat)}:</span> <WithIcons text={p.text} color={SEATS[p.seat]} />
      {unsaid(p.choice, p.lines)
        .flatMap((l) => say(l, who, kit, hollow) ?? [])
        .map((l, j) => (
          <div key={j} className="pl-3 text-xs font-normal opacity-75">
            <Named text={l} players={players} who={who} />
          </div>
        ))}
    </li>
  );
});

function Heading({ act, chapter, hand }: { act: number; chapter: number; hand: number }) {
  return (
    <h3 className="label sticky top-0 z-2 m-0 py-1 text-white/45 opacity-100">
      {act > 0 && `${actName(act)} · `}
      {act > 0 && chapter > (act < 3 ? 3 : 4) ? "Intermission" : `Chapter ${chapter}`}
      {hand > 0 && ` · Hand ${hand}`}
    </h3>
  );
}

const LINE_ACROSS = "flex items-center gap-2 py-1 text-xs opacity-60 before:h-px before:flex-1 before:bg-current after:h-px after:flex-1 after:bg-current";

/** Every pick, newest first, under a header for each chapter and hand that sticks while its picks show. The current turn is bold. A line marks where you `left`. New picks leave a scrolled log in place. Clicking a pick shows the game after it. */
function Log({
  game,
  picks,
  who,
  back,
  left,
  updates,
  viewing,
  view,
  onFeedback,
  unread,
}: {
  game: Game;
  picks: Pick[];
  who: (s: number) => string;
  back: number[];
  left: number | null;
  /** The picks a newer engine started at. */
  updates: number[];
  viewing: number | null;
  view: (k: number) => void;
  onFeedback?: () => void;
  unread: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [folded, setFolded] = useStored("foldLog");
  useEffect(() => {
    ref.current?.scrollTo({ top: 0 });
  }, [folded]);
  // Safari has no scroll anchoring
  const height = useRef(0);
  useLayoutEffect(() => {
    const box = ref.current!;
    if (box.scrollTop) box.scrollTop += box.scrollHeight - height.current;
    height.current = box.scrollHeight;
  }, [picks.length, folded]);
  useEffect(() => {
    const box = ref.current!;
    const { top, bottom, height } = box.getBoundingClientRect();
    const entry = box.querySelector("[aria-current]")?.getBoundingClientRect();
    // 36px of sticky headers cover the top
    if (!entry) box.scrollTo({ top: 0 });
    else if (entry.top < top + 36 || entry.bottom > bottom) box.scrollBy({ top: entry.top - top - (height - entry.height) / 2 });
  }, [viewing]);
  // entries only re-render when they change, so they reach the newest `view` through a ref
  const latest = useRef(view);
  useLayoutEffect(() => {
    latest.current = view;
  });
  const pick = useCallback((k: number) => latest.current(k), []);
  const hands: { act: number; chapter: number; hand: number; picks: [Pick, number][] }[] = [];
  picks.forEach((p, i) => {
    const last = hands.at(-1);
    if (last?.act !== p.act || last.chapter !== p.chapter || last.hand !== p.hand) hands.push({ act: p.act, chapter: p.chapter, hand: p.hand, picks: [] });
    hands.at(-1)!.picks.push([p, i]);
  });
  // the turn so far, or just the newest pick outside one, like a draft or an Intermission
  const newest = viewing ?? picks.length - 1;
  const lead = picks.findLastIndex((p, k) => k <= newest && TURN.has(p.choice.kind));
  const first = lead >= 0 && keyOf(picks[lead]) === keyOf(picks[newest]) ? lead : newest;
  const bold = (k: number) => k >= first && k <= newest && picks[k].seat === picks[first].seat;
  return (
    <section className={`flex flex-col ${folded ? "" : "max-h-96 min-h-48 min-[900px]:max-h-none min-[900px]:flex-1"}`}>
      <h2 className="label m-0 mb-1 flex items-center gap-3 opacity-100">
        <button className="flex-1 bg-transparent p-0 text-left text-inherit opacity-75" onClick={() => setFolded(!folded)}>
          Log
        </button>
        <Link href="/" title="Home" className="text-inherit opacity-55 hover:opacity-100">
          {/* Phosphor's house (MIT, github.com/phosphor-icons/core) */}
          <svg viewBox="0 0 256 256" className="block size-4" fill="currentColor">
            <path d="M222.14,105.85l-80-80a20,20,0,0,0-28.28,0l-80,80A19.86,19.86,0,0,0,28,120v96a12,12,0,0,0,12,12h64a12,12,0,0,0,12-12V164h24v52a12,12,0,0,0,12,12h64a12,12,0,0,0,12-12V120A19.86,19.86,0,0,0,222.14,105.85ZM204,204H164V152a12,12,0,0,0-12-12H104a12,12,0,0,0-12,12v52H52V121.65l76-76,76,76Z" />
          </svg>
        </Link>
        <a
          href="https://buriedgiant.visnup.com/arcs"
          target="_blank"
          rel="noopener"
          className="font-sans text-xs font-medium tracking-normal text-inherit normal-case no-underline opacity-55 [font-variant-caps:normal] hover:opacity-100"
        >
          Rules
        </a>
        {onFeedback && (
          <button className={`bg-transparent p-0 font-sans text-xs font-medium tracking-normal text-inherit normal-case [font-variant-caps:normal] hover:opacity-100 ${unread ? "" : "opacity-55"}`} onClick={onFeedback}>
            <Unread on={unread}>Send feedback</Unread>
          </button>
        )}
        <button className="bg-transparent p-0 text-inherit opacity-75" onClick={() => setFolded(!folded)} title={folded ? "Expand" : "Collapse"}>
          <Chevron className={`block size-4 ${folded ? "rotate-180" : ""}`} />
        </button>
      </h2>
      {folded && picks.length > 0 && (
        <div className="text-sm">
          <Heading {...hands.at(-1)!} />
          <ol className="m-0 list-none p-0">
            <Entry
              p={picks.at(-1)!}
              k={picks.length - 1}
              bold={bold(picks.length - 1)}
              picked={false}
              back={back.includes(picks.length - 1)}
              players={game.players.length}
              who={who}
              kit={(game as Partial<Campaign>).kit}
              hollow={!!game.feature?.covered}
              view={pick}
            />
          </ol>
        </div>
      )}
      {/* clipped because Safari shows 1px of the entries above the sticky headers */}
      <div className={`relative min-h-0 flex-1 flex-col [clip-path:inset(1px_0_0)] ${folded ? "hidden" : "flex"}`}>
        {/* hides entries scrolling under the sticky headers. Safari doesn't blur here */}
        <div className="pointer-events-none absolute inset-x-0 top-0 z-1 h-9 bg-linear-to-b from-(--table) from-70% to-transparent" />
        <div ref={ref} className="min-h-0 flex-1 overflow-y-auto text-sm [overflow-anchor:none]">
          {hands.toReversed().map(({ act, chapter, hand, picks: some }) => (
            <div key={`${act}.${chapter}.${hand}`}>
              <Heading act={act} chapter={chapter} hand={hand} />
              <ol className="m-0 flex list-none flex-col gap-0.5 p-0">
                {some.toReversed().map(([p, k]) => (
                  <Fragment key={k}>
                    <Entry
                      p={p}
                      k={k}
                      bold={bold(k)}
                      picked={k === viewing}
                      back={back.includes(k)}
                      players={game.players.length}
                      who={who}
                      kit={(game as Partial<Campaign>).kit}
                      hollow={!!game.feature?.covered}
                      view={pick}
                    />
                    {k === left && <li className={LINE_ACROSS}>You left here</li>}
                    {updates.includes(k) && <li className={LINE_ACROSS}>Engine updated</li>}
                  </Fragment>
                ))}
              </ol>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function Seats({
  game,
  who,
  bot,
  turn,
  you,
  gone,
  decision,
  pass,
  choose,
  dealt,
  pace,
  aboard,
  setAboard,
  take,
  only,
}: {
  game: Game;
  who: (s: number) => string;
  bot: (s: number) => string | null;
  turn: number | null;
  you: number;
  gone: number[];
  decision: Decision | null;
  /** The option that declines to seize, or -1. */
  pass: number;
  choose: (i: number) => void;
  /** Where the card just played came from. */
  dealt: Dealt;
  pace: number;
  /** The slot picked on your Flagship board. */
  aboard?: Slot;
  setAboard: (s?: Slot) => void;
  /** A watcher's way to take a bot's seat. */
  take?: (seat: number) => void;
  /** Just your seat, or everyone else's. */
  only?: "you" | "others";
}) {
  const rotated = you >= 0 ? [...game.players.slice(you + 1), ...game.players.slice(0, you + 1)] : game.players;
  return (
    <div className="grid grid-cols-1 gap-2 min-[900px]:content-start">
      {rotated
        .filter((p) => !only || (p.seat === you) === (only === "you"))
        .map((p) => (
          <div key={p.seat} className="grid min-h-[7.54rem] min-[640px]:min-h-[7.04rem] min-[640px]:grid-cols-[17.5rem_auto] min-[640px]:justify-start min-[640px]:gap-x-1">
            <section className={`seat pointer-events-auto col-start-1 row-start-1 text-sm max-[640px]:pr-20 ${turn === p.seat ? "current" : ""}`} style={{ ["--glow" as string]: SEATS[p.seat] }}>
              <div className="flex items-baseline gap-2">
                <b className="flex min-w-0 items-baseline">
                  <span className="truncate">
                    <span style={{ color: SEATS[p.seat] }}>{who(p.seat)}</span>
                  </span>
                  {[p.seat === you ? "you" : gone.includes(p.seat) && "gone", bot(p.seat)].map(
                    (x) =>
                      x && (
                        <span key={x} className="ml-1 shrink-99999 truncate font-normal opacity-60">
                          {x}
                        </span>
                      ),
                  )}
                  {take && bot(p.seat) && (
                    <button className="quiet ml-2 shrink-0 px-1.5 py-0 text-xs font-normal" onClick={() => take(p.seat)}>
                      Take seat
                    </button>
                  )}
                </b>
                {p.outrage.length > 0 && (
                  <span className="ml-2 shrink-0 text-xs whitespace-nowrap">
                    <span className="opacity-75">Outrage</span>
                    {p.outrage.map((r) => {
                      // Sower of Division: a Partisan's agent on the slot
                      const sower = game instanceof Campaign ? game.sown.find((x) => x.on === p.seat && x.r === r) : undefined;
                      return sower ? (
                        <span
                          key={r}
                          className="ml-1 inline-flex"
                          style={{ boxShadow: `0 2px ${tint(game, sower.seat)}` }}
                          data-tip={`${who(sower.seat)}'s agent, from Sower of Division`}
                          data-card={cardImage({ id: "F625" })}
                        >
                          <Resource r={r} className="inline size-3.5" />
                        </span>
                      ) : (
                        <Resource key={r} r={r} className="ml-1 inline size-3.5 align-[-0.25em]" />
                      );
                    })}
                  </span>
                )}
                {game.initiative === p.seat && <Initiative className="ml-auto size-4 shrink-0 self-center" />}
                <span className={`font-numbers text-lg leading-none ${game.initiative === p.seat ? "" : "ml-auto"}`} title={game instanceof Campaign ? "Power" : `Power, of ${TARGET[game.n]} to win`}>
                  {p.power}
                </span>
              </div>
              {game instanceof Campaign && <Fate game={game} seat={p.seat} />}
              <Slots game={game} seat={p.seat} spend={decision?.seat === p.seat ? spends(decision) : []} choose={choose} />
              {game instanceof Campaign && <FlagshipBoard game={game} seat={p.seat} decision={decision?.seat === p.seat ? decision : null} choose={choose} picked={aboard} setPicked={setAboard} />}
              <div className="font-numbers mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
                <span className="count" data-tip={`${p.hand.length} action cards in hand${p.hand.some((c) => c.mandate) ? ", the Mandate among them" : ""}`}>
                  <CardBack />
                  {p.hand.length}
                  {p.hand.some((c) => c.mandate) && <span style={{ color: SEATS[p.seat] }}>M</span>}
                </span>
                {(["ship", p.leader === "LEAD17" ? "city" : "starport", "agent"] as const).map((kind) => (
                  <span key={kind} className="count" data-end={kind === "agent" ? supplyOf(p.seat) : undefined} data-tip={`${count(p[SUPPLY[kind]], kind)} left in supply`}>
                    {kind === "starport" || kind === "city" ? <Building kind={kind} color={SEATS[p.seat]} className="size-3.5" /> : <Icon name={kind} color={SEATS[p.seat]} field={SEATS[p.seat]} className="size-3.5" />}
                    {p[SUPPLY[kind]]}
                  </span>
                ))}
                <Spoils game={game} seat={p.seat} who={who} />
              </div>
              {(p.leader || p.lore.length > 0 || (game instanceof Campaign && (game.chosen === p.seat || (game.era === 3 && game.fate[p.seat] === "F9")))) && (
                <div className="mt-1 text-xs">
                  {[
                    ...(p.leader ? [p.leader] : []),
                    ...p.lore,
                    ...(game instanceof Campaign && game.era === 3 && game.fate[p.seat] === "F9" && game.pilgrims.length ? ["F908"] : []),
                    ...(game instanceof Campaign && game.chosen === p.seat ? ["F2404"] : []),
                  ].map((id, i) => (
                    <span key={id} className={asleep(game, id) ? "opacity-60" : undefined}>
                      {i > 0 && ", "}
                      {/* Hammer Fragments flips to Breaking Worlds once its holder takes the Planet Hammer */}
                      {id === "F1103" ? (
                        p.lore.includes("F1104") ? (
                          <CourtName name="Breaking Worlds" id="F1103B" />
                        ) : (
                          <CourtName name="Hammer Fragments" id="F1103A" />
                        )
                      ) : COUNCIL_SEATS.includes(id) && (game as Partial<Campaign>).agreed ? (
                        <CourtName name="Policy Agreement" id={`${id}B`} />
                      ) : (
                        <CourtName name={((game as Partial<Campaign>).kit && kitCard(id)?.name) || cardTitle(id)} id={id} />
                      )}
                      {asleep(game, id) && (
                        <span className="ml-1 inline-flex align-[-0.25em]" data-tip={`Asleep until ${capitalize(asleep(game, id)!)} is declared`}>
                          <AmbitionIcon a={asleep(game, id)!} className="size-3.5 opacity-50" />
                        </span>
                      )}
                      {id === "L13" && (p.slots[6] ? <Resource r={p.slots[6]} className="ml-1 inline size-3.5 align-[-0.25em]" /> : <Empty />)}
                      {id === "HE07" && game instanceof Campaign && game.duty && (
                        <span className="ml-1 inline-flex gap-1 align-[-0.3em]" data-tip={`Tucked here: ${game.duty.map((c) => c.name).join(", ") || "none"}`}>
                          {game.duty.length ? <Stock rs={game.duty.map((c) => c.suit!)} /> : <span className="opacity-50">—</span>}
                        </span>
                      )}
                      {id === "F503" && game instanceof Campaign && <Hearth game={game} seat={p.seat} />}
                      {id === "F1103" && p.lore.includes("F1104") && game instanceof Campaign && <Rubble game={game} />}
                      <Kept game={game} id={id} />
                    </span>
                  ))}
                </div>
              )}
              {game.trove && <Artifacts game={game} trove={game.trove} seat={p.seat} you={you} />}
              {p.guild.length > 0 && (
                <div className="mt-1 text-xs opacity-75">
                  {p.guild.map((c, i) => (
                    <span key={`${c.id} ${p.guild.filter((x, k) => k < i && x.id === c.id).length}`} data-end={guildAt(c.id)}>
                      {i > 0 && ", "}
                      <CourtName name={c.name} suitless={c.spy !== undefined} />
                      {c.spy !== undefined && (
                        <span className="ml-1" data-tip={`${who(c.spy)}'s Spy: this card has no suit and can't be discarded`}>
                          <Pieces color={tint(game, c.spy)} k={1} kind="agent" />
                        </span>
                      )}
                      <Kept game={game} id={c.id} />
                      {c.id === "F302" &&
                        game instanceof Campaign &&
                        (game.league.length ? (
                          <span className="ml-1 inline-flex gap-1 align-[-0.3em]" data-tip={`${game.league.length} frozen on Merchant League`}>
                            <Stock rs={game.league} />
                          </span>
                        ) : (
                          <Empty />
                        ))}
                      {cartel(c.id) && (
                        <span className="ml-1 inline-flex gap-1 align-[-0.3em]" data-tip={`The ${cartel(c.id)} supply, kept on ${c.name}: ${game.supply[cartel(c.id)!]}`}>
                          <Stock rs={Array(game.supply[cartel(c.id)!]).fill(cartel(c.id)!)} />
                          {!game.supply[cartel(c.id)!] && <span className="opacity-50">—</span>}
                        </span>
                      )}
                    </span>
                  ))}
                </div>
              )}
            </section>
            <Played game={game} seat={p.seat} who={who} pass={pass} choose={choose} dealt={dealt} pace={pace} />
          </div>
        ))}
    </div>
  );
}

/** Resources grouped by type, each icon with its count, spaced like a seat's trophies. */
function Stock({ rs }: { rs: readonly ResourceType[] }) {
  return RESOURCES.filter((r) => rs.includes(r)).map((r, i) => (
    <span key={r} className={`count whitespace-nowrap ${i ? "ml-1" : ""}`}>
      <Resource r={r} className="inline size-3.5" />
      {rs.filter((x) => x === r).length}
    </span>
  ));
}

const SUPPLY = { ship: "ships", city: "cities", starport: "starports", agent: "agents" } as const;

/** The artifacts `seat` holds with what's on them, and the cards `you` have seen in their hand. Until everyone reveals, only you see yours. */
function Artifacts({ game, trove, seat, you }: { game: Game; trove: Trove; seat: number; you: number }) {
  const own = seat === you && trove.offers[seat]?.artifact;
  const held = trove.artifacts.filter((a) => a.seat === seat);
  const seen = trove.peeks.flatMap((x) => (x.by === you && x.of === seat && you !== seat ? x.cards : []));
  const still = [...new Set(seen)].filter((c) => !game.seen.includes(c)).sort(byHand);
  return (
    <div className="mt-1 text-xs empty:hidden">
      {own && <CourtName name={cardTitle(own)} />}
      {held.map((a, i) => (
        <span key={a.id}>
          {i > 0 && ", "}
          <CourtName name={cardTitle(a.id)} />
          {a.resources.length > 0 && (
            <span className="ml-1 inline-flex gap-1 align-[-0.3em]" data-tip="On Jade Box">
              <Stock rs={a.resources} />
            </span>
          )}
          {a.tucked.length > 0 && (
            <>
              {" ("}
              {a.tucked.map((c, k) => (
                <span key={c.id}>
                  {k > 0 && ", "}
                  <CourtName name={c.name} />
                </span>
              ))}
              )
            </>
          )}
          {a.secret && (a.shown || seat === you) && (
            <span data-tip={a.shown ? "The ambition written down" : "The ambition written down, which only you see"}>
              {" "}
              <AmbitionIcon a={a.secret} className="size-4" />
            </span>
          )}
          {game.markers
            .filter((m) => m.on === a.id || (a.id === "KA07" && game.crowned(m) !== null))
            .map((m, k) => (
              <span key={k} className="opacity-75" data-tip="The ambition marker on it">
                {" "}
                <Payout m={m} n={game.n} />
              </span>
            ))}
        </span>
      ))}
      {still.length > 0 && <div className="opacity-75" data-tip="Cards you've seen in their hand this chapter">{`Seen in hand: ${still.map((c) => `${c.number} ${c.suit}`).join(", ")}`}</div>}
    </div>
  );
}

/** The resource whose supply a Cartel keeps, if `id` is one. */
const cartel = (id: string): ResourceType | undefined => BASE_CARTELS[id] ?? FATE_CARTELS[id];

/** The Golems on Golem Hearth, as their tokens: face up when awake. */
function Hearth({ game, seat }: { game: Campaign; seat: number }) {
  const here = game.golems.filter((g) => g.seat === seat && g.slot === null && g.system === null);
  return here.length ? (
    <span className="ml-1 inline-flex gap-1 align-[-0.3em]">
      {here.map((g, k) => (g.awake ? <Token key={k} cell={3 + g.kind} tip={`The ${GOLEMS[g.kind]} Golem`} /> : <Token key={k} cell={3} back tip="A sleeping Golem" />))}
    </span>
  ) : (
    <Empty />
  );
}

/** The cities and starports on Breaking Worlds, each in its owner's color. */
function Rubble({ game }: { game: Campaign }) {
  return game.rubble.length ? (
    <span className="ml-1 inline-flex gap-1 align-[-0.3em]">
      {game.rubble.map((b, k) => (
        <Building key={k} kind={b.kind} color={tint(game, b.owner)} className="inline size-3.5" />
      ))}
    </span>
  ) : (
    <Empty />
  );
}

/** Marks a card or store with nothing on it. */
const Empty = ({ className = "ml-1" }: { className?: string }) => <span className={`${className} opacity-50`}>—</span>;

/** The resources kept on a Fate's card: the Pirate Hoard, the Well of Empathy, Arsenal Keepers and the Green Vault. */
function Kept({ game, id }: { game: Game; id: string }) {
  if (!(game instanceof Campaign)) return null;
  if (id === "SO03")
    return game.ball?.length ? (
      <span className="font-numbers ml-1 inline-flex gap-1" data-tip={`Action cards tucked here:\n${game.ball.map((c) => (c.event ? "Event" : `${c.number} ${c.suit}`)).join("\n")}`}>
        {game.ball.map((c, i) => (
          <span key={i} className="rounded-xs px-1 text-white" style={{ background: SUIT_COLORS[c.event ? "event" : c.suit] }}>
            {c.event ? "!" : c.number}
          </span>
        ))}
      </span>
    ) : (
      <Empty />
    );
  if (id === "F1612") {
    const ships = game.levy;
    const here = Array.from({ length: game.E + 1 }, (_, o) => [o, ships[o] ?? 0]).filter(([, k]) => k > 0);
    return here.length ? (
      <span className="ml-1 inline-flex gap-2 align-[-0.3em]" data-tip={`Ships on ${cardTitle(id)}`}>
        {here.map(([o, k]) => (
          <Pieces key={o} color={tint(game, o)} k={k} kind={shape(game, o, "ship")} />
        ))}
      </span>
    ) : (
      <Empty />
    );
  }
  if (id === "F1313") {
    const here = game.hunger.flatMap((t, o) => t?.flatMap((k, i) => (k ? [[o, i, k]] : [])) ?? []);
    return here.length ? (
      <span className="ml-1 inline-flex gap-2 align-[-0.3em]" data-tip="Pieces on Blight Hunger, by owner">
        {here.map(([o, i, k]) => (
          <Pieces key={`${o}${i}`} color={tint(game, o)} k={k} kind={shape(game, o, TROPHIES[i])} />
        ))}
      </span>
    ) : (
      <Empty />
    );
  }
  const count = {
    MA03: [game.mind?.length ?? 0, `tucked here: ${game.mind?.map(cardName).join(", ")}`, <CourtBack key="icon" />] as const,
    F1103: game.hammers < 6 && ([game.hammers, "Hammer Fragments on the card", <Token key="icon" cell={12} back />] as const),
    F215: [game.armistices, "Armistices under the card", <CourtBack key="icon" />] as const,
    F908: [game.seeks, "Seek the Portal cards still tucked under the card", <CourtBack key="icon" />] as const,
  }[id];
  if (count)
    return count[0] ? (
      <span className="count ml-1 align-[-0.3em]" data-tip={`${count[0]} ${count[1]}`}>
        {count[2]}
        {count[0]}
      </span>
    ) : (
      <Empty />
    );
  const rs = { F1202: game.hoard, F1403: Array(game.well).fill("psionic"), F1503: Array(game.arsenal).fill("weapon"), RA12: Array(game.sympathy).fill("psionic"), RA13: game.discontent ?? [], F2002: game.vault }[id] as
    ResourceType[] | undefined;
  if (!rs) return null;
  return rs.length ? (
    <span className="ml-1 inline-flex gap-1 align-[-0.3em]">
      <Stock rs={rs} />
    </span>
  ) : (
    <Empty />
  );
}

/** A campaign seat's Fate, its objective's distance from done, and its standing with the Empire. */
function Fate({ game, seat }: { game: Campaign; seat: number }) {
  const fate = game.fate[seat];
  const name = fate && FATE_NAMES[fate];
  // the Pirate and the Caretaker choose at the chapter's end, and the Pirate's would tell where the Haven is
  const met = game.era === 3 && fate && dealtIn(fate) < 3 && fate !== "F12" && fate !== "F5" && game.chapter <= GRAND.length ? game.grand(seat) : null;
  const monopolies = RESOURCES.filter((r, k) => game.monopolies[k] === seat && game.supply[r] > 0);
  return (
    <div className="mt-1 flex flex-wrap items-baseline gap-x-2 text-xs">
      <span className="whitespace-nowrap opacity-75" data-tip={name ? `The ${name}'s Fate card` : undefined} data-card={fate ? fateImage(fate) : undefined}>
        {actName(game.era)}
      </span>
      {name ? (
        <b data-tip={objective(fate, game.era, game.kit)?.replace(/\*/g, "")} data-card={objectiveImage(fate, game.era)} className="tip">
          {name}
        </b>
      ) : (
        <span className="opacity-60">no Fate yet</span>
      )}
      {name && togo(game, seat) && <span className="font-numbers whitespace-nowrap opacity-75">{togo(game, seat)}</span>}
      {met && (
        <span
          className="tip font-numbers whitespace-nowrap opacity-75"
          data-tip={`Grand ambitions, as the board stands. One gives ${GRAND[game.chapter - 1][0]} Power this chapter and both give ${GRAND[game.chapter - 1][1]}.\n${goals(fate!)
            .map((x, k) => `${met[k] ? "✓" : "✗"} ${x}`)
            .join("\n")}`}
        >
          {+met[0] + +met[1]}/2 met
        </span>
      )}
      {monopolies.map((r) => (
        <span key={r} className="inline-flex items-center gap-1 self-center">
          <span className="opacity-75">{capitalize(r)} Monopoly</span>
          <Stock rs={Array(game.supply[r]).fill(r)} />
        </span>
      ))}
      {fate === "F8" && game.faith.length > 0 && (
        <span className="font-numbers whitespace-nowrap" data-tip="The Faithful action card stack">
          <span className="opacity-75">Faithful</span> {game.faith.length}
        </span>
      )}
      {fate === "F9" && game.era === 3 && (
        <span className="count self-center whitespace-nowrap" data-tip={`${game.delivered} Pilgrims on the objective card. Chapter ${game.chapter} needs ${game.chapter + 1}.`}>
          <Token cell={9} back />
          {game.delivered}/{game.chapter + 1}
        </span>
      )}
      {game.partners?.map(
        (s, i) =>
          s === seat && (
            <span
              key={i}
              className="whitespace-nowrap opacity-75"
              data-tip={i ? "Becomes the Socialite's Current Partner in cleanup" : "Their Spotlight tokens count for the Socialite's grand ambitions"}
              data-card={cardImage({ id: "SO12" })}
            >
              {i ? "Future" : "Current"} Partner
            </span>
          ),
      )}
      {game.partners && game.spotlights[seat] > 0 && (
        <span
          className="font-numbers whitespace-nowrap"
          data-tip="Spotlight tokens. One goes to each player who leads. A Rival who isn't the Current Partner scores 2 Power for each."
          data-card={cardImage({ id: "SO13" })}
        >
          <span className="opacity-75">Spotlights</span> {game.spotlights[seat]}
        </span>
      )}
      {game.members[seat] && (
        <span className="whitespace-nowrap opacity-75" data-tip="A Member of the Commonwealth">
          Member
        </span>
      )}
      <span className="ml-auto inline-flex items-center gap-2 self-center whitespace-nowrap">
        {game.first === seat && (
          <span className="inline-flex items-center gap-1" data-tip={game.trust.length ? "The Imperial Trust. Resources kept here are frozen." : "The Imperial Trust, currently empty."}>
            <span className="opacity-75">Trust</span>
            {game.trust.length > 0 ? <Stock rs={game.trust as ResourceType[]} /> : <Empty className="" />}
          </span>
        )}
        <span
          className="opacity-75"
          data-tip={game.first === seat ? "The First Regent" : game.regent[seat] ? "A Regent" : "An Outlaw"}
          data-card={cardImage({ id: !game.regent[seat] ? "AID06B" : game.senior[seat] ? "SENIOR" : game.probate[seat] ? "PROBATE" : "AID06A" })}
          data-caption={game.rebels[seat] ? "Becomes an Outlaw when the round ends" : undefined}
        >
          {game.regent[seat] ? `${game.first === seat ? "1st " : ""}${game.senior[seat] ? "Senior Regent" : game.probate[seat] ? "Regent Probate" : "Regent"}${game.rebels[seat] ? " → Outlaw" : ""}` : "Outlaw"}
        </span>
      </span>
    </div>
  );
}

/** The Council's face, In Session or Decided. The Councilor's Act III replaces it with the Prime Council. */
const councilFace = (g: Campaign, session: boolean) => (g.prime() ? (session ? "CO18" : "CO18B") : session ? "AID01A" : "AID01B");

/** Each Upgrade's color on the printed Flagship board, lightened to read as text. */
const UPGRADE_COLORS = ["#b3b05a", "#cbbfb3", "#7fb6c7", "#e8705c", "#e6a53a", "#d5d5d5"];

/** A Flagship board like the game's: each Upgrade's building with its Armor's above it, or the type of planet it builds at. A slot an option builds or repairs is lit. */
function FlagshipBoard({ game, seat, decision, choose, picked, setPicked }: { game: Campaign; seat: number; decision: Decision | null; choose: (i: number) => void; picked?: Slot; setPicked: (s?: Slot) => void }) {
  const f = game.flagship[seat];
  if (!f) return null;
  const slot = (i: number, armor: boolean) => {
    const p = (armor ? f.armor : f.upgrades)[i];
    const r = (armor ? ARMOR_AT : UPGRADE_AT)[i];
    const [x, y] = [i * 40, armor ? 0 : 24];
    const options = decision ? aboard(decision, { slot: i, armor }) : [];
    const chosen = !!decision && picked?.slot === i && picked.armor === armor;
    const label = `${p ? "Repair" : "Build"} ${UPGRADE_CARDS[i].name}${armor ? " Armor" : ""}`;
    return (
      <>
        <Building kind={p?.kind ?? "city"} color={p ? tint(game, seat) : undefined} x={x + 7} y={y} width={26} height={24} damaged={p?.damaged} />
        {!p && r && <Icon name={r} color="white" x={x + (r === "relic" ? 13.7 : 14.5)} y={y + 9} width={11} height={11} opacity={0.7} />}
        {!p && !r && (
          <text x={x + 20} y={y + 18} textAnchor="middle" className="fill-white/70 text-[7px]">
            Any
          </text>
        )}
        {options.length > 0 && (
          <g role="button" aria-label={label} aria-pressed={chosen} className="cursor-pointer" onClick={() => (options.length === 1 ? choose(options[0].i) : setPicked(chosen ? undefined : { slot: i, armor }))}>
            <path
              d={p?.kind === "starport" ? `M${x + 20} ${y + 22}l-11 -20h22z` : `M${x + 20} ${y + 2}l11 20h-22z`}
              strokeLinejoin="round"
              className={`fill-accent/15 stroke-accent stroke-2 drop-shadow-[0_0_4px_var(--accent)] ${chosen ? "" : "animate-pulse"}`}
            />
            <rect x={x} y={y} width={40} height={24} fill="transparent" />
          </g>
        )}
      </>
    );
  };
  const holds = (p: { kind: string; damaged: boolean } | null, r: string | null) => (p ? `a ${p.damaged ? "damaged " : ""}${p.kind}` : `builds at ${r ? `a ${r}` : "any"} planet`);
  return (
    <svg viewBox="0 0 240 67" className="mx-auto mt-1 w-60 max-w-full" aria-label="Flagship board">
      {UPGRADE_CARDS.map(({ id, name, text }, i) => (
        <g key={name} data-tip={text} data-card={cardImage({ id })} data-caption={`${name}: ${holds(f.upgrades[i], UPGRADE_AT[i])}.\nIts Armor: ${holds(f.armor[i], ARMOR_AT[i])}.`} data-nowrap>
          <rect x={i * 40} width={40} height={67} fill="transparent" />
          {slot(i, true)}
          {slot(i, false)}
          <text textAnchor="middle" fill={UPGRADE_COLORS[i]} className="text-[8px]">
            {name.split(" ").map((word, k) => (
              <tspan key={word} x={i * 40 + 20} y={56 + k * 8}>
                {word}
              </tspan>
            ))}
          </text>
        </g>
      ))}
    </svg>
  );
}

/** Where each city on the player board sits, in columns of slots: the third straddles slots 5 and 6. */
const CITIES = [2, 3, 4.5, 6, 7];

/** A decision's spend options by board slot, where a slot has exactly one. */
function spends(d: Decision) {
  const by = Object.groupBy(
    d.options.flatMap((c, i) => (c.kind === "spend" && c.slot < 6 && !c.empty ? [{ slot: c.slot, i }] : [])),
    (o) => o.slot,
  );
  return Object.values(by).flatMap((os) => (os!.length === 1 ? os! : []));
}

/**
 * A player board like the game's: the 6 resource slots with the keys a raid on each costs, and the
 * cities not yet built over the slots they close. The last two cities add +2 and +3 Power to each
 * ambition won.
 */
function Slots({ game, seat, spend, choose }: { game: Game; seat: number; spend: { slot: number; i: number }[]; choose: (i: number) => void }) {
  const p = game.players[seat];
  const open = game.open(p);
  const col = (c: number) => c * 28;
  return (
    <svg viewBox="0 0 221 40" className="font-numbers mx-auto mt-1 w-60 max-w-full">
      {RAID.slice(0, 6).map((k, i) => (
        <g key={i} className="fill-white opacity-50">
          <title>{`A raid takes this slot for ${k} ${k === 1 ? "key" : "keys"}`}</title>
          {Array.from({ length: k }, (_, j) => (
            <Key key={j} x={col(i) + 12 + (j - (k - 1) / 2) * 4.5} y={5} />
          ))}
        </g>
      ))}
      {["+2", "+3"].map((b, i) => (
        <text key={b} x={col(6 + i) + 12} y={9} textAnchor="middle" className="fill-white text-[9px] opacity-50">
          <title>{`Building this city adds ${b} Power to each ambition won`}</title>
          {b}
        </text>
      ))}
      {p.slots.slice(0, 6).map((r, i) =>
        r ? (
          <g key={i} data-end={resourceAt(seat, i)}>
            {/* the slot's size, for a narrow resource crossing the page */}
            <rect x={col(i) + 2} y={16} width={20} height={20} fill="none" />
            <Resource r={r} x={col(i) + 2} y={16} width={20} height={20} />
            {spend
              .filter((o) => o.slot === i)
              .map((o) => (
                <circle
                  key={o.i}
                  role="button"
                  cx={col(i) + 12}
                  cy={26}
                  r={11.5}
                  className="animate-pulse cursor-pointer fill-accent/15 stroke-accent stroke-2 drop-shadow-[0_0_4px_var(--accent)]"
                  onClick={() => choose(o.i)}
                >
                  <title>{`Spend this ${r}`}</title>
                </circle>
              ))}
          </g>
        ) : (
          <circle key={i} cx={col(i) + 12} cy={26} r={9.5} className={`fill-none ${i < open ? "stroke-white/50" : "stroke-white/10"}`} />
        ),
      )}
      {game instanceof Campaign &&
        game.golems.map(
          (g, k) =>
            g.seat === seat &&
            g.slot !== null &&
            g.slot < 6 && (
              // the token sheet's Golems are cells 3 to 6, their backs on the back sheet
              <svg key={`golem${k}`} x={col(g.slot) + 1} y={15} width={22} height={22} viewBox={`${((g.awake ? 3 + g.kind : 3) % 6) * 137} ${Math.floor((g.awake ? 3 + g.kind : 3) / 6) * 137} 137 137`}>
                <title>{g.awake ? `The ${GOLEMS[g.kind]} Golem, filling this slot` : "A sleeping Golem, filling this slot"}</title>
                <clipPath id={`golem-${seat}-${k}`}>
                  <circle cx={((g.awake ? 3 + g.kind : 3) % 6) * 137 + 68.5} cy={Math.floor((g.awake ? 3 + g.kind : 3) / 6) * 137 + 68.5} r={67.5} />
                </clipPath>
                <image href={`/tokens/${g.awake ? "set" : "set-back"}.webp`} width={822} height={822} clipPath={`url(#golem-${seat}-${k})`} />
              </svg>
            ),
        )}
      {CITIES.map((c, i) => {
        const here = i >= game.uncovered(p);
        return (here || i >= 3) && <Building key={i} kind={p.leader === "LEAD17" ? "starport" : "city"} color={here ? SEATS[seat] : undefined} x={col(c) - 1} y={14} width={26} height={24} />;
      })}
    </svg>
  );
}

const count = (k: number, kind: string) => `${k} ${k === 1 ? kind : kind === "city" ? "cities" : `${kind}s`}`;

/** A seat's captives, Favors and trophies by owner. A row too long for the board ends in an ellipsis, and its tip lists them all. */
function Spoils({ game, seat, who }: { game: Game; seat: number; who: (s: number) => string }) {
  const p = game.players[seat];
  const trophies = p.trophies.flatMap((t, o) => t.map((k, i) => k && <Pieces key={`${o}${i}`} color={tint(game, o)} k={k} kind={shape(game, o, TROPHIES[i])} />)).filter(Boolean);
  const favors = game instanceof Campaign ? game.favors[seat] : [];
  // Banners and Bunkers taken, with their owners: the Hegemon's herald and the Survivalist
  const tokens =
    game instanceof Campaign
      ? (
          [
            [game.spoils[seat], 11, "Banner", game.herald],
            [game.wrecks[seat], 30, "Bunker", game.fate.indexOf("F18")],
          ] as const
        ).filter(([k]) => k)
      : [];
  const cadres = game instanceof Campaign ? game.cadres.flatMap((c, i) => (c.by === seat ? [RESOURCES[i]] : [])) : [];
  const crates = (game instanceof Campaign ? game.cells[seat] : game.trove?.crates?.[seat]) ?? [];
  const hosted = (game instanceof Campaign && game.hosts[seat]) || [];
  if (!game.jails(seat) && !crates.length && !favors.some(Boolean) && !trophies.length && !tokens.length && !cadres.length) return null;
  const tip = (label: string, by: [number, string[]][]) => [label, ...by.filter(([, ks]) => ks.length).map(([o, ks]) => `${who(o)}: ${ks.join(", ")}`)].join("\n");
  const row = "inline-block max-w-full truncate [&>*:not(:first-child)]:ml-2 [&>.count]:align-top";
  return (
    <div className="ml-auto flex max-w-full min-w-0 flex-wrap items-center justify-end gap-x-3">
      {(game.jails(seat) || crates.length > 0) && (
        <span
          className={row}
          data-tip={tip(
            "Captives",
            Array.from({ length: Math.max(p.captives.length, hosted.length) }, (_, o) => [
              o,
              [...(p.captives[o] ? [count(p.captives[o], "agent")] : []), ...(hosted[o] ? [count(hosted[o], "ship")] : []), ...(o === seat ? crates : [])],
            ]),
          )}
        >
          <span className="-mr-1 font-sans text-xs opacity-75">Captives</span>
          {p.captives.map((k, o) => (k ? <Pieces key={o} color={tint(game, o)} k={k} kind="agent" /> : null))}
          {hosted.map((k, o) => (k ? <Pieces key={`ship${o}`} color={tint(game, o)} k={k} kind={shape(game, o, "ship")} /> : null))}
          <Stock rs={crates} />
        </span>
      )}
      {favors.some(Boolean) && (
        <span
          className={row}
          data-tip={tip(
            `Favors: Rivals' agents, returned ${game instanceof Campaign && game.kit ? "at a Summit you called" : "in Call to Order"} to force a deal`,
            favors.map((k, o) => [o, k ? [count(k, "agent")] : []]),
          )}
        >
          <span className="-mr-1 font-sans text-xs opacity-75">Favors</span>
          {favors.map((k, o) => (k ? <Pieces key={o} color={tint(game, o)} k={k} kind="agent" /> : null))}
        </span>
      )}
      {(trophies.length > 0 || tokens.length > 0 || cadres.length > 0) && (
        <span
          className={row}
          data-tip={tip(
            "Trophies",
            p.trophies.map((t, o) => [
              o,
              [
                ...t.flatMap((k, i) => (k ? [shape(game, o, TROPHIES[i]) === "blight" ? `${k} Blight` : count(k, TROPHIES[i])] : [])),
                ...tokens.flatMap(([k, , kind, of]) => (of === o ? [count(k!, kind)] : [])),
                ...(cadres.length && o === game.n + 2 ? [count(cadres.length, "Cadre")] : []),
              ],
            ]),
          )}
        >
          <span className="-mr-1 font-sans text-xs opacity-75">Trophies</span>
          {trophies}
          {tokens.map(([k, cell, kind]) => (
            <span key={kind} className="count">
              <Token cell={cell} />
              {k}
            </span>
          ))}
          {cadres.map((r) => (
            <img key={r} src={`/tokens/cadre-${r}-back.webp`} alt="Cadre" className="inline size-4 rounded-full align-[-0.2em]" />
          ))}
        </span>
      )}
    </div>
  );
}

/** The face-up discard pile by suit, every base suit listed even when it has none. */
const faceup = (cards: CardType[]) => {
  const bySuit: Partial<Record<string, CardType[]>> = Object.groupBy(cards, (c) => (c.event ? "events" : c.mandate ? "mandate" : c.suit));
  return [...new Set([...SUITS, ...Object.keys(bySuit)])]
    .toSorted((a, b) => a.localeCompare(b))
    .map(
      (suit) =>
        `${suit}: ${
          suit === "events" || suit === "mandate"
            ? bySuit[suit]!.length
            : (bySuit[suit] ?? [])
                .toSorted((a, b) => a.number - b.number)
                .map((c) => c.number)
                .join(" ") || "–"
        }`,
    )
    .join("\n");
};

/** The card `seat` played this round, beside its board, or inside its right end on a phone. */
function Played({ game, seat, who, pass, choose, dealt, pace }: { game: Game; seat: number; who: (s: number) => string; pass: number; choose: (i: number) => void; dealt: Dealt; pace: number }) {
  // a seizer's extra face-down card follows its played card
  const [x, ...extra] = game.played.filter((y) => y.seat === seat);
  const face = useRef<HTMLDivElement>(null);
  const arrive = useEffectEvent(() => {
    if (!dealt || !face.current || game.played.at(-1) !== x) return;
    if (dealt === "board") {
      // clipped where it starts, so it comes out from under the board
      face.current.animate({ transform: ["translateX(-50%)", "none"], clipPath: ["inset(0 0 0 50%)", "inset(0)"], opacity: [0, 1] }, { duration: 350 * pace, easing: "ease-out" });
      return;
    }
    const to = face.current.getBoundingClientRect();
    const [dx, dy] = [dealt.x + dealt.width / 2 - to.x - to.width / 2, dealt.y + dealt.height / 2 - to.y - to.height / 2].map((v) => v / sized(face.current!));
    face.current.animate({ transform: [`translate(${dx}px, ${dy}px) scale(${dealt.width / to.width})`, "none"] }, { duration: 350 * pace, easing: "ease-out" });
  });
  const here = !!x;
  useLayoutEffect(() => arrive(), [dealt, here]);
  if (!x) return null;
  const at = game.played.indexOf(x);
  const next = game.seized ?? game.surpass?.[0] ?? game.initiative;
  const under = [
    ...game.unions.filter((u) => u.target === at).map((u) => ({ card: u.card, seat: u.seat, text: `${u.card.name}. ${u.card.text.replace(/\*/g, "")}`, caption: `${who(u.seat)} waiting to take ${cardName(x.card)}` })),
    ...(game instanceof Campaign && game.tucked === seat
      ? [{ card: { id: councilFace(game, false) }, seat, text: `${game.prime() ? "Prime" : "Imperial"} Council Decided`, caption: `Tucked under ${who(seat)}’s card until the round ends` }]
      : []),
    ...(game instanceof Campaign && game.tucked === seat
      ? game.attachments.filter((a) => a.under.kind === "council").map(({ card }) => ({ card, seat, text: `Attached: ${card.name}. ${card.text.replace(/\*/g, "")}`, caption: "Attached to the Imperial Council" }))
      : []),
  ];
  return (
    <div className="pointer-events-auto z-10 col-start-1 row-start-1 w-max self-start justify-self-end max-[640px]:mx-2 max-[640px]:mb-2 min-[640px]:col-start-2">
      <div className="relative mt-6.75">
        {extra.map((_, i) => (
          <div key={i} className="card back absolute top-1 left-2" />
        ))}
        {under.map((u, i) => (
          <img
            key={u.card.id}
            src={cardImage(u.card)}
            alt={u.text}
            className="card absolute left-0 object-cover"
            style={{ top: `${-Math.min(1.4 * (under.length - i), 2 * (1 - i / under.length))}em`, outline: `2px solid ${SEATS[u.seat]}` }}
            data-tip={u.text}
            data-caption={u.caption}
            data-card={cardImage(u.card)}
          />
        ))}
        {seat === next && (
          <span className="absolute -top-4.25 left-1/2 -translate-x-1/2 rounded-full bg-(--table)/70 px-1" data-tip="Takes the initiative next">
            <Initiative color="#aaa" className="size-4" />
          </span>
        )}
        <div ref={face} className="relative">
          {x.up ? <Card card={x.card} seat={seat} declared={!!game.lead && at === 0 && game.leadNumber !== x.card.number} second={game.played.slice(0, at).some((y) => y.card.event)} /> : <div className="card back" />}
          {pass >= 0 && game.played.at(-1)!.seat === seat && (
            <button className="primary absolute bottom-1 left-1/2 -translate-x-1/2 px-2 py-0.5 text-xs whitespace-nowrap shadow-lg" onClick={() => choose(pass)}>
              Don’t seize
            </button>
          )}
          {game.turn?.seat === seat && game.turn.spent.length > 0 && (
            <div className="pointer-events-none absolute inset-y-1 right-0.5 flex flex-col-reverse">
              {game.turn.spent.map((r, i) => (
                <span key={i} className="pointer-events-auto flex min-h-0 items-center" data-end={spentAt(i)} data-tip={`Spent ${r}. It leaves when the Prelude ends.`}>
                  <Resource r={r} className="size-5" />
                </span>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/** The action discard pile's size. Its tip lists the face-up cards, and what a campaign added or scrapped. */
function Discard({ game }: { game: Game }) {
  const total = game.discard.length + game.faceup.length;
  const tip = [
    `${total} action cards in the discard pile`,
    game.split && game.faceup.length > 0 && `${game.faceup.length} face up:\n${faceup(game.faceup)}`,
    game instanceof Campaign && game.joined.length > 0 && `Faithful cards added: ${game.joined.toSorted((a, b) => a - b).join(" ")}`,
    game instanceof Campaign && game.burned.length > 0 && `Scrapped: ${game.burned.map((c) => `${c.suit} ${c.number}`).join(", ")}`,
  ];
  return (
    <span className="count justify-self-end pr-2" data-tip={tip.filter(Boolean).join("\n")} data-nowrap>
      <CardBack />
      {total}
    </span>
  );
}

/** On hover, a row draws a line through its empty space: an ambition's, up to its first count, or a player's in a chapter's scoring. */
const LINE_AFTER = "flex items-center gap-1 after:h-px after:flex-1 group-hover:after:bg-white/30";
const LINE_BEFORE = "flex items-center gap-1 before:h-px before:min-w-1 before:flex-1 group-hover:before:bg-white/30";
/** The line on both sides of what's in the cell, if anything is. */
const LINE_AROUND = `${LINE_AFTER} has-[*]:before:h-px has-[*]:before:w-2 group-hover:has-[*]:before:bg-white/30`;

function Ambitions({ game, you }: { game: Game; you: number }) {
  const chapters = game instanceof Campaign ? (game.era < 3 ? 3 : 4) : 5;
  return (
    <section className="[--font-numbers:var(--font-sans)]">
      <div className="mb-3 grid grid-cols-[1fr_auto_1fr] items-center gap-3 text-sm" aria-label="Supply">
        <h2 className="label m-0">Supply</h2>
        <div className="flex gap-2">
          {RESOURCES.map((r) => (
            <span
              key={r}
              className={`count ${game.supply[r] ? "" : "opacity-40"}`}
              data-end={bankOf(r)}
              data-tip={`${game.supply[r]} ${r} in the supply${r === "psionic" && game instanceof Campaign && game.minted ? `. ${game.minted} flipped ${game.minted === 1 ? "Witness is" : "Witnesses are"} Psionic now, for ${5 - game.boxed.filter((x) => x === "psionic").length + game.minted} in play` : ""}`}
            >
              <Resource r={r} className="size-4" />
              {game.supply[r]}
            </span>
          ))}
        </div>
        <Discard game={game} />
      </div>
      {game instanceof Campaign && (
        <div className="-mt-1 mb-3 flex justify-center gap-2 text-sm">
          {(
            [
              [game.E, game.imperial, "imperial", "Imperial ships"],
              [game.B, game.blight, "blight", "Blight"],
              [game.F, game.freeCities, "city", "Free cities"],
              [game.F, game.freeStarports, "starport", "Free starports"],
            ] as const
          ).map(([o, k, kind, label]) => (
            <span key={label} className={k > 0 ? "" : "opacity-40"} data-tip={`${Math.max(0, k)} ${label} in the supply`}>
              {kind === "imperial" || kind === "blight" ? (
                <Pieces color={tint(game, o)} k={Math.max(0, k)} kind={kind} />
              ) : (
                <span className="count">
                  <Building kind={kind} color={tint(game, o)} className="size-3.5" />
                  {Math.max(0, k)}
                </span>
              )}
            </span>
          ))}
        </div>
      )}
      <div className="mb-2 flex items-baseline gap-3">
        <h2 className="label m-0">Ambitions</h2>
        <span className="text-xs opacity-75" data-tip="The markers left to declare, the next one first">
          {game.markers
            .filter((m) => !m.box && !m.on && (!game.trove || game.crowned(m) === null))
            .sort((a, b) => b.first - a.first)
            .map((m, i) => (
              <span key={i}>
                {i > 0 && " · "}
                <Payout m={m} n={game.n} />
              </span>
            ))}
        </span>
        {game.chapter <= chapters && <span className="label ml-auto whitespace-nowrap">{`Chapter ${game.chapter} of ${chapters}`}</span>}
      </div>
      <table className="-mx-1 w-[calc(100%+0.5rem)] text-sm">
        {AMBITIONS.map((a) => {
          const markers = game.markers.filter((m) => m.box === a);
          const place = markers.length ? game.places(a) : [];
          const alt = game instanceof Campaign ? ALTS.find((x) => x.box === a && game.laws.includes(x.law)) : undefined;
          return (
            <tbody key={a}>
              <tr className={`group ${markers.length || !game.markers.some((m) => m.box) ? "" : "opacity-50"}`}>
                <td className="w-1/3 py-0.5 pl-1 whitespace-nowrap capitalize">
                  <div className={LINE_AFTER}>
                    <span>
                      <AmbitionIcon a={a} className="size-4" /> {a}
                    </span>
                  </div>
                </td>
                <td className={`text-xs whitespace-nowrap ${game instanceof Campaign ? "" : "w-1/2"}`}>
                  <div className={LINE_AROUND}>
                    <Payouts markers={markers} n={game.n} />
                  </div>
                </td>
                {game instanceof Campaign && (
                  <td className="w-1/2">
                    <BoxTokens game={game} a={a} you={you} />
                  </td>
                )}
                {game.trove?.creed && (
                  <td>
                    <div className={`*:opacity-75 ${LINE_AROUND}`}>
                      <Doctrine side={game.trove.creed.ideals[AMBITIONS.indexOf(a)]} />
                    </div>
                  </td>
                )}
                {game.neutral && (
                  <td
                    className="font-numbers whitespace-nowrap"
                    style={{ color: EMPIRE }}
                    data-tip={game.neutral[a] ? `${game instanceof Campaign && game.pledges.length ? "On the box" : "Out of play"}: ${game.neutral[a]} to beat` : undefined}
                  >
                    <div className={LINE_BEFORE}>
                      {game.neutral[a] > 0 && (
                        <span>
                          {(game instanceof Campaign ? game.pledged(a) : removed(game).filter((r) => AMBITION_OF[r] === a)).map((r, i) => (
                            <Resource key={i} r={r} className="inline size-3.5 align-[-0.15em] opacity-75" />
                          ))}{" "}
                          <span className={UNDERLINES[place[game.n]]}>{game.neutral[a]}</span>
                        </span>
                      )}
                    </div>
                  </td>
                )}
                {game.players
                  .toSorted((p, q) => game.count(a, q.seat) - game.count(a, p.seat))
                  .map((p, i) => (
                    <td key={p.seat} className="font-numbers text-right last:pr-3" style={{ color: SEATS[p.seat] }}>
                      <div className={i || game.neutral?.[a] ? "pl-4" : LINE_BEFORE}>{game.count(a, p.seat) > 0 && <span className={UNDERLINES[place[p.seat]]}>{game.count(a, p.seat)}</span>}</div>
                    </td>
                  ))}
              </tr>
              {alt && game instanceof Campaign && <AltRow game={game} you={you} alt={alt} />}
            </tbody>
          );
        })}
      </table>
    </section>
  );
}

/** A Faithful action card in the Court, drawn as it shows in a hand, sized to the Court's cards. */
function Faithful({ id, tip, className = "relative", style }: { id: string; tip: string; className?: string; style?: React.CSSProperties }) {
  return (
    <div data-tip={tip} className={`w-full [container-type:inline-size] [&_.card]:text-[calc(100cqw/4.5)] ${className}`} style={style}>
      <Card card={FAITHFUL[Number(id.slice(5)) - 1]} />
    </div>
  );
}

/** A Court card's image and words, from Campaign Kit One where `game` plays with it and it changes the card. */
function printed(game: Game, card: { id: string; print?: string; name: string; text: string }) {
  const changed = game instanceof Campaign && game.kit ? kitCard(card.id) : undefined;
  const { name, text } = changed ?? card;
  return { image: changed ? kitImage(card.id) : cardImage(card), text: `${faithTitle(card.id) ?? name}. ${text.replace(/\*/g, "")}` };
}

/** The rules booklet's cards by the type printed on them, the Edicts in the order they resolve. The Laws row takes the rest. */
const BOOKLET = {
  Edicts: new Set([
    "F113",
    "F124",
    "F123",
    "F521",
    "F2405",
    "F318",
    "F215",
    "F226",
    "F1509",
    "F1510",
    "F413",
    "F703",
    "F1412",
    "F1703",
    "F1903",
    "F619",
    "F1619",
    "F1805",
    "F821",
    "F827",
    "CO10",
    "HE02",
    "HE03",
    "HE04",
    "HE05",
    "HE06",
    "RA19",
  ]),
  Summits: new Set(["F1212", "F1411", "F1511", "F319", "F414", "F514", "SO03", "SO12"]),
  Laws: new Set<string>(),
};

/** The Guardian's and the Naturalist's ambitions, each declared in place of a base one while its Law is in play. */
const ALTS = [
  { box: "tycoon", as: "edenguard", law: "F2004", name: "Edenguard", what: "Control the most Fuel and Material planets", count: (g: Campaign, s: number) => g.edenguard(s) },
  { box: "empath", as: "blightkin", law: "F2104", name: "Blightkin", what: "Control the most systems with fresh Blight", count: (g: Campaign, s: number) => g.blightkin(s) },
] as const;

/** What `markers` on one ambition pay, added up. */
const Payouts = ({ markers, n }: { markers: Game["markers"]; n: number }) =>
  markers.length > 0 && (
    <span className="opacity-75">
      {markers.map((m, i) => (
        <span key={i}>
          {i > 0 && " + "}
          <Payout m={m} n={n} />
        </span>
      ))}
    </span>
  );

/** An alternate ambition's row, under the ambition it's declared in place of: its markers and each player's count. */
function AltRow({ game, alt, you }: { game: Campaign; alt: (typeof ALTS)[number]; you: number }) {
  const markers = game.markers.filter((m) => m.box === alt.as);
  const counts = game.players.map((p) => alt.count(game, p.seat));
  // places as the alternate ambition scores them: the most is first, the next most second
  const tops = [...new Set(counts.filter(Boolean))].sort((x, y) => y - x);
  const place = (s: number) => (markers.length && counts[s] ? tops.indexOf(counts[s]) + 1 : 0);
  return (
    <tr className={`group ${markers.length || !game.markers.some((m) => m.box) ? "" : "opacity-50"}`}>
      <td className="w-1/3 py-0.5 pl-4 whitespace-nowrap">
        <div className={LINE_AFTER}>
          <span>
            <AmbitionIcon a={alt.as} className="size-4" />{" "}
            <span className="tip" data-tip={`${alt.what}. Declared in place of ${capitalize(alt.box)}.`} data-card={cardImage({ id: alt.law })}>
              {alt.name}
            </span>
          </span>
        </div>
      </td>
      <td className="text-xs whitespace-nowrap">
        <div className={LINE_AROUND}>
          <Payouts markers={markers} n={game.n} />
        </div>
      </td>
      <td>
        <BoxTokens game={game} a={alt.as} you={you} />
      </td>
      {game.neutral && (
        <td>
          <div className={LINE_AFTER} />
        </td>
      )}
      {game.players
        .toSorted((p, q) => counts[q.seat] - counts[p.seat])
        .map((p, i) => (
          <td key={p.seat} className="font-numbers text-right last:pr-3" style={{ color: SEATS[p.seat] }}>
            <div className={i ? "pl-4" : LINE_BEFORE}>{counts[p.seat] > 0 && <span className={UNDERLINES[Math.min(place(p.seat), 3)]}>{counts[p.seat]}</span>}</div>
          </td>
        ))}
    </tr>
  );
}

/** The rules booklet's cards that the engine tracks by what they're about, and not in `laws`. */
function implied(game: Campaign) {
  const faithful = game.fate.includes("F8") || game.joined.length > 0 || [...game.court.map((c) => c.card), ...game.courtDeck, ...game.courtDiscard].some((c) => c.kind === "faithful");
  return [
    ...(game.golems.length ? ["F505", "F506"] : []),
    ...(faithful ? ["F813", "F814"] : []),
    ...(game.doctrine && !game.laws.includes("F827") ? ["F823"] : []),
    ...(game.fate.includes("F16") || game.seats.some(Boolean) ? ["F1609", "F1610"] : []),
  ];
}

/** The Empire in a campaign: the Policies, the one in force with its Govern edict card on hover, and the Laws in the rules booklet. Govern with Authority replaces Govern the Imperial Reach in the Steward's Act III. */
function Empire({ game, who }: { game: Campaign; who: (s: number) => string }) {
  const [now, ...rest] = game.govern;
  const edict = (g: Govern) => cardImage({ id: (game.laws.includes("F124") ? { war: "F124", escalation: "F125", peace: "F126" } : { war: "AID03", peace: "AID04", escalation: "AID05" })[g] });
  return (
    <section className="flex flex-col gap-1 text-sm">
      <h2 className="label m-0 mb-1">
        Empire
        {now && (
          <>
            {" · "}
            <span
              className="tip"
              data-tip={`The Policy in force. Its Demand takes ${now === "war" ? "a Trophy or Captive" : [...DEMAND[now], ...(game.kit && now === "peace" && !game.laws.includes("F124") ? ["weapon"] : [])].join(" or ")}.`}
              data-card={edict(now)}
            >
              {capitalize(now)}
            </span>
            {rest.length > 0 && (
              <span className="opacity-60">
                {" · then "}
                {rest.map((g, k) => (
                  <span key={g}>
                    {k > 0 && ", "}
                    <span className="tip" data-tip={`A Policy the First Regent can change to`} data-card={edict(g)}>
                      {capitalize(g)}
                    </span>
                  </span>
                ))}
              </span>
            )}
          </>
        )}
      </h2>
      {game.kit && (
        <div className="text-xs opacity-75" data-tip="Buried Giant's 2026 print-and-play update to the campaign's cards">
          Campaign Kit One
        </div>
      )}
      {(game.laws.length > 0 || implied(game).length > 0 || game.doctrine || game.jammed || game.regime) && (
        <div className="text-xs">
          {Object.entries(BOOKLET).map(([side, ids]) => {
            const cards =
              side === "Laws"
                ? [...game.laws.filter((id) => !Object.values(BOOKLET).some((x) => x.has(id))), ...implied(game)]
                : [...ids].filter((id) => game.laws.includes(id) || (id === "F821" && game.doctrine && !game.laws.includes("F827")));
            // two-sided cards the engine tracks by state: the Economy by the Magnate's standing, the Doctrine by its side
            const states =
              side !== "Laws"
                ? []
                : [
                    ...(game.laws.includes("F327") && game.fate.indexOf("F3") >= 0
                      ? [game.regent[game.fate.indexOf("F3")] ? <CourtName key="F326" name="Closed Economy" id="F326A" /> : <CourtName key="F326" name="Open Economy" id="F326B" />]
                      : []),
                    ...(game.doctrine ? [game.doctrine === "zeal" ? <CourtName key="F822" name="Doctrine of Zeal" id="F822A" /> : <CourtName key="F822" name="Doctrine of Wisdom" id="F822B" />] : []),
                  ];
            const all = [
              ...(side === "Laws" && game.jammed ? [<CourtName key="SP02" name="Comms Jamming" id="SP02" />] : []),
              ...(side === "Laws" && game.regime ? [<CourtName key="regime" name={kitCard(REGIMES[game.regime])!.name} id={REGIMES[game.regime]} />] : []),
              ...states,
              ...cards.map((id) => (
                <span key={id}>
                  <CourtName name={(game.kit && kitCard(id)?.name) || cardTitle(id)} id={id} />
                  <Kept game={game} id={id} />
                </span>
              )),
            ];
            return (
              all.length > 0 && (
                <div key={side}>
                  <span className="opacity-75">{side} </span>
                  {all.map((c, i) => (
                    <span key={c.key}>
                      {i > 0 && ", "}
                      {c}
                    </span>
                  ))}
                </div>
              )
            );
          })}
        </div>
      )}
      {game.monopolies.length > 0 && (
        <div className="flex items-center gap-1 text-xs">
          <span className="opacity-75">Monopolies</span>
          {RESOURCES.map((r, i) => {
            const holder = game.monopolies[i];
            const gone = game.retired.includes(i);
            const name = `The ${capitalize(r)} Monopoly`;
            // flipped Witnesses add Psionics, and 2 players box some resources
            const total = 5 - game.boxed.filter((x) => x === r).length + (r === "psionic" ? game.minted : 0);
            const takes = `A player with ${Math.floor(total / 2) + 1} of the ${total} ${r} in play takes it.`;
            return (
              <span
                key={r}
                className={`relative inline-flex ${gone ? "opacity-40" : ""}`}
                style={holder !== null ? { boxShadow: `0 2px ${SEATS[holder]}` } : undefined}
                data-tip={gone ? `${name} is scrapped. No one can take it again.` : holder !== null ? `${name} is ${who(holder)}'s. ${takes}` : `${name} is open. ${takes}`}
              >
                <Resource r={r} className="size-3.5" />
                {gone && <span className="absolute top-1/2 -right-0.5 -left-0.5 h-px -rotate-45 bg-white" />}
              </span>
            );
          })}
        </div>
      )}
    </section>
  );
}

function Court({ game, decision, choose, were, pace }: { game: Game; decision: Decision | null; choose: (i: number) => void; were: Record<string, DOMRect> | null; pace: number }) {
  const list = useRef<HTMLUListElement>(null);
  // a card's agents make room for a new seat's, or close up
  useLayoutEffect(() => {
    if (!were) return;
    for (const e of list.current!.querySelectorAll<HTMLElement>("[data-end^=agents]")) {
      const card = e.closest("li")!.querySelector<HTMLElement>("[data-end^=court]")!;
      const [a, from] = [were[endOf(e)], were[endOf(card)]];
      if (!a || !from) continue;
      const [b, to] = [spotOf(e).getBoundingClientRect(), card.getBoundingClientRect()];
      const [dx, dy] = [a.x - from.x - b.x + to.x, a.y - from.bottom - b.y + to.bottom].map((v) => v / sized(e));
      if (Math.hypot(dx, dy) > 1) e.animate({ transform: [`translate(${dx}px, ${dy}px)`, "none"] }, { duration: 350 * pace, easing: "ease-in-out" });
    }
  }, [were, pace]);
  const picks = (decision?.options ?? []).flatMap((c, i) => (c.kind === "influence" || (c.kind === "secure" && c.instead === undefined) ? [{ card: c.card, kind: c.kind, i }] : []));
  const extras = [POLITICS.find((x) => x.id === game.politics), FEATURES.find((x) => x.id === game.feature?.id)];
  const row = game.feature?.row ?? [];
  const top = game.shown ? printed(game, game.courtDeck[0]) : null;
  const cards = game.court.length + (top ? 1 : 0);
  const [discards, setDiscards] = useState(false);
  // this browser's most cards in a row. Until it's picked, 5 cards wrap to 3 and 2, 6 to 3 and 3, 7 to 4 and 3
  const [wrap, setWrap] = useState(() => Number(typeof window !== "undefined" && localStorage.getItem("courtWrap")));
  const most = Math.max(3, cards);
  const columns = wrap ? Math.min(wrap, most) : cards > 4 ? Math.min(4, Math.ceil(cards / 2)) : most;
  const wrapAt = (n: number) => {
    localStorage.setItem("courtWrap", String(n));
    setWrap(n);
  };
  return (
    <section>
      <div className="mb-2 flex items-start justify-between gap-2">
        <h2 className="label m-0">
          Court ·{" "}
          <span className="count font-sans font-normal tracking-normal align-bottom [font-variant-caps:normal]" data-tip={`${game.courtDeck.length} card${game.courtDeck.length === 1 ? "" : "s"} in the Court deck`}>
            <CourtBack />
            {game.courtDeck.length}
          </span>
          {game.courtDiscard.length > 0 && (
            <>
              {" · "}
              <button
                className="bg-transparent p-0 font-sans font-normal tracking-normal text-inherit [font-variant-caps:normal] underline decoration-dotted underline-offset-2"
                aria-expanded={discards}
                onClick={() => setDiscards(!discards)}
              >
                {game.courtDiscard.length} discarded
              </button>
            </>
          )}
          {extras.map(
            (x) =>
              x && (
                <Fragment key={x.id}>
                  {" · "}
                  <CourtName name={x.name} />
                  {x.id === "void" && (
                    <span className="ml-1.5 inline-flex gap-2" data-tip="Ships on The Void">
                      {game.feature!.lost!.map((k, seat) => k > 0 && <Pieces key={seat} color={tint(game, seat)} k={k} kind={shape(game, seat, "ship")} />)}
                    </span>
                  )}
                </Fragment>
              ),
          )}
          {game.trove && <Rules trove={game.trove} />}
        </h2>
        <Steps
          less={columns < most ? () => wrapAt(columns + 1) : undefined}
          more={columns > 2 ? () => wrapAt(columns - 1) : undefined}
          tips={["Smaller Court cards, more in a row", "Bigger Court cards, fewer in a row"]}
        />
      </div>
      {discards && (
        <ul aria-label="Court discard pile" className="m-0 mb-2 flex list-none p-0">
          {game.courtDiscard.map((card, i, all) => {
            const { image, text } = printed(game, card);
            return (
              <li key={i} className="relative w-16 shrink-0 text-[0.6rem] hover:z-10" style={i ? { marginLeft: `min(0.25rem, (100% - ${all.length} * 4rem) / ${all.length - 1})` } : undefined}>
                {image ? <img src={image} alt={text} data-tip={text} data-card={image} className="aspect-[744/1039] w-full rounded-[6%/4.3%]" /> : <span data-tip={text}>{faithTitle(card.id) ?? card.name}</span>}
              </li>
            );
          })}
        </ul>
      )}
      <ul ref={list} className="m-0 grid list-none gap-1 p-0" style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}>
        {game.court.map(({ card, agents }, i) => {
          const face = card.kind === "council" && game instanceof Campaign ? { id: councilFace(game, game.session) } : card;
          const { image, text } = printed(game, { ...card, ...face });
          const peeks = game instanceof Campaign ? Math.max(0, ...game.court.map((c) => game.attachments.filter((a) => a.under === c.card).length)) : 0;
          const attached = game instanceof Campaign ? game.attachments.filter((a) => a.under === card) : [];
          return (
            <li key={i} className="flex min-w-0 flex-col gap-1 text-xs" style={peeks ? { paddingTop: `${1.1 * peeks}em` } : undefined}>
              <div className="relative" data-end={courtAt(card.id)}>
                {/* attached cards peek out above the card they're under, the way a union shows on a played card */}
                {attached.map(({ card: a }, k) => {
                  const { image: src, text } = printed(game, a);
                  const tip = `Attached: ${text}`;
                  const style = { top: `${-1.1 * (k + 1)}em` };
                  return src ? (
                    <img key={k} src={src} alt={tip} data-tip={tip} data-card={src} className="absolute left-0 aspect-[744/1039] w-full rounded-[6%/4.3%] object-cover" style={style} />
                  ) : (
                    <Faithful key={k} id={a.id} tip={tip} className="absolute left-0" style={style} />
                  );
                })}
                {image ? (
                  <img src={image} alt={text} data-tip={text} data-card={image} className="relative aspect-[744/1039] w-full rounded-[6%/4.3%]" />
                ) : card.id.startsWith("FAITH") ? (
                  <Faithful id={card.id} tip={text} />
                ) : (
                  <div className="relative">
                    <div className="flex items-center gap-2">
                      <CourtSuit suit={card.suit} className="-mr-1 size-4 shrink-0" />
                      <b>{card.name}</b>
                    </div>
                    <CardText text={card.text} />
                  </div>
                )}
                <span className="absolute inset-x-1 bottom-1 flex flex-col gap-0.5">
                  {picks
                    .filter((p) => p.card === i)
                    .map((p) => (
                      <button key={p.kind} className="primary px-1 py-0.5 text-xs" onClick={() => choose(p.i)}>
                        {p.kind === "influence" ? "Influence" : "Secure"}
                      </button>
                    ))}
                </span>
              </div>
              {game instanceof Campaign &&
                game.courts
                  .filter((x) => x.card.id === card.id)
                  .map((x) => (
                    <span key={x.fief} className="text-xs opacity-75">
                      Court token, cluster {x.fief + 1}
                    </span>
                  ))}
              <div className="flex min-h-5 flex-wrap items-center justify-center gap-x-2 gap-y-0.5">
                {agents
                  .map((k, seat) => ({ k, seat }))
                  .filter((a) => a.k)
                  .sort((a, b) => b.k - a.k)
                  .map(({ k, seat }) => (
                    <span key={seat} className="flex" data-end={agentsOn(card.id, seat)}>
                      <Pieces color={tint(game, seat)} k={k} kind="agent" leads={agents.every((other, o) => o === seat || other < k)} />
                    </span>
                  ))}
              </div>
            </li>
          );
        })}
        {top && (
          <li className="flex min-w-0 flex-col gap-1 text-center text-xs">
            <img src={top.image} alt={top.text} data-tip={top.text} data-card={top.image} className="aspect-[744/1039] w-full rounded-[6%/4.3%]" />
            <span className="opacity-75">Top of deck</span>
          </li>
        )}
      </ul>
      {row.length > 0 && (
        <p className="m-0 mt-2 text-xs">
          <span className="opacity-75">To unearth: </span>
          {row.map((id, i) => (
            <Fragment key={id}>
              {i > 0 && ", "}
              <CourtName name={cardTitle(id)} />
            </Fragment>
          ))}
        </p>
      )}
    </section>
  );
}

/** Where `e` is, or null when it's off the screen or scrolled out of its column. */
function onScreen(e: Element | null) {
  if (!e) return null;
  const r = e.getBoundingClientRect();
  const [x, y] = [r.x + r.width / 2, r.y + r.height / 2];
  const holds = (b: { left: number; right: number; top: number; bottom: number }) => x >= b.left && x <= b.right && y >= b.top && y <= b.bottom;
  if (!r.width || !holds({ left: 0, top: 0, right: innerWidth, bottom: innerHeight })) return null;
  for (let up = e.parentElement; up && up !== document.body; up = up.parentElement) if (getComputedStyle(up).overflowY !== "visible" && !holds(up.getBoundingClientRect())) return null;
  return r;
}

const endOf = (e: HTMLElement | SVGElement) => e.dataset.end ?? e.dataset.spot!;
/** Agents and the supply show an icon beside a count. */
const counted = (end: string) => /^(agents|supply)/.test(end);
/** What a piece crosses to or from. */
const spotOf = (e: HTMLElement | SVGElement) => (e.dataset.end && counted(e.dataset.end) && e.querySelector("svg")) || e;

/** Every place on the screen that a piece can cross from. */
const endsNow = () =>
  Object.fromEntries(
    [...document.querySelectorAll<HTMLElement | SVGElement>("[data-end], [data-spot^=slot]")].flatMap((e) => {
      const r = onScreen(spotOf(e));
      return r ? [[endOf(e), r]] : [];
    }),
  );

/** The pieces a pick carried across the page. */
function Crossings({ before, game, pick, ends, pace }: { before: Game; game: Game; pick: Pick; ends: Record<string, DOMRect>; pace: number }) {
  const [crossed] = useState(() => crossing(before, game, pick.seat, pick.choice));
  return crossed.map((cross, i) => <Crosses key={i} cross={cross} game={game} ends={ends} pace={pace} />);
}

/** A piece crossing the page, over everything else. Its place stays empty until it lands. */
function Crosses({ cross, game, ends, pace }: { cross: Crossing; game: Game; ends: Record<string, DOMRect>; pace: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const fly = useEffectEvent(() => {
    const from = ends[cross.from];
    const place = [...document.querySelectorAll<HTMLElement | SVGElement>("[data-end]")].find((e) => endOf(e) === cross.to);
    const to = onScreen(place ? spotOf(place) : null);
    if (!from || !to || !ref.current) return;
    const own = ref.current.getBoundingClientRect();
    const at = (r: DOMRect, scale: number) => `translate(${r.x + r.width / 2 - own.width / 2}px, ${r.y + r.height / 2 - own.height / 2}px) scale(${scale})`;
    const card = "card" in cross.piece;
    const fits = (r: DOMRect) => ("agent" in cross.piece ? 1 : Math.min(1, r.width / own.width));
    const timing = { duration: 350 * pace, easing: "ease-in-out" };
    const moves = [ref.current.animate({ transform: [at(from, card ? Math.max(0.3, fits(from)) : fits(from)), at(to, card ? 0.3 : counted(cross.to) ? to.width / own.width : fits(to))], opacity: [1, 1] }, timing)];
    // what's already there only counts one more
    if (!counted(cross.to) || !ends[cross.to]) moves.push(place!.animate({ opacity: [0, 0] }, timing));
    return () => moves.forEach((m) => m.cancel());
  });
  useLayoutEffect(() => fly(), []);
  const { piece } = cross;
  const image = "card" in piece ? printed(game, piece.card).image : undefined;
  return createPortal(
    <div ref={ref} className="pointer-events-none fixed top-0 left-0 z-50 opacity-0" aria-hidden data-crossing>
      {"agent" in piece ? (
        <Icon name="agent" color={SEATS[piece.agent]} field={SEATS[piece.agent]} className="size-6" />
      ) : "resource" in piece ? (
        <Resource r={piece.resource} width={24} height={24} />
      ) : (
        image && <img src={image} alt="" className="w-24 rounded-[6%/4.3%]" />
      )}
    </div>,
    document.body,
  );
}

/** Where a pick's card comes from: its place in your hand, or under another player's board. */
type Dealt = DOMRect | "board" | null;
const dealt = ({ seat, choice }: Pick, you: number): Dealt => {
  const card = played(choice);
  return !card ? null : seat !== you ? "board" : onScreen(document.querySelector(`[data-in-hand="${inHand(card)}"]`));
};

/** How far left each card in your hand is. */
const handNow = () => Object.fromEntries([...document.querySelectorAll<HTMLElement>("[data-in-hand]")].map((e) => [e.dataset.inHand!, e.getBoundingClientRect().x]));

/** A card's name in the hand, with its number to tell two Event cards apart. */
const inHand = (c: CardType) => `${cardName(c)} ${c.number}`;

function Hand({ n, seat, cards, decision, choose, were }: { n: number; seat: number; cards: CardType[]; decision: Decision | null; choose: (i: number) => void; were: Record<string, number> | null }) {
  const row = useRef<HTMLDivElement>(null);
  // the cards left close the gap that a played one leaves
  useLayoutEffect(() => {
    if (!were) return;
    for (const e of row.current!.querySelectorAll<HTMLElement>("[data-in-hand]")) {
      const dx = (were[e.dataset.inHand!] - e.getBoundingClientRect().x) / sized(e);
      if (Math.abs(dx) > 1) e.animate({ transform: [`translateX(${dx}px)`, "none"] }, { duration: 350, easing: "ease-out" });
    }
  }, [were]);
  const sorted = cards.toSorted(byHand);
  const plays = Object.groupBy(
    (decision?.options ?? []).flatMap((c, i) => {
      const card = c.kind === "event" ? c.card : played(c);
      return card ? [{ c, i, name: inHand(card) }] : [];
    }),
    ({ name }) => name,
  );
  const seizing = decision?.options.some((c) => c.kind === "seize" && !c.card) ?? false;
  // kept with its decision's number: remounting on each decision would make the cards' faces flash
  const [opened, setOpened] = useState<{ n: number; name: string } | null>(null);
  const open = opened?.n === n ? opened.name : null;
  return (
    <section aria-label="Your hand">
      <div ref={row} className="flex justify-center">
        {/* each card takes its width and a gap, or less once the row is full, so the next one overlaps it */}
        {sorted.length ? (
          sorted.map((c) => {
            const name = inHand(c);
            const mine = plays[name];
            return (
              <div
                key={`${c.suit}${c.number}`}
                role={mine && !seizing ? "button" : undefined}
                className={`relative min-w-0 shrink-1 grow-0 basis-[4.35rem] transition-transform last:shrink-0 last:basis-auto ${mine && !seizing ? "cursor-pointer hover:-translate-y-1" : ""} ${open === name ? "z-10 -translate-y-2!" : ""}`}
                onClick={() => mine && !seizing && setOpened(open === name ? null : { n, name })}
              >
                <div className="relative w-max" data-in-hand={name}>
                  <Card card={c} seat={seat} />
                  {/* a card's plays sit on it, so choosing one moves nothing else */}
                  {open === name && mine && !seizing && (
                    <OnCard>
                      {mine.map(({ c, i }) => (
                        <button key={i} className="primary px-2 py-0.5 text-xs whitespace-nowrap shadow-lg" onClick={(e) => (e.stopPropagation(), choose(i))}>
                          {c.kind === "event" ? "Play" : how(c)}
                        </button>
                      ))}
                    </OnCard>
                  )}
                  {seizing && mine && (
                    <button className="primary absolute inset-x-1 bottom-1 px-0 py-0.5 text-xs shadow-lg" onClick={() => choose(mine[0].i)}>
                      Seize
                    </button>
                  )}
                </div>
              </div>
            );
          })
        ) : (
          <p className="m-0 text-sm opacity-60">Your hand is empty.</p>
        )}
      </div>
    </section>
  );
}

/** Buttons centered at the bottom of the card they're in, drawn on the body so the right column's scroll doesn't clip them. */
function OnCard({ children }: { children: ReactNode }) {
  const anchor = useRef<HTMLSpanElement>(null);
  const [at, setAt] = useState<{ x: number; y: number; accent: string } | null>(null);
  useEffect(() => {
    // follows the card as it lifts, scrolls and resizes
    let frame = 0;
    const follow = () => {
      const r = anchor.current?.parentElement?.getBoundingClientRect();
      // the portal leaves the board, so it takes the seat's color along
      if (r) setAt((a) => (a?.x === r.left + r.width / 2 && a.y === r.bottom ? a : { x: r.left + r.width / 2, y: r.bottom, accent: getComputedStyle(anchor.current!).getPropertyValue("--accent") }));
      frame = requestAnimationFrame(follow);
    };
    follow();
    return () => cancelAnimationFrame(frame);
  }, []);
  return (
    <span ref={anchor}>
      {at &&
        createPortal(
          <div className="fixed z-30 flex -translate-x-1/2 -translate-y-full flex-col items-center gap-1" style={{ left: at.x, top: at.y - 4, ["--accent" as string]: at.accent }}>
            {children}
          </div>,
          document.body,
        )}
    </span>
  );
}

/** The action cards' back, simplified to read at icon size. */
function CardBack() {
  return (
    <svg viewBox="0 0 12 17" className="h-3.5 w-auto">
      <rect width="12" height="17" rx="1.8" fill="#d9d3c4" />
      <rect x="1" y="1" width="10" height="15" rx="1" fill="#1b1a22" />
      {[
        [5, 4.9],
        [7, 12.1],
      ].map(([x, y]) => (
        <circle key={y} cx={x} cy={y} r="3.2" fill="#3f6e78" stroke="#d9d3c4" strokeWidth="0.8" />
      ))}
      {[2.2, 9.8].map((x) => (
        <circle key={x} cx={x} cy="8.5" r="1" fill="#e0752d" />
      ))}
    </svg>
  );
}

/** The Court cards' back at icon size: two blue planets over an orange one. */
function CourtBack() {
  return (
    <svg viewBox="0 0 12 17" className="h-3.5 w-auto">
      <rect width="12" height="17" rx="1.8" fill="#f1ede3" />
      <svg x="1" y="1" width="10" height="15">
        <rect width="10" height="15" rx="1" fill="#1b1a22" />
        <circle cx="7.6" cy="3" r="3.7" fill="#6fa3ab" />
        <circle cx="1.8" cy="7.2" r="2.9" fill="#4f8490" />
        <circle cx="5.2" cy="15.2" r="5.9" fill="#d2602c" />
      </svg>
    </svg>
  );
}

/** A card's face from `scripts/suits.ts`, over its plain colors while it loads. `bare` leaves out the drawing, where the card's right side is covered. */
const face = (suit: string, bare?: boolean, color = SUIT_COLORS[suit]) => {
  const sides = (left: string) => `linear-gradient(to right, ${left} 1.32em, white 1.32em)`;
  return { color, background: `${bare ? `${sides("transparent")}, ` : ""}url(/suits/${suit}.svg) 0 / 100% 100%, ${sides(color)}` };
};

/** The scalloped "?" on a Faithful card: the Faithful laws say which ambitions it can declare. */
const Seal = () => (
  <svg viewBox="-1 -1 34 34" className="-mb-[0.15em] -ml-[0.1em] size-[1.3em]" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinejoin="round">
    <path d={SCALLOPS} />
    <Icon name="question" color="currentColor" field="none" x={6} y={6} width={20} height={20} stroke="none" />
  </svg>
);
const SCALLOPS = `M${Array.from({ length: 9 }, (_, i) => [16 + 13 * Math.cos((i * Math.PI) / 4), 16 + 13 * Math.sin((i * Math.PI) / 4)].map((v) => v.toFixed(2)).join(" ")).join("A5.6 5.6 0 0 1 ")}Z`;

/** An action card, under the "0 Ambition Declared" tile when `declared`. A `second` Event's text is struck out. A Mandate takes the color of its owner's `seat`. */
export function Card({ card, seat = 0, declared, second }: { card: CardType; seat?: number; declared?: boolean; second?: boolean }) {
  if (card.event)
    return (
      <div
        className="card relative flex overflow-hidden"
        style={face("event")}
        data-tip={`${card.machine ? "The Machine's Event card" : "Event card"}: trigger an event and take actions like the lead card. You can't lead it, copy with it, or seize with it.${card.machine ? " You can't play it if an event or the Council will resolve this round. Playing it seizes the initiative." : ""}`}
      >
        <span className="flex rotate-180 justify-center px-[0.6em] py-[0.6em] text-[0.6em] leading-none font-bold whitespace-nowrap text-white uppercase [writing-mode:vertical-rl]">Event</span>
        <span className={`flex min-w-0 flex-1 flex-col gap-[0.5em] px-[0.4em] py-[0.5em] text-[0.55em] leading-tight text-black ${second ? "line-through" : ""}`}>
          <span>Trigger an event.</span>
          <span>Take actions like the lead card.</span>
        </span>
      </div>
    );
  return (
    // the card paints the suit stripe itself: a child's color over white leaves a white fringe on the card's edges
    <div
      className="card relative flex overflow-hidden"
      style={face(card.suit, declared, card.mandate && `oklch(from ${SEATS[seat]} min(l, 0.6) c h)`)}
      data-tip={`${cardName(card)}: ${ACTIONS[card.suit].join(", ")}${card.machine ? ". Before a Rival's first action from this card, the Machine takes one of these actions." : ""}`}
    >
      <span className="flex rotate-180 justify-center px-[0.6em] py-[0.6em] text-[0.6em] leading-none font-bold whitespace-nowrap text-white uppercase [writing-mode:vertical-rl]">{card.suit}</span>
      <span className={`flex min-w-0 flex-1 flex-col justify-between py-[0.4em] pl-[0.3em] ${declared ? "pr-[0.1em]" : "pr-[0.4em]"}`}>
        <span className="flex flex-col items-center self-start">
          {declared ? (
            <span className="font-display relative text-[2em] leading-none font-bold">
              0<s className="absolute bottom-[0.1em] left-full ml-[0.1em] text-[0.45em] opacity-60">{card.number}</s>
            </span>
          ) : (
            <span className="font-display text-[2em] leading-none font-bold whitespace-nowrap">{card.mandate ? <span className="text-[0.625em]">M</span> : card.number}</span>
          )}
          <span className="relative mt-[0.1em] w-[1.1em]" style={{ height: `${(card.pips - 1) * 0.45 + 0.6}em` }}>
            {Array.from({ length: card.pips }, (_, i) => (
              <Pip key={i} className="absolute size-[0.6em]" style={{ left: `${card.pips === 1 ? 0.25 : (i % 2) * 0.5}em`, top: `${i * 0.45}em` }} />
            ))}
          </span>
        </span>
        {card.faithful ? (
          <Seal />
        ) : card.number === 7 || card.mandate || card.machine ? (
          <Icon name="question" color="#000" field="none" className="size-[1.1em]" />
        ) : (
          card.number > 1 && <AmbitionIcon a={AMBITIONS[card.number - 2]} className="size-[1.1em] text-black" />
        )}
      </span>
      {declared && (
        <span
          className="mt-px mr-px mb-px flex rotate-180 justify-center rounded-[calc(0.8em-1px)] bg-(--table) px-[0.72em] py-[0.4em] text-[0.6em] leading-none whitespace-nowrap text-white [font-variant-caps:small-caps] [writing-mode:vertical-rl]"
          data-tip="0 Ambition Declared: this card counts as a 0"
        >
          Ambition declared
        </span>
      )}
    </div>
  );
}

/** A Court card's text: its **bold** and *italic* runs, a paragraph to a line. */
function CardText({ text }: { text: string }) {
  return (
    <div className="mt-1 text-xs opacity-75">
      {text
        .split(/\n\s*/)
        .filter(Boolean)
        .map((line, i) => (
          <p key={i} className="m-0 mt-1 first:mt-0">
            {line.split(/(\*{2,3}[^*]+\*{2,3}|\*[^*]+\*)/).map((run, j) => (run.startsWith("**") ? <b key={j}>{run.replace(/\*/g, "")}</b> : run.startsWith("*") ? <i key={j}>{run.slice(1, -1)}</i> : run))}
          </p>
        ))}
    </div>
  );
}

/** The arrow on taking a pick back. */
const Undo = (props: SVGProps<SVGSVGElement>) => (
  <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" {...props}>
    <path d="M6 3 3 6l3 3M3 6h6.5a3.5 3.5 0 0 1 0 7H7" />
  </svg>
);

/** A raid key, upright and 7 tall, centered on (x, y). */
const Key = ({ x, y }: { x: number; y: number }) => <KeyIcon x={x - 1.75} y={y - 3.5} width={3.5} height={7} />;

/** The battle under way: who's fighting where, each side's pieces there, and the dice between them once rolled. */
function Fight({ game, who, roll, at }: { game: Game; who: (s: number) => string; roll: Face; at?: Snapshot }) {
  const { attacker, defender, system: s } = game.battle!;
  const p = at ?? pieces(game, s);
  const down = roll.key || roll.building || roll.hit;
  const up = roll.intercept || roll.self;
  const side = (seat: number) => {
    const color = tint(game, seat);
    return (
      <>
        <span className="truncate" style={{ color }}>
          {who(seat)}
        </span>
        <Fighters game={game} seat={seat} pieces={p} className="justify-center" />
      </>
    );
  };
  return (
    <div className="mb-2 flex flex-col gap-1 text-sm">
      <div>
        <span style={{ color: tint(game, attacker) }}>{who(attacker)}</span> attacks <span style={{ color: tint(game, defender) }}>{who(defender)}</span> at {place(s)}
      </div>
      <div className="grid grid-cols-[auto_1fr] items-center gap-x-3 gap-y-1">
        {side(attacker)}
        {(down || up) && (
          <>
            <span className="opacity-75">Rolled</span>
            <div className="flex flex-wrap justify-center gap-x-4 opacity-75">
              {!!down && (
                <span className="flex items-center gap-2">
                  <Tally roll={roll} intercept={0} only={["key", "building", "hit"]} /> ↓
                </span>
              )}
              {!!up && (
                <span className="flex items-center gap-2">
                  ↑ <Tally roll={roll} intercept={game.battle!.rolled?.intercept ?? 0} only={["intercept", "self"]} />
                </span>
              )}
            </div>
          </>
        )}
        {side(defender)}
      </div>
    </div>
  );
}
