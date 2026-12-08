import { useMutation } from "convex/react";
import type { Infer } from "convex/values";
import { useCallback, useEffect, useMemo, useState } from "react";
import { api } from "../../convex/_generated/api";
import type { Doc, Id } from "../../convex/_generated/dataModel";
import type { bot } from "../../convex/schema";
import { CARDS, COUNCILS, FACTIONS, FAVOURS, KINGDOM, LOCATIONS, REGIONS, TACTICS, TEXT } from "../cards.ts";
import { SPEEDS, stepSpeed } from "kit/speed.ts";
import { FACTION_NAMES, HIDDEN, history, label, prompt } from "../describe.ts";
import type { Choice, Decision, Game } from "../game.ts";
import { replay, setup, undoTo } from "../replay.ts";
import { Canvas } from "./Canvas";

export type Level = Infer<typeof bot>;
export const LEVELS: Record<Level, { name: string; title: string }> = {
  default: { name: "Medium", title: "The default player's rules" },
  hard: { name: "Hard", title: "The default player, checking each option by playing it out on many deals of the cards it can't see" },
};

/** Each Faction's color, as text on the dark table. */
export const COLORS = ["#3cc0b0", "#ec5b6e", "#6b9df0", "#bb72d8"];
const STEP_NAMES: Record<string, string> = { spring: "Spring", day: "Summer", fresh: "Summer", autumn: "Autumn" };

/** The canvas: the Great Road and the Map on the left, the players on the right. */
const MAP = 1200;
const WIDTH = MAP + 40 + 560;
const HEIGHT = 2150;
/** Each Region's band of the board's window, by its height in the board's pixels (3610 wide). */
const BANDS = [
  { art: "highlands", h: 1424 },
  { art: "plateau", h: 1536 },
  { art: "lowlands", h: 1570 },
];
/** Where each Location's name sits on its band, in percent: Heralds stand just above it. */
const ANCHORS = [
  [24, 68],
  [75, 70],
  [24, 70],
  [75, 76],
  [24, 70],
  [75, 70],
];
/** Faction Cards printed on their own instead of on the Faction's sheet. */
const LOOSE: Record<string, string> = {
  "CLANS-18": "wandering-embassy",
  "CLANS-19": "new-havens-harbour",
  "UPRISING-18": "moonshine-cove",
  "UPRISING-19": "the-syndicate",
  "NOBILITY-19": "royal-bank",
  "GATHERING-19": "door-in-the-night",
};
const TALL = 1417 / 827;

type Saved = Doc<"games"> & { log: number[]; names: (string | null)[] };
type Pick = { seat: number; text: string; round: number; hidden: boolean };

/** The season the game is in, from the task it waits on. */
function season(g: Game) {
  for (let i = g.stack.length - 1; i >= 0; i--) {
    const t = g.stack[i];
    if (t.t === "act") return STEP_NAMES[t.step];
    if (t.t === "clash" || t.t === "tie" || t.t === "claim" || t.t === "markers" || t.t === "region") return "Summer";
    if (t.t === "bid" || t.t === "resolve" || t.t === "herald" || t.t === "place" || t.t === "spring") return "Spring";
    if (t.t === "winter") return "Winter";
  }
  return g.over ? "" : "Autumn";
}

