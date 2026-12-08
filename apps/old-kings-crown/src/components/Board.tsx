import { useMutation } from "convex/react";
import type { Infer } from "convex/values";
import { useCallback, useEffect, useMemo, useState } from "react";
import { api } from "../../convex/_generated/api";
import type { Doc, Id } from "../../convex/_generated/dataModel";
import type { bot } from "../../convex/schema";
import { CARDS, COUNCILS, FAVOURS, KINGDOM, LOCATIONS, REGIONS, TACTICS, TEXT } from "../cards.ts";
import { SPEEDS, stepSpeed } from "kit/speed.ts";
import { FACTION_NAMES, HIDDEN, history, label, prompt } from "../describe.ts";
import type { Choice, Decision, Game } from "../game.ts";
import { replay, setup, undoTo } from "../replay.ts";

export type Level = Infer<typeof bot>;
export const LEVELS: Record<Level, { name: string; title: string }> = {
  default: { name: "Medium", title: "The default player's rules" },
  hard: { name: "Hard", title: "The default player, checking each option by playing it out on many deals of the cards it can't see" },
};

/** Each Faction's color. */
export const COLORS = ["#4a90d9", "#d9534f", "#a46fd6", "#5cb85c"];
const STEP_NAMES: Record<string, string> = { spring: "Spring", day: "Summer", fresh: "Summer", autumn: "Autumn" };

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
    <div className="grid gap-3 p-3 lg:grid-cols-[18rem_minmax(0,1fr)_20rem]">
      <aside className="flex flex-col gap-2">
        <p className="label m-0">
          Year {game.round} of {game.rounds} · {season(game)}
        </p>
        {game.order.map((s) => (
          <Seat key={s} game={game} seat={s} who={who} turn={decision?.seat === s} decision={mine} choose={choose} />
        ))}
      </aside>
      <main className="flex min-w-0 flex-col gap-3">
        <Road game={game} decision={mine} choose={choose} />
        <Regions game={game} view={view} decision={mine} choose={choose} held={held} />
        <Councils game={game} who={who} />
        {seat >= 0 && <Hand game={game} seat={seat} decision={mine} choose={choose} held={held} hold={(card) => select({ n, card })} />}
      </main>
      <aside className="flex flex-col gap-3">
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

/** A Faction Card, face-up. */
function Card({ card, dim }: { card: number; dim?: boolean }) {
  const c = CARDS[card];
  return (
    <span className={`card ${dim ? "opacity-60" : ""}`} style={{ "--glow": COLORS[c.faction] } as React.CSSProperties} title={TEXT.get(c.key)}>
      <span className="font-semibold">{c.name}</span>
      <span className="flex justify-between text-xs opacity-80">
        <span>{c.arch ?? ""}</span>
        <span className="font-bold">{c.strength}</span>
      </span>
    </span>
  );
}

function Back({ seat, game }: { seat: number; game: Game }) {
  return <span className="card back" style={{ "--glow": COLORS[game.players[seat].faction] } as React.CSSProperties} title="Face-down" />;
}

/** A card the decision lets you pick by clicking it. */
function Pickable({ pick, children, title }: { pick?: () => void; children: React.ReactNode; title?: string }) {
  if (!pick) return children;
  return (
    <button className="animate-pulse bg-transparent p-0" onClick={pick} title={title}>
      {children}
    </button>
  );
}

