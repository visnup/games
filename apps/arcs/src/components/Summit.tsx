import { useEffect, useEffectEvent, useState } from "react";
import { type Campaign, type Deal, sides } from "../campaign.ts";
import { capitalize, dealt } from "../describe.ts";
import { fated } from "../fated.ts";
import type { Decision, Game } from "../game.ts";
import { Building, Piece, Whose, WithIcons } from "./Resource";
import { propose } from "../propose.ts";
import { shape, tint } from "./seats";

type Who = (s: number) => string;
const bot = fated();

/** What `from` gives in a deal: each piece as its owner's icon. */
export function Given({ game, who, from, deal }: { game: Campaign; who: Who; from: number; deal: Deal }) {
  const words = dealt(game, from, deal, who);
  const icon = (s: number, kind: string) => <Whose game={game} s={s} icon={kind} />;
  const face = () => {
    switch (deal.a) {
      case "cede": {
        const [, damaged, kind] = /^(damaged )?(city|starport)$/.exec(deal.piece) ?? [];
        return (
          <>
            {kind ? (
              <Building kind={kind as "city" | "starport"} color={tint(game, from)} damaged={!!damaged} className="inline size-[1.1em] align-[-0.2em]" />
            ) : (
              icon(from, shape(game, from, deal.piece === "damaged" ? "broken" : "ship"))
            )}{" "}
            <WithIcons text={words.replace(/^.*? at /, "at ")} />
          </>
        );
      }
      case "delegate":
        return (
          <>
            <Piece kind="agent" color={tint(game, from)} field={tint(game, from)} className="inline size-[1.1em] align-[-0.2em]" /> <WithIcons text={words.replace("an agent on ", "")} />
          </>
        );
      case "favor":
      case "owed":
        return <>{icon(deal.a === "owed" ? deal.of : from, "agent")} Favor</>;
      case "captive":
        return <>{icon(deal.of, deal.ship ? shape(game, deal.of, "ship") : "agent")} Captive</>;
      case "trophy": {
        const [, damaged, kind] = /^an? (damaged )?(agent|ship|city|starport) Trophy/.exec(words) ?? [];
        if (!kind) return <WithIcons text={capitalize(words)} />;
        return (
          <>
            {kind === "city" || kind === "starport" ? (
              <Building kind={kind} color={tint(game, deal.of)} damaged={!!damaged} className="inline size-[1.1em] align-[-0.2em]" />
            ) : (
              icon(deal.of, kind === "ship" ? shape(game, deal.of, damaged ? "broken" : "ship") : kind)
            )}{" "}
            Trophy
          </>
        );
      }
      case "invite":
        return "Empire invitation";
      default:
        return <WithIcons text={deal.a === "resource" || deal.a === "league" ? words : capitalize(words)} />;
    }
  };
  return (
    <span data-tip={["delegate", "lore", "guild"].includes(deal.a) ? undefined : capitalize(words)}>
      <span className="sr-only">{words}</span>
      <span aria-hidden>{face()}</span>
    </span>
  );
}

/** Pieces on the map, agents in the Court, and the rest. */
const group = (d: Deal) => (d.a === "cede" ? 0 : d.a === "delegate" ? 1 : 2);

const Heading = ({ game, who, s, you }: { game: Game; who: Who; s: number; you: boolean }) => (
  <span className="px-2 text-xs opacity-75">{you ? "You give" : <span style={{ color: tint(game, s) }}>{capitalize(who(s))} gives</span>}</span>
);

export type Both = [Deal[], Deal[]];

/** What each of `seats` can give the other, to add to what's `made` of a trade and take back. `fresh` marks what a counteroffer added. */
export function Sides({
  game,
  who,
  seats,
  made = [[], []],
  added,
  setAdded,
  fresh,
  disabled,
}: {
  game: Campaign;
  who: Who;
  seats: number[];
  made?: Both;
  added: Both;
  setAdded: (x: Both) => void;
  fresh?: [number, Deal];
  disabled?: boolean;
}) {
  const whole = seats.map((_, k) => [...made[k], ...added[k]]);
  const parts = whole.flatMap((side, k) => side.map((d) => ({ by: seats[k], d })));
  return (
    <div className="-mx-2 grid grid-cols-2 gap-2">
      {seats.map((s, k) => {
        const name = (d: Deal) => dealt(game, s, d, who);
        const more = Map.groupBy(game.beside(s, seats[1 - k], parts), name);
        const count = Map.groupBy(whole[k], name);
        const all = [...Map.groupBy([...game.deals(s, seats[1 - k]), ...whole[k]], name)].map(([text, [d]]) => ({ text, d }));
        const press = (text: string) => {
          const next = more.get(text)?.[0];
          const side = next ? [...added[k], next] : added[k].filter((d) => name(d) !== text);
          setAdded(k ? [added[0], side] : [side, added[1]]);
        };
        return (
          <div key={s} role="group" aria-label={k ? `${capitalize(who(s))} gives` : "You give"} className="flex min-w-0 flex-col gap-1.5">
            <Heading game={game} who={who} s={s} you={!k} />
            {[0, 1, 2].map((g) => {
              const here = all.filter(({ d }) => group(d) === g);
              return (
                here.length > 0 && (
                  <div key={g} className="flex flex-wrap gap-1">
                    {here.map(({ text, d }) => {
                      const n = count.get(text)?.length ?? 0;
                      const isNew = fresh?.[0] === k && name(fresh[1]) === text;
                      return (
                        <button
                          key={text}
                          className={`px-2 py-1 text-white disabled:opacity-40 ${n ? "bg-white/30" : "bg-white/8 enabled:hover:bg-white/20"} ${isNew ? "ring-2 ring-white/80" : ""}`}
                          aria-pressed={n > 0}
                          disabled={disabled || (!more.has(text) && !added[k].some((x) => name(x) === text))}
                          onClick={() => press(text)}
                        >
                          <Given game={game} who={who} from={s} deal={d} />
                          {n > 1 && ` ×${n}`}
                        </button>
                      );
                    })}
                  </div>
                )
              );
            })}
            {!all.length && <span className="px-2 opacity-60">Nothing</span>}
          </div>
        );
      })}
    </div>
  );
}

