import { type Ambition, AMBITIONS, byHand, type Card, MANDATE } from "../cards.ts";
import { Fragment, type ReactNode, useEffect, useEffectEvent, useMemo, useState } from "react";
import { asks, capitalize, cardName, cardTitle, cause, courtTitle, describe, FATE_NAMES, pair, place, plotter, row, starts, wasted } from "../describe.ts";
import { blocked, noRaid, type Note, surplus, why } from "../blocks.ts";
import { objective, title } from "./goals.ts";
import { type Box, type Choice, type Decision, type Face, type Game, mulberry32, type Of } from "../game.ts";
import { Campaign } from "../campaign.ts";
import { fated } from "../fated.ts";
import { defaultPolicy } from "../players.ts";
import { begun, odds } from "../odds.ts";
import { DieFace, DieSymbol, faceName, SYMBOLS } from "./Dice";
import { SEATS, shape, SUIT_COLORS, tint } from "./seats";
import { useStored } from "./stored.ts";
import { type Chip as Held, held } from "./slots.ts";
import { Swap } from "./Swap";
import { AmbitionIcon, Building, CourtName, fateImage, objectiveImage, Piece, Pip, Whose, WithIcons } from "./Resource";
import { Haggle, type Haggling } from "./Haggle";
import { Given, Proposal, Proposed } from "./Summit";

type Option = { c: Choice; i: number };
const of = <K extends Choice["kind"]>(options: Option[], kind: K) => options.filter((o) => o.c.kind === kind) as { c: Of<K>; i: number }[];

/** What a building does on a Flagship, beside its Upgrade. */
const ABOARD = {
  city: "A city here leaves your player board like any other. It opens a resource slot, or adds its Power to ambitions.",
  starport: "Attacking, your Flagship collects up to 1 die for each fresh starport on it.",
};

/** The card a lead, a play or a seize gives up. */
export const played = (c: Choice) => (c.kind === "lead" || c.kind === "play" || c.kind === "seize" ? c.card : null);

/** What a card's option does with it, in a word or two. */
export function how(c: Choice) {
  if (c.kind === "lead")
    return c.declare ? (
      <>
        …declare <AmbitionIcon a={c.declare} className="size-4" />
      </>
    ) : (
      "Lead"
    );
  if (c.kind === "play") return capitalize(c.mode);
  return c.kind === "seize" && c.reveal ? "Reveal" : "Seize";
}

/** A Flagship board's slot. */
export type Slot = { slot: number; armor: boolean };

/** Where the map stands while picking: a system, and a move's destination from it. A Slipstream has only the destination. `aboard` is a slot picked on the Flagship board instead. `battling` is set once it's a battle there, which hides the moves. `layouts` are the resources after each time they moved, the newest last. */
export type Picking = { at: number | null; to: number | null; aboard?: Slot; battling?: boolean; layouts?: Held[][] };

/** `picking` a step earlier, or null when nothing's picked. */
export const unpick = ({ at, to, aboard, layouts }: Picking): Picking | null =>
  layouts?.length ? { at, to, layouts: layouts.slice(0, -1) } : at === null && to === null && !aboard ? null : { at: to === null ? null : at, to: null };

/** The options that build or repair at a Flagship board's slot. */
export const aboard = (d: Decision, { slot, armor }: Slot): Option[] =>
  d.options.flatMap((c, i) => ((c.kind === "upgrade" || c.kind === "outfit" || c.kind === "refit" || c.kind === "dismantle") && c.slot === slot && c.armor === armor ? [{ c, i }] : []));

/** The one system a Catapult's next leg leaves from: every option is to stop or to move on from there. */
export function onward(d: Decision | null) {
  const moves = d?.options.filter((c) => c.kind === "move") ?? [];
  const from = new Set(moves.map((c) => (c as Of<"move">).from));
  return d && from.size === 1 && d.options.some((c) => c.kind === "stop") && moves.length === d.options.length - 1 ? [...from][0] : null;
}

/** The systems to light on the map: a picked system's move destinations, or else every system an option involves. */
export function lit(game: Game, d: Decision | null, { at, battling }: Picking): Set<number> {
  if (!d || battling) return new Set();
  at ??= onward(d);
  if (at !== null) return new Set(d.options.flatMap((c) => (c.kind === "move" && c.from === at ? [c.to] : [])));
  return new Set(d.options.flatMap((c) => starts(game, d.seat, c)));
}

/** What a click on system `s` picks: a destination for the picked system's ships, or a new system. */
export function pick(d: Decision | null, { at, battling }: Picking, s: number): Picking {
  at ??= onward(d);
  if (d && !battling && at !== null && s !== at && d.options.some((c) => c.kind === "move" && c.from === at && c.to === s)) return { at, to: s };
  return { at: s === at ? null : s, to: null };
}

