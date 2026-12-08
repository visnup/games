import { mulberry32, shuffle } from "kit/rng.ts";
import {
  AMBUSH,
  BATTLEFIELD,
  CARDS,
  CASTLE,
  type Card,
  DEADLY,
  DECK,
  DEPLOY,
  EITHER,
  FLANK,
  HARVEST,
  INV,
  KC,
  KINGDOM,
  NECROPOLIS,
  OATHS,
  PATH,
  RALLY,
  RALLY2,
  RELICS,
  RES,
  RETREAT,
  type Rule,
  SECRETS,
  SHRINE,
  TACTIC_USES,
  WILDERNESS,
} from "./cards.ts";

export { mulberry32 };

export const MIN_HAND = 3;
export const MAX_HAND = 8;
export const START_HAND = 6;
export const SUPPORTERS = 5;
const MAX_STEPS = 200_000;

/** A Faction Card next to a Region. */
export type Slot = {
  card: number;
  seat: number;
  up: boolean;
  /** Added face-down during a Day Action Step, revealed after it. */
  fresh: boolean;
  /** Took part in an earlier Clash in this Region this Round. */
  spent: boolean;
  /** Influence on the card, from Deploy. */
  inf: number;
  /** Traits and Commands gained for the rest of the Round. */
  round: number;
  /** Traits and Commands gained until the end of the Clash. */
  clash: number;
  /** Commands used this Clash. */
  used: number;
  /** The Lost Pile card this one copies, by Shapeshifter's Mirror, or -1. */
  as: number;
  /** The card Ritual of the Tooth Burned and added to this one, or -1. */
  tooth: number;
  /** Retreating may Journey with it (Smuggler's Pass). */
  smuggle: boolean;
  /** Ambushes from the Discard Pile (The Door in the Night). */
  door: boolean;
};

export type Occupied = { k: number; occ: number };

export type Player = {
  seat: number;
  faction: number;
  /** Face-down, top last. */
  deck: number[];
  hand: number[];
  discard: number[];
  /** Advanced Faction Cards and HQ Cards still on the Site of Power. */
  site: number[];
  /** HQ Cards acquired, in the Supply. */
  hq: number[];
  inf: number;
  lore: number;
  handSize: number;
  /** Supporters on the Player Board. */
  supporters: number;
  /** Supporters in the Lost Pile. */
  lostSupporters: number;
  /** The Location the Herald is on, or -1 on the Player Board. */
  herald: number;
  /** Occupied Kingdom Cards by space; the third space is Moonshine Cove's. */
  kingdom: (Occupied | null)[];
  /** Kingdom Cards in the Supply: Mysterious Benefactor and Old King's Eye. */
  supply: number[];
  /** Each Tactic's markers left: 0 is Exhausted, -1 Burned. */
  tactics: number[];
  /** Actions used this Round, by name. */
  acted: string[];
  /** Markers on The Door in the Night. */
  door: number;
  /** Bid this Round, or -1. */
  bid: number;
};

/** A Kingdom Card placed on the Map. */
export type Placed = { k: number; seat: number; region: number; loc: number };

export type Clash = { region: number; players: number[]; bonus: number[]; n: number };

export type Choice = { kind: string; a?: number; b?: number; c?: number };
export type Decision = { seat: number; options: Choice[] };

export interface Policy {
  /** Picks one of `d.options` by index. Only called with two or more. */
  choose(game: Game, d: Decision): number;
}
export const randomPolicy: Policy = { choose: (g, d) => Math.floor(g.rng() * d.options.length) };

export type Step = "spring" | "day" | "fresh" | "autumn";

/** Work still to do, innermost last. */
export type Task =
  | { t: "round" }
  | { t: "spring" }
  | { t: "placeAll" }
  | { t: "tourney" }
  | { t: "year" }
  | { t: "propaganda"; seat: number; placed: number[] }
  | { t: "bid"; seat: number }
  | { t: "seal"; seat: number }
  | { t: "resolveBids" }
  | { t: "resolve"; seat: number; total: number }
  | { t: "slot"; seat: number; k: number; occ: number; cove: boolean }
  | { t: "where"; seat: number; k: number; on: "region" | "loc" }
  | { t: "beacon"; seat: number }
  | { t: "road"; bids: boolean }
  | { t: "herald"; seat: number }
  | { t: "place"; seat: number; filled: number }
  | { t: "act"; seat: number; step: Step }
  | { t: "markers"; seat: number }
  | { t: "region"; i: number }
  | { t: "clash"; region: number; players: number[] }
  | { t: "fresh" }
  | { t: "night" }
  | { t: "tally" }
  | { t: "tie"; seat: number; tied: number[]; played: number[] }
  | { t: "retie"; tied: number[]; played: number[] }
  | { t: "claim"; seat: number; region: number }
  | { t: "relics"; seat: number }
  | { t: "reward"; seat: number; loc: number; inf: boolean }
  | { t: "castle"; seat: number }
  | { t: "wilderness"; seat: number }
  | { t: "shrine"; seat: number; n: number }
  | { t: "necro"; seat: number; n: number }
  | { t: "dump"; seat: number }
  | { t: "spend"; seat: number }
  | { t: "maybe"; seat: number; what: "helm" | "council" | "airship" | "smuggle" | "door"; card: number }
  | { t: "overflow"; seat: number }
  | { t: "raid"; seat: number; n: number }
  | { t: "pick"; seat: number; what: Pick; n: number; x: number }
  | { t: "winter" }
  | { t: "end" };

/** The iterative choices actions make, one piece at a time. */
export type Pick =
  | "supporters"
  | "retreat"
  | "flank"
  | "raze"
  | "ambush"
  | "rally2"
  | "secrets"
  | "secretsClaim"
  | "govern"
  | "journey"
  | "rumours"
  | "innkeeper"
  | "falseOrders"
  | "spy"
  | "clockwork"
  | "boatman"
  | "pardons"
  | "palace"
  | "monument"
  | "enchantress"
  | "siren"
  | "tourney"
  | "tourneyWin"
  | "deploy"
  | "sundial"
  | "book"
  | "lantern"
  | "mirror"
  | "lanes"
  | "target"
  | "court"
  | "estate"
  | "diary"
  | "diaryPurge"
  | "bell"
  | "gear"
  | "reservists"
  | "workshop"
  | "ring"
  | "seaLanes"
  | "salt"
  | "riverRunners"
  | "witchTrial"
  | "witchTop"
  | "martial"
  | "stars"
  | "outBeyond"
  | "foragers"
  | "sacrifice"
  | "sacrificeDraw"
  | "prophetHerald"
  | "prophet"
  | "regal"
  | "moon"
  | "harbour"
  | "cove"
  | "bank"
  | "embassy"
  | "highCourt"
  | "bringer"
  | "tooth"
  | "ploy"
  | "simulacrum"
  | "queen";

const has = (xs: readonly number[], x: number) => xs.indexOf(x) >= 0;
const remove = (xs: number[], x: number) => {
  const i = xs.indexOf(x);
  if (i >= 0) xs.splice(i, 1);
  return i >= 0;
};

/** The Region of a Location. */
export const regionOf = (loc: number) => loc >> 1;

/** Kingdom's Favour Actions by Faction: the Step each is in. */
const FAVOUR_STEP: Step[] = ["day", "spring", "spring", "autumn"];

const DONE: Choice = { kind: "done" };
const SEAL: Choice[] = [
  { kind: "seal", a: 1 },
  { kind: "seal", a: 0 },
];
const MAYBE: Choice[] = [{ kind: "yes" }, { kind: "no" }];
const NECRO: Choice[] = [DONE, { kind: "draw" }];
const HERALD: Choice[] = [0, 1, 2, 3, 4, 5].map((a) => ({ kind: "herald", a }));
const TO: Choice[] = [0, 1, 2].map((a) => ({ kind: "to", a }));
const SUPPORT: Choice[] = [DONE, ...TO];
const WHERE_REGION: Choice[] = [0, 1, 2].map((a) => ({ kind: "where", a }));
const WHERE_LOC: Choice[] = [0, 1, 2, 3, 4, 5].map((a) => ({ kind: "where", a }));
const CLAIM: Choice[][] = [0, 1, 2].map((r) => [2 * r, 2 * r + 1].map((a) => ({ kind: "loc", a })));

/** Traits and Commands Kingdom Card `n` gives its holder's card of Archetype `arch`. */
const kcPassive = (n: number, arch: Card["arch"]) =>
  n === 1 ? PATH : arch === "heir" ? (n === 35 ? DEADLY | RETREAT : n === 39 ? FLANK : n === 41 ? DEPLOY : 0) : n === 36 && (arch === "follower" || arch === "cavalry") ? DEPLOY : 0;

export class Game {
  players: Player[];
  policies: Policy[];
  rng: () => number;
  rounds: number;
  round = 1;
  /** Seats in turn order. */
  order: number[];
  /** Faction to seat, or -1. */
  seatOf: number[];
  /** Faction Cards next to each Region. */
  regions: Slot[][] = [[], [], []];
  /** Supporters on each Region by seat, and those of them that took part in an earlier Clash there this Round. */
  mapSupporters: number[][];
  spentSupporters: number[][];
  lost: number[] = [];
  councils: { card: number; seat: number }[][] = [[], [], []];
  /** The Syndicate's markers, and Bringer of the Word's, by Council and seat. */
  syndicate: number[][];
  bringer: number[][];
  /** Council of Secrets markers, by Location and seat. */
  secrets: number[][];
  /** The three Great Road spaces, rightmost last, -1 when empty. The top of `kdeck` is face-up beside them. */
  road = [-1, -1, -1];
  kdeck: number[];
  kdiscard: number[] = [];
  /** Faction Cards and Kingdom Cards removed from the game. */
  burned: number[] = [];
  kburned: number[] = [];
  placed: Placed[] = [];
  favour = -1;
  favourUses = 0;
  /** Regions in the order the Clash Markers set, and how many are resolved. */
  clashOrder = [0, 1, 2];
  resolved = 0;
  clash: Clash | null = null;
  /** This Round's choices that last: who placed the Clash Markers, and each seat's Round-long Tactics. */
  storms = -1;
  streets: boolean[];
  stones: boolean[];
  regal: boolean[];
  /** Martial Law's Regions by seat, a bitmask, and the Regions where a Clash has finished. */
  martial: number[];
  clashed = 0;
  /** Seats whose cards Eliminated a card this Clash, for School of the Streets. */
  winners: number[] | null = null;
  stack: Task[] = [];
  steps = 0;
  log?: (line: string) => void;

  constructor({
    players,
    rng,
    rounds = 5,
    factions,
    policies = randomPolicy,
    log,
  }: {
    players: number;
    rng: () => number;
    rounds?: number;
    factions?: number[];
    policies?: Policy | Policy[];
    log?: (line: string) => void;
  }) {
    if (players < 2 || players > 4) throw new Error("2 to 4 players");
    this.rng = rng;
    this.rounds = rounds;
    this.log = log;
    this.policies = Array.isArray(policies) ? policies : Array.from({ length: players }, () => policies);
    factions ??= shuffle([0, 1, 2, 3], rng).slice(0, players);
    this.seatOf = [-1, -1, -1, -1];
    factions.forEach((f, s) => (this.seatOf[f] = s));
    const grid = (n: number) => Array.from({ length: n }, () => Array<number>(players).fill(0));
    this.mapSupporters = grid(3);
    this.spentSupporters = grid(3);
    this.syndicate = grid(3);
    this.bringer = grid(3);
    this.secrets = grid(6);
    this.streets = Array(players).fill(false);
    this.stones = Array(players).fill(false);
    this.regal = Array(players).fill(false);
    this.martial = Array(players).fill(0);
    this.kdeck = shuffle(
      KINGDOM.map((k) => k.id),
      rng,
    );
    for (let i = 2; i >= 0; i--) this.road[i] = this.kdeck.pop()!;
    this.players = factions.map((faction, seat) => {
      const cards = DECK[faction].slice(1);
      const heir = cards[13].id;
      const deck = shuffle(
        cards.filter((c) => !c.cost && c.id !== heir).map((c) => c.id),
        rng,
      );
      const hand = [heir, ...deck.splice(-(START_HAND - 1))];
      return {
        seat,
        faction,
        deck,
        hand,
        discard: [],
        site: cards.filter((c) => c.cost).map((c) => c.id),
        hq: [],
        inf: 0,
        lore: 0,
        handSize: START_HAND,
        supporters: SUPPORTERS,
        lostSupporters: 0,
        herald: -1,
        kingdom: [null, null],
        supply: [],
        tactics: [...TACTIC_USES[faction]],
        acted: [],
        door: 0,
        bid: -1,
      };
    });
    this.order = shuffle(
      this.players.map((p) => p.seat),
      rng,
    );
    this.stack.push({ t: "end" }, { t: "round" });
  }

