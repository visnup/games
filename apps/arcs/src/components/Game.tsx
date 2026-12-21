import { useMutation, useQuery } from "convex/react";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { visit } from "../tables.ts";
import { setStepSpeed, type Speed, stepSpeed } from "kit/speed.ts";
import { api } from "../../convex/_generated/api";
import type { Id } from "../../convex/_generated/dataModel";
import { Board, type Level, LEVELS } from "./Board";

const notice = "m-0 grid min-h-dvh place-items-center text-xl font-semibold tracking-wide opacity-80";

export function Game({ table }: { table: string }) {
  const join = useMutation(api.players.join);
  const ping = useMutation(api.players.ping);
  const rename = useMutation(api.players.rename);
  const [player, setPlayer] = useState<Awaited<ReturnType<typeof join>>>();
  const joining = useRef(false);
  const game = useQuery(api.games.get, { table });
  // the finished game whose player asked for a new one
  const [fresh, setFresh] = useState<string>();

  useEffect(() => {
    if (player) localStorage.setItem(`player ${table}`, player.id);
  }, [player, table]);

  useEffect(() => {
    if (!player && !joining.current) {
      joining.current = true;
      // kept by table, so visiting another table doesn't give up a seat at this one, and a closed tab or another day keeps it
      const id = (localStorage.getItem(`player ${table}`) as Id<"players"> | null) ?? undefined;
      join({ table, id }).then((p) => {
        // the name picked at another table, so a seat taken mid-game isn't nameless
        const name = localStorage.getItem("name");
        if (p && name) rename({ id: p.id, name });
        setPlayer(p);
      });
    }
  }, [join, rename, table, player]);

  useEffect(() => {
    const interval = setInterval(() => {
      if (player) ping({ id: player.id });
    }, 5e3);
    return () => clearInterval(interval);
  }, [ping, player]);

  // the home page lists only the tables where you hold a seat
  const seated = !!player && !!game?.seats.some((s) => "player" in s && s.player === player.id);
  useEffect(() => {
    if (seated) visit(table);
  }, [seated, table]);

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
  if (!game || (fresh === game._id && game.winner !== undefined)) return <Lobby table={table} me={player.id} />;
  return <Board key={game._id} game={game} me={player.id} onNewGame={() => setFresh(game._id)} />;
}

/** Who's at the table and the bots to deal in. */
function Lobby({ table, me }: { table: string; me: Id<"players"> }) {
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
  const [bots, setBots] = useState<Level[]>(["default", "default"]);
  const [step, setStep] = useState(stepSpeed);
  const [leaders, setLeaders] = useState(false);
  const [split, setSplit] = useState(true);
  const [campaign, setCampaign] = useState(false);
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
    <div className="grid min-h-dvh place-items-center p-4">
      <section className="panel mx-auto w-full max-w-sm p-6">
        <h1 className="font-display m-0 text-center text-3xl font-bold tracking-wide [font-variant-caps:small-caps]">Arcs</h1>
        <p className="mt-2 mb-2 text-center text-sm opacity-70">Share this address to bring people to the table.</p>
        <Share />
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
          {total < (campaign ? 4 : 5) && (
            <li>
              <button className="w-full border-2 border-dashed border-white/30 bg-transparent py-2 text-white/80" onClick={() => setBots([...bots, bots.at(-1) ?? "default"])}>
                + Add a bot
              </button>
            </li>
          )}
        </ul>
        <label className="mt-4 flex items-center justify-between gap-2 text-sm opacity-80">
          Leaders &amp; Lore
          <input type="checkbox" className="size-4" checked={leaders && !campaign} disabled={campaign} onChange={(e) => setLeaders(e.target.checked)} />
        </label>
        <label className="mt-2 flex items-center justify-between gap-2 text-sm opacity-80">
          The Blighted Reach campaign
          <input type="checkbox" className="size-4" checked={campaign} disabled={total > 4} onChange={(e) => setCampaign(e.target.checked)} />
        </label>
        <label className="mt-2 flex items-center justify-between gap-2 text-sm opacity-80">
          Face-up discards in their own pile
          <input type="checkbox" className="size-4" checked={split} onChange={(e) => setSplit(e.target.checked)} />
        </label>
        <label className="mt-2 flex items-center justify-between gap-2 text-sm opacity-80">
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
        <button
          className="primary mt-5 w-full py-2 text-lg"
          disabled={total < 2 || (campaign && total > 4)}
          onClick={() => start({ table, players: players.map((p) => p._id), bots, leaders, campaign, split, versions: JSON.parse(process.env.VERSIONS!) })}
        >
          Deal {total} players
        </button>
        <p className="mt-3 mb-0 text-center text-sm opacity-70">
          New to Arcs? Read the{" "}
          <a href="https://buriedgiant.visnup.com/arcs" target="_blank" rel="noopener" className="underline">
            rules
          </a>
          .
        </p>
      </section>
    </div>
  );
}

/** The table's address, with a button that copies it. */
function Share() {
  const url = useSyncExternalStore(
    () => () => {},
    () => location.href,
    () => "",
  );
  // no navigator.clipboard over plain http, like a LAN address
  const can = useSyncExternalStore(
    () => () => {},
    () => !!navigator.clipboard,
    () => false,
  );
  const [copied, setCopied] = useState(false);
  const copy = () =>
    navigator.clipboard.writeText(url).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    });
  return (
    <div className="mb-5 flex items-center gap-2 rounded-lg bg-white/10 py-1 pr-1 pl-3">
      <input aria-label="Table address" readOnly value={url} className="min-w-0 flex-1 bg-transparent text-sm text-white outline-none" onFocus={(e) => e.target.select()} />
      {can && (
        <button className="primary px-3 py-1 text-sm" onClick={copy}>
          {copied ? "Copied" : "Copy"}
        </button>
      )}
    </div>
  );
}
