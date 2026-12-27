import assert from "node:assert/strict";
import { isDeepStrictEqual } from "node:util";
import { DECK, deck, type Suit } from "./cards.ts";
import { WEAPON_CARTEL } from "./artifacts.ts";
import { COURT } from "./court.ts";
import { VAULTS_COURT } from "./vaults.ts";
import { AGENT, CITY, Game, mulberry32, type Player, SHIP } from "./game.ts";
import { adjacency, id, RESOURCES, SETUPS, SLOTS, TYPE } from "./map.ts";

/** A game with nothing on the map, nothing held and no task pending, for setting up a position by hand. */
export function blank(players = 3, rng = mulberry32(1)) {
  const g = new Game({ players, rng, first: 0, setup: SETUPS.find((s) => s.seats.length === players)! });
  g.fresh = g.fresh.map((r) => r.map(() => 0));
  g.damaged = g.damaged.map((r) => r.map(() => 0));
  g.buildings = SLOTS.map((k) => Array(k).fill(null));
  for (const p of g.players) Object.assign(p, { slots: Array(6).fill(null), cities: 5, starports: 5, ships: 15, agents: 10 });
  for (const r of RESOURCES) g.supply[r] = 5;
  g.blocked = g.blocked.map(() => false);
  g.adj = adjacency([]);
  g.stack = [];
  return g;
}
/** Ends the turn under way without taking any actions. */
export function finish(g: Game) {
  for (let d = g.decision(); d?.options.some((c) => c.kind === "done"); d = g.decision()) g.apply({ kind: "done" });
}
/** A ship for each player off on its own, so nobody counts as eliminated. */
export const fleet = (g: Game) => g.players.forEach((_, seat) => (g.fresh[s("6.0")][seat] = 1));
/** Starts `seat`'s turn with `pips` pips of `suit`, past the Prelude. */
export function turn(g: Game, seat: number, suit: Suit = "aggression", pips = 3) {
  g.turn = { seat, suit, pips, mode: "lead", prelude: false, weapon: false, taxed: [], built: [], spent: [], preludes: 0, secured: [], fenced: false, summoned: false };
}
/** Starts `seat`'s turn in its Prelude, waiting on its first choice. */
export function prelude(g: Game, seat: number, suit: Suit = "aggression", pips = 3) {
  turn(g, seat, suit, pips);
  g.turn!.prelude = true;
  g.lead ??= card(suit, 3);
  g.stack = [{ t: "act", seat }];
}
export const court = (id: string) => [...COURT, ...VAULTS_COURT, WEAPON_CARTEL].find((c) => c.id === id)!;
/** Moves Court card `id` out of the Court and its deck into `seat`'s Guild cards. */
export function give(g: Game, seat: number, id: string) {
  g.courtDeck = g.courtDeck.filter((c) => c.id !== id);
  g.court = g.court.filter((c) => c.card.id !== id);
  g.players[seat].guild.push(court(id));
}
/** `seat` secures Court card `id`, played into the Court's first spot. */
export function secure(g: Game, seat: number, id: string) {
  g.courtDeck = g.courtDeck.filter((c) => c.id !== id);
  g.court[0] = { card: court(id), agents: g.players.map((_, i) => (i === seat ? 1 : 0)) };
  turn(g, seat);
  g.stack = [{ t: "act", seat }];
  g.act(seat, { kind: "secure", card: 0 });
}
export const card = (suit: string, number: number) => DECK.find((c) => c.suit === suit && c.number === number)!;
export const ids = (p: Player) => p.guild.map((c) => c.id);
export const s = id;
/** Dice that roll the given face indexes, in order. */
export const dice =
  (...faces: number[]) =>
  () =>
    (faces.shift() ?? 0) / 6 + 0.01;

/** Every piece is somewhere: supply, map, a trophies or captives box, the Court, or an Outrage slot. */
export function census(g: Game) {
  const held = (owner: number, k: number) => g.players.reduce((x, p) => x + p.trophies[owner][k], 0);
  const dealt = !g.stack.some((t) => t.t === "setup");
  g.players.forEach((p: Player, seat) => {
    const map = g.fresh.reduce((x, r) => x + r[seat], 0) + g.damaged.reduce((x, r) => x + r[seat], 0);
    // Hated and Decentralized scrap pieces in setup
    const hated = p.leader === "LEAD10" && dealt ? 1 : 0;
    assert.equal(p.ships + map + held(seat, SHIP) + (g.feature?.lost?.[seat] ?? 0), 15 - 2 * hated, `ships of ${seat}`);
    const cities = g.buildings.flat().filter((b) => b?.owner === seat && b.kind === "city").length;
    assert.equal(p.cities + cities + held(seat, CITY), p.leader === "LEAD13" && dealt ? 3 : 5, `cities of ${seat}`);
    const court = g.court.reduce((x, c) => x + c.agents[seat], 0);
    const captive = g.players.reduce((x, q) => x + q.captives[seat], 0);
    assert.ok(p.agents + court + captive + held(seat, AGENT) + p.outrage.length >= 10 - 3 * hated, `agents of ${seat}`);
    assert.ok(p.agents + court + captive + held(seat, AGENT) <= 10 - 3 * hated, `agents of ${seat}`);
  });
  for (const r of RESOURCES) {
    const spent = g.turn?.spent.filter((x) => x === r).length ?? 0;
    const mythic = g.mythic?.filter((x) => x === r).length ?? 0;
    const total = mythic + spent + g.supply[r] + g.players.reduce((x, p) => x + [...p.slots, ...p.extra].filter((x) => x === r).length, 0);
    const neutral = g.neutral ? TYPE.filter((t, sys) => t === r && g.blocked[sys] && !g.feature?.covered?.includes(sys)).length : 0;
    assert.equal(total + neutral, 5, `${r}`);
  }
  // Power Struggle waits on its task to reach the discard
  const struggle = g.stack.filter((t) => t.t === "struggle").length;
  assert.equal(g.court.length + g.courtDeck.length + g.courtDiscard.length + g.unions.length + g.players.reduce((x, p) => x + p.guild.length, 0) + struggle, COURT.length);
  const cards = [...g.discard, ...g.played.map((x) => x.card), ...g.players.flatMap((p) => p.hand)];
  assert.equal(cards.filter((c) => !c.mandate).length, g.chapter > 1 || g.discard.length ? deck(g.n).length : 0, "action cards");
  assert.ok(cards.filter((c) => c.mandate).length <= (g.n === 5 ? 5 : 0), "Mandates");
  assert.ok(!g.discard.some((c) => c.mandate), "no Mandate in the discard");
}
export const leads = (g: Game, seat: number, leader: string) => (g.players[seat].leader = leader);
export const learns = (g: Game, seat: number, ...lore: string[]) => (g.players[seat].lore = lore);
export const kinds = (g: Game, seat: number, ...allowed: ("tax" | "build" | "repair" | "move" | "battle" | "influence" | "secure")[]) => g.actions(seat, allowed);
/** Whether `options` includes `want` exactly. */
export const has = (options: readonly object[], want: object) => options.some((o) => isDeepStrictEqual(o, want));
/** How many resources `p` holds, or how many `r`. */
export const held = (p: Pick<Player, "slots" | "extra">, r?: string) => [...p.slots, ...p.extra].filter((x) => (r ? x === r : x)).length;
export const city = (owner: number, damaged = false) => ({ owner, kind: "city" as const, damaged });