  clone(): Game {
    const g = Object.create(Game.prototype) as Game;
    Object.assign(g, this);
    g.players = this.players.map((p) => ({
      ...p,
      deck: [...p.deck],
      hand: [...p.hand],
      discard: [...p.discard],
      site: [...p.site],
      hq: [...p.hq],
      kingdom: p.kingdom.map((k) => k && { ...k }),
      supply: [...p.supply],
      tactics: [...p.tactics],
      acted: [...p.acted],
    }));
    g.order = [...this.order];
    g.seatOf = [...this.seatOf];
    g.regions = this.regions.map((r) => r.map((s) => ({ ...s })));
    g.mapSupporters = this.mapSupporters.map((r) => [...r]);
    g.spentSupporters = this.spentSupporters.map((r) => [...r]);
    g.lost = [...this.lost];
    g.councils = this.councils.map((c) => c.map((e) => ({ ...e })));
    g.syndicate = this.syndicate.map((r) => [...r]);
    g.bringer = this.bringer.map((r) => [...r]);
    g.secrets = this.secrets.map((r) => [...r]);
    g.road = [...this.road];
    g.kdeck = [...this.kdeck];
    g.kdiscard = [...this.kdiscard];
    g.burned = [...this.burned];
    g.kburned = [...this.kburned];
    g.placed = this.placed.map((p) => ({ ...p }));
    g.clashOrder = [...this.clashOrder];
    g.clash = this.clash && { ...this.clash, players: [...this.clash.players], bonus: [...this.clash.bonus] };
    g.streets = [...this.streets];
    g.stones = [...this.stones];
    g.regal = [...this.regal];
    g.martial = [...this.martial];
    g.winners = this.winners && [...this.winners];
    g.stack = this.stack.map((t) => ({ ...t }) as Task);
    g.tourney = this.tourney.map((x) => ({ ...x }));
    g.freshCards = [...this.freshCards];
    return g;
  }

  get over() {
    return this.winners !== null;
  }

  // ---- queries

  owner(card: number) {
    return this.seatOf[CARDS[card].faction];
  }

  /** Whether `seat` holds Kingdom Card `n` (by its KC number), Occupied or in their Supply. */
  holds(seat: number, n: number) {
    const k = KC[n];
    const p = this.players[seat];
    for (const o of p.kingdom) if (o && o.k === k) return true;
    return p.supply.length > 0 && has(p.supply, k);
  }

  /** The Kingdom Cards `seat` holds, by KC number. */
  held(seat: number) {
    const p = this.players[seat];
    const out: number[] = [];
    for (const o of p.kingdom) if (o) out.push(KINGDOM[o.k].n);
    for (const k of p.supply) out.push(KINGDOM[k].n);
    return out;
  }

  holdsHq(seat: number, rule: Rule) {
    return this.players[seat].hq.some((c) => CARDS[c].rule === rule);
  }

  /** Kingdom Cards `seat` Occupies. */
  occupies(seat: number) {
    return this.players[seat].kingdom.filter((o) => o).length;
  }

  /** The card whose printed information a Slot shows. */
  face(s: Slot): Card {
    return CARDS[s.as >= 0 ? s.as : s.card];
  }

  /** Whether an opponent's ability blanks a Slot's printed information in `region`, and whether its Archetype too. */
  blank(s: Slot, region: number): 0 | 1 | 2 {
    if (this.face(s).arch !== "heir")
      for (const o of this.regions[region]) if (o.up && o.seat !== s.seat && ((this.face(o).rule === "guerrilla" && !this.poisoned(o.seat, region)) || (o.tooth >= 0 && CARDS[o.tooth].rule === "guerrilla"))) return 2;
    return this.poisoned(s.seat, region) ? 1 : 0;
  }

  /** Whether an opponent's Poisoner's Ball blanks `seat`'s cards in `region`. */
  poisoned(seat: number, region: number) {
    for (const p of this.placed) if (p.region === region && p.k === KC[49] && p.seat !== seat) return true;
    return false;
  }

  rules(s: Slot, region: number, skipBlank = false): Rule[] {
    const out: Rule[] = [];
    if (skipBlank || !this.blank(s, region)) {
      const r = this.face(s).rule;
      if (r) out.push(r);
    }
    if (s.tooth >= 0 && CARDS[s.tooth].rule) out.push(CARDS[s.tooth].rule!);
    return out;
  }

  /** Whether `rules(s, region)` includes `rule`. */
  hasRule(s: Slot, region: number, rule: Rule) {
    return (this.face(s).rule === rule && !this.blank(s, region)) || (s.tooth >= 0 && CARDS[s.tooth].rule === rule);
  }

  arch(s: Slot, region: number) {
    const a = this.face(s).arch;
    return a && a !== "heir" && this.blank(s, region) === 2 ? null : a;
  }

  /** Traits and Commands a card gains from its owner's Kingdom Cards, HQ Cards and Tactics, wherever it is. */
  passive(seat: number, card: Card) {
    const p = this.players[seat];
    let f = 0;
    for (const o of p.kingdom) if (o) f |= kcPassive(KINGDOM[o.k].n, card.arch);
    for (const k of p.supply) f |= kcPassive(KINGDOM[k].n, card.arch);
    if (p.hq.length) {
      if (this.holdsHq(seat, "harbour")) f |= RES;
      if (card.arch === "trader" && this.holdsHq(seat, "embassy")) f |= FLANK;
    }
    if (card.arch === "heir") {
      if (this.streets[seat]) f |= DEADLY;
      if (this.regal[seat]) f |= INV;
    }
    return f;
  }

  flags(s: Slot, region: number) {
    const face = this.face(s);
    let f = (face.flags && !this.blank(s, region) ? face.flags : 0) | s.round | s.clash | this.passive(s.seat, face);
    if (s.tooth >= 0) f |= CARDS[s.tooth].flags;
    return f;
  }

  /** A card's Strength in a Clash. */
  strength(s: Slot) {
    return CARDS[s.card].strength + (s.tooth >= 0 ? CARDS[s.tooth].strength : 0);
  }

  /** A Faction Card's Votes: printed, plus Royal Bank's and Tin Crowns'. */
  votes(card: number) {
    const c = CARDS[card];
    const seat = this.owner(card);
    let v = c.votes;
    if (!c.votes && this.holdsHq(seat, "bank")) v++;
    if (c.arch === "follower" && this.holds(seat, 3)) v += this.order[0] === seat ? 1 : 2;
    return v;
  }

  /** `seat`'s Votes in a Council. */
  councilVotes(seat: number, council: number) {
    let v = this.syndicate[council][seat];
    for (const e of this.councils[council]) if (e.seat === seat) v += this.votes(e.card);
    if (this.councils.some((c) => c.some((e) => e.seat === seat && CARDS[e.card].rule === "bringer"))) v += this.bringer[council][seat];
    return v;
  }

  lore(card: number) {
    const c = CARDS[card];
    return c.lore + (c.lore === 1 && this.holds(this.owner(card), 8) ? 1 : 0);
  }

  pathfinder(card: number) {
    return ((CARDS[card].flags | this.passive(this.owner(card), CARDS[card])) & PATH) !== 0;
  }

  resilient(s: Slot, region: number) {
    return (this.flags(s, region) & RES) !== 0;
  }

  /** The Kingdom Cards a player may take from the Great Road. */
  acquirable(seat: number) {
    const out = this.road.filter((k) => k >= 0);
    const n = this.kdeck.length;
    // once a Bid takes the face-up card, the next stays face-down until the Great Road refills
    const up = this.takenTop ? 0 : 1;
    if (n && up) out.push(this.kdeck[n - 1]);
    if (this.holds(seat, 34)) for (let i = 1 + up; i <= 2 + up && n - i >= 0; i++) out.push(this.kdeck[n - i]);
    return out;
  }

  /** The cards a seat has in the current Clash: face-up, next to its Region, not spent. */
  inClash(seat: number) {
    const c = this.clash!;
    return this.regions[c.region].filter((s) => s.seat === seat && s.up && !s.spent);
  }

  active(seat: number) {
    const out: { s: Slot; r: number }[] = [];
    this.regions.forEach((slots, r) => slots.forEach((s) => s.seat === seat && s.up && out.push({ s, r })));
    return out;
  }

  unresolved(region: number) {
    return this.clashOrder.indexOf(region) >= this.resolved;
  }

  /** A seat's total Strength in the current Clash. */
  total(seat: number) {
    const c = this.clash!;
    let t = c.bonus[seat];
    for (const s of this.regions[c.region]) if (s.seat === seat && s.up && !s.spent) t += this.strength(s);
    t += (this.mapSupporters[c.region][seat] - this.spentSupporters[c.region][seat]) * (this.stones[seat] ? 2 : 1);
    for (const p of this.placed) if (p.region === c.region && p.k === KC[43] && p.seat !== seat) t = Math.ceil(t / 2);
    return t;
  }

  sundial(region: number) {
    return this.placed.some((p) => p.k === KC[47] && p.region === region);
  }

  // ---- moving cards

  /** Puts a card in its owner's Hand, or on top of their Deck when the Hand is full. */
  toHand(card: number) {
    const p = this.players[this.owner(card)];
    if (p.hand.length < p.handSize) p.hand.push(card);
    else p.deck.push(card);
  }

  toDiscard(card: number) {
    this.players[this.owner(card)].discard.push(card);
  }

  takeSlot(s: Slot) {
    for (const r of this.regions) {
      const i = r.indexOf(s);
      if (i >= 0) r.splice(i, 1);
    }
  }

  findSlot(card: number) {
    for (let r = 0; r < 3; r++) for (const s of this.regions[r]) if (s.card === card) return { s, r };
    return null;
  }

  /** Takes a card from wherever it is a player can reach it: Hand, Discard Pile, Lost Pile, a Region or a Council. */
  lift(card: number) {
    const p = this.players[this.owner(card)];
    if (remove(p.hand, card) || remove(p.discard, card) || remove(this.lost, card) || remove(p.deck, card)) return;
    const f = this.findSlot(card);
    if (f) return this.takeSlot(f.s);
    for (const c of this.councils) {
      const i = c.findIndex((e) => e.card === card);
      if (i >= 0) return void c.splice(i, 1);
    }
    for (const o of p.kingdom) if (o?.occ === card) throw new Error("lift an Occupying card");
  }

  slot(card: number, seat: number, up: boolean): Slot {
    return { card, seat, up, fresh: false, spent: false, inf: 0, round: 0, clash: 0, used: 0, as: -1, tooth: -1, smuggle: false, door: false };
  }

  draw(seat: number, n: number) {
    const p = this.players[seat];
    for (let i = 0; i < n; i++) {
      if (!p.deck.length) {
        if (!this.attrition(seat)) return;
      }
      if (p.hand.length >= p.handSize) return;
      p.hand.push(p.deck.pop()!);
    }
  }

  drawUp(seat: number) {
    const p = this.players[seat];
    while (p.hand.length < p.handSize) {
      if (!p.deck.length) {
        if (!this.attrition(seat)) return;
        continue;
      }
      p.hand.push(p.deck.pop()!);
    }
  }

  /** Reshuffles the Discard Pile into the Deck and lowers the Hand Size. False when there's nothing to reshuffle. */
  attrition(seat: number) {
    const p = this.players[seat];
    if (!p.discard.length) return false;
    p.deck = shuffle(p.discard, this.rng);
    p.discard = [];
    const benefactor = p.supply.indexOf(KC[4]);
    if (benefactor >= 0) {
      p.supply.splice(benefactor, 1);
      this.kdiscard.push(KC[4]);
    } else if (p.handSize > MIN_HAND) p.handSize--;
    this.log?.(`${seat} attrition: hand size ${p.handSize}`);
    if (p.hand.length > p.handSize) this.stack.push({ t: "overflow", seat });
    return true;
  }

  gainLore(seat: number, n: number) {
    if (n <= 0) return;
    this.players[seat].lore += n;
    this.stack.push({ t: "spend", seat });
  }

