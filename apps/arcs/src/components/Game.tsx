import { useConvex, useMutation, useQuery } from "convex/react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/router";
import { type FunctionReference, type FunctionReturnType, getFunctionName } from "convex/server";
import { type ReactNode, useCallback, useEffect, useRef, useState } from "react";
import { key } from "../browser.ts";
import { setStepSpeed, type Speed, stepSpeed } from "kit/speed.ts";
import { api } from "../../convex/_generated/api";
import { useAccount } from "./account";
import { cardImage, kitImage } from "./Resource";
import { useAround } from "./active";
import { opening } from "./opening";
import type { Id } from "../../convex/_generated/dataModel";
import { Board } from "./Board";
import { allot, type Color, COLORS, palette } from "../colors.ts";
import { gameOf, most } from "../lobby.ts";
import { setups } from "../map.ts";
import { FEATURES } from "../features.ts";
import { POLITICS } from "../politics.ts";
import { useHydrated } from "./hydrated";
import { useVisible } from "./visible";
import { HUE_NAMES, HUES, type Level, LEVELS } from "./seats";
import { useSky } from "./Sky";

const notice = "m-0 grid min-h-dvh place-items-center text-xl font-semibold tracking-wide opacity-75";

/** The game's colors blended around a circle, by hue. */
const wheel = (campaign?: boolean) => {
  const [red, teal, gold, ...rest] = palette(campaign).map((_, i) => HUES[i]);
  return `conic-gradient(${[red, gold, teal, ...rest, red].join(", ")})`;
};
/** A color's dot, or the lobby's `wheel` for whichever is left. */
const swatch = (color?: Color) => (color ? HUES[COLORS.indexOf(color)] : "var(--any)");
const Swatch = ({ color }: { color?: Color }) => <span className="size-3 shrink-0 rounded-full" style={{ background: swatch(color) }} />;

/** Phosphor's filled person and robot (MIT, github.com/phosphor-icons/core), the person's outside arm on its own to wave. */
const PERSON =
  "<path d='M100,36a28,28,0,1,1,28,28A28,28,0,0,1,100,36ZM215.42,140.78l-45.25-51.3a28,28,0,0,0-21-9.48H106.83a28,28,0,0,0-21,9.48L89,142.7l-19.7,74.88a16,16,0,0,0,29.08,13.35L128,180l29.58,51a16,16,0,0,0,29.08-13.35L167,142.7l25.9,20.77a16,16,0,0,0,22.56-22.69Z'/>";
const ARM = "<path d='M98,100L52,152' stroke='black' stroke-width='32' stroke-linecap='round'/>";
const ROBOT =
  "<path d='M200,48H136V16a8,8,0,0,0-16,0V48H56A32,32,0,0,0,24,80V192a32,32,0,0,0,32,32H200a32,32,0,0,0,32-32V80A32,32,0,0,0,200,48ZM172,96a12,12,0,1,1-12,12A12,12,0,0,1,172,96ZM96,184H80a16,16,0,0,1,0-32H96ZM84,120a12,12,0,1,1,12-12A12,12,0,0,1,84,120Zm60,64H112V152h32Zm32,0H160V152h16a16,16,0,0,1,0,32Z'/>";
const cut = (shape: string, color?: Color) => ({
  background: swatch(color),
  mask: `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 256 256'>${shape}</svg>`)}") center / contain no-repeat`,
});
const Robot = ({ color }: { color?: Color }) => <span className="block size-5 shrink-0" style={cut(ROBOT, color)} />;
const Person = ({ color }: { color?: Color }) => (
  <span className="relative block size-5 shrink-0">
    <span className="absolute inset-0" style={cut(PERSON, color)} />
    <span className="arm absolute inset-0" style={cut(ARM, color)} />
  </span>
);

/** The color you last picked, if any. */
const savedColor = () => COLORS.find((c) => typeof localStorage !== "undefined" && c === localStorage.getItem("color"));

/** An open seat's button, in line with the taken ones. */
const OPEN = "flex min-h-10 w-full items-center gap-2 border-2 border-dashed border-white/30 bg-transparent px-[calc(0.75rem-2px)] py-0 text-left text-sm leading-tight text-white/80";

