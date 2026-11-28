import Link from "next/link";
import { useState } from "react";
import { guide } from "kit/readme.ts";
import { Players, Trainer } from "../../components/Learn";

type Row = { when: string; flips: [number, number][]; what: string };
type Props = { rows: Row[] };

export function getStaticProps(): { props: Props } {
  let last = "";
  const rows = guide()
    .table("when")
    .map((r) => {
      // "the same, 13 or more from 25" repeats the row above but for its distance
      const when = r.when.startsWith("the same") ? last.replace(/, [^,]+$/, "") + r.when.slice("the same".length) : r.when;
      last = when;
      const flips = [3, 4].map((n) => r[`flips, ${n} players`].match(/\d+/g)!.map(Number) as number[]).map((x) => [x[0], x.at(-1)!] as [number, number]);
      return { when: when[0].toUpperCase() + when.slice(1), flips, what: r["what it flips"] };
    });
  return { props: { rows } };
}

const GUESSES = [
  { name: "Less than half the time", fits: (x: number) => x < 45 },
  { name: "About half", fits: (x: number) => x >= 45 && x <= 65 },
  { name: "Most of the time", fits: (x: number) => x > 65 },
];
const mid = ([a, b]: [number, number]) => (a + b) / 2;
const range = ([a, b]: [number, number]) => (a === b ? `${a}%` : `${a}–${b}%`);

export default function Flips({ rows }: Props) {
  const [players, setPlayers] = useState(4);
  const at = players - 3;
  const [i, setI] = useState(0);
  const [guesses, setGuesses] = useState<number[]>([]);
  const guessed = guesses[i];
  const done = i === rows.length - 1 && guessed !== undefined;
  const right = guesses.filter((g, k) => GUESSES[g].fits(mid(rows[k].flips[at]))).length;
  const restart = (n = players) => {
    setPlayers(n);
    setI(0);
    setGuesses([]);
  };
  const row = rows[i];
  return (
    <Trainer title="Would Hard flip here?" description="Guess how often Fives' Hard bot plays a card face down as a magenta 5 in each situation, at 3 and 4 players.">
      <h1 className="m-0 text-3xl font-bold">Would Hard flip here?</h1>
      <p className="m-0 opacity-80">A card played face down counts as a magenta 5 if it wins. Flipping is how you shed a big card without blowing your total. Guess how often Hard flips when it&apos;s allowed to.</p>
      <Players value={players} set={(n) => restart(n!)} />

      <section className="panel p-5 text-center">
        <p className="label m-0">
          Situation {i + 1} of {rows.length} · {players} players
        </p>
        <h2 className="mt-2 mb-5 text-xl font-bold">{row.when}</h2>
        <div className="flex flex-wrap justify-center gap-2">
          {GUESSES.map((g, k) => {
            const fits = g.fits(mid(row.flips[at]));
            return (
              <button
                key={g.name}
                className={guessed === undefined ? "quiet" : fits ? "primary" : guessed === k ? "quiet ring-3 ring-ink/50" : "quiet opacity-50"}
                onClick={() => guessed === undefined && setGuesses((gs) => [...gs.slice(0, i), k])}
              >
                {g.name}
              </button>
            );
          })}
        </div>
        <div className="mt-5 min-h-[5.5em]">
          {guessed === undefined ? (
            <span className="text-sm opacity-70">Pick one</span>
          ) : (
            <>
              <p className="m-0 font-bold">
                {GUESSES[guessed].fits(mid(row.flips[at])) ? "Right! " : ""}Hard flips {range(row.flips[at])} of the time{row.what ? `: ${row.what}.` : "."}
              </p>
              <div className="mt-3 flex justify-center gap-2">
                {done ? (
                  <button className="primary" onClick={() => restart(players === 3 ? 4 : 3)} autoFocus>
                    Try {players === 3 ? 4 : 3} players
                  </button>
                ) : (
                  <button className="primary" onClick={() => setI(i + 1)} autoFocus>
                    Next situation
                  </button>
                )}
              </div>
            </>
          )}
        </div>
        {done && (
          <p className="mt-2 mb-0 font-bold">
            {right} of {rows.length} right
          </p>
        )}
      </section>

      {done && (
        <section className="panel p-5">
          <h2 className="mt-0 mb-3 text-lg font-bold">How often Hard flips, at {players} players</h2>
          <ol className="flex flex-col gap-2">
            {rows.map((r, k) => {
              const [a, b] = r.flips[at];
              return (
                <li key={r.when} className="grid grid-cols-[1fr_8rem_4rem] items-center gap-3 text-sm">
                  <span>
                    {GUESSES[guesses[k]].fits(mid(r.flips[at])) ? "✓ " : "✗ "}
                    {r.when}
                  </span>
                  <span className="relative h-3 rounded-sm bg-ink/10">
                    <span className="absolute inset-y-0 left-0 rounded-sm bg-magenta/40" style={{ width: `${b}%` }} />
                    <span className="absolute inset-y-0 left-0 rounded-sm bg-magenta" style={{ width: `${a}%` }} />
                  </span>
                  <span className="text-right font-numbers font-bold">{range([a, b])}</span>
                </li>
              );
            })}
          </ol>
          <p className="mb-0 text-sm opacity-70">
            Where a row gives a range, it&apos;s the range over a game&apos;s four hands, from 8,000 games among Hard bots.{" "}
            <Link href="/learn#your-magenta-5-is-how-you-get-rid-of-high-cards" className="underline">
              Why, in the guide
            </Link>
            . Or{" "}
            <Link href="/learn/puzzles" className="underline">
              flip in real positions
            </Link>
            .
          </p>
        </section>
      )}
    </Trainer>
  );
}
