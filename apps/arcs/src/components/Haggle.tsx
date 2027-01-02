import { useMutation, useQuery } from "convex/react";
import { Fragment, useEffect, useEffectEvent, useState } from "react";
import { api } from "../../convex/_generated/api";
import type { Doc, Id } from "../../convex/_generated/dataModel";
import type { Campaign, Deal } from "../campaign.ts";
import { capitalize } from "../describe.ts";
import type { Decision, Game } from "../game.ts";
import { type Line, PATIENCE, type Reply, type Talk, type Trade } from "../haggle.ts";
import { propose } from "../propose.ts";
import { setup } from "../replay.ts";
import { ENGINE, type Stretch } from "../stretches.ts";
import type { Ask } from "./haggle.worker";
import { type Both, Given, Sides } from "./Summit";
import { tint } from "./seats";

export type Haggling = {
  n: number;
  /** The seat whose turn it is to trade. */
  from: number;
  talks: Talk[];
  say: (to: number, at: number, line: Line) => Promise<unknown>;
  /** Has bot `to` work out its answer for `then`, and returns how to stop it. */
  reply: (ask: Pick<Ask, "to" | "trade" | "round" | "open">, then: (reply: Reply) => void) => () => void;
  /** Makes the trade a person offered last. */
  strike: (to: number) => Promise<unknown>;
  /** The test game keeps its talk on the page, and no trades. */
  test: boolean;
};

/** What's said over trades while `game` is at a person's turn in a Summit, for someone at the table. */
export function useHaggling(saved: Doc<"games"> & { log: number[]; engines: Stretch[] }, me: Id<"players"> | undefined, game: Game, on: boolean): Haggling | null {
  const top = game.stack.at(-1);
  const from = on && me && top?.t === "talks" && "player" in saved.seats[top.seat] ? top.seat : null;
  // one Summit at most a round
  const summit = `${(game as Campaign).era}.${game.chapter}.${game.round}`;
  const test = saved._id === "test";
  const [local, setLocal] = useState<Talk[]>([]);
  const talks = useQuery(api.haggles.get, from === null || test ? "skip" : { game: saved._id, summit });
  const say = useMutation(api.haggles.say);
  const strike = useMutation(api.games.strike);
  if (from === null) return null;
  const n = saved.log.length;
  return {
    n,
    from,
    talks: test ? local : ((talks ?? []) as Talk[]),
    say: async (to, at, line) =>
      test ? setLocal((all) => [...all.filter((t) => t.to !== to), { from, to, lines: [...(all.find((t) => t.to === to)?.lines ?? []), line] }]) : say({ game: saved._id, player: me!, summit, from, to, at, line }),
    reply: (ask, then) => {
      const worker = new Worker(new URL("./haggle.worker.ts", import.meta.url), { type: "module" });
      worker.onmessage = ({ data }) => (worker.terminate(), then(data));
      worker.postMessage({ ...ask, setup: { ...setup(saved), bots: saved.seats.map(() => false) }, log: saved.log, engines: saved.engines } satisfies Ask);
      return () => worker.terminate();
    },
    strike: (to) => strike({ game: saved._id, player: me!, n, summit, from, to, engine: ENGINE }),
    test,
  };
}

type Props = {
  game: Campaign;
  who: (s: number) => string;
  me: number;
  haggling: Haggling;
  isBot: (s: number) => boolean;
  isGone: (s: number) => boolean;
  /** For the seat whose turn it is. */
  decision?: Decision;
  chooseAll?: (picks: number[]) => void;
};