  /** Moves Influence from `from` to `to`, as much as `from` has. */
  steal(to: number, from: number, n: number) {
    const k = Math.min(n, this.players[from].inf);
    this.players[from].inf -= k;
    this.players[to].inf += k;
  }

  removeFromCouncil(council: number, i: number) {
    const [e] = this.councils[council].splice(i, 1);
    this.toDiscard(e.card);
    if (this.holdsHq(e.seat, "embassy") || this.holds(e.seat, 18)) this.stack.push({ t: "maybe", seat: e.seat, what: "council", card: e.card });
  }

  govern(card: number, council: number) {
    this.lift(card);
    this.councils[council].push({ card, seat: this.owner(card) });
  }

  journey(card: number) {
    const seat = this.owner(card);
    this.lift(card);
    const path = this.pathfinder(card);
    if (path) this.toDiscard(card);
    else this.lost.push(card);
    if (this.holds(seat, 18)) this.stack.push({ t: "maybe", seat, what: "airship", card });
    if (path && this.holds(seat, 12)) {
      this.players[seat].inf++;
      this.gainLore(seat, this.lore(card) + 1);
    } else this.gainLore(seat, this.lore(card));
  }

  /** Ends an Occupation: the Kingdom Card leaves and its Occupying card goes to the Hand, or the Discard Pile. */
  vacate(seat: number, i: number, discardOcc = false) {
    const p = this.players[seat];
    const o = p.kingdom[i]!;
    p.kingdom[i] = null;
    if (discardOcc) this.toDiscard(o.occ);
    else this.toHand(o.occ);
    if (o.k === KC[17] && p.handSize > MIN_HAND) {
      p.handSize--;
      if (p.hand.length > p.handSize) this.stack.push({ t: "overflow", seat });
    }
    return o.k;
  }

  /** Discards one of `seat`'s Occupied Kingdom Cards by number. */
  discardKingdom(seat: number, n: number, discardOcc = false) {
    const i = this.players[seat].kingdom.findIndex((o) => o?.k === KC[n]);
    if (i >= 0) this.kdiscard.push(this.vacate(seat, i, discardOcc));
  }

  /** `seat` acquires Kingdom Card `k` with `occ`, already out of their Hand. */
  acquire(seat: number, k: number, occ: number, cove = false) {
    const n = KINGDOM[k].n;
    const p = this.players[seat];
    this.log?.(`${seat} acquires ${KINGDOM[k].name}`);
    if (this.holdsHq(seat, "syndicate")) {
      const c = KINGDOM[k].suit;
      if (this.syndicate[c][seat] < 2) this.syndicate[c][seat]++;
    }
    if (n === 4 || n === 34) {
      this.toDiscard(occ);
      p.supply.push(k);
    } else if (n === 7) {
      this.toDiscard(occ);
      this.kdiscard.push(k);
      this.stack.push({ t: "beacon", seat });
    } else if (n === 10 || n === 43 || n === 49) {
      this.toDiscard(occ);
      this.stack.push({ t: "where", seat, k, on: "region" });
    } else if (n === 11) {
      this.toDiscard(occ);
      this.stack.push({ t: "where", seat, k, on: "loc" });
    } else this.stack.push({ t: "slot", seat, k, occ, cove });
  }

  occupy(seat: number, k: number, occ: number, i: number) {
    const p = this.players[seat];
    if (p.kingdom[i]) this.kdiscard.push(this.vacate(seat, i));
    p.kingdom[i] = { k, occ };
    if (KINGDOM[k].n === 17 && p.handSize < MAX_HAND) p.handSize++;
  }

  takeRoad(k: number) {
    const i = this.road.indexOf(k);
    if (i >= 0) this.road[i] = -1;
    else remove(this.kdeck, k);
  }

  drawKingdom() {
    if (!this.kdeck.length) {
      this.kdeck = shuffle(this.kdiscard, this.rng);
      this.kdiscard = [];
    }
    return this.kdeck.pop() ?? -1;
  }

  /** Slides the Great Road right and refills it from the Kingdom Deck. */
  refill() {
    const left = this.road.filter((k) => k >= 0);
    this.road = [...Array(3 - left.length).fill(-1), ...left];
    for (let i = 2; i >= 0; i--) if (this.road[i] < 0) this.road[i] = this.drawKingdom();
  }

  /** Eliminates a card the caller has checked is not Invulnerable. */
  eliminate(s: Slot, resilient: boolean) {
    this.takeSlot(s);
    const seat = s.seat;
    const p = this.players[seat];
    if (CARDS[s.card].arch === "heir" && this.holds(seat, 41)) {
      this.toHand(s.card);
      this.discardKingdom(seat, 41);
      return;
    }
    if (resilient) p.discard.push(s.card);
    else this.lost.push(s.card);
    if (this.holds(seat, 33)) this.stack.push({ t: "maybe", seat, what: "helm", card: s.card });
  }

  // ---- the loop

  decision(): Decision | null {
    while (this.stack.length && !this.over) {
      if (++this.steps > MAX_STEPS) throw new Error("stalled");
      const t = this.stack[this.stack.length - 1];
      const options = this.options(t);
      if (options === null) this.auto(t);
      else if (options.length === 0) this.stack.pop();
      else if (options.length === 1) this.apply(options[0]);
      else return { seat: (t as { seat: number }).seat, options };
    }
    return null;
  }

  /** Plays the game out, or from the next decision after making `choice`. */
  run(choice?: Choice) {
    if (choice) {
      this.decision();
      this.apply(choice);
    }
    for (let d = this.decision(); d; d = this.decision()) this.apply(d.options[this.policies[d.seat].choose(this, d)]);
    return this;
  }

  push(...tasks: Task[]) {
    for (let i = tasks.length - 1; i >= 0; i--) this.stack.push(tasks[i]);
  }

  /** Tasks that need no choice. */
  auto(t: Task) {
    this.stack.pop();
    switch (t.t) {
      case "round": {
        for (const p of this.players) {
          p.acted = [];
          p.bid = -1;
        }
        this.storms = -1;
        this.streets.fill(false);
        this.stones.fill(false);
        this.regal.fill(false);
        this.martial.fill(0);
        this.clashed = 0;
        this.resolved = 0;
        this.sealed = -1;
        this.log?.(`round ${this.round}`);
        this.push(...(this.round > 1 ? [{ t: "year" } as Task] : []), { t: "spring" });
        return;
      }
      case "spring": {
        const each = (f: (seat: number) => Task) => this.order.map(f);
        const noble = this.players.find((q) => q.faction === 2 && q.tactics[1] > 0);
        this.push(
          ...each((seat) => ({ t: "bid", seat })),
          ...(noble ? [{ t: "seal", seat: noble.seat } as Task] : []),
          { t: "resolveBids" },
          { t: "road", bids: true },
          ...each((seat) => ({ t: "herald", seat })),
          { t: "placeAll" },
          ...each((seat) => ({ t: "act", seat, step: "spring" })),
          { t: "markers", seat: -1 },
          { t: "region", i: 0 },
          { t: "region", i: 1 },
          { t: "region", i: 2 },
          ...each((seat) => ({ t: "act", seat, step: "autumn" })),
          { t: "winter" },
        );
        return;
      }
      case "placeAll":
        this.push(...this.byHand().map((seat) => ({ t: "place", seat, filled: 0 }) as Task));
        return;
      case "tourney": {
        const played = this.tourney;
        this.tourney = [];
        const unique = played.filter((x) => played.filter((y) => CARDS[y.card].strength === CARDS[x.card].strength).length === 1);
        for (const x of played) {
          if (has(unique as never[], x as never)) this.toHand(x.card);
          else this.toDiscard(x.card);
        }
        const best = unique.sort((a, b) => CARDS[b.card].strength - CARDS[a.card].strength)[0];
        if (best) this.push({ t: "pick", seat: best.seat, what: "tourneyWin", n: 0, x: 0 });
        return;
      }
      case "year": {
        for (const seat of this.order) this.drawUp(seat);
        const prev = this.order;
        const advisor = this.players.find((p) => this.holds(p.seat, 27));
        if (advisor) return this.push({ t: "propaganda", seat: advisor.seat, placed: [] });
        this.order = [...prev].sort((a, b) => this.players[b].inf - this.players[a].inf || prev.indexOf(b) - prev.indexOf(a));
        return;
      }
      case "resolveBids": {
        const totals = this.players.map((p) => (p.bid >= 0 ? this.bidStrength(p.seat) : -1));
        const seats = this.order.filter((s) => totals[s] >= 0).sort((a, b) => totals[b] - totals[a] || this.order.indexOf(a) - this.order.indexOf(b));
        const first = seats[0];
        if (first !== undefined && this.holds(first, 5)) this.players[first].inf++;
        this.push(...seats.map((seat) => ({ t: "resolve", seat, total: totals[seat] }) as Task));
        return;
      }
      case "road": {
        if (t.bids) {
          const taken = this.road.filter((k) => k < 0).length;
          const roadTaken = taken > 0 || this.takenTop;
          const filled = this.road.map((k, i) => (k >= 0 ? i : -1)).filter((i) => i >= 0);
          for (const i of filled.slice(roadTaken ? -1 : -2)) {
            this.kdiscard.push(this.road[i]);
            this.road[i] = -1;
          }
          this.takenTop = false;
        }
        this.refill();
        return;
      }
      case "region": {
        const region = this.clashOrder[t.i];
        this.push({ t: "clash", region, players: [...this.order] });
        return;
      }
      case "clash": {
        const n = this.clash && this.clash.region === t.region ? this.clash.n + 1 : 0;
        this.clash = { region: t.region, players: t.players, bonus: Array(this.players.length).fill(0), n };
        for (const s of this.regions[t.region]) {
          if (!s.spent) s.up = true;
          s.fresh = false;
          s.used = 0;
          s.clash = 0;
        }
        this.log?.(`clash in ${t.region}`);
        const skip = this.sundial(t.region);
        this.push(...(skip ? [] : t.players.map((seat) => ({ t: "act", seat, step: "day" }) as Task)), { t: "fresh" }, ...(skip ? [] : [{ t: "night" } as Task]), {
          t: "tally",
        });
        return;
      }
      case "fresh": {
        const fresh = this.regions[this.clash!.region].filter((s) => s.fresh);
        if (!fresh.length) return;
        for (const s of fresh) {
          s.up = true;
          s.fresh = false;
        }
        if (this.sundial(this.clash!.region)) return;
        const fr = fresh.map((s) => s.card);
        this.freshCards = fr;
        this.push(...this.clash!.players.map((seat) => ({ t: "act", seat, step: "fresh" }) as Task), { t: "fresh" });
        return;
      }
      case "night":
        return this.night();
      case "tally":
        return this.tally();
      case "retie": {
        const c = this.clash!;
        if (!t.played.length) {
          this.log?.(`region ${c.region} tied`);
          return this.resolveRegion(-1);
        }
        for (const s of this.regions[c.region]) if (s.up) s.spent = true;
        for (let seat = 0; seat < this.players.length; seat++) this.spentSupporters[c.region][seat] = this.mapSupporters[c.region][seat];
        for (const s of this.regions[c.region]) if (!s.up && !s.spent) s.fresh = false;
        this.push({ t: "clash", region: c.region, players: t.tied });
        return;
      }
      case "reward":
        return this.reward(t.seat, t.loc, t.inf);
      case "winter":
        return this.winter();
      case "end":
        return this.end();
    }
    throw new Error(`no auto for ${t.t}`);
  }

  takenTop = false;
  freshCards: number[] = [];

  byHand() {
    return [...this.order].sort((a, b) => Number(this.players[a].hand.length >= 3) - Number(this.players[b].hand.length >= 3));
  }

  bidStrength(seat: number) {
    const p = this.players[seat];
    if (this.sealed >= 0 && this.sealed !== seat) return 0;
    let s = CARDS[p.bid].strength;
    if (this.holds(seat, 5)) s += 5;
    return s;
  }

  /** A card's Strength defending a Kingdom Card against a steal. */
  occupyingStrength(seat: number, occ: number) {
    return CARDS[occ].strength + (this.holds(seat, 5) ? 5 : 0);
  }