export function Prompt({
  game,
  seat,
  who,
  decision,
  picking,
  setPicking,
  choose,
  chooseAll,
  isBot = () => false,
  isGone = () => false,
  haggling,
  seize,
  seizing,
  hints,
  battle,
  lay,
}: {
  game: Game;
  seat: number;
  who: (s: number) => string;
  decision: Decision;
  picking: Picking;
  setPicking: (p: Picking) => void;
  choose: (i: number) => void;
  /** Makes several picks in a row, like a battle's hits. */
  chooseAll?: (picks: number[]) => void;
  isBot?: (s: number) => boolean;
  isGone?: (s: number) => boolean;
  /** What's said over trades at a Summit. */
  haggling?: Haggling | null;
  /** Shows what to seize the initiative with, while that's still open. */
  seize?: () => void;
  /** Picking what to seize with, where the undo arrow is the way out. */
  seizing?: boolean;
  /** Offers the Hint, and starts a battle from its dice. */
  hints: boolean;
  /** The battle under way, under the heading. */
  battle?: ReactNode;
  /** Shows the dice a battle at `at` would roll. */
  lay?: (at: number, dice: Dice) => void;
}) {
  const options = decision.options.map((c, i) => ({ c, i })).filter(({ c }) => !(seizing && c.kind === "seize" && !c.card) && !surplus(game, seat, c));
  const { at, to, battling } = picking;
  const groups = useMemo(() => (chooseAll ? batches(game, decision) : null), [chooseAll, game, decision]);
  const turn = game.turn?.seat === seat ? game.turn : null;
  /** Whether what `c` builds arrives damaged. */
  const hurt = (c: Choice) => c.kind === "repair" || c.kind === "salve" || (c.kind === "build" && why(game, seat, c).length > 0);
  const button = ({ c, i }: Option) => {
    // an Intermission is its Act's 4th chapter, and its Fates are for the next Act
    const act = game instanceof Campaign ? game.era + +(game.chapter > 3) : 0;
    const aim = c.kind === "fate" ? objective(c.fate, act, (game as Campaign).kit) : undefined;
    const name = aim && title(aim);
    return (
      <li key={i}>
        <button className="option w-full px-2 text-left" onClick={() => choose(i)} data-stop={c.kind === "stop" || undefined} data-tip={c.kind === "upgrade" || c.kind === "outfit" ? ABOARD[c.piece] : undefined}>
          {c.kind === "fate" ? (
            <>
              {describe(game, seat, c, who).replace(FATE_NAMES[c.fate], "")}
              <span className="tip" data-tip={`The ${FATE_NAMES[c.fate]}'s Fate card`} data-card={fateImage(c.fate)}>
                {FATE_NAMES[c.fate]}
              </span>
              {name && (
                <>
                  {": "}
                  <span className="tip" data-tip={aim.replace(/\*/g, "")} data-card={objectiveImage(c.fate, act)}>
                    {name}
                  </span>
                </>
              )}
            </>
          ) : (
            <WithCards game={game} who={who} text={describe(game, seat, c, token)} seat={seat} damaged={hurt(c)} />
          )}
        </button>
      </li>
    );
  };
  const [listing, setListing] = useState(false);
  /** What to click on the map. Clicking it lists the same systems here. */
  const pointer = (hint: ReactNode, rows: [label: string, systems: number[], to: (s: number) => Picking][]) => (
    <>
      <div className="-mx-2">
        <button
          className="hint flex w-full items-center justify-between gap-2 bg-transparent px-[calc(0.5rem-1px)] text-left font-normal text-white hover:bg-white/10"
          aria-expanded={listing}
          onClick={() => setListing(!listing)}
        >
          <span>{hint}</span>
          <svg viewBox="0 0 10 10" className={`size-2 shrink-0 fill-none stroke-current stroke-2 ${listing ? "rotate-180" : ""}`} aria-hidden>
            <path d="M1 3L5 7L9 3" />
          </svg>
        </button>
      </div>
      {listing && (
        <ul className="-mx-2 my-0 flex list-none flex-col gap-1 p-0">
          {rows
            .filter(([, systems]) => systems.length)
            .map(([label, systems, to]) => (
              <Row key={label} label={label}>
                {clustered(
                  [...new Set(systems)]
                    .sort((a, b) => a - b)
                    .map((s) => ({
                      text: place(s, game),
                      button: (
                        <button key={s} className="option px-2 py-1 text-sm" onClick={() => setPicking(to(s))}>
                          <WithIcons text={place(s, game)} />
                        </button>
                      ),
                    })),
                )}
              </Row>
            ))}
        </ul>
      )}
    </>
  );
  const gone = useMemo(() => blocked(game, seat, game.stack.at(-1)!), [game, seat]);
  // each action a row: its words, then a button for each thing to do it to. Lines with nothing to pick come after, and those that end or decline last.
  const list = (from: Option[], more?: ReactNode, notes: Note[] = []) => {
    const stepped = new globalThis.Map([...Map.groupBy(from, (o) => o.c.kind)].map(([kind, o]) => [kind, steps(game, seat, who, o)]));
    const said = from.map((o) => ({ ...o, shares: stepped.get(o.c.kind) ? ([o.c.kind, ""] as [string, string]) : row(o.c, describe(game, seat, o.c, token)) }));
    // doing one thing or not, like "Resettle my Flagship" or "Keep my Flagship", reads better as two lines
    const either = options.length === 2 && !options.some((o) => o.c.kind === "done") && said.some((o) => !o.shares);
    const split = either ? said.map((o) => ({ ...o, shares: null })) : said;
    const lines = split.filter((o) => !o.shares);
    const ends = (o: Option) => ["stop", "done", "pass", "hush"].includes(o.c.kind) || (o.c.kind === "seize" && !o.c.card);
    const rows = Map.groupBy(
      split.filter((o) => o.shares),
      (o) => o.shares![0],
    );
    const rowed = ([label, shared]: [string, typeof split]) => {
      const each = stepped.get(shared[0].c.kind);
      if (each) return <Steps key={label} steps={each} options={shared} choose={choose} />;
      const at = (c: Choice) => ("system" in c && c.system) || 0;
      const buttons = shared
        .toSorted((a, b) => at(a.c) - at(b.c))
        .map(({ c, i, shares }) => {
          return {
            text: shares![1],
            button: (
              <button
                key={i}
                className={`option py-1 text-sm ${CARDS.test(shares![1]) ? "px-1" : /^(material|fuel|weapon|relic|psionic)$/.test(shares![1]) ? "px-1.5" : "px-2"}`}
                onClick={() => choose(i)}
                data-tip={c.kind === "upgrade" || c.kind === "outfit" ? ABOARD[c.piece] : undefined}
              >
                {c.kind === "force" && !("forced" in c.deal && c.deal.forced) && c.deal.a !== "forgive" ? (
                  <Given game={game as Campaign} who={who} from={c.from} deal={c.deal} />
                ) : (
                  <WithCards game={game} who={who} text={shares![1]} seat={seat} damaged={hurt(c)} />
                )}
              </button>
            ),
          };
        });
      return (
        <Row key={label} label={<WithCards game={game} who={who} text={label} seat={seat} />}>
          {clustered(buttons)}
          <Notes game={game} who={who} notes={shared.flatMap((o) => why(game, seat, o.c))} />
        </Row>
      );
    };
    const area = (o: Option) => (ends(o) ? "end" : wasted(o.c) ? "idle" : PRELUDE.has(o.c.kind) ? "prelude" : "action");
    const line = (n: Note) => (
      <li key={n.text}>
        <Notes game={game} who={who} notes={[n]} />
      </li>
    );
    const areas = (["prelude", "action", "idle", "end"] as const)
      .map((a) => {
        const here = notes.filter((n) => a === (n.id === "8.1.2" ? "idle" : "action"));
        const items = [...[...rows].filter(([, [o]]) => area(o) === a).map((r) => ({ kind: r[1][0].c.kind, item: rowed(r) })), ...lines.filter((o) => area(o) === a).map((o) => ({ kind: o.c.kind, item: button(o) }))];
        // a note goes where the options it's about would be
        const spot = (n: Note) => items.findIndex(({ kind }) => n.before?.includes(kind));
        return {
          a,
          items: [
            ...items.flatMap(({ item }, i) => [...here.filter((n) => spot(n) === i).map(line), item]),
            ...(more && a === "action" ? [<Fragment key="more">{more}</Fragment>] : []),
            ...here.filter((n) => spot(n) < 0).map(line),
          ],
        };
      })
      .filter(({ items }) => items.length);
    // a turn past its Prelude has only actions
    const named = options.some((o) => o.c.kind === "done") && areas.some(({ a }) => a === "prelude" || a === "idle");
    return areas.map(({ a, items }, i) =>
      named && a === "idle" ? (
        <li key={a} className={`has-[details:not([open])]:mb-1.5 ${i ? "mt-1.5" : ""}`}>
          <Fold label={AREAS[a]} stored="showNoEffect">
            <ul className="m-0 mt-1 flex list-none flex-col gap-1 p-0">{items}</ul>
          </Fold>
        </li>
      ) : (
        <Fragment key={a}>
          {named && <li className={`${rule} ${i ? "mt-1.5" : ""} ${AREAS[a] ? "" : "mb-1.5 [li:has(>details:not([open]))+&]:hidden"}`}>{AREAS[a]}</li>}
          {items}
        </Fragment>
      ),
    );
  };
  const source = cause(game, who);
  const header = (title: string) => (
    <>
      <div className="relative mb-2 flex min-h-[1.9rem] items-baseline justify-between gap-2 pr-14">
        <h2 className="label m-0 text-accent opacity-100">
          {title}
          {turn && (
            <>
              <br />
              {`${turn.pips} ${turn.suit} action${turn.pips === 1 ? "" : "s"} left`}
            </>
          )}
        </h2>
        {hints && decision.options.length > 1 && <Hint game={game} seat={seat} who={who} decision={decision} />}
      </div>
      {battle}
      {source && (
        <div className={`${rule} -mx-2 mb-1`}>
          <CourtName {...source} />
        </div>
      )}
    </>
  );
  if (groups && chooseAll)
    return (
      <>
        {header("Your hits")}
        <ul className="m-0 flex list-none flex-col gap-1 p-0">
          {groups.map(({ picks, sides }) => (
            <li key={picks.join()}>
              <button className="option w-full px-2 text-left" onClick={() => chooseAll(picks)}>
                {sides.map(({ seat, text }) => (
                  <span key={seat} className="block">
                    <span style={{ color: tint(game, seat) }}>{capitalize(who(seat))}</span>: {text}
                  </span>
                ))}
              </button>
            </li>
          ))}
        </ul>
      </>
    );
  const rerolls = options.flatMap(({ c, i }) => (c.kind === "reroll" ? [{ counts: [c.hits, 0, 0, 0, 0, c.blanks], i }] : c.kind === "torpedo" ? [{ counts: c.dice, i }] : []));
  if (rerolls.length === options.length && rerolls.length > 1) {
    const [{ c }] = options;
    const kind = c.kind === "reroll" ? "skirmish" : c.kind === "torpedo" && c.raid ? "raid" : "assault";
    return <Reroll header={header(`Reroll ${kind} dice?`)} kind={kind} options={rerolls} choose={choose} />;
  }
  if (options.every((o) => o.c.kind === "arrange")) {
    const { layouts = [] } = picking;
    return (
      <>
        {header(asks(game, who) ?? "Arrange your resources")}
        <Swap game={game} decision={decision} chips={layouts.at(-1) ?? held(game, seat)} setChips={(chips) => setPicking({ at: null, to: null, layouts: [...layouts, chips] })} choose={choose} />
      </>
    );
  }
  const paired = pairs(game, seat, who, options);
  if (paired.length)
    return (
      <>
        {header(asks(game, who) ?? "Swap a card")}
        <Pairs game={game} seat={seat} who={who} options={paired} choose={choose} />
        <ul className="-mx-2 my-0 mt-1 flex list-none flex-col gap-1 p-0">{options.filter((o) => !paired.some((x) => x.i === o.i)).map(button)}</ul>
      </>
    );
  if (options.some((o) => o.c.kind === "answer"))
    return (
      <>
        {header(asks(game, who) ?? "Your decision")}
        <Proposed game={game as Campaign} who={who} seat={seat} />
        <div className="-mx-2 grid grid-cols-2 gap-2">
          {of(options, "answer").map(({ c, i }) => (
            <button key={i} className="option px-2 text-center" onClick={() => choose(i)}>
              {c.accept ? "Accept" : "Refuse"}
            </button>
          ))}
        </div>
      </>
    );
  if (chooseAll && options.some((o) => o.c.kind === "offer" || o.c.kind === "ask"))
    return (
      <>
        {header(asks(game, who) ?? "Your decision")}
        {haggling && options.some((o) => o.c.kind === "offer") ? (
          <Haggle game={game as Campaign} who={who} me={seat} haggling={haggling} isBot={isBot} isGone={isGone} decision={decision} chooseAll={chooseAll} />
        ) : (
          <Proposal game={game as Campaign} who={who} decision={decision} isBot={isBot} chooseAll={chooseAll} />
        )}
        <ul className="-mx-2 my-0 mt-2 flex list-none flex-col gap-1 p-0">{list(options.filter((o) => !["offer", "ask", "add"].includes(o.c.kind)))}</ul>
      </>
    );
  if (picking.aboard)
    return (
      <>
        <div className="mb-2 flex min-h-[1.9rem] items-center pr-14">
          <h2 className="label m-0">On your Flagship</h2>
        </div>
        <ul className="-mx-2 my-0 flex list-none flex-col gap-1 p-0">
          {aboard(decision, picking.aboard).map(({ c, i }) => (
            <li key={i}>
              <button className="option w-full px-2 text-left" onClick={() => choose(i)}>
                <WithCards game={game} who={who} text={describe(game, seat, c, token)} seat={seat} />
                {(c.kind === "upgrade" || c.kind === "outfit") && <span className="block text-xs opacity-75">{ABOARD[c.piece]}</span>}
              </button>
            </li>
          ))}
        </ul>
      </>
    );
  const slips = Map.groupBy(of(options, "slipstream"), (o) => o.c.to);
  // the Judge's Chosen has the Judge's Drive too
  const drives = (o: { c: Of<"slipstream">; i: number }[]) => [...Map.groupBy(o, (x) => x.c.by)];
  const slip = at === null && to !== null && slips.get(to);
  if (slip)
    return (
      <>
        <div className="mb-2 flex min-h-[1.9rem] items-center pr-14">
          <h2 className="label m-0">
            <WithIcons text={`Slipstream to ${place(to, game)}:`} />
          </h2>
        </div>
        {drives(slip).map(([by, options]) => (
          <Move key={`slip-${to}-${by}`} options={options as unknown as { c: Of<"move">; i: number }[]} verb={by === undefined ? "Slipstream" : `Slipstream with ${who(by)}'s Drive`} choose={choose} />
        ))}
      </>
    );
  const slipping = (tos: number[]) => (
    <Row label="Slipstream to">
      {tos.map((to) => (
        <button key={to} className="option px-2 py-1 text-sm" onClick={() => setPicking({ at: null, to })}>
          <WithIcons text={`${place(to, game)}…`} color={SEATS[seat]} />
        </button>
      ))}
    </Row>
  );
  const gate = onward(decision);
  if (gate !== null && at === null)
    return (
      <>
        {header(asks(game, who) ?? "Keep moving?")}
        <div className="mb-2 flex flex-col gap-1">
          {pointer(<>{game.stack.at(-1)?.t === "catapult" ? "Catapult: continue moving" : `Move from ${place(gate, game)}`} by clicking a lit neighbor.</>, [
            ["Move ships to", of(options, "move").map((o) => o.c.to), (to) => ({ at: gate, to })],
          ])}
        </div>
        <ul className="-mx-2 my-0 flex list-none flex-col gap-1 p-0">{of(options, "stop").map(button)}</ul>
      </>
    );
  if (at === null) {
    const moves = of(options, "move");
    const battles = of(options, "battle");
    const event = of(options, "event")[0];
    const rest = options.filter((o) => !["move", "battle", "slipstream"].includes(o.c.kind) && !played(o.c) && o.c.kind !== "event");
    const cards = Map.groupBy(
      options.filter((o) => played(o.c)),
      (o) => cardName(played(o.c)!),
    );
    const ambitions = AMBITIONS.filter((a) => of(options, "lead").some((o) => o.c.declare === a));
    const lead = options.some((o) => o.c.kind === "play") ? game.played[0] : undefined;
    const top = game.stack.at(-1);
    const artifact = top?.t === "heir" && game.trove!.offers[top.seat].artifact;
    return (
      <>
        {header(lead ? `Follow ${who(lead.seat)}’s ${lead.card.number} ${lead.card.suit}` : seizing ? "Seize the initiative with…" : artifact ? "Pick a leader" : (asks(game, who) ?? "Your decision"))}
        {artifact && (
          <p className="mt-0 mb-2 text-sm">
            Your artifact is <CourtName name={cardTitle(artifact)} id={artifact} />.
          </p>
        )}
        {seize && (
          <button className="-mx-2 mb-2.5 w-[calc(100%+1rem)] bg-white/8 px-2 text-left text-[0.9rem] text-white hover:bg-white/20" onClick={seize}>
            Seize the initiative…
          </button>
        )}
        {(moves.length > 0 || battles.length > 0) && (
          <div className="mb-2 flex flex-col gap-1">
            {pointer(<>{capitalize([moves.length && "move ships", battles.length && "battle"].filter(Boolean).join(" or "))}: click a lit system on the map.</>, [
              ["Move ships from", moves.map((o) => o.c.from), (at) => ({ at, to: null })],
              ["Battle at", battles.map((o) => o.c.system), (at) => ({ at, to: null, battling: true })],
            ])}
          </div>
        )}
        <ul className="-mx-4 my-0 flex max-h-[28rem] list-none flex-col gap-1 overflow-y-auto px-2 py-0">
          {/* as wide as the ambitions' columns in `Leads` */}
          {ambitions.length > 0 && (
            <li className="-mb-0.5 min-w-max self-end text-xs opacity-60" style={{ width: `${ambitions.length * 1.75 - 0.125}rem` }}>
              …and declare
            </li>
          )}
          {[...cards]
            .sort(([, a], [, b]) => byHand(played(a[0].c)!, played(b[0].c)!))
            .map(([name, plays]) => (
              <Row key={name} label={<Suited card={played(plays[0].c)!} seat={seat} />}>
                {plays[0].c.kind === "lead" ? (
                  <Leads plays={plays} ambitions={ambitions} choose={choose} />
                ) : (
                  plays.map(({ c, i }) => (
                    <button key={i} className="option px-2 py-1 text-sm" onClick={() => choose(i)}>
                      {how(c)}
                    </button>
                  ))
                )}
              </Row>
            ))}
          {event && (
            <Row label={<Suited card={event.c.card} seat={seat} />}>
              <button className="option px-2 py-1 text-sm" onClick={() => choose(event.i)}>
                {describe(game, seat, event.c, who).replace(" an event card", "")}
              </button>
            </Row>
          )}
          {list(rest, slips.size > 0 && slipping([...slips.keys()]), gone)}
        </ul>
      </>
    );
  }
  const from = of(options, "move").filter((o) => o.c.from === at);
  const into = of(options, "move").filter((o) => o.c.to === at);
  const battles = of(options, "battle").filter((o) => o.c.system === at && !o.c.cadre);
  const rest = options.filter((o) => !["move", "slipstream"].includes(o.c.kind) && (o.c.kind !== "battle" || o.c.cadre) && starts(game, seat, o.c).includes(at));
  const away = [...slips].flatMap(([to, slip]) => (slip.some((o) => starts(game, seat, o.c).includes(at)) ? [to] : []));
  const sources = [...new Set(into.map((o) => o.c.from))];
  const moves = from.filter((o) => o.c.to === to);
  const here = place(at, game);
  const only = !battles.length && !rest.length && !away.length;
  return (
    <>
      <div className="mb-2 flex min-h-[1.9rem] items-center pr-14">
        <h2 className="label m-0">
          <WithIcons text={to !== null && moves.length ? `Move from ${here} to ${place(to, game)}:` : from.length && only ? `Move from ${here} to…` : capitalize(here)} />
        </h2>
      </div>
      {to !== null && moves.length ? (
        <Move
          key={`${at}-${to}`}
          options={moves}
          note={
            game.is(seat, "LEAD05") &&
            game.fresh[at!][seat] + game.damaged[at!][seat] > 2 && <Notes game={game} who={who} notes={[{ id: "LEAD05", text: "Disorganized: you can't move more than 2 ships at a time." }]} className="" />
          }
          choose={choose}
        />
      ) : (
        <div className="flex flex-col gap-3">
          {!battling && from.length > 0 && (
            <div className="flex flex-col gap-1">
              {pointer(
                <>
                  {only ? "Click" : "Move ships from here: click"} a lit neighbor.
                  {gate === null && game.catapults(seat, at) && " Catapult will allow you to keep moving within one action."}
                </>,
                [["Move ships to", from.map((o) => o.c.to), (to) => ({ at, to })]],
              )}
            </div>
          )}
          {!battling && sources.length > 0 && (
            <ul className="-mx-2 my-0 flex list-none flex-col gap-1 p-0">
              <Row label="Move ships in from">
                {sources.map((s) => (
                  <button key={s} className="option px-2 py-1 text-sm" onClick={() => setPicking({ at: s, to: at })}>
                    <WithIcons text={place(s, game)} />
                  </button>
                ))}
              </Row>
            </ul>
          )}
          {battles.length > 0 && (
            <Battle
              key={at}
              hints={hints}
              game={game}
              who={who}
              decision={decision}
              options={battles}
              choose={choose}
              lay={(dice) => {
                lay?.(at, dice);
                if (dice.assault + dice.skirmish + dice.raid && !battling) setPicking({ ...picking, battling: true });
              }}
            />
          )}
          {(battling ? 0 : away.length) + rest.length > 0 && <ul className="-mx-2 my-0 flex list-none flex-col gap-1 p-0">{list(rest, !battling && away.length > 0 && slipping(away))}</ul>}
          {!from.length && only && !sources.length && <p className="m-0 text-sm opacity-75">Nothing to do here.</p>}
        </div>
      )}
    </>
  );
}