/** A Summit proposal in one box: whom to propose to, and what each side gives. Nothing is picked until it's proposed. */
export function Proposal({ game, who, decision, isBot, chooseAll }: { game: Campaign; who: Who; decision: Decision; isBot: (s: number) => boolean; chooseAll: (picks: number[]) => void }) {
  const me = decision.seat;
  const top = game.stack.at(-1)!;
  // part of it is picked already after an undo
  const begun = top.t === "ask" ? { to: top.to, ...sides(top) } : undefined;
  const rivals = begun ? [begun.to] : game.players.flatMap((_, s) => (s === me ? [] : [s]));
  const [to, setTo] = useState(rivals[0]);
  const [added, setAdded] = useState<Both>([[], []]);
  const made: Both = begun ? [begun.give, begun.get] : [[], []];
  const seats = [me, to];
  const whole = seats.map((_, k) => [...made[k], ...added[k]]);
  const parts = whole.flatMap((side, k) => side.map((d) => ({ by: seats[k], d })));
  const [answer, setAnswer] = useState<{ key: string; yes: boolean } | null>(null);
  const key = JSON.stringify([to, whole]);
  const ask = useEffectEvent(() => {
    const d = propose(game, decision, to, added, who);
    const next = d?.decision;
    if (!d || next?.seat !== to) return;
    const c = next.options[bot.choose(d.game, next)];
    setAnswer({ key, yes: c.kind === "answer" && c.accept });
  });
  const asks = isBot(to) && parts.length > 0;
  useEffect(() => {
    if (!asks) return;
    const wait = setTimeout(ask, 200);
    return () => clearTimeout(wait);
  }, [asks, key]);
  const rival = <span style={{ color: tint(game, to), WebkitTextStroke: "3px black", paintOrder: "stroke" }}>{capitalize(who(to))}</span>;
  return (
    <div className="-mx-2 flex flex-col gap-2 rounded-lg bg-white/5 p-2 text-sm">
      {!begun && (
        <div className="flex flex-wrap items-center gap-2">
          Propose to
          {rivals.map((s) => (
            <button
              key={s}
              className={s === to ? "primary" : "quiet"}
              style={{ background: s === to ? tint(game, s) : undefined }}
              aria-pressed={s === to}
              onClick={() => {
                setTo(s);
                setAdded([[], []]);
              }}
            >
              {capitalize(who(s))}
            </button>
          ))}
        </div>
      )}
      <Sides game={game} who={who} seats={seats} made={made} added={added} setAdded={setAdded} />
      <button
        className="primary"
        disabled={!parts.length}
        onClick={() => {
          const d = propose(game, decision, to, added, who);
          if (d) chooseAll(d.picks);
        }}
      >
        Propose to {rival}
      </button>
      {isBot(to) && (
        <p role="status" className="m-0 min-h-5 text-center text-xs opacity-75">
          {!parts.length ? "Pick what each of you gives." : answer?.key === key ? `${capitalize(who(to))} would ${answer.yes ? "accept" : "refuse"}.` : "…"}
        </p>
      )}
    </div>
  );
}

/** What each side of the proposal to answer gives. */
export function Proposed({ game, who, seat }: { game: Campaign; who: Who; seat: number }) {
  const top = game.stack.at(-1)!;
  if (top.t !== "answer" && top.t !== "consent") return null;
  const { give, get } = sides(top);
  const both = [
    { s: top.t === "consent" ? top.to : top.seat, deals: get },
    { s: top.from, deals: give },
  ];
  return (
    <div className="-mx-2 mb-2 grid grid-cols-2 gap-2 text-sm">
      {both.map(({ s, deals }) => (
        <div key={s} className="flex min-w-0 flex-col gap-1">
          <Heading game={game} who={who} s={s} you={s === seat} />
          {[...Map.groupBy(deals, (d) => dealt(game, s, d, who))].map(([name, all]) => (
            <span key={name} className="px-2">
              <Given game={game} who={who} from={s} deal={all[0]} />
              {all.length > 1 && ` ×${all.length}`}
            </span>
          ))}
          {!deals.length && <span className="px-2 opacity-60">Nothing</span>}
        </div>
      ))}
    </div>
  );
}
