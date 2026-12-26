import { COURT } from "./court.ts";
import { CAMPAIGN_CARDS } from "./fates.ts";
import type { Game } from "./game.ts";

// A board as text, to hand from one engine to another. The engines compare cards by identity, so
// an object the board holds twice loads as one object, and a Court card as the loading engine's own.

// the campaign prints some base cards again, under the same id
const named = (c: { id?: unknown; print?: unknown }) => `${c.id} ${c.print}`;
const OWN = new Map([...COURT, ...CAMPAIGN_CARDS.values()].map((c) => [named(c), c]));
/** What a game is made with, which isn't part of its board. */
const MADE = ["rng", "log", "policies"];

type Saved = null | boolean | number | string | { a: Saved[] } | { o: Record<string, Saved> } | { r: number } | { hole: 1 } | { undefined: 1 };

/** `game`'s board, without its dice. */
export function save(game: Game): string {
  const seen = new Map<object, number>();
  const pack = (x: unknown): Saved => {
    if (x === undefined) return { undefined: 1 };
    if (x === null || typeof x === "boolean" || typeof x === "string" || (typeof x === "number" && Number.isFinite(x))) return x;
    if (typeof x !== "object") throw new Error(`a board can't hold ${String(x)}`);
    const at = seen.get(x);
    if (at !== undefined) return { r: at };
    seen.set(x, seen.size);
    if (Array.isArray(x)) return { a: Array.from(x, (v, i) => (i in x ? pack(v) : { hole: 1 })) };
    if (Object.getPrototypeOf(x) !== Object.prototype) throw new Error(`a board can't hold a ${x.constructor.name}`);
    return { o: Object.fromEntries(Object.entries(x).map(([k, v]) => [k, pack(v)])) };
  };
  return JSON.stringify(pack(Object.fromEntries(Object.entries(game).filter(([k]) => !MADE.includes(k)))));
}

/** Puts a saved board on `game`, a new game with the same setup. */
export function load<G extends Game>(game: G, board: string): G {
  const seen: unknown[] = [];
  const open = (x: Saved): unknown => {
    if (x === null || typeof x !== "object" || "undefined" in x) return x === null || typeof x !== "object" ? x : undefined;
    if ("r" in x) return seen[x.r];
    const at = seen.length;
    if ("a" in x) {
      const out: unknown[] = new Array(x.a.length);
      seen.push(out);
      x.a.forEach((v, i) => (typeof v === "object" && v !== null && "hole" in v) || (out[i] = open(v)));
      return out;
    }
    if (!("o" in x)) throw new Error("not a board");
    const out: Record<string, unknown> = {};
    seen.push(out);
    for (const [k, v] of Object.entries(x.o)) out[k] = open(v);
    const own = "text" in out && OWN.get(named(out));
    return own ? (seen[at] = own) : out;
  };
  return Object.assign(game, open(JSON.parse(board) as Saved));
}
