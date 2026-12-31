import { useQuery } from "convex/react";
import { useEffect, useState } from "react";
import { api } from "../../convex/_generated/api";

export const tick = () => Math.floor(Date.now() / 5e3) * 5e3;

/**
 * The people at `table` who pinged lately, asked afresh every 5 seconds. Each tick is a new query,
 * so it keeps the last answer while that loads, or gone seats would flicker.
 */
export function useActive(table: string) {
  const [now, setNow] = useState(tick);
  useEffect(() => {
    const interval = setInterval(() => setNow(tick()), 5e3);
    return () => clearInterval(interval);
  }, []);
  const fresh = useQuery(api.players.active, { table, now });
  const [last, setLast] = useState(fresh);
  if (fresh !== undefined && fresh !== last) setLast(fresh);
  return last;
}