/** Trading with a Rival at a Summit: each side answers the other's offers with its own, until someone takes one. A bot makes `PATIENCE` offers, then walks away for the rest of the Summit. */
export function Haggle({ game, who, me, haggling, isBot, isGone, decision, chooseAll }: Props) {
  const { n, from, talks } = haggling;
  const mine = me === from;
  const rivals = mine ? game.players.flatMap((_, s) => (s === me ? [] : [s])) : [from];
  const [rival, setRival] = useState(rivals[0]);
  const to = mine ? rival : me;
  const lines = talks.find((t) => t.from === from && t.to === to)?.lines ?? [];
  const last = lines.at(-1)?.n === n ? lines.at(-1) : undefined;
  const [draft, setDraft] = useState<{ to: number; at: number; both: Both } | null>(null);
  const edited = draft?.to === to && draft.at === lines.length ? draft.both : undefined;
  const view = ({ give, get }: Trade): Both => (mine ? [give, get] : [get, give]);
  const both = edited ?? (last ? view(last.trade) : [[], []]);
  const trade = { give: both[mine ? 0 : 1], get: both[mine ? 1 : 0] };
  const name = capitalize(who(rival));
  const bot = isBot(rival);
  const away = !bot && isGone(rival);
  const open = !both[0].length !== !both[1].length;
  const spent = lines.filter((l) => l.seat === rival && l.says !== "deal").length;
  const walked = bot && spent >= PATIENCE && lines.at(-1)!.says === "no";
  const thinking = bot && last?.seat === me && last.says !== "deal";
  const standing = !edited && !!last && last.seat === rival && (last.says === "offer" || last.says === "deal");

  const say = (seat: number, says: Line["says"], more: Partial<Line> = {}, at = lines.length) => haggling.say(to, at, { seat, n, says, trade, ...more });
  const make = ({ give, get }: Trade) => {
    const put = decision && propose(game, decision, to, [give, get], who);
    if (put) chooseAll?.(put.picks);
  };
  const answered = useEffectEvent(async (reply: Reply) => {
    if (reply.says === "counter") return say(rival, "offer", { trade: reply.trade, change: reply.change, last: reply.last });
    await say(rival, reply.says);
    if (reply.says === "deal" && !haggling.test) make(trade);
  });
  const ask = useEffectEvent(() => haggling.reply({ to, trade: last!.trade, round: spent, open: last!.says === "ask" }, (r) => void answered(r)));
  useEffect(() => (thinking ? ask() : undefined), [thinking, to, lines.length]);

  const all = (from: number, deals: Deal[]) =>
    deals.map((d, i) => (
      <Fragment key={i}>
        {i > 0 && " + "}
        <Given game={game} who={who} from={from} deal={d} />
      </Fragment>
    ));
  const words = (line: Line, asked: boolean) => {
    const sides = [all(from, line.trade.give), all(to, line.trade.get)];
    const [own, theirs] = line.seat === from ? sides : sides.toReversed();
    if (line.says === "deal") return "Deal!";
    if (line.says === "no") return walked ? "We’re done here." : isBot(line.seat) ? "Nothing like that works for me." : "No thanks.";
    if (line.says === "ask") return (line.seat === from ? line.trade.give : line.trade.get).length ? <>What would you give me for {own}?</> : <>What would you take for {theirs}?</>;
    if (!isBot(line.seat))
      return (
        <>
          {own} for {theirs}?
        </>
      );
    if (!line.change)
      return (
        <>
          {asked ? "Nothing" : "No"}, but I’d give {own} for {theirs}.
        </>
      );
    const { side, less, more } = line.change;
    const yours = side === "give";
    const one = (d: Deal) => all(yours ? from : to, [d]);
    if (asked && more && !less)
      return (
        <>
          I’d {yours ? "take" : "give"} {one(more)}.
        </>
      );
    if (!less) return yours ? <>Add {one(more!)} and it’s a deal.</> : <>I’ll even add {one(more!)}.</>;
    if (!more) return yours ? <>Keep {one(less)}. The rest will do.</> : <>Not {one(less)}. The rest is fine.</>;
    return yours ? (
      <>
        I’d rather have {one(more)} than {one(less)}.
      </>
    ) : (
      <>
        Not {one(less)}. How about {one(more)}?
      </>
    );
  };
  const shown = lines.flatMap((line, i) => (line.n === n || (walked && i === lines.length - 1) ? [{ line, i }] : [])).slice(-2);
  const left = PATIENCE - spent;
  const change = last?.change;
  return (
    <div className="-mx-2 flex flex-col gap-2 rounded-lg bg-white/5 p-2 text-sm">
      {mine && (
        <div className="flex flex-wrap items-center gap-2">
          Trade with
          {rivals.map((s) => (
            <button key={s} className={s === rival ? "primary" : "quiet"} style={{ background: s === rival ? tint(game, s) : undefined }} aria-pressed={s === rival} disabled={thinking} onClick={() => setRival(s)}>
              {capitalize(who(s))}
            </button>
          ))}
        </div>
      )}
      <Sides
        game={game}
        who={who}
        seats={[me, rival]}
        added={both}
        setAdded={(both) => setDraft({ to, at: lines.length, both })}
        fresh={standing && change?.more ? [change.side === "give" ? 0 : 1, change.more] : undefined}
        disabled={thinking || walked}
      />
      <div className="sticky -bottom-3 z-10 -mx-2 -mb-2 flex flex-col gap-2 rounded-lg bg-[#26213f] p-2">
        <ol role="log" className="m-0 flex list-none flex-col gap-1 p-0">
          {shown.map(({ line, i }) => (
            <li key={i} className={`max-w-[90%] rounded-lg px-2 py-1 ${line.seat === me ? "self-start bg-white/15" : "self-end bg-black/40"}`}>
              {line.seat !== me && <span style={{ color: tint(game, rival) }}>{name}: </span>}
              {line.last && "Last offer. "}
              {words(line, lines[i - 1]?.says === "ask")}
            </li>
          ))}
          {thinking && <li className="animate-pulse self-end rounded-lg bg-black/40 px-2 py-1">{name} is thinking…</li>}
        </ol>
        {walked ? (
          <p className="m-0 text-center">{name} walked away for the rest of this Summit.</p>
        ) : (
          <>
            <div className="flex gap-2">
              <button
                className="primary flex-1"
                disabled={thinking || (!both[0].length && !both[1].length) || (!bot && !away && !edited && !standing)}
                onClick={() => {
                  if (standing && haggling.test) void say(me, "deal");
                  else if (away || (standing && bot)) make(trade);
                  else if (standing) void haggling.strike(to);
                  else void say(me, open ? "ask" : "offer");
                }}
              >
                {away ? `Propose to ${name}` : standing ? "Take it" : open ? (both[0].length ? `Ask what ${name} would give` : `Ask what ${name} would take`) : "Offer this"}
              </button>
              {!bot && last?.seat === rival && last.says !== "no" && (
                <button className="quiet" onClick={() => void say(me, "no", { trade: last.trade })}>
                  No thanks
                </button>
              )}
            </div>
            <p role="status" className="m-0 text-center text-xs opacity-75">
              {haggling.test && last?.says === "deal"
                ? "Deal struck. A test game can’t save it."
                : away
                  ? `${name} is away. They can answer once they’re back.`
                  : !bot
                    ? last?.seat === me && !edited
                      ? `Waiting for ${name}.`
                      : "Only a deal you both agree on counts."
                    : left > 0
                      ? `${name} will make ${left === PATIENCE ? `up to ${left}` : left} ${spent ? "more " : ""}offer${left === 1 ? "" : "s"}, then walk away.`
                      : `Take it, or make one last offer. If it’s no, ${name} walks away.`}
            </p>
          </>
        )}
      </div>
    </div>
  );
}
