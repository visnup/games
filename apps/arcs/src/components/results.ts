import { DEALS, type Point, type Reviewed } from "../review.ts";

type Row = Point | Reviewed;
type Entry = { version: string; log: number[]; rows: Row[] };

/** Goes up when a review's rows change shape or units. */
const FORM = 5;
const versions: Record<string, string> = JSON.parse(process.env.VERSIONS!);
/** The engine and bots a review of a game depends on, by hash. */
export const engine = (leaders?: boolean) => [versions[leaders ? "leaders" : "base"], versions.medium, versions.hard, DEALS, FORM].join(" ");
/** The shape of a review's rows and the picks they're for. Results for another can't show. */
export const shape = (log: number[]) => `${FORM}.${log.length}.${log.reduce((h, x) => (Math.imul(h, 31) + x) | 0, 7)}`;

// by game and seat, the newest last. The browser keeps 16, 20 to 40 KB each, so a reload loses nothing.
const KEY = "reviews";
let entries: Map<string, Entry> | undefined;
function load() {
  if (entries) return entries;
  try {
    entries = new Map(JSON.parse(localStorage.getItem(KEY) ?? "[]"));
  } catch {
    entries = new Map();
  }
  return entries;
}
let saving = false;
function save() {
  if (saving) return;
  saving = true;
  setTimeout(() => {
    saving = false;
    try {
      localStorage.setItem(KEY, JSON.stringify([...load()].slice(-16)));
    } catch {}
  }, 3e3);
}

/** How many picks two logs of a game share. An undo parts them. */
export function common(a: number[], b: number[]) {
  let n = 0;
  while (n < a.length && n < b.length && a[n] === b[n]) n++;
  return n;
}

/** The rows kept for `key` that hold for `log`: a row depends only on the picks up to its own. */
export function kept<T extends Row>(key: string, version: string, log: number[]): T[] {
  const e = load().get(key);
  if (!e || e.version !== version || !Array.isArray(e.log)) return [];
  const n = common(e.log, log);
  return e.rows.filter((r) => r.n < n) as T[];
}

export function keep(key: string, version: string, log: number[], row: Row) {
  const rows = [...kept<Row>(key, version, log).filter((r) => r.n !== row.n), row].sort((a, b) => a.n - b.n);
  load().delete(key);
  load().set(key, { version, log, rows });
  save();
}