export function Board({ game: saved, me }: { game: Saved; me?: Id<"players"> }) {
  const seat = saved.seats.findIndex((s) => "player" in s && s.player === me);
  const view = seat < 0 ? 0 : seat;
  const people = useMemo(() => ({ ...setup(saved), bots: saved.seats.map(() => false as const) }), [saved]);
  const [step] = useState(() => SPEEDS[stepSpeed()]);
  const [shown, setShown] = useState(saved.log.length);
  const at = step ? Math.min(shown, saved.log.length) : saved.log.length;
  const caught = at === saved.log.length;
  const replayed = useMemo(() => replay(people, saved.log.slice(0, at)), [people, saved.log, at]);
  const { game, decision, n } = replayed;
  const factions = useMemo(() => replay(people, []).game.players.map((p) => p.faction), [people]);
  const who = useCallback(
    (s: number) => saved.names[s] ?? ("bot" in saved.seats[s] ? `${FACTION_NAMES[factions[s]]} (${LEVELS[(saved.seats[s] as { bot: Level }).bot].name})` : `Player ${s + 1}`),
    [saved.names, saved.seats, factions],
  );
  const picks = useMemo(() => {
    const out: Pick[] = [];
    replay(people, saved.log, {}, (g, d, c) => out.push({ seat: d.seat, text: history(g, view, d.seat, c, who), round: g.round, hidden: d.seat !== view && HIDDEN.has(c.kind) }));
    return out;
  }, [people, saved.log, view, who]);
  useEffect(() => {
    if (caught) return;
    const p = picks[at];
    const timeout = setTimeout(() => setShown(at + 1), p.seat === seat ? 0 : p.hidden ? step * 0.3 : step);
    return () => clearTimeout(timeout);
  }, [at, caught, saved.log.length, picks, step, seat]);
  const decide = useMutation(api.games.decide);
  const replaceGone = useMutation(api.games.replaceGone);
  const undo = useMutation(api.games.undo);
  const back = caught && seat >= 0 ? undoTo(replayed, seat, setup(saved).bots) : [];
  const mine = caught && decision && decision.seat === seat ? decision : null;
  const choose = (i: number) => decide({ game: saved._id, player: me!, n, choice: i });
  const [selected, select] = useState<{ n: number; card: number } | null>(null);
  const held = selected?.n === n ? selected.card : null;

  useEffect(() => {
    if (!decision || mine) return;
    const timeout = setTimeout(() => replaceGone({ game: saved._id }), 35e3);
    return () => clearTimeout(timeout);
  }, [decision, mine, replaceGone, saved._id]);

  return (
    <div className="flex h-dvh flex-col lg:flex-row">
      <div className="relative min-h-0 flex-1 max-lg:h-[75dvh] max-lg:flex-none">
        <Canvas width={WIDTH} height={HEIGHT} className="size-full">
          <div className="flex gap-10 p-6">
            <div className="flex flex-col gap-6" style={{ width: MAP }}>
              <Road game={game} decision={mine} choose={choose} />
              <Regions game={game} view={view} decision={mine} choose={choose} held={held} />
              <Councils game={game} who={who} />
            </div>
            <div className="flex flex-1 flex-col gap-5">
              {game.order.map((s) => (
                <Seat key={s} game={game} seat={s} who={who} turn={decision?.seat === s} decision={mine} choose={choose} />
              ))}
            </div>
          </div>
        </Canvas>
        {seat >= 0 && <Hand game={game} seat={seat} decision={mine} choose={choose} held={held} hold={(card) => select({ n, card })} />}
      </div>
      <aside className="flex w-full flex-col gap-3 overflow-y-auto p-3 lg:w-[22rem]">
        <p className="label m-0 flex items-center gap-2">
          <Pic art="round" size={24} />
          Year {game.round} of {game.rounds} · {season(game)}
        </p>
        <section className="panel p-4" data-decision={mine ? n : undefined}>
          {game.over ? (
            <>
              <p className="m-0 text-lg font-semibold">
                {who(game.winners![0])} won with {game.players[game.winners![0]].inf} Influence.
              </p>
              <ol className="m-0 mt-2 pl-5 text-sm">
                {[...game.players]
                  .sort((a, b) => +(b.seat === game.winners![0]) - +(a.seat === game.winners![0]) || b.inf - a.inf)
                  .map((p) => (
                    <li key={p.seat}>
                      {who(p.seat)}: {p.inf} Influence
                    </li>
                  ))}
              </ol>
            </>
          ) : mine ? (
            <Prompt key={n} game={game} seat={seat} decision={mine} who={who} choose={choose} />
          ) : (
            <p className="m-0 animate-pulse">Waiting for {decision ? who(decision.seat) : "…"}</p>
          )}
          {back.length > 0 && (
            <button className="quiet mt-2 text-sm" onClick={() => undo({ game: saved._id, player: me!, n, to: back[0] })}>
              Undo
            </button>
          )}
          {!caught && (
            <button className="quiet mt-2 text-sm" onClick={() => setShown(saved.log.length)}>
              Skip ahead
            </button>
          )}
        </section>
        <Log picks={picks.slice(0, at)} who={who} game={game} />
      </aside>
    </div>
  );
}

