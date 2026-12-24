/** The tables this browser has visited, newest first, as `localStorage`'s `tables`: each table's name and when it was last open. */
type Visit = { table: string; at: number };

const KEY = "tables";

export function visits(raw: string | null): Visit[] {
  try {
    return raw ? (JSON.parse(raw) as Visit[]).toSorted((a, b) => b.at - a.at) : [];
  } catch {
    return [];
  }
}

/** Records a visit to `table`, keeping the newest 20. */
export function visit(table: string) {
  const rest = visits(localStorage.getItem(KEY)).filter((v) => v.table !== table);
  localStorage.setItem(KEY, JSON.stringify([{ table, at: Date.now() }, ...rest].slice(0, 20)));
}

/** Takes `table` off the list, until its next visit. */
export function forget(table: string) {
  localStorage.setItem(KEY, JSON.stringify(visits(localStorage.getItem(KEY)).filter((v) => v.table !== table)));
  dispatchEvent(new Event("storage")); // the browser tells only other tabs
}

export const subscribe = (changed: () => void) => {
  addEventListener("storage", changed);
  return () => removeEventListener("storage", changed);
};
export const snapshot = () => localStorage.getItem(KEY);
