import Head from "next/head";
import Link from "next/link";
import { useRouter } from "next/router";
import { useMemo, useState } from "react";
import { useHydrated } from "../../../components/hydrated";
import { Recap } from "../../../components/Board";
import { type Picking, Prompt } from "../../../components/Prompt";
import { SEATS, seatName } from "../../../components/seats";
import { describe } from "../../../describe.ts";
import type { Choice, Decision, Game } from "../../../game.ts";
import { begins, look, type Look, recap } from "../../../recap.ts";
import { replay } from "../../../replay.ts";

type Turn = { seat: number; n: number; chapter: number; from: Look; to?: Look; played?: string; lines: string[]; at?: { game: Game; decision: Decision } };

/** Mockups of what turns changed: as your turn begins, at its end, and while you wait for others. Medium bots play `?seed=` for `?players=`, seen from `?seat=`. `?turn=` shows one of your turns. `?leaders` and `?all` (the turns that changed nothing too). */
export default function Turns() {
  const { query, isReady } = useRouter();
  const hydrated = useHydrated();
  const [seed, players, seat] = [Number(query.seed ?? 1), Number(query.players ?? 5), Number(query.seat ?? 0)];
  const leaders = "leaders" in query;
  const played = useMemo(() => {
    if (!isReady || !hydrated) return null;
    const turns: Turn[] = [];
    let log: string[] = [];
    let last: Game;
    const each = (g: Game, d: Decision, c: Choice) => {
      last = g;
      g.log ??= (l) => log.push(l);
      turns.at(-1)?.lines.push(...log);
      log = [];
      if (g.stack.some((t) => t.t === "setup" || t.t === "draft")) return;
      const by = d.seat;
      if (begins(g, by, turns.at(-1)?.seat)) {
        const from = look(g, seat);
        if (turns.length) turns.at(-1)!.to = from;
        turns.push({ seat: by, n: turns.length, chapter: g.chapter, from, played: describe(g, by, c, seatName(g)), lines: [], at: by === seat ? { game: g.clone(), decision: d } : undefined });
      }
    };
    const setup = { players, seed, leaders, fixed: true };
    const { made } = replay({ ...setup, bots: Array(players).fill("default") }, []);
    replay({ ...setup, bots: Array(players).fill(false) }, made, {}, each); // without the bots' lookahead in the log
    return { turns, who: seatName(last!), picks: made.length };
  }, [isReady, hydrated, players, seed, seat, leaders]);
  const to = (more: Record<string, number>) => ({ query: { ...query, turn: undefined, ...more } });
  return (
    <main className="p-4">
      <Head>
        <title>Turns · Arcs</title>
      </Head>
      {played && (
        <>
          <nav className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
            <Link href={to({ seed: seed + 1 })}>Next game</Link>
            {SEATS.slice(0, players).map((color, s) => (
              <Link key={s} href={to({ seat: s })} style={{ color }} className={s === seat ? "font-semibold" : "opacity-60"}>
                {played.who(s)}
              </Link>
            ))}
          </nav>
          {rounds(played.turns, seat).map(
            ({ before, mine, others }, i) =>
              (query.turn === undefined || +query.turn === i) && <Round key={i} before={before} mine={mine} others={others} seat={seat} who={played.who} all={"all" in query || "turn" in query} />,
          )}
        </>
      )}
    </main>
  );
}

/** Each of `seat`'s turns, with the others' before and after it. */
function rounds(turns: Turn[], seat: number) {
  const out: { before: Turn[]; mine: Turn; others: Turn[] }[] = [];
  for (const t of turns)
    if (t.seat === seat) out.push({ before: out.at(-1)?.others ?? [], mine: t, others: [] });
    else out.at(-1)?.others.push(t);
  return out;
}

function Round({ before, mine, others, seat, who, all }: { before: Turn[]; mine: Turn; others: Turn[]; seat: number; who: (s: number) => string; all: boolean }) {
  const of = (ts: Turn[]) =>
    recap(
      ts.flatMap((t) => (t.to ? [{ ...t, to: t.to }] : [])),
      seat,
      who,
    );
  const [since, own] = [of(before), of([mine])];
  const theirs = others.map((_, i) => of(others.slice(0, i + 1)));
  if (!all && !since.length && !own.length && !theirs.some((x) => x.length)) return null;
  return (
    <section className="mb-8">
      <h2 className="label mb-2">{`Chapter ${mine.chapter} · ${mine.played}`}</h2>
      <div className="flex flex-wrap items-end gap-4">
        <Begin {...mine.at!} who={who} since={<Recap lines={since} who={who} game={mine.at!.game} title="Since your turn" />} />
        <Box>
          <h3 className="label m-0 mb-2 flex min-h-[1.9rem] items-center text-accent opacity-100">Out of actions</h3>
          <Recap lines={own} who={who} game={mine.at!.game} />
          <button className="primary w-full py-1.5">End my turn</button>
        </Box>
        {others.map((t, i) => (
          <Box key={i}>
            <h3 className="label m-0 flex min-h-[1.9rem] items-center">{`Waiting for ${who(t.seat)}`}</h3>
            <Recap lines={theirs[i]} who={who} game={mine.at!.game} title="Since your turn" />
          </Box>
        ))}
      </div>
    </section>
  );
}

/** The decision box as your turn begins, with what's happened since your last one under its title. */
function Begin({ game, decision, who, since }: { game: Game; decision: Decision; who: (s: number) => string; since: React.ReactNode }) {
  const [picking, setPicking] = useState<Picking>({ at: null, to: null });
  return (
    <section className="panel w-[calc(24rem-10px)] max-w-full border-2 p-4 pt-2.5" style={{ borderColor: SEATS[decision.seat] }}>
      <Prompt game={game} seat={decision.seat} who={who} decision={decision} picking={picking} setPicking={setPicking} choose={() => setPicking({ at: null, to: null })} hints={false} battle={since} />
    </section>
  );
}

const Box = ({ children }: { children: React.ReactNode }) => <div className="panel w-[calc(24rem-10px)] max-w-full border-2 border-transparent p-4 pt-2.5">{children}</div>;