/** Cell `i` of a sheet `cols` × `rows`. */
const cell = (file: string, i: number, cols: number, rows: number): React.CSSProperties => ({
  backgroundImage: `url(/art/${file}.webp)`,
  backgroundSize: `${cols * 100}% ${rows * 100}%`,
  backgroundPosition: `${((i % cols) * 100) / (cols - 1)}% ${(Math.floor(i / cols) * 100) / (rows - 1)}%`,
});

/** A Faction Card, face-up, `h` tall. */
function Card({ card, h, dim, down }: { card: number; h: number; dim?: boolean; down?: boolean }) {
  const c = CARDS[card];
  const loose = LOOSE[c.key];
  const style = loose ? { backgroundImage: `url(/art/${loose}.webp)`, width: h * TALL } : { ...cell(FACTIONS[c.faction], Number(c.key.slice(-2)) - 1, 5, 4), width: h / TALL };
  return <span className={`art ${dim ? "spent" : ""} ${down ? "down" : ""}`} style={{ ...style, height: h }} title={`${c.name}: ${TEXT.get(c.key)}${down ? " (face-down)" : ""}`} />;
}

function Back({ faction, h }: { faction: number; h: number }) {
  return <span className="art" style={{ ...cell(FACTIONS[faction], 19, 5, 4), width: h / TALL, height: h }} title="Face-down" />;
}

function KingdomCard({ k, h, note }: { k: number; h: number; note?: string }) {
  return <span className="art" style={{ ...cell("kingdom", KINGDOM[k].n - 1, 9, 6), width: (h * 1028) / 673, height: h }} title={`${KINGDOM[k].name}: ${TEXT.get(KINGDOM[k].key)}${note ? ` (${note})` : ""}`} />;
}

/** A card the decision lets you pick by clicking it. */
function Pickable({ pick, children, title }: { pick?: () => void; children: React.ReactNode; title?: string }) {
  if (!pick) return children;
  return (
    <button className="pickable" onClick={pick} title={title}>
      {children}
    </button>
  );
}

/** A picture from `public/art`, `size` pixels square. */
function Pic({ art, size, title, className = "" }: { art: string; size: number; title?: string; className?: string }) {
  return <span role="img" aria-label={title} title={title} className={`inline-block flex-none bg-contain bg-no-repeat ${className}`} style={{ backgroundImage: `url(/art/${art}.webp)`, width: size, height: size }} />;
}

function Token({ art, n, title, size = 40 }: { art: string; n?: number; title: string; size?: number }) {
  return (
    <span className="inline-flex items-center gap-1.5" title={title}>
      <Pic art={art} size={size} />
      {n !== undefined && <span className="font-bold">{n}</span>}
    </span>
  );
}

