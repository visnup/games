import { WEAPON_CARTEL } from "./artifacts.ts";
import { COURT, type Court } from "./court.ts";
import { CAMPAIGN_CARDS } from "./fates.ts";
import type { Game } from "./game.ts";
import { SYSTEMS } from "./map.ts";
import { VAULTS_COURT } from "./vaults.ts";

// A board as text, to hand from one engine to another. The engines compare cards by identity, so
// an object the board holds twice loads as one object, and a Court card as the loading engine's own.

// the campaign prints some base cards again, under the same id
const named = (c: { id?: unknown; print?: unknown }) => `${c.id} ${c.print}`;
const OWN = new Map([...COURT, ...VAULTS_COURT, WEAPON_CARTEL, ...CAMPAIGN_CARDS.values()].map((c) => [named(c), c]));
/** What a game is made with, which isn't part of its board. */
const MADE = ["rng", "log", "policies", "tradeless", "exact"];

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

/** Fields a board from an earlier engine may lack, where a new game's value is right mid-game too. */
const ADDED = [
  "kit",
  "laughs",
  "vaults",
  "truce",
  "trove",
  "politics",
  "dropouts",
  "shown",
  "feature",
  "halls",
  "spies",
  "infiltrated",
  "jammed",
  "returned",
  "duty",
  "callings",
  "crier",
  "mind",
  "forged",
  "marked",
  "ball",
  "zeroed",
  "passers",
  "partners",
  "spotlights",
  "glimpsed",
  "agreed",
  "regime",
  "turned",
  "cadres",
  "reserved",
  "discontent",
  "tapping",
  "sympathy",
  "pledges",
  "cells",
  "founder",
];
/** Fields only an earlier engine has. */
const DROPPED = ["vaulted"];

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
    // a card with a Spy on it is its own object, with the card under it in `bare`
    const own = "text" in out && !("spy" in out) && OWN.get(named(out));
    return own ? (seen[at] = own) : out;
  };
  const fields = open(JSON.parse(board) as Saved) as object;
  // until 2026-12-28 `hosts` was one row, for whoever had Happy Hosts
  const old = fields as { hosts?: (number | number[])[]; players: { guild: { id: string }[] }[]; herald?: number | null };
  if (old.hosts?.some((x) => typeof x === "number")) {
    const row = Array.from({ length: old.players.length + 1 }, (_, o) => (old.hosts![o] as number) ?? 0);
    const seat = old.players.findIndex((p) => p.guild.some((c) => c.id === "F1012"));
    old.hosts = [];
    old.hosts[seat < 0 ? (old.herald ?? 0) : seat] = row;
  }
  // until 2026-12-28 `fawned` was one flag for both printings of Sycophants
  const flag = fields as { fawned?: boolean | string[]; stack: { t: string; seat: number; card?: string }[]; players: { guild: Court[] }[] };
  if (typeof flag.fawned === "boolean") {
    flag.fawned = flag.fawned ? ["F1102", "F1702"] : [];
    for (const t of flag.stack)
      if (t.t === "sycophants") {
        const c = flag.players[t.seat].guild.find((c) => c.id === "F1102");
        t.card = c?.print ?? "F1102";
      }
  }
  // until 2026-12-29 Breaking Gates left a Pilgrim on the broken gate, and the Twisted Passage is system `SYSTEMS`
  const broken = fields as { passages?: number[]; pilgrims?: number[] };
  if (broken.passages?.length) broken.pilgrims = broken.pilgrims?.map((s) => (broken.passages!.includes(s) ? SYSTEMS : s));
  // until 2026-12-29 the Weapons War ran short of went out one at a time
  for (const t of (fields as { stack: { t: string; picked?: number[] }[] }).stack) if (t.t === "arms") t.picked ??= [];
  // until 2026-12-31 Resilient named only who repairs, and Logistics Chief how far down the map it was
  const { stack, battle } = fields as { stack: { t: string; seat: number; of?: number; system?: number; placed?: unknown[] }[]; battle?: { attacker: number; system: number } | null };
  for (const t of stack) {
    if (t.t === "resilient" && t.of === undefined) Object.assign(t, { seat: battle!.attacker, of: t.seat, system: battle!.system });
    if (t.t === "muster") t.placed ??= [];
  }
  // until 2026-12-30 the Founder's Fate stood for the Founder of the Commonwealth title
  const titled = fields as { founder?: number | null; laws?: string[]; fate?: (string | null)[] };
  if (!("founder" in titled) && titled.laws?.includes("F214") && titled.fate?.includes("F2")) titled.founder = titled.fate.indexOf("F2");
  const lacks = Object.keys(game).filter((k) => !(k in fields) && !MADE.includes(k) && !ADDED.includes(k));
  const extra = Object.keys(fields).filter((k) => !(k in game) && !DROPPED.includes(k));
  if (lacks.length + extra.length) throw new Error(`the board lacks [${lacks}] and this engine lacks [${extra}]: list them in ADDED or DROPPED, or convert them`);
  for (const k of DROPPED) Reflect.deleteProperty(fields, k);
  return Object.assign(game, fields);
}