/** A note's words, with each `{1}` as seat 1's name. */
const Named = ({ game, who, text }: { game: Game; who: (s: number) => string; text: string }) => (
  <>
    {text.split(/\{(\d)\}/).map((x, i) =>
      i % 2 ? (
        <span key={i} style={{ color: tint(game, +x) }}>
          {capitalize(who(+x))}
        </span>
      ) : (
        <WithIcons key={i} text={x} />
      ),
    )}
  </>
);

/** Why something can't be done or brings less, under what it's about. */
function Notes({ game, who, notes, className = "px-2 pb-1" }: { game: Game; who: (s: number) => string; notes: Note[]; className?: string }) {
  const lines = new globalThis.Map(notes.map((n) => [n.text, n.id]));
  if (!lines.size) return null;
  return (
    <span className={`block w-full text-xs opacity-75 ${className}`}>
      {[...lines].map(([line, id]) => {
        // a leader's ability, which isn't the card's name
        const [, ability, rest] = (id.startsWith("LEAD") && line.match(/^(\w+)(:.*)$/)) || [null, null, line];
        return (
          <Fragment key={line}>
            {ability && <CourtName name={ability} id={id} />}
            <Named game={game} who={who} text={rest} />{" "}
          </Fragment>
        );
      })}
    </span>
  );
}

