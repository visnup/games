import { useQuery } from "convex/react";
import type { FunctionReference } from "convex/server";
import { useEffect, useState } from "react";
import { api } from "../../convex/_generated/api";

export const tick = () => Math.floor(Date.now() / 5e3) * 5e3;

/**
 * `query`'s people at `table`, asked afresh every 5 seconds. Each tick is a new query,
 * so it keeps the last answer while that loads, or gone seats would flicker.
 */
function usePeople<T>(query: FunctionReference<"query", "public", { table: string; now: number }, T>, table: string) {
  const [now, setNow] = useState(tick);
  useEffect(() => {
    const interval = setInterval(() => setNow(tick()), 5e3);
    return () => clearInterval(interval);
  }, []);
  const fresh = useQuery(query, { table, now });
  const [last, setLast] = useState(fresh);
  if (fresh !== undefined && fresh !== last) setLast(fresh);
  return last;
}

/** The people at `table` who pinged lately. */
export const useActive = (table: string) => usePeople(api.players.active, table);

/** The people at `table`, with those who are away. */
export const useAround = (table: string) => usePeople(api.players.around, table);
