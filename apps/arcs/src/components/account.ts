import { useMutation, useQuery } from "convex/react";
import { useEffect } from "react";
import { setStepSpeed, type Speed, SPEEDS } from "kit/speed.ts";
import { api } from "../../convex/_generated/api";
import { browser } from "../browser.ts";
import { useHydrated } from "./hydrated";

const SEAT = "player ";

/** What this browser kept before its account did: the last 20 tables, a seat's id for each, its name and its speed. */
function kept() {
  const step = localStorage.getItem("step");
  let tables: { table: string; at: number }[] = [];
  try {
    tables = JSON.parse(localStorage.getItem("tables") ?? "[]");
  } catch {}
  return {
    name: localStorage.getItem("name") ?? undefined,
    speed: step && step in SPEEDS ? (step as Speed) : undefined,
    tables,
    players: Object.keys(localStorage).flatMap((k) => (k.startsWith(SEAT) ? [localStorage.getItem(k)!] : [])),
  };
}

/**
 * This browser's account: undefined while it loads, null when it has none yet. Its name, speed and
 * seats are copied to `localStorage`, where the board reads them as it first draws.
 */
export function useAccount() {
  const hydrated = useHydrated();
  const account = useQuery(api.accounts.get, hydrated ? { browser: browser() } : "skip");
  const move = useMutation(api.accounts.move);
  useEffect(() => {
    if (account === undefined) return;
    // TODO: drop after 2027-03-31, with `accounts:move`
    const old = kept();
    if (localStorage.getItem("tables") || (!account && (old.name || old.speed))) {
      void move({ browser: browser(), ...old }).then(() => localStorage.removeItem("tables"));
      return;
    }
    if (!account) return;
    localStorage.setItem("name", account.name ?? "");
    if (account.speed) setStepSpeed(account.speed);
    for (const { table, player } of account.tables) if (!localStorage.getItem(SEAT + table)) localStorage.setItem(SEAT + table, player);
  }, [account, move]);
  return account;
}
