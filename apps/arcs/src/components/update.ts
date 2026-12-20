import { useEffect, useRef, useState } from "react";

type Versions = { git: string; base: string; leaders: string; campaign: string };
export type Kind = "base" | "leaders" | "campaign";
const built: Versions = JSON.parse(process.env.VERSIONS!);

/**
 * Watches for a deploy, on focus and after each pick, at most every 30 seconds. When the engine
 * for `kind` changed, the page reloads at once, or after the player's turn. When only the site
 * changed, it reloads the next time the tab hides between turns. Returns whether a reload waits on
 * the player's turn.
 */
export function useUpdate(kind: Kind, turn: boolean, picks: number): boolean {
  const [live, setLive] = useState<Versions>();
  const checked = useRef(0);
  useEffect(() => {
    const check = () => {
      if (Date.now() - checked.current < 30e3) return;
      checked.current = Date.now();
      fetch("/api/version")
        .then((r) => r.json())
        .then(setLive)
        .catch(() => {});
    };
    const shown = () => document.visibilityState === "visible" && check();
    check();
    document.addEventListener("visibilitychange", shown);
    addEventListener("focus", check);
    return () => {
      document.removeEventListener("visibilitychange", shown);
      removeEventListener("focus", check);
    };
  }, [picks]);
  const engine = !!live && live[kind] !== built[kind];
  const site = !!live && live.git !== built.git;
  useEffect(() => {
    if (engine && !turn) location.reload();
  }, [engine, turn]);
  useEffect(() => {
    if (!site || engine || turn) return;
    const hidden = () => document.visibilityState === "hidden" && location.reload();
    document.addEventListener("visibilitychange", hidden);
    return () => document.removeEventListener("visibilitychange", hidden);
  }, [site, engine, turn]);
  return engine && turn;
}