/** A player's board. When the decision is a steal, clicking one of their Kingdom Cards picks it. */
function Seat({ game, seat, who, turn, decision, choose }: { game: Game; seat: number; who: (s: number) => string; turn: boolean; decision: Decision | null; choose: (i: number) => void }) {
  const p = game.players[seat];
  const color = COLORS[p.faction];
  const steals = new Map<number, number>();
  decision?.options.forEach((c, i) => c.kind === "steal" && c.a === seat && steals.set(c.b!, i));
  return (
    <section className={`seat ${turn ? "turn" : ""}`} style={{ "--glow": color } as React.CSSProperties}>
      <div className="flex items-center gap-3">
        <Pic art={`${FACTIONS[p.faction]}-order`} size={56} />
        <div className="min-w-0 flex-1">
          <p className="m-0 truncate text-2xl font-semibold" style={{ color }}>
            {who(seat)}
          </p>
          <p className="m-0 text-base opacity-75">
            Hand {p.hand.length}/{p.handSize} · Deck {p.deck.length} · Discard {p.discard.length}
            {p.herald >= 0 && ` · Herald on the ${LOCATIONS[p.herald]}`}
          </p>
        </div>
        <div className="flex items-center gap-4 text-2xl">
          {game.favour === seat && <Token art="kingdoms-favour" title={`The Kingdom's Favour: ${FAVOURS[p.faction]}`} />}
          <Token art="lore" n={p.lore} title="Lore" />
          <Token art="influence-1" n={p.inf} title="Influence" size={48} />
        </div>
      </div>
      <p className="m-0 mt-2 flex items-center gap-2 text-base">
        <Pips n={p.supporters} color={color} />
        {p.supporters} Supporters{p.lostSupporters ? `, ${p.lostSupporters} Lost` : ""}
      </p>
      {(p.kingdom.some((k) => k) || p.supply.length > 0) && (
        <div className="mt-3 flex flex-wrap items-end gap-3">
          {p.kingdom.map(
            (o, i) =>
              o && (
                <Pickable key={i} pick={steals.has(i) ? () => choose(steals.get(i)!) : undefined} title="Steal">
                  <span className="flex items-end">
                    <span className="-mr-6 z-[1]">
                      <Card card={o.occ} h={96} />
                    </span>
                    <KingdomCard k={o.k} h={110} />
                  </span>
                </Pickable>
              ),
          )}
          {p.supply.map((k) => (
            <KingdomCard key={k} k={k} h={80} note="in Supply" />
          ))}
        </div>
      )}
      <p className="m-0 mt-3 flex flex-wrap gap-1.5 text-sm">
        {TACTICS[p.faction].map((name, i) =>
          p.tactics[i] < 0 ? null : (
            <span key={i} className={`chip ${p.tactics[i] === 0 ? "line-through opacity-50" : ""}`}>
              {name}
              {p.tactics[i] > 1 ? ` ×${p.tactics[i]}` : ""}
            </span>
          ),
        )}
      </p>
      {(p.hq.length > 0 || p.site.length > 0) && (
        <div className="mt-3 flex flex-wrap items-end gap-2">
          {p.hq.map((c) => (
            <Card key={c} card={c} h={80} />
          ))}
          {p.site.map((c) => (
            <span key={c} className="flex flex-col items-center text-sm opacity-90">
              <Card card={c} h={96} />
              {CARDS[c].cost} Lore
            </span>
          ))}
        </div>
      )}
    </section>
  );
}

function Pips({ n, color, size = 14 }: { n: number; color: string; size?: number }) {
  return (
    <span className="inline-flex flex-wrap gap-1">
      {Array.from({ length: n }, (_, i) => (
        <span key={i} className="pip" style={{ background: color, width: size, height: size }} />
      ))}
    </span>
  );
}

/** The Great Road. When the decision is a Kingdom Card to take, clicking one picks it. */
function Road({ game, decision, choose }: { game: Game; decision: Decision | null; choose: (i: number) => void }) {
  const top = game.kdeck.at(-1);
  const takes = new Map<number, number>();
  decision?.options.forEach((c, i) => c.kind === "take" && c.b === undefined && takes.set(c.a!, i));
  const pick = (k: number) => (takes.has(k) ? () => choose(takes.get(k)!) : undefined);
  const H = 150;
  const empty = <span className="art opacity-25" style={{ backgroundImage: "url(/art/kingdom-back.webp)", width: (H * 1028) / 673, height: H }} />;
  return (
    <section className="flex items-end gap-5">
      <div className="flex flex-col gap-2">
        <p className="label m-0">The Kingdom Deck</p>
        {top === undefined ? (
          empty
        ) : game.takenTop ? (
          <span className="art" style={{ backgroundImage: "url(/art/kingdom-back.webp)", width: (H * 1028) / 673, height: H }} title="The Kingdom Deck stays face-down until the Great Road refills" />
        ) : (
          <Pickable pick={pick(top)} title="Take">
            <KingdomCard k={top} h={H} note="top of the Kingdom Deck" />
          </Pickable>
        )}
      </div>
      <div className="flex flex-col gap-2">
        <p className="label m-0">The Great Road</p>
        <div className="flex gap-3">
          {game.road.map((k, i) =>
            k >= 0 ? (
              <Pickable key={i} pick={pick(k)} title="Take">
                <KingdomCard k={k} h={H} />
              </Pickable>
            ) : (
              <span key={i}>{empty}</span>
            ),
          )}
        </div>
      </div>
    </section>
  );
}