/** A small label with a line after it. */
const rule = "label flex shrink-0 items-center gap-2 px-2 text-xs opacity-60 after:h-px after:flex-1 after:bg-current after:opacity-30";

/** A section that opens under its label. This browser remembers whether it's open, as `stored`. */
function Fold({ label, stored, className = "", children }: { label: ReactNode; stored: string; className?: string; children: ReactNode }) {
  const [open, setOpen] = useStored(stored);
  return (
    <details className="group" open={open}>
      <summary className={`${rule} cursor-pointer hover:opacity-100 [&::-webkit-details-marker]:hidden ${className}`} onClick={(e) => (e.preventDefault(), setOpen(!open))}>
        {label}
        <svg viewBox="0 0 10 10" className="size-2 fill-none stroke-current stroke-2 group-open:rotate-180" aria-hidden>
          <path d="M1 3L5 7L9 3" />
        </svg>
      </summary>
      {children}
    </details>
  );
}
const AREAS = { prelude: "Prelude", action: "Actions", idle: "No effect", end: null };
/** What only a Prelude offers in a turn. */
const PRELUDE = new Set<Choice["kind"]>(["spend", "prelude", "golem", "banner", "flip", "pilgrim"]);

/** A row's buttons. A long list of systems gets a line for each cluster, unless most clusters have only one or two. Pieces at systems fill a line sooner. */
function clustered(buttons: { text: string; button: ReactNode }[]) {
  const clusters = Map.groupBy(buttons, (b) => b.text.match(/^(?:a (?:city|starport|ship) at )?(\d) \w+/i)?.[1]);
  const [many, each] = /^\d/.test(buttons[0].text) ? [9, 3] : [4, 2];
  if (clusters.has(undefined) || clusters.size < 2 || buttons.length < many || buttons.length < each * clusters.size) return buttons.map((b) => b.button);
  return (
    <span className="flex max-w-[85%] flex-col gap-1">
      {[...clusters].map(([k, group]) => (
        <span key={k} className="flex flex-wrap gap-1">
          {group.map((b) => b.button)}
        </span>
      ))}
    </span>
  );
}

/** An action: its words, then its buttons. */
const Row = ({ label, children }: { label: ReactNode; children: ReactNode }) => (
  <li className="flex flex-wrap items-start justify-end gap-1">
    <span className="mr-auto py-1 pl-2 text-sm">{label}</span>
    {children}
  </li>
);

type Step = { label: string; key: string; face: ReactNode; tip?: string };

/** An action's picks, one after another: what each option picks at each step. Null for other actions. */
function steps(game: Game, seat: number, who: (s: number) => string, options: Option[]) {
  const at = (s: number) => <WithIcons text={place(s, game)} />;
  const whose = (s: number, icon?: string) => <Whose game={game} s={s} name={`${capitalize(who(s))}${icon ? "’s" : ""}`} icon={icon} />;
  const ambition = (a: Box) => ({ key: a, face: <AmbitionIcon a={a} className="block size-4" />, tip: capitalize(a) });
  const pays = options.some((o) => o.c.kind === "captive" && o.c.resource);
  const all = new globalThis.Map<number, Step[]>();
  for (const { c, i } of options) {
    if (c.kind === "bunker" && c.rival !== null)
      all.set(i, [
        { label: "Build a Bunker at", key: `${c.system}`, face: at(c.system) },
        { label: "capturing", key: `${c.rival}`, face: whose(c.rival, "agent"), tip: `An agent of ${who(c.rival)}` },
      ]);
    if (c.kind === "agenda") {
      const { first, second } = (game as Campaign).markers[c.marker];
      all.set(i, [
        { label: "Declare", ...ambition(c.ambition) },
        { label: "for", key: `${c.marker}`, face: `${first}/${second}` },
      ]);
    }
    if (c.kind === "captive")
      all.set(i, [
        {
          label: "Return",
          key: `${c.owner} ${c.crate} ${c.ship}`,
          face: c.crate ? <WithIcons text={`Captive ${c.crate}`} /> : whose(c.owner, c.ship ? "ship" : "agent"),
          tip: c.crate ? undefined : `A Captive${c.ship ? " ship" : ""} of ${who(c.owner)}`,
        },
        ...(pays ? [{ label: "for", key: `${c.resource}`, face: c.resource ? <WithIcons text={c.resource} /> : "Nothing" }] : []),
      ]);
    if (c.kind === "charm") {
      const give = /^Discard (.*) to gain/.exec(describe(game, seat, c, who))![1];
      all.set(i, [
        { label: "Discard", key: give, face: <WithIcons text={give} /> },
        { label: "to gain", key: c.gain, face: <WithIcons text={c.gain} /> },
      ]);
    }
    if (c.kind === "scheme")
      all.set(i, [
        { label: "Refill the Court with", key: `${c.card}`, face: <WithIcons text={courtTitle(game, game.players[seat].guild[c.card])} /> },
        { label: "placing a Conspiracy on", ...ambition(c.box) },
      ]);
    if (c.kind === "foil")
      all.set(i, [
        { label: "Guess Conspiracy", key: `${c.plot}`, face: `${c.plot + 1}` },
        { label: "is", key: `${c.of}`, face: <span style={{ color: SEATS[c.of] }}>{capitalize(plotter(game, c.of, who))}’s</span> },
      ]);
    if (c.kind === "spy")
      all.set(i, [
        { label: "Give", key: cardName(c.card), face: <Chip card={c.card} seat={seat} className={INLINE} />, tip: capitalize(cardName(c.card).replace(/ ✦+/, "")) },
        { label: "to", key: `${c.to}`, face: whose(c.to) },
      ]);
    if (c.kind === "salve")
      all.set(i, [
        { label: "Repair", key: `${c.owner}`, face: whose(c.owner, "broken"), tip: `A ship of ${who(c.owner)}` },
        { label: "at", key: `${c.system}`, face: at(c.system) },
      ]);
    if (c.kind === "refit" && c.owner !== undefined) {
      const piece = /^Repair (.*) on /.exec(describe(game, seat, c, who))![1];
      all.set(i, [
        { label: "Repair", key: piece, face: <WithIcons text={piece} /> },
        { label: "on", key: `${c.owner}`, face: whose(c.owner, "flagship"), tip: `${capitalize(who(c.owner))}’s Flagship` },
      ]);
    }
    if (c.kind === "fief" && c.system !== undefined)
      all.set(i, [
        { label: "Claim a Fief over", key: `${c.card}`, face: <WithIcons text={courtTitle(game, game.court[c.card].card)} /> },
        { label: "with a Seat at", key: `${c.system} ${c.slot}`, face: at(c.system) },
      ]);
    if (c.kind === "rifles") {
      const dice = c.dice ?? Math.min(6, game.shots(seat, c.system));
      all.set(i, [
        { label: "Fire rifles from", key: `${c.system}`, face: at(c.system) },
        {
          label: "at",
          key: `${c.defender} ${c.target}`,
          face: (
            <>
              {whose(c.defender)} in {at(c.target)}
            </>
          ),
        },
        { label: "with", key: `${dice}`.padStart(2), face: `${dice} ${dice === 1 ? "die" : "dice"}` },
      ]);
    }
  }
  return all.size === options.length ? all : null;
}