  night() {
    const c = this.clash!;
    const region = c.region;
    const cards = this.regions[region].filter((s) => s.up && !s.spent);
    const doomed = new Set<Slot>();
    /** The cards that Eliminate an opponent's card. */
    const killers = new Set<Slot>();
    const ploys: number[] = [];
    const arch = (s: Slot) => this.arch(s, region);
    const safe = new Set(cards.filter((s) => this.flags(s, region) & INV));
    for (const s of cards) {
      const f = this.flags(s, region);
      const rules = this.rules(s, region);
      const opp = cards.filter((o) => o.seat !== s.seat);
      if (f & DEADLY)
        for (const o of opp)
          if (!safe.has(o)) {
            doomed.add(o);
            killers.add(s);
          }
      if (rules.includes("agent") && opp.some((o) => arch(o) === "follower")) doomed.add(s);
      if (rules.includes("guerrilla") && opp.some((o) => arch(o) === "heir")) doomed.add(s);
      if (arch(s) === "heir" && this.holds(s.seat, 35) && opp.some((o) => arch(o) === "follower")) doomed.add(s);
      if (rules.includes("ploy")) {
        const hit = opp.filter((o) => (arch(o) === "heir" || arch(o) === "captain") && !safe.has(o));
        hit.forEach((o) => doomed.add(o));
        if (hit.length) {
          ploys.push(s.seat);
          killers.add(s);
        }
      }
    }
    const res = new Set(cards.filter((s) => this.resilient(s, region)));
    for (const s of doomed) if (!safe.has(s)) this.eliminate(s, res.has(s));
    if (doomed.size) this.log?.(`eliminated ${[...doomed].map((s) => CARDS[s.card].name).join(", ")}`);
    const paid: number[] = [];
    for (const s of killers) {
      if (CARDS[s.card].arch === "heir" && this.holds(s.seat, 35)) this.players[s.seat].inf++;
      if (this.streets[s.seat] && !has(paid, s.seat)) {
        paid.push(s.seat);
        this.players[s.seat].inf++;
        this.gainLore(s.seat, 1);
      }
    }
    for (const seat of ploys) this.stack.push({ t: "pick", seat, what: "ploy", n: 0, x: 0 });
  }

  tally() {
    const c = this.clash!;
    const totals = c.players.map((s) => this.total(s));
    const eye = this.regions[c.region].some((s) => s.up && !s.spent && this.hasRule(s, c.region, "eye"));
    let best: number;
    if (eye) {
      const pos = totals.filter((t) => t > 0);
      best = pos.length ? Math.min(...pos) : Math.max(...totals);
    } else best = Math.max(...totals);
    const tied = c.players.filter((_, i) => totals[i] === best);
    this.log?.(`totals ${c.players.map((s, i) => `${s}:${totals[i]}`).join(" ")}`);
    if (tied.length === 1) return this.resolveRegion(tied[0]);
    this.push(...tied.map((seat) => ({ t: "tie", seat, tied, played: [] }) as Task), { t: "retie", tied, played: [] });
  }

  /** A Region is done: School of the Storms, then the winner's rewards. */
  resolveRegion(winner: number) {
    const c = this.clash!;
    const region = c.region;
    this.clashed |= 1 << region;
    if (this.storms >= 0) {
      const s = this.storms;
      const sup = this.mapSupporters[region];
      if (sup.every((n, o) => o === s || n < sup[s])) this.players[s].inf++;
      const counts = this.players.map((p) => this.regions[region].filter((x) => x.seat === p.seat && x.up).length);
      if (counts.every((n, o) => o === s || n < counts[s])) this.gainLore(s, 1);
    }
    this.resolved++;
    this.clash = null;
    if (winner < 0) return;
    this.log?.(`${winner} wins region ${region}`);
    const active = this.regions[region].filter((s) => s.seat === winner && s.up);
    if (active.some((s) => this.hasRule(s, region, "riders"))) this.players[winner].inf++;
    if (this.holds(winner, 17) && active.some((s) => CARDS[s.card].arch === "heir")) this.players[winner].inf++;
    this.push({ t: "claim", seat: winner, region });
  }

  reward(seat: number, loc: number, inf: boolean) {
    const p = this.players[seat];
    for (const m of this.placed) if (m.k === KC[11] && m.loc === loc) this.players[m.seat].inf++;
    if (inf) p.inf += loc === BATTLEFIELD ? 2 : 1;
    this.log?.(`${seat} claims ${loc}`);
    switch (loc) {
      case CASTLE:
        return this.push({ t: "castle", seat });
      case WILDERNESS:
        return this.push({ t: "wilderness", seat });
      case HARVEST:
        this.favour = seat;
        this.favourUses = 3;
        return;
      case SHRINE:
        return this.push({ t: "shrine", seat, n: 3 });
      case NECROPOLIS:
        p.discard = shuffle(p.discard, this.rng);
        return this.push({ t: "necro", seat, n: 3 }, { t: "dump", seat });
    }
  }

  winter() {
    for (let i = this.placed.length - 1; i >= 0; i--) {
      const n = KINGDOM[this.placed[i].k].n;
      if (n === 43 || n === 47 || n === 49) this.kdiscard.push(this.placed.splice(i, 1)[0].k);
    }
    for (const p of this.players) p.herald = -1;
    for (let r = 0; r < 3; r++)
      for (const p of this.players) {
        if (!this.stones[p.seat]) {
          p.lostSupporters += this.mapSupporters[r][p.seat];
          this.mapSupporters[r][p.seat] = 0;
        }
        this.spentSupporters[r][p.seat] = 0;
      }
    for (let r = 0; r < 3; r++) {
      const keep: Slot[] = [];
      for (const s of this.regions[r]) {
        if (!s.up) {
          this.toDiscard(s.card);
          continue;
        }
        if (s.inf > 0) {
          s.inf--;
          keep.push({ ...this.slot(s.card, s.seat, true), inf: s.inf });
        } else this.toDiscard(s.card);
      }
      this.regions[r] = keep;
    }
    if (this.round >= this.rounds) return;
    this.round++;
    this.stack.push({ t: "round" });
  }

  end() {
    for (const p of this.players) if (!p.site.length) p.inf += Math.floor(p.lore / 2);
    const best = Math.max(...this.players.map((p) => p.inf));
    const tied = this.players.filter((p) => p.inf === best).map((p) => p.seat);
    const winner = tied.length === 1 ? tied[0] : has(tied, this.favour) ? this.favour : this.order.find((s) => has(tied, s))!;
    this.winners = [winner];
    this.log?.(`winner ${winner}: ${this.players.map((p) => p.inf).join(" ")}`);
  }

  // ---- options

  options(t: Task): Choice[] | null {
    switch (t.t) {
      case "propaganda": {
        const left = this.order.filter((s) => !has(t.placed, s));
        return left.map((a) => ({ kind: "order", a }));
      }
      case "bid": {
        const p = this.players[t.seat];
        return p.hand.map((a) => ({ kind: "bid", a }));
      }
      case "seal":
        return SEAL;
      case "resolve":
        return this.resolveOptions(t.seat, t.total);
      case "slot": {
        const p = this.players[t.seat];
        if (t.cove) return [{ kind: "slot", a: 2 }];
        const n = p.kingdom.length;
        return Array.from({ length: n }, (_, a) => ({ kind: "slot", a }));
      }
      case "where":
        return t.on === "region" ? WHERE_REGION : WHERE_LOC;
      case "beacon": {
        const p = this.players[t.seat];
        if (!p.site.length) return [];
        const low = Math.min(...p.site.map((c) => CARDS[c].cost));
        return p.site.filter((c) => CARDS[c].cost === low).map((a) => ({ kind: "buy", a }));
      }
      case "herald":
        return HERALD;
      case "place": {
        const p = this.players[t.seat];
        const out: Choice[] = [];
        for (let r = 0; r < 3; r++) if (!(t.filled & (1 << r))) for (const a of p.hand) out.push({ kind: "place", a, b: r });
        return out;
      }
      case "act":
        return this.actions(t.seat, t.step);
      case "markers": {
        const seat = this.storms >= 0 ? this.storms : this.order[this.order.length - 1];
        t.seat = seat;
        return PERMS.map((_, a) => ({ kind: "markers", a }));
      }
      case "tie": {
        const p = this.players[t.seat];
        return [{ kind: "pass" }, ...p.hand.map((a) => ({ kind: "tie", a }))];
      }
      case "claim":
        return CLAIM[t.region];
      case "relics": {
        const out: Choice[] = [{ kind: "done" }];
        for (const e of this.councils[RELICS]) if (e.seat === t.seat && this.votes(e.card) > 0) out.push({ kind: "relic", a: e.card });
        if (this.syndicate[RELICS][t.seat]) out.push({ kind: "relic", a: -1 });
        if (this.bringer[RELICS][t.seat]) out.push({ kind: "relic", a: -2 });
        return out;
      }
      case "castle": {
        const out: Choice[] = [{ kind: "done" }];
        for (const a of this.handOrActive(t.seat)) if (this.votes(a) > 0) for (let b = 0; b < 3; b++) out.push({ kind: "castle", a, b });
        return out;
      }
      case "wilderness": {
        const out: Choice[] = [{ kind: "done" }];
        for (const a of this.handOrActive(t.seat)) if (this.lore(a) > 0) out.push({ kind: "journey", a });
        return out;
      }
      case "shrine": {
        if (!t.n) return [];
        return [{ kind: "done" }, ...this.handOrActive(t.seat).map((a) => ({ kind: "shrine", a }))];
      }
      case "necro": {
        const p = this.players[t.seat];
        if (!t.n || !p.discard.length || p.hand.length >= p.handSize) return [];
        return NECRO;
      }
      case "dump": {
        const p = this.players[t.seat];
        return [{ kind: "done" }, ...p.hand.map((a) => ({ kind: "dump", a }))];
      }
      case "spend": {
        const p = this.players[t.seat];
        const out: Choice[] = [{ kind: "done" }];
        for (const a of p.site) if (CARDS[a].cost <= p.lore) out.push({ kind: "buy", a });
        return out;
      }
      case "maybe":
        return MAYBE;
      case "overflow": {
        const p = this.players[t.seat];
        if (p.hand.length <= p.handSize) return [];
        return p.hand.map((a) => ({ kind: "dump", a }));
      }
      case "raid": {
        const p = this.players[t.seat];
        if (!t.n || !p.hand.length) return [];
        return p.hand.map((a) => ({ kind: "dump", a }));
      }
      case "pick":
        return this.pickOptions(t);
    }
    return null;
  }

  handOrActive(seat: number) {
    return [...this.players[seat].hand, ...this.active(seat).map((x) => x.s.card)];
  }

  resolveOptions(seat: number, total: number): Choice[] {
    const p = this.players[seat];
    const out: Choice[] = [{ kind: "return" }];
    for (const a of this.acquirable(seat)) out.push({ kind: "take", a });
    if (!this.holds(seat, 5)) {
      const champion = CARDS[p.bid].rule === "champion";
      const bonus = this.holds(seat, 9) ? 3 : 0;
      for (const o of this.players)
        if (o.seat !== seat)
          o.kingdom.forEach((k, i) => {
            if (k && total + bonus > (champion ? 0 : this.occupyingStrength(o.seat, k.occ))) out.push({ kind: "steal", a: o.seat, b: i });
          });
    }
    return out;
  }

