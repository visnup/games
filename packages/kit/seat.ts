import { useMutation, useQuery } from "convex/react";
import type { ApiFromModules } from "convex/server";
import type { GenericId } from "convex/values";
import { useEffect, useRef, useState } from "react";
import type { players } from "./players.ts";

/** An app's `api.players`. */
type Players = ApiFromModules<{ players: ReturnType<typeof players> }>["players"];
type Id = GenericId<"players">;

/** This tab's seat at `table`, kept by a ping every 5 s: undefined while joining, null when every seat is taken. */
export function useSeat(api: Players, table: string) {
  const join = useMutation(api.join);
  const ping = useMutation(api.ping);
  const [player, setPlayer] = useState<Awaited<ReturnType<typeof join>>>();
  const joining = useRef(false);

  useEffect(() => {
    if (player) sessionStorage.setItem(`player ${table}`, player.id);
  }, [player, table]);

  useEffect(() => {
    if (!player && !joining.current) {
      joining.current = true;
      // kept by table, so visiting another table in this tab doesn't give up a seat at this one
      const id = (sessionStorage.getItem(`player ${table}`) as Id | null) ?? undefined;
      join({ table, id }).then(setPlayer);
    }
  }, [join, table, player]);

  useEffect(() => {
    const interval = setInterval(() => {
      if (player) ping({ id: player.id });
    }, 5e3);
    return () => clearInterval(interval);
  }, [ping, player]);

  return player;
}

/** Your name at the table, remembered across tables in this browser, and saved shortly after typing stops. */
export function useName(api: Players, me: Id) {
  const rename = useMutation(api.rename);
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
  return [name, setName] as const;
}

/** Who's at `table`, by seat. */
export function useActive(api: Players, table: string) {
  const [now, setNow] = useState(() => Math.floor(Date.now() / 5e3) * 5e3);
  // each new `now` is a new query, so keep showing the last list while it loads
  const active = useQuery(api.active, { table, now });
  const [players, setPlayers] = useState<NonNullable<typeof active>>([]);
  if (active && active !== players) setPlayers(active);
  useEffect(() => {
    const interval = setInterval(() => setNow(Math.floor(Date.now() / 5e3) * 5e3), 5e3);
    return () => clearInterval(interval);
  }, []);
  return players;
}