/** A lobby setting's row, and its menu. */
const SETTING = "flex min-h-7 items-center justify-between gap-2 pl-3 text-sm opacity-75";
const SELECT = "rounded-lg bg-white/10 py-1 pr-8 pl-3 indent-0 text-white";
const FIELD = "grid gap-1 indent-3 text-xs text-white/75";

/** A card's face in a menu's option. Browsers without `base-select` show only the option's words. */
const Face = ({ src }: { src?: string }) => <img src={src} alt="" loading="lazy" />;

/** Runs `mutation` even if the page closes at once, which drops what it sent over Convex's WebSocket. */
const outlive = <M extends FunctionReference<"mutation">>(url: string, mutation: M, args: M["_args"]) =>
  void fetch(`${url}/api/mutation`, {
    method: "POST",
    keepalive: true,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ path: getFunctionName(mutation), args, format: "json" }),
  });

export function Game({ table }: { table: string }) {
  const account = useAccount();
  const router = useRouter();
  const join = useMutation(api.players.join);
  const ping = useMutation(api.players.ping);
  const { url } = useConvex();
  const paint = useMutation(api.players.paint);
  const rename = useMutation(api.players.rename);
  const [player, setPlayer] = useState(() => opening.get(table)?.player);
  const joining = useRef(false);
  const fill = useMutation(api.games.fill);
  const game = useQuery(api.games.get, { table });
  // the finished game whose player asked for a new one
  const [fresh, setFresh] = useState<string>();
  const lobbying = !game || (fresh === game._id && game.winner !== undefined);
  const settings = useQuery(api.lobbies.get, lobbying ? { table } : "skip");

  useEffect(() => {
    if (player) localStorage.setItem(`player ${table}`, player.id);
  }, [player, table]);

  const sit = useCallback(() => {
    // kept by table, so visiting another table doesn't give up a seat at this one, and a closed tab or another day keeps it
    const id = (localStorage.getItem(`player ${table}`) as Id<"players"> | null) ?? undefined;
    const joined = opening.get(table)?.joined ?? join({ table, id });
    opening.delete(table);
    void joined.then((p) => {
      // the name and color picked at another table, so a seat taken mid-game isn't nameless and a new lobby shows your color
      const name = localStorage.getItem("name");
      if (p && name) rename({ id: p.id, name });
      if (p) paint({ id: p.id, color: savedColor() });
      setPlayer(p);
      // you may be the last one the table waited for
      if (p) void fill({ table, versions: JSON.parse(process.env.VERSIONS!) });
    });
  }, [join, rename, paint, fill, table]);
  // the account may know your seat here, taken in another browser
  const known = account !== undefined;
  useEffect(() => {
    if ((!known && !opening.has(table)) || joining.current) return;
    joining.current = true;
    sit();
  }, [known, sit, table]);

  const standing = useRef(false);
  useEffect(() => {
    if (!player) return;
    const interval = setInterval(() => void ping({ id: player.id }), 5e3);
    const left = () => outlive(url, standing.current ? api.players.remove : api.players.leave, { id: player.id });
    // a ping while the next page loads would sit you back down
    const moved = () => (clearInterval(interval), left());
    addEventListener("pagehide", left);
    router.events.on("routeChangeStart", moved);
    return () => {
      clearInterval(interval);
      removeEventListener("pagehide", left);
      router.events.off("routeChangeStart", moved);
    };
  }, [url, player, router, ping]);

  // the home page lists the tables where you hold a seat, in a game or its lobby
  const seat = game?.seats.some((s) => "player" in s && s.player === player?.id) ? player?.id : undefined;
  const waiting = game === null ? player?.id : undefined;
  useEffect(() => {
    if (seat) outlive(url, api.accounts.visit, { key: key(), table, player: seat });
    else if (waiting) outlive(url, api.accounts.visit, { key: key(), table, player: waiting, lobby: true });
  }, [seat, waiting, table, url]);

  const stand = () => {
    standing.current = true;
    void router.push("/");
  };

  useSky(player === undefined || game === undefined || (player !== null && lobbying));
  if (player === undefined || game === undefined) return <p className={`${notice} animate-pulse`}>Joining…</p>;
  if (player === null)
    return (
      <Full table={table} sit={sit}>
        {game ? <Board key={game._id} game={game} /> : <p className={notice}>Every seat is taken.</p>}
      </Full>
    );
  if (lobbying) return settings ? <Lobby table={table} me={player.id} settings={settings} onStand={stand} /> : <p className={`${notice} animate-pulse`}>Joining…</p>;
  return <Board key={game._id} game={game} me={player.id} onNewGame={() => setFresh(game._id)} />;
}