  /** Actions and Commands `seat` may activate now. */
  actions(seat: number, step: Step): Choice[] {
    const p = this.players[seat];
    const out: Choice[] = [DONE];
    const did = (id: string) => p.acted.includes(id);
    const can = (what: Pick, n = 0, x = 0) => this.pickOptions({ t: "pick", seat, what, n, x }).some((o) => o.kind !== "done");
    const held = this.held(seat);
    const kc = (n: number, kind: string, ok?: () => boolean) => has(held, n) && !did(kind) && (!ok || ok()) && out.push({ kind });
    const tactic = (i: number, kind: string) => p.tactics[i] > 0 && !did(kind) && out.push({ kind });
    const fav = () => {
      if (FAVOUR_STEP[p.faction] !== step) return;
      const uses = this.holds(seat, 15) ? (this.favour === seat ? 2 : 1) : this.favour === seat ? 1 : 0;
      const used = p.acted.filter((a) => a === "favour").length;
      if (used < uses && this.favourOk(seat, p.faction)) out.push({ kind: "favour", a: p.faction });
    };
    if (step === "fresh") {
      const c = this.clash!;
      for (const s of this.regions[c.region]) if (s.seat === seat && s.up && !s.spent && has(this.freshCards, s.card)) this.commands(s, c.region, out);
      return out;
    }
    if (step === "spring") {
      if (p.supporters > 0 && !did("supporters")) out.push({ kind: "supporters" });
      kc(2, "monument");
      if (p.tactics.some((x) => x !== -1)) kc(6, "palace");
      kc(13, "bothies");
      if (p.discard.length) kc(14, "pardons");
      kc(19, "rumours");
      kc(20, "clockwork");
      kc(23, "innkeeper");
      if (this.lost.some((c) => this.owner(c) === seat) && p.hand.length) kc(25, "boatman");
      kc(26, "enchantress");
      kc(30, "siren");
      kc(38, "tourney");
      kc(47, "sundial");
      if (this.holds(seat, 37)) for (const c of p.hand) if (this.deploys(c) && !did(`deploy-s${c}`)) out.push({ kind: "deploy", a: c });
      if (p.faction === 0) tactic(0, "storms");
      if (p.faction === 1) {
        tactic(0, "streets");
        tactic(1, "falseOrders");
        if (this.occupies(seat)) tactic(3, "nightRaids");
      }
      if (p.faction === 2) {
        tactic(0, "stones");
        if (this.regions.some((r, i) => r.some((s) => s.seat === seat && s.up && this.arch(s, i) === "war"))) tactic(3, "martial");
      }
      if (p.faction === 3 && this.kdiscard.length && p.hand.length) tactic(2, "foragers");
      fav();
      if (this.holdsHq(seat, "harbour") && p.lostSupporters && !did("harbour")) out.push({ kind: "harbour" });
      this.simulacrum(seat, step, out);
      return out;
    }
    if (step === "day") {
      const c = this.clash!;
      for (const s of this.regions[c.region]) if (s.seat === seat && s.up && !s.spent) this.commands(s, c.region, out);
      let known: boolean | undefined;
      const target = () => (known ??= can("target"));
      kc(21, "book");
      kc(22, "lantern", () => can("lantern"));
      kc(29, "mirror", () => can("mirror"));
      kc(40, "lanes", () => can("lanes"));
      kc(44, "smuggler", target);
      kc(45, "swansong", target);
      kc(50, "spear", target);
      kc(51, "shield", target);
      kc(46, "sword");
      if (p.faction === 0 && p.tactics[1] > 0 && can("seaLanes")) tactic(1, "seaLanes");
      if (p.faction === 1 && p.tactics[2] > 0 && target()) tactic(2, "safehouses");
      if (p.faction === 3) {
        if (this.mapSupporters[c.region][seat] >= 2 && this.lost.some((x) => this.owner(x) === seat) && !this.martialBlocks(seat, c.region)) tactic(0, "stars");
        if (p.tactics[1] > 0 && can("outBeyond")) tactic(1, "outBeyond");
      }
      fav();
      if (p.door > 0 && !did("door") && target()) out.push({ kind: "door" });
      if (this.holdsHq(seat, "embassy") && !did("embassy") && can("embassy")) out.push({ kind: "embassy" });
      for (const s of this.inClash(seat)) if (this.hasRule(s, c.region, "tooth") && !did(`tooth${s.card}`) && this.lost.some((x) => this.owner(x) === seat)) out.push({ kind: "tooth", a: s.card });
      this.simulacrum(seat, step, out);
      return out;
    }
    // autumn
    if (!did("govern")) for (const a of p.hand) if (this.votes(a) > 0) out.push({ kind: "govern", a });
    if (!did("journey")) for (const a of this.journeyable(seat)) out.push({ kind: "journey", a });
    for (const { s, r } of this.active(seat)) {
      const f = this.flags(s, r);
      if (f & RALLY && !did(`rally${s.card}`)) out.push({ kind: "rally", a: s.card });
      if (f & RALLY2 && !did(`rally${s.card}`)) out.push({ kind: "rally2", a: s.card });
      if (this.hasRule(s, r, "wall") && !did(`wall${s.card}`) && this.mapSupporters[r][seat] >= 2) out.push({ kind: "wall", a: s.card });
    }
    for (const c of p.hand) if (this.deploys(c) && !did(`deploy-a${c}`)) out.push({ kind: "deploy", a: c });
    if (this.councilVotes(seat, SECRETS) && !did("secrets")) out.push({ kind: "secrets" });
    if (this.councilVotes(seat, OATHS) && !did("oaths")) out.push({ kind: "oaths" });
    if (this.placed.some((m) => m.k === KC[10] && m.seat === seat) && !did("court") && can("court")) out.push({ kind: "court" });
    kc(16, "estate", () => this.councils.some((c) => c.some((e) => e.seat === seat)));
    kc(20, "clockwork2");
    kc(24, "diary", () => can("diary", -1));
    kc(31, "bell", () => this.lost.some((c) => this.owner(c) === seat));
    kc(32, "gear", () => can("gear"));
    kc(36, "reservists", () => p.discard.some((c) => CARDS[c].arch === "follower"));
    kc(37, "workshop", () => can("workshop"));
    kc(42, "banner");
    if (p.tactics.some((x) => x === 0)) kc(48, "ring");
    if (p.faction === 0) {
      tactic(2, "salt");
      if (p.hand.length && this.players.some((o) => o.seat !== seat && o.kingdom.some((k) => k))) tactic(3, "riverRunners");
    }
    if (p.faction === 2) tactic(2, "witchTrial");
    if (p.faction === 3) tactic(3, "sacrifice");
    fav();
    if (this.holdsHq(seat, "bank") && !did("bank")) out.push({ kind: "bank" });
    if (this.holdsHq(seat, "cove") && !did("cove")) out.push({ kind: "cove" });
    for (let c = 0; c < 3; c++)
      for (const e of this.councils[c])
        if (e.seat === seat) {
          const rule = CARDS[e.card].rule;
          if (rule === "court" && !did(`court${e.card}`)) out.push({ kind: "highCourt", a: e.card });
          if (rule === "bringer" && !did(`bringer${e.card}`)) out.push({ kind: "bringer", a: e.card });
        }
    this.simulacrum(seat, step, out);
    return out;
  }

  /** Prototype Simulacrum: an opponent's Kingdom's Favour Action, once a Round. */
  simulacrum(seat: number, step: Step, out: Choice[]) {
    if (!this.holds(seat, 28) || has(this.players[seat].acted as never[], "simulacrum" as never)) return;
    for (const o of this.players) if (o.seat !== seat && FAVOUR_STEP[o.faction] === step && this.favourOk(seat, o.faction)) out.push({ kind: "simulacrum", a: o.faction });
  }

  favourOk(seat: number, faction: number) {
    const p = this.players[seat];
    if (faction === 3) return p.herald >= 0 && this.regions[regionOf(p.herald)].some((s) => s.seat === seat && s.up);
    return true;
  }

  deploys(card: number) {
    return ((CARDS[card].flags | this.passive(this.owner(card), CARDS[card])) & DEPLOY) !== 0;
  }

  journeyable(seat: number) {
    const cards = this.holds(seat, 1) ? this.handOrActive(seat) : this.players[seat].hand;
    return cards.filter((c) => this.lore(c) > 0);
  }

  /** The Commands a card in the current Clash may activate. */
  commands(s: Slot, region: number, out: Choice[]) {
    const f = this.flags(s, region);
    const either = f & EITHER && s.used & (AMBUSH | RETREAT);
    const p = this.players[s.seat];
    if (f & AMBUSH && !(s.used & AMBUSH) && !either && (p.hand.length || (s.door && p.discard.length)) && !this.martialBlocks(s.seat, region)) out.push({ kind: "ambush", a: s.card });
    if (f & RETREAT && !(s.used & RETREAT) && !either) out.push({ kind: "retreat", a: s.card });
    if (f & FLANK && !(s.used & FLANK))
      for (let i = this.resolved + 1; i < this.clashOrder.length; i++)
        if (!this.martialBlocks(s.seat, this.clashOrder[i])) {
          out.push({ kind: "flank", a: s.card });
          break;
        }
  }

  /** Whether an opponent's Martial Law keeps `seat` from adding cards to `region` now. */
  martialBlocks(seat: number, region: number) {
    if (this.clashed & (1 << region)) return false;
    if (this.clash?.region === region && this.clash.n > 0) return false;
    return this.martial.some((m, o) => o !== seat && m & (1 << region));
  }

