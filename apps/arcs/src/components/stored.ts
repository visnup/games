import { useSyncExternalStore } from "react";

/** A preference this browser remembers, `initial` until it's changed. */
export function useStored(key: string, initial = false) {
  const value = useSyncExternalStore(
    (changed) => {
      stored.add(changed);
      addEventListener("storage", changed);
      return () => {
        stored.delete(changed);
        removeEventListener("storage", changed);
      };
    },
    () => (localStorage.getItem(key) ?? String(initial)) === "true",
    () => initial,
  );
  const save = (v: boolean) => {
    localStorage.setItem(key, String(v));
    for (const changed of stored) changed();
  };
  return [value, save] as const;
}
const stored = new Set<() => void>();