/** What a full table shows. It sits you down once someone leaves or is away. */
function Full({ table, sit, children }: { table: string; sit: () => void; children: ReactNode }) {
  const active = useAround(table);
  const free = !!active && active.filter((p) => !p.away).length < most;
  useEffect(() => {
    if (free) sit();
  }, [free, sit]);
  return children;
}

type Settings = FunctionReturnType<typeof api.lobbies.get>;

/** Who's at the table and the game to start, which everyone at the table sees and can change. */
function Lobby({ table, me, settings: { starts, ...settings }, onStand }: { table: string; me: Id<"players">; settings: Settings; onStand: () => void }) {
  const { leaders, lores = 1, campaign, kit, halls, vaults, artifacts, politics, feature, split, people = 0 } = settings;
  const save = useMutation(api.lobbies.set).withOptimisticUpdate((store, { table, changes }) => {
    const now = store.getQuery(api.lobbies.get, { table });
    if (now) store.setQuery(api.lobbies.get, { table }, { ...now, ...changes });
  });
  const set = (changes: Partial<Settings>) => save({ table, changes });
  const start = useMutation(api.games.start);
  const rename = useMutation(api.players.rename);
  const keep = useMutation(api.accounts.set);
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
      if (name === (localStorage.getItem("name") ?? "")) return;
      localStorage.setItem("name", name);
      void keep({ key: key(), name });
    }, 400);
    return () => clearTimeout(timeout);
  }, [keep, rename, me, name]);
  const [step, setStep] = useState(stepSpeed);
  const active = useAround(table);
  const players = active ?? [];
  // who was here when you came, less whoever left since: anyone else just joined or came back
  const [here, setHere] = useState<string[]>();
  const visible = useVisible(); // whoever joins while you're in another tab waves once you're back
  const present = active?.filter((p) => !p.away).map((p) => p._id);
  const still = present && (here ? here.filter((id) => present.some((p) => p === id)) : present);
  if (still && still.length !== here?.length) setHere(still);
  const paint = useMutation(api.players.paint);
  const remove = useMutation(api.players.remove);
  // shown before the server answers
  const [mine, setMine] = useState(savedColor);
  const colors = allot(
    players.map((p) => (p._id === me ? mine : p.color)),
    campaign,
  );
  const pick = (color?: Color) => {
    setMine(color);
    localStorage.setItem("color", color ?? "");
    void paint({ id: me, color });
    void keep({ key: key(), color: color ?? null });
  };
  const seats = campaign ? 4 : most;
  const saved = Math.max(0, Math.min(people, seats) - players.length);
  const expected = players.length + saved;
  const { bots, hints, undo, card } = gameOf(settings, expected);
  const total = players.length + bots.length;
  // what came of sharing the link, in the seat it was for
  const [told, setTold] = useState<{ seat: number; text: string }>();
  const tell = (seat: number, text?: string | null) => setTold(text ? { seat, text } : undefined);
  const friends = saved > 1 ? `${saved} friends` : "friend";
  /** Waits for `n` more people, or for nobody. */
  const wait = (n: number) => set({ people: n > 0 ? players.length + n : 0 });
  const others = players.filter((p) => p._id !== me);
  const company = [...(others.length > 2 ? [`${others.length} friends`] : others.map((p) => p.name ?? `Player ${p.seat + 1}`)), ...(bots.length ? [`${bots.length} bot${bots.length > 1 ? "s" : ""}`] : [])];
  const cards = campaign ? [] : setups(total + saved);
  const row = "flex min-h-10 items-center gap-2 rounded-lg bg-white/10 px-3 py-1";
  if (!active) return <p className={`${notice} animate-pulse`}>Joining…</p>;
  return (
    <div className="grid min-h-dvh place-items-center p-4" style={{ ["--any" as string]: wheel(campaign) }}>
      <section className="panel relative mx-auto w-full max-w-sm p-6 md:grid md:max-w-3xl md:grid-cols-2 md:grid-rows-[auto_auto_1fr] md:gap-x-8">
        <Link href="/" className="absolute top-6 left-4.5 text-sm leading-9 opacity-75 hover:opacity-100">
          ← Home
        </Link>
        <h1 className="font-display col-span-full mt-0 mb-4 flex items-center justify-center gap-2 text-3xl font-bold tracking-wide [font-variant-caps:small-caps]">
          <Image src="/favicon.svg" alt="" width={36} height={36} className="size-9" />
          Arcs
        </h1>
        <div>
          <h2 className="label mt-0 mb-2 pl-3">People</h2>
          <ul aria-label="People" className="flex flex-col gap-1.5">
            {players.map((p, i) =>
              p._id === me ? (
                <li key={p._id} className={row}>
                  <span className="relative -m-2 shrink-0 rounded-lg p-2 hover:bg-white/10 has-focus-visible:outline-2">
                    <Person color={colors[i]} />
                    <select
                      aria-label="Your color"
                      title="Your color"
                      className="colors absolute inset-0 size-full min-w-0 cursor-pointer opacity-0"
                      value={colors[i] ?? ""}
                      onChange={(e) => pick(palette(campaign).find((c) => c === e.target.value))}
                    >
                      <option value="">
                        <Swatch /> Any color
                      </option>
                      {palette(campaign).map((c, k) => (
                        <option key={c} value={c} disabled={c !== colors[i] && colors.includes(c)}>
                          <Swatch color={c} /> {HUE_NAMES[k]}
                        </option>
                      ))}
                    </select>
                  </span>
                  <input
                    aria-label="Your name"
                    className="-ml-1 min-w-0 flex-1 rounded-lg bg-white/10 px-1 py-1 text-white placeholder:text-white/60"
                    value={name}
                    placeholder={players.length > 1 ? `Player ${p.seat + 1}` : "Player"}
                    maxLength={24}
                    onChange={(e) => setName(e.target.value)}
                  />
                  <span className="text-sm opacity-75">you</span>
                  <button className="quiet size-7 rounded-full p-0 text-sm" aria-label="Leave the table" title="Leave the table" onClick={onStand}>
                    ✕
                  </button>
                </li>
              ) : (
                <li key={p._id} className={`${row} ${visible && here && !p.away && !here.includes(p._id) ? "joined" : ""}`} onAnimationEnd={(e) => e.target === e.currentTarget && setHere([...(here ?? []), p._id])}>
                  <span className={`flex min-w-0 flex-1 items-center gap-2 ${p.away ? "opacity-50" : ""}`}>
                    <Person color={colors[i]} />
                    <span className="truncate">{p.name ?? `Player ${p.seat + 1}`}</span>
                  </span>
                  {p.away && (
                    <>
                      <span className="text-sm whitespace-nowrap opacity-75" title="They keep their seat for 12 hours, and can play once they're back.">
                        away{p.minutes > 0 && ` ${p.minutes < 60 ? `${p.minutes} min` : `${Math.floor(p.minutes / 60)} hr`}`}
                      </span>
                      <button className="quiet size-7 rounded-full p-0 text-sm" aria-label={`Remove ${p.name ?? `Player ${p.seat + 1}`}`} title="Remove" onClick={() => void remove({ id: p._id })}>
                        ✕
                      </button>
                    </>
                  )}
                </li>
              ),
            )}
            {Array.from({ length: saved }, (_, i) => (
              <Saved key={players.length + i} told={told?.seat === players.length + i ? told.text : undefined} share={async () => tell(players.length + i, await share())} remove={() => wait(saved - 1)} />
            ))}
            {expected < seats && (
              <li>
                <button
                  className={OPEN}
                  onClick={async () => {
                    const text = await share();
                    if (text === null) return;
                    wait(saved + 1);
                    tell(expected, text);
                  }}
                >
                  <span className="opacity-50">
                    <Person color="white" />
                  </span>
                  + Invite a friend: share a link
                </button>
              </li>
            )}
          </ul>
          <h2 className="label mt-5 mb-2 pl-3">Bots</h2>
          <ul aria-label="Bots" className="flex flex-col gap-1.5">
            {bots.map((kind, i) => (
              <li key={`bot${i}`} className={row}>
                <Robot />
                <span className="flex-1">Bot</span>
                <span role="group" aria-label="Bot level" className="flex rounded-lg bg-white/10 p-0.5">
                  {(Object.keys(LEVELS) as Level[])
                    .filter((level) => !campaign || level !== "easy")
                    .map((level) => (
                      <button
                        key={level}
                        aria-pressed={level === kind}
                        title={LEVELS[level].title}
                        className={`rounded-md px-2 py-0.5 text-sm transition-colors ${level === kind ? "bg-white font-semibold text-black" : "bg-transparent text-white/70 hover:text-white"}`}
                        onClick={() => set({ bots: bots.map((k, j) => (j === i ? level : k)) })}
                      >
                        {LEVELS[level].name}
                      </button>
                    ))}
                </span>
                <button className="quiet size-7 rounded-full p-0 text-sm" aria-label="Remove bot" title="Remove bot" onClick={() => set({ bots: bots.filter((_, j) => j !== i) })}>
                  ✕
                </button>
              </li>
            ))}
            {total + saved < seats && (
              <li>
                <button className={OPEN} onClick={() => set({ bots: [...bots, bots.at(-1) ?? "default"] })}>
                  <span className="opacity-50">
                    <Robot color="white" />
                  </span>
                  + Add a bot
                </button>
              </li>
            )}
          </ul>
        </div>
        <div className="md:row-span-2">
          <h2 className="label mt-5 mb-2 pl-3 md:mt-0">Game</h2>
          <div role="radiogroup" aria-label="Game" className="mb-3 grid grid-cols-2 rounded-lg bg-white/10 p-0.5 text-center text-sm">
            {[false, true].map((k) => (
              <label
                key={String(k)}
                className="relative rounded-md py-1.5 text-white/70 transition-colors hover:text-white has-checked:bg-white has-checked:font-semibold has-checked:text-black has-disabled:opacity-50 has-focus-visible:outline-2"
              >
                <input
                  type="radio"
                  name="campaign"
                  className="absolute inset-0 m-0 size-full cursor-pointer opacity-0"
                  checked={campaign === k}
                  disabled={k && !campaign && expected > 4}
                  onChange={() => set({ campaign: k, ...(k && { bots: settings.bots.map((b) => (b === "easy" ? "default" : b)) }) })}
                />
                {k ? "The Blighted Reach" : "Base"}
              </label>
            ))}
          </div>
          {campaign ? (
            <>
              <label className={SETTING} title="Campaign Kit One: the 2026 print-and-play update to the campaign's cards">
                Kit One
                <input type="checkbox" className="size-4" checked={!!kit} onChange={(e) => set({ kit: e.target.checked })} />
              </label>
              {kit && (
                <label className={`mt-1 ${SETTING}`} title="7 new Fates from the 2026 print-and-play, dealt before the others">
                  Beyond the Reach &amp; Halls of Power
                  <input type="checkbox" className="size-4" checked={!!halls} onChange={(e) => set({ halls: e.target.checked })} />
                </label>
              )}
            </>
          ) : (
            <div className="grid grid-cols-[minmax(0,1fr)_11.25rem] gap-x-3 gap-y-2">
              <label
                className={`${FIELD} ${leaders ? "" : "col-span-full"}`}
                title="Fated Leaders: an artifact and a pick of 2 leaders each, 10 new ones among them, then a lore card or an extra action card, from the 2026 print-and-play of Lost Vaults &amp; Fated Leaders"
              >
                Leaders &amp; Lore
                <select className={`text-sm ${SELECT}`} value={!leaders ? "off" : artifacts ? "new" : "original"} onChange={(e) => set({ leaders: e.target.value !== "off", artifacts: e.target.value === "new" })}>
                  <option value="off">Off</option>
                  <option value="original">Original</option>
                  <option value="new">Fated Leaders</option>
                </select>
              </label>
              {leaders && (
                <label className={FIELD}>
                  Lore cards each
                  <select className={`text-sm ${SELECT}`} value={lores} onChange={(e) => set({ lores: +e.target.value })}>
                    {[1, 2, 3, 4, 5].map((k) => (
                      <option key={k}>{k}</option>
                    ))}
                  </select>
                </label>
              )}
              <label className={FIELD}>
                Setup card
                <select className={`cards text-sm ${SELECT}`} value={card ?? ""} disabled={!cards.length} onChange={(e) => set({ card: e.target.value })}>
                  <option value="">Random</option>
                  {cards.map(({ name }, i) => (
                    <option key={name} value={name}>
                      <Face src={cardImage({ id: `${total + saved}SETUP0${i + 1}` })} />
                      {name.replace(/^\d Player /, "")}
                    </option>
                  ))}
                </select>
              </label>
              <label className={FIELD} title="Scavengers &amp; Scouts: 31 other Court cards in place of the original ones, from the 2026 print-and-play of Lost Vaults &amp; Fated Leaders">
                Court deck
                <select className={`text-sm ${SELECT}`} value={vaults ? "new" : "original"} onChange={(e) => set({ vaults: e.target.value === "new" })}>
                  <option value="original">Original</option>
                  <option value="new">Scavengers &amp; Scouts</option>
                </select>
              </label>
              <label className={FIELD} title="A Reach Politics card shuffles in 5 or 6 cards from the other Court deck and gives the Court its own twist, from the 2026 print-and-play of Lost Vaults &amp; Fated Leaders">
                Politics
                <select className={`cards tall text-sm ${SELECT}`} value={politics || ""} onChange={(e) => set({ politics: e.target.value })}>
                  <option value="">Off</option>
                  <option value="random">Random</option>
                  {POLITICS.map(({ id, name }) => (
                    <option key={id} value={id}>
                      <Face src={kitImage(id)} />
                      {name.replace(" Politics", "")}
                    </option>
                  ))}
                </select>
              </label>
              <label className={FIELD} title="A Reach Feature card adds something to the map, from the 2026 print-and-play of Lost Vaults &amp; Fated Leaders">
                Reach Feature
                <select className={`cards tall text-sm ${SELECT}`} value={feature || ""} onChange={(e) => set({ feature: e.target.value })}>
                  <option value="">Off</option>
                  <option value="random">Random</option>
                  {FEATURES.map(({ id, name }) => (
                    <option key={id} value={id}>
                      <Face src={kitImage(id)} />
                      {name}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          )}
          <h2 className="label mt-4 mb-1 pl-3">Table</h2>
          <label className={SETTING} title="Keeps face-up discards in their own pile">
            Face-up discards
            <input type="checkbox" className="size-4" checked={split} onChange={(e) => set({ split: e.target.checked })} />
          </label>
          <label className={`mt-1 ${SETTING}`} title="A button that shows what the Medium bot would do">
            Hints
            <input type="checkbox" className="size-4" checked={hints} onChange={(e) => set({ hints: e.target.checked })} />
          </label>
          <label
            className={`mt-1 ${SETTING}`}
            title="Until new information: back to the last pick that showed something hidden. Any of your turns: back to any of your picks, with the same dice and cards to come. It needs a table with one person."
          >
            Undo
            <select className={SELECT} value={undo ?? "turn"} onChange={(e) => set({ undo: e.target.value as Settings["undo"] })}>
              <option value="off">Off</option>
              <option value="turn">Until new information</option>
              <option value="any" disabled={expected > 1}>
                Any of your turns
              </option>
            </select>
          </label>
          <label className={`mt-1 ${SETTING}`}>
            Show others&apos; plays
            <select
              className={SELECT}
              value={step}
              onChange={(e) => {
                setStep(e.target.value as Speed);
                setStepSpeed(e.target.value as Speed);
                void keep({ key: key(), speed: e.target.value as Speed });
              }}
            >
              <option value="off">Immediately</option>
              <option value="fast">Quickly</option>
              <option value="slow">Slowly</option>
            </select>
          </label>
        </div>
        <div className="md:self-end">
          {saved > 0 && (
            <p className="mt-5 mb-0 text-center text-sm text-balance">
              If you close this page, the game starts once your {friends} {saved > 1 ? "join" : "joins"}.
            </p>
          )}
          <button
            className={`${saved ? "quiet mt-3 font-semibold" : "primary mt-5"} w-full py-2 text-lg`}
            disabled={total < 2 || total > seats}
            onClick={() => start({ table, players: players.map((p) => p._id), ...gameOf(settings, players.length), bots, versions: JSON.parse(process.env.VERSIONS!) })}
          >
            {total < 2 ? (saved ? `Waiting for your ${friends}` : "Invite a friend or add a bot to start") : saved ? `Start without your ${friends}` : `Start with ${new Intl.ListFormat("en").format(company)}`}
            {starts && !saved && <Countdown to={starts} />}
          </button>
          <p className="mt-3 mb-0 text-center text-sm opacity-75">
            New to Arcs? Read the{" "}
            <a href="https://buriedgiant.visnup.com/arcs" target="_blank" rel="noopener" className="underline">
              rules
            </a>
            .
          </p>
        </div>
      </section>
    </div>
  );
}

/** The seconds left until `to`. */
function Countdown({ to }: { to: number }) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const interval = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(interval);
  }, []);
  return (
    <span className="ml-2 tabular-nums opacity-60" aria-hidden>
      {Math.max(0, Math.min(60, Math.ceil((to - now) / 1e3)))}
    </span>
  );
}

