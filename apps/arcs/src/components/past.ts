import { useEffect, useState } from "react";
import type { Doc } from "../../convex/_generated/dataModel";
import { knows, type Past, pastOf, Unplayable } from "../past.ts";
import { setup } from "../replay.ts";
import { ENGINE, type Stretch } from "../stretches.ts";

/** A game's past on earlier engines, undefined when this one plays it all, null while it loads, and "unplayable" when an engine can't replay its picks. */
export function usePast(game: Doc<"games"> & { log: number[]; engines: Stretch[] }): Past | "unplayable" | undefined | null {
  const { log, engines } = game;
  const last = engines.at(-1);
  const now = !last || (engines.length === 1 && last.engine === ENGINE);
  // this engine's picks don't change it
  const n = last?.engine === ENGINE ? last.from : log.length;
  const key = JSON.stringify([game._id, n, engines.filter((s) => s.from < n)]);
  const [past, setPast] = useState<{ key: string; past?: Past | "unplayable" }>();
  useEffect(() => {
    if (now) return;
    let gone = false;
    let retry: ReturnType<typeof setTimeout>;
    if (knows(engines))
      pastOf({ ...setup(game), bots: game.seats.map(() => false as const) }, log, engines).then(
        (past) => gone || setPast({ key, past }),
        (e) => {
          if (!gone && e instanceof Unplayable) setPast({ key, past: "unplayable" });
          else if (!gone) retry = setTimeout(() => location.reload(), 10e3);
          throw e;
        },
      );
    return () => {
      gone = true;
      clearTimeout(retry);
    };
  }, [now, key]); // eslint-disable-line react-hooks/exhaustive-deps
  return now ? undefined : past?.key === key ? past.past : null;
}