/** A row for each of an action's steps, which waits for the ones before it. The last pick takes the action. A step with one choice is words, since it just happens. */
function Steps({ steps, options, choose }: { steps: globalThis.Map<number, Step[]>; options: Option[]; choose: (i: number) => void }) {
  const every = options.map((o) => ({ i: o.i, steps: steps.get(o.i)! }));
  const among = (k: number, picked: string[]) =>
    [...new Map(every.filter((o) => picked.every((key, j) => o.steps[j].key === key)).map((o) => [o.steps[k].key, o.steps[k]])).values()].sort((a, b) => (k > 1 ? a.key.localeCompare(b.key) : 0));
  const fixed = every[0].steps.map((_, k) => among(k, []).length === 1 && (k > 0 || every.length > 1));
  const fill = (picks: string[]): string[] => (fixed[picks.length] ? fill([...picks, every[0].steps[picks.length].key]) : picks);
  const [picked, setPicked] = useState(() => fill([]));
  const pick = (k: number, key: string) => {
    const next = fill([...picked.slice(0, k), key]);
    const done = next.length === every[0].steps.length && every.find((o) => o.steps.every((x, j) => x.key === next[j]));
    if (done) choose(done.i);
    else setPicked(next);
  };
  return (
    <>
      {every[0].steps.map(({ label }, k) => {
        const waits = picked.length < k && !fixed[k];
        // what a later step offers can depend on the picks before it
        const shown = among(k, waits ? [] : picked.slice(0, k));
        const same = !waits || among(0, []).every((x) => among(k, [x.key]).length === shown.length);
        return (
          <Row
            key={label}
            label={
              <span className={`${k ? "pl-4" : ""} ${waits ? "opacity-40" : ""}`}>
                {k ? `…${label}` : label}
                {fixed[k] && <span data-tip={shown[0].tip}> {shown[0].face}</span>}
              </span>
            }
          >
            {same &&
              !fixed[k] &&
              shown.map(({ key, face, tip }) => (
                <button
                  key={key}
                  className={`px-2 py-1 text-sm text-white disabled:opacity-40 ${picked[k] === key ? "bg-white/30" : "bg-white/8 enabled:hover:bg-white/20"}`}
                  disabled={waits}
                  aria-pressed={picked[k] === key}
                  aria-label={tip}
                  data-tip={tip}
                  onClick={() => pick(k, key)}
                >
                  {face}
                </button>
              ))}
          </Row>
        );
      })}
    </>
  );
}

/** A `Chip` among words, centered on their capitals, or in its button. */
const INLINE = "relative -top-[0.11rem] in-[button]:top-0 -my-1 h-6 align-middle";

/** An action card's top edge: its textured stripe, number, and pips, as tall as `className` says. */
function Chip({ card, seat, className }: { card: Card; seat: number; className: string }) {
  const suit = card.event ? "event" : card.suit;
  const color = card.mandate ? SEATS[seat] : SUIT_COLORS[suit];
  return (
    <span
      role="img"
      aria-label={cardName(card)}
      className={`inline-flex w-[4.5rem] items-center gap-0.5 rounded-sm pl-[1.4rem] ${className}`}
      style={{
        background: `linear-gradient(to right, transparent 1.32rem, white 1.32rem ${2.4 + card.pips * 0.4}rem, transparent ${2.9 + card.pips * 0.4}rem), url(/suits/${suit}.svg) 0 38% / 100% auto no-repeat, ${color}`,
        color: `oklch(from ${color} min(l, 0.55) c h)`,
      }}
    >
      <span className="w-4 text-center font-display text-xl leading-none font-bold">{card.mandate || card.event ? <span className="text-base">{card.event ? "E" : "M"}</span> : card.number}</span>
      <span className="flex -space-x-[0.1rem]">
        {Array.from({ length: card.pips }, (_, i) => (
          <Pip key={i} className={`size-[0.5rem] ${card.pips === 1 ? "" : i % 2 ? "translate-y-[0.2rem]" : "-translate-y-[0.2rem]"}`} />
        ))}
      </span>
    </span>
  );
}

const Suit = ({ card }: { card: Card }) => (
  <span className="text-xs" aria-hidden>
    {card.mandate ? "Mandate" : card.event ? "event" : card.suit}
  </span>
);

/** A card's chip, then its suit. */
const Suited = ({ card, seat }: { card: Card; seat: number }) => (
  <span className="-my-1 -ml-2 flex items-center gap-1.5">
    <Chip card={card} seat={seat} className="h-7" />
    <Suit card={card} />
  </span>
);