function KingdomCard({ k, children }: { k: number; children?: React.ReactNode }) {
  return (
    <span className="card kingdom" title={TEXT.get(KINGDOM[k].key)}>
      <span className="font-semibold">{KINGDOM[k].name}</span>
      {children && <span className="text-xs opacity-80">{children}</span>}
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
    <section className={`seat ${turn ? "ring-1 ring-white/50" : ""}`} style={{ "--glow": color } as React.CSSProperties}>
      <div className="flex items-baseline justify-between gap-2">
        <span className="font-semibold" style={{ color }}>
          {who(seat)}
        </span>
        <span className="text-lg font-bold" title="Influence">
          {p.inf}
        </span>
      </div>
      <p className="m-0 text-xs opacity-80">
        {FACTION_NAMES[p.faction]}
        {game.favour === seat && ` · ${FAVOURS[p.faction]}`} · {p.lore} Lore · {p.supporters} Supporters
        {p.lostSupporters ? ` (${p.lostSupporters} Lost)` : ""}
      </p>
      <p className="m-0 text-xs opacity-80">
        Hand {p.hand.length}/{p.handSize} · Deck {p.deck.length} · Discard {p.discard.length}
        {p.herald >= 0 && ` · Herald on the ${LOCATIONS[p.herald]}`}
      </p>
      {(p.kingdom.some((k) => k) || p.supply.length > 0) && (
        <div className="mt-1 flex flex-wrap gap-1">
          {p.kingdom.map(
            (o, i) =>
              o && (
                <Pickable key={i} pick={steals.has(i) ? () => choose(steals.get(i)!) : undefined} title="Steal">
                  <KingdomCard k={o.k}>{`${CARDS[o.occ].name} (${CARDS[o.occ].strength})`}</KingdomCard>
                </Pickable>
              ),
          )}
          {p.supply.map((k) => (
            <KingdomCard key={k} k={k}>
              in Supply
            </KingdomCard>
          ))}
        </div>
      )}
      <p className="m-0 mt-1 text-xs opacity-70">
        {TACTICS[p.faction]
          .map((name, i) => (p.tactics[i] < 0 ? null : <span key={i} className={p.tactics[i] === 0 ? "line-through opacity-60" : ""}>{`${name}${p.tactics[i] > 1 ? ` ×${p.tactics[i]}` : ""}`}</span>))
          .reduce<React.ReactNode[]>((a, x) => (x ? [...a, a.length ? " · " : "", x] : a), [])}
      </p>
      {(p.hq.length > 0 || p.site.length > 0) && (
        <p className="m-0 mt-1 text-xs opacity-70">
          {p.hq.map((c) => CARDS[c].name).join(", ")}
          {p.hq.length > 0 && p.site.length > 0 && " · "}
          {p.site.length > 0 && `Site: ${p.site.map((c) => `${CARDS[c].name} (${CARDS[c].cost})`).join(", ")}`}
        </p>
      )}
    </section>
  );
}

/** The Great Road. When the decision is a Kingdom Card to take, clicking one picks it. */
function Road({ game, decision, choose }: { game: Game; decision: Decision | null; choose: (i: number) => void }) {
  const top = game.kdeck.at(-1);
  const takes = new Map<number, number>();
  decision?.options.forEach((c, i) => c.kind === "take" && c.b === undefined && takes.set(c.a!, i));
  const pick = (k: number) => (takes.has(k) ? () => choose(takes.get(k)!) : undefined);
  return (
    <section className="panel p-3">
      <p className="label m-0 mb-2">The Great Road</p>
      <div className="flex flex-wrap gap-2">
        {game.road.map((k, i) =>
          k >= 0 ? (
            <Pickable key={i} pick={pick(k)} title="Take">
              <KingdomCard k={k} />
            </Pickable>
          ) : (
            <span key={i} className="card back opacity-30" />
          ),
        )}
        {top !== undefined &&
          (game.takenTop ? (
            <span className="card back" title="The Kingdom Deck stays face-down until the Great Road refills" />
          ) : (
            <Pickable pick={pick(top)} title="Take">
              <KingdomCard k={top}>top of the Kingdom Deck</KingdomCard>
            </Pickable>
          ))}
      </div>
    </section>
  );
}