/** The Regions on the board's window. When the decision is a Location for the Herald or a claim, clicking one picks it. With a card `held` for placement, so does clicking a Region. */
function Regions({ game, view, decision, choose, held }: { game: Game; view: number; decision: Decision | null; choose: (i: number) => void; held: number | null }) {
  const picks = new Map<number, number>();
  decision?.options.forEach((c, i) => (c.kind === "herald" || c.kind === "loc") && picks.set(c.a!, i));
  const places = new Map<number, number>();
  decision?.options.forEach((c, i) => c.kind === "place" && c.a === held && places.set(c.b!, i));
  return (
    <section className="window">
      {REGIONS.map((name, r) => {
        const order = game.clashOrder.indexOf(r);
        return (
          <div key={r} className={`band ${game.clash?.region === r ? "clash" : ""}`} style={{ backgroundImage: `url(/art/${BANDS[r].art}.webp)`, height: (MAP * BANDS[r].h) / 3610 }}>
            {[2 * r, 2 * r + 1].map((loc) => (
              <div key={loc}>
                {picks.has(loc) && <button className="location" style={{ left: loc % 2 ? "50%" : 0 }} onClick={() => choose(picks.get(loc)!)} title={LOCATIONS[loc]} />}
                <div className="pointer-events-none absolute flex -translate-x-1/2 -translate-y-full items-end gap-2" style={{ left: `${ANCHORS[loc][0]}%`, top: `${ANCHORS[loc][1]}%` }}>
                  {game.players
                    .filter((p) => p.herald === loc)
                    .map((p) => (
                      <Pic key={p.seat} art={`${FACTIONS[p.faction]}-order`} size={56} title={`${FACTION_NAMES[p.faction]} Herald`} className="herald" />
                    ))}
                  {game.secrets[loc].map((x, s) => (x ? <Pips key={`s${s}`} n={x} color={COLORS[game.players[s].faction]} size={18} /> : null))}
                  {game.placed
                    .filter((m) => m.loc === loc)
                    .map((m) => (
                      <KingdomCard key={m.k} k={m.k} h={60} />
                    ))}
                </div>
              </div>
            ))}
            <div className="absolute top-3 left-3 flex items-center gap-2">
              <span className="banner">{name}</span>
              {order >= 0 && <Pic art={`clash-${order + 1}`} size={36} title={`Clash ${order + 1}`} />}
            </div>
            <div className="absolute top-3 right-3 flex flex-col items-end gap-1">
              {game.players.map((p) =>
                game.mapSupporters[r][p.seat] ? (
                  <span key={p.seat} className="flex items-center gap-1 rounded-full bg-black/50 px-2 py-1" title={`${FACTION_NAMES[p.faction]} Supporters`}>
                    <Pips n={game.mapSupporters[r][p.seat]} color={COLORS[p.faction]} size={16} />
                  </span>
                ) : null,
              )}
            </div>
            <div className="absolute inset-x-40 top-3 flex justify-center gap-2">
              {game.regions[r].map((s) => (s.up || s.seat === view ? <Card key={s.card} card={s.card} h={150} dim={s.spent} down={!s.up} /> : <Back key={s.card} faction={game.players[s.seat].faction} h={150} />))}
            </div>
            {places.has(r) && (
              <button className="place" onClick={() => choose(places.get(r)!)}>
                Place {CARDS[held!].name} in the {name}
              </button>
            )}
          </div>
        );
      })}
    </section>
  );
}