const CARDS = /((?:\d [a-z]+|(?:the )?Mandate) ✦+|(?:(?:an|the Machine's) )?Event card)/i;

/** The card `cardName` calls `name`. */
function named(name: string): Card {
  const pips = name.split("✦").length - 1;
  const [, number, suit] = /(\d) ([a-z]+)/.exec(name) ?? [];
  return suit ? { suit: suit as Card["suit"], number: +number, pips } : pips ? MANDATE : { suit: "administration", number: 0, pips, event: true };
}

/** Names seat `s` in words for `WithCards`, which puts the name in its color. */
const token = (s: number) => `{${s}}`;
/** An agent, another piece, or just the name of a `token`'s seat, and a piece of the Empire's, the Judge's, the Free States' or the Blight's. */
const OWNED = /(an agent of \{-?\d\}|\{-?\d\}(?:'s(?: (?:ship|Flagship|city|starport)\b)?)?|an Imperial ship\b|a Judge's ship\b|a free (?:city|starport)\b|^Blight(?= at\b))/i;

/** `text` with each action card `cardName` names as a chip, each `token` as its seat's name, that seat's piece as its icon, and the rest as `WithIcons` has it. */
function WithCards({ game, who, text, seat, damaged }: { game: Game; who: (s: number) => string; text: string; seat: number; damaged?: boolean }) {
  const owned = (words: string, first: boolean) => {
    const at = /\{(-?\d)\}/.exec(words)?.[1];
    const s = at ? +at : /imperial/i.test(words) ? game.n : /blight/i.test(words) ? game.n + 1 : /free/i.test(words) ? game.n + 2 : (game as Campaign).judge(seat);
    const piece = /^blight$/i.test(words) ? "ship" : /(agent|ship|Flagship|city|starport)(?= of|$)/.exec(words)?.[1].toLowerCase();
    const plain = words.replace(/\{.*\}/, who(s));
    if (!piece) return <Whose game={game} s={s} name={first ? capitalize(plain) : plain} />;
    const name = at && piece !== "agent" ? `${who(s)}’s` : undefined;
    return (
      <span role="img" aria-label={plain} data-tip={capitalize(plain)}>
        {piece === "city" || piece === "starport" ? (
          <>
            <Whose game={game} s={s} name={name} /> <Building kind={piece} color={tint(game, s)} damaged={damaged} className="inline size-[1.1em] align-[-0.2em]" />
          </>
        ) : (
          <Whose game={game} s={s} name={name} icon={piece === "ship" ? shape(game, s, damaged ? "broken" : "ship") : piece} />
        )}
      </span>
    );
  };
  return text.split(CARDS).map((run, i) =>
    i % 2 ? (
      <span key={i} data-tip={capitalize(run.replace(/ ✦+/, ""))}>
        <Chip card={named(run)} seat={seat} className={INLINE} />
      </span>
    ) : (
      run.split(OWNED).map((words, k, all) => <Fragment key={`${i} ${k}`}>{k % 2 ? owned(words, !i && k === 1 && !all[0]) : <WithIcons text={words} color={SEATS[seat]} damaged={damaged} />}</Fragment>)
    ),
  );
}

/** Hand order, with the Event cards last. */
const last = (a: Card, b: Card) => +!!a.event - +!!b.event || byHand(a, b);

type Paired = { i: number; text: string; picks: string[]; heads: string[] };

/** The options that pick one thing from each of two lists, unless a list of one leaves a row of buttons. */
function pairs(game: Game, seat: number, who: (s: number) => string, options: Option[]): Paired[] {
  const out = options.flatMap(({ c, i }) => {
    const text = describe(game, seat, c, who);
    const found = pair(c, text);
    return found ? [{ i, text, ...found }] : [];
  });
  const lone = [0, 1].some((k) => new Set(out.map((x) => x.picks[k])).size < 2);
  return out.length < 2 || (lone && !CARDS.test(out[0].picks[0])) ? [] : out;
}

/** Two lists side by side, to pick one from each. */
function Pairs({ game, seat, who, options, choose }: { game: Game; seat: number; who: (s: number) => string; options: Paired[]; choose: (i: number) => void }) {
  const list = (k: number, from: Paired[]) => {
    const names = [...new Set(from.map((o) => o.picks[k]))];
    return CARDS.test(names[0]) ? names.sort((a, b) => last(named(a), named(b))) : names;
  };
  const [first, second] = [list(0, options), list(1, options)];
  const [picked, setPicked] = useState(() => [first, second].map((side) => (side.length === 1 ? side[0] : null)));
  // a planet takes only its own type's Outrage, so the second list can wait on the first
  const full = options.length === first.length * second.length;
  const goes = (name: string | null) => list(1, full ? options : options.filter((o) => o.picks[0] === name));
  const sides = [first, goes(picked[0])];
  const match = options.find((o) => o.picks.every((x, k) => x === picked[k]));
  const pick = (k: number, name: string) => setPicked(k ? [picked[0], name] : [name, goes(name).find((x) => x === picked[1]) ?? null]);
  const face = (name: string) => {
    if (CARDS.test(name))
      return (
        <>
          <Chip card={named(name)} seat={seat} className="h-6" />
          <Suit card={named(name)} />
        </>
      );
    const resource = /^(material|fuel|weapon|relic|psionic)\b/.exec(name)?.[0];
    const owner = game.players.findIndex((_, s) => name.replace(/'s$/, "") === who(s));
    return (
      <span className="px-1 text-sm" style={{ color: owner < 0 ? undefined : tint(game, owner) }}>
        <WithIcons text={resource ? name : capitalize(name)} />
        {resource && <span aria-hidden> {resource.replace(/^./, (x) => x.toUpperCase())}</span>}
      </span>
    );
  };
  return (
    <div className="-mx-2 grid grid-cols-2 gap-x-2 gap-y-1">
      {sides.map((side, k) => (
        <div key={k} role="group" aria-label={options[0].heads[k]} className="flex flex-col gap-1">
          <span className="px-2 text-xs opacity-60">{options[0].heads[k]}</span>
          {side.map((name) => {
            const on = picked[k] === name;
            return (
              <button key={name} className={`flex items-center gap-1.5 p-1 text-white ${on ? "bg-white/30" : "bg-white/8 hover:bg-white/20"}`} aria-label={name} aria-pressed={on} onClick={() => pick(k, name)}>
                {face(name)}
              </button>
            );
          })}
        </div>
      ))}
      <button className="primary col-span-2" disabled={!match} onClick={() => match && choose(match.i)}>
        {match ? <WithCards game={game} who={who} text={match.text} seat={seat} /> : "Pick one from each side"}
      </button>
    </div>
  );
}

/** A card's leads: on its own, then declaring each of the hand's `ambitions`, which keeps its column from card to card. */
const Leads = ({ plays, ambitions, choose }: { plays: Option[]; ambitions: Ambition[]; choose: (i: number) => void }) => (
  <span className="grid gap-x-0.5" style={{ gridTemplateColumns: `auto ${ambitions.map(() => "1.625rem").join(" ")}` }}>
    {plays.map(({ c, i }) => {
      const a = c.kind === "lead" ? c.declare : undefined;
      const says = a ? `Lead and declare ${capitalize(a)}` : undefined;
      return (
        <button
          key={i}
          className={`option py-1 text-sm ${a ? "px-0" : ambitions.length ? "mr-1 px-2" : "px-2"}`}
          style={{ gridColumn: a ? ambitions.indexOf(a) + 2 : 1 }}
          onClick={() => choose(i)}
          aria-label={says}
          data-tip={says}
        >
          {a ? <AmbitionIcon a={a} className="size-4" /> : "Lead"}
        </button>
      );
    })}
  </span>
);

const campaignBot = fated();

/** What Medium, or `fated` in a campaign, would pick here. */
function Hint({ game, seat, who, decision }: { game: Game; seat: number; who: (s: number) => string; decision: Decision }) {
  const [shown, setHint] = useState<{ decision: Decision; text: string } | null>(null);
  const hint = shown?.decision === decision ? shown.text : null;
  return (
    <>
      <button
        className="quiet text-sm"
        aria-expanded={hint !== null}
        onClick={() => {
          if (hint) return setHint(null);
          const copy = game.clone();
          copy.rng = mulberry32(1);
          copy.exact = false;
          const c = decision.options[(game instanceof Campaign ? campaignBot : defaultPolicy).choose(copy, decision)];
          setHint({ decision, text: describe(game, seat, c, who) });
        }}
      >
        Hint
      </button>
      {hint && (
        <span role="status" className="absolute top-3.5 right-28 left-0 z-20 ml-auto w-fit -translate-y-1/2 rounded-md bg-neutral-950 px-2 py-1 text-xs leading-snug shadow-lg">
          <WithIcons text={hint} />
        </span>
      )}
    </>
  );
}

/** The die whose faces a count shows. */
const DIE: Record<string, keyof Dice> = { "Assault dice": "assault", "Skirmish dice": "skirmish", "Raid dice": "raid" };

function Stepper({ label, icon, value, max, none, onChange }: { label: string; icon?: ReactNode; value: number; max: number; none?: ReactNode; onChange: (n: number) => void }) {
  const shown = label.replace(/ dice$/, "");
  if (!max && none)
    return (
      <div className="flex min-h-7 items-center justify-between gap-2 text-sm">
        {shown}
        <span className="text-right opacity-75">{none}</span>
      </div>
    );
  // With Imperial ships, Without a Catapult
  if (label.startsWith("With"))
    return (
      <label className="flex min-h-7 items-center justify-between gap-2 text-sm">
        {label}
        <input type="checkbox" className="size-4" checked={value > 0} onChange={(e) => onChange(+e.target.checked)} />
      </label>
    );
  const die = DIE[label];
  return (
    <div role="group" aria-label={label} className={`items-center text-sm ${die ? "grid grid-cols-[1fr_auto_1fr] gap-1" : "flex gap-2"}`}>
      {icon}
      <span className="mr-auto">{shown}</span>
      {die && (
        <span className="flex gap-0.5">
          {[0, 1, 2, 3, 4, 5].map((face) => (
            <span key={face} role="img" aria-label={faceName(die, face)} data-tip={faceName(die, face)} className="flex">
              <DieFace kind={die} face={face} className="size-5" />
            </span>
          ))}
        </span>
      )}
      <span className="flex items-center justify-end gap-1">
        <button className="quiet size-7 p-0" aria-label={`Fewer ${label}`} disabled={value <= 0} onClick={() => onChange(value - 1)}>
          −
        </button>
        <span className="font-numbers w-6 text-center text-lg">{value}</span>
        <button className="quiet size-7 p-0" aria-label={`More ${label}`} disabled={value >= max} onClick={() => onChange(value + 1)}>
          +
        </button>
      </span>
    </div>
  );
}

/** A move's counts: the player's ships, then a campaign's Imperial ships, the Judge's ships and the Flagship. */
const SHIPS: [string, (c: Of<"move">) => number][] = [
  ["Fresh ships", (c) => c.fresh],
  ["Damaged ships", (c) => c.damaged],
  ["Fresh Imperial ships", (c) => c.imperial?.[0] ?? 0],
  ["Damaged Imperial ships", (c) => c.imperial?.[1] ?? 0],
  ["Fresh Judge's ships", (c) => (c.judged ? c.judged[0] - +!!c.judged[2] : 0)],
  ["Damaged Judge's ships", (c) => c.judged?.[1] ?? 0],
  ["Flagship", (c) => +!!c.flagship],
  ["Judge's Flagship", (c) => +!!c.judged?.[2]],
  ["Without a Catapult", (c) => +!!c.plain],
];
/** A battle's dice, then whether a campaign's Imperial ships and the Judge's ships join. Rogue Admirals count the Imperial ones. */
const DICE: [string, (c: Of<"battle">) => number][] = [
  ["Assault dice", (c) => c.assault],
  ["Skirmish dice", (c) => c.skirmish],
  ["Raid dice", (c) => c.raid],
  ["With Imperial ships", (c) => +!!(c.imperial && !c.escort)],
  ["Fresh Imperial ships", (c) => c.escort?.[0] ?? 0],
  ["Damaged Imperial ships", (c) => c.escort?.[1] ?? 0],
  ["With the Judge's ships", (c) => +!!c.judged],
];

/** Counts to step for `options`, `dims` of each: those any option has, starting from `start`'s, and the option they match. `none` says why a label's count can only be 0. */
function useCounts<C>(options: { c: C; i: number }[], dims: [string, (c: C) => number][], start: C, none: Record<string, ReactNode> = {}) {
  const [counts, setCounts] = useState(() => dims.map(([, f]) => f(start)));
  const shown = dims.flatMap(([label, f], k) => {
    const max = Math.max(...options.map((o) => f(o.c)));
    return k === 0 || max > 0 || none[label] ? [{ label, k, max }] : [];
  });
  const match = options.find((o) => dims.every(([, f], k) => f(o.c) === counts[k]));
  // dice share one limit, so each kind's most depends on the rest
  const most = (k: number) => Math.max(...options.filter((o) => dims.every(([, f], j) => j === k || f(o.c) === counts[j])).map((o) => dims[k][1](o.c)));
  const steppers = shown.map(({ label, k, max }) => (
    <Stepper key={label} label={label} none={!max && none[label]} value={counts[k]} max={label in DIE ? most(k) : max} onChange={(v) => setCounts(counts.map((x, j) => (j === k ? v : x)))} />
  ));
  return { match, steppers, counts, setCounts };
}

/** How many fresh and damaged ships to move to `to`. */
function Move({ options, verb = "Move", note, choose }: { options: { c: Of<"move">; i: number }[]; verb?: string; note?: ReactNode; choose: (i: number) => void }) {
  const most = options.reduce((a, o) => (o.c.fresh > a.c.fresh || (o.c.fresh === a.c.fresh && o.c.damaged < a.c.damaged) ? o : a));
  const { match, steppers } = useCounts(options, SHIPS, most.c);
  return (
    <div className="flex flex-col gap-2">
      {steppers}
      {note}
      <button className="primary" disabled={!match} onClick={() => match && choose(match.i)}>
        {verb}
      </button>
    </div>
  );
}

export type Dice = Record<"assault" | "skirmish" | "raid", number>;

/** The chance of at least so many of each symbol, a row each. The rows are all there before any dice, so the buttons above don't move as you pick. An intercept's row says how many hits it lands. */
function Odds({ dice, limit, raids, intercept }: { dice: Dice; limit: number; raids: boolean; intercept: number }) {
  const rows = Object.entries(odds(dice)).filter(([k]) => raids || (k !== "building" && k !== "key")) as [keyof Face, number[]][];
  const most = Math.max(0, ...rows.map(([, chances]) => chances.filter((p) => p >= 0.01).length));
  // 8 columns fit, so many dice skip some counts
  const step = Math.ceil(most / 8);
  const counts = Array.from({ length: step && Math.ceil(most / step) }, (_, i) => 1 + i * step);
  return (
    <table className="-mx-0.5 mt-1 w-[calc(100%+0.25rem)] table-fixed border-separate border-spacing-0.5 text-center text-xs">
      <thead>
        <tr className="opacity-60">
          <th className="h-3 w-5 p-0" aria-label="Symbol" />
          {counts.map((n) => (
            <th key={n} className="p-0 leading-3 font-normal">
              {n}+
            </th>
          ))}
          {!most && <th />}
        </tr>
      </thead>
      <tbody>
        {rows.map(([symbol, chances], i) => {
          const names = SYMBOLS.find(([k]) => k === symbol)![2];
          return (
            <tr key={symbol}>
              <th className="p-0" aria-label={names} data-tip={capitalize(names)}>
                <DieSymbol symbol={symbol} className="block size-4" />
              </th>
              {!most && !i && (
                <td rowSpan={rows.length} className="p-0 pr-5.5 text-sm opacity-75">
                  Choose up to {limit} {limit === 1 ? "die" : "dice"}.
                </td>
              )}
              {counts.map((n) => {
                const p = chances[n - 1] ?? 0;
                return p >= 0.005 ? (
                  <td key={n} className="rounded-sm p-0" style={{ background: `rgb(255 255 255 / ${0.04 + 0.3 * p})` }}>
                    {Math.round(100 * p)}%
                  </td>
                ) : symbol === "intercept" && n === counts[1] ? (
                  <td key={n} colSpan={counts.length - 1} className="p-0 pl-1 text-left opacity-75">
                    for {intercept} {intercept === 1 ? "hit" : "hits"}
                  </td>
                ) : null;
              })}
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

/** Whom to battle here, and with which dice. It starts with no dice, against whom the default player would battle, or with hints off whom the most dice can. */
function Battle({
  hints,
  game,
  who,
  decision,
  options,
  choose,
  lay,
}: {
  hints: boolean;
  game: Game;
  who: (s: number) => string;
  decision: Decision;
  options: { c: Of<"battle">; i: number }[];
  choose: (i: number) => void;
  lay?: (dice: Dice) => void;
}) {
  const [start] = useState(() => {
    const copy = game.clone();
    copy.rng = mulberry32(1);
    const hint = hints && options.find((o) => o.i === defaultPolicy.choose(copy, decision));
    return hint || options.reduce((a, o) => (o.c.skirmish + o.c.raid > a.c.skirmish + a.c.raid ? o : a));
  });
  const [defender, setDefender] = useState(start.c.defender);
  const theirs = options.filter((o) => o.c.defender === defender);
  const bare = theirs.some((o) => o.c.raid) ? null : noRaid(game, start.c.system, defender);
  const { match, steppers, counts, setCounts } = useCounts(theirs, DICE, { ...start.c, assault: 0, skirmish: 0, raid: 0 }, { "Raid dice": bare ? <Named game={game} who={who} text={bare.text} /> : "None" });
  const [assault, skirmish, raid] = counts;
  const show = useEffectEvent((dice: Dice) => lay?.(dice));
  useEffect(() => show({ assault, skirmish, raid }), [assault, skirmish, raid]);
  const defenders = [...new Set(options.map((o) => o.c.defender))];
  const joined = theirs.filter((o) => DICE.every(([label, f], k) => label in DIE || f(o.c) === counts[k]));
  const limit = Math.max(0, ...joined.map(({ c }) => c.assault + c.skirmish + c.raid));
  const fight = begun(game, decision.seat, (match ?? joined[0] ?? theirs[0]).c);
  return (
    <div className="-mx-2 flex flex-col gap-2 rounded-lg bg-white/5 p-2">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        Battle
        {defenders.map((d) => (
          <button
            key={d}
            className={d === defender ? "primary" : "quiet"}
            style={{ background: d === defender ? tint(game, d) : undefined }}
            onClick={() => {
              setDefender(d);
              setCounts(DICE.map(([, f], k) => Math.min(counts[k], Math.max(...options.filter((o) => o.c.defender === d).map((o) => f(o.c))))));
            }}
          >
            {d < game.players.length ? who(d) : capitalize(who(d))}
          </button>
        ))}
      </div>
      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 text-sm">
        <Fighters game={fight} seat={decision.seat} pieces={pieces(fight, start.c.system)} className="flex-row-reverse" />
        <span className="opacity-60">vs</span>
        <Fighters game={fight} seat={defender} pieces={pieces(fight, start.c.system)} />
      </div>
      {/* whose ships join sets how many dice there are, so it comes first */}
      {steppers.toSorted((a, b) => +(a.key! in DIE) - +(b.key! in DIE))}
      {game.is(decision.seat, "LEAD11") && <Notes game={game} who={who} notes={[{ id: "LEAD11", text: "Wary: you can't collect more assault dice than skirmish dice." }]} className="" />}
      <Fold label="Odds" stored="showOdds" className="px-0!">
        <Odds dice={{ assault, skirmish, raid }} limit={limit} raids={theirs.some((o) => o.c.raid)} intercept={fight.interception()} />
      </Fold>
      <button className="primary" disabled={!match} onClick={() => match && choose(match.i)}>
        {match ? (
          <>
            Battle <span style={{ color: tint(game, defender), WebkitTextStroke: "3px black", paintOrder: "stroke" }}>{who(defender)}</span>
            {!(assault + skirmish + raid) && " with no dice"}
          </>
        ) : assault + skirmish + raid ? (
          "No such roll"
        ) : (
          "Pick your dice"
        )}
      </button>
    </div>
  );
}

const HITS = new Set(["fresh", "damaged", "city", "starport", "damaged city", "damaged starport"]);
export type Pieces = { fresh: number[]; damaged: number[]; buildings: Game["buildings"][number] };
/** A system's pieces, for a battle's hits to show against: as the dice landed, once some hits have. */
export const pieces = (g: Game, s: number): Pieces => ({ fresh: g.fresh[s], damaged: g.damaged[s], buildings: g.buildings[s] });
/** `seat`'s pieces in the battle under way, and the ships that fight beside them: the Empire's and the Judge's. */
export function Fighters({ game, seat, pieces: { fresh, damaged, buildings }, className = "" }: { game: Game; seat: number; pieces: Pieces; className?: string }) {
  const { attacker, defender, system, escort, imperial, judged, guard, lone } = game.battle!;
  const fleets = [{ owner: seat, fresh: fresh[seat], damaged: damaged[seat] }];
  if (game instanceof Campaign) {
    const E = game.E;
    const [f, d] = escort ?? (imperial ? [fresh[E], damaged[E]] : [0, 0]);
    if (seat === attacker && imperial) fleets.push({ owner: E, fresh: f, damaged: d });
    if (seat === defender && guard) fleets.push({ owner: E, fresh: fresh[E] - f, damaged: damaged[E] - d });
    const judge = game.judge(attacker);
    if (seat === attacker && judged) fleets.push({ owner: judge, fresh: fresh[judge], damaged: damaged[judge] });
  }
  const ships = fleets.flatMap(({ owner, fresh, damaged }) => {
    const flagship = game instanceof Campaign && owner < game.n && game.aboard(system, owner);
    return [...Array.from({ length: fresh }, (_, i) => (flagship && !i ? "flagship" : shape(game, owner, "ship"))), ...Array<string>(damaged).fill(shape(game, owner, "broken"))].map((kind) => ({ owner, kind }));
  });
  // the Vaults defend beside a player
  const built = buildings.filter((b) => b && (b.owner === seat || (seat === defender && game.ownerless(b.owner))));
  return (
    <div className={`flex flex-wrap items-center gap-1.5 ${className}`}>
      {ships.map(({ owner, kind }, i) => (
        <Piece key={i} kind={kind} color={tint(game, owner)} className="size-4" />
      ))}
      {built.map((b, i) => (
        <Building key={i} kind={b!.kind} color={tint(game, b!.owner)} damaged={b!.damaged} className="size-4" />
      ))}
      {!ships.length && !built.length && <span className="opacity-50">{lone ? "a Cadre" : "nothing left"}</span>}
    </div>
  );
}
export const hitting = (d: Decision | null) => !!d && d.options.every((c) => c.kind === "hit" && HITS.has(c.target));
const side = (g: Game) => (g.stack.at(-1) as { on?: string } | undefined)?.on === "attacker";
const many = (k: number, one: string, more: string) => (k === 1 && one !== more ? `a ${one}` : `${k} ${more}`);

/** What happened to `seat`'s pieces between `a` and `b`: "destroy 2 ships, damage a city". */
function losses(a: Pieces, b: Pieces, seat: number, blight: boolean) {
  const out: string[] = [];
  const add = (fresh0: number, damaged0: number, fresh1: number, damaged1: number, one: string, more: string) => {
    const destroyed = fresh0 + damaged0 - fresh1 - damaged1;
    const damaged = fresh0 - fresh1 - Math.max(0, destroyed - damaged0);
    if (destroyed) out.push(`destroy ${many(destroyed, one, more)}`);
    if (damaged) out.push(`damage ${many(damaged, one, more)}`);
  };
  add(a.fresh[seat], a.damaged[seat], b.fresh[seat], b.damaged[seat], blight ? "Blight" : "ship", blight ? "Blight" : "ships");
  for (const [kind, more] of [
    ["city", "cities"],
    ["starport", "starports"],
  ] as const) {
    const count = (g: Pieces, damaged: boolean) => g.buildings.filter((x) => x?.owner === seat && x.kind === kind && x.damaged === damaged).length;
    add(count(a, false), count(a, true), count(b, false), count(b, true), kind, more);
  }
  return out.join(", ");
}

/** Each way `seat`'s hits in a row can end, with the picks that get there, or null when it isn't hits. */
function batches(game: Game, decision: Decision): { picks: number[]; sides: { seat: number; text: string }[] }[] | null {
  if (!hitting(decision) || !game.battle) return null;
  const { system: s, attacker, defender } = game.battle;
  const on = side(game);
  let frontier = [{ g: game, d: decision, picks: [] as number[] }];
  const done = new globalThis.Map<string, { g: Game; picks: number[] }>();
  while (frontier.length) {
    const next = new globalThis.Map<string, (typeof frontier)[number]>();
    for (const f of frontier)
      f.d.options.forEach((c, i) => {
        const g = f.g.clone();
        g.apply(c);
        const d = g.decision();
        const step = { g, d: d!, picks: [...f.picks, i] };
        const key = JSON.stringify([g.fresh[s], g.damaged[s], g.buildings[s], g.stack.length]);
        if (d?.seat === decision.seat && hitting(d) && side(g) === on && g.battle) {
          if (!next.has(key)) next.set(key, step);
        } else if (!done.has(key)) done.set(key, step);
      });
    frontier = [...next.values()];
  }
  const out = [...done.values()];
  return out.map(({ g, picks }) => {
    const sides = [...new Set([attacker, defender, ...(game.feature?.row ? [game.n] : [])])]
      .map((seat) => ({ seat, text: losses(game.battle!.rolled ?? pieces(game, s), pieces(g, s), seat, seat === game.n + 1) }))
      .filter((x) => x.text);
    return { picks, sides };
  });
}

/** How many of a roll's dice to reroll, by the face they show. Each option counts them by face. */
function Reroll({ header, kind, options, choose }: { header: ReactNode; kind: "assault" | "skirmish" | "raid"; options: { counts: number[]; i: number }[]; choose: (i: number) => void }) {
  const [counts, setCounts] = useState([0, 0, 0, 0, 0, 0]);
  const most = (face: number) => Math.max(...options.filter((o) => o.counts.every((k, f) => f === face || k === counts[f])).map((o) => o.counts[face]));
  const pick = options.find((o) => o.counts.every((k, f) => k === counts[f]))!;
  const n = counts.reduce((a, b) => a + b);
  return (
    <>
      {header}
      <div className="flex flex-col gap-1">
        {counts.map(
          (value, face) =>
            options.some((o) => o.counts[face]) && (
              <Stepper key={face} label={faceName(kind, face)} icon={<DieFace kind={kind} face={face} />} value={value} max={most(face)} onChange={(v) => setCounts(counts.with(face, v))} />
            ),
        )}
      </div>
      <button className="primary mt-3 w-full py-1.5" onClick={() => choose(pick.i)}>
        {n ? `Reroll ${n} ${n === 1 ? "die" : "dice"}` : "Don’t reroll"}
      </button>
    </>
  );
}
