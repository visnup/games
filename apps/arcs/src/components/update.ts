import { useEffect, useRef, useState } from "react";

type Versions = { git: string; engine: string };
const built: Versions = JSON.parse(process.env.VERSIONS!);

/** Reloads, unless that would lose a message being written. */
const refresh = () => [...document.querySelectorAll("textarea")].some((t) => t.value) || location.reload();

/**
 * Watches for a deploy, on focus and after each pick, at most every 30 seconds, or every 2 once
 * the page is `behind` its server. A hidden tab reloads on any change. So does a game that opens
 * on a page from before the engine changed, like one left in the lobby. Returns whether a new
 * engine's page is up to reload to.
 */
export function useUpdate(picks: number, behind: boolean): boolean {
  const [live, setLive] = useState<Versions>();
  const checked = useRef(0);
  const opened = useRef(false);
  useEffect(() => {
    const check = (every = 30e3) => {
      if (Date.now() - checked.current < every) return;
      checked.current = Date.now();
      fetch("/api/version")
        .then((r) => r.json())
        .then((live: Versions) => {
          // a page this young is as new as a reload gets
          if (!opened.current && live.engine !== built.engine && performance.now() > 30e3) return location.reload();
          opened.current = true;
          setLive(live);
        })
        .catch(() => {});
    };
    const shown = () => document.visibilityState === "visible" && check();
    const focus = () => check();
    check();
    const poll = behind ? setInterval(() => check(1e3), 2e3) : undefined;
    document.addEventListener("visibilitychange", shown);
    addEventListener("focus", focus);
    return () => {
      clearInterval(poll);
      document.removeEventListener("visibilitychange", shown);
      removeEventListener("focus", focus);
    };
  }, [picks, behind]);
  const changed = !!live && (live.git !== built.git || live.engine !== built.engine);
  useEffect(() => {
    if (!changed) return;
    const hidden = () => document.visibilityState === "hidden" && refresh();
    hidden();
    document.addEventListener("visibilitychange", hidden);
    return () => document.removeEventListener("visibilitychange", hidden);
  }, [changed]);
  return !!live && live.engine !== built.engine;
}