/** Opens the share sheet on a phone, and copies the link elsewhere. Returns what to say, or null if they closed the sheet. Neither works over plain http, like a LAN address. */
async function share() {
  const url = location.href;
  try {
    if ("share" in navigator && matchMedia("(pointer: coarse)").matches) {
      await navigator.share({ url });
      return "Your friend will show up here.";
    }
    await navigator.clipboard.writeText(url);
    return "Copied! Share it and they’ll show up here.";
  } catch (e) {
    return e instanceof DOMException && e.name === "AbortError" ? null : undefined;
  }
}

/** A seat the table waits for a friend to take. Clicking it shares the link again. */
function Saved({ told, share, remove }: { told?: string; share: () => void; remove: () => void }) {
  const hydrated = useHydrated();
  return (
    <li className="flex min-h-10 items-center gap-2 rounded-lg bg-white/10 pr-3">
      {hydrated && !navigator.clipboard ? (
        <label className="flex min-w-0 flex-1 items-center gap-2 pl-3 text-sm">
          <span className="opacity-50">
            <Person color="white" />
          </span>
          <span className="shrink-0 opacity-75">Share this link:</span>
          <input readOnly value={location.href} className="min-w-0 flex-1 rounded-lg bg-white/10 px-2 py-1 text-white" onFocus={(e) => e.target.select()} />
        </label>
      ) : (
        <button
          className="flex min-h-10 min-w-0 flex-1 items-center gap-2 bg-transparent py-0 pr-0 pl-3 text-left text-sm leading-tight font-normal text-white/80 hover:text-white"
          title="Share the link again"
          onClick={share}
        >
          <span className="opacity-50">
            <Person color="white" />
          </span>
          <span aria-live="polite">{told ?? "Waiting for a friend"}</span>
        </button>
      )}
      <button className="quiet size-7 rounded-full p-0 text-sm" aria-label="Stop waiting for a friend" title="Stop waiting for them" onClick={remove}>
        ✕
      </button>
    </li>
  );
}
