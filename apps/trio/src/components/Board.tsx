import { useMutation } from "convex/react";
import type { Infer } from "convex/values";
import { shuffle } from "kit/rng.ts";
import { stepSpeed } from "kit/speed.ts";
import Link from "next/link";
import { type CSSProperties, type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { api } from "../../convex/_generated/api";
import type { Doc, Id } from "../../convex/_generated/dataModel";
import type { bot } from "../../convex/schema";
import { type Choice, Game, LINKS, mulberry32, value } from "../game.ts";
import { replay, setup } from "../replay.ts";
import { serape } from "../serape.ts";
import { muted, setMuted, sounds } from "../sound.ts";
import { Picado } from "./Picado";

export type Level = Infer<typeof bot>;
export const LEVELS: Record<Level, { name: string; title: string }> = {
  easy: { name: "Easy", title: "Medium that remembers only half of what it sees" },
  default: { name: "Medium", title: "Remembers every card revealed, and reveals the card likeliest to finish a trio this turn" },
  hard: { name: "Hard", title: "Medium, checking each reveal by playing the game out on up to 512 deals of the cards it can't see" },
};

/** Each value's color, 1 to 12. */
const COLORS = ["#555", "#e3266f", "#ee7a12", "#139e9c", "#2f6fd0", "#5f9e2a", "#8e44ad", "#d62828", "#c98a00", "#ff4f98", "#0f7f55", "#b5532a", "#1d3f8f"];
/** Each seat's color. */
const SEATS = ["#ffc93c", "#19b3b1", "#ff5f9e", "#7cc242", "#b07ce0", "#f28c28"];

/** Bots' names, a different initial each, dealt out by a game's seed. */
const BOTS = ["Ada", "Biscuit", "Clem", "Dot", "Ezra", "Fig", "Gus", "Hazel", "Iggy", "Juno", "Kit", "Lulu", "Mo", "Nell", "Otto", "Pip", "Rosie", "Sully", "Tilly", "Waldo"];

/** How long each of others' reveals shows before the next, in ms. */
const STEP = 1100;

type Saved = Doc<"games"> & { log: number[]; names: (string | null)[] };
type Hold = "trio" | "miss" | undefined;

export function Board({ game: saved, me, lobby }: { game: Saved; me?: Id<"players">; lobby?: ReactNode }) {
  const seat = saved.seats.findIndex((s) => "player" in s && s.player === me);
  const view = seat < 0 ? 0 : seat;
  const people = useMemo(() => ({ ...setup(saved), bots: saved.seats.map(() => false as const) }), [saved]);
  const dealt = useMemo(() => new Game({ players: people.players, mode: people.mode, rng: mulberry32(people.seed) }), [people]);
  // Playwright turns the pacing off with kit's `step`
  const [pace] = useState(() => (stepSpeed() === "off" ? 0 : 1));
  const [shown, setShown] = useState(saved.log.length);
  const [settled, setSettled] = useState(saved.log.length);
  const all = useMemo(() => replay(people, saved.log).reveals, [people, saved.log]);
  const last = shown > 0 ? all[shown - 1] : undefined;
  const held = !!last && last.result !== "more" && settled < shown;
  const hold: Hold = held ? (last.result as Hold) : undefined;
  const caught = shown === saved.log.length && !held;
  // while a turn's last reveal is held, the game is drawn just before it, with that card turned up
  const { game, decision, n } = useMemo(() => replay(people, saved.log.slice(0, held ? shown - 1 : shown)), [people, saved.log, shown, held]);
  const up = new Set(game.revealed);
  if (held) up.add(game.next(last.choice));
  const turn = held ? last.seat : decision?.seat;
  const over = game.over && !held;

  useEffect(() => {
    if (held) {
      // a turn's end waits for Continue, so you can study where its cards were
      if (pace) return;
      const timeout = setTimeout(() => setSettled(shown));
      return () => clearTimeout(timeout);
    }
    if (shown >= all.length) return;
    const timeout = setTimeout(() => setShown(shown + 1), all[shown].seat === seat ? 0 : STEP * pace);
    return () => clearTimeout(timeout);
  }, [held, shown, all, seat, pace]);

  const bots = useMemo(() => shuffle(BOTS, mulberry32(saved.seed)), [saved.seed]);
  const name = useCallback((s: number) => (s === seat ? "You" : (saved.names[s] ?? ("bot" in saved.seats[s] ? bots[s] : `Player ${s + 1}`))), [saved.names, saved.seats, seat, bots]);
  const whose = (s: number) => (s === seat ? "Your" : `${name(s)}'s`);

  const decide = useMutation(api.games.decide);
  const replaceGone = useMutation(api.games.replaceGone);
  const mine = caught && decision && decision.seat === seat ? decision : null;
  const [busy, setBusy] = useState(-1);
  const index = (c: Choice) => mine?.options.findIndex((o) => o.kind === c.kind && (o.kind === "mid" ? c.kind === "mid" && o.i === c.i : c.kind !== "mid" && o.seat === c.seat)) ?? -1;
  const can = (c: Choice) => busy !== n && index(c) >= 0;
  const choose = (c: Choice) => {
    if (!can(c)) return;
    setBusy(n);
    decide({ game: saved._id, player: me!, n, choice: index(c) });
  };

  useEffect(() => {
    if (!decision || mine) return;
    const timeout = setTimeout(() => replaceGone({ game: saved._id }), 35e3);
    return () => clearTimeout(timeout);
  }, [decision, mine, replaceGone, saved._id]);

  // sounds only for what happens while you watch, not for what was already on the table
  const heard = useRef(shown);
  useEffect(() => {
    if (shown <= heard.current) return;
    heard.current = shown;
    const r = all[shown - 1];
    if (r.result === "trio") sounds.trio();
    else if (r.result === "miss") sounds.miss();
    else if (shown > 1 && all[shown - 2].turn === r.turn) sounds.match();
    else sounds.flip();
  }, [shown, all]);
  const startTurn = !!mine && game.revealed.length === 0;
  const live = useRef(false);
  useEffect(() => {
    if (startTurn && live.current) sounds.turn();
    live.current = true;
  }, [startTurn]);
  const won = over && game.winner !== undefined && game.winner === seat;
  const wasOver = useRef(over);
  useEffect(() => {
    if (over && !wasOver.current && won) sounds.win();
    wasOver.current = over;
  }, [over, won]);

  const [quiet, setQuiet] = useState(muted);
  const others = Array.from({ length: game.players - 1 }, (_, i) => (view + 1 + i) % game.players);
  const seatProps = (s: number) => ({
    game,
    s,
    mine: s === seat,
    name: s === view ? (seat < 0 ? name(s) : "Your hand") : name(s),
    active: turn === s && !over,
    thinking: turn === s && caught && !mine && !over,
    up,
    hold,
    can,
    choose,
    dealt: dealt.hands[s],
  });
  return (
    <div className="board">
      <Picado />
      <header className="topbar">
        <Link href="/" className="brand">
          Trio
        </Link>
        <span className="opacity-70">{game.mode === "simple" ? "Simple: three trios, or the 7s" : "Spicy: two linked trios, or the 7s"}</span>
        <button
          className="quiet ml-auto"
          aria-label={quiet ? "Turn sound on" : "Turn sound off"}
          onClick={() => {
            setMuted(!quiet);
            setQuiet(!quiet);
          }}
        >
          {quiet ? "🔇" : "🔊"}
        </button>
      </header>
      <div className="opponents" style={{ "--slots": dealt.hands[0].length } as CSSProperties}>
        {others.map((s) => (
          <Seat key={s} {...seatProps(s)} />
        ))}
      </div>
      <div className="felt">
        <Middle game={game} slots={dealt.middle} up={up} hold={hold} can={can} choose={choose} />
        <div className="status" data-decision={mine ? n : undefined}>
          <Tray game={game} cards={[...up]} hold={hold} />
          {hold === "trio" ? (
            <p key={`trio${shown}`} className="banner trio">
              Trio of {last!.value}s!
            </p>
          ) : hold === "miss" ? (
            <p key={`miss${shown}`} className="banner miss">
              No match!
            </p>
          ) : over ? (
            <p className="banner">{game.winner === undefined ? "No one won." : `${name(game.winner)} won!`}</p>
          ) : mine ? (
            <p className="banner you">{game.revealed.length ? `Find ${3 - game.revealed.length} more ${value(game.revealed[0])}${game.revealed.length === 1 ? "s" : ""}` : "Your turn!"}</p>
          ) : turn !== undefined ? (
            <p className="banner">{whose(turn)} turn</p>
          ) : (
            <p className="banner" />
          )}
          <div className="below">
            {hold ? (
              <>
                <p className="hint">Remember where they were!</p>
                <button className="primary" autoFocus onClick={() => setSettled(shown)}>
                  Continue
                </button>
              </>
            ) : (
              mine && <p className="hint">{game.revealed.length ? "Keep going: a different number ends your turn." : "Turn up the lowest or highest card of any hand, or a card in the middle."}</p>
            )}
          </div>
        </div>
      </div>
      <Seat {...seatProps(view)} big />
      {over && (
        <End won={won} text={game.winner === undefined ? "No one won." : `${name(game.winner)} won with ${how(game, game.winner)}.`}>
          {lobby}
        </End>
      )}
    </div>
  );
}

/** How `seat` won: the 7s, three trios or two linked ones. */
function how(game: Game, seat: number) {
  const t = game.trios[seat];
  const v = t[t.length - 1];
  if (v === 7) return "the 7 trio";
  if (game.mode === "simple") return `three trios: ${t.join(", ")}`;
  return `the linked ${LINKS[v].find((w) => t.includes(w))} and ${v} trios`;
}

/** A card that turns over when `up` changes. Its value stays out of the page while it's face down. */
function Card({ v, up, mode, size, lit, hold, label, onClick }: { v?: number; up: boolean; mode: string; size: string; lit?: boolean; hold?: Hold; label?: string; onClick?: () => void }) {
  const [face, setFace] = useState(up ? v : undefined);
  if (up && v !== undefined && face !== v) setFace(v);
  const className = `card ${size} ${up ? "up" : ""} ${lit ? "lit" : ""} ${hold ?? ""}`;
  const style = { "--c": COLORS[face ?? 0] } as CSSProperties;
  const inner = (
    <span className="inner" aria-hidden onTransitionEnd={(e) => e.target === e.currentTarget && !up && setFace(undefined)}>
      <span className="face front">
        {face !== undefined && (
          <>
            <span className="corner">{face}</span>
            <span className="num">{face}</span>
            {mode === "spicy" && LINKS[face].length > 0 && (
              <span className="links">
                {LINKS[face].map((w) => (
                  <span key={w}>{w}</span>
                ))}
              </span>
            )}
          </>
        )}
      </span>
      <span className="face back" />
    </span>
  );
  return onClick ? (
    <button className={className} style={style} aria-label={label} onClick={onClick}>
      {inner}
    </button>
  ) : (
    <span className={className} style={style} role="img" aria-label={up && face !== undefined ? String(face) : "Face down"}>
      {inner}
    </span>
  );
}

/** The middle, in a square grid that keeps each card in its place. */
function Middle({ game, slots, up, hold, can, choose }: { game: Game; slots: number[]; up: Set<number>; hold: Hold; can: (c: Choice) => boolean; choose: (c: Choice) => void }) {
  return (
    <div className="middle" style={{ gridTemplateColumns: `repeat(${Math.ceil(Math.sqrt(slots.length))}, auto)` }}>
      {slots.map((id, k) => {
        const i = game.middle.indexOf(id);
        if (i < 0) return <span key={k} className="card md slot" />;
        const c: Choice = { kind: "mid", i };
        const u = up.has(id);
        return <Card key={k} v={u ? value(id) : undefined} up={u} lit={u} hold={u ? hold : undefined} mode={game.mode} size="md" label={`Reveal middle card ${k + 1}`} onClick={can(c) ? () => choose(c) : undefined} />;
      })}
    </div>
  );
}

/** This turn's cards so far, in three slots. */
function Tray({ game, cards, hold }: { game: Game; cards: number[]; hold: Hold }) {
  return (
    <div className={`tray ${hold ?? ""}`}>
      {[0, 1, 2].map((i) => (cards[i] === undefined ? <span key={i} className="card sm slot" /> : <Card key={i} v={value(cards[i])} up mode={game.mode} size="sm" hold={hold} />))}
    </div>
  );
}

function Seat({
  game,
  s,
  mine,
  name,
  active,
  thinking,
  up,
  hold,
  can,
  choose,
  big,
  dealt,
}: {
  game: Game;
  s: number;
  mine: boolean;
  name: string;
  active: boolean;
  thinking: boolean;
  up: Set<number>;
  hold: Hold;
  can: (c: Choice) => boolean;
  choose: (c: Choice) => void;
  big?: boolean;
  dealt: number[];
}) {
  const hand = game.hands[s];
  const low = hand[game.lo[s]];
  const high = hand[hand.length - 1 - game.hi[s]];
  const whose = mine ? "your" : `${name}'s`;
  const mid = (hand.length - 1) / 2;
  return (
    <section className={`seat ${big ? "you" : ""} ${active ? "active" : ""}`} style={{ "--seat": SEATS[s], "--n": hand.length, "--stripes": serape(name) } as CSSProperties}>
      <div className="seat-head">
        <span className="avatar">{mine ? "★" : name[0]?.toUpperCase()}</span>
        <span className="min-w-0 truncate font-semibold">{name}</span>
        {thinking && (
          <span className="dots" aria-label="thinking">
            <i />
            <i />
            <i />
          </span>
        )}
        <span className="trios">
          {game.trios[s].map((v) => (
            <span key={v} className="stack" title={`Trio of ${v}s`}>
              <Card v={v} up mode={game.mode} size="xs" />
            </span>
          ))}
        </span>
      </div>
      <div className="hand">
        {/* others' hands keep every card in its dealt slot, so they don't shift as cards leave for trios */}
        {(big ? hand : dealt).map((id, i) => {
          if (game.where[id] !== s) return <span key={id} className="card sm slot" />;
          const u = up.has(id);
          const c: Choice | undefined = id === low ? { kind: "low", seat: s } : id === high ? { kind: "high", seat: s } : undefined;
          const card = (
            <Card
              key={id}
              v={mine || u ? value(id) : undefined}
              up={mine || u}
              lit={u}
              hold={u ? hold : undefined}
              mode={game.mode}
              size={big ? "lg" : "sm"}
              label={c && `Reveal ${whose} ${c.kind === "low" ? "lowest" : "highest"}`}
              onClick={c && can(c) ? () => choose(c) : undefined}
            />
          );
          return big ? (
            <span key={id} className="fan" style={{ transform: `rotate(${(i - mid) * 2.5}deg) translateY(${Math.abs(i - mid) ** 2 * 0.8}px)` }}>
              {card}
            </span>
          ) : (
            card
          );
        })}
        {hand.length === 0 && <span className="text-sm opacity-60">No cards left</span>}
      </div>
    </section>
  );
}

function End({ won, text, children }: { won: boolean; text: string; children?: ReactNode }) {
  const confetti = useMemo(() => {
    const rng = mulberry32(3);
    return Array.from({ length: won ? 90 : 0 }, (_, i) => ({
      left: `${rng() * 100}%`,
      background: COLORS[1 + (i % 12)],
      animationDelay: `${rng() * 1.5}s`,
      animationDuration: `${2.5 + rng() * 2}s`,
    }));
  }, [won]);
  return (
    <div className="end">
      {confetti.map((style, i) => (
        <i key={i} className="confetti" style={style} />
      ))}
      <div className="flex w-full max-w-sm flex-col gap-3">
        <p className={`panel m-0 p-5 text-center text-xl font-bold ${won ? "winner" : ""}`}>{text}</p>
        {children}
      </div>
    </div>
  );
}