  pickOptions(t: Extract<Task, { t: "pick" }>): Choice[] {
    const seat = t.seat;
    const p = this.players[seat];
    const c = this.clash;
    const done = DONE;
    const regions = [0, 1, 2];
    const mine = (cards: number[]) => cards.filter((x) => this.owner(x) === seat);
    switch (t.what) {
      case "supporters":
        if (!p.supporters) return [];
        return SUPPORT;
      case "retreat": {
        const out: Choice[] = [done];
        for (const s of this.regions[c!.region]) if (s.seat === seat && s.up) out.push({ kind: "card", a: s.card });
        if (p.herald >= 0 && regionOf(p.herald) === c!.region) out.push({ kind: "herald" });
        if (this.mapSupporters[c!.region][seat]) out.push({ kind: "supporter" });
        return out;
      }
      case "flank":
        return this.clashOrder
          .slice(this.resolved + 1)
          .filter((r) => !this.martialBlocks(seat, r))
          .map((a) => ({ kind: "to", a }));
      case "raze":
        if (!this.mapSupporters[t.x][seat]) return [];
        return [done, { kind: "supporter" }];
      case "ambush": {
        const out: Choice[] = p.hand.map((a) => ({ kind: "card", a }));
        if (this.findSlot(t.n)?.s.door) for (const a of p.discard) out.push({ kind: "discard", a });
        return out;
      }
      case "rally2":
        if (!t.n) return [];
        return [done, ...this.active(seat).map((x) => ({ kind: "card", a: x.s.card }))];
      case "secrets":
        if (!t.n) return [];
        return [0, 1, 2, 3, 4, 5].map((a) => ({ kind: "loc", a }));
      case "secretsClaim": {
        const locs = [0, 1, 2, 3, 4, 5].filter((l) => this.secrets[l][seat] >= 4);
        return locs.map((a) => ({ kind: "loc", a }));
      }
      case "govern":
        return [0, 1, 2].map((a) => ({ kind: "council", a }));
      case "rumours":
        if (t.n >= this.players.length) return [];
        return [
          { kind: "no", a: t.n },
          { kind: "yes", a: t.n },
        ];
      case "innkeeper": {
        const out: Choice[] = [done];
        const down = this.regions.flatMap((r) => r.filter((s) => s.seat === seat && !s.up && !s.spent));
        for (let i = 0; i < down.length; i++) for (let j = i + 1; j < down.length; j++) out.push({ kind: "swap", a: down[i].card, b: down[j].card });
        return out;
      }
      case "falseOrders": {
        if (t.n >= this.players.length) return [];
        if (t.n === seat) return [done];
        const out: Choice[] = [done];
        const down = this.regions.flatMap((r, ri) => r.filter((s) => s.seat === t.n && !s.up && !s.spent).map((s) => ({ s, ri })));
        for (let i = 0; i < down.length; i++) for (let j = i + 1; j < down.length; j++) if (down[i].ri !== down[j].ri) out.push({ kind: "swap", a: down[i].s.card, b: down[j].s.card });
        return out;
      }
      case "spy": {
        const out: Choice[] = [done];
        const down = this.regions.flatMap((r) => r.filter((s) => s.seat === seat && !s.up && !s.spent));
        for (const s of down) {
          for (const b of p.hand) out.push({ kind: "swap", a: s.card, b });
          p.kingdom.forEach((k, i) => k && out.push({ kind: "swapOcc", a: s.card, b: i }));
        }
        return out;
      }
      case "clockwork": {
        const out: Choice[] = [done];
        for (const a of p.hand) {
          for (const e of this.councils.flat()) if (e.seat === seat) out.push({ kind: "swap", a, b: e.card });
          p.kingdom.forEach((k, i) => k && out.push({ kind: "swapOcc", a, b: i }));
        }
        return out;
      }
      case "boatman": {
        const out: Choice[] = [done];
        for (const a of p.hand) for (const b of mine(this.lost)) out.push({ kind: "swap", a, b });
        return out;
      }
      case "pardons":
        return p.discard.map((a) => ({ kind: "card", a }));
      case "palace":
        return p.tactics.flatMap((x, a) => (x >= 0 ? [{ kind: "tactic", a }] : []));
      case "monument":
        return [{ kind: "no" }, { kind: "yes" }];
      case "enchantress": {
        if (!t.n || !p.hand.length) return [];
        const out: Choice[] = [done];
        for (const a of this.acquirable(seat)) for (const b of p.hand) out.push({ kind: "take", a, b });
        return out;
      }
      case "siren":
        if (t.x < 0) return [0, 1, 2, 3, 4, 5].map((a) => ({ kind: "loc", a }));
        return [done, ...this.players.filter((o) => o.herald >= 0 && o.herald !== t.x).map((o) => ({ kind: "herald", a: o.seat }))];
      case "tourney":
        return p.hand.map((a) => ({ kind: "card", a }));
      case "tourneyWin":
        return [0, 1, 2, 3, 4, 5].map((a) => ({ kind: "loc", a }));
      case "sundial":
        return regions.map((a) => ({ kind: "to", a }));
      case "lantern": {
        if (!this.mapSupporters[c!.region][seat]) return [];
        const out: Choice[] = [done, { kind: "to", a: -1 }];
        for (const r of this.clashOrder.slice(this.resolved + 1)) out.push({ kind: "to", a: r });
        return out;
      }
      case "mirror": {
        const out: Choice[] = [];
        for (const s of this.inClash(seat)) for (const b of new Set(this.lost)) out.push({ kind: "copy", a: s.card, b });
        return out;
      }
      case "lanes": {
        const out: Choice[] = [];
        for (const s of this.inClash(seat)) {
          if (this.martialBlocks(seat, c!.region)) break;
          for (const e of this.councils.flat()) if (e.seat === seat) out.push({ kind: "swap", a: s.card, b: e.card });
          p.kingdom.forEach((k, i) => k && out.push({ kind: "swapOcc", a: s.card, b: i }));
        }
        return out;
      }
      case "target":
      case "seaLanes": {
        let cards = this.inClash(seat);
        if (t.what === "seaLanes") cards = cards.filter((s) => ["heir", "captain", "war"].includes(this.arch(s, c!.region) ?? ""));
        return cards.map((s) => ({ kind: "card", a: s.card }));
      }
      case "court": {
        const m = this.placed.find((x) => x.k === KC[10] && x.seat === seat)!;
        return this.regions[m.region].filter((s) => s.seat === seat && s.up && this.votes(s.card) > 0).map((s) => ({ kind: "card", a: s.card }));
      }
      case "estate":
        return this.councils
          .flat()
          .filter((e) => e.seat === seat)
          .map((e) => ({ kind: "card", a: e.card }));
      case "diary":
        if (t.n < 0) return this.active(seat).map((x) => ({ kind: "card", a: x.s.card }));
        return [0, 1, 2].map((a) => ({ kind: "council", a }));
      case "diaryPurge":
        return [done, ...this.councils[t.x].filter((e) => e.card !== t.n).map((e) => ({ kind: "card", a: e.card }))];
      case "bell":
        return [{ kind: "top" }, { kind: "bottom" }];
      case "gear":
        return this.active(seat).map((x) => ({ kind: "card", a: x.s.card }));
      case "reservists":
        return p.discard.filter((x) => CARDS[x].arch === "follower").map((a) => ({ kind: "card", a }));
      case "workshop":
        return this.active(seat)
          .filter((x) => this.flags(x.s, x.r) & DEPLOY)
          .map((x) => ({ kind: "card", a: x.s.card }));
      case "ring":
        return p.tactics.flatMap((x, a) => (x === 0 ? [{ kind: "tactic", a }] : []));
      case "salt": {
        if (p.hand.length >= p.handSize) return [];
        return [done, ...this.active(seat).map((x) => ({ kind: "card", a: x.s.card })), ...p.discard.map((a) => ({ kind: "card", a }))];
      }
      case "riverRunners": {
        const out: Choice[] = [];
        for (const o of this.players) if (o.seat !== seat) o.kingdom.forEach((k, i) => k && p.hand.forEach((h) => out.push({ kind: "take", a: o.seat, b: i, c: h })));
        return out;
      }
      case "witchTrial":
        return [0, 1, 2].map((a) => ({ kind: "council", a }));
      case "witchTop":
        return [
          done,
          ...this.councils
            .flat()
            .filter((e) => e.seat === seat)
            .map((e) => ({ kind: "card", a: e.card })),
        ];
      case "martial":
        return regions.filter((r) => this.regions[r].some((s) => s.seat === seat && s.up && this.arch(s, r) === "war")).map((a) => ({ kind: "to", a }));
      case "stars":
        return mine(this.lost).map((a) => ({ kind: "card", a }));
      case "outBeyond": {
        const act = this.active(seat);
        const out: Choice[] = [done];
        for (let i = 0; i < act.length; i++)
          for (let j = i + 1; j < act.length; j++) {
            const a = act[i];
            const b = act[j];
            if (a.r !== b.r && !this.martialBlocks(seat, a.r) && !this.martialBlocks(seat, b.r)) out.push({ kind: "swap", a: a.s.card, b: b.s.card });
          }
        return out;
      }
      case "foragers": {
        const out: Choice[] = [];
        const seen = this.kdiscard.slice(-5);
        for (const a of seen) for (const b of p.hand) out.push({ kind: "take", a, b });
        return out;
      }
      case "sacrifice":
        if (!t.n) return [];
        return [done, ...this.active(seat).map((x) => ({ kind: "card", a: x.s.card })), ...p.discard.map((a) => ({ kind: "card", a }))];
      case "sacrificeDraw":
        return [done, ...p.discard.map((a) => ({ kind: "card", a }))];
      case "prophetHerald":
        return [done, { kind: "loc", a: 2 * c!.region }, { kind: "loc", a: 2 * c!.region + 1 }];
      case "prophet": {
        if (!t.n) return [];
        const out: Choice[] = [done];
        for (const r of regions) if (r !== c!.region && this.mapSupporters[r][seat]) out.push({ kind: "from", a: r });
        return out;
      }
      case "regal":
        return [{ kind: "inf" }, { kind: "guard" }];
      case "moon":
        return this.regions[regionOf(p.herald)].filter((s) => s.seat === seat && s.up).map((s) => ({ kind: "card", a: s.card }));
      case "harbour":
        if (t.x < 0) return regions.map((a) => ({ kind: "to", a }));
        if (!t.n || !p.lostSupporters) return [];
        return [done, { kind: "supporter" }];
      case "cove": {
        const out: Choice[] = [];
        const hand = p.hand.filter((x) => CARDS[x].arch === "captain" || CARDS[x].arch === "champion");
        for (const a of this.road.filter((k) => k >= 0).concat(this.kdeck.slice(-1))) for (const b of hand) out.push({ kind: "take", a, b });
        return out;
      }
      case "bank": {
        const out: Choice[] = [{ kind: "inf" }];
        for (const a of p.discard) if (CARDS[a].arch === "captain") out.push({ kind: "card", a });
        if (this.order[0] !== seat) for (const a of p.discard) if (CARDS[a].arch === "captain") out.push({ kind: "both", a });
        return out;
      }
      case "embassy": {
        const out: Choice[] = [done];
        for (const { s, r } of this.active(seat)) if (this.flags(s, r) & FLANK) for (let b = 0; b < 3; b++) out.push({ kind: "council", a: s.card, b });
        return out;
      }
      case "highCourt":
        return [0, 1, 2].filter((x) => !this.councils[x].some((e) => e.card === t.n)).map((a) => ({ kind: "council", a }));
      case "bringer":
        return [0, 1, 2].map((a) => ({ kind: "council", a }));
      case "tooth":
        return mine(this.lost).map((a) => ({ kind: "card", a }));
      case "ploy":
        return [{ kind: "inf" }, { kind: "lore" }];
      case "simulacrum":
        return [];
      case "queen": {
        if (!t.n) return [];
        const out: Choice[] = [done];
        for (const a of [...mine(this.lost), ...p.discard]) if (this.votes(a) > 0) for (let b = 0; b < 3; b++) if (!(t.x & (1 << b))) out.push({ kind: "council", a, b });
        return out;
      }
    }
    return [];
  }

  // ---- applying choices

  apply(c: Choice) {
    const t = this.stack[this.stack.length - 1];
    switch (t.t) {
      case "propaganda": {
        t.placed = [...t.placed, c.a!];
        if (t.placed.length === this.order.length - 1) {
          t.placed = [...t.placed, this.order.find((s) => !has(t.placed, s))!];
          this.order = t.placed;
          this.stack.pop();
        }
        return;
      }
      case "bid": {
        this.stack.pop();
        const p = this.players[t.seat];
        remove(p.hand, c.a!);
        p.bid = c.a!;
        return;
      }
      case "seal": {
        this.stack.pop();
        if (c.a) {
          this.players[t.seat].tactics[1] = 0;
          this.sealed = t.seat;
        }
        return;
      }
      case "resolve":
        return this.resolveBid(t, c);
      case "slot": {
        this.stack.pop();
        this.occupy(t.seat, t.k, t.occ, c.a!);
        return;
      }
      case "where": {
        this.stack.pop();
        this.placed.push({ k: t.k, seat: t.seat, region: t.on === "region" ? c.a! : regionOf(c.a!), loc: t.on === "loc" ? c.a! : -1 });
        return;
      }
      case "beacon":
      case "spend":
        if (c.kind === "done") return void this.stack.pop();
        if (t.t === "beacon") this.stack.pop();
        return this.buy(t.seat, c.a!, t.t === "spend");
      case "herald": {
        this.stack.pop();
        this.players[t.seat].herald = c.a!;
        return;
      }
      case "place": {
        const p = this.players[t.seat];
        remove(p.hand, c.a!);
        this.regions[c.b!].push(this.slot(c.a!, t.seat, false));
        t.filled |= 1 << c.b!;
        if (t.filled === 7) this.stack.pop();
        return;
      }
      case "act":
        if (c.kind === "done") return void this.stack.pop();
        return this.act(t.seat, t.step, c);
      case "markers": {
        this.stack.pop();
        this.clashOrder = [...PERMS[c.a!]];
        return;
      }
      case "tie": {
        this.stack.pop();
        if (c.kind === "tie") {
          const p = this.players[t.seat];
          remove(p.hand, c.a!);
          const s = this.slot(c.a!, t.seat, false);
          s.fresh = true;
          this.regions[this.clash!.region].push(s);
          const retie = this.stack.find((x) => x.t === "retie") as Extract<Task, { t: "retie" }>;
          retie.played = [...retie.played, t.seat]; // clone() shares tasks' arrays
        }
        return;
      }
      case "claim": {
        this.stack.pop();
        const p = this.players[t.seat];
        const loc = c.a!;
        this.push(...(p.herald === loc ? [{ t: "relics", seat: t.seat } as Task] : []), { t: "reward", seat: t.seat, loc, inf: true });
        if (p.herald === loc) {
          p.inf++;
          for (const o of this.players) if (o.seat !== t.seat && o.herald === loc) this.steal(t.seat, o.seat, 1);
        }
        return;
      }
      case "relics": {
        if (c.kind === "done") return void this.stack.pop();
        const p = this.players[t.seat];
        if (c.a === -1) {
          this.syndicate[RELICS][t.seat]--;
          p.inf++;
        } else if (c.a === -2) {
          this.bringer[RELICS][t.seat]--;
          p.inf++;
        } else {
          p.inf += this.votes(c.a!);
          this.removeFromCouncil(
            RELICS,
            this.councils[RELICS].findIndex((e) => e.card === c.a),
          );
        }
        return;
      }
      case "castle": {
        this.stack.pop();
        if (c.kind === "done") return;
        this.govern(c.a!, c.b!);
        const council = this.councils[c.b!];
        for (let i = council.length - 1; i >= 0; i--) if (council[i].card !== c.a) this.removeFromCouncil(c.b!, i);
        return;
      }
      case "wilderness": {
        this.stack.pop();
        if (c.kind === "journey") this.journey(c.a!);
        return;
      }
      case "shrine": {
        if (c.kind === "done") return void this.stack.pop();
        t.n--;
        this.lift(c.a!);
        this.players[t.seat].deck.unshift(c.a!);
        return;
      }
      case "necro": {
        if (c.kind === "done") return void this.stack.pop();
        t.n--;
        const p = this.players[t.seat];
        p.hand.push(p.discard.pop()!);
        return;
      }
      case "dump":
      case "overflow":
      case "raid": {
        if (c.kind === "done") return void this.stack.pop();
        const p = this.players[t.seat];
        remove(p.hand, c.a!);
        p.discard.push(c.a!);
        if (t.t === "raid") t.n--;
        return;
      }
      case "maybe": {
        this.stack.pop();
        if (c.kind !== "yes") return;
        const p = this.players[t.seat];
        if (t.what === "airship") {
          this.lift(t.card);
          p.deck.unshift(t.card);
        } else if (t.what === "smuggle") this.journey(t.card);
        else if (t.what === "door") {
          p.door--;
          this.findSlot(t.card)!.s.door = true;
        } else {
          this.lift(t.card);
          this.toHand(t.card);
        }
        return;
      }
      case "pick":
        return this.pick(t, c);
    }
    throw new Error(`no apply for ${t.t} ${c.kind}`);
  }

