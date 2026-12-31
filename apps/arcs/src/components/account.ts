import { useMutation, useQuery } from "convex/react";
import { useEffect, useSyncExternalStore } from "react";
import { setStepSpeed, type Speed, SPEEDS } from "kit/speed.ts";
import { api } from "../../convex/_generated/api";
import { browser, forget, key, subscribe } from "../browser.ts";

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

/** Notes the name `user`'s passkey shows, and whether that's new here: browsers tell you about each update, even to the same name. */
export function labeled({ id, name }: { id: string; name: string }) {
  const label = `${id} ${name}`;
  if (localStorage.getItem("passkey") === label) return false;
  localStorage.setItem("passkey", label);
  return true;
}

/**
 * This browser's account: undefined while it loads, null when it has none yet. Its name, speed, color,
 * and seats are copied to `localStorage`, where the board reads them as it first draws.
 */
export function useAccount() {
  const who = useSyncExternalStore(subscribe, key, () => null);
  const account = useQuery(api.accounts.get, who ? { key: who } : "skip");
  const move = useMutation(api.accounts.move);
  useEffect(() => {
    if (!who || account === undefined) return;
    // signed out from elsewhere, by ten newer sign-ins
    if (!account && who !== browser()) return forget(who);
    // TODO: drop after 2027-03-31, with `accounts:move`
    const old = kept();
    if (localStorage.getItem("tables") || (!account && (old.name || old.speed))) {
      void move({ key: who, ...old }).then(() => localStorage.removeItem("tables"));
      return;
    }
    if (!account) return;
    localStorage.setItem("name", account.name ?? "");
    if (account.speed) setStepSpeed(account.speed);
    localStorage.setItem("color", account.color ?? "");
    const ids = new Set<string | null>(account.tables.map((t) => t.player));
    for (const { table, player } of account.tables) if (!ids.has(localStorage.getItem(SEAT + table))) localStorage.setItem(SEAT + table, player);
  }, [who, account, move]);
  const { id, name, saved } = account ?? {};
  useEffect(() => {
    if (!id || !saved || typeof PublicKeyCredential === "undefined") return;
    const user = { id: btoa(id).replace(/=+$/, ""), name: name ?? "Player" };
    if (!labeled(user)) return;
    // Chrome and Safari update the name a passkey shows. Firefox doesn't have this
    void PublicKeyCredential.signalCurrentUserDetails?.({ rpId: location.hostname, userId: user.id, name: user.name, displayName: "" }).catch(() => {});
  }, [id, name, saved]);
  return account;
}