/** The Regions and their Locations. When the decision is a Location for the Herald or a claim, clicking one picks it. With a card `held` for placement, so does clicking a Region. */
function Regions({ game, view, decision, choose, held }: { game: Game; view: number; decision: Decision | null; choose: (i: number) => void; held: number | null }) {
  const picks = new Map<number, number>();
  decision?.options.forEach((c, i) => (c.kind === "herald" || c.kind === "loc") && picks.set(c.a!, i));
  const places = new Map<number, number>();
  decision?.options.forEach((c, i) => c.kind === "place" && c.a === held && places.set(c.b!, i));
  return (
    <section className="grid gap-2 sm:grid-cols-3">
      {REGIONS.map((name, r) => {
        const clash = game.clash?.region === r;
        return (
          <div key={r} className={`panel p-3 ${clash ? "ring-2 ring-accent" : ""}`}>
            <p className="label m-0">
              {name}
              {game.clashOrder.indexOf(r) >= 0 && ` · Clash ${game.clashOrder.indexOf(r) + 1}`}
            </p>
            <ul className="m-0 mt-1 list-none p-0 text-xs opacity-80">
              {[2 * r, 2 * r + 1].map((loc) => (
                <li key={loc}>
                  {picks.has(loc) ? (
                    <button className="animate-pulse bg-transparent p-0 text-xs font-semibold text-inherit underline" onClick={() => choose(picks.get(loc)!)}>
                      {LOCATIONS[loc]}
                    </button>
                  ) : (
                    LOCATIONS[loc]
                  )}
                  {game.players
                    .filter((p) => p.herald === loc)
                    .map((p) => (
                      <span key={p.seat} style={{ color: COLORS[p.faction] }}>
                        {" "}
                        ♛
                      </span>
                    ))}
                  {game.secrets[loc].map((x, s) =>
                    x ? (
                      <span key={`s${s}`} style={{ color: COLORS[game.players[s].faction] }} title="Council of Secrets markers">
                        {" "}
                        {"●".repeat(x)}
                      </span>
                    ) : null,
                  )}
                  {game.placed
                    .filter((m) => m.loc === loc)
                    .map((m) => ` · ${KINGDOM[m.k].name}`)
                    .join("")}
                </li>
              ))}
            </ul>
            <p className="m-0 mt-1 text-xs">
              {game.players.map((p) =>
                game.mapSupporters[r][p.seat] ? (
                  <span key={p.seat} style={{ color: COLORS[p.faction] }} className="mr-2" title="Supporters">
                    {"▲".repeat(game.mapSupporters[r][p.seat])}
                  </span>
                ) : null,
              )}
            </p>
            <div className="mt-2 flex flex-wrap gap-1">
              {game.regions[r].map((s) =>
                s.up || s.seat === view ? (
                  <span key={s.card} className={s.up ? "" : "outline-2 outline-white/40 outline-dashed"}>
                    <Card card={s.card} dim={s.spent} />
                  </span>
                ) : (
                  <Back key={s.card} seat={s.seat} game={game} />
                ),
              )}
              {places.has(r) && (
                <button className="card animate-pulse border-dashed text-xs" onClick={() => choose(places.get(r)!)}>
                  Place {CARDS[held!].name} here
                </button>
              )}
            </div>
          </div>
        );
      })}
    </section>
  );
}

function Councils({ game, who }: { game: Game; who: (s: number) => string }) {
  return (
    <section className="grid gap-2 sm:grid-cols-3">
      {COUNCILS.map((name, c) => (
        <div key={c} className="panel p-3">
          <p className="label m-0">The Council of {name}</p>
          <div className="mt-1 flex flex-col gap-0.5 text-xs">
            {game.councils[c].map((e) => (
              <span key={e.card} style={{ color: COLORS[game.players[e.seat].faction] }} title={TEXT.get(CARDS[e.card].key)}>
                {CARDS[e.card].name} · {game.votes(e.card)} Votes
              </span>
            ))}
            {game.players.map((p) =>
              game.councilVotes(p.seat, c) ? (
                <span key={`v${p.seat}`} className="opacity-70">
                  {who(p.seat)}: {game.councilVotes(p.seat, c)} Votes
                </span>
              ) : null,
            )}
          </div>
        </div>
      ))}
    </section>
  );
}

/** Your hand. When the decision is a Bid or a tie-break card, clicking a card picks it. When it's a placement, clicking a card holds it for a Region. */
function Hand({ game, seat, decision, choose, held, hold }: { game: Game; seat: number; decision: Decision | null; choose: (i: number) => void; held: number | null; hold: (card: number) => void }) {
  const p = game.players[seat];
  const picks = new Map<number, () => void>();
  decision?.options.forEach((c, i) => {
    if (c.kind === "bid" || c.kind === "tie") picks.set(c.a!, () => choose(i));
    if (c.kind === "place") picks.set(c.a!, () => hold(c.a!));
  });
  return (
    <section className="panel p-3">
      <p className="label m-0 mb-2">Your hand</p>
      <div className="flex flex-wrap gap-2">
        {p.hand.map((c) =>
          c === held ? (
            <span key={c} className="outline-2 outline-white outline-solid" title="Now click a Region">
              <Card card={c} />
            </span>
          ) : (
            <Pickable key={c} pick={picks.get(c)}>
              <Card card={c} />
            </Pickable>
          ),
        )}
        {p.bid >= 0 && (
          <span className="flex flex-col items-center gap-1 text-xs opacity-80">
            <Card card={p.bid} />
            your Bid
          </span>
        )}
      </div>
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
    <section className="panel max-h-[50vh] overflow-y-auto p-3 text-xs">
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
