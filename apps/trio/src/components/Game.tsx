import { useMutation, useQuery } from "convex/react";
import { useEffect, useRef, useState } from "react";
import { api } from "../../convex/_generated/api";
import type { Id } from "../../convex/_generated/dataModel";
import { Board, type Level, LEVELS } from "./Board";
import { Picado } from "./Picado";

const notice = "m-0 grid min-h-dvh place-items-center text-xl font-semibold tracking-wide opacity-80";

export function Game({ table }: { table: string }) {
  const join = useMutation(api.players.join);
  const ping = useMutation(api.players.ping);
  const [player, setPlayer] = useState<Awaited<ReturnType<typeof join>>>();
  const joining = useRef(false);
  const game = useQuery(api.games.get, { table });
  useEffect(() => {
    if (player) sessionStorage.setItem(`player ${table}`, player.id);
  }, [player, table]);

  useEffect(() => {
    if (!player && !joining.current) {
      joining.current = true;
      // kept by table, so visiting another table in this tab doesn't give up a seat at this one
      const id = (sessionStorage.getItem(`player ${table}`) as Id<"players"> | null) ?? undefined;
      join({ table, id }).then(setPlayer);
    }
  }, [join, table, player]);

  useEffect(() => {
    const interval = setInterval(() => {
      if (player) ping({ id: player.id });
    }, 5e3);
    return () => clearInterval(interval);
  }, [ping, player]);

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
  const lobby = <Lobby table={table} me={player.id} />;
  if (!game)
    return (
      <div className="flex min-h-dvh flex-col p-4">
        <Picado />
        <div className="m-auto w-full">{lobby}</div>
      </div>
    );
  // a finished game shows the lobby over the board, once the last reveal has played
  const over = game.winner !== undefined;
  const seated = game.seats.some((s) => "player" in s && s.player === player.id);
  return (
    <>
      <Board key={game._id} game={game} me={player.id} lobby={over ? lobby : undefined} />
      {!over && !seated && <div className="p-4">{lobby}</div>}
    </>
  );
}

/** Who's at the table and the bots to deal in. */
function Lobby({ table, me }: { table: string; me: Id<"players"> }) {
  const [mode, setMode] = useState<"simple" | "spicy">("simple");
  const start = useMutation(api.games.start);
  const rename = useMutation(api.players.rename);
  // remembered across tables in this browser, and saved shortly after typing stops
  const [name, setName] = useState(() => {
    try {
      return localStorage.getItem("name") ?? "";
    } catch {
      return "";
    }
  });
  useEffect(() => {
    const timeout = setTimeout(() => {
      rename({ id: me, name });
      try {
        localStorage.setItem("name", name);
      } catch {}
    }, 400);
    return () => clearTimeout(timeout);
  }, [rename, me, name]);
  const [now, setNow] = useState(() => Math.floor(Date.now() / 5e3) * 5e3);
  const [bots, setBots] = useState<Level[]>(["default", "default", "default"]);
  // each new `now` is a new query, so keep showing the last list while it loads
  const active = useQuery(api.players.active, { table, now });
  const [players, setPlayers] = useState<NonNullable<typeof active>>([]);
  if (active && active !== players) setPlayers(active);
  useEffect(() => {
    const interval = setInterval(() => setNow(Math.floor(Date.now() / 5e3) * 5e3), 5e3);
    return () => clearInterval(interval);
  }, []);
  const total = players.length + bots.length;
  const row = "flex min-h-11 items-center gap-2 rounded-lg bg-white/10 px-3 py-1.5";
  return (
    <section className="panel mx-auto w-full max-w-sm p-6">
      <h1 className="brand m-0 text-center text-3xl">Trio</h1>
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
        {total < 6 && (
          <li>
            <button className="w-full border-2 border-dashed border-white/30 bg-transparent py-2 text-white/80" onClick={() => setBots([...bots, bots.at(-1) ?? "default"])}>
              + Add a bot
            </button>
          </li>
        )}
      </ul>
      <div role="group" aria-label="Mode" className="mt-4 flex rounded-lg bg-white/10 p-0.5">
        {(
          [
            ["simple", "Simple"],
            ["spicy", "Spicy"],
          ] as const
        ).map(([m, name]) => (
          <button
            key={m}
            aria-pressed={m === mode}
            className={`flex-1 rounded-md py-1 text-sm transition-colors ${m === mode ? "bg-white font-semibold text-black" : "bg-transparent text-white/70 hover:text-white"}`}
            onClick={() => setMode(m)}
          >
            {name}
          </button>
        ))}
      </div>
      <p className="mt-2 mb-0 min-h-[4lh] text-sm opacity-75">
        {mode === "simple"
          ? "Win with any three trios, or with the trio of 7s alone."
          : "Win with two linked trios, or with the trio of 7s alone. Two numbers link when they add up to 7 or differ by 7, like 2 and 5 or 3 and 10. Each card shows its links at its foot."}
      </p>
      <button className="primary mt-4 w-full py-2 text-lg" disabled={total < 3 || total > 6} onClick={() => start({ table, players: players.map((p) => p._id), bots, mode })}>
        Deal {total} players
      </button>
    </section>
  );
}