  sealed = -1;

  resolveBid(t: Extract<Task, { t: "resolve" }>, c: Choice) {
    this.stack.pop();
    const p = this.players[t.seat];
    const card = p.bid;
    p.bid = -1;
    if (c.kind === "return") return this.toHand(card);
    if (c.kind === "take") {
      if (this.kdeck[this.kdeck.length - 1] === c.a || this.kdeck.indexOf(c.a!) >= 0) this.takenTop = true;
      this.takeRoad(c.a!);
      return this.acquire(t.seat, c.a!, card);
    }
    const victim = c.a!;
    const o = this.players[victim];
    const k = o.kingdom[c.b!]!;
    const brigands = this.players.filter((q) => this.holds(q.seat, 9));
    o.kingdom[c.b!] = null;
    this.toHand(k.occ);
    if (k.k === KC[17]) {
      o.handSize = Math.max(MIN_HAND, o.handSize - 1);
      if (o.hand.length > o.handSize) this.stack.push({ t: "overflow", seat: victim });
    }
    if (k.k === KC[9]) p.inf++;
    else for (const q of brigands) q.inf++;
    this.log?.(`${t.seat} steals ${KINGDOM[k.k].name} from ${victim}`);
    this.acquire(t.seat, k.k, card);
  }

  buy(seat: number, card: number, pay: boolean) {
    const p = this.players[seat];
    remove(p.site, card);
    if (pay) p.lore -= CARDS[card].cost;
    this.log?.(`${seat} acquires ${CARDS[card].name}`);
    const c = CARDS[card];
    if (c.hq) {
      p.hq.push(card);
      if (c.rule === "door") p.door = 3;
      if (c.rule === "cove") p.kingdom.push(null);
    } else {
      this.toHand(card);
      if (c.rule === "queen") this.stack.push({ t: "pick", seat, what: "queen", n: 3, x: 0 });
    }
  }

  /** Starts an Action or Command. */
  act(seat: number, step: Step, c: Choice) {
    const p = this.players[seat];
    const mark = (id: string) => p.acted.push(id);
    const pick = (what: Pick, n = 0, x = 0) => this.stack.push({ t: "pick", seat, what, n, x });
    const region = this.clash?.region ?? -1;
    const slotOf = (card: number) => this.findSlot(card)!.s;
    switch (c.kind) {
      case "supporters":
        mark("supporters");
        return pick("supporters");
      case "ambush": {
        const s = slotOf(c.a!);
        s.used |= AMBUSH | (this.flags(s, region) & EITHER ? RETREAT : 0);
        return pick("ambush", s.card);
      }
      case "retreat": {
        const s = slotOf(c.a!);
        s.used |= RETREAT | (this.flags(s, region) & EITHER ? AMBUSH : 0);
        return pick("retreat");
      }
      case "flank": {
        const s = slotOf(c.a!);
        s.used |= FLANK;
        return pick("flank", c.a!);
      }
      case "rally": {
        mark(`rally${c.a}`);
        this.lift(c.a!);
        return this.toHand(c.a!);
      }
      case "rally2":
        mark(`rally${c.a}`);
        return pick("rally2", 2);
      case "deploy": {
        mark(`deploy-${step === "spring" ? "s" : "a"}${c.a}`);
        return pick("deploy", c.a!);
      }
      case "wall": {
        mark(`wall${c.a}`);
        slotOf(c.a!).inf++;
        return;
      }
      case "govern":
        mark("govern");
        return pick("govern", c.a!);
      case "journey":
        mark("journey");
        return this.journey(c.a!);
      case "secrets":
        mark("secrets");
        return this.push({ t: "pick", seat, what: "secrets", n: this.councilVotes(seat, SECRETS), x: 0 }, { t: "pick", seat, what: "secretsClaim", n: 0, x: 0 });
      case "oaths": {
        mark("oaths");
        const v = this.councilVotes(seat, OATHS);
        const most = this.players.every((o) => o.seat === seat || this.councilVotes(o.seat, OATHS) < v);
        this.returnSupporters(seat, v + (most ? 1 : 0));
        return;
      }
      case "court":
        mark("court");
        return pick("court");
      case "monument": {
        mark("monument");
        if (this.councils.some((x) => x.some((e) => e.seat === seat))) p.inf++;
        if (this.councils.every((x) => x.some((e) => e.seat === seat))) pick("monument");
        return;
      }
      case "palace":
        mark("palace");
        return pick("palace");
      case "bothies":
        mark("bothies");
        if (p.lore) this.gainLore(seat, 1);
        else p.inf++;
        return;
      case "pardons":
        mark("pardons");
        return pick("pardons");
      case "rumours":
        mark("rumours");
        return pick("rumours", 0);
      case "clockwork":
        mark("clockwork");
        return pick("clockwork");
      case "clockwork2":
        mark("clockwork2");
        return pick("clockwork");
      case "innkeeper":
        mark("innkeeper");
        return pick("innkeeper");
      case "boatman":
        mark("boatman");
        return pick("boatman");
      case "enchantress": {
        mark("enchantress");
        const i = p.kingdom.findIndex((o) => o?.k === KC[26]);
        this.kburned.push(this.vacate(seat, i));
        this.stack.push({ t: "road", bids: false });
        return pick("enchantress", 2);
      }
      case "siren":
        mark("siren");
        this.discardKingdom(seat, 30);
        return pick("siren", 0, -1);
      case "tourney":
        mark("tourney");
        this.discardKingdom(seat, 38);
        this.tourney = [];
        return this.push(...this.order.filter((s) => this.players[s].hand.length).map((s) => ({ t: "pick", seat: s, what: "tourney", n: 0, x: 0 }) as Task), { t: "tourney" });
      case "sundial": {
        mark("sundial");
        return pick("sundial");
      }
      case "book": {
        mark("book");
        this.discardKingdom(seat, 21);
        const shown = p.hand.map((x) => CARDS[x]);
        for (const s of this.regions[region].filter((x) => x.seat !== seat && x.up && !x.spent)) {
          const f = CARDS[s.card];
          if (shown.some((h) => h.strength === f.strength || (h.arch && h.arch === f.arch))) {
            this.takeSlot(s);
            this.toHand(s.card);
          }
        }
        return;
      }
      case "lantern":
        mark("lantern");
        return pick("lantern");
      case "mirror":
        mark("mirror");
        return pick("mirror");
      case "lanes":
        mark("lanes");
        return pick("lanes");
      case "smuggler":
      case "swansong":
      case "shield":
      case "spear":
        mark(c.kind);
        return pick("target", 0, [5, 1, 2, 3][["smuggler", "swansong", "shield", "spear"].indexOf(c.kind)]);
      case "sword":
        mark("sword");
        this.clash!.bonus[seat] += 5;
        return this.discardKingdom(seat, 46, true);
      case "estate":
        mark("estate");
        return pick("estate");
      case "diary":
        mark("diary");
        return pick("diary", -1);
      case "bell":
        mark("bell");
        return pick("bell");
      case "gear":
        mark("gear");
        return pick("gear");
      case "reservists":
        mark("reservists");
        return pick("reservists");
      case "workshop":
        mark("workshop");
        return pick("workshop");
      case "banner":
        mark("banner");
        return this.returnSupporters(seat, 2);
      case "ring":
        mark("ring");
        return pick("ring");
      case "storms":
        p.tactics[0] = 0;
        this.storms = seat;
        return;
      case "seaLanes":
        mark("seaLanes");
        if (--p.tactics[1] < 0) p.tactics[1] = 0;
        return pick("seaLanes");
      case "salt":
        p.tactics[2] = 0;
        return pick("salt");
      case "riverRunners":
        p.tactics[3] = 0;
        return pick("riverRunners");
      case "streets":
        p.tactics[0] = 0;
        this.streets[seat] = true;
        return;
      case "falseOrders":
        p.tactics[1] = 0;
        return pick("falseOrders", 0);
      case "safehouses":
        mark("safehouses");
        p.tactics[2]--;
        return pick("target", 0, 0);
      case "nightRaids": {
        p.tactics[3] = 0;
        const n = this.occupies(seat);
        for (const o of [...this.order].reverse()) if (o !== seat) this.stack.push({ t: "raid", seat: o, n });
        return;
      }
      case "stones":
        p.tactics[0] = 0;
        this.stones[seat] = true;
        return;
      case "witchTrial":
        p.tactics[2] = 0;
        return pick("witchTrial");
      case "martial":
        mark("martial");
        p.tactics[3]--;
        return pick("martial");
      case "stars": {
        mark("stars");
        p.tactics[0] = 0;
        this.mapSupporters[region][seat] -= 2;
        this.spentSupporters[region][seat] = Math.min(this.spentSupporters[region][seat], this.mapSupporters[region][seat]);
        p.lostSupporters += 2;
        return pick("stars");
      }
      case "outBeyond":
        mark("outBeyond");
        return pick("outBeyond");
      case "foragers":
        p.tactics[2] = 0;
        this.kdiscard = shuffle(this.kdiscard, this.rng);
        return pick("foragers");
      case "sacrifice":
        p.tactics[3] = 0;
        pick("sacrificeDraw");
        return pick("sacrifice", 3);
      case "favour":
      case "simulacrum": {
        if (c.kind === "favour") {
          mark("favour");
          if (this.favour === seat && --this.favourUses <= 0) this.favour = -1;
        } else mark("simulacrum");
        switch (c.a) {
          case 0:
            return pick("prophetHerald");
          case 1:
            return pick("spy");
          case 2:
            return pick("regal");
          case 3:
            return pick("moon");
        }
        return;
      }
      case "harbour":
        mark("harbour");
        return pick("harbour", 2, -1);
      case "cove":
        mark("cove");
        return pick("cove");
      case "bank":
        mark("bank");
        return pick("bank");
      case "door":
        mark("door");
        p.door--;
        return pick("target", 0, 4);
      case "embassy":
        mark("embassy");
        return pick("embassy");
      case "highCourt":
        mark(`court${c.a}`);
        return pick("highCourt", c.a!);
      case "bringer":
        mark(`bringer${c.a}`);
        return pick("bringer", c.a!);
      case "tooth":
        mark(`tooth${c.a}`);
        return pick("tooth", c.a!);
    }
    throw new Error(`no action ${c.kind}`);
  }

  tourney: { seat: number; card: number }[] = [];

  returnSupporters(seat: number, n: number) {
    const p = this.players[seat];
    for (let r = 0; r < 3 && n > 0; r++) {
      const k = Math.min(n, this.mapSupporters[r][seat]);
      this.mapSupporters[r][seat] -= k;
      this.spentSupporters[r][seat] = Math.min(this.spentSupporters[r][seat], this.mapSupporters[r][seat]);
      p.supporters += k;
      n -= k;
    }
    const k = Math.min(n, p.lostSupporters);
    p.lostSupporters -= k;
    p.supporters += k;
  }

  /** Moves one of `seat`'s Supporters off a Region. */
  liftSupporter(seat: number, region: number) {
    this.mapSupporters[region][seat]--;
    this.spentSupporters[region][seat] = Math.min(this.spentSupporters[region][seat], this.mapSupporters[region][seat]);
  }