function Councils({ game, who }: { game: Game; who: (s: number) => string }) {
  return (
    <section>
      <div role="img" aria-label="The Councils" className="aspect-[1800/337] rounded-t-xl bg-[url(/art/councils.webp)] bg-cover" />
      <div className="grid grid-cols-3 gap-4 rounded-b-xl bg-[#1f2a33] p-4">
        {COUNCILS.map((name, c) => (
          <div key={c} className="flex flex-col gap-2" title={`The Council of ${name}`}>
            <div className="flex flex-wrap gap-2">
              {game.councils[c].map((e) => (
                <span key={e.card} className="flex flex-col items-center text-sm" style={{ color: COLORS[game.players[e.seat].faction] }}>
                  <Card card={e.card} h={110} />
                  {game.votes(e.card)} Votes
                </span>
              ))}
            </div>
            {game.players.map((p) =>
              game.councilVotes(p.seat, c) ? (
                <span key={`v${p.seat}`} className="text-base" style={{ color: COLORS[p.faction] }}>
                  {who(p.seat)}: {game.councilVotes(p.seat, c)} Votes
                </span>
              ) : null,
            )}
          </div>
        ))}
      </div>
    </section>
  );
}

/** Your hand, over the bottom of the table. When the decision is a Bid or a tie-break card, clicking a card picks it. When it's a placement, clicking a card holds it for a Region. */
function Hand({ game, seat, decision, choose, held, hold }: { game: Game; seat: number; decision: Decision | null; choose: (i: number) => void; held: number | null; hold: (card: number) => void }) {
  const p = game.players[seat];
  const picks = new Map<number, () => void>();
  decision?.options.forEach((c, i) => {
    if (c.kind === "bid" || c.kind === "tie") picks.set(c.a!, () => choose(i));
    if (c.kind === "place") picks.set(c.a!, () => hold(c.a!));
  });
  return (
    <section className="hand">
      <p className="label absolute top-2 m-0">Your hand</p>
      {p.hand.map((c) =>
        c === held ? (
          <span key={c} className="held" title="Now click a Region">
            <Card card={c} h={170} />
          </span>
        ) : (
          <Pickable key={c} pick={picks.get(c)}>
            <Card card={c} h={170} />
          </Pickable>
        ),
      )}
      {p.bid >= 0 && (
        <span className="ml-4 flex flex-col items-center gap-1 text-xs">
          <Card card={p.bid} h={130} />
          your Bid
        </span>
      )}
    </section>
  );
}

function Prompt({ game, seat, decision, who, choose }: { game: Game; seat: number; decision: Decision; who: (s: number) => string; choose: (i: number) => void }) {
  const options = decision.options.map((c, i) => ({ c, i }));
  const [busy, setBusy] = useState(false);
  const pick = (i: number) => {
    setBusy(true);
    choose(i);
  };
  const button = ({ c, i }: { c: Choice; i: number }, text = label(game, seat, c, who)) => (
    <button key={i} className="option w-full text-left" disabled={busy} onClick={() => pick(i)}>
      {text}
    </button>
  );
  if (options.every((o) => o.c.kind === "place")) {
    const byCard = Map.groupBy(options, (o) => o.c.a!);
    return (
      <>
        <p className="mt-0 mb-3 font-semibold">{prompt(game)}</p>
        <div className="flex flex-col gap-2">
          {[...byCard].map(([card, os]) => (
            <div key={card} className="flex flex-col gap-1">
              <span className="text-sm">
                {CARDS[card].name} ({CARDS[card].strength})
              </span>
              <div className="flex gap-1">{os.map((o) => button(o, REGIONS[o.c.b!]))}</div>
            </div>
          ))}
        </div>
      </>
    );
  }
  return (
    <>
      <p className="mt-0 mb-3 font-semibold">{prompt(game)}</p>
      <div className="flex flex-col gap-1">{options.map((o) => button(o))}</div>
    </>
  );
}

function Log({ picks, who, game }: { picks: Pick[]; who: (s: number) => string; game: Game }) {
  const recent = picks.slice(-40).reverse();
  return (
    <section className="panel min-h-0 flex-1 overflow-y-auto p-3 text-xs">
      <p className="label m-0 mb-1">What happened</p>
      <ul className="m-0 list-none p-0">
        {recent.map((p, i) => (
          <li key={picks.length - i} className="py-0.5">
            <span style={{ color: COLORS[game.players[p.seat].faction] }}>{who(p.seat)}</span>: {p.text}
          </li>
        ))}
      </ul>
    </section>
  );
}
