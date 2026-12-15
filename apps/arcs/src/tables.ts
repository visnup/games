/** The tables this browser has visited, newest first, as `localStorage`'s `tables`: each table's name and when it was last open. */
export type Visit = { table: string; at: number };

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

export const subscribe = (changed: () => void) => {
  addEventListener("storage", changed);
  return () => removeEventListener("storage", changed);
};
export const snapshot = () => localStorage.getItem(KEY);
