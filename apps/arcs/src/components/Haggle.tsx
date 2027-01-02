import { createContext, Fragment, type ReactNode, useState } from "react";
import type { Campaign, Deal } from "../campaign.ts";
import { capitalize } from "../describe.ts";
import type { Decision } from "../game.ts";
import { type Change, PATIENCE, type Reply, type Trade } from "../haggle.ts";
import { type Both, Given, Sides } from "./Summit";
import { tint } from "./seats";

/** Asks bot `to` about a trade. Only the test game has one so far. */
export type Haggling = (to: number, trade: Trade, round: number, open: boolean) => Promise<Reply>;
export const Haggler = createContext<Haggling | null>(null);

type Line = { you: boolean; says: ReactNode };
type Talk = { lines: Line[]; round: number; offered?: Both; fresh?: [number, Deal]; over?: "deal" | "no" };
const START: Talk = { lines: [], round: 0 };

/** A Summit's trade with a bot that answers with trades of its own, until you take one or it walks away. */
export function Haggle({ game, who, decision, haggler }: { game: Campaign; who: (s: number) => string; decision: Decision; haggler: Haggling }) {
  const me = decision.seat;
  const rivals = game.players.flatMap((_, s) => (s === me ? [] : [s]));
  const [to, setTo] = useState(rivals[0]);
  const [trade, setTrade] = useState<Both>([[], []]);
  const [talks, setTalks] = useState<Record<number, Talk>>({});
  const [thinking, setThinking] = useState(false);
  const talk = talks[to] ?? START;
  const [give, get] = trade;
  const name = capitalize(who(to));
  const open = !give.length !== !get.length;
  const standing = talk.offered === trade;
  const all = (from: number, deals: Deal[]) =>
    deals.map((d, i) => (
      <Fragment key={i}>
        {i > 0 && " + "}
        <Given game={game} who={who} from={from} deal={d} />
      </Fragment>
    ));
  const swap = ([give, get]: Both) => (
    <>
      {all(me, give)} for {all(to, get)}
    </>
  );
  const answer = (trade: Trade, change: Change | undefined, asked: boolean) => {
    if (!change)
      return (
        <>
          {asked ? "Nothing" : "No"}, but I’d give {all(to, trade.get)} for {all(me, trade.give)}.
        </>
      );
    const { side, less, more } = change;
    const from = side === "give" ? me : to;
    if (asked && more && !less)
      return (
        <>
          I’d {side === "give" ? "take" : "give"} {all(from, [more])}.
        </>
      );
    if (!less) return side === "give" ? <>Add {all(from, [more!])} and it’s a deal.</> : <>I’ll even add {all(from, [more!])}.</>;
    if (!more) return side === "give" ? <>Keep {all(from, [less])}. The rest will do.</> : <>Not {all(from, [less])}. The rest is fine.</>;
    return side === "give" ? (
      <>
        I’d rather have {all(from, [more])} than {all(from, [less])}.
      </>
    ) : (
      <>
        Not {all(from, [less])}. How about {all(from, [more])}?
      </>
    );
  };
  const say = async () => {
    const mine: Line = { you: true, says: standing ? "Deal." : open ? give.length ? <>What would you give me for {all(me, give)}?</> : <>What would you take for {all(to, get)}?</> : <>{swap(trade)}?</> };
    const lines = [...talk.lines, mine];
    if (standing) return setTalks({ ...talks, [to]: { ...talk, lines, over: "deal" } });
    setTalks({ ...talks, [to]: { ...talk, lines } });
    setThinking(true);
    const reply = await haggler(to, { give, get }, talk.round, open).finally(() => setThinking(false));
    const next = (says: ReactNode, more: Partial<Talk>) => setTalks((t) => ({ ...t, [to]: { ...talk, lines: [...lines, { you: false, says }], round: talk.round + 1, offered: undefined, fresh: undefined, ...more } }));
    if (reply.says === "deal") return next("Deal!", { over: "deal" });
    if (reply.says === "no") {
      const done = talk.round + 1 >= PATIENCE;
      return next(done ? "We’re done here." : "Nothing like that works for me.", { over: done ? "no" : undefined });
    }
    const offered: Both = [reply.trade.give, reply.trade.get];
    setTrade(offered);
    const { change } = reply;
    next(
      <>
        {reply.last && "Last offer. "}
        {answer(reply.trade, change, open)}
      </>,
      { offered, fresh: change?.more && [change.side === "give" ? 0 : 1, change.more] },
    );
  };
  const left = PATIENCE - talk.round;
  return (
    <div className="-mx-2 flex flex-col gap-2 rounded-lg bg-white/5 p-2 text-sm">
      <div className="flex flex-wrap items-center gap-2">
        Trade with
        {rivals.map((s) => (
          <button
            key={s}
            className={s === to ? "primary" : "quiet"}
            style={{ background: s === to ? tint(game, s) : undefined }}
            aria-pressed={s === to}
            disabled={thinking}
            onClick={() => {
              setTo(s);
              setTrade(talks[s]?.offered ?? [[], []]);
            }}
          >
            {capitalize(who(s))}
          </button>
        ))}
      </div>
      <Sides game={game} who={who} seats={[me, to]} added={trade} setAdded={setTrade} fresh={standing ? talk.fresh : undefined} disabled={thinking || !!talk.over} />
      <div className="sticky -bottom-3 z-10 -mx-2 -mb-2 flex flex-col gap-2 rounded-lg bg-[#26213f] p-2">
        <ol role="log" className="m-0 flex list-none flex-col gap-1 p-0">
          {talk.lines.slice(-2).map(({ you, says }, i) => (
            <li key={Math.max(0, talk.lines.length - 2) + i} className={`max-w-[90%] rounded-lg px-2 py-1 ${you ? "self-start bg-white/15" : "self-end bg-black/40"}`}>
              {!you && <span style={{ color: tint(game, to) }}>{name}: </span>}
              {says}
            </li>
          ))}
          {thinking && <li className="animate-pulse self-end rounded-lg bg-black/40 px-2 py-1">{name} is thinking…</li>}
        </ol>
        {talk.over ? (
          <>
            <p className="m-0 text-center">{talk.over === "deal" ? "Deal struck. A real game would make the trade now." : `${name} walked away.`}</p>
            <button
              className="quiet"
              onClick={() => {
                setTalks({ ...talks, [to]: START });
                setTrade([[], []]);
              }}
            >
              Start over
            </button>
          </>
        ) : (
          <>
            <button className="primary" disabled={thinking || (!give.length && !get.length)} onClick={say}>
              {standing ? "Take it" : open ? (give.length ? `Ask what ${name} would give` : `Ask what ${name} would take`) : "Offer this"}
            </button>
            <p className="m-0 text-center text-xs opacity-75">
              {left > 0 ? `${name} will make ${left === PATIENCE ? `up to ${left}` : left} ${talk.round ? "more " : ""}offer${left === 1 ? "" : "s"}.` : "Take it, or make one last offer."}
            </p>
          </>
        )}
      </div>
    </div>
  );
}
