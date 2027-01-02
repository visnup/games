import assert from "node:assert/strict";
import { isDeepStrictEqual } from "node:util";
import { type Action, DECK, deck, type Suit } from "./cards.ts";
import type { Campaign } from "./campaign.ts";
import { WEAPON_CARTEL } from "./artifacts.ts";
import { COURT } from "./court.ts";
import { VAULTS_COURT } from "./vaults.ts";
import { AGENT, CITY, Game, mulberry32, type Player, SHIP, STARPORT } from "./game.ts";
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
  g.turn = { seat, suit, pips, mode: "lead", prelude: false, weapon: false, taxed: [], built: [], spent: [], preludes: 0, secured: [], fenced: 0, summoned: false };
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
  const cards = [...g.discard, ...g.faceup, ...g.played.map((x) => x.card), ...g.players.flatMap((p) => p.hand)];
  assert.equal(cards.filter((c) => !c.mandate).length, g.chapter > 1 || g.discard.length || g.faceup.length ? deck(g.n).length : 0, "action cards");
  assert.ok(cards.filter((c) => c.mandate).length <= (g.n === 5 ? 5 : 0), "Mandates");
  assert.ok(!g.discard.some((c) => c.mandate), "no Mandate in the discard");
}
/** Every piece is somewhere: a supply, the map, a trophies or captives box, the Court, a Fate card or the Imperial Trust. */
export function campaignCensus(g: Campaign) {
  const n = g.n;
  const held = (owner: number, k: number) => g.players.reduce((x, p) => x + p.trophies[owner][k], 0) + (g.hunger[owner]?.[k] ?? 0);
  const map = (owner: number) => g.fresh.reduce((x, r) => x + r[owner], 0) + g.damaged.reduce((x, r) => x + r[owner], 0);
  const built = (owner: number, kind: string) => [...g.buildings.flat(), ...g.rubble].filter((b) => b?.owner === owner && b.kind === kind).length;
  g.players.forEach((p, seat) => {
    const f = g.flagship[seat];
    const board = (kind: string) => (f ? [...f.upgrades, ...f.armor].filter((x) => x?.kind === kind).length : 0);
    if (f) assert.ok(g.fresh[f.system][seat] > 0 && f.armor.every((x, i) => !x || f.upgrades[i]), `Flagship of ${seat}`);
    assert.equal(p.ships + map(seat) + held(seat, SHIP) + (g.scuttled[seat] ?? 0) + g.hosts.reduce((x, row) => x + (row?.[seat] ?? 0), 0) + (g.levy[seat] ?? 0) + (g.dead[seat] ?? 0), f ? 16 : 15, `ships of ${seat}`);
    assert.equal(p.cities + built(seat, "city") + board("city") + held(seat, CITY), 5, `cities of ${seat}`);
    assert.equal(p.starports + built(seat, "starport") + board("starport") + held(seat, STARPORT), 5, `starports of ${seat}`);
    const court = g.court.reduce((x, c) => x + c.agents[seat], 0);
    const captive = g.players.reduce((x, q) => x + q.captives[seat], 0);
    const favors = g.favors.reduce((x, f) => x + f[seat], 0);
    const moving = g.stack.reduce((x, t) => x + (t.t === "scatter" ? t.agents[seat] : 0), 0);
    const agents =
      p.agents + court + captive + favors + held(seat, AGENT) + g.rumors.reduce((x, r) => x + r.agents[seat], 0) + g.moles(seat) + +(g.truce?.spy === seat) + g.unions.filter((u) => u.card.spy === seat).length + moving;
    const sown = g.sown.filter((x) => x.seat === seat).length;
    // a placeholder someone Forgave is a Favor until its agent comes home
    assert.ok(agents + sown <= 10 + p.owed && agents + sown + p.outrage.length + (g.eaten[seat] ?? 0) >= 10, `agents of ${seat}: ${agents}`);
  });
  assert.equal(g.imperial + map(g.E) + held(g.E, SHIP) + (g.scuttled[g.E] ?? 0) + g.hosts.reduce((x, row) => x + (row?.[g.E] ?? 0), 0) + (g.dead[g.E] ?? 0), 15, "Imperial ships");
  assert.equal(g.blight + map(g.B) + held(g.B, SHIP), 24, "Blight");
  assert.equal(g.freeCities + built(g.F, "city") + held(g.F, CITY), 28, "Free cities");
  assert.equal(g.freeStarports + built(g.F, "starport") + held(g.F, STARPORT), 14, "Free starports");
  for (const r of RESOURCES) {
    const spent = (g.turn?.spent.filter((x) => x === r).length ?? 0) + g.stack.filter((t) => t.t === "stow" && t.r === r && !t.trust).length;
    const players = g.players.reduce((x, p) => x + [...p.slots, ...p.extra].filter((x) => x === r).length, 0);
    assert.equal(
      spent +
        g.supply[r] +
        players +
        [...g.boxed, ...g.trust, ...g.league, ...g.hoard, ...g.vault, ...g.cells.flat(), ...g.stack.flatMap((t) => (t.t === "vow" ? (t.cells ?? []) : []))].filter((x) => x === r).length +
        (g.discontent?.filter((x) => x === r).length ?? 0) +
        g.pledges.flat().filter((x) => x === r).length +
        (r === "psionic" ? g.well + g.sympathy - g.minted : r === "weapon" ? g.arsenal : 0) +
        g.removed[RESOURCES.indexOf(r)],
      5,
      r,
    );
  }
  const lore = g.players.reduce((x, p) => x + p.lore.length, 0);
  const guild = g.players.reduce((x, p) => x + p.guild.length, 0);
  for (const r of RESOURCES) assert.ok(g.supply[r] >= 0, r);
  // a card whose "When Secured" waits on a choice is on the stack alone
  const placed = new Set(
    [
      ...g.court.map((x) => x.card),
      ...g.courtDeck,
      ...g.courtDiscard,
      ...g.unions.map((u) => u.card),
      ...g.scrapped,
      ...g.attachments.flatMap((a) => [a.card, a.under]),
      ...(g.duty ?? []),
      ...g.players.flatMap((p) => p.guild),
    ].map((c) => (typeof c === "string" ? c : c.id)),
  );
  const waiting = g.stack.filter((t) => t.t !== "vox" && "card" in t && typeof t.card === "object" && t.card && "id" in t.card && (["mend", "defectors", "inter"].includes(t.t) || !placed.has(t.card.id as string)));
  assert.equal(
    g.court.length +
      g.courtDeck.length +
      g.courtDiscard.length +
      g.unions.length +
      g.scrapped.length +
      g.attachments.length +
      (g.duty?.length ?? 0) +
      guild +
      lore +
      (g.tucked === null ? 0 : 1) +
      waiting.length +
      g.stack.reduce((x, t) => x + (t.t === "whens" ? t.cards.filter((c) => c.card.kind !== "guild").length : 0), 0) +
      (g.truce ? 1 : 0),
    16 + n + g.issued,
    "Court cards",
  );
  const cards = g.discard.length + g.faceup.length + (g.ball?.length ?? 0) + g.played.length + g.players.reduce((x, p) => x + p.hand.length, 0);
  // an Intermission enacts laws before it deals their cards
  if ((g.chapter > 1 || g.discard.length || g.faceup.length) && !g.stack.some((t) => t.t === "chapter"))
    assert.equal(
      cards,
      deck(n).length + (n === 4 ? 3 : 2) + (g.laws.includes("F515") ? 1 : 0) + (g.laws.includes("SO03") ? 1 : 0) + g.joined.length + g.forged.length - (g.mind?.length ?? 0) - g.burned.filter((c) => !c.faithful).length,
      "action cards",
    );
  const faithful = [...g.court.map((c) => c.card), ...g.attachments.map((x) => x.card), ...g.courtDeck].filter((c) => c.kind === "faithful").length;
  const all = g.faith.length + g.joined.length + faithful + g.burned.filter((c) => c.faithful).length;
  // none until the Believer sets up
  if (g.fate.includes("F8")) assert.ok(!all || all === 9, `Faithful cards: ${all}`);
  // a scrapped Golem is nowhere
  for (const x of g.golems) assert.ok(x.system === null || x.seat === null, "Golems");
  g.players.forEach((p) => {
    if (g.stack.some((t) => t.t === "shed")) return;
    const filled = g.filled(p);
    assert.ok(new Set(filled).size === filled.length && filled.every((i) => !p.slots[i] && (i < g.open(p) || i === 6)), `Golem slots of ${p.seat}`);
  });
  g.players.forEach((p) =>
    assert.ok(
      p.slots.slice(g.open(p), 6).every((r) => !r),
      `slots of ${p.seat}`,
    ),
  );
}
export const leads = (g: Game, seat: number, leader: string) => (g.players[seat].leader = leader);
export const learns = (g: Game, seat: number, ...lore: string[]) => (g.players[seat].lore = lore);
export const kinds = (g: Game, seat: number, ...allowed: Action[]) => g.actions(seat, allowed);
/** Whether `options` includes `want` exactly. */
export const has = (options: readonly object[], want: object) => options.some((o) => isDeepStrictEqual(o, want));
/** How many resources `p` holds, or how many `r`. */
export const held = (p: Pick<Player, "slots" | "extra">, r?: string) => [...p.slots, ...p.extra].filter((x) => (r ? x === r : x)).length;
export const city = (owner: number, damaged = false) => ({ owner, kind: "city" as const, damaged });

/** Leaves the resources where they are when `g` asks to arrange them, as after a gain (rule 9.2.1). */
export function settle(g: Game) {
  for (let d = g.decision(); d?.options[0].kind === "arrange"; d = g.decision()) {
    const { slots } = g.players[d.seat];
    g.apply(d.options.find((c) => c.kind === "arrange" && c.slots.every((r, i) => r === (slots[i] ?? null))) ?? d.options[0]);
  }
}
