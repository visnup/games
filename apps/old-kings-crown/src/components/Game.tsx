import { useMutation, useQuery } from "convex/react";
import { setStepSpeed, type Speed, stepSpeed } from "kit/speed.ts";
import { useActive, useName, useSeat } from "kit/seat.ts";
import { useState } from "react";
import { api } from "../../convex/_generated/api";
import type { Id } from "../../convex/_generated/dataModel";
import { Board, type Level, LEVELS } from "./Board";

const notice = "m-0 grid min-h-dvh place-items-center text-xl font-semibold tracking-wide opacity-80";

export function Game({ table }: { table: string }) {
  const player = useSeat(api.players, table);
  const game = useQuery(api.games.get, { table });

  if (player === undefined || game === undefined) return <p className={`${notice} animate-pulse`}>Joining…</p>;
  if (player === null)
    return game ? (
      <>
        <p className="m-0 pt-[0.8em] text-center text-sm opacity-80">Every seat is taken, so you&apos;re watching.</p>
        <Board key={game._id} game={game} />
      </>
    ) : (
      <p className={notice}>Every seat is taken.</p>
    );
  const playing = game && game.winner === undefined && game.seats.some((s) => "player" in s && s.player === player.id);
  return (
    <>
      {game && <Board key={game._id} game={game} me={player.id} />}
      {!playing && <Lobby table={table} me={player.id} alone={!game} />}
    </>
  );
}

/** Who's at the table and the bots to deal in; `alone` centers it in the window when there's no board above. */
function Lobby({ table, me, alone }: { table: string; me: Id<"players">; alone: boolean }) {
  const start = useMutation(api.games.start);
  const [name, setName] = useName(api.players, me);
  const [bots, setBots] = useState<Level[]>(["hard", "hard"]);
  const [step, setStep] = useState(stepSpeed);
  const players = useActive(api.players, table);
  const total = players.length + bots.length;
  const row = "flex min-h-11 items-center gap-2 rounded-lg bg-white/10 px-3 py-1.5";
  return (
    <div className={alone ? "grid min-h-dvh place-items-center p-4" : "p-4"}>
      <section className="panel mx-auto w-full max-w-sm p-6">
        <h1 className="font-display m-0 text-center text-2xl font-bold tracking-wide uppercase">The Old King&apos;s Crown</h1>
        <p className="mt-2 mb-5 text-center text-sm opacity-70">Share this page&apos;s address to bring people to the table.</p>
        <ul className="flex flex-col gap-2">
          {players.map((p) =>
            p._id === me ? (
              <li key={p._id} className={row}>
                <input
                  aria-label="Your name"
                  className="min-w-0 flex-1 rounded-lg bg-white px-2 py-1 text-black"
                  value={name}
                  placeholder={`Player ${p.seat + 1}`}
                  maxLength={24}
                  onChange={(e) => setName(e.target.value)}
                />
                <span className="text-sm opacity-70">you</span>
              </li>
            ) : (
              <li key={p._id} className={row}>
                {p.name ?? `Player ${p.seat + 1}`}
              </li>
            ),
          )}
          {bots.map((kind, i) => (
            <li key={`bot${i}`} className={row}>
              <span className="flex-1">Bot</span>
              <span role="group" aria-label="Bot level" className="flex rounded-lg bg-white/10 p-0.5">
                {(Object.keys(LEVELS) as Level[]).map((level) => (
                  <button
                    key={level}
                    aria-pressed={level === kind}
                    title={LEVELS[level].title}
                    className={`rounded-md px-2 py-0.5 text-sm transition-colors ${level === kind ? "bg-white font-semibold text-black" : "bg-transparent text-white/70 hover:text-white"}`}
                    onClick={() => setBots(bots.map((k, j) => (j === i ? level : k)))}
                  >
                    {LEVELS[level].name}
                  </button>
                ))}
              </span>
              <button className="quiet size-7 rounded-full p-0 text-sm" aria-label="Remove bot" title="Remove bot" onClick={() => setBots(bots.filter((_, j) => j !== i))}>
                ✕
              </button>
            </li>
          ))}
          {total < 4 && (
            <li>
              <button className="w-full border-2 border-dashed border-white/30 bg-transparent py-2 text-white/80" onClick={() => setBots([...bots, bots.at(-1) ?? "hard"])}>
                + Add a bot
              </button>
            </li>
          )}
        </ul>
        <label className="mt-4 flex items-center justify-between gap-2 text-sm opacity-80">
          Show others&apos; plays one at a time
          <select
            className="rounded-lg bg-white/10 px-2 py-1 text-white"
            value={step}
            onChange={(e) => {
              setStep(e.target.value as Speed);
              setStepSpeed(e.target.value as Speed);
            }}
          >
            <option value="fast">Fast</option>
            <option value="slow">Slow</option>
            <option value="off">Off</option>
          </select>
        </label>
        <button className="primary mt-5 w-full py-2 text-lg" disabled={total < 2 || total > 4} onClick={() => start({ table, players: players.map((p) => p._id), bots })}>
          Deal {total} players
        </button>
      </section>
    </div>
  );
}
