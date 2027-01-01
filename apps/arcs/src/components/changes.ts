import type { Campaign } from "../campaign.ts";
import type { Choice, Game, Player } from "../game.ts";
import type { Resource } from "../map.ts";
import type { Move } from "./moving.ts";

/** What a pick did to one spot on the map: a building's slot, or a seat's ships in a system. */
export type Change = { at: string; what: "gain" | "hit" | "loss"; seat: number; piece: "ship" | "city" | "starport"; damaged: boolean };
export const slotAt = (system: number, slot: number) => `slot ${system} ${slot}`;
export const fleetIn = (system: number, seat: number) => `fleet ${system} ${seat}`;

/** More than this at once is a setup or a cleanup, which nobody follows piece by piece. */
const MOST = 8;

/** What changed on the map from `before` to `after`, leaving out the ships that `move` carried. */
export function changes(before: Game, after: Game, move: Move | null): Change[] {
  const out: Change[] = [];
  if (before.fresh.length !== after.fresh.length) return out;
  for (let s = 0; s < after.fresh.length; s++) {
    for (let i = 0; i < Math.max(before.buildings[s].length, after.buildings[s].length); i++) {
      const [a, b] = [before.buildings[s][i], after.buildings[s][i]];
      const add = (what: Change["what"], x: NonNullable<typeof a>) => out.push({ at: slotAt(s, i), what, seat: x.owner, piece: x.kind, damaged: x.damaged });
      if (a && (!b || a.owner !== b.owner || a.kind !== b.kind)) add("loss", a);
      if (b && (!a || a.owner !== b.owner || a.kind !== b.kind || (a.damaged && !b.damaged))) add("gain", b);
      else if (a && b && !a.damaged && b.damaged) add("hit", b);
    }
    for (let seat = 0; seat < after.fresh[s].length; seat++) {
      const carried = move?.fleets.find((f) => f.seat === seat);
      const sign = !carried ? 0 : s === move!.from ? -1 : s === move!.to ? 1 : 0;
      const fresh = after.fresh[s][seat] - before.fresh[s][seat] - sign * (carried?.fresh ?? 0);
      const damaged = after.damaged[s][seat] - before.damaged[s][seat] - sign * (carried?.damaged ?? 0);
      if (!fresh && !damaged) continue;
      const total = fresh + damaged;
      out.push({ at: fleetIn(s, seat), what: total > 0 || (!total && fresh > 0) ? "gain" : total < 0 ? "loss" : "hit", seat, piece: "ship", damaged: total < 0 && damaged < 0 });
    }
  }
  return out.length > MOST ? [] : out;
}

const pieces = (g: Game, s: number) => JSON.stringify([g.fresh[s], g.damaged[s], g.buildings[s]]);

/** Of a pick's `boards` in order, the last one before each new place on the map changes, like a Crisis's hits one system at a time. None when everything changed at once. */
export function steps(boards: Game[]): Game[] {
  const out: Game[] = [];
  let last = "";
  for (let i = 1; i < boards.length; i++) {
    const [a, b] = [boards[i - 1], boards[i]];
    const at = b.fresh.flatMap((_, s) => (pieces(a, s) === pieces(b, s) ? [] : [s])).join();
    if (!at) continue;
    if (last && at !== last) out.push(a);
    last = at;
  }
  return out;
}

/** The places on the page that a piece crosses between, beside the map's building slots. */
export const supplyOf = (seat: number) => `agents ${seat}`;
export const courtAt = (id: string) => `court ${id}`;
export const agentsOn = (id: string, seat: number) => `agents ${id} ${seat}`;
export const guildAt = (id: string) => `guild ${id}`;
export const resourceAt = (seat: number, slot: number) => `resource ${seat} ${slot}`;
export const spentAt = (i: number) => `spent ${i}`;
export const bankOf = (r: Resource) => `supply ${r}`;

export type Crossing = { from: string; to: string; piece: { agent: number } | { resource: Resource } | { card: Player["guild"][number] } };

/** What `seat`'s pick carried across the page: an agent to the Court, a card to its new owner, a resource to a slot, resources that were spent, and rearranged ones. `after` may be past the rearrange that followed. */
export function crossing(before: Game, after: Game, seat: number, c: Choice): Crossing[] {
  const slid = arranging(before.players[seat].slots, after.players[seat].slots, seat);
  const gained = gain(before, after, seat, c, slid);
  const paid = spending(before, after);
  return [...(gained ? [gained] : []), ...slid, ...(paid.length > MOST ? [] : paid)];
}

function arranging(was: Player["slots"], is: Player["slots"], seat: number): Crossing[] {
  const left = was.map((r, i) => (r === is[i] ? null : r));
  return is.flatMap((r, i) => {
    const from = r && r !== was[i] ? left.indexOf(r) : -1;
    if (from < 0) return [];
    left[from] = null;
    return [{ from: resourceAt(seat, from), to: resourceAt(seat, i), piece: { resource: r! } }];
  });
}

/** Resources go to the played card until the Prelude ends, then to the supply. Others go straight to the supply. */
function spending(before: Game, after: Game): Crossing[] {
  const out: Crossing[] = [];
  const [was, is] = [before.turn?.spent ?? [], after.turn?.spent ?? []];
  const ended = is.length < was.length;
  // Growing Discontent takes them in place of the supply
  if (ended && !(after as Campaign).discontent) out.push(...was.map((r, i) => ({ from: spentAt(i), to: bankOf(r), piece: { resource: r } })));
  const waiting = ended ? [] : is.map((r, i) => ({ r, i })).slice(was.length);
  const back = Object.fromEntries(Object.entries(after.supply).map(([r, k]) => [r, k - before.supply[r as Resource] - (ended ? was.filter((x) => x === r).length : 0)]));
  for (const p of before.players)
    for (const [slot, r] of p.slots.entries()) {
      if (!r || after.players[p.seat].slots[slot] === r) continue;
      const k = waiting.findIndex((x) => x.r === r);
      if (k >= 0) out.push({ from: resourceAt(p.seat, slot), to: spentAt(waiting.splice(k, 1)[0].i), piece: { resource: r } });
      else if (back[r]-- > 0) out.push({ from: resourceAt(p.seat, slot), to: bankOf(r), piece: { resource: r } });
    }
  return out;
}

function gain(before: Game, after: Game, seat: number, c: Choice, slid: Crossing[]): Crossing | null {
  if (c.kind === "influence") {
    const [a, b] = [before.court[c.card], after.court[c.card]];
    return a && a.card.id === b?.card.id && b.agents[seat] > a.agents[seat] ? { from: supplyOf(seat), to: agentsOn(b.card.id, seat), piece: { agent: seat } } : null;
  }
  const [p, q] = [before.players[seat], after.players[seat]];
  if (c.kind === "secure" || c.kind === "take") {
    const from = c.kind === "take" ? before.players[c.from].guild : before.court.map((x) => x.card);
    const card = q.guild.find((x) => from.some((y) => y.id === x.id) && !p.guild.some((y) => y.id === x.id));
    return card ? { from: (c.kind === "take" ? guildAt : courtAt)(card.id), to: guildAt(card.id), piece: { card } } : null;
  }
  if (c.kind === "tax" || c.kind === "steal") {
    const slot = q.slots.findIndex((r, i) => r && r !== p.slots[i] && !slid.some((x) => x.to === resourceAt(seat, i)));
    return slot < 0 ? null : { from: c.kind === "tax" ? slotAt(c.system, c.slot) : resourceAt(c.from, c.slot), to: resourceAt(seat, slot), piece: { resource: q.slots[slot]! } };
  }
  return null;
}