  pick(t: Extract<Task, { t: "pick" }>, c: Choice) {
    const seat = t.seat;
    const p = this.players[seat];
    const region = this.clash?.region ?? -1;
    const pop = () => void this.stack.pop();
    if (c.kind === "done") return pop();
    switch (t.what) {
      case "supporters":
        p.supporters--;
        this.mapSupporters[c.a!][seat]++;
        return;
      case "retreat": {
        if (c.kind === "card") {
          const f = this.findSlot(c.a!)!;
          this.takeSlot(f.s);
          this.toHand(c.a!);
          if (f.s.smuggle) this.stack.push({ t: "maybe", seat, what: "smuggle", card: c.a! });
        } else if (c.kind === "herald") p.herald = -1;
        else {
          this.liftSupporter(seat, region);
          p.supporters++;
        }
        return;
      }
      case "flank": {
        pop();
        const f = this.findSlot(t.n)!;
        this.takeSlot(f.s);
        f.s.used = 0;
        f.s.clash = 0;
        this.regions[c.a!].push(f.s);
        if (this.hasRule(f.s, c.a!, "raze")) this.stack.push({ t: "pick", seat, what: "raze", n: c.a!, x: region });
        return;
      }
      case "raze": {
        this.liftSupporter(seat, t.x);
        this.mapSupporters[t.n][seat]++;
        return;
      }
      case "ambush": {
        pop();
        if (c.kind === "discard") remove(p.discard, c.a!);
        else remove(p.hand, c.a!);
        const s = this.slot(c.a!, seat, false);
        s.fresh = true;
        this.regions[region].push(s);
        return;
      }
      case "rally2":
        t.n--;
        this.lift(c.a!);
        this.toHand(c.a!);
        return;
      case "secrets":
        t.n--;
        this.secrets[c.a!][seat]++;
        return;
      case "secretsClaim":
        this.secrets[c.a!][seat] = 0;
        this.push({ t: "reward", seat, loc: c.a!, inf: false });
        return;
      case "govern":
        pop();
        return this.govern(t.n, c.a!);
      case "rumours": {
        t.n++;
        if (c.kind === "yes") {
          const o = this.players[c.a!];
          const n = o.hand.length;
          o.deck.unshift(...o.hand);
          o.hand = [];
          this.draw(o.seat, n);
        }
        return;
      }
      case "innkeeper":
      case "falseOrders": {
        if (t.what === "innkeeper") pop();
        else t.n++;
        const a = this.findSlot(c.a!)!;
        const b = this.findSlot(c.b!)!;
        [a.s.card, b.s.card] = [b.s.card, a.s.card];
        return;
      }
      case "spy": {
        pop();
        const s = this.findSlot(c.a!)!.s;
        if (c.kind === "swap") {
          remove(p.hand, c.b!);
          p.hand.push(s.card);
          s.card = c.b!;
        } else {
          const o = p.kingdom[c.b!]!;
          [o.occ, s.card] = [s.card, o.occ];
        }
        return;
      }
      case "clockwork": {
        pop();
        remove(p.hand, c.a!);
        if (c.kind === "swap") {
          const e = this.councils.flat().find((x) => x.card === c.b)!;
          e.card = c.a!;
          p.hand.push(c.b!);
        } else {
          const o = p.kingdom[c.b!]!;
          p.hand.push(o.occ);
          o.occ = c.a!;
        }
        return;
      }
      case "boatman":
        pop();
        remove(p.hand, c.a!);
        remove(this.lost, c.b!);
        this.lost.push(c.a!);
        p.hand.push(c.b!);
        return;
      case "pardons":
        pop();
        remove(p.discard, c.a!);
        return this.toHand(c.a!);
      case "palace": {
        pop();
        const fresh = p.tactics[c.a!] > 0;
        p.tactics[c.a!] = -1;
        return this.gainLore(seat, fresh ? 3 : 1);
      }
      case "monument":
        pop();
        if (c.kind === "yes") {
          this.discardKingdom(seat, 2);
          p.inf += 2;
        }
        return;
      case "enchantress": {
        t.n--;
        remove(p.hand, c.b!);
        this.takeRoad(c.a!);
        return this.acquire(seat, c.a!, c.b!);
      }
      case "siren":
        if (t.x < 0) t.x = c.a!;
        else this.players[c.a!].herald = t.x;
        return;
      case "tourney":
        pop();
        remove(p.hand, c.a!);
        this.tourney.push({ seat, card: c.a! });
        return;
      case "tourneyWin":
        pop();
        return this.push({ t: "reward", seat, loc: c.a!, inf: true });
      case "deploy": {
        pop();
        remove(p.hand, t.n);
        const s = this.slot(t.n, seat, true);
        s.inf = 1;
        this.regions[c.a!].push(s);
        return;
      }
      case "sundial": {
        pop();
        const i = p.kingdom.findIndex((o) => o?.k === KC[47]);
        const o = p.kingdom[i]!;
        p.kingdom[i] = null;
        this.toDiscard(o.occ);
        this.placed.push({ k: o.k, seat, region: c.a!, loc: -1 });
        return;
      }
      case "lantern":
        this.liftSupporter(seat, region);
        if (c.a! < 0) p.supporters++;
        else this.mapSupporters[c.a!][seat]++;
        return;
      case "mirror":
        pop();
        this.findSlot(c.a!)!.s.as = c.b!;
        return;
      case "lanes": {
        pop();
        const s = this.findSlot(c.a!)!.s;
        if (c.kind === "swap") {
          const e = this.councils.flat().find((x) => x.card === c.b)!;
          [e.card, s.card] = [s.card, e.card];
        } else {
          const o = p.kingdom[c.b!]!;
          [o.occ, s.card] = [s.card, o.occ];
        }
        s.as = -1;
        s.tooth = -1;
        s.used = 0;
        return;
      }
      case "target": {
        pop();
        const s = this.findSlot(c.a!)!.s;
        switch (t.x) {
          case 0:
            s.clash |= RETREAT;
            return;
          case 5:
            s.clash |= RETREAT;
            s.smuggle = true;
            return;
          case 1:
            s.clash |= AMBUSH;
            return;
          case 2:
            s.clash |= INV;
            return this.discardKingdom(seat, 51);
          case 3:
            s.clash |= DEADLY;
            return this.discardKingdom(seat, 50, true);
          case 4:
            s.round |= AMBUSH;
            if (p.door > 0 && p.discard.length) this.stack.push({ t: "maybe", seat, what: "door", card: c.a! });
            return;
        }
        return;
      }
      case "seaLanes":
        pop();
        this.findSlot(c.a!)!.s.round |= FLANK;
        return;
      case "court":
        pop();
        return this.push({ t: "pick", seat, what: "govern", n: c.a!, x: 0 });
      case "estate": {
        pop();
        const ci = this.councils.findIndex((x) => x.some((e) => e.card === c.a));
        this.removeFromCouncil(
          ci,
          this.councils[ci].findIndex((e) => e.card === c.a),
        );
        if (p.handSize < MAX_HAND) p.handSize++;
        return this.discardKingdom(seat, 16);
      }
      case "diary":
        if (t.n < 0) {
          t.n = c.a!;
          return;
        }
        pop();
        this.govern(t.n, c.a!);
        this.discardKingdom(seat, 24);
        return this.push({ t: "pick", seat, what: "diaryPurge", n: t.n, x: c.a! });
      case "diaryPurge":
        return this.removeFromCouncil(
          t.x,
          this.councils[t.x].findIndex((e) => e.card === c.a),
        );
      case "bell": {
        pop();
        const mine = this.lost.filter((x) => this.owner(x) === seat);
        for (const x of mine) remove(this.lost, x);
        if (c.kind === "top") p.deck.push(...mine);
        else p.deck.unshift(...mine);
        return this.discardKingdom(seat, 31);
      }
      case "gear":
        pop();
        this.lift(c.a!);
        return this.toHand(c.a!);
      case "reservists":
        pop();
        remove(p.discard, c.a!);
        return this.toHand(c.a!);
      case "workshop":
        pop();
        this.findSlot(c.a!)!.s.inf++;
        return;
      case "ring":
        pop();
        p.tactics[c.a!] = TACTIC_USES[p.faction][c.a!];
        return this.discardKingdom(seat, 48, true);
      case "salt":
        this.lift(c.a!);
        p.hand.push(c.a!);
        return;
      case "riverRunners": {
        pop();
        const o = this.players[c.a!];
        const k = o.kingdom[c.b!]!;
        o.kingdom[c.b!] = null;
        this.toHand(k.occ);
        if (k.k === KC[17]) {
          o.handSize = Math.max(MIN_HAND, o.handSize - 1);
          if (o.hand.length > o.handSize) this.stack.push({ t: "overflow", seat: c.a! });
        }
        remove(p.hand, c.c!);
        return this.acquire(seat, k.k, c.c!);
      }
      case "witchTrial": {
        pop();
        const council = this.councils[c.a!];
        for (let i = council.length - 1; i >= 0; i--) if (council[i].seat !== seat) this.removeFromCouncil(c.a!, i);
        return this.push({ t: "pick", seat, what: "witchTop", n: 0, x: 0 });
      }
      case "witchTop":
        this.lift(c.a!);
        p.deck.push(c.a!);
        p.lore++;
        if (!this.stack.some((x) => x.t === "spend" && x.seat === seat)) this.stack.splice(this.stack.length - 1, 0, { t: "spend", seat });
        return;
      case "martial":
        pop();
        this.martial[seat] |= 1 << c.a!;
        return;
      case "stars": {
        pop();
        remove(this.lost, c.a!);
        this.regions[region].push(this.slot(c.a!, seat, true));
        return;
      }
      case "outBeyond": {
        pop();
        const a = this.findSlot(c.a!)!;
        const b = this.findSlot(c.b!)!;
        this.takeSlot(a.s);
        this.takeSlot(b.s);
        this.regions[b.r].push(a.s);
        this.regions[a.r].push(b.s);
        return;
      }
      case "foragers":
        pop();
        remove(this.kdiscard, c.a!);
        remove(p.hand, c.b!);
        return this.acquire(seat, c.a!, c.b!);
      case "sacrifice":
        if (t.n === 3) this.stack.splice(this.stack.length - 1, 0, { t: "spend", seat });
        t.n--;
        this.lift(c.a!);
        this.lost.push(c.a!);
        p.lore++;
        return;
      case "sacrificeDraw":
        pop();
        remove(p.discard, c.a!);
        return this.toHand(c.a!);
      case "prophetHerald":
        pop();
        if (c.kind === "loc") p.herald = c.a!;
        return this.push({ t: "pick", seat, what: "prophet", n: 2, x: 0 });
      case "prophet":
        t.n--;
        this.liftSupporter(seat, c.a!);
        this.mapSupporters[region][seat]++;
        return;
      case "regal":
        pop();
        if (c.kind === "inf") p.inf++;
        else this.regal[seat] = true;
        return;
      case "moon":
        pop();
        this.lift(c.a!);
        return this.toHand(c.a!);
      case "harbour":
        if (t.x < 0) {
          t.x = c.a!;
          return;
        }
        t.n--;
        p.lostSupporters--;
        this.mapSupporters[t.x][seat]++;
        return;
      case "cove":
        pop();
        this.takeRoad(c.a!);
        remove(p.hand, c.b!);
        this.stack.push({ t: "road", bids: false });
        return this.acquire(seat, c.a!, c.b!, true);
      case "bank":
        pop();
        if (c.kind !== "card") p.inf++;
        if (c.kind !== "inf") {
          remove(p.discard, c.a!);
          this.toHand(c.a!);
        }
        return;
      case "embassy":
        return this.govern(c.a!, c.b!);
      case "highCourt": {
        pop();
        const from = this.councils.findIndex((x) => x.some((e) => e.card === t.n));
        const [e] = this.councils[from].splice(
          this.councils[from].findIndex((x) => x.card === t.n),
          1,
        );
        this.councils[c.a!].push(e);
        return;
      }
      case "bringer":
        pop();
        this.bringer[c.a!][seat]++;
        return;
      case "tooth": {
        pop();
        remove(this.lost, c.a!);
        this.burned.push(c.a!);
        this.findSlot(t.n)!.s.tooth = c.a!;
        return;
      }
      case "ploy":
        pop();
        if (c.kind === "inf") p.inf++;
        else this.gainLore(seat, 1);
        return;
      case "queen":
        t.n--;
        t.x |= 1 << c.b!;
        return this.govern(c.a!, c.b!);
    }
    throw new Error(`no pick ${t.what} ${c.kind}`);
  }
}

/** The six orders the Clash Markers can set. */
export const PERMS = [
  [0, 1, 2],
  [0, 2, 1],
  [1, 0, 2],
  [1, 2, 0],
  [2, 0, 1],
  [2, 1, 0],
];
