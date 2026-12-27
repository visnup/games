import { type Speed, SPEEDS } from "kit/speed.ts";
import Head from "next/head";
import { useRouter } from "next/router";
import { useEffect, useMemo, useState } from "react";
import type { Id } from "../../../../convex/_generated/dataModel";
import { Board } from "../../../components/Board";
import { useSky } from "../../../components/Sky";
import { useHydrated } from "../../../components/hydrated";
import { actName } from "../../../describe.ts";
import { ENGINE } from "../../../stretches.ts";

/** Medium bots in every seat play a game from `?seed=` (1 by default) and the board shows it, at `?at=` decisions or at the end. `?players=`, `?campaign`, `?kit` (Campaign Kit One), `?halls` (its new Fates), `?vaults` (the new Court deck), `?leaders`, `?artifacts` (with the new leaders and artifacts), `?politics=`, `?feature=` (a Politics card's id), `?lores=` (lore cards each), `?split` and `?card=` (a setup card's name) set it up as the lobby would. `?seat=` watches from that seat, as a person, for the boxes only a seated person sees, like a chapter's scoring. `?then=` plays on to that decision a moment after loading, as if others had picked: past a chapter's end, the seat sees its scoring. `?speed=` is the Options menu's: fast, slow or off. The longest run of picks for a setup stays in sessionStorage, so a reload replays it in place of the bots; `?fresh` plays the bots again. */
export default function TestGame() {
  const { query, isReady } = useRouter();
  // the server renders no game: without a query, the router is ready on the client's first render and not on the server's
  const hydrated = useHydrated();
  const [later, setLater] = useState(false);
  const setup = useMemo(() => {
    if (!isReady || !hydrated) return null;
    const on = (k: string) => k in query && query[k] !== "0";
    const campaign = on("campaign");
    const players = Number(query.players ?? 3);
    return {
      players,
      seed: Number(query.seed ?? 1),
      bots: Array.from({ length: players }, () => "default" as const),
      campaign,
      kit: campaign && (on("kit") || on("halls")),
      halls: campaign && on("halls"),
      vaults: !campaign && on("vaults"),
      leaders: !campaign && (on("leaders") || on("artifacts")),
      artifacts: !campaign && on("artifacts"),
      politics: !campaign && typeof query.politics === "string" ? query.politics : undefined,
      feature: !campaign && typeof query.feature === "string" ? query.feature : undefined,
      lores: query.lores ? Number(query.lores) : undefined,
      split: on("split"),
      fixed: true,
      card: typeof query.card === "string" ? query.card : undefined,
    };
  }, [isReady, hydrated, query]);
  // the bots play in a worker, up to `?at=` or `?then=`, and the page shows how far they've got
  const [played, setPlayed] = useState<{ key: string; made?: number[]; n?: number; chapter?: number; act?: number }>();
  const stop = query.at ? Math.max(Number(query.at), Number(query.then ?? 0)) : undefined;
  const ready = !!played?.made;
  useEffect(() => {
    if (query.then === undefined || !ready) return;
    const timeout = setTimeout(() => setLater(true), 1000);
    return () => clearTimeout(timeout);
  }, [query.then, ready]);
  const take = typeof query.take === "string" ? query.take : "";
  const key = JSON.stringify([setup, stop, take]);
  useEffect(() => {
    if (!setup) return;
    const stored = `test-game:${JSON.stringify([setup, take])}`;
    const cached: number[] = "fresh" in query ? [] : JSON.parse(sessionStorage.getItem(stored) ?? "[]");
    const worker = new Worker(new URL("../../../components/test.worker.ts", import.meta.url), { type: "module" });
    worker.onmessage = ({ data }) => {
      setPlayed({ key, ...data });
      if (data.made && (data.made.length > cached.length || "fresh" in query)) sessionStorage.setItem(stored, JSON.stringify(data.made));
    };
    worker.postMessage([setup, stop, take ? take.split(",") : [], cached]);
    return () => worker.terminate();
  }, [setup, stop, take, key, query]);
  const saved = useMemo(() => {
    if (!setup || played?.key !== key || !played.made) return null;
    const { made } = played;
    const seats = setup.bots.map((bot) => ({ bot }));
    const seed = setup.seed;
    const campaign = setup.campaign;
    const at = Math.min(Number((later && query.then) || query.at || made.length), made.length);
    const you = query.seat === undefined ? -1 : Number(query.seat);
    const seated = seats.map((s, i) => (i === you ? { player: "test" as Id<"players"> } : s));
    return {
      _id: "test" as Id<"games">,
      _creationTime: 0,
      table: "test",
      seed,
      seats: seated,
      campaign,
      kit: setup.kit,
      halls: setup.halls,
      vaults: setup.vaults,
      leaders: setup.leaders,
      artifacts: setup.artifacts,
      politics: setup.politics,
      feature: setup.feature,
      lores: setup.lores,
      split: setup.split,
      fixed: setup.fixed,
      card: setup.card,
      log: made.slice(0, at),
      engines: [{ engine: ENGINE, from: 0 }],
    };
  }, [setup, played, key, query, later]);
  useSky(!saved);
  return (
    <main>
      <Head>
        <title>{`Test game · seed ${query.seed ?? 1}${query.at ? ` at ${query.at}` : ""} · Arcs`}</title>
      </Head>
      {saved ? (
        <Board game={saved} me={"test" as Id<"players">} pace={String(query.speed) in SPEEDS ? (query.speed as Speed) : undefined} />
      ) : (
        <p className="m-0 grid min-h-dvh animate-pulse place-items-center p-6 text-center text-balance">
          {setup
            ? `Medium bots are playing ${setup.campaign ? "a campaign" : "a game"} for ${setup.players}${stop ? ` to pick ${stop}` : ""} to set up the board…${played?.key === key && played.n ? ` pick ${played.n}, ${played.act ? `${actName(played.act)}, ` : ""}chapter ${played.chapter}` : ""}`
            : "Loading…"}
        </p>
      )}
    </main>
  );
}
