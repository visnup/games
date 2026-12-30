import { mulberry32, shuffle } from "kit/rng.ts";
import { type Artifact, ARTIFACTS, CREED, type Side, type Trove, VAULTS_LEADERS, WEAPON_CARTEL, ZEALOTS } from "./artifacts.ts";
import type { CampaignChoice, CampaignTask } from "./campaign.ts";
import { ACTIONS, type Action, AMBITIONS, type Ambition, type Card, declarable, deck, label, MANDATE, type Suit, SUITS } from "./cards.ts";
import { COURT, type Court } from "./court.ts";
import type { Rule, Sitting } from "./cards/rule.ts";
import { RULES } from "./cards/rules.ts";
import { FEATURES } from "./features.ts";
import { POLITICS } from "./politics.ts";
import { VAULTS_COURT } from "./vaults.ts";
import { LEADERS, LORE, type Placement } from "./leaders.ts";
import { adjacency, cluster, isGate, name, RESOURCES, type Resource, type Setup, setups, SLOTS, SYSTEMS, TYPE, VOID } from "./map.ts";

export { mulberry32, shuffle };

/** Raid cost of each resource slot on a player board, left to right, then Ancient Holdings' slot. */
export const RAID = [3, 1, 1, 2, 1, 3, 4];
/** Starting pieces without a leader: A, B and C on the setup card. */
const PLACE: Placement[] = [
  { ships: 3, building: "city" },
  { ships: 3, building: "starport" },
  { ships: 2, building: null },
];
/** Tactical and Charismatic: on a Copy or Pivot, the action a leader may take before or after the main one. */
const ATTUNED: Record<string, Resource> = { LEAD02: "psionic", LEAD03: "fuel", LEAD15: "weapon" };
const PAIRS: Record<string, [Action, Action]> = { LEAD06: ["move", "battle"], LEAD07: ["influence", "secure"] };
/** The seven actions of the rulebook, the Flagship's Build, and moving Blight or Witnesses. Only a pip or a resource also pays for the new actions (rule 8.2). */
export const standard = (c: Choice) => ["tax", "build", "repair", "move", "battle", "influence", "secure", "upgrade", "drift", "witness"].includes(c.kind);
const copyOrPivot = (mode: Turn["mode"]) => mode === "copy" || mode === "pivot";
/** Just and Violent: the ambition a leader scores second place for, at best. */
const JUST: Partial<Record<Ambition, string>> = { tyrant: "LEAD01", empath: "LEAD06", tycoon: "LEAD09" };
/** Lore whose Prelude discards it to clear these Outrage. */
export const CLEARS: Record<string, Resource[]> = { L19: ["psionic"], L21: ["relic"], L23: ["weapon"], L25: ["weapon"], L28: ["material", "fuel"] };
/** Pretentious, Rigid and Pompous: the leader who discards a resource to play a card this way. */
const TITHES: Record<Mode, string> = { copy: "LEAD18", pivot: "LEAD21", surpass: "LEAD22" };
/** The artifacts that make a Rival who declares these use the lowest marker. */
const HUMBLES: Record<string, Ambition[]> = { KA05: ["keeper"], KA06: ["empath"], KA11: ["warlord", "tyrant"] };
/** The keys that steal artifact `id`. */
export const keysOf = (id: string) => (id === "KA12" ? 1 : 3);
/** Steal slots from here on are the Material and Fuel in Captives (Evergreen Vaults). */
export const CRATES = 7;
const LORE_ID = /^L\d/;
/** Assault faces that differ, for Seeker Torpedoes' rerolls. */
const ASSAULT = [0, 1, 2, 4, 5];
/** Open slots by how many open, the most costly to raid first. */
const ARRANGE: Record<number, number[]> = { 2: [0, 1], 3: [0, 1, 2], 4: [0, 3, 1, 2], 6: [0, 5, 3, 1, 2, 4] };
/** Power to win, by player count. */
export const TARGET: Record<number, number> = { 2: 33, 3: 30, 4: 27, 5: 27 };
/** Each ambition marker's first and second place Power, then the same flipped. */
export const MARKERS = [
  [5, 3, 9, 4],
  [3, 2, 6, 3],
  [2, 0, 4, 2],
];
/** A 5-player game's markers: first, second and third place, then the same flipped. */
const MARKERS5 = [
  [6, 4, 2, 10, 5, 3],
  [4, 2, 1, 7, 4, 2],
  [3, 1, 0, 5, 2, 1],
];
/** Dice faces, from arcs-ttpg's dice templates. */
export type Face = { self: number; intercept: number; hit: number; building: number; key: number };
export const face = (s: string): Face => {
  const f = { self: 0, intercept: 0, hit: 0, building: 0, key: 0 };
  for (const w of s.split(" ")) if (w) f[w as keyof Face]++;
  return f;
};
export const DICE = {
  assault: ["intercept hit", "self hit hit", "self hit", "self hit", "hit hit", ""].map(face),
  skirmish: ["hit", "hit", "hit", "", "", ""].map(face),
  raid: ["intercept key key", "self key", "self building", "self building", "building key", "intercept"].map(face),
};

/** Kinds of piece in a Trophies box. */
export const SHIP = 0;
export const CITY = 1;
export const STARPORT = 2;
/** A building's kind of piece. */
export const PIECE = { city: CITY, starport: STARPORT } as const;
export const AGENT = 3;
/** Their names, by index. */
export const TROPHIES = ["ship", "city", "starport", "agent"] as const;

const DISCARDS = new Map<string, boolean>();
/** Whether a Guild card's Prelude discards it. */
export const discards = (c: Court) => DISCARDS.get(c.id) ?? (DISCARDS.set(c.id, /Prelude:\**\s*(Before any other actions, )?you may discard this/i.test(c.text)), DISCARDS.get(c.id)!);
/** Guild cards by id, grouped by what they do. */
export const LOYAL: Record<string, Resource> = { BC01: "material", BC07: "fuel", BC15: "weapon", BC19: "psionic", BC21: "relic" };
const UNIONS: Record<string, Suit> = { BC04: "administration", BC05: "construction", BC10: "mobilization", BC11: "aggression" };
export const CARTELS: Record<string, Resource> = { BC03: "material", BC06: "fuel", KC32: "weapon" };
const INTERESTS: Record<string, Resource> = { BC02: "material", BC09: "fuel" };
/** "Prelude: You may discard this to place 3 ships in a system you control." */
const MUSTER = ["BC12", "BC13", "BC14", "BC15", "KC11", "KC12", "KC13", "KC14", "KC15"];
/** The second Court deck's Guild cards, grouped by what they do. */
const SMUGGLERS: Record<string, Resource> = { KC01: "material", KC06: "fuel" };
const SPECULATORS: Record<string, Resource> = { KC02: "material", KC07: "fuel" };
const AUDITORS: Record<string, Resource> = { KC17: "psionic", KC25: "relic" };
/** "When this card is stolen, shuffle it into the Court deck." */
const SLIPPERY = ["KC01", "KC06", "KC11"];
/** "Discard this if you declare" this ambition. */
const SHUNS: Record<string, Ambition> = { KC02: "tycoon", KC07: "tycoon", KC16: "tyrant", KC19: "warlord", KC22: "empath", KC24: "empath" };
/** The Vox that let any card number declare an ambition while they're in the Court. */

type Building = { owner: number; kind: "city" | "starport"; damaged: boolean };

export type Player = {
  seat: number;
  power: number;
  hand: Card[];
  /** The 6 resource slots; only `open(p)` of them can hold one. Ancient Holdings adds a seventh. */
  slots: (Resource | null)[];
  /** Resources taken beyond what the open slots hold, until the player discards. */
  extra: Resource[];
  /** Cities still on the player board, of 5. */
  cities: number;
  starports: number;
  ships: number;
  agents: number;
  guild: Court[];
  outrage: Resource[];
  /** Outrage slots holding a placeholder, each waiting for an agent to enter the supply. */
  owed: number;
  /** Captives held, by their owner's seat. */
  captives: number[];
  /** Trophies held, by owner's seat, then SHIP, CITY, STARPORT, AGENT. */
  trophies: number[][];
  /** Leaders & Lore: the leader card's id, and the lore cards' ids. */
  leader: string | null;
  lore: string[];
};

type Mode = "surpass" | "copy" | "pivot";
export type Target =
  | "fresh"
  | "damaged"
  | "city"
  | "starport"
  | "damaged city"
  | "damaged starport"
  | "imperial"
  | "damaged imperial"
  | "judged"
  | "damaged judged"
  | `flagship ${number}`
  | `judged flagship ${number}`
  | "bunker"
  | "banner"
  | "cadre";

/** Every choice a player makes, one decision at a time. */
export type Choice =
  | { kind: "lead"; card: Card; declare: Ambition | null }
  | { kind: "pass" }
  | { kind: "play"; card: Card; mode: Mode }
  | { kind: "seize"; card: Card | null; /** Crafty: the card stays in hand. */ reveal?: true }
  | { kind: "mulligan"; redraw: boolean }
  | { kind: "tax"; system: number; slot: number; as?: Resource; loyal?: true }
  | { kind: "build"; system: number; piece: "city" | "starport" | "ship"; summon?: true; cloud?: true; slot?: number; flagship?: true; judged?: true; /** Ruthless: the slot of the starport that built. */ yard?: number }
  | { kind: "repair"; system: number; piece: "ship" | "city" | "starport" | "imperial" | "judged" | "free city" | "free starport" | "blight" | "bunker" | "banner" | "cadre" }
  | {
      kind: "move";
      from: number;
      to: number;
      fresh: number;
      damaged: number;
      imperial?: [fresh: number, damaged: number];
      judged?: [fresh: number, damaged: number, flagship?: true];
      flagship?: true;
      /** The Gate Wraith's, where a Catapult would place a Passage. */ plain?: true;
    }
  | { kind: "battle"; system: number; defender: number; assault: number; skirmish: number; raid: number; imperial?: true; escort?: [fresh: number, damaged: number]; judged?: true; cadre?: true }
  | { kind: "influence"; card: number }
  // `instead`: Pragmatic Politics' other card, by index, or -1 for the top of the Court deck, which `card` can be too
  | { kind: "secure"; card: number; instead?: number }
  | { kind: "spend"; slot: number; as: Resource; /** With no effect. */ empty?: true; /** Corrupt Politics: the Court card it secures. */ card?: number }
  | { kind: "done" }
  | { kind: "stop" }
  | { kind: "hit"; target: Target; /** A Vault, beside the defender's own pieces. */ vault?: true; /** Which building, when an earlier one like it was offered. */ slot?: number }
  | { kind: "steal"; from: number; slot: number }
  | { kind: "take"; from: number; card: number }
  | { kind: "discard"; resource: Resource; slot?: number }
  | { kind: "arrange"; slots: (Resource | null)[]; golems?: number[] }
  | { kind: "ransack"; card: number; instead?: number }
  | { kind: "gate"; system: number }
  // Guild cards
  | { kind: "prelude"; card: string; system?: number; target?: number; slot?: number; count?: number; fuel?: number; empty?: true; clear?: true; ambition?: Ambition }
  | { kind: "unearth"; system: number; slot: number }
  | { kind: "manufacture" }
  | { kind: "synthesize" }
  | { kind: "pressgang" }
  | { kind: "execute" }
  | { kind: "captive"; owner: number; resource: Resource | null; /** Material or Fuel in place of an agent. */ crate?: Resource; /** A ship in place of an agent. */ ship?: true }
  | { kind: "abduct"; card: number }
  /** `from` and `pay` are the card slots the two resources come from, when they aren't on a board. */
  | { kind: "trade"; system: number; slot: number; give: Resource; as?: Resource; from?: number; pay?: number }
  | { kind: "reroll"; hits: number; blanks: number }
  | { kind: "declare"; ambition: Ambition }
  | { kind: "look"; of: number }
  | { kind: "swap"; seat: number; give: Card; take: Card }
  | { kind: "toss"; card: Card }
  // Vox cards
  | { kind: "cluster"; cluster: number }
  | { kind: "land"; system: number }
  | { kind: "outrage"; resource: Resource }
  | { kind: "liberate"; system: number; slot: number }
  | { kind: "initiative" }
  // The second Court deck: a card's own action, or its power when something happens
  | {
      kind: "use";
      card: string;
      system?: number;
      slot?: number;
      target?: number;
      ambition?: Ambition;
      to?: number;
      fresh?: number;
      damaged?: number;
      resource?: Resource;
      scrap?: true;
      instead?: number;
      count?: number;
      fuel?: number;
      slots?: number[];
    }
  | { kind: "fetch"; card: string }
  // Artifacts and their leaders
  | { kind: "gather" }
  | { kind: "slip"; card: Card }
  | { kind: "inquire"; of: number; suit?: Suit; number?: number }
  | { kind: "pilfer"; from: number; artifact: string }
  | { kind: "keep"; resource: Resource }
  | { kind: "prophesy"; ambition: Ambition }
  | { kind: "repatriate"; from: number; owner: number; /** The Trophy's kind of piece, or a Captive. */ piece?: number; /** Material or Fuel in Captives. */ crate?: Resource }
  | { kind: "creed"; side: Side }
  | { kind: "stoke"; resource: Resource }
  // Reach Politics
  | { kind: "shift"; from: number; to: number }
  | { kind: "trophies"; owner: number; count: number }
  | { kind: "hear"; of: number }
  | { kind: "bribe"; slot: number }
  // Leaders & Lore
  | { kind: "draft"; card: string }
  | { kind: "first"; action: Action }
  | { kind: "gain"; resource: Resource }
  | { kind: "give"; card: number; to: number }
  | { kind: "nurture"; system: number; slot: number; as?: Resource }
  | { kind: "prune"; system: number; slot: number }
  | { kind: "rifles"; system: number; target: number; defender: number; /** Fewer dice than its ships allow. */ dice?: number }
  | { kind: "torpedo"; dice: number[]; raid?: true }
  | { kind: "recast"; card: string }
  | { kind: "mythic"; resource: Resource; cartel?: true; slot?: number }
  | { kind: "guide"; from: number; to: number; owner?: number; fresh?: number; damaged?: number; flagship?: true }
  | { kind: "martyr"; system: number; owner?: number; damaged?: true }
  | { kind: "annex"; system: number; slot: number }
  | { kind: "charm"; give: Resource; gain: Resource; slot?: number }
  | CampaignChoice;

/** Sprinter Drives: where fresh Loyal ships just moved to, and how many. */
type Moved = [system: number, fresh: number][];

/** The choice of kind `K`. */
export type Of<K extends Choice["kind"]> = Extract<Choice, { kind: K }>;
export type Decision = { seat: number; options: Choice[] };

export interface Policy {
  /** Picks one of `d.options` by index. Only called with two or more. */
  choose(game: Game, d: Decision): number;
}

export const randomPolicy: Policy = { choose: (g, d) => Math.floor(g.rng() * d.options.length) };

/** Work still to do, innermost last. Each either asks its seat for a choice or runs on its own. */
/** Takes the one item that passes `which` out of `pile`, in a list as `splice` gives it. */
export function pull<T>(pile: T[], which: (x: T) => unknown) {
  const i = pile.findIndex(which);
  if (i < 0) throw new Error("pull: nothing to take");
  return pile.splice(i, 1);
}
export type Task = { /** The card or leader whose words opened this. */ cause?: string } & (
  | CampaignTask
  | { t: "chapter" }
  | { t: "mulligan"; seat: number }
  | { t: "lead" }
  | { t: "follow"; seat: number }
  | { t: "seize"; seat: number }
  | { t: "turn"; seat: number; card: Card; suit: Suit; pips: number; mode: Turn["mode"]; secured?: string[] }
  | { t: "act"; seat: number }
  | {
      t: "free";
      seat: number;
      allowed: readonly Action[];
      paired?: boolean;
      /** A spent resource's action, which is optional (9.1). */ may?: true;
      /** Only the standard actions, when no pip or resource pays (rule 8.2). */ bare?: true;
    }
  | {
      t: "catapult";
      seat: number;
      at: number;
      fresh: number;
      damaged: number;
      hops: number;
      sprint: Moved | null;
      imperial?: [fresh: number, damaged: number];
      judged?: [fresh: number, damaged: number, flagship?: true];
      flagship?: boolean;
    }
  | { t: "sprint"; seat: number; moved: Moved }
  | { t: "extra"; seat: number; allowed: readonly Action[]; bare?: true; /** Efficient: the action to repeat. */ like?: Choice }
  | { t: "draft"; seat: number }
  | { t: "setup" }
  | { t: "railgun"; c: Of<"battle"> }
  | { t: "torpedo"; seat: number; max: number; raid?: true; vision?: true }
  | { t: "vision"; assault?: number[]; skirmish?: [hits: number, blanks: number]; raid?: number[] }
  | { t: "learned"; seat: number; cards: string[]; keep: number }
  | { t: "ruthless"; seat: number; c: Of<"tax"> | Of<"nurture"> | Of<"build"> }
  /** Ruthless' action again, once the hit's Outrage and ransack are done. `of` is the destroyed Rival city's owner, whom a tax captures from. */
  | { t: "retake"; seat: number; c: Of<"tax"> | Of<"nurture"> | Of<"build">; of?: number }
  | { t: "mythic"; seat: number; system: number }
  | { t: "resilient"; seat: number }
  | { t: "sensors"; seat: number; system: number; done: number[] }
  | { t: "volley" }
  | { t: "guide"; seat: number; from: number; to: number; owner: number; loyal?: number }
  | { t: "charm"; seat: number; n: number }
  | { t: "drones" }
  | { t: "beloved"; seat: number; trophies: number }
  | { t: "gain"; seat: number; /** Must gain one of these. */ of?: Resource[] }
  | { t: "bold"; seat: number; done: number[] }
  /** `spared`: Secret Order kept the zero marker off, unless it's the card given. */
  | { t: "give"; seat: number; spared?: true }
  | { t: "reroll"; seat: number; max: number; hits: number; blanks: number; vision?: true }
  | { t: "rolled" }
  /** The attacker orders the cards that reroll this roll (22.1.2). `hits` and `blanks` are the skirmish dice. */
  | { t: "recasts"; seat: number; cards: string[]; hits: number; blanks: number; raid: number }
  | { t: "hits"; on: "attacker" | "ships" | "buildings"; n: number; /** From self-hits, which harm nobody. */ self?: true }
  | { t: "intercept"; rolled: boolean }
  | { t: "outrage" }
  | { t: "fought" }
  | { t: "raid"; keys: number }
  | { t: "overflow"; seat: number }
  | { t: "arrange"; seat: number }
  | { t: "ransack"; seat: number; victim: number }
  | { t: "refill"; i: number; /** Agents left for the new card, by owner. */ agents?: number[] }
  | { t: "eliminated"; seat: number }
  | {
      t: "rob";
      seat: number;
      what: Resource | "any" | "guild";
      n: number;
      optional: boolean;
      /** Guild cards of `what`'s suit too. */ cards?: true;
      /** An Interest's steals are one steal: whose Keeper's Trust held when it began. */ spared?: number[];
    }
  // The second Court deck
  | {
      t: "when";
      seat: number;
      on: "seize" | "pass" | "play" | "declare" | "battle" | "tax";
      done: string[];
      system?: number;
      slot?: number;
      lead?: true;
      /** The marker placed, by index. */ marker?: number;
      /** Declaring: the Guild cards held then. */ held?: string[];
    }
  | { t: "again"; seat: number; system: number; slot: number; types: Resource[] }
  | { t: "spare"; seat: number; resource: Resource; victim: number | null }
  | { t: "muster"; seat: number; from: number }
  | { t: "hoard"; seat: number }
  | { t: "propaganda"; seat: number; /** Violent Rhetoric searches the Court deck by choice. */ search?: true }
  | { t: "riots"; seat: number; left: [system: number, slot: number][] | null }
  | { t: "strikes"; seat: number; done: number[] }
  | { t: "tally"; a: Ambition; asked?: true }
  | { t: "scoring"; seat: number; a: Ambition }
  /** `spent`: the player whose Voice of Triumph goes after it. */
  | { t: "clean"; a: Ambition; spent?: number }
  // Reach Politics
  | { t: "secured"; seat: number; card: Court; ransacked: boolean }
  | { t: "trophies"; seat: number; owner: number; n: number }
  | { t: "asking"; seat: number; suit: Resource; of: number[]; agents: number[] }
  | { t: "bribe"; seat: number; by: number; suit: Resource; n: number }
  | { t: "upheaval" }
  | { t: "connected"; seat: number }
  // Artifacts and their leaders
  | { t: "heir"; seat: number }
  | { t: "reveal" }
  | { t: "archives"; seat: number }
  | { t: "gathering"; seat: number }
  | { t: "prophesy"; seat: number }
  | { t: "prophecy"; seat: number; a: Ambition }
  | { t: "placing"; seat: number; a: Ambition }
  | { t: "lobby"; seat: number; n: number }
  | { t: "reap"; seat: number; r: Resource; n: number }
  | { t: "repatriate"; seat: number; from: number; n: number }
  | { t: "keep"; seat: number }
  | { t: "herald"; seat: number }
  | { t: "heralded"; seat: number; scored: Ambition[] }
  | { t: "tithe"; seat: number }
  | { t: "disarm"; seat: number }
  | { t: "inquire"; seat: number }
  | { t: "yield"; seat: number; to: number; suit?: Suit; number?: number }
  | { t: "return"; seat: number; to: number }
  | { t: "peek"; seat: number; of: number }
  | { t: "wrap" }
  | { t: "creed"; seat: number }
  | { t: "stoke"; seat: number }
  | { t: "captives"; seat: number; as: "pressgang" | "execute" }
  | { t: "declare"; seat: number; ambitions: readonly Ambition[]; must?: true; /** With the marker from a stolen Emperor's Crown. */ crown?: true }
  | { t: "farseers"; seat: number; of?: number; /** Before a leader's ability on the same declaration, which the player may use first. */ early?: true }
  | { t: "toss"; seat: number; k: number; tossed: number }
  | { t: "uprising"; seat: number }
  /** `built`: starports build the ships. */
  | { t: "landing"; seat: number; systems: number[]; built?: true }
  | { t: "spreads"; seat: number }
  | { t: "song"; seat: number }
  | { t: "unearthed"; seat: number; system: number; slot: number; hit: boolean }
  | { t: "initiative"; seat: number }
  | { t: "struggle" }
  | { t: "endRound" }
  | { t: "endChapter" }
);

export type Turn = {
  seat: number;
  suit: Suit;
  pips: number;
  /** "event" is the campaign's Event card, which acts like the lead card. */
  mode: Mode | "lead" | "event";
  prelude: boolean;
  weapon: boolean;
  taxed: string[];
  built: number[];
  spent: Resource[];
  /** Prelude actions taken so far, for Lattice Spies. */
  preludes: number;
  /** Court cards secured in this Prelude, whose Prelude actions wait. */
  secured: string[];
  /** Whether a Copy paid a Liaison. */
  liaised?: true;
  /** How many Relic Fences they used. */
  fenced: number;
  /** Tool-Priests' Summon, once per turn. */
  summoned: boolean;
  /** Ruthless, once per turn. */
  ruthless?: true;
  /** Pillager Gang, once per turn. */
  pillaged?: true;
  /** Efficient, once per Copy. */
  doubled?: true;
  /** The last action, if it moved only the player's own ships. */
  went?: Of<"move">;
  /** Whose Slipstream Drives it used, in order. */
  drives?: number[];
  /** The resources held at the last Tycoon's Charm, which waits until they change. Bots that declined it played it forever. */
  charmed?: string;
  /** The Machine has had its action before this turn's. */
  ready?: true;
};
/** An ambition box: the five ambitions, and the campaign's Edenguard and Blightkin beside Tycoon and Empath. */
export type Box = Ambition | "edenguard" | "blightkin";
type Marker = { first: number; second: number; third: number; flipped: boolean; box: Box | null; /** The artifact that holds it, once used. */ on?: string };
/**
 * A battle under way. `razed` holds each destroyed city's types, to Provoke Outrage of. `fresh` is
 * whether every attacking ship was fresh at the start, `assaults` how many assault dice were rolled,
 * and `assault` each assault face's count, for Seeker Torpedoes. `ships` is how many attacking ships
 * survived the hits, which may raid.
 * In the campaign, `imperial` is whether Imperial ships attack too, `judged` whether the Judge's do,
 * and `guard` whether Imperial ships defend.
 */
export type Battle = {
  attacker: number;
  defender: number;
  system: number;
  roll: Face;
  razed: Resource[][];
  fresh: boolean;
  assaults: number;
  assault: number[] | null;
  /** Each raid face's count, for Tricky and Empath's Vision. */
  raided?: number[] | null;
  ships?: number;
  /** Guild cards ransacked in this battle. */
  kept?: string[];
  /** Guild cards the attacker stole in this battle, for Elite Pilots. */
  stolen?: string[];
  /** The system's pieces when the dice landed, for the site to show the hits against. */
  rolled?: { fresh: number[]; damaged: number[]; buildings: (Building | null)[]; /** The hits an intercept lands. */ intercept: number };
  imperial?: boolean;
  /** Rogue Admirals: the fresh and damaged Imperial ships still attacking, when the rest defend. */
  escort?: [fresh: number, damaged: number];
  judged?: boolean;
  /** The Radical's Strike: a Cadre attacks alone. */
  cadre?: boolean;
  guard?: boolean;
  /** The Free States defend with only a Cadre, which is no Free building. */
  lone?: true;
  /** Guild Revanchism: by index in `razed`, whether a Cadre was there when the city fell. */
  beside?: boolean[];
  /** Scrappy: whether anyone took a hit. */
  struck?: true;
  /** Pirate Fleet allowed the raid dice, so they take only resources. */
  fleet?: boolean;
  /** Feudal Law: the Outrage the attacker Provokes. */
  feud?: Resource[];
  /** Rumors of the Haven: whether the attacker has had their agent. */
  rumored?: true;
};

const MAX_STEPS = 100_000;

/** Steps that deal out what an Act or game starts with, which needs no log. */
const SETUP = new Set<string>(["fill", "fateSetup"]);
type Holdings = ReturnType<Game["holdings"]>;
const sum = (xs: number[]) => xs.reduce((x, k) => x + (k ?? 0), 0);
const tally = (xs: string[]) => xs.reduce((m, x) => m.set(x, (m.get(x) ?? 0) + 1), new Map<string, number>());
/** The log lines for what changed between `a` and `b`. Seat `free` is the Free States. */
function changes(a: Holdings, b: Holdings, free: number): string[] {
  const out: string[] = [];
  b.players.forEach((q, seat) => {
    const p = a.players[seat];
    const lines: Record<string, string[]> = { loses: [], gains: [] };
    const add = (d: number, what: string) => d && lines[d < 0 ? "loses" : "gains"].push(what);
    add(q.power - p.power, `${Math.abs(q.power - p.power)} Power`);
    for (const key of ["resources", "cards"] as const) {
      const [was, now] = [tally(p[key]), tally(q[key])];
      for (const x of new Set([...was.keys(), ...now.keys()])) {
        const d = (now.get(x) ?? 0) - (was.get(x) ?? 0);
        add(d, key === "cards" ? x : `${Math.abs(d)} ${x}`);
      }
    }
    for (const [key, one, many] of [
      ["trophies", "Trophy", "Trophies"],
      ["captives", "Captive", "Captives"],
    ] as const) {
      const k = Math.abs(q[key] - p[key]);
      add(q[key] - p[key], `${k} ${k > 1 ? many : one}`);
    }
    for (const [verb, what] of Object.entries(lines)) if (what.length) out.push(`${seat} ${verb} ${what.join(", ")}`);
  });
  b.favors.forEach((from, to) => from.forEach((k, giver) => k > a.favors[to][giver] && out.push(`${giver} gives ${to} ${k - a.favors[to][giver] > 1 ? `${k - a.favors[to][giver]} Favors` : "a Favor"}`)));
  b.buildings.forEach((now, s) => {
    const [was, is] = [a.buildings[s], now].map((bs) => bs.filter((x) => x !== null));
    for (const kind of ["city", "starport"] as const) {
      const count = (bs: Building[], owner: number, damaged?: true) => bs.filter((x) => x.kind === kind && x.owner === owner && (!damaged || x.damaged)).length;
      let freed = count(is, free) - count(was, free);
      for (const owner of new Set([...was, ...is].map((x) => x.owner))) {
        const [d, hurt] = [count(is, owner) - count(was, owner), count(is, owner, true) - count(was, owner, true)];
        if (owner === free) continue;
        if (d < 0) out.push(freed-- > 0 ? `${owner}'s ${kind} at ${name(s)} is freed` : `${owner} loses a ${kind} at ${name(s)}`);
        else if (d > 0) out.push(`${owner} gains a ${kind} at ${name(s)}`);
        else if (hurt) out.push(`${owner}'s ${kind} at ${name(s)} is ${hurt > 0 ? "damaged" : "repaired"}`);
      }
    }
  });
  for (let owner = 0; owner < b.fresh[0].length; owner++) {
    const at: Record<string, string[]> = {};
    b.fresh.forEach((x, s) => {
      const hurt = b.damaged[s][owner] - (a.damaged[s]?.[owner] ?? 0);
      const d = x[owner] - (a.fresh[s]?.[owner] ?? 0) + hurt;
      if (d || hurt) (at[d < 0 ? "loses ships" : d > 0 ? "gains ships" : hurt > 0 ? "has ships damaged" : "has ships repaired"] ??= []).push(`${Math.abs(d || hurt)} at ${name(s)}`);
    });
    for (const [verb, where] of Object.entries(at)) out.push(`${owner} ${verb}: ${where.join(", ")}`);
  }
  return out;
}

/** Whether a constructor runs for `clone`, which needs only the class fields. */
export let copying = false;

export class Game {
  n!: number;
  rng!: () => number;
  policies!: Policy[];
  log?: (line: string) => void;

  setup!: Setup;
  adj!: number[][];
  blocked!: boolean[];
  /** Ships on each system by seat, fresh and damaged. */
  fresh!: number[][];
  damaged!: number[][];
  buildings!: (Building | null)[][];
  players!: Player[];
  supply!: Record<Resource, number>;
  /** 2 players: the out-of-play planets' resources on the ambition boxes, counted as a third player. */
  neutral: Record<Ambition, number> | null = null;
  court: { card: Court; agents: number[] }[] = [];
  /** The Court deck, top first. */
  courtDeck!: Court[];
  courtDiscard: Court[] = [];
  markers!: Marker[];
  /** Leaders & Lore: the face-up rows still to draft from, null without them. */
  leaders: string[] | null = null;
  lore: string[] = [];
  /** Leaders & Lore: how many lore cards each player drafts. */
  lores = 1;
  /** Mythic: the resource placed over each planet's icon, null until the Shaper places one. */
  mythic: (Resource | null)[] | null = null;

  chapter = 1;
  /** The chapter's round, from 1 at its first lead. */
  round = 0;
  initiative!: number;
  lead: Card | null = null;
  /** The lead card's number, 0 once the zero marker covers it. */
  leadNumber = 0;
  /** Whether anyone declared an ambition this round. */
  declared = false;
  seized: number | null = null;
  /** The highest surpass this round, as [seat, number]. */
  surpass: [number, number] | null = null;
  passes = 0;
  /** The action discard pile, bottom first. With split piles, only the cards discarded face down. */
  discard: Card[] = [];
  /** Split Discard Piles: the action cards discarded face up, in a pile of their own. */
  split = false;
  /** Whether starting resources stay in the slots setup puts them in. */
  fixed = true;
  /** Whether cards of the second Court deck, `VAULTS_COURT`, are in play: it's the deck, or Reach Politics mixed some in. */
  vaults = false;
  /**
   * The Reach Feature: its card's id in `FEATURES`, the Storm's gate, which way the Current runs (1
   * for clockwise), Lost Vaults' row of artifacts, or the planets the Void covers and each player's
   * ships on its card. A Vault is a city whose owner is `n`.
   */
  feature: { id: string; gate?: number; way?: 1 | -1; row?: string[]; covered?: number[]; lost?: number[] } | null = null;
  /** The Reach Politics card's id in `POLITICS`. */
  politics: string | null = null;
  /** Court cards Reach Politics scrapped facedown. */
  dropouts: Court[] | null = null;
  /** Pragmatic Politics: the last card revealed on top of the Court deck, or "" when a shuffle hides it. */
  shown: string | null = null;
  /** Supplicants placed by the lead card this round, which nobody can Surpass. */
  truce: Court | null = null;
  /** The new leaders and artifacts' state, null without them. */
  trove: Trove | null = null;
  faceup: Card[] = [];
  /** Action cards played face up this chapter, which every player has seen. */
  seen: Card[] = [];
  /** Action cards played this round, including seizing cards, which are face down. */
  played: { seat: number; card: Card; up: boolean }[] = [];
  /** Unions placed next to `played[target]` this round. */
  unions: { seat: number; card: Court; target: number }[] = [];
  turn: Turn | null = null;
  battle: Battle | null = null;
  stack: Task[] = [];
  over = false;
  winner: number | null = null;
  steps = 0;
  /** Outrage placeholders across all players. */
  owing = 0;

  constructor({
    players,
    rng,
    policies = randomPolicy,
    first,
    setup,
    leaders = false,
    lores = 1,
    split = false,
    fixed = true,
    vaults = false,
    artifacts = false,
    politics,
    feature,
    log,
  }: {
    players: number;
    rng: () => number;
    policies?: Policy | Policy[];
    first?: number;
    setup?: Setup;
    /** Play with Leaders & Lore, drafting them in setup. */
    leaders?: boolean;
    /** How many lore cards each player drafts. The rules' Extra Lore is 2. */
    lores?: number;
    /** Split Discard Piles: action cards played face up go to a face-up pile. */
    split?: boolean;
    /** False for a Leaders & Lore game saved while its players could still arrange their starting resources. */
    fixed?: boolean;
    /** Play with the second Court deck, `VAULTS_COURT`. */
    vaults?: boolean;
    /** With `leaders`: 2 leaders and an artifact each to pick from, the new leaders among them, then Search the Archives. */
    artifacts?: boolean;
    /** Play with a Reach Politics card: its id in `POLITICS`, or "random". */
    politics?: string;
    /** Play with a Reach Feature card: its id in `FEATURES`, or "random". */
    feature?: string;
    log?: (line: string) => void;
  }) {
    if (copying) return;
    this.split = split;
    this.fixed = fixed;
    this.vaults = vaults || !!politics;
    this.n = players;
    this.rng = rng;
    this.log = log;
    this.policies = Array.isArray(policies) ? policies : Array.from({ length: players }, () => policies);
    this.setup = setup ?? setups(players)[Math.floor(rng() * setups(players).length)];
    this.initiative = first ?? Math.floor(rng() * players);
    this.adj = adjacency(this.setup.blocked);
    this.blocked = Array.from({ length: SYSTEMS }, (_, s) => this.setup.blocked.includes(cluster(s)));
    this.fresh = Array.from({ length: SYSTEMS }, () => Array(players).fill(0));
    this.damaged = Array.from({ length: SYSTEMS }, () => Array(players).fill(0));
    this.buildings = SLOTS.map((k) => Array(k).fill(null));
    this.supply = Object.fromEntries(RESOURCES.map((r) => [r, 5])) as Record<Resource, number>;
    this.markers =
      players === 5 ? MARKERS5.map(([first, second, third]) => ({ first, second, third, flipped: false, box: null })) : MARKERS.map(([first, second]) => ({ first, second, third: 0, flipped: false, box: null }));
    this.players = Array.from({ length: players }, (_, seat) => ({
      seat,
      power: 0,
      hand: [],
      slots: Array(6).fill(null),
      extra: [],
      cities: 5,
      starports: 5,
      ships: 15,
      agents: 10,
      guild: [],
      outrage: [],
      owed: 0,
      captives: Array(players).fill(0),
      trophies: Array.from({ length: players }, () => [0, 0, 0, 0]),
      leader: null,
      lore: [],
    }));

    if (players === 2) {
      this.neutral = { tycoon: 0, tyrant: 0, warlord: 0, keeper: 0, empath: 0 };
      for (let s = 0; s < SYSTEMS; s++) {
        const r = TYPE[s];
        if (!this.blocked[s] || !r) continue;
        this.supply[r]--;
        this.neutral[r === "material" || r === "fuel" ? "tycoon" : r === "weapon" ? "warlord" : r === "relic" ? "keeper" : "empath"]++;
      }
    }
    if (feature) {
      const card = feature === "random" ? FEATURES[Math.floor(rng() * FEATURES.length)] : FEATURES.find((x) => x.id === feature);
      if (!card) throw new Error(`no Feature card ${feature}`);
      this.feature = { id: card.id };
      if (card.id === "current") this.feature.way = rng() < 0.5 ? 1 : -1;
      if (card.id === "storm") {
        const gate = 4 * Math.floor(rng() * 6);
        this.feature.gate = this.blocked[gate] ? this.along(gate, 1) : gate;
      }
      if (card.id === "vaults") {
        const taken = this.setup.seats.flat();
        for (let s = 0; s < SYSTEMS; s++) if (SLOTS[s] && !this.blocked[s] && !taken.includes(s)) this.buildings[s][0] = { owner: players, kind: "city", damaged: false };
        for (const row of [...this.fresh, ...this.damaged]) row.push(0);
        for (const p of this.players) p.trophies.push([0, 0, 0, 0]);
        // the players' own artifacts come from the same deck
        const relics = shuffle(ARTIFACTS, rng).map((a) => a.id);
        this.feature.row = relics.slice(0, Math.min(this.buildings.flat().filter(Boolean).length, relics.length - (artifacts ? players : 0)));
        this.trove = { artifacts: [], offers: [], stack: [], peeks: [] };
      }
      if (card.id === "void") {
        const taken = this.setup.seats.flat();
        const free = TYPE.flatMap((r, s) => (r && !this.blocked[s] && !taken.includes(s) ? [s] : []));
        this.feature = { id: card.id, covered: [], lost: Array(players).fill(0) };
        for (const rows of [this.fresh, this.damaged]) rows.push(Array(players).fill(0));
        this.buildings.push([]);
        this.adj.push([]);
        this.engulf(free[Math.floor(rng() * free.length)]);
      }
    }
    const reach = politics === "random" ? POLITICS[Math.floor(rng() * POLITICS.length)] : POLITICS.find((x) => x.id === politics);
    if (politics && !reach) throw new Error(`no Politics card ${politics}`);
    this.politics = reach?.id ?? null;
    if (this.politics === "corrupt") for (const r of RESOURCES) this.supply[r]--;
    if (this.politics === "bloody") for (const p of this.players) p.agents -= 4;
    if (!leaders) this.deploy();
    this.courtDeck = shuffle(vaults ? VAULTS_COURT : COURT, rng);
    if (reach) {
      const added = (vaults ? COURT : VAULTS_COURT).filter((c) => (reach.adds === "vox" ? c.kind === "vox" : c.suit === reach.adds));
      this.dropouts = this.courtDeck.splice(0, added.length);
      this.courtDeck = shuffle([...this.courtDeck, ...added], rng);
    }
    for (let i = 0; i < (players === 2 ? 3 : 4) - +(this.politics === "chaotic"); i++) this.refill(i, false);
    if (this.politics === "pragmatic") this.shown = this.courtDeck[0].id;
    this.stack = [{ t: "chapter" }, ...this.stack.filter((t) => t.t === "gain")];
    if (!leaders) return;
    this.lores = lores;
    const order = this.order();
    if (artifacts) {
      const deal = shuffle([...LEADERS, ...VAULTS_LEADERS, ...ZEALOTS], rng).map((l) => l.id);
      const relics = shuffle(
        ARTIFACTS.filter((a) => !this.feature?.row?.includes(a.id)),
        rng,
      ).map((a) => a.id);
      // 5 players' hands leave only 3 of the action cards
      const spare = Math.min(players - 1, this.cards().length - players * (players === 5 ? 5 : 6));
      this.leaders = [];
      this.trove = {
        artifacts: [],
        offers: this.players.map(({ seat }) => ({ leaders: deal.slice(2 * seat, 2 * seat + 2), artifact: relics[seat], pick: null })),
        stack: shuffle(this.cards(), rng).slice(0, spare),
        peeks: [],
      };
      this.lore = shuffle(LORE, rng)
        .slice(0, players * lores)
        .map((l) => l.id);
      this.stack.push(
        { t: "setup" },
        ...Array.from({ length: lores - 1 }, () => order).flatMap((o) => o.map((seat): Task => ({ t: "draft", seat }))),
        ...order.map((seat): Task => ({ t: "archives", seat })),
        { t: "reveal" },
        ...order.toReversed().map((seat): Task => ({ t: "heir", seat })),
      );
      return;
    }
    this.leaders = shuffle(LEADERS, rng)
      .slice(0, players + 1)
      .map((l) => l.id);
    this.lore = shuffle(LORE, rng)
      .slice(0, players * lores + 1)
      .map((l) => l.id);
    // in reverse turn order, a leader and `lores` lore each, the first pick on top
    this.stack.push({ t: "setup" }, ...Array.from({ length: 1 + lores }, () => order).flatMap((o) => o.map((seat): Task => ({ t: "draft", seat }))));
  }

  /** Each player's starting pieces and resources: their leader's, or the setup card's. */
  deploy() {
    // Corrupt Politics: seats short of a starting resource, in turn order
    const short: number[] = [];
    this.setup.seats.forEach((systems, i) => {
      const seat = (this.initiative + i) % this.n;
      const p = this.players[seat];
      const leader = [...LEADERS, ...VAULTS_LEADERS, ...ZEALOTS].find((l) => l.id === p.leader);
      const place = leader?.place ?? PLACE;
      systems.forEach((s, j) => {
        const { ships, building } = place[Math.min(j, 2)];
        this.place(seat, s, ships);
        if (building) this.found(seat, s, building, false);
      });
      // Decentralized
      if (this.is(p.seat, "LEAD13")) p.cities -= 2;
      for (const r of leader?.resources ?? [TYPE[systems[0]]!, TYPE[systems[1]]!]) {
        if (this.politics === "corrupt" && !this.supply[r]) short.push(seat);
        this.gain(seat, r);
      }
      // Cryptic and Greedy
      for (const r of this.is(p.seat, "LEAD02") ? (["material", "fuel"] as const) : this.is(p.seat, "LEAD16") ? (["material"] as const) : []) {
        p.outrage.push(r);
        p.agents--;
      }
      // Hated
      if (this.is(p.seat, "LEAD10")) {
        p.ships -= 2;
        p.agents -= 3;
      }
    });
    for (const seat of short.reverse()) this.stack.push({ t: "gain", seat });
  }

  /** A copy to play on. Cards, the map and the policies are shared, since nothing changes them. */
  clone(): Game {
    // Object.create and Object.assign leave a Campaign's 156 fields in dictionary mode
    copying = true;
    let g: Game;
    try {
      g = Object.assign(new (this.constructor as new (o: object) => Game)({}), this);
    } finally {
      copying = false;
    }
    g.fresh = this.fresh.map((x) => x.slice());
    g.damaged = this.damaged.map((x) => x.slice());
    g.buildings = this.buildings.map((bs) => bs.map((b) => b && { ...b }));
    g.players = this.players.map((p) => ({
      ...p,
      hand: p.hand.slice(),
      slots: p.slots.slice(),
      extra: p.extra.slice(),
      guild: p.guild.slice(),
      outrage: p.outrage.slice(),
      captives: p.captives.slice(),
      trophies: p.trophies.map((t) => t.slice()),
    }));
    g.supply = { ...this.supply };
    g.neutral = this.neutral && { ...this.neutral };
    g.court = this.court.map(({ card, agents }) => ({ card, agents: agents.slice() }));
    g.courtDeck = this.courtDeck.slice();
    g.courtDiscard = this.courtDiscard.slice();
    g.dropouts = this.dropouts && this.dropouts.slice();
    g.faceup = this.faceup.slice();
    g.markers = this.markers.map((m) => ({ ...m }));
    g.surpass = this.surpass && [...this.surpass];
    g.discard = this.discard.slice();
    g.seen = this.seen.slice();
    g.played = this.played.map((x) => ({ ...x }));
    g.unions = this.unions.map((u) => ({ ...u }));
    g.turn = this.turn && { ...this.turn, taxed: this.turn.taxed.slice(), built: this.turn.built.slice(), spent: this.turn.spent.slice(), secured: this.turn.secured.slice() };
    g.battle = this.battle && {
      ...this.battle,
      roll: { ...this.battle.roll },
      razed: this.battle.razed.slice(),
      kept: this.battle.kept?.slice(),
      stolen: this.battle.stolen?.slice(),
      assault: this.battle.assault && this.battle.assault.slice(),
      raided: this.battle.raided?.slice(),
      beside: this.battle.beside?.slice(),
      ...(this.battle.escort && { escort: [...this.battle.escort] }),
    };
    g.feature = this.feature && { ...this.feature, ...(this.feature.row && { row: this.feature.row.slice() }), ...(this.feature.covered && { covered: this.feature.covered.slice(), lost: this.feature.lost!.slice() }) };
    g.trove = this.trove && {
      artifacts: this.trove.artifacts.map((a) => ({ ...a, resources: a.resources.slice(), tucked: a.tucked.slice(), scored: a.scored.slice() })),
      offers: this.trove.offers.map((o) => ({ ...o })),
      stack: this.trove.stack.slice(),
      peeks: this.trove.peeks.slice(),
      ...(this.trove.creed && { creed: { ...this.trove.creed } }),
      ...(this.trove.seizing && { seizing: { ...this.trove.seizing, stack: this.trove.seizing.stack.slice() } }),
      ...(this.trove.crates && { crates: this.trove.crates.map((x) => x.slice()) }),
      ...(this.trove.profit && { profit: true }),
    };
    // a task's arrays too: tasks shift and bump them in place (Diplomatic Fiasco's rivals, a Summit's proposals)
    g.stack = this.stack.map((t) => {
      const c: Record<string, unknown> = { ...t };
      for (const k in c) if (Array.isArray(c[k])) c[k] = (c[k] as unknown[]).slice();
      return c as Task;
    });
    return g;
  }

  /** The next gate in play from `gate`, clockwise for 1. */
  along(gate: number, way: 1 | -1) {
    let to = gate;
    do to = (to + 4 * way + SYSTEMS) % SYSTEMS;
    while (this.blocked[to]);
    return to;
  }
  /** How many systems a base game's map has: the Void is one more. */
  get systems() {
    return this.feature?.covered ? SYSTEMS + 1 : SYSTEMS;
  }
  /** A Void marker covers planet `s`: its ships and borders become the Void's, and its buildings go home. */
  engulf(s: number) {
    this.feature!.covered!.push(s);
    for (const rows of [this.fresh, this.damaged])
      rows[s].forEach((k, o) => {
        rows[VOID][o] += k;
        rows[s][o] = 0;
      });
    const razed = this.buildings[s];
    this.buildings[s] = Array(SLOTS[s]).fill(null);
    for (const b of razed) if (b) this.restore(b.owner, PIECE[b.kind]);
    this.blocked = this.blocked.slice();
    this.blocked[s] = true;
    const near = this.adj[s];
    this.adj = this.adj.map((a, x) => (x === s ? [] : x === VOID ? [...new Set([...a, ...near])].filter((y) => y !== s && y !== VOID) : a.includes(s) ? [...a.filter((y) => y !== s && y !== VOID), VOID] : a));
  }
  /** Puts `count` of `owner`'s ships destroyed in `s` on the Void's card, if `s` is the Void. */
  sink(s: number, owner: number, count = 1) {
    if (s !== VOID || !this.feature?.lost) return false;
    this.feature.lost[owner] += count;
    return true;
  }
  /** What the Reach Feature does in cleanup. */
  surge() {
    const f = this.feature!;
    if (f.id === "void") {
      const roll = 1 + Math.floor(this.rng() * 6);
      f.lost!.forEach((k, o) => {
        this.fresh[VOID][o] += Math.min(k, roll);
        f.lost![o] -= Math.min(k, roll);
      });
      if (f.covered!.length === 5) return this.log?.(`the Void rolls ${roll}`);
      let s = f.covered![0];
      do s = (s + (roll % 2 ? -1 : 1) + SYSTEMS) % SYSTEMS;
      while (isGate(s) || this.blocked[s]);
      this.log?.(`the Void rolls ${roll} and covers ${name(s)}`);
      return this.engulf(s);
    }
    if (f.id === "current") {
      for (let s = 0; s < SYSTEMS; s++)
        if (!isGate(s))
          this.damaged[s].forEach((k, o) => {
            this.damaged[4 * cluster(s)][o] += k;
            this.damaged[s][o] = 0;
          });
      const gates = this.adj.flatMap((_, s) => (isGate(s) && !this.blocked[s] ? [{ to: this.along(s, f.way!), fresh: this.fresh[s], damaged: this.damaged[s] }] : []));
      for (const { to, fresh, damaged } of gates) [this.fresh[to], this.damaged[to]] = [fresh, damaged];
      this.log?.("the Current moves the ships");
      return;
    }
    if (f.id !== "storm") return;
    const roll = 1 + Math.floor(this.rng() * 6);
    const hits = roll > this.supply.psionic;
    this.log?.(`the Psionic Storm rolls ${roll} against ${this.supply.psionic} psionic and hits ${hits ? "every ship in its cluster" : "nothing"}`);
    if (hits)
      for (let s = f.gate!; s < f.gate! + 4; s++)
        for (const { seat } of this.players) {
          this.restore(seat, SHIP, this.damaged[s][seat]);
          [this.damaged[s][seat], this.fresh[s][seat]] = [this.fresh[s][seat], 0];
        }
    f.gate = this.along(f.gate!, 1);
    for (const p of this.players)
      p.slots.forEach((r, i) => {
        if (r !== "psionic") return;
        p.slots[i] = null;
        this.restock(r);
      });
  }

  /** Building slots uncovered on `p`'s board, which hold the Imperator's starports (Expansionist). */
  uncovered(p: Player) {
    return 5 - (p.leader === "LEAD17" ? p.starports : p.cities);
  }
  /** Resource slots a player can use: 2, then one for each of the first two cities built and two for the third. */
  open(p: Player) {
    const built = this.uncovered(p);
    return 2 + Math.min(built, 2) + (built >= 3 ? 2 : 0);
  }
  /** Open resource slots with nothing in them. */
  empty(p: Player) {
    return p.slots.slice(0, this.open(p)).filter((r) => !r).length + (p.lore.includes("L13") && !p.slots[6] ? 1 : 0);
  }
  /** Power each first place earns on top: +2 with 4 cities built, +5 with all 5. */
  bonus(p: Player) {
    const built = this.uncovered(p);
    return built >= 5 ? 5 : built >= 4 ? 2 : 0;
  }
  /** Repairs `owner`'s ships in `s`. */
  mend(s: number, owner: number) {
    [this.fresh[s][owner], this.damaged[s][owner]] = [this.ships(s, owner), 0];
  }
  /** Damages `k` of `owner`'s fresh ships in `s`: all of them, unless `k` says. */
  maim(s: number, owner: number, k = this.fresh[s][owner]) {
    [this.fresh[s][owner], this.damaged[s][owner]] = [this.fresh[s][owner] - k, this.damaged[s][owner] + k];
  }
  /** Destroys `owner`'s damaged ships in `s`. */
  scrap(s: number, owner: number) {
    this.perish(owner, this.damaged[s][owner]);
    this.damaged[s][owner] = 0;
  }
  ships(s: number, seat: number) {
    return this.fresh[s][seat] + this.damaged[s][seat];
  }
  /** `seat`'s fresh ships in `s` that can leave the map: a campaign's Flagships can't. */
  loose(s: number, seat: number) {
    return this.fresh[s][seat];
  }
  /** Whether `seat` may build a city or starport in `s`: "a system with a Loyal piece" (7.2.1). */
  founds(s: number, seat: number) {
    return this.present(s, seat);
  }
  /** The battle's attacking ships that survived its hits and are still there. */
  raiders() {
    const b = this.battle!;
    return Math.min(b.ships ?? Infinity, this.ships(b.system, b.attacker));
  }
  /** Who has more fresh ships in `s` than each Rival, if anyone. */
  controller(s: number): number | null {
    let best: number | null = null;
    let most = 0;
    let tie = false;
    for (let p = 0; p < this.n; p++) {
      const f = this.fresh[s][p];
      if (f > most) [best, most, tie] = [p, f, false];
      else if (f === most && f > 0) tie = true;
    }
    return tie ? null : best;
  }
  /** Whether `seat` controls `s`. */
  controls(s: number, seat: number) {
    return this.controller(s) === seat;
  }
  /** Whether someone else controls `s`, so `seat` builds there damaged. */
  hostile(s: number, seat: number) {
    const ctl = this.controller(s);
    return ctl !== null && ctl !== seat;
  }
  /** Whether gate `to`, controlled by `ctl`, ends `seat`'s Catapult move. */
  halts(seat: number, to: number, ctl: number | null) {
    return ctl !== null && ctl !== seat;
  }
  /** The action deck. */
  cards(): readonly Card[] {
    const creed = this.trove?.creed;
    return creed ? [...deck(this.n).filter((x) => !creed.out.some((y) => same(x, y))), ...CREED] : deck(this.n);
  }
  /** `hand` with one Mandate at most, since they're all alike. */
  distinct(hand: Card[]) {
    return this.n < 5 ? hand : hand.filter((x, i) => !x.mandate || hand.findIndex((y) => y.mandate) === i);
  }
  /** `hand` with its Faithful cards on the Doctrine's side, then on the other too with `both`. */
  sided(hand: Card[], both = false): Card[] {
    const creed = this.trove?.creed;
    if (!creed) return hand;
    const on = (suit: Side) => (x: Card) => (x.faithful && x.suit !== suit ? { ...x, suit } : x);
    return [...hand.map(on(creed.side)), ...(both ? hand.filter((x) => x.faithful).map(on(creed.side === "zeal" ? "wisdom" : "zeal")) : [])];
  }
  /** The ambitions card `c` declares, for a Faithful one with the Doctrine on `side`. */
  declarables(c: Card, side?: Suit): readonly Ambition[] {
    const creed = this.trove?.creed;
    return creed && c.faithful ? AMBITIONS.filter((_, i) => creed.ideals[i] === (side ?? creed.side)) : declarable(c);
  }
  /** The pile to draw `k` from: the action discard pile, or with split piles the face-down one, shuffled together with the face-up one when it's short. */
  facedown(k: number) {
    if (this.split && this.discard.length < k) this.discard = shuffle([...this.discard, ...this.faceup.splice(0)], this.rng);
    return this.discard;
  }
  /** Whether `seat` has any piece in `s`. */
  present(s: number, seat: number) {
    return this.ships(s, seat) > 0 || this.buildings[s].some((b) => b?.owner === seat);
  }
  has(seat: number, id: string) {
    return this.players[seat].guild.some((c) => c.id === id);
  }
  /** Weapon icons from resources and cards, for Skirmishers and Court Enforcers. */
  weapons(p: Player) {
    return this.holding(p.seat, "weapon") + (this.has(p.seat, "KC32") ? this.supply.weapon : 0);
  }
  holding(seat: number, r: Resource) {
    const p = this.players[seat];
    let k = 0;
    for (const x of p.slots) if (x === r) k++;
    for (const c of p.guild) if (c.suit === r) k++;
    if (this.trove) {
      for (const a of this.trove.artifacts) {
        if (a.seat !== p.seat) continue;
        for (const x of a.resources) if (x === r) k++;
        for (const c of a.tucked) if (c.suit === r) k++;
      }
      k += this.crated(p.seat, r);
    }
    return k;
  }
  /** How much `r` is in `seat`'s Captives (Evergreen Vaults). */
  crated(seat: number, r: Resource) {
    return this.trove?.crates?.[seat].filter((x) => x === r).length ?? 0;
  }
  /** Takes one `r`, or every one, out of `seat`'s Captives. */
  uncrate(seat: number, r: Resource, all = false) {
    const box = this.trove?.crates?.[seat];
    if (!box?.includes(r)) return;
    this.trove!.crates![seat] = all ? box.filter((x) => x !== r) : box.toSpliced(box.indexOf(r), 1);
  }
  /** `k` resources of type `r` are spent or discarded. */
  expend(r: Resource, k = 1) {
    this.restock(r, k);
  }
  /** `k` resources of type `r` return to the supply, which isn't a discard. */
  restock(r: Resource, k = 1) {
    this.supply[r] += k;
  }
  /** The slots on `seat`'s cards that hold resources they can use, one for each type on each card. */
  stores(_seat: number): number[] {
    return [];
  }
  /** Each type of resource `seat` can use: once from their board, and once from each card, with its `slot`. */
  usable(seat: number): { r: Resource; slot?: number }[] {
    const { slots } = this.players[seat];
    const out: { r: Resource; slot?: number }[] = [];
    slots.forEach((r, i) => r && slots.indexOf(r) === i && out.push({ r }));
    for (const slot of this.stores(seat)) out.push({ r: this.loot(seat, slot)!, slot });
    return out;
  }
  /** `seat`'s slots with an `r`, one for each raid cost, the cheapest first. Which copy goes matters: losing one doesn't let the player rearrange. */
  copies(seat: number, r: Resource) {
    const { slots } = this.players[seat];
    return slots.flatMap((x, i) => (x === r && slots.findIndex((y, j) => y === r && RAID[j] === RAID[i]) === i ? [i] : [])).sort((a, b) => RAID[a] - RAID[b]);
  }
  /** The ways to take `k` of `seat`'s `r` off their board, as slots: one for each mix of raid costs, the cheapest first. */
  mixes(seat: number, r: Resource, k: number) {
    const slots = this.players[seat].slots.flatMap((x, i) => (x === r ? [i] : [])).sort((a, b) => RAID[a] - RAID[b]);
    const out = new Map<string, number[]>();
    // the first slots first, so the first mix is the cheapest
    for (let m = (1 << slots.length) - 1; m >= 0; m--) {
      const mix = slots.filter((_, i) => m & (1 << (slots.length - 1 - i)));
      const costs = mix.map((i) => RAID[i]).join("");
      if (mix.length === k && !out.has(costs)) out.set(costs, mix);
    }
    return [...out.values()];
  }
  /** `usable`, with each of a resource's `copies`. */
  tender(seat: number) {
    return this.usable(seat).flatMap(({ r, slot }) => (slot === undefined ? this.copies(seat, r) : [slot]).map((slot) => ({ r, slot })));
  }
  /** Takes an `r` from `slot`, or else the cheapest of `seat`'s `copies`. */
  withdraw(seat: number, r: Resource, slot = this.copies(seat, r)[0]) {
    return this.vacate(seat, slot);
  }
  /** Whether `seat` has an `r` a Rival could steal outside battle. */
  stealable(seat: number, r: Resource) {
    return this.players[seat].slots.includes(r) || this.crated(seat, r) > 0;
  }
  /** After scoring, each Cartel's Rivals discard its resource. */
  cartels() {
    for (const p of this.players)
      for (const c of p.guild) {
        const r = CARTELS[c.id];
        if (r) this.cartel(p.seat, r, c.id);
      }
  }
  /** `seat`'s Rivals discard every `r`, for the card `id`. */
  cartel(seat: number, r: Resource, id: string) {
    for (const q of this.players) {
      if (q.seat === seat) continue;
      const k = this.strip(q.seat, r);
      if (k) this.log?.(`${q.seat} discards ${k} ${r} to ${id}`);
    }
  }
  /** `seat` discards every `r`, those in crates too if `stored`. Returns how many. */
  strip(seat: number, r: Resource, stored = true) {
    const p = this.players[seat];
    let k = stored ? this.crated(seat, r) : 0;
    if (stored) this.uncrate(seat, r, true);
    for (let i = 0; i < p.slots.length; i++)
      if (p.slots[i] === r) {
        p.slots[i] = null;
        k++;
      }
    // one waiting for a slot
    for (let i = p.extra.indexOf(r); i >= 0; i = p.extra.indexOf(r), k++) p.extra.splice(i, 1);
    this.expend(r, k);
    return k;
  }
  /** Resources of type `r` that `seat` has: their board, and a Cartel's supply. */
  owned(seat: number, r: Resource) {
    const p = this.players[seat];
    let k = p.extra.filter((x) => x === r).length;
    for (const x of p.slots) if (x === r) k++;
    if (p.guild.some((c) => CARTELS[c.id] === r)) k += this.supply[r];
    for (const a of this.trove?.artifacts ?? []) if (a.seat === seat) k += a.resources.filter((x) => x === r).length;
    return k + this.crated(seat, r);
  }
  /** How much of what `a` counts each player has. A Cartel adds its supply to Tycoon. */
  count(a: Box, seat: number): number {
    const p = this.players[seat];
    switch (a) {
      case "tycoon":
        return this.holding(seat, "material") + this.holding(seat, "fuel") + p.guild.reduce((x, c) => x + (CARTELS[c.id] && c.id !== "KC32" ? this.supply[CARTELS[c.id]] : 0), 0);
      case "tyrant":
        return p.captives.reduce((x, y) => x + y, this.trove?.crates?.[p.seat].length ?? 0);
      case "warlord":
        return p.trophies.reduce((x, t) => x + t[0] + t[1] + t[2] + t[3], this.trove?.profit ? this.weapons(p) : 0);
      case "keeper":
        return this.holding(seat, "relic");
      case "empath":
        return this.holding(seat, "psionic");
      default:
        return 0;
    }
  }
  /** `p`'s Trophies, without War Profiteering's Weapons. */
  trophied(p: Player) {
    return this.count("warlord", p.seat) - (this.trove?.profit ? this.weapons(p) : 0);
  }
  /** The players in turn order, from the one with the initiative marker. A player who seizes takes it at once (5.2.3.1). */
  order(): number[] {
    return Array.from({ length: this.n }, (_, i) => ((this.seized ?? this.initiative) + i) % this.n);
  }
  /** Queues the task `make` gives for each player, the first in turn order to go first. */
  each(make: (seat: number) => Task | false) {
    this.stack.push(
      ...this.order()
        .flatMap((seat) => make(seat) || [])
        .reverse(),
    );
  }
  /** The ambitions Galactic Bards lets `turn`'s player declare. */
  bards(turn: Extract<Task, { t: "turn" }>) {
    return (turn.mode === "surpass" || turn.mode === "pivot") && this.has(turn.seat, "BC25") && !this.declared ? this.declarables(turn.card) : [];
  }
  canSeize(seat: number) {
    return this.seized === null && this.initiative !== seat;
  }
  /** Sworn Guardians: Rivals can steal only the Guardians themselves. */
  guarded(seat: number) {
    return this.has(seat, "BC22");
  }

  place(seat: number, s: number, k: number, damaged = false) {
    const p = this.players[seat];
    k = Math.min(k, p.ships);
    p.ships -= k;
    if (damaged) this.damaged[s][seat] += k;
    else this.fresh[s][seat] += k;
  }
  /** Where a piece placed in `s` goes, or null if `s` is out of play. */
  spot(s: number): number | null {
    return this.blocked[s] ? null : s;
  }
  /** Logistics Chief builds a ship in `s`. */
  launch(seat: number, s: number) {
    this.place(seat, s, 1, (this.hostile(s, seat) && !this.knows(seat, "L05")) || this.sitting("build") === "damaged");
  }
  /** Places a ship in each of `systems`. A player short of ships picks where theirs go (22.3.4). */
  land(seat: number, systems: number[]) {
    const { ships } = this.players[seat];
    if (!ships) return this.log?.(`${seat} places no ships: none left`);
    if (ships < systems.length) return void this.stack.push({ t: "landing", seat, systems });
    for (const s of systems) this.place(seat, s, 1);
    this.log?.(`${seat} places a ship at ${new Intl.ListFormat("en").format(systems.map(name))}`);
  }
  /** Builds in the first free slot, or past the slots: on a gate, or a Cloud City with `extra`. */
  found(seat: number, s: number, kind: "city" | "starport", damaged: boolean, extra = false) {
    const p = this.players[seat];
    const i = extra || !SLOTS[s] ? this.buildings[s].length : this.buildings[s].indexOf(null);
    if (i < 0) return;
    if (kind === "city") {
      if (!p.cities) return;
      p.cities--;
    } else {
      if (!p.starports) return;
      p.starports--;
    }
    // an empty slot taxed for Inspiring, or a city taxed as it was destroyed
    this.renew(s, i);
    this.buildings[s][i] = { owner: seat, kind, damaged };
  }
  /** Gains `r` from the supply into the leftmost empty open slot. */
  gain(seat: number, r: Resource) {
    if (!this.supply[r]) return this.log?.(`${seat} gains no ${r}: supply empty`);
    this.supply[r]--;
    this.hold(seat, r);
  }
  /** `seat` gains `k` of each of `rs`, and the log says how many the supply had. */
  award(seat: number, rs: readonly Resource[], k = 1, from = "") {
    const got = rs.flatMap((r) => {
      const n = Math.min(k, this.supply[r]);
      for (let i = 0; i < Math.max(n, 1); i++) this.gain(seat, r);
      return n ? [`${n} ${r}`] : [];
    });
    if (got.length) this.log?.(`${seat} gains ${new Intl.ListFormat("en").format(got)}${from}`);
  }
  /** Takes `r`, then lets the player rearrange their slots once any discards are done (rule 9.2.1). */
  hold(seat: number, r: Resource) {
    const p = this.players[seat];
    p.extra.push(r);
    if (!this.stack.some((t) => t.t === "arrange" && t.seat === seat)) this.stack.push({ t: "arrange", seat });
    this.fit(seat);
  }
  /** Whether `s` has a city, anyone's. */
  urban(s: number) {
    return this.buildings[s].some((b) => b?.kind === "city");
  }
  /** `seat` took a resource that went somewhere else, and may rearrange their slots all the same. */
  tidy(seat: number) {
    if (this.players[seat].slots.some(Boolean) && !this.stack.some((t) => t.t === "arrange" && t.seat === seat)) this.stack.push({ t: "arrange", seat });
  }
  /** The slots a player can use, the most costly to raid first. */
  spots(p: Player) {
    const open = this.open(p);
    return p.lore.includes("L13") ? [6, ...ARRANGE[open]] : ARRANGE[open];
  }
  /**
   * Every way to arrange a player's resources that differs in raid cost. Resources fill the most
   * costly open slots first, since an empty slot can't be raided.
   */
  arrangements(p: Player, order = this.spots(p)): (Resource | null)[][] {
    const open = this.open(p);
    const counts = new Map<Resource, number>();
    let held = 0;
    for (let i = 0; i < 7; i++) {
      const r = p.slots[i];
      if (!r || (i >= open && i < 6)) continue;
      counts.set(r, (counts.get(r) ?? 0) + 1);
      held++;
    }
    const tiers: number[][] = [];
    for (const s of order.slice(0, held)) {
      const last = tiers.at(-1);
      if (last && RAID[last[0]] === RAID[s]) last.push(s);
      else tiers.push([s]);
    }
    const kinds = [...counts.keys()];
    const out: (Resource | null)[][] = [];
    const slots: (Resource | null)[] = [...p.slots];
    for (const i of order) slots[i] = null;
    const fill = (tier: number, k: number, at: number) => {
      if (tier === tiers.length) return out.push([...slots]);
      if (at === tiers[tier].length) return fill(tier + 1, 0, 0);
      for (let j = k; j < kinds.length; j++) {
        const r = kinds[j];
        if (!counts.get(r)) continue;
        counts.set(r, counts.get(r)! - 1);
        slots[tiers[tier][at]] = r;
        fill(tier, j, at + 1);
        slots[tiers[tier][at]] = null;
        counts.set(r, counts.get(r)! + 1);
      }
    };
    fill(0, 0, 0);
    return out;
  }
  /** Moves resources out of closed slots and in from `extra`, left to right; asks for discards if they don't fit. */
  fit(seat: number) {
    const p = this.players[seat];
    const open = this.open(p);
    for (let i = open; i < 6; i++) if (p.slots[i]) [p.extra, p.slots[i]] = [[...p.extra, p.slots[i]!], null];
    for (let i = 0; i < open && p.extra.length; i++) if (!p.slots[i]) p.slots[i] = p.extra.shift()!;
    if (p.extra.length && !p.slots[6] && this.knows(p.seat, "L13")) p.slots[6] = p.extra.shift()!;
    if (p.extra.length) this.overflow(seat);
  }
  /** Queues `seat`'s discard of the resources past their slots, once. */
  overflow(seat: number) {
    if (!this.stack.some((t) => t.t === "overflow" && t.seat === seat)) this.stack.push({ t: "overflow", seat });
  }
  /** Returns `agents` to their owners' supplies, or those of the owners `goes` names. */
  disperse(agents: number[], goes?: (owner: number) => boolean) {
    agents.forEach((k, owner) => {
      if (!k || (goes && !goes(owner))) return;
      this.restore(owner, AGENT, k);
      agents[owner] = 0;
    });
  }
  /** `by` captures an agent of `owner`'s from their supply. */
  capture(by: number, owner: number) {
    if (!this.players[owner]?.agents) return;
    this.players[owner].agents--;
    this.log?.(`${by} captures an agent of ${owner}`);
    this.imprison(by, owner);
  }
  /** `n` of `owner`'s agents become `by`'s Captives. */
  imprison(by: number, owner: number, n = 1) {
    this.players[by].captives[owner] += n;
    this.captured(by, owner, n);
  }
  /** Whether `seat` has any of another player's pieces as Captives. */
  jails(seat: number) {
    return this.players[seat].captives.some(Boolean);
  }
  /** `by` returns `n` of `owner`'s agents from their Captives. */
  /** `seat`'s Trophies, by owner and piece. */
  taken(seat: number) {
    return this.players[seat].trophies.flatMap((row, owner) => row.map((n, k) => ({ owner, k, n }))).filter((x) => x.n);
  }
  /** `seat`'s Captives, by owner and piece. */
  jailed(seat: number) {
    return this.players[seat].captives.map((n, owner) => ({ owner, k: AGENT, n })).filter((x) => x.n);
  }
  /** `seat` loses a Captive, which goes nowhere yet. */
  parole(seat: number, owner: number, _k: number) {
    this.players[seat].captives[owner]--;
  }
  release(by: number, owner: number, n = 1) {
    this.players[by].captives[owner] -= n;
    this.restore(owner, AGENT, n);
  }
  /** Bloody Politics: asks how many of `n` agents just captured go to `by`'s Trophies. */
  captured(by: number, owner: number, n: number) {
    if (this.politics === "bloody" && n) this.stack.push({ t: "trophies", seat: by, owner, n });
  }
  refill(i: number, reveal = this.vaults, agents?: number[]): void {
    this.surface();
    const card = this.courtDeck.shift();
    if (!card) return void (agents && this.disperse(agents));
    this.court.splice(i, 0, { card, agents: agents ?? Array(this.n).fill(0) });
    // Pragmatic Politics revealed it on top of the deck
    if (reveal && this.shown !== card.id) this.revealed(card.id);
    this.surface();
  }
  /** Sends the campaign's Spies home. */
  recall() {}
  /** Pragmatic Politics: reveals a new top card of the Court deck. */
  surface() {
    const top = this.courtDeck[0]?.id ?? "";
    if (this.shown === null || this.shown === top) return;
    this.shown = top;
    this.revealed(top);
  }
  /** Pragmatic Politics: what `seat` may secure in place of Court card `i`, by index, or -1 for the top of the Court deck. */
  instead(i: number): number[] {
    if (this.politics !== "pragmatic") return [];
    return [...(this.courtDeck.length && i >= 0 ? [-1] : []), ...this.court.flatMap(({ agents }, j) => (j !== i && !agents.some(Boolean) ? [j] : []))];
  }
  /** Secures Court card `i`, or the top of the Court deck for -1. With `instead`, `seat`'s agents leave `i` and it secures that one. */
  secure(seat: number, i: number, as: "captives" | "trophies", instead?: number) {
    if (instead !== undefined) {
      const left = this.court[i]?.agents;
      if (left) [this.players[seat].agents, left[seat]] = [this.players[seat].agents + left[seat], 0];
      i = instead;
    }
    if (i >= 0) return this.take(seat, i, as);
    this.court.push(this.seated(this.courtDeck.shift()!));
    this.take(seat, this.court.length - 1, as, false);
  }
  /** The second Court deck's When Revealed. The starting Court comes before any piece is on the map (rule 3.1.1.8). */
  revealed(id: string) {
    if (id === "KC30") {
      const m = this.markers.filter((m) => m.box).sort((a, b) => b.first - a.first)[0];
      if (m) m.box = null;
    }
    const kind = id === "KC28" ? "city" : id === "KC29" ? "starport" : null;
    if (!kind) return;
    this.log?.(`${id} damages every ${kind}`);
    for (let s = 0; s < this.buildings.length; s++)
      for (let i = this.buildings[s].length - 1; i >= 0; i--) {
        const b = this.buildings[s][i];
        if (b?.kind !== kind) continue;
        if (!b.damaged) {
          b.damaged = true;
          continue;
        }
        this.raze(s, i);
        this.restore(b.owner, PIECE[kind]);
      }
  }
  /** Card `id`'s record. */
  print(id: string): Rule | undefined {
    return RULES[id];
  }
  /** What a card in the Court says about `key` while it's there. */
  sitting<K extends keyof Sitting>(key: K): Sitting[K] | undefined {
    for (const { card } of this.court) {
      const said = this.print(card.id)?.court?.[key];
      if (said !== undefined) return said;
    }
  }
  /** Whether `seat` can tax a Loyal city: Tax Riots asks for an agent. */
  taxable(seat: number) {
    return this.players[seat].agents > 0 || this.sitting("tax") !== "agent";
  }
  /** `seat` takes the initiative marker, if nobody has this round. */
  seizes(seat: number) {
    if (!this.canSeize(seat)) return;
    this.seized = seat;
    this.log?.(`${seat} seizes the initiative`);
    this.when(seat, "seize");
  }
  /** Asks `seat` about the second Court deck's cards that work when `on` happens. */
  when(seat: number, on: Extract<Task, { t: "when" }>["on"], more: { system?: number; slot?: number; lead?: true; marker?: number; done?: string[]; held?: string[] } = {}) {
    const guild = this.players[seat].guild.length > 0;
    const { trove } = this;
    if ((this.vaults && guild) || trove?.artifacts.some((a) => a.seat === seat) || (on === "declare" ? trove?.crates : on === "seize" && guild && this.is(seat, "LEAD26")))
      this.stack.push({ t: "when", seat, on, done: [], ...more });
  }
  /** Takes court card `i`: Loyal agents go home, Rival agents become captives (or trophies when ransacking). Then its When Secured, then a refill. */
  take(seat: number, i: number, as: "captives" | "trophies", refill = true) {
    const [{ card, agents }] = this.court.splice(i, 1);
    const p = this.players[seat];
    const ask = as === "captives" && this.politics === "cordial" && card.kind === "guild" ? agents.flatMap((k, o) => (k && o !== seat && this.players[o].slots.includes(card.suit!) ? [o] : [])) : [];
    agents.forEach((k, owner) => {
      if (owner === seat) p.agents += k;
      else if (ask.includes(owner)) return;
      else if (as === "captives") p.captives[owner] += k;
      else this.mount(seat, owner, AGENT, k);
    });
    this.log?.(`${seat} secures ${card.id}`);
    if (this.turn?.prelude && this.turn.seat === seat) this.turn.secured.push(card.id);
    if (this.politics === "chaotic" && card.kind === "vox") this.stack.push({ t: "upheaval" });
    if (refill) this.stack.push({ t: "refill", i });
    if (ask.length) this.stack.push({ t: "asking", seat, suit: card.suit!, of: ask, agents });
    // Keepers' Jubilee returns Captives, so Bloody Politics' Trophies come first
    if (this.politics === "bloody" && as === "captives" && agents.some((k, o) => k && o !== seat)) this.stack.push({ t: "secured", seat, card, ransacked: false });
    else this.settleCard(seat, card, as === "trophies");
    if (as === "captives") agents.forEach((k, owner) => owner !== seat && this.captured(seat, owner, k));
  }
  /** What `seat` does with the card it secured: keeps a Guild card, or resolves a Vox's When Secured. */
  settleCard(seat: number, card: Court, ransacked: boolean) {
    const p = this.players[seat];
    if (card.kind === "guild") {
      p.guild.push(card);
      if (ransacked && this.battle) (this.battle.kept ??= []).push(card.id);
      return;
    }
    this.because(card.id, () => this.vox(seat, card));
  }
  /** Runs `f`, and marks the tasks it adds as `cause`'s. */
  because(cause: string | undefined, f: () => void) {
    const had = new Set(this.stack);
    f();
    if (cause) for (const t of this.stack) if (!had.has(t)) t.cause ??= cause;
  }
  /** A Vox card's When Secured. */
  vox(seat: number, card: Court) {
    const p = this.players[seat];
    switch (card.id) {
      case "BC26":
        this.stack.push({ t: "uprising", seat });
        break;
      case "BC27":
      case "KC30":
        if (this.placeable(seat)) this.stack.push({ t: "declare", seat, ambitions: AMBITIONS });
        break;
      case "BC28":
        this.stack.push({ t: "spreads", seat });
        break;
      case "BC29":
        this.shuffleIn(card);
        this.stack.push({ t: "song", seat });
        return;
      case "BC30":
        this.stack.push({ t: "struggle" }, { t: "rob", seat, what: "guild", n: 1, optional: true });
        return;
      case "BC31":
        p.hand.push(...this.facedown(1).splice(0, 1));
        break;
      case "KC26":
        this.stack.push({ t: "propaganda", seat });
        break;
      case "KC27":
        p.power += p.trophies.reduce((x, t) => x + t[0] + t[1] + t[2] + t[3], 0);
        this.amnesty("warlord");
        break;
      case "KC28":
        this.stack.push({ t: "riots", seat, left: null });
        break;
      case "KC29":
        this.stack.push({ t: "strikes", seat, done: [] });
        break;
      case "KC31":
        p.power += this.count("tyrant", p.seat);
        this.amnesty("tyrant");
        break;
    }
    this.ditch(card);
  }
  /** Discards `cards` to the Court discard pile. */
  ditch(...cards: Court[]) {
    this.courtDiscard.push(...cards);
  }
  /** Buries `cards`: they go to the bottom of the Court deck. */
  bury(...cards: Court[]) {
    this.courtDeck.push(...cards);
  }
  /** Takes the cards that pass `which` out of the Court discard pile. */
  dredge(which: (c: Court) => boolean) {
    const cards = this.courtDiscard.filter(which);
    this.courtDiscard = this.courtDiscard.filter((c) => !which(c));
    return cards;
  }
  /** `seat` discards Guild card `id`. */
  drop(seat: number, id: string) {
    const { guild } = this.players[seat];
    this.ditch(...pull(guild, (c) => c.id === id));
  }
  /** `seat` buries Guild card `id`. */
  inter(seat: number, id: string) {
    const { guild } = this.players[seat];
    this.bury(...pull(guild, (c) => c.id === id));
  }
  steal(seat: number, from: number, slot: number) {
    const r = this.vacate(from, slot);
    this.log?.(`${seat} steals ${r} from ${from}`);
    this.stolen(seat, r);
  }
  /** `seat` stole `r`. */
  stolen(seat: number, r: Resource) {
    this.hold(seat, r);
  }
  /** Takes an `r` off `seat`'s board, one waiting for a slot first. */
  part(seat: number, r: Resource) {
    const { extra } = this.players[seat];
    const i = extra.indexOf(r);
    if (i >= 0) extra.splice(i, 1);
    else this.vacate(seat, this.copies(seat, r)[0]);
  }
  /** Takes the resource out of `seat`'s `slot`, numbered as `loot` does. */
  vacate(seat: number, slot: number) {
    const r = this.loot(seat, slot)!;
    if (slot < CRATES) this.players[seat].slots[slot] = null;
    else this.uncrate(seat, r);
    return r;
  }
  /** Shuffles `cards` into the Court deck. */
  shuffleIn(...cards: Court[]) {
    this.courtDeck = shuffle([...this.courtDeck, ...cards], this.rng);
    this.log?.("the Court deck is shuffled");
    if (this.shown) this.shown = "";
  }
  /** Steals Guild card `i`. Stolen Sworn Guardians are buried. */
  pinch(seat: number, from: number, i: number) {
    const [card] = this.players[from].guild.splice(i, 1);
    this.log?.(`${seat} steals ${card.id} from ${from}`);
    if (this.vaults && this.battle) (this.battle.stolen ??= []).push(card.id);
    if (SLIPPERY.includes(card.id)) this.shuffleIn(card);
    else if (card.id === "BC22") {
      this.bury(card);
      this.log?.("BC22 is buried");
    } else this.players[seat].guild.push(card);
  }
  /** Hits a piece: a fresh one is damaged, a damaged one destroyed and taken as a trophy by `by`. */
  hit(s: number, owner: number, target: Target, by: number, _self?: true, slot?: number) {
    this.log?.(`${by} ${target.startsWith("damaged") ? "destroys" : "damages"} ${owner}'s ${target.endsWith("city") ? "city" : target.endsWith("starport") ? "starport" : "ship"} at ${name(s)}`);
    if (target === "fresh") {
      this.fresh[s][owner]--;
      this.damaged[s][owner]++;
      return;
    }
    if (target === "damaged") {
      this.damaged[s][owner]--;
      if (this.sink(s, owner)) return;
      if (this.ownerless(by)) this.restore(owner, SHIP);
      else this.trophy(by, owner, SHIP);
      return;
    }
    const kind = target.endsWith("city") ? "city" : "starport";
    const damaged = target.startsWith("damaged");
    const i = slot ?? this.buildings[s].findIndex((b) => b?.owner === owner && b.kind === kind && b.damaged === damaged);
    if (!damaged) {
      this.buildings[s][i]!.damaged = true;
      return;
    }
    this.raze(s, i);
    const vault = this.ownerless(owner);
    // outside battle, only a Rival's pieces are Trophies (4.7.1)
    if (!vault || this.battle) this.mount(by, owner, PIECE[kind]);
    if (kind !== "city") return;
    const types = TYPE[s] ? [this.planet(s)!] : this.gateTypes(s);
    if (this.battle) this.battle.razed.push(types);
    else this.fall(by, types, vault ? null : owner);
  }
  /** `seat` destroyed `victim`'s city of `types`: Outrage for each, then one ransack, which a gate city with no type has too (7.7.4). */
  fall(seat: number, types: Resource[], victim: number | null) {
    if (!types.length && victim !== null) this.plunder(seat, victim);
    types.forEach((r, j) => this.incense(seat, r, j ? null : victim));
  }
  /** What hits on `owner`'s buildings in `s` can land on: one of each kind and damage, and a second one that was taxed when the first wasn't, or that's a Cloud City. */
  aims(s: number, owner: number): Of<"hit">[] {
    const out: Of<"hit">[] = [];
    const seen: string[] = [];
    this.buildings[s].forEach((b, slot) => {
      if (b?.owner !== owner) return;
      const target: Target = b.damaged ? `damaged ${b.kind}` : b.kind;
      const key = `${target} ${this.turn?.taxed.includes(`${s}.${slot}`)} ${slot >= SLOTS[s]}`;
      if (seen.includes(key)) return;
      seen.push(key);
      out.push(out.some((c) => c.target === target) ? { kind: "hit", target, slot } : { kind: "hit", target });
    });
    return out;
  }
  /** `seat` destroyed a city of type `r`: Provokes Outrage, but for Righteous Fury, then ransacks `victim`. */
  incense(seat: number, r: Resource, victim: number | null) {
    if (!this.trove || !this.is(seat, "LEAD25") || (r !== "material" && r !== "fuel")) this.outrage(seat, r, victim);
    else if (victim !== null) this.plunder(seat, victim);
  }
  /** Asks `seat` to ransack `victim`, after Beloved, which a battle pushes and Fire Rifles doesn't. */
  plunder(seat: number, victim: number) {
    if (!this.stack.some((t) => t.t === "beloved" && t.seat === victim)) this.stack.push({ t: "ransack", seat, victim });
    else if (this.court.some(({ agents }) => agents[victim])) this.log?.(`LEAD01 stops ${seat}'s ransack of the Court`);
  }
  /** Whether `owner` is the Vaults. */
  ownerless(owner: number) {
    return !!this.feature?.row && owner === this.n;
  }
  /** Unearth's end: a hit destroys the Vault. */
  unearthed(t: Extract<Task, { t: "unearthed" }>) {
    if (!t.hit) return;
    const r = this.planet(t.system)!;
    this.raze(t.system, t.slot);
    this.log?.(`${t.seat} destroys the Vault at ${name(t.system)}`);
    this.incense(t.seat, r, null);
  }
  /** Empties building `i` in `s`. A building past the slots goes, so the slots stay first. */
  raze(s: number, i: number) {
    this.renew(s, i);
    if (i < SLOTS[s]) this.buildings[s][i] = null;
    else {
      this.buildings[s].splice(i, 1);
      const turn = this.turn;
      if (turn?.taxed.length) for (let k = i + 1; k <= this.buildings[s].length; k++) turn.taxed = turn.taxed.map((x) => (x === `${s}.${k}` ? `${s}.${k - 1}` : x));
    }
  }
  /** Replaces building `i` in `s` with one of `owner`'s, which keeps its damage. */
  convert(s: number, i: number, owner: number) {
    const b = this.buildings[s][i]!;
    this.replaced(s, i);
    this.buildings[s][i] = { ...b, owner };
    this.restore(b.owner, PIECE[b.kind]);
    this.restore(owner, PIECE[b.kind], -1);
  }
  /** Another building is about to replace building `i` in `s`. */
  replaced(s: number, i: number) {
    this.renew(s, i);
  }
  /** Building `i` in `s` leaves, so the next one there hasn't been taxed or built a ship this turn (rules 7.1.2, 7.2.1 and 22.3.5). */
  renew(s: number, i: number) {
    const turn = this.turn;
    if (!turn) return;
    if (turn.taxed.length) turn.taxed = turn.taxed.filter((x) => x !== `${s}.${i}`);
    const b = this.buildings[s][i];
    if (b?.kind !== "starport" || (b.owner !== turn.seat && !this.bonded(turn.seat))) return;
    const k = turn.built.indexOf(s);
    if (k >= 0) turn.built.splice(k, 1);
  }
  /** Whether `seat` has a fresh starport in `s`, for Gate Ports. */
  port(seat: number, s: number) {
    return this.buildings[s].some((b) => b?.owner === seat && b.kind === "starport" && !b.damaged);
  }
  /** Gate Stations: a gate city's types, those of every city in its cluster. */
  gateTypes(s: number): Resource[] {
    const out: Resource[] = [];
    // a scrapped Gate Stations takes the types with it
    if (!this.players.some((p) => this.knows(p.seat, "L11"))) return out;
    for (let k = s + 1; k < s + 4 && s !== VOID; k++) if (this.buildings[k].some((b) => b?.kind === "city") && !out.includes(this.planet(k)!)) out.push(this.planet(k)!);
    return out;
  }
  /** A planet's type, Mythic's placed resource over its icon. */
  planet(s: number) {
    return this.mythic?.[s] ?? TYPE[s];
  }
  /** Whether ambition `a` is declared. */
  live(a: Ambition) {
    for (const m of this.markers) if (m.box === a) return true;
    return false;
  }
  /** Empath's Bond: `seat` uses any city and starport like they are Loyal. */
  bonded(seat: number) {
    const p = this.players[seat];
    return p.lore.length > 0 && this.knows(p.seat, "L20") && this.live("empath");
  }
  /** Players whose ships Force Beams and Survival Overrides may act on. */
  navies() {
    return this.n;
  }
  /** Whether `seat` may not declare `a`. */
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  barred(seat: number, a: Ambition) {
    return false;
  }
  /** Returns `count` pieces of kind `k` of `owner`'s to their supply. A negative `count` takes them from it. */
  restore(owner: number, k: number, count = 1) {
    if (this.ownerless(owner)) return;
    const p = this.players[owner];
    if (k === SHIP) p.ships += count;
    else if (k === AGENT) p.agents += count;
    else if (k === STARPORT) {
      p.starports += count;
      this.fit(owner);
    } else this.rehome(owner, count);
  }
  /** Returns `count` cities to `seat`'s board. One that covers a slot lets them rearrange, after any discards (9.2.1.1). */
  rehome(seat: number, count: number) {
    const p = this.players[seat];
    const open = this.open(p);
    p.cities += count;
    if (this.open(p) < open) this.tidy(seat);
    this.fit(seat);
  }
  /** `owner` lost `count` ships, outside a battle's hits. */
  perish(owner: number, count: number) {
    this.restore(owner, SHIP, count);
  }
  /** `by` takes a destroyed piece of `owner`'s as a Trophy. */
  trophy(by: number, owner: number, k: number) {
    this.mount(by, owner, k);
  }
  /** `seat` returns one of `owner`'s pieces from their Trophies. */
  relinquish(seat: number, owner: number, k: number) {
    this.players[seat].trophies[owner][k]--;
    this.discharge(owner, k);
  }
  /** Returns `n` of `owner`'s pieces that were, or would be, Trophies. */
  discharge(owner: number, k: number, n = 1) {
    this.restore(owner, k, n);
  }
  /** Adds `n` of `owner`'s pieces to `seat`'s Trophies. Every Trophy a player gets goes through here. */
  mount(seat: number, owner: number, k: number, n = 1) {
    this.players[seat].trophies[owner][k] += n;
  }
  /** Clears `seat`'s Outrage of type `r`, or all of it. The agents on those slots go home, placeholders first. */
  calm(seat: number, r?: Resource) {
    const p = this.players[seat];
    const cleared = p.outrage.filter((x) => !r || x === r).length;
    const placeholders = Math.min(cleared, p.owed);
    p.owed -= placeholders;
    this.owing -= placeholders;
    p.agents += cleared - placeholders;
    p.outrage = r ? p.outrage.filter((x) => x !== r) : [];
  }
  /** `seat` discards lore card `id`. */
  unlearn(seat: number, id: string) {
    const p = this.players[seat];
    p.lore = p.lore.filter((x) => x !== id);
  }
  /** The resource in `from`'s steal slot `slot`. */
  loot(from: number, slot: number): Resource | null {
    return slot < CRATES ? this.players[from].slots[slot] : (this.trove?.crates?.[from][slot - CRATES] ?? null);
  }
  /** An Interest: gains `k` of `r`, stealing what the supply lacks. */
  interest(seat: number, r: Resource, k: number) {
    const gained = Math.min(k, this.supply[r]);
    const spared = this.players.flatMap((q) => (q.seat !== seat && this.knows(q.seat, "L21") && this.live("keeper") && this.owned(seat, r) > 0 ? [q.seat] : []));
    if (gained) this.award(seat, [r], gained);
    if (k > gained) this.stack.push({ t: "rob", seat, what: r, n: k - gained, optional: false, spared });
  }
  /** The most `r` an Interest can bring `seat`. */
  capacity(seat: number, _r: Resource) {
    return this.empty(this.players[seat]);
  }
  /** Whether Keeper's Trust, Solidarity and Honor Guard leave `seat` a `what` to steal once Guild card `i` is discarded. A discarded Cartel's supply goes first (rule 9.3.1). */
  robs(seat: number, i: number, what: Resource | "any") {
    if (!this.players.some((q) => q.seat !== seat && (this.knows(q.seat, "L21") || this.knows(q.seat, "L22") || this.has(q.seat, "F705")))) return true;
    const p = this.players[seat];
    const { guild } = p;
    p.guild = guild.filter((_, j) => j !== i);
    const left = this.options({ t: "rob", seat, what, n: 1, optional: false });
    p.guild = guild;
    return !!left;
  }
  /** Keeper's Trust and Solidarity: whether `c` would steal what its holder keeps from `thief`. */
  honored(thief: number, c: Choice) {
    if (c.kind !== "steal" && c.kind !== "take") return false;
    const d = this.players[c.from];
    if (!d.lore.length || !this.live("keeper")) return false;
    if (c.kind === "steal") return this.entrusted(thief, c.from, this.loot(c.from, c.slot));
    const suit = d.guild[c.card].suit;
    return this.knows(d.seat, "L22") && !!suit && this.owned(c.from, suit) > 0;
  }
  /** Keeper's Trust: whether `from` keeps an `r` from `thief`. */
  entrusted(thief: number, from: number, r: Resource | null) {
    return !!r && this.knows(from, "L21") && this.live("keeper") && this.owned(thief, r) > 0;
  }
  is(seat: number, leader: string) {
    return this.players[seat]?.leader === leader;
  }
  knows(seat: number, lore: string) {
    return this.players[seat]?.lore.includes(lore) ?? false;
  }
  /** `seat`'s Power less the strongest Rival's. */
  margin(seat: number) {
    return this.players[seat].power - Math.max(...this.players.map((q) => (q.seat === seat ? -Infinity : q.power)));
  }
  /** Whether `seat` keeps Guild card `id` through provoking `r` Outrage. */
  keeps(_seat: number, _r: Resource, _id: string) {
    return false;
  }
  /** Provoking Outrage: discard resources and Guild cards of type `r`, and cover its Outrage icon. Destroying a city then ransacks the Court. */
  outrage(seat: number, r: Resource, victim: number | null, spared = false) {
    const p = this.players[seat];
    if (!spared && this.vaults && this.has(p.seat, "KC19")) {
      this.stack.push({ t: "spare", seat, resource: r, victim });
      return;
    }
    this.strip(p.seat, r, false);
    // a card ransacked in this battle survives its later Outrage (FAQ on 7.7.4)
    const lost = p.guild.filter((c) => (c.suit === r && !LOYAL[c.id] && !this.battle?.kept?.includes(c.id)) || (this.vaults && c.id === "KC18"));
    for (const c of lost) if (!this.keeps(seat, r, c.id)) this.drop(seat, c.id);
    const again = p.outrage.includes(r);
    if (!again) {
      p.outrage.push(r);
      if (p.agents) p.agents--;
      else (p.owed++, this.owing++);
    }
    this.log?.(`${seat} provokes ${r} outrage${again ? " again" : ""}`);
    if (victim !== null) this.plunder(seat, victim);
  }
  /** Replaces Outrage placeholders with agents that entered their owners' supplies. */
  settle() {
    for (const p of this.players) {
      const k = Math.min(p.owed, p.agents);
      p.owed -= k;
      p.agents -= k;
      this.owing -= k;
    }
  }
  /** Declares `a` with the highest available marker. */
  declare(seat: number, a: Ambition) {
    const free = this.markers.filter((m) => this.canPlace(m, seat)).sort((a, b) => b.first - a.first);
    const low = this.sitting("marker") === "lowest" || this.trove?.artifacts.some((x) => x.seat !== seat && HUMBLES[x.id]?.includes(a));
    if (!low && free.length > 1 && this.crowned(free[0]) === seat) {
      this.stack.push({ t: "placing", seat, a });
      return;
    }
    this.mark(seat, a, low ? free.at(-1)! : free[0]);
  }
  /** Declares `a` with marker `m`. */
  mark(seat: number, a: Ambition, m: Marker) {
    m.box = a;
    this.declares(seat, a, this.markers.indexOf(m));
  }
  /** Whose Emperor's Crown holds marker `m`, if anyone's: it keeps the one of highest Power while nobody has placed it. */
  crowned(m: Marker): number | null {
    const crown = this.trove?.artifacts.find((a) => a.id === "KA07");
    return crown && !m.box && !m.on && this.markers.every((x) => x.first <= m.first) ? crown.seat : null;
  }
  /** Whether `seat` may place marker `m`. */
  canPlace(m: Marker, seat: number) {
    return !m.box && (!this.trove || (!m.on && (this.crowned(m) ?? seat) === seat));
  }
  /** Whether `seat` has a marker to declare with. */
  placeable(seat: number) {
    return this.markers.some((m) => this.canPlace(m, seat));
  }
  /** Discards `seat`'s cards that say to when they declare `a`. */
  shuns(seat: number, a: Ambition) {
    for (const c of this.players[seat].guild.slice()) if (SHUNS[c.id] === a) this.drop(seat, c.id);
  }
  /** What declaring `a` sets off, past placing its marker. */
  declares(seat: number, a: Ambition, marker?: number) {
    this.declared = true;
    this.log?.(`${seat} declares ${a}`);
    const p = this.players[seat];
    if (this.vaults) this.shuns(seat, a);
    if (this.vaults || this.trove) this.when(seat, "declare", { marker, held: p.guild.map((x) => x.id), ...(this.lead && this.initiative === seat && this.played.length === 1 && { lead: true }) });
    if (this.is(p.seat, "LEAD20")) this.stack.push({ t: "inquire", seat });
    if (this.has(p.seat, "BC17")) this.stack.push({ t: "farseers", seat });
    if (this.is(p.seat, "LEAD04")) this.stack.push({ t: "gain", seat });
    if (this.is(p.seat, "LEAD08")) this.stack.push({ t: "bold", seat, done: [] });
    if (this.is(p.seat, "LEAD07")) this.stack.push({ t: "give", seat });
    // Connected, after Farseers' window (card FAQ)
    if (this.is(p.seat, "LEAD12") && this.courtDeck.length && this.markers.filter((m) => m.box === a).length === 1) {
      if (this.instead(-1).length || this.has(p.seat, "BC17")) this.stack.push({ t: "connected", seat });
      else this.connect(seat);
    }
    // 22.1.2: the player orders two effects of the same declaration
    if (this.has(p.seat, "BC17") && ["gain", "bold", "connected"].includes(this.stack.at(-1)!.t)) this.stack.push({ t: "farseers", seat, early: true });
  }
  /** A Court entry for `card`, with no agents on it. */
  seated(card: Court) {
    return { card, agents: Array(this.n).fill(0) };
  }
  /** Connected: `seat` draws and secures the top card of the Court deck, without its Prelude action this turn. */
  connect(seat: number, instead?: number) {
    const card = instead === undefined ? this.courtDeck[0] : this.court[instead].card;
    if (!card) return;
    this.secure(seat, -1, "captives", instead);
    if (this.turn?.seat === seat) return;
    const next = this.stack.findLast((t) => t.t === "turn" && t.seat === seat) as Extract<Task, { t: "turn" }> | undefined;
    if (next) next.secured = [...(next.secured ?? []), card.id];
  }
  /** Generous: a Feastbringer declares only with a Guild card to give. */
  canDeclare(seat: number) {
    const p = this.players[seat];
    return !this.is(p.seat, "LEAD07") || p.guild.length > 0;
  }

  /** The system of a battle that's on, before its dice, or -1. */
  braced() {
    const top = this.stack.at(-1);
    return top?.t === "railgun" ? top.c.system : -1;
  }
  /** Whether an action now would find an `r` in the supply. A pip ends the Prelude first, which returns what it spent (8.1). */
  stocked(r: Resource) {
    return this.supply[r] > 0 || (this.stack.at(-1)?.t === "act" && this.turn!.spent.includes(r));
  }
  /** The concrete actions `seat` could take now, of the `allowed` kinds, including Guild cards' new actions. With `any`, it can stop at the first system that offers one. */
  actions(seat: number, allowed: readonly Action[], any = false, out: Choice[] = []): Choice[] {
    const p = this.players[seat];
    const turn = this.turn!;
    for (const a of allowed) {
      if (any && out.length) return out;
      if (a === "tax") {
        const gate = this.feature?.gate;
        if (gate !== undefined && this.ships(gate, seat) && !turn.taxed.includes(`${gate}.-1`)) out.push({ kind: "tax", system: gate, slot: -1, as: "psionic" });
        if (this.feature?.covered && this.controls(VOID, seat) && !turn.taxed.includes(`${VOID}.-1`)) for (const as of RESOURCES) out.push({ kind: "tax", system: VOID, slot: -1, as });
        const callow = this.is(p.seat, "LEAD04");
        // Inspiring and Principled
        const anarchist = this.is(p.seat, "LEAD13");
        const cruel = p.lore.length > 0 && this.knows(p.seat, "L23") && this.live("warlord");
        // Empath's Bond, which Callow limits to cities the Upstart controls (Upstart FAQ)
        const bond = !callow && this.bonded(seat);
        for (let s = 0; s < this.buildings.length; s++) {
          const bs = this.buildings[s];
          for (let slot = 0; slot < bs.length; slot++) {
            const b = bs[slot];
            const spent = !cruel && turn.taxed.length > 0 && turn.taxed.includes(`${s}.${slot}`);
            if (b?.kind !== "city") {
              if (!b && !spent && anarchist && slot < SLOTS[s] && this.ships(s, seat)) out.push({ kind: "tax", system: s, slot });
              continue;
            }
            const own = b.owner === seat;
            const ruled = own ? !anarchist && (!callow || this.controls(s, seat)) : this.controls(s, seat) || (anarchist && !this.ownerless(b.owner) && this.ships(s, seat) > 0);
            const loyal = !ruled && !own && bond;
            if (!spent && (ruled || loyal) && (!(own || loyal) || this.taxable(seat))) {
              const types = TYPE[s] ? [] : this.gateTypes(s);
              const tax: Of<"tax"> = loyal ? { kind: "tax", system: s, slot, loyal } : { kind: "tax", system: s, slot };
              if (!types.length) out.push(tax);
              else for (const as of types) out.push({ ...tax, as });
            }
            const o = this.players[b.owner];
            if (o && b.owner !== seat && this.has(p.seat, "BC23") && this.controls(s, seat)) {
              for (const as of TYPE[s] ? [this.planet(s)!] : this.gateTypes(s))
                for (const { r, slot: from } of this.usable(b.owner))
                  if (r === as)
                    for (const { r: give, slot: pay } of this.usable(seat))
                      if (!this.owned(b.owner, give)) out.push({ kind: "trade", system: s, slot, give, ...(TYPE[s] ? {} : { as }), ...(from !== undefined && { from }), ...(pay !== undefined && { pay }) });
            }
          }
        }
      }
      if (a === "build") {
        const bond = this.bonded(seat);
        for (let s = 0; s < this.buildings.length; s++) {
          if (this.blocked[s]) continue;
          if (SLOTS[s] && this.buildings[s].includes(null) && this.founds(s, seat)) {
            if (p.cities) out.push({ kind: "build", system: s, piece: "city" });
            if (p.starports) out.push({ kind: "build", system: s, piece: "starport" });
          }
          if (!p.ships) continue;
          let ports = 0;
          for (const b of this.buildings[s]) if (b?.kind === "starport" && (b.owner === seat || bond)) ports++;
          for (const x of turn.built) if (x === s) ports--;
          if (ports > 0) out.push({ kind: "build", system: s, piece: "ship" });
        }
        if (p.lore.length) out.push(...this.builds(seat));
        if (this.feature?.row) this.buildings.forEach((bs, s) => bs.forEach((b, slot) => b && !b.damaged && this.ownerless(b.owner) && this.controls(s, seat) && out.push({ kind: "unearth", system: s, slot })));
        if (this.has(p.seat, "BC02") && this.stocked("material")) out.push({ kind: "manufacture" });
        if (this.has(p.seat, "BC09") && this.stocked("fuel")) out.push({ kind: "synthesize" });
        if (this.has(p.seat, "BC12") && (this.jails(seat) || this.trove?.crates?.[seat].length)) out.push({ kind: "pressgang" });
      }
      if (this.vaults && p.guild.length) this.jobs(seat, a, out);
      if (a === "move" && this.politics === "conniving")
        this.court.forEach(({ agents }, from) => {
          if (agents[seat]) for (const to of [from - 1, from + 1]) if (this.court[to]) out.push({ kind: "shift", from, to });
        });
      if (a === "repair")
        for (let s = 0; s < this.buildings.length; s++) {
          if (this.damaged[s][seat]) out.push({ kind: "repair", system: s, piece: "ship" });
          let city = false;
          let starport = false;
          for (const b of this.buildings[s])
            if (b?.owner === seat && b.damaged) {
              if (b.kind === "city") city = true;
              else starport = true;
            }
          if (city) out.push({ kind: "repair", system: s, piece: "city" });
          if (starport) out.push({ kind: "repair", system: s, piece: "starport" });
          // Prune
          if (this.knows(p.seat, "L10"))
            for (let slot = 0; slot < SLOTS[s]; slot++) {
              const b = this.buildings[s][slot];
              if (b?.owner === seat && (b.kind === "city" ? p.starports : p.cities)) out.push({ kind: "prune", system: s, slot });
            }
        }
      if (a === "move") {
        for (let s = 0; s < this.systems; s++) {
          const f = this.fresh[s][seat];
          const d = this.damaged[s][seat];
          if (!f && !d) continue;
          if (any && this.adj[s].length) return [{ kind: "move", from: s, to: this.adj[s][0], fresh: f ? 1 : 0, damaged: f ? 0 : 1 }];
          this.moves(seat, s, f, d, out);
        }
        if (p.lore.length) this.maneuvers(seat, out);
      }
      if (a === "battle") {
        const homeless: boolean[] = [];
        // Wary and Raider Exosuits
        const wary = this.is(p.seat, "LEAD11");
        const sides = this.n + +!!this.feature?.row;
        const exo = p.lore.length > 0 && this.knows(p.seat, "L17");
        // Railgun Arrays may have destroyed the last ship, and Committed's and Gatekeepers' dice need none
        const braced = this.braced();
        for (let s = 0; s < this.systems; s++) {
          const ships = this.ships(s, seat);
          if (!ships && s !== braced) continue;
          const dice = ships + this.extraDice(seat, s);
          // Committed
          const extra = this.is(p.seat, "LEAD05") ? 2 : 1;
          for (let def = 0; def < sides; def++) {
            if (def === seat || !this.present(s, def)) continue;
            const least = extra === 1 && this.drills(seat, s, def) ? 0 : extra;
            // Hidden Harbors
            const harbor = this.knows(def, "L05") && this.buildings[s].some((b) => b?.owner === def && b.kind === "starport" && !b.damaged);
            const built = this.buildings[s].some((b) => b && (b.owner === def || this.ownerless(b.owner)));
            const raids = !harbor && (built || (homeless[def] ??= !this.buildings.some((bs) => bs.some((b) => b?.owner === def))));
            const most = raids ? 6 : exo && !built ? 1 : 0;
            for (let x = 0; x <= Math.min(6, dice); x++)
              for (let y = wary ? x : 0; x + y <= dice && y <= 6; y++)
                for (let z = 0; x + y + z <= dice && z <= most; z++) if (x + y + z >= least) out.push({ kind: "battle", system: s, defender: def, assault: x, skirmish: y, raid: z });
          }
          if (any && out.length) return out;
        }
        // Fire Rifles
        if (this.knows(p.seat, "L02"))
          for (let s = 0; s < this.systems; s++) {
            if (!this.fresh[s][seat]) continue;
            for (const target of this.adj[s]) for (let def = 0; def < sides; def++) if (def !== seat && this.present(target, def)) this.fires(seat, s, target, def, out);
          }
        if (this.has(p.seat, "BC14")) {
          const weapons = this.weapons(p);
          this.court.forEach(({ agents }, card) => {
            const rivals = agents.reduce((x, k, o) => x + (o === seat ? 0 : k), 0);
            if (rivals && rivals < weapons) out.push({ kind: "abduct", card });
          });
        }
      }
      if (a === "influence") {
        if (p.agents) this.court.forEach((_, i) => out.push({ kind: "influence", card: i }));
        if (this.has(p.seat, "BC12") && this.jails(seat)) out.push({ kind: "execute" });
      }
      if (a === "secure")
        this.court.forEach((_, card) => {
          if (!this.securable(seat, card)) return;
          out.push({ kind: "secure", card });
          for (const instead of this.instead(card)) out.push({ kind: "secure", card, instead });
        });
    }
    return out;
  }
  /** Whether `seat` has the most agents on Court card `i`. */
  securable(seat: number, i: number) {
    const { card, agents } = this.court[i];
    // Paranoid
    if (agents[seat] === 1 && card.kind === "guild" && this.is(seat, "LEAD08")) return false;
    return agents[seat] > 0 && agents.every((k, o) => o === seat || k < agents[seat]);
  }

  /** The second Court deck's new actions that stand in for `a`. */
  jobs(seat: number, a: Action, out: Choice[]) {
    const p = this.players[seat];
    for (const { id: card } of p.guild) {
      const r = SMUGGLERS[card];
      if (r && a === "move" && this.supply[r]) out.push({ kind: "use", card });
      if (r && a === "influence" && p.ships) for (let s = 0; s < SYSTEMS; s++) if (TYPE[s] && !this.blocked[s] && this.planet(s) === r) out.push({ kind: "use", card, system: s });
      if (card === "KC11" && a === "battle") {
        if (this.supply.weapon) out.push({ kind: "use", card });
        for (const c of this.options({ t: "rob", seat, what: "weapon", n: 1, optional: false }) ?? []) if (c.kind === "steal") out.push({ kind: "use", card, target: c.from, slot: c.slot });
      }
      if (card === "KC16" && a === "secure") for (const q of this.players) if (q.seat !== seat && q.captives[seat] && q.agents) out.push({ kind: "use", card, target: q.seat });
    }
  }
  /** AutoClerk: whether `turn`'s pips are a Construction card's. A Mandate that Pivots isn't one. */
  clerk(turn: Turn) {
    return this.vaults && turn.suit === "construction" && this.has(turn.seat, "KC05") && !this.played.some((x) => x.seat === turn.seat && x.up && x.card.mandate);
  }

  /** The standard actions `turn`'s pips allow. */
  allowed(turn: Turn): readonly Action[] {
    const allowed = turn.weapon && !ACTIONS[turn.suit].includes("battle") ? [...ACTIONS[turn.suit], "battle" as const] : ACTIONS[turn.suit];
    return this.clerk(turn) ? [...allowed, "tax"] : allowed;
  }

  /** Builds from lore: Gate Ports, Gate Stations, Cloud Cities, Summon and Nurture. */
  builds(seat: number): Choice[] {
    const p = this.players[seat];
    const out: Choice[] = [];
    // Warlord's Cruelty
    const cruel = this.knows(p.seat, "L23") && this.live("warlord");
    // Annex
    const annex = this.knows(p.seat, "L26") && this.live("tyrant");
    for (let s = 0; s < this.buildings.length; s++) {
      if (this.blocked[s]) continue;
      const bs = this.buildings[s];
      if (annex && this.controls(s, seat)) bs.forEach((b, slot) => b && (b.kind === "city" ? p.cities : p.starports) && out.push({ kind: "annex", system: s, slot }));
      if (isGate(s) && this.founds(s, seat)) {
        if (p.starports && this.knows(p.seat, "L08") && !bs.some((b) => b?.kind === "starport")) out.push({ kind: "build", system: s, piece: "starport" });
        if (p.cities && this.knows(p.seat, "L11") && !bs.some((b) => b?.kind === "city")) out.push({ kind: "build", system: s, piece: "city" });
      }
      if (this.knows(p.seat, "L09") && SLOTS[s] && bs.length === SLOTS[s] && p.cities && this.founds(s, seat)) {
        const r = this.planet(s)!;
        // the slots that cost a raid different keys, since losing a resource doesn't rearrange the rest
        const loyal = p.guild.some((c) => LOYAL[c.id] === r);
        const slots = p.slots
          .flatMap((x, i) => (x && (x === r || loyal) && !p.slots.some((y, j) => j < i && y === x && RAID[j] === RAID[i]) ? [i] : []))
          .concat(this.stores(seat).filter((slot) => loyal || this.loot(seat, slot) === r));
        for (const slot of slots) out.push({ kind: "build", system: s, piece: "city", cloud: true, ...((slots.length > 1 || slot >= CRATES || p.slots[slot] !== r) && { slot }) });
      }
      if (this.knows(p.seat, "L01") && !this.turn!.summoned && p.ships && this.urban(s) && this.controls(s, seat)) out.push({ kind: "build", system: s, piece: "ship", summon: true });
      if (this.knows(p.seat, "L10"))
        bs.forEach((b, slot) => {
          if (b?.owner !== seat || b.kind !== "city" || (!cruel && this.turn!.taxed.includes(`${s}.${slot}`)) || !this.taxable(seat)) return;
          // Callow, and Principled: Nurture taxes a Loyal city
          if ((this.is(p.seat, "LEAD04") && !this.controls(s, seat)) || this.is(p.seat, "LEAD13")) return;
          if (TYPE[s] || !this.gateTypes(s).length) out.push({ kind: "nurture", system: s, slot });
          else for (const as of this.gateTypes(s)) out.push({ kind: "nurture", system: s, slot, as });
        });
    }
    return out;
  }
  /** Moves from lore: Force Beams' Guide and Survival Overrides' Martyr. */
  maneuvers(seat: number, out: Choice[]) {
    const p = this.players[seat];
    const crewed = (s: number) => {
      for (let o = 0; o < this.navies(); o++) if (this.ships(s, o) && this.guidable(seat, o, this.ships(s, seat))) return true;
      return false;
    };
    // the Twisted Passage: into it, not out of it (card FAQ)
    if (this.knows(p.seat, "L16"))
      for (let s = 0; s < this.buildings.length; s++) {
        if (!this.port(seat, s)) continue;
        for (const x of this.adj[s]) {
          if (crewed(s) && s < this.systems) out.push({ kind: "guide", from: s, to: x });
          if (x < this.systems && crewed(x) && !this.port(seat, x)) out.push({ kind: "guide", from: x, to: s });
        }
      }
    if (this.knows(p.seat, "L18"))
      for (let s = 0; s < this.fresh.length; s++) {
        if (!this.loose(s, seat)) continue;
        out.push({ kind: "martyr", system: s });
        for (let o = 0; o < this.navies(); o++) {
          if (o === seat) continue;
          if (this.loose(s, o)) out.push({ kind: "martyr", system: s, owner: o });
          if (this.damaged[s][o]) out.push({ kind: "martyr", system: s, owner: o, damaged: true });
        }
      }
  }
  /** Lore's Prelude actions. */
  rites(seat: number, out: Choice[]) {
    const p = this.players[seat];
    const turn = this.turn!;
    for (const card of p.lore) if (CLEARS[card]) out.push({ kind: "prelude", card, clear: true });
    if (this.knows(p.seat, "L24") && this.live("warlord") && this.actions(seat, ["influence"], true).some(standard))
      for (const { owner: target, k: slot } of this.taken(seat)) out.push({ kind: "prelude", card: "L24", target, slot });
    if (this.knows(p.seat, "L25") && this.live("tyrant") && this.actions(seat, ["secure"], true).some(standard))
      for (const { owner: target, k } of this.jailed(seat)) out.push({ kind: "prelude", card: "L25", target, ...(k === SHIP && { slot: SHIP }) });
    if (this.knows(p.seat, "L27") && this.live("tycoon") && !turn.preludes && this.placeable(seat) && this.canDeclare(seat))
      for (const ambition of AMBITIONS) if (!this.live(ambition) && !this.barred(seat, ambition)) out.push({ kind: "prelude", card: "L27", ambition });
    if (this.knows(p.seat, "L28") && this.live("tycoon") && this.purse(seat, "material") + this.purse(seat, "fuel") && turn.charmed !== this.means(seat)) out.push({ kind: "prelude", card: "L28" });
  }
  /** What `seat` could use, as text, to tell whether it changed since they last used Tycoon's Charm. */
  means(seat: number) {
    return [...this.players[seat].slots.toSorted(), ...this.stores(seat).map((slot) => this.loot(seat, slot))].join();
  }
  /** How many `r` `seat` can use. */
  purse(seat: number, r: Resource) {
    let k = 0;
    for (const x of this.players[seat].slots) if (x === r) k++;
    return k;
  }
  /** A lore card's Prelude action. */
  rite(seat: number, c: Of<"prelude">) {
    const p = this.players[seat];
    if (c.clear) {
      this.unlearn(seat, c.card);
      for (const r of CLEARS[c.card]) this.calm(seat, r);
      return;
    }
    switch (c.card) {
      case "L24":
        this.relinquish(seat, c.target!, c.slot!);
        this.stack.push({ t: "free", seat, allowed: ["influence"], bare: true });
        return;
      case "L25":
        this.parole(seat, c.target!, c.slot ?? AGENT);
        this.restore(c.target!, c.slot ?? AGENT);
        this.stack.push({ t: "free", seat, allowed: ["secure"], bare: true });
        return;
      case "L27":
        for (const r of ["material", "fuel"] as const) this.strip(p.seat, r);
        return this.declare(seat, c.ambition!);
      case "L28":
        this.turn!.charmed = this.means(seat);
        this.stack.push({ t: "charm", seat, n: this.purse(seat, "material") + this.purse(seat, "fuel") });
        return;
    }
  }

  /** Prelude actions: spending resources, and Guild cards not secured in this Prelude. */
  preludes(seat: number): Choice[] {
    const p = this.players[seat];
    const turn = this.turn!;
    const out: Choice[] = [];
    const loyal = p.guild.flatMap((c) => (LOYAL[c.id] ? [LOYAL[c.id]] : []));
    p.slots.forEach((r, slot) => {
      if (!r || p.slots.some((x, i) => i < slot && x === r && RAID[i] === RAID[slot])) return;
      const from = out.length;
      for (const as of new Set([r, ...loyal])) {
        const barred = as === r && p.outrage.includes(r) && !loyal.includes(r);
        // a Relic that isn't Outraged secures any card anyway
        if (this.politics === "corrupt" && (barred || as !== "relic")) this.court.forEach((x, card) => x.card.suit === as && this.securable(seat, card) && out.push({ kind: "spend", slot, as, card }));
        if (barred) continue;
        if (as === "weapon" ? !turn.weapon && turn.pips > 0 && !ACTIONS[turn.suit].includes("battle") : this.actions(seat, this.grants(as), true).length) out.push({ kind: "spend", slot, as });
      }
      // "Can I spend resources in my Prelude without effect? Yes" (FAQ on 9.1)
      if (!out.slice(from).some((c) => c.kind === "spend" && c.card === undefined)) out.push({ kind: "spend", slot, as: r, empty: true });
    });
    const rivals = p.guild.length ? Array.from({ length: this.n }, (_, i) => i).filter((i) => i !== seat) : [];
    for (const [i, { id }] of p.guild.entries()) {
      if (turn.secured.includes(id)) continue;
      const card = id;
      if (INTERESTS[id]) for (let count = 1; count <= this.capacity(seat, INTERESTS[id]); count++) out.push({ kind: "prelude", card, count });
      else if (CARTELS[id] && rivals.some((v) => !this.guarded(v) && this.stealable(v, CARTELS[id])) && this.robs(seat, i, CARTELS[id])) out.push({ kind: "prelude", card });
      else if (UNIONS[id])
        this.played.forEach((x, target) => x.up && !x.card.event && x.card.suit === UNIONS[id] && !this.unions.some((u) => u.target === target && UNIONS[u.card.id]) && out.push({ kind: "prelude", card, target }));
      else if (id === "BC08" && p.ships) out.push({ kind: "prelude", card });
      if (MUSTER.includes(id) && p.ships) for (let s = 0; s < this.buildings.length; s++) if (this.controls(s, seat)) out.push({ kind: "prelude", card, system: s });
      if (id === "KC08")
        for (let count = 0; count <= Math.min(this.empty(p), this.supply.material); count++)
          for (let fuel = 0; count + fuel <= this.empty(p) && fuel <= this.supply.fuel; fuel++) if (count + fuel) out.push({ kind: "prelude", card, count, fuel });
      if (AUDITORS[id] && this.options({ t: "rob", seat, what: AUDITORS[id], n: 1, optional: false, cards: true })) out.push({ kind: "prelude", card });
      if (id === "BC16" && !turn.preludes && this.canSeize(seat)) out.push({ kind: "prelude", card });
      if (id === "BC17" && this.discard.length + this.faceup.length) out.push({ kind: "prelude", card });
      if (id === "BC20" && rivals.some((v) => this.players[v].guild.length || (!this.guarded(v) && RESOURCES.some((r) => this.stealable(v, r)))) && this.robs(seat, i, "any")) out.push({ kind: "prelude", card });
      if (id === "BC23" && (this.supply.material || this.supply.fuel || this.supply.weapon)) out.push({ kind: "prelude", card });
      if (id === "BC24" && p.guild.findIndex((c) => c.id === id) === i && turn.fenced < p.guild.filter((c) => c.id === id).length) {
        for (const { r, slot = p.slots.indexOf(r) } of this.usable(seat)) out.push({ kind: "prelude", card, slot });
        // with no Relic to gain, the player can't rearrange, so which copy goes matters (FAQ on 9.2.1)
        if (!this.supply.relic)
          p.slots.forEach((r, slot) => r && r !== "relic" && p.slots.indexOf(r) < slot && !p.slots.some((x, i) => i < slot && x === r && RAID[i] === RAID[slot]) && out.push({ kind: "prelude", card, slot }));
      }
    }
    // a card that says you may discard it to do something can simply be discarded (card FAQ)
    for (const c of p.guild) if (!turn.secured.includes(c.id) && discards(c)) out.push({ kind: "prelude", card: c.id, empty: true });
    if (p.lore.length) this.rites(seat, out);
    if (this.trove?.artifacts.some((a) => a.id === "KA09" && a.seat === seat && !a.used)) {
      if (this.chapter >= 4 || AMBITIONS.some((a) => this.live(a))) out.push({ kind: "prelude", card: "KA09" });
      if (this.placeable(seat) && this.canDeclare(seat)) for (const ambition of AMBITIONS) out.push({ kind: "prelude", card: "KA09", ambition });
    }
    return out;
  }

  /** What `t` asks of its seat, or null when it runs on its own. */
  options(t: Task): Choice[] | null {
    switch (t.t) {
      case "mulligan":
        return [
          { kind: "mulligan", redraw: false },
          { kind: "mulligan", redraw: true },
        ];
      case "lead": {
        const p = this.players[this.initiative];
        if (!p.hand.length) return null;
        const free = this.placeable(this.initiative) && this.canDeclare(this.initiative);
        const permits = this.court.flatMap((c) => this.print(c.card.id)?.court?.declare ?? []);
        const side = (card: Card) => (card.faithful ? card.suit : undefined);
        const choices = (card: Card) => (permits.length ? [...new Set([...this.declarables(card, side(card)), ...permits])] : this.declarables(card, side(card)));
        return [
          ...this.sided(this.distinct(p.hand), this.artifact("KA12")?.seat === p.seat).flatMap((card): Choice[] => [
            { kind: "lead", card, declare: null },
            ...(free ? choices(card).map((declare): Choice => ({ kind: "lead", card, declare })) : []),
          ]),
          { kind: "pass" },
        ];
      }
      case "follow": {
        const p = this.players[t.seat];
        if (!p.hand.length) return null;
        const lead = this.lead!;
        const hand = this.sided(this.distinct(p.hand));
        // Last Testament: the side away from the Doctrine's is a Pivot
        const other = this.artifact("KA12")?.seat === t.seat ? this.sided(this.distinct(p.hand), true).slice(hand.length) : [];
        const out = hand.flatMap((card): Choice[] => [
          ...(!this.truce && (card.suit === lead.suit || lead.mandate) && !card.mandate && card.number > this.leadNumber ? [{ kind: "play", card, mode: "surpass" } as const] : []),
          { kind: "play", card, mode: "copy" },
          ...(card.suit !== lead.suit ? [{ kind: "play", card, mode: "pivot" } as const] : []),
        ]);
        return [...out, ...other.map((card): Choice => ({ kind: "play", card, mode: "pivot" }))];
      }
      case "seize": {
        const p = this.players[t.seat];
        // the Firebrand's Seizing card
        const r = this.trove?.seizing?.shown;
        const provoke: Choice[] = r && !p.outrage.includes(r) ? [{ kind: "outrage", resource: r }] : [];
        if (!this.canSeize(t.seat) || !(p.hand.length || provoke.length)) return null;
        // Galactic Bards: declaring may come first (card FAQ)
        const under = this.stack.at(-2);
        const bards = under?.t === "turn" && this.placeable(t.seat) && this.canDeclare(t.seat) ? this.bards(under) : [];
        // Crafty
        const crafty =
          this.is(p.seat, "LEAD22") && under?.t === "turn" && under.mode !== "surpass" && !this.truce
            ? this.sided(p.hand)
                .filter((x) => x.suit === this.lead!.suit && x.number > this.leadNumber)
                .map((card): Choice => ({ kind: "seize", card, reveal: true }))
            : [];
        return [{ kind: "seize", card: null }, ...this.distinct(p.hand).map((card): Choice => ({ kind: "seize", card })), ...provoke, ...crafty, ...bards.map((ambition): Choice => ({ kind: "declare", ambition }))];
      }
      case "act": {
        const turn = this.turn!;
        const out: Choice[] = turn.prelude ? this.preludes(t.seat) : [];
        if (turn.pips > 0) {
          const allowed = this.allowed(turn);
          if (this.is(t.seat, "LEAD19") && turn.suit === "construction") out.push(...this.actions(t.seat, allowed).filter((c) => c.kind !== "repair"));
          else this.actions(t.seat, allowed, false, out);
          // Tactical and Charismatic, first
          const pair = PAIRS[this.players[t.seat].leader!];
          if (pair && copyOrPivot(turn.mode) && allowed.includes(pair[1]) && this.actions(t.seat, [pair[0]]).some((c) => standard(c) && this.leaves(t.seat, c, pair[1]))) out.push({ kind: "first", action: pair[0] });
        }
        out.push({ kind: "done" });
        return out;
      }
      case "free": {
        const then = this.paired();
        const out = this.actions(t.seat, t.allowed).filter((c) => (!t.bare || standard(c)) && (t.paired ? c.kind === t.allowed[0] : !then || this.leaves(t.seat, c, then)));
        return out.length ? (t.may ? [{ kind: "stop" }, ...out] : out) : null;
      }
      case "extra": {
        const out = this.actions(t.seat, t.allowed).filter((c) => (!t.bare || standard(c)) && (!t.like || alike(c, t.like)));
        return out.length ? [{ kind: "stop" }, ...out] : null;
      }
      case "catapult": {
        const then = this.paired();
        const out: Choice[] = [{ kind: "stop" }];
        if (t.hops < 30 || then) this.moves(t.seat, t.at, t.fresh, t.damaged, out);
        if (!then) return out;
        // a Tactical move can't stop short of its battle, so after 30 hops it takes the shortest way there
        if (t.hops >= 30)
          for (let left = 0; left < this.fresh.length; left++) {
            const near = out.filter((c) => this.leaves(t.seat, c, then, left));
            if (near.length) return near[0].kind === "stop" ? [near[0]] : near;
          }
        return out.filter((c) => this.leaves(t.seat, c, then));
      }
      case "sprint": {
        const then = this.paired();
        const out: Choice[] = [];
        for (const [from, fresh] of t.moved) this.moves(t.seat, from, fresh, 0, out);
        // only the Loyal ships that just moved (card FAQ)
        const legal = out.filter((c) => c.kind === "move" && !c.imperial && !c.judged);
        if (!legal.length) return null;
        legal.unshift({ kind: "stop" });
        return then ? legal.filter((c) => this.leaves(t.seat, c, then)) : legal;
      }
      case "draft": {
        const p = this.players[t.seat];
        return [...(p.leader ? [] : this.leaders!), ...(p.lore.length < this.lores ? this.lore : [])].map((card): Choice => ({ kind: "draft", card }));
      }
      case "learned":
        return t.cards.map((card): Choice => ({ kind: "draft", card }));
      case "recasts":
        return t.cards.length > 1 ? t.cards.map((card) => ({ kind: "recast", card })) : null;
      case "torpedo": {
        const counts = t.raid ? this.battle!.raided! : this.battle!.assault!;
        const out: Choice[] = [];
        const dice = Array(6).fill(0);
        const pick = (k: number, left: number) => {
          if (k === ASSAULT.length) return out.push(t.raid ? { kind: "torpedo", dice: dice.slice(), raid: true } : { kind: "torpedo", dice: dice.slice() });
          const f = ASSAULT[k];
          for (let n = 0; n <= Math.min(left, counts[f]); n++) {
            dice[f] = n;
            pick(k + 1, left - n);
          }
          dice[f] = 0;
        };
        pick(0, t.max);
        return out;
      }
      case "beloved": {
        const b = this.battle!;
        const took = this.trophied(this.players[b.attacker]) > t.trophies;
        if (!took || !this.players[t.seat].agents) return null;
        return [{ kind: "stop" }, ...this.court.map((_, card): Choice => ({ kind: "influence", card }))];
      }
      case "bold": {
        if (!this.players[t.seat].agents) return null;
        const out: Choice[] = [{ kind: "stop" }];
        this.court.forEach((_, card) => !t.done.includes(card) && out.push({ kind: "influence", card }));
        return out.length > 1 ? out : null;
      }
      case "gain":
        if (t.of) return t.of.some((r) => this.supply[r]) ? t.of.filter((r) => this.supply[r]).map((resource) => ({ kind: "gain", resource })) : null;
        return [{ kind: "stop" }, ...RESOURCES.filter((r) => this.supply[r]).map((resource): Choice => ({ kind: "gain", resource }))];
      case "disarm": {
        const { slots } = this.players[t.seat];
        const cost = (slot: number) => slots[slot] && RAID[slot];
        const out = slots.flatMap((r, slot) => (r === "weapon" && slots.findIndex((x, i) => x === r && cost(i) === cost(slot)) === slot ? [slot] : []));
        for (const slot of this.stores(t.seat)) if (this.loot(t.seat, slot) === "weapon") out.push(slot);
        return out.length ? out.map((slot) => ({ kind: "discard", resource: "weapon", slot })) : null;
      }
      case "give": {
        const p = this.players[t.seat];
        const rivals = this.players.filter((q) => q.seat !== t.seat);
        const least = Math.min(...rivals.map((q) => q.power));
        // rule 22.1.1 breaks a tie in turn order
        const to = this.order().find((s) => s !== t.seat && this.players[s].power === least)!;
        return p.guild.length ? p.guild.map((_, card) => ({ kind: "give", card, to })) : null;
      }
      case "reroll": {
        const out: Choice[] = [];
        for (let hits = 0; hits <= t.hits; hits++) for (let blanks = 0; blanks <= t.blanks && hits + blanks <= t.max; blanks++) out.push({ kind: "reroll", hits, blanks });
        return out;
      }
      case "hits": {
        const { attacker, defender, system: s } = this.battle!;
        const targets: Target[] = [];
        const vaults: Of<"hit">[] = [];
        if (t.on === "attacker") {
          if (this.fresh[s][attacker]) targets.push("fresh");
          if (this.damaged[s][attacker]) targets.push("damaged");
          return targets.length ? targets.map((target) => ({ kind: "hit", target })) : null;
        }
        if (t.on === "ships") {
          if (this.fresh[s][defender]) targets.push("fresh");
          if (this.damaged[s][defender]) targets.push("damaged");
        }
        if (!targets.length)
          for (const b of this.buildings[s]) {
            if (b && b.owner !== defender && this.ownerless(b.owner)) vaults.push({ kind: "hit", target: b.damaged ? "damaged city" : "city", vault: true });
          }
        const out = [...vaults, ...(targets.length ? targets.map((target): Choice => ({ kind: "hit", target })) : this.aims(s, defender))];
        return out.length ? out : null;
      }
      case "raid": {
        const from = this.battle!.defender;
        if (!this.raiders() || this.ownerless(from)) return null;
        const d = this.players[from];
        const guarded = this.guarded(from);
        const out: Choice[] = [];
        if (!guarded) d.slots.forEach((r, slot) => r && RAID[slot] <= t.keys && this.copies(from, r).includes(slot) && out.push({ kind: "steal", from, slot }));
        d.guild.forEach((c, card) => c.keys !== 0 && (c.keys ?? 0) <= t.keys && (!guarded || c.id === "BC22") && out.push({ kind: "take", from, card }));
        for (const a of this.trove?.artifacts ?? []) if (a.seat === from && t.keys >= keysOf(a.id)) out.push({ kind: "pilfer", from, artifact: a.id });
        const legal = d.lore.length ? out.filter((c) => !this.honored(this.battle!.attacker, c)) : out;
        return legal.length ? [{ kind: "stop" }, ...legal] : null;
      }
      case "rob": {
        const out: Choice[] = [];
        for (let from = 0; from < this.n; from++) {
          if (from === t.seat) continue;
          const d = this.players[from];
          const guarded = this.guarded(from);
          if (t.what !== "guild" && !guarded) d.slots.forEach((r, slot) => r && (t.what === "any" || r === t.what) && this.copies(from, r).includes(slot) && out.push({ kind: "steal", from, slot }));
          const box = this.trove?.crates?.[from] ?? [];
          if (t.what !== "guild" && !guarded) box.forEach((r, i) => (t.what === "any" || r === t.what) && box.indexOf(r) === i && out.push({ kind: "steal", from, slot: CRATES + i }));
          if (t.what === "any" || t.what === "guild" || t.cards) d.guild.forEach((c, card) => c.keys !== 0 && (!t.cards || c.suit === t.what) && (!guarded || c.id === "BC22") && out.push({ kind: "take", from, card }));
        }
        const legal = this.players.some((q) => q.lore.length) ? out.filter((c) => (t.spared ? !(c.kind === "steal" && t.spared.includes(c.from)) : !this.honored(t.seat, c))) : out;
        // the last ones go whichever comes first
        const all =
          !t.optional &&
          !t.cards &&
          legal.length <= t.n &&
          legal.every((c) => c.kind === "steal") &&
          legal.length === this.players.reduce((k, q) => k + (q.seat === t.seat || this.guarded(q.seat) ? 0 : q.slots.filter((r) => r && (t.what === "any" || r === t.what)).length), 0);
        return legal.length ? (t.optional ? [{ kind: "stop" }, ...legal] : all ? legal.slice(0, 1) : legal) : null;
      }
      case "overflow": {
        const p = this.players[t.seat];
        if (!p.extra.length) return null;
        return [...new Set([...p.slots, ...p.extra].filter((r) => r !== null))].map((resource) => ({ kind: "discard", resource }));
      }
      case "arrange":
        return this.arrangements(this.players[t.seat]).map((slots) => ({ kind: "arrange", slots }));
      case "railgun": {
        const out = this.actions(this.battle!.attacker, ["battle"]).filter(
          (c): c is Of<"battle"> => c.kind === "battle" && c.system === t.c.system && c.defender === t.c.defender && !(c.imperial && !t.c.imperial) && !(c.judged && !t.c.judged),
        );
        // without a fleet the hit destroyed
        const same = out.filter((c) => !c.imperial === !t.c.imperial && !c.judged === !t.c.judged);
        return same.length ? same : out.length ? out : null;
      }
      case "ransack": {
        const out: Choice[] = [];
        this.court.forEach(({ agents }, card) => {
          if (!agents[t.victim]) return;
          out.push({ kind: "ransack", card });
          for (const instead of this.instead(card)) out.push({ kind: "ransack", card, instead });
        });
        return out.length ? out : null;
      }
      case "trophies":
        return Array.from({ length: t.n + 1 }, (_, count) => ({ kind: "trophies", owner: t.owner, count }));
      case "asking":
        return t.of.length ? t.of.map((of) => ({ kind: "hear", of })) : null;
      case "bribe": {
        const { slots } = this.players[t.seat];
        const from = slots.flatMap((r, slot) => (r === t.suit && !slots.some((x, i) => i < slot && x === r && RAID[i] === RAID[slot]) ? [slot] : []));
        return [{ kind: "stop" }, ...from.map((slot): Choice => ({ kind: "bribe", slot }))];
      }
      case "connected":
        if (!this.courtDeck.length) return null;
        return [{ kind: "secure", card: -1 }, ...this.instead(-1).map((instead): Choice => ({ kind: "secure", card: -1, instead }))];
      case "eliminated": {
        const p = this.players[t.seat];
        const alive = this.fresh.some((f, s) => f[t.seat] || this.damaged[s][t.seat]) || this.buildings.some((bs) => bs.some((b) => b?.owner === t.seat && b.kind === "starport"));
        if (alive || !p.ships) return null;
        const out: Choice[] = [];
        for (let s = 0; s < this.systems; s += 4) if (!this.blocked[s]) out.push({ kind: "gate", system: s });
        return out;
      }
      case "captives": {
        const p = this.players[t.seat];
        const out: Choice[] = [{ kind: "stop" }];
        p.captives.forEach((k, owner) => {
          if (!k) return;
          out.push({ kind: "captive", owner, resource: null });
          if (t.as === "pressgang") for (const resource of RESOURCES) if (this.supply[resource]) out.push({ kind: "captive", owner, resource });
        });
        if (t.as === "pressgang")
          for (const crate of new Set(this.trove?.crates?.[t.seat]))
            for (const resource of [null, ...RESOURCES]) if (!resource || this.supply[resource] || resource === crate) out.push({ kind: "captive", owner: t.seat, resource, crate });
        return out.length > 1 ? out : null;
      }
      case "declare":
        return this.placeable(t.seat) && this.canDeclare(t.seat) ? [...(t.must ? [] : [{ kind: "stop" } as const]), ...t.ambitions.map((ambition): Choice => ({ kind: "declare", ambition }))] : null;
      case "farseers": {
        const p = this.players[t.seat];
        const { of } = t;
        // the Feastbringer gave it away to declare
        if (!this.has(p.seat, "BC17")) return null;
        if (of !== undefined) return [{ kind: "stop" }, ...this.distinct(p.hand).flatMap((give) => this.distinct(this.players[of].hand).map((take): Choice => ({ kind: "swap", seat: of, give, take })))];
        const rivals = this.players.filter((q) => q.seat !== t.seat && q.hand.length);
        return rivals.length ? [...(t.early ? [{ kind: "stop" } as const] : []), ...rivals.map((q): Choice => ({ kind: "look", of: q.seat }))] : null;
      }
      case "toss":
        return [{ kind: "stop" }, ...this.distinct(this.players[t.seat].hand).map((card): Choice => ({ kind: "toss", card }))];
      case "uprising":
        return [0, 1, 2, 3, 4, 5].filter((c) => this.spot(c * 4) !== null).map((cluster) => ({ kind: "cluster", cluster }));
      case "landing":
        return [...new Set(t.systems)].map((system) => ({ kind: "land", system }));
      case "spreads":
        return [{ kind: "stop" }, ...RESOURCES.map((resource): Choice => ({ kind: "outrage", resource }))];
      case "song": {
        const out: Choice[] = [{ kind: "stop" }];
        for (let s = 0; s < this.systems; s++) if (this.controller(s) === t.seat) this.buildings[s].forEach((b, slot) => b?.kind === "city" && !this.ownerless(b.owner) && out.push({ kind: "liberate", system: s, slot }));
        return out.length > 1 ? out : null;
      }
      case "unearthed":
        return this.visionary(t.seat) ? [{ kind: "stop" }, { kind: "reroll", hits: +t.hit, blanks: +!t.hit }] : null;
      case "initiative":
        return this.canSeize(t.seat) ? [{ kind: "stop" }, { kind: "initiative" }] : null;
      case "ruthless": {
        const { c } = t;
        const out: Choice[] = [{ kind: "stop" }];
        // the repeat may take another of a Gate Stations city's types, and the player says which starport built
        if (c.kind !== "build") for (const as of c.as && !TYPE[c.system] ? this.gateTypes(c.system) : [c.as]) out.push(as ? { ...c, as } : c);
        else {
          const yards = this.buildings[c.system].flatMap((b, i) => (b?.kind === "starport" && (b.owner === t.seat || this.bonded(t.seat)) ? [i] : []));
          const [first] = yards.map((i) => this.buildings[c.system][i]!);
          const mixed = yards.some((i) => this.buildings[c.system][i]!.damaged !== first.damaged || this.buildings[c.system][i]!.owner !== first.owner);
          if (mixed) for (const yard of yards) out.push({ ...c, yard });
          else out.push(c);
        }
        return out;
      }
      case "mythic": {
        const out: Choice[] = [{ kind: "stop" }];
        const p = this.players[t.seat];
        for (const resource of RESOURCES) {
          const slots = p.slots.flatMap((x, i) => (x === resource && !p.slots.some((y, j) => j < i && y === x && RAID[j] === RAID[i]) ? [i] : []));
          if (slots.length > 1) for (const slot of slots) out.push({ kind: "mythic", resource, slot });
          else if (slots.length) out.push({ kind: "mythic", resource });
          if (this.supply[resource] && p.guild.some((x) => CARTELS[x.id] === resource)) out.push({ kind: "mythic", resource, cartel: true });
        }
        return out.length > 1 ? out : null;
      }
      case "sensors": {
        const out: Choice[] = [];
        for (const x of this.adj[t.system]) if (this.fresh[x][t.seat] && !t.done.includes(x)) this.moves(t.seat, x, this.fresh[x][t.seat], 0, out);
        const legal = out.filter((c) => c.kind === "move" && c.to === t.system && !c.damaged && !c.imperial && !c.judged);
        return legal.length ? [{ kind: "stop" }, ...legal] : null;
      }
      case "guide": {
        const then = this.paired();
        const out = this.guides(t);
        return then ? (out?.filter((c) => this.leaves(t.seat, c, then)) ?? null) : out;
      }
      case "charm": {
        const out: Choice[] = [{ kind: "stop" }];
        for (const give of ["material", "fuel"] as const)
          for (const { r, slot } of this.usable(t.seat)) if (r === give) for (const gain of RESOURCES) if (this.supply[gain] || gain === give) out.push({ kind: "charm", give, gain, ...(slot !== undefined && { slot }) });
        return out.length > 1 ? out : null;
      }
      case "when":
        return this.powers(t);
      case "again": {
        const { system, slot } = t;
        return t.types.length ? t.types.map((as): Choice => ({ kind: "tax", system, slot, as })) : [{ kind: "tax", system, slot }];
      }
      case "spare":
        // an earlier Outrage may have used it
        return this.has(t.seat, "KC19") ? [{ kind: "stop" }, { kind: "use", card: "KC19" }] : [{ kind: "stop" }];
      case "scoring":
        return [{ kind: "stop" }, { kind: "use", card: "KC22" }];
      case "muster": {
        const ports = this.berths(t.seat);
        for (let s = t.from; s < this.fresh.length && ports.length; s++) {
          const [f, d] = [this.loose(s, t.seat), this.damaged[s][t.seat]];
          const out: Choice[] = [{ kind: "stop" }];
          for (const to of ports)
            if (to !== s) for (let fresh = 0; fresh <= f; fresh++) for (let damaged = 0; damaged <= d; damaged++) if (fresh + damaged) out.push({ kind: "use", card: "KC09", system: s, to, fresh, damaged });
          if (out.length > 1) return out;
        }
        return null;
      }
      case "hoard":
        return [{ kind: "stop" }, ...RESOURCES.filter((r) => this.supply[r]).map((resource): Choice => ({ kind: "gain", resource }))];
      case "propaganda": {
        const steals = this.options({ t: "rob", seat: t.seat, what: "guild", n: 1, optional: false })?.filter((c) => c.kind === "take" && this.players[c.from].guild[c.card].suit === "weapon") ?? [];
        const pile = (cards: Court[]) => cards.filter((c) => c.suit === "weapon").map((c): Choice => ({ kind: "fetch", card: c.id }));
        const out = [...steals, ...pile(this.courtDiscard)];
        const all = t.search ? [...out, ...pile(this.courtDeck)] : out.length ? out : pile(this.courtDeck);
        return all.length ? all : null;
      }
      case "riots": {
        if (t.left) {
          // each tax takes an agent while Tax Riots is in the Court, so a player short of them picks the cities
          if (!t.left.length || !this.taxable(t.seat)) return null;
          const short = this.sitting("tax") === "agent" && this.players[t.seat].agents < t.left.length;
          return t.left.slice(0, short ? undefined : 1).flatMap(([system, slot]): Choice[] => {
            const types = TYPE[system] ? [] : this.gateTypes(system);
            return types.length ? types.map((as): Choice => ({ kind: "tax", system, slot, as })) : [{ kind: "tax", system, slot }];
          });
        }
        return this.dues(t.seat).length ? [{ kind: "stop" }, { kind: "use", card: "KC28" }] : null;
      }
      case "strikes": {
        const p = this.players[t.seat];
        if (!p.ships) return null;
        const out: Choice[] = [{ kind: "stop" }];
        for (const s of new Set(this.berths(t.seat))) if (this.idle(t.seat, s, [...(this.turn?.built ?? []), ...(this.turn ? [] : t.done)]) > 0) out.push({ kind: "build", system: s, piece: "ship" });
        return out.length > 1 ? out : null;
      }
      default:
        return this.trove ? this.offers(t) : null;
    }
  }

  /** What the new leaders' and artifacts' tasks ask. */
  offers(t: Task): Choice[] | null {
    const trove = this.trove!;
    switch (t.t) {
      case "heir":
        return trove.offers[t.seat].leaders.map((card) => ({ kind: "draft", card }));
      case "archives":
        return [...this.lore.map((card): Choice => ({ kind: "draft", card })), ...(trove.stack.length ? [{ kind: "gather" } as const] : [])];
      case "gathering":
        return trove.stack.map((card) => ({ kind: "slip", card }));
      case "prophesy":
        return AMBITIONS.map((ambition) => ({ kind: "prophesy", ambition }));
      case "prophecy":
        return [{ kind: "stop" }, { kind: "use", card: "KA10" }];
      case "placing":
        return [{ kind: "stop" }, { kind: "use", card: "KA07" }];
      case "lobby":
        return t.n > 0 && this.players[t.seat].agents ? [{ kind: "stop" }, ...this.court.map((_, card): Choice => ({ kind: "influence", card }))] : null;
      case "reap": {
        if (t.n <= 0) return null;
        const steals = this.options({ t: "rob", seat: t.seat, what: t.r, n: 1, optional: false }) ?? [];
        const out: Choice[] = [{ kind: "stop" }, ...(this.supply[t.r] ? [{ kind: "gain", resource: t.r } as const] : []), ...steals];
        return out.length > 1 ? out : null;
      }
      case "repatriate": {
        if (t.n <= 0) return null;
        const { trophies, captives } = this.players[t.from];
        const out: Choice[] = [];
        trophies.forEach((row, owner) => row.forEach((k, piece) => k && out.push({ kind: "repatriate", from: t.from, owner, piece })));
        captives.forEach((k, owner) => k && out.push({ kind: "repatriate", from: t.from, owner }));
        for (const crate of new Set(trove.crates?.[t.from])) out.push({ kind: "repatriate", from: t.from, owner: t.from, crate });
        return out.length ? out : null;
      }
      case "keep":
        return [...new Set(this.artifact("KA01")!.resources)].map((resource) => ({ kind: "keep", resource }));
      case "tithe": {
        const held = this.tender(t.seat);
        return held.length ? held.map(({ r, slot }) => ({ kind: "discard", resource: r, ...((slot >= CRATES || this.copies(t.seat, r).length > 1) && { slot }) })) : null;
      }
      case "inquire": {
        const rivals = this.order().filter((of) => of !== t.seat);
        return [
          { kind: "stop" },
          ...rivals.flatMap((of): Choice[] => [
            ...[...SUITS, ...(trove.creed ? (["zeal"] as const) : [])].map((suit): Choice => ({ kind: "inquire", of, suit })),
            ...[1, 2, 3, 4, 5, 6, 7].map((number): Choice => ({ kind: "inquire", of, number })),
          ]),
        ];
      }
      case "yield":
        return this.players[t.seat].hand.filter((c) => asked(c, t)).map((card) => ({ kind: "slip", card }));
      case "return":
        return this.players[t.seat].hand.map((card) => ({ kind: "slip", card }));
      case "creed":
        return [{ kind: "creed", side: "zeal" }, { kind: "creed", side: "wisdom" }]; // prettier-ignore
      case "stoke":
        return trove.seizing!.stack.map((resource) => ({ kind: "stoke", resource }));
      default:
        return null;
    }
  }
  /** The artifact `id` in play. */
  artifact(id: string) {
    return this.trove?.artifacts.find((a) => a.id === id);
  }
  /** Artifact `id` leaves play. */
  shed(id: string) {
    this.trove!.artifacts = this.trove!.artifacts.filter((a) => a.id !== id);
  }
  /** Whether Emperor's Writ scores the undeclared ambitions this chapter. */
  writ() {
    return !!this.artifact("KA08")?.used;
  }
  /** What the Fated Leaders bring "when chosen". */
  zealous() {
    const trove = this.trove!;
    for (const seat of this.order().reverse())
      switch (this.players[seat].leader) {
        case "LEAD23": {
          const out = shuffle(deck(this.n), this.rng).slice(0, 6);
          trove.creed = { side: "zeal", ideals: AMBITIONS.map(() => (this.rng() < 0.5 ? "zeal" : "wisdom")), out };
          trove.artifacts.push({ id: "KA12", seat, resources: [], tucked: [], secret: null, shown: false, adding: false, used: false, scored: [] });
          // the stack comes from the action deck, which now has the Faithful cards
          trove.stack = shuffle(this.cards(), this.rng).slice(0, trove.stack.length);
          this.stack.push({ t: "creed", seat });
          break;
        }
        case "LEAD24":
          trove.seizing = { shown: null, stack: [...RESOURCES] };
          this.stack.push({ t: "stoke", seat });
          break;
        case "LEAD25":
          trove.crates = this.players.map(() => []);
          break;
        case "LEAD26":
          trove.profit = true;
          this.courtDeck.unshift(...shuffle([WEAPON_CARTEL, ...this.courtDeck.splice(0, 4)], this.rng));
      }
  }
  /** `thief` takes `a`, and what its card says happens when stolen. */
  pilfer(thief: number, a: Artifact) {
    this.log?.(`${thief} steals ${a.id}`);
    a.seat = thief;
    if (a.id === "KA01" && a.resources.length > 1) this.stack.push({ t: "keep", seat: thief });
    if (a.id === "KA04" && a.tucked.length) {
      const [gone] = a.tucked.splice(Math.floor(this.rng() * a.tucked.length), 1);
      this.log?.(`${gone.id} is scrapped`);
    }
    if (a.id === "KA07") {
      const held = this.markers.some((m) => this.crowned(m) !== null);
      this.shed(a.id);
      if (held) this.stack.push({ t: "declare", seat: thief, ambitions: AMBITIONS, crown: true });
    }
  }
  /** Artifacts `t`'s player may use now. Whether they must use one of them. */
  wonders(t: Extract<Task, { t: "when" }>, out: Choice[]) {
    const { seat } = t;
    let must = false;
    for (const { id: card, seat: owner, used } of this.trove!.artifacts) {
      if (owner !== seat || t.done.includes(card)) continue;
      if (t.on === "seize" && card === "KA03") out.push({ kind: "use", card });
      if (t.on !== "declare") continue;
      if (card === "KA01")
        for (const resource of RESOURCES)
          if (this.supply[resource]) {
            out.push({ kind: "use", card, resource });
            must = true;
          }
      if (card === "KA02" || (card === "KA08" && !used && t.marker !== undefined && this.markers[t.marker].box)) out.push({ kind: "use", card });
      if (card === "KA04") {
        if (this.courtDeck.some((c) => c.kind === "guild")) out.push({ kind: "use", card });
        out.push({ kind: "use", card, scrap: true });
        must = true;
      }
      if ((card === "KA05" || card === "KA06") && this.offers({ t: "reap", seat, r: card === "KA05" ? "relic" : "psionic", n: 1 })) out.push({ kind: "use", card });
      if (card === "KA11") for (const q of this.players) if (q.seat !== seat && (this.trophied(q) || this.count("tyrant", q.seat))) out.push({ kind: "use", card, target: q.seat });
    }
    // Evergreen Vaults
    if (t.on === "declare" && this.trove!.crates && !t.done.includes("FL14")) {
      const { slots } = this.players[seat];
      const [material, most] = (["material", "fuel"] as const).map((r) => slots.filter((x) => x === r).length);
      for (let count = 0; count <= material; count++)
        for (let fuel = 0; fuel <= most; fuel++) {
          const ways = this.mixes(seat, "material", count).flatMap((x) => this.mixes(seat, "fuel", fuel).map((y) => [...x, ...y]));
          if (count + fuel) for (const way of ways) out.push({ kind: "use", card: "FL14", count, fuel, ...(ways.length > 1 && { slots: way }) });
        }
    }
    // Calculating
    if (t.on === "seize" && this.is(seat, "LEAD26") && !t.done.includes("LEAD26")) this.players[seat].guild.forEach((_, target) => out.push({ kind: "use", card: "LEAD26", target }));
    return must;
  }
  /** `seat` uses an artifact from `wonders`. */
  wonder(t: Extract<Task, { t: "when" }>, c: Of<"use">) {
    const { seat } = t;
    const a = this.artifact(c.card)!;
    switch (c.card) {
      case "KA01":
        this.supply[c.resource!]--;
        a.resources.push(c.resource!);
        return this.log?.(`${seat} adds ${c.resource} to KA01`);
      case "KA02":
        this.shed(a.id);
        this.calm(seat);
        this.stack.push({ t: "lobby", seat, n: this.chapter });
        return;
      case "KA03":
        this.shed(a.id);
        for (let s = 0; s < this.fresh.length; s++)
          for (const { seat: owner } of this.players) {
            const lost = this.damaged[s][owner];
            this.damaged[s][owner] = this.fresh[s][owner];
            this.fresh[s][owner] = 0;
            if (this.sink(s, owner, lost)) continue;
            if (owner === seat) this.restore(owner, SHIP, lost);
            else this.mount(seat, owner, SHIP, lost);
          }
        return;
      case "KA04": {
        if (c.scrap) {
          this.shed(a.id);
          this.players[seat].guild.push(...a.tucked);
          return;
        }
        const [card] = this.courtDeck.splice(
          this.courtDeck.findLastIndex((x) => x.kind === "guild"),
          1,
        );
        a.tucked.push(card);
        return this.log?.(`${seat} tucks ${card.id}`);
      }
      case "KA05":
      case "KA06":
        this.shed(a.id);
        this.stack.push({ t: "reap", seat, r: c.card === "KA05" ? "relic" : "psionic", n: this.chapter });
        return;
      case "KA08": {
        a.used = true;
        const m = this.markers[t.marker!];
        this.log?.(`the ${m.first}/${m.second} marker on ${m.box} moves to KA08`);
        [m.box, m.on] = [null, a.id];
        return;
      }
      case "KA11":
        this.shed(a.id);
        this.stack.push({ t: "repatriate", seat, from: c.target!, n: this.chapter });
        return;
    }
  }
  /** `seat` rearranges the resources taken into `extra`, and discards what doesn't fit. */
  stow(seat: number) {
    if (this.players[seat].extra.length) this.stack.push({ t: "arrange", seat });
    this.fit(seat);
  }

  /** Systems with a starport of `seat`'s. */
  berths(seat: number) {
    return this.buildings.flatMap((bs, s) => (bs.some((b) => b?.owner === seat && b.kind === "starport") ? [s] : []));
  }
  /** How many of `seat`'s starports in `s` haven't built, given the systems that `built`. */
  idle(seat: number, s: number, built: number[]) {
    return this.buildings[s].filter((b) => b?.owner === seat && b.kind === "starport").length - built.filter((x) => x === s).length;
  }
  /** Whether `seat` taxed `slot` in `s` this turn, and can't again. Warlord's Cruelty lets them. */
  tapped(seat: number, s: number, slot: number) {
    return !!this.turn?.taxed.includes(`${s}.${slot}`) && !(this.knows(seat, "L23") && this.live("warlord"));
  }
  /** Tax Riots, secured: the Loyal cities `seat` may still tax this turn. */
  dues(seat: number): [system: number, slot: number][] {
    const p = this.players[seat];
    // Principled, and Callow
    if (this.is(p.seat, "LEAD13")) return [];
    return this.buildings.flatMap((bs, s) =>
      bs.flatMap((b, slot): [number, number][] => (b?.owner === seat && b.kind === "city" && !this.tapped(seat, s, slot) && (!this.is(p.seat, "LEAD04") || this.controls(s, seat)) ? [[s, slot]] : [])),
    );
  }
  /** The second Court deck's cards `t`'s player may use now, each once. */
  powers(t: Extract<Task, { t: "when" }>): Choice[] | null {
    const { seat, on } = t;
    const p = this.players[seat];
    const out: Choice[] = [{ kind: "stop" }];
    const ids = p.guild.map((c) => c.id);
    for (const [i, card] of ids.entries()) {
      // a card drawn by the declaration missed it (Noble's FAQ)
      if (t.held && !t.held.includes(card)) continue;
      // two Fates each add the Auditors, and each copy works
      if (ids.indexOf(card) < i || t.done.filter((x) => x === card).length >= ids.filter((x) => x === card).length) continue;
      const offer = (more: Partial<Of<"use">> = {}) => out.push({ kind: "use", card, ...more });
      if (on === "seize") {
        if (SPECULATORS[card]) offer();
        if (card === "KC12") this.court.forEach(({ agents }, target) => agents.some((k, o) => k && o !== seat) && offer({ target }));
        if (card === "KC18" && p.cities) this.buildings.forEach((bs, system) => bs.forEach((b, slot) => b?.kind === "city" && b.owner !== seat && !this.ownerless(b.owner) && offer({ system, slot })));
        if (card === "KC20") for (const ambition of AMBITIONS) if (this.live(ambition)) offer({ ambition });
      }
      if (on === "pass" && (card === "KC09" || card === "KC24")) offer();
      if (on === "play" && card === (this.stack.findLast((x) => x.t === "turn")?.mode === "copy" ? "KC14" : "KC13")) offer();
      if (on === "declare") {
        if (AUDITORS[card] && this.supply[AUDITORS[card]]) offer();
        if (card === "KC21" && this.courtDeck.some((c) => c.kind === "guild")) {
          offer();
          for (const instead of [...(this.politics === "pragmatic" ? [-1] : []), ...this.instead(-1)]) offer({ instead });
        }
        if (card === "KC23" && t.lead) offer();
      }
      if (on === "battle") {
        if (card === "KC04") offer();
        if (card === "KC10") {
          const moves: Choice[] = [];
          this.moves(seat, t.system!, this.fresh[t.system!][seat], 0, moves);
          out.push(...moves.filter((c) => c.kind !== "move" || (!c.imperial?.[1] && !c.judged?.[1])));
        }
      }
      if (on === "tax" && card === "KC15") {
        const b = this.buildings[t.system!][t.slot!];
        if (b && !b.damaged && (b.owner !== seat || this.taxable(seat))) offer();
      }
    }
    if (this.trove && this.wonders(t, out)) return out.slice(1);
    return out.length > 1 ? out : null;
  }
  /** A power chosen from `powers`. */
  power(t: Extract<Task, { t: "when" }>, c: Choice) {
    const { seat } = t;
    const p = this.players[seat];
    if (c.kind === "move") {
      t.done = [...t.done, "KC10"];
      return this.hop(seat, c, this.catapults(seat, c.from), 0, this.knows(p.seat, "L03") ? [] : null);
    }
    if (c.kind !== "use") return;
    const { card } = c;
    t.done = [...t.done, card];
    this.log?.(`${seat} uses ${card}`);
    if (card.startsWith("KA")) return this.wonder(t, c);
    if (card === "FL14") {
      if (c.slots) return void this.trove!.crates![seat].push(...c.slots.map((slot) => this.vacate(seat, slot)));
      for (const [r, k] of [
        ["material", c.count!],
        ["fuel", c.fuel!],
      ] as const)
        // prettier-ignore
        for (let i = 0; i < k; i++) {
          this.part(seat, r);
          this.trove!.crates![seat].push(r);
        }
      return;
    }
    if (card === "LEAD26") {
      const { id, suit } = p.guild[c.target!];
      this.drop(seat, id);
      this.log?.(`${seat} discards ${id}`);
      for (let i = 0; i < 3; i++) this.gain(seat, suit!);
      return;
    }
    const r = SPECULATORS[card];
    if (r) {
      this.drop(seat, card);
      const held = this.supply[r];
      this.cartel(seat, r, card);
      p.power += this.supply[r] - held;
      return;
    }
    if (AUDITORS[card]) return this.gain(seat, AUDITORS[card]);
    switch (card) {
      case "KC04": {
        this.drop(seat, card);
        const s = t.system!;
        this.mend(s, seat);
        return;
      }
      case "KC09":
        this.drop(seat, card);
        this.stack.push({ t: "muster", seat, from: 0 });
        return;
      case "KC12": {
        const { agents } = this.court[c.target!];
        this.disperse(agents, (o) => o !== seat);
        return;
      }
      case "KC13":
      case "KC14": {
        this.drop(seat, card);
        const turn = this.stack.findLast((x) => x.t === "turn")!;
        turn.pips = card === "KC14" ? this.lead!.pips : turn.card.mandate ? turn.pips : turn.card.pips;
        return this.seizes(seat);
      }
      case "KC15": {
        this.turn!.pillaged = true;
        this.buildings[t.system!][t.slot!]!.damaged = true;
        const types = TYPE[t.system!] ? [] : this.gateTypes(t.system!);
        this.stack.push({ t: "again", seat, system: t.system!, slot: t.slot!, types });
        return;
      }
      case "KC18": {
        this.convert(c.system!, c.slot!, seat);
        return;
      }
      case "KC20":
        this.stack.push({ t: "clean", a: c.ambition!, spent: seat }, { t: "tally", a: c.ambition! });
        return;
      case "KC21": {
        if (c.instead !== undefined) {
          const { suit } = c.instead < 0 ? this.courtDeck[0] : this.court[c.instead].card;
          const match = suit && p.guild.some((x) => x.suit === suit);
          this.secure(seat, c.instead, "captives");
          if (match) this.drop(seat, card);
          return;
        }
        const [drawn] = this.courtDeck.splice(
          this.courtDeck.findLastIndex((x) => x.kind === "guild"),
          1,
        );
        const match = p.guild.some((x) => x.suit === drawn.suit);
        p.guild.push(drawn);
        // rule 8.1.2: no Prelude action on a card secured in the same Prelude
        if (this.turn?.prelude && this.turn.seat === seat) this.turn.secured.push(drawn.id);
        this.log?.(`${seat} secures ${drawn.id}`);
        if (match) this.drop(seat, card);
        return;
      }
      case "KC23":
        [this.truce] = pull(p.guild, (x) => x.id === card);
        return;
      case "KC24":
        this.drop(seat, card);
        this.stack.push({ t: "declare", seat, ambitions: AMBITIONS, must: true }, { t: "hoard", seat });
        return;
    }
  }

  /** What spending a resource in the Prelude lets you do. Weapons only add Battle to the card's pips. */
  grants(r: Resource): readonly Action[] {
    return r === "material" ? ["build", "repair"] : r === "fuel" ? ["move"] : r === "relic" ? ["secure"] : r === "psionic" ? ACTIONS[this.lead!.suit] : [];
  }

  /** Runs tasks until one needs a choice, and returns it; null once the game is over. Single options are taken without asking. */
  decision(): Decision | null {
    while (this.stack.length && !this.over) {
      if (++this.steps > MAX_STEPS) throw new Error("stalled");
      if (this.owing) this.settle();
      this.recall();
      this.surface();
      const t = this.stack.at(-1)!;
      const options = this.options(t);
      if (options === null) this.unpicked(t, () => this.auto(t));
      // with an empty hand, Farseers and Mind Managers still show the Rival's
      else if (options.length === 1 && !(t.t === "farseers" && t.of !== undefined) && (t.t as string) !== "manage") this.unpicked(t, () => this.apply(options[0]));
      else return { seat: seatOf(t, this), options };
    }
    return null;
  }

  /** Runs a step nobody picked. If it changes what someone has without a word, the log says how. */
  unpicked(t: Task, run: () => void) {
    const { log } = this;
    if (!log || SETUP.has(t.t)) return run();
    let said = false;
    this.log = (line) => ((said = true), log(line));
    const before = this.holdings();
    run();
    this.log = log;
    if (!said) changes(before, this.holdings(), this.n + 2).forEach((line) => log(line));
  }
  /** What `unpicked` compares: everything here is public. */
  holdings() {
    const { players, buildings, fresh, damaged } = this;
    return structuredClone({
      players: players.map((p) => ({ power: p.power, resources: [...p.slots.filter((r) => r !== null), ...p.extra], cards: p.guild.map((c) => c.id), trophies: sum(p.trophies.flat()), captives: sum(p.captives) })),
      favors: [] as number[][],
      buildings,
      fresh,
      damaged,
    });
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

  /** Tasks that need no choice. */
  auto(t: Task) {
    this.stack.pop();
    switch (t.t) {
      case "retake":
        return this.retake(t);
      case "chapter": {
        let cards = shuffle(this.cards(), this.rng);
        const { trove } = this;
        const spare = trove?.stack.splice(0) ?? [];
        if (trove) {
          const out = [...spare, ...this.players.flatMap((p) => p.hand)];
          cards = cards.filter((x) => !out.some((y) => same(x, y)));
          trove.peeks = [];
        }
        const gathered = trove && this.players.map((p) => p.hand);
        for (const p of this.players) p.hand = this.n === 5 ? [...cards.splice(0, 5), MANDATE] : cards.splice(0, 6);
        this.round = 0;
        this.passes = 0;
        this.log?.(`chapter ${this.chapter}, initiative ${this.initiative}`);
        const learned = this.stack.at(-1)?.t === "learned" ? [this.stack.pop()!] : [];
        this.stack.push({ t: "lead" }, ...learned);
        if (this.n === 2) this.stack.push({ t: "mulligan", seat: (this.initiative + 1) % 2 });
        if (gathered) for (const p of this.players) p.hand.unshift(...gathered[p.seat]);
        this.discard = spare.length ? shuffle([...cards, ...spare], this.rng) : cards;
        this.faceup = [];
        this.seen = [];
        return;
      }
      case "lead":
        return this.yields(false);
      case "turn": {
        this.turn = { seat: t.seat, suit: t.suit, pips: t.pips, mode: t.mode, prelude: true, weapon: false, taxed: [], built: [], spent: [], preludes: 0, secured: t.secured ?? [], fenced: 0, summoned: false };
        this.stack.push({ t: "eliminated", seat: t.seat }, { t: "act", seat: t.seat });
        const ambitions = this.bards(t);
        if (ambitions.length) this.stack.push({ t: "declare", seat: t.seat, ambitions });
        return;
      }
      case "setup": {
        this.deploy();
        if (this.fixed) this.stack = this.stack.filter((x) => x.t !== "arrange");
        const prophet = this.artifact("KA10");
        if (prophet) this.stack.push({ t: "prophesy", seat: prophet.seat });
        // Learned: the lore deck is what wasn't laid out
        const archivist = this.players.find((p) => this.is(p.seat, "LEAD09"));
        if (!archivist) return;
        const out = new Set([...this.lore, ...this.players.flatMap((p) => p.lore)]);
        const cards = shuffle(
          LORE.filter((l) => !out.has(l.id)),
          this.rng,
        )
          .slice(0, 5)
          .map((l) => l.id);
        // "After setup": the hands are dealt first (rule 3.1.2.5)
        this.stack.splice(
          this.stack.findIndex((x) => x.t === "chapter"),
          0,
          { t: "learned", seat: archivist.seat, cards, keep: 2 },
        );
        return;
      }
      case "railgun":
        // no ship left to collect a die
        return this.roll({ ...t.c, assault: 0, skirmish: 0, raid: 0 });
      case "drones": {
        const { attacker, system } = this.battle!;
        if (!this.damaged[system][attacker]) return;
        this.damaged[system][attacker]--;
        this.fresh[system][attacker]++;
        return;
      }
      case "rolled": {
        const { attacker, defender, system, roll, fresh, assaults } = this.battle!;
        // Signal Breaker, then Mirror Plating
        if (roll.intercept && fresh && this.knows(attacker, "L06")) roll.intercept--;
        if (assaults && this.knows(defender, "L04")) roll.intercept++;
        this.log?.(`${attacker} battles ${defender} at ${name(system)}: ${JSON.stringify(roll)}`);
        this.battle!.rolled = { fresh: [...this.fresh[system]], damaged: [...this.damaged[system]], buildings: this.buildings[system].map((b) => b && { ...b }), intercept: roll.intercept ? this.interception() : 0 };
        const steps: Task[] = [
          { t: "raid", keys: roll.key },
          { t: "outrage" },
          { t: "hits", on: "buildings", n: roll.building },
          { t: "hits", on: "ships", n: roll.hit },
          { t: "intercept", rolled: roll.intercept > 0 },
          { t: "hits", on: "attacker", n: roll.self, self: true },
        ];
        this.stack.push(...steps.filter((x) => (x.t !== "hits" || x.n > 0) && (x.t !== "raid" || x.keys > 0)));
        return;
      }
      case "intercept": {
        const { defender } = this.battle!;
        // Irregular: a Weapon discarded
        if (t.rolled && defender < this.n && this.is(defender, "LEAD15")) {
          const k = this.interception();
          this.stack.push({ t: "disarm", seat: defender });
          if (k) this.stack.push({ t: "hits", on: "attacker", n: k });
          return;
        }
        const k = this.interception();
        if (!t.rolled || !k) return;
        this.log?.(`${defender} intercepts for ${k}`);
        this.stack.push({ t: "hits", on: "attacker", n: k });
        return;
      }
      case "outrage": {
        const b = this.battle!;
        b.ships ??= this.ships(b.system, b.attacker);
        const types = b.razed.pop();
        if (!types) return;
        this.stack.push({ t: "outrage" });
        this.fall(b.attacker, types, this.ownerless(b.defender) ? null : b.defender);
        return;
      }
      case "fought": {
        const b = this.battle!;
        this.battle = null;
        // Fire Rifles isn't an attack in battle, and never sets `rolled`
        if (b.rolled && b.struck) this.stack.push({ t: "gain", seat: b.attacker, of: ["material", "fuel"] });
        if (b.rolled && !b.cadre) this.when(b.attacker, "battle", { system: b.system, done: b.stolen?.filter((id) => id === "KC10") ?? [] });
        return;
      }
      case "resilient": {
        const s = this.battle!.system;
        const k = Math.min(this.docks(t.seat), this.damaged[s][t.seat]);
        this.damaged[s][t.seat] -= k;
        this.fresh[s][t.seat] += k;
        if (k) this.log?.(`${t.seat} repairs ${k > 1 ? `${k} ships` : "ship"} at ${name(s)}`);
        return;
      }
      case "recasts":
        return this.recast(t, t.cards[0]);
      case "vision":
        if (t.assault) this.torpedo({ kind: "torpedo", dice: t.assault });
        if (t.skirmish) this.shake({ kind: "reroll", hits: t.skirmish[0], blanks: t.skirmish[1] });
        if (t.raid) this.torpedo({ kind: "torpedo", dice: t.raid, raid: true });
        return;
      case "volley": {
        const n = this.battle!.roll.hit;
        if (n) this.stack.push({ t: "hits", on: "ships", n });
        return;
      }
      case "refill":
        return this.refill(t.i, this.vaults, t.agents);
      case "secured":
        return this.settleCard(t.seat, t.card, t.ransacked);
      case "upheaval": {
        const left = this.court.splice(0);
        this.bury(...left.map((x) => x.card));
        this.log?.("the Court is buried and refilled");
        left.forEach((x, i) => this.refill(i, true, x.agents));
        return;
      }
      case "struggle": {
        this.shuffleIn(...this.dredge((c) => c.kind === "guild"));
        this.ditch(COURT.find((c) => c.id === "BC30")!);
        return;
      }
      case "muster": {
        const p = this.players[t.seat];
        const ports = this.berths(t.seat);
        for (const s of ports) {
          this.mend(s, t.seat);
        }
        const yards = ports.flatMap((s) => Array<number>(this.idle(t.seat, s, [])).fill(s));
        if (p.ships && p.ships < yards.length) this.stack.push({ t: "landing", seat: t.seat, systems: yards, built: true });
        else for (const s of yards) this.launch(t.seat, s);
        return;
      }
      case "tally": {
        const prophecy = this.artifact("KA10");
        if (prophecy && prophecy.secret === t.a && !t.asked) {
          this.stack.push({ t: "tally", a: t.a, asked: true }, { t: "prophecy", seat: prophecy.seat, a: t.a });
          return;
        }
        const place = this.places(t.a);
        const seat = place.slice(0, this.n).indexOf(1);
        if (seat >= 0 && this.has(seat, "KC22")) this.stack.push({ t: "scoring", seat, a: t.a });
        else this.score(t.a);
        return;
      }
      case "clean":
        this.log?.(`${t.a} is cleaned up`);
        this.cartels();
        this.clean(t.a);
        for (const m of this.markers) if (m.box === t.a) m.box = null;
        if (t.spent !== undefined && this.has(t.spent, "KC20")) this.drop(t.spent, "KC20");
        return;
      case "wrap":
        return this.wrap();
      case "reveal": {
        const { offers, artifacts } = this.trove!;
        offers.forEach(({ pick, artifact }, seat) => {
          this.players[seat].leader = pick;
          artifacts.push({ id: artifact, seat, resources: [], tucked: [], secret: null, shown: false, adding: false, used: false, scored: [] });
          this.log?.(`${seat} takes ${pick}`);
          this.log?.(`${seat} takes ${artifact}`);
        });
        this.trove!.offers = [];
        this.zealous();
        return;
      }
      case "reap":
        return this.stow(t.seat);
      case "peek":
        this.trove!.peeks.push({ by: t.seat, of: t.of, cards: this.players[t.of].hand.slice() });
        this.log?.(`${t.seat} peeks at ${t.of}'s hand`);
        return;
      case "herald": {
        const scored = AMBITIONS.filter((a) => this.live(a));
        this.stack.push({ t: "heralded", seat: t.seat, scored }, ...scored.map((a): Task => ({ t: "tally", a })).reverse());
        return;
      }
      case "heralded": {
        const a = this.artifact("KA09")!;
        a.scored = t.scored;
        for (const m of this.markers) if (m.box && t.scored.includes(m.box as Ambition)) [m.box, m.on] = [null, a.id];
        const best = Math.max(...this.players.map((p) => p.power));
        if (this.chapter < 4 || this.order().find((s) => this.players[s].power === best) !== t.seat) return;
        this.over = true;
        this.winner = t.seat;
        this.log?.(`winner ${t.seat} with ${best}`);
        return;
      }
      case "unearthed":
        return this.unearthed(t);
      case "endRound":
        return this.endRound();
      case "endChapter":
        return this.endChapter();
      // follow and seize with no options, and the rest, simply end
    }
  }

  apply(c: Choice) {
    const t = this.stack.at(-1)!;
    if (t.t === "railgun" && c.kind === "battle") {
      this.stack.pop();
      return this.roll(c);
    }
    if (t.t === "ruthless" && c.kind !== "stop") {
      this.stack.pop();
      this.turn!.ruthless = true;
      const under = this.stack.length;
      const gone = this.wreck(t.seat, c as typeof t.c);
      const of = gone && gone.owner !== t.seat && c.kind === "tax" && !c.loyal ? gone.owner : undefined;
      // a build needs the starport, which the hit destroyed (the user's ruling)
      if (gone && c.kind === "build") return;
      // a destroyed gate city leaves its place to the next building there
      if (gone && (c.kind === "tax" || c.kind === "nurture") && c.slot >= SLOTS[c.system]) c = { ...c, slot: this.buildings[c.system].length };
      const again = { t: "retake" as const, seat: t.seat, c: c as typeof t.c, ...(of !== undefined && { of }) };
      if (this.stack.length === under) return this.retake(again);
      this.stack.splice(under, 0, again);
      return;
    }
    if (t.t === "when" && c.kind !== "stop") return this.power(t, c);
    if (t.t === "unearthed") {
      this.stack.pop();
      return this.unearthed(c.kind === "reroll" ? { ...t, hit: !!DICE.skirmish[this.die("skirmish")].hit } : t);
    }
    if (t.t === "connected" && c.kind === "secure") {
      this.stack.pop();
      return this.connect(t.seat, c.instead);
    }
    if (t.t === "bribe" && c.kind === "stop") {
      this.stack.pop();
      this.imprison(t.by, t.seat, t.n);
      return;
    }
    if (t.t === "again" && c.kind === "tax") {
      this.stack.pop();
      return this.act(t.seat, c, false);
    }
    if (t.t === "riots" && c.kind !== "stop") {
      if (c.kind === "use") t.left = this.dues(t.seat);
      else {
        const { system, slot } = c as Of<"tax">;
        t.left = t.left!.filter(([s, i]) => s !== system || i !== slot);
        this.act(t.seat, c as Of<"tax">, false);
      }
      return;
    }
    if (t.t === "strikes" && c.kind === "build") {
      t.done = [...t.done, c.system];
      return this.act(t.seat, c, false);
    }
    if (t.t === "hoard" && c.kind === "gain") {
      this.supply[c.resource]--;
      this.players[t.seat].extra.push(c.resource);
      return;
    }
    if (t.t === "spare") {
      this.stack.pop();
      if (c.kind === "stop") return this.outrage(t.seat, t.resource, t.victim, true);
      this.drop(t.seat, "KC19");
      if (t.victim !== null) this.plunder(t.seat, t.victim);
      return;
    }
    if (this.trove && this.settled(t, c)) return;
    if (t.t === "scoring") {
      this.stack.pop();
      return this.score(t.a, c.kind === "use" ? t.seat : null);
    }
    if (t.t === "muster" && c.kind === "use") {
      this.fresh[c.system!][t.seat] -= c.fresh!;
      this.damaged[c.system!][t.seat] -= c.damaged!;
      this.fresh[c.to!][t.seat] += c.fresh!;
      this.damaged[c.to!][t.seat] += c.damaged!;
      t.from = c.system!;
      return;
    }
    if (t.t === "sensors" && c.kind === "move") {
      t.done = [...t.done, c.from];
      return this.hop(t.seat, c, false, 0, c.fresh > 0 && this.knows(t.seat, "L03") ? [] : null);
    }
    if (t.t === "guide" && c.kind === "guide") {
      const o = c.owner!;
      t.owner = o + 1;
      if (o === t.seat) t.loyal = c.fresh! + c.damaged!;
      this.fresh[c.from][o] -= c.fresh!;
      this.damaged[c.from][o] -= c.damaged!;
      this.fresh[c.to][o] += c.fresh!;
      this.damaged[c.to][o] += c.damaged!;
      return;
    }
    switch (c.kind) {
      case "mulligan": {
        this.stack.pop();
        if (!c.redraw) return;
        const p = this.players[(t as { seat: number }).seat];
        const hand = p.hand;
        p.hand = this.facedown(hand.length).splice(-hand.length);
        this.discard.unshift(...hand);
        // setup shuffles the pile after the mulligan (3.1.2.6), and later chapters before it (6.2.4)
        if (this.chapter === 1) this.discard = shuffle(this.discard, this.rng);
        return;
      }
      case "pass":
        this.stack.pop();
        return this.yields(true);
      case "lead": {
        this.stack.pop();
        const seat = this.initiative;
        const p = this.players[seat];
        this.turnOver(p, c.card);
        p.hand = without(p.hand, c.card);
        const creed = this.trove?.creed;
        if (creed && c.card.faithful && c.card.suit !== creed.side) {
          creed.side = c.card.suit as Side;
          this.log?.(`${seat} flips the Doctrine to ${creed.side}`);
        }
        this.lead = c.card;
        this.round++;
        this.declared = false;
        this.leadNumber = c.card.number;
        this.played.push({ seat, card: c.card, up: true });
        this.seen.push(c.card);
        this.passes = 0;
        this.log?.(`${seat} leads ${label(c.card)}`);
        const others = this.order().slice(1);
        this.stack.push({ t: "endRound" }, ...others.reverse().map((seat): Task => ({ t: "follow", seat })), { t: "turn", seat, card: c.card, suit: c.card.suit, pips: c.card.pips, mode: "lead" });
        if (c.declare) {
          const spared = (c.declare === "keeper" || c.declare === "empath") && this.has(p.seat, "BC18");
          if (!spared) this.leadNumber = 0;
          this.declare(seat, c.declare);
          const give = spared && this.stack.findLast((x) => x.t === "give");
          if (give) give.spared = true;
        }
        return;
      }
      case "play": {
        const { seat } = t as { seat: number };
        this.stack.pop();
        const p = this.players[seat];
        this.turnOver(p, c.card);
        p.hand = without(p.hand, c.card);
        const lead = this.lead!;
        this.played.push({ seat, card: c.card, up: c.mode !== "copy" });
        if (c.mode !== "copy") this.seen.push(c.card);
        this.log?.(`${seat} ${c.mode}${c.mode === "copy" ? "" : ` ${label(c.card)}`}`);
        if (c.mode === "surpass" && (!this.surpass || c.card.number > this.surpass[1])) this.surpass = [seat, c.card.number];
        const turn: Task =
          c.mode === "surpass"
            ? { t: "turn", seat, card: c.card, suit: c.card.suit, pips: c.card.pips, mode: "surpass" }
            : c.mode === "copy"
              ? { t: "turn", seat, card: c.card, suit: lead.suit, pips: 1, mode: "copy" }
              : c.card.mandate
                ? { t: "turn", seat, card: c.card, suit: lead.suit, pips: lead.pips, mode: "pivot" }
                : { t: "turn", seat, card: c.card, suit: c.card.suit, pips: this.pivots(p, c.card), mode: "pivot" };
        this.stack.push(turn);
        const boss = this.vaults && c.card.suit === "construction" && this.has(p.seat, "KC03");
        // a Faithful 7 doesn't seize by Surpassing
        if (c.mode === "surpass" && ((c.card.number === 7 && !c.card.faithful) || c.card.machine || boss) && this.seized === null) {
          this.seized = seat;
          this.when(seat, "seize");
        } else this.stack.push({ t: "seize", seat });
        if (c.mode !== "surpass") this.when(seat, "play");
        if (p.leader === TITHES[c.mode]) this.stack.push({ t: "tithe", seat });
        return;
      }
      case "seize": {
        const { seat } = t as { seat: number };
        this.stack.pop();
        if (!c.card) return;
        if (c.reveal) {
          for (const { seat: by } of this.players) if (by !== seat) this.trove?.peeks.push({ by, of: seat, cards: [c.card] });
          this.log?.(`${seat} reveals ${label(c.card)}`);
          return this.seizes(seat);
        }
        this.players[seat].hand = without(this.players[seat].hand, c.card);
        this.played.push({ seat, card: c.card, up: false });
        return this.seizes(seat);
      }
      case "spend": {
        const turn = this.turn!;
        turn.spent.push(this.vacate(turn.seat, c.slot));
        turn.preludes++;
        if (c.empty) return;
        if (c.card !== undefined) this.take(turn.seat, c.card, "captives");
        else if (c.as === "weapon") turn.weapon = true;
        else this.stack.push({ t: "free", seat: turn.seat, allowed: this.grants(c.as), may: true });
        return;
      }
      case "prelude":
        this.turn!.preludes++;
        return this.prelude(this.turn!.seat, c);
      case "done": {
        this.stack.pop();
        this.endPrelude();
        const turn = this.turn!;
        this.turn = null;
        // Labor Boss, on a Pivot
        if (
          this.vaults &&
          turn.mode === "pivot" &&
          this.has(turn.seat, "KC03") &&
          this.played.some((x) => x.seat === turn.seat && x.up && x.card.suit === "construction" && turn.pips === this.pivots(this.players[turn.seat], x.card))
        )
          this.seizes(turn.seat);
        return;
      }
      case "stop": {
        this.stack.pop();
        if (t.t === "toss") {
          const p = this.players[t.seat];
          // card FAQ, Farseers
          if (t.tossed) this.discard.push(...shuffle(this.discard.splice(-t.tossed), this.rng));
          p.hand.push(...this.facedown(t.k).splice(0, t.k));
        }
        if (t.t === "muster") {
          this.stack.push(t);
          this.auto(t);
        }
        if (t.t === "hoard" || t.t === "reap") this.stow(t.seat);
        if (t.t === "catapult" && t.sprint) this.sprint(t.seat, t.fresh ? [...t.sprint, [t.at, t.fresh]] : t.sprint);
        return;
      }
      case "draft": {
        const p = this.players[(t as { seat: number }).seat];
        if (t.t !== "learned" || t.keep <= 1) this.stack.pop();
        else {
          t.keep--;
          t.cards = t.cards.filter((x) => x !== c.card);
        }
        if (c.card.startsWith("LEAD")) {
          p.leader = c.card;
          this.leaders = this.leaders!.filter((x) => x !== c.card);
        } else {
          p.lore = [...p.lore, c.card];
          if (c.card === "L13") p.slots = [...p.slots, null];
          this.lore = this.lore.filter((x) => x !== c.card);
        }
        this.log?.(`${p.seat} takes ${c.card}`);
        return;
      }
      case "first": {
        const turn = this.turn!;
        this.endPrelude();
        turn.pips--;
        const [first, then] = PAIRS[this.players[turn.seat].leader!];
        this.stack.push({ t: "free", seat: turn.seat, allowed: [then], paired: true }, { t: "free", seat: turn.seat, allowed: [first], bare: true });
        return;
      }
      case "gain":
        this.stack.pop();
        return this.gain((t as { seat: number }).seat, c.resource);
      case "give": {
        const { seat } = t as { seat: number };
        this.stack.pop();
        const [card] = this.players[seat].guild.splice(c.card, 1);
        this.players[c.to].guild.push(card);
        if (t.t === "give" && t.spared && !this.has(seat, "BC18")) this.leadNumber = 0;
        this.log?.(`${seat} gives ${card.id} to ${c.to}`);
        return;
      }
      case "recast": {
        const task = t as Extract<Task, { t: "recasts" }>;
        task.cards = task.cards.filter((card) => card !== c.card);
        return this.recast(task, c.card);
      }
      case "torpedo": {
        this.stack.pop();
        if (t.t === "torpedo" && t.vision) {
          const v = this.stack.findLast((x) => x.t === "vision")!;
          v[c.raid ? "raid" : "assault"] = c.dice;
          return;
        }
        return this.torpedo(c);
      }
      case "mythic": {
        const { seat, system } = t as Extract<Task, { t: "mythic" }>;
        this.stack.pop();
        if (c.cartel) this.supply[c.resource]--;
        else if (c.slot !== undefined) this.vacate(seat, c.slot);
        else this.part(seat, c.resource);
        this.mythic = this.mythic?.slice() ?? Array(SYSTEMS).fill(null);
        this.mythic[system] = c.resource;
        this.log?.(`${seat} makes ${name(system)} ${c.resource}`);
        return;
      }
      case "charm": {
        const charm = t as Extract<Task, { t: "charm" }>;
        if (charm.n <= 1) this.stack.pop();
        else charm.n--;
        this.expend(this.withdraw(charm.seat, c.give, c.slot));
        return this.gain(charm.seat, c.gain);
      }
      case "hit": {
        const h = t as Extract<Task, { t: "hits" }>;
        const { attacker, defender, system } = this.battle!;
        // Scrappy
        if (this.trove && this.is(attacker, "LEAD19")) this.battle!.struck = true;
        h.n--;
        if (h.n <= 0) this.stack.pop();
        if (h.on === "attacker") this.hit(system, attacker, c.target, defender, h.self);
        else this.hit(system, c.vault ? this.n : defender, c.target, attacker, undefined, c.slot);
        return;
      }
      case "steal":
      case "take": {
        const thief = t.t === "rob" || t.t === "propaganda" ? t.seat : this.battle!.attacker;
        if (t.t === "raid") t.keys -= c.kind === "steal" ? (RAID[c.slot] ?? 2) : (this.players[c.from].guild[c.card].keys ?? 0);
        else if (t.t === "rob" && --t.n <= 0) this.stack.pop();
        else if (t.t === "propaganda") this.stack.pop();
        if (c.kind === "steal") this.steal(thief, c.from, c.slot);
        else {
          // a card stolen by a ransacked Guild Struggle survives this battle's Outrage too (FAQ on 7.7.4)
          if (t.t === "rob" && this.battle) (this.battle.kept ??= []).push(this.players[c.from].guild[c.card].id);
          this.pinch(thief, c.from, c.card);
        }
        return;
      }
      case "discard": {
        const { seat } = t as { seat: number };
        const p = this.players[seat];
        if (c.slot === undefined) this.part(seat, c.resource);
        else this.vacate(seat, c.slot);
        this.expend(c.resource);
        this.fit(seat);
        if (!p.extra.length) this.stack.splice(this.stack.lastIndexOf(t), 1);
        return;
      }
      case "arrange":
        this.stack.pop();
        this.players[(t as { seat: number }).seat].slots = [...c.slots];
        return;
      case "ransack": {
        const { seat } = t as { seat: number };
        this.stack.pop();
        this.secure(seat, c.card, "trophies", c.instead);
        return;
      }
      case "trophies": {
        const { seat, owner } = this.stack.pop() as Extract<Task, { t: "trophies" }>;
        const p = this.players[seat];
        p.captives[owner] -= c.count;
        this.mount(seat, owner, AGENT, c.count);
        if (c.count) this.log?.(`${seat} takes ${c.count} of ${owner}'s agents as Trophies`);
        return;
      }
      case "hear": {
        const x = t as Extract<Task, { t: "asking" }>;
        x.of = x.of.filter((o) => o !== c.of);
        this.stack.push({ t: "bribe", seat: c.of, by: x.seat, suit: x.suit, n: x.agents[c.of] });
        return;
      }
      case "bribe": {
        const x = this.stack.pop() as Extract<Task, { t: "bribe" }>;
        const refill = this.stack.findLast((y) => y.t === "refill")!;
        refill.agents ??= Array<number>(this.n).fill(0);
        refill.agents[x.seat] += x.n;
        this.vacate(x.seat, c.slot);
        this.log?.(`${x.seat} gives ${x.by} ${x.suit} to keep ${x.n} agents in the Court`);
        this.hold(x.by, x.suit);
        return;
      }
      case "gate": {
        const { seat } = t as { seat: number };
        this.stack.pop();
        this.place(seat, c.system, 3);
        return;
      }
      case "reroll": {
        this.stack.pop();
        if (t.t === "reroll" && t.vision) {
          const v = this.stack.findLast((x) => x.t === "vision")!;
          v.skirmish = [c.hits, c.blanks];
          return;
        }
        return this.shake(c);
      }
      case "captive": {
        const { seat, as } = t as { seat: number; as: "pressgang" | "execute" };
        const p = this.players[seat];
        if (c.crate) {
          this.uncrate(seat, c.crate);
          this.expend(c.crate);
          if (c.resource) this.gain(seat, c.resource);
          return;
        }
        if (as === "pressgang") {
          this.release(seat, c.owner);
          if (c.resource) this.gain(seat, c.resource);
        } else {
          p.captives[c.owner]--;
          this.mount(seat, c.owner, AGENT);
        }
        return;
      }
      case "declare": {
        const { seat } = t as { seat: number };
        if (t.t !== "seize") this.stack.pop();
        this.declare(seat, c.ambition);
        return;
      }
      case "look":
        this.stack.pop();
        if ((t as Extract<Task, { t: "farseers" }>).early)
          this.stack.splice(
            this.stack.findLastIndex((x) => x.t === "farseers"),
            1,
          );
        this.stack.push({ t: "farseers", seat: (t as { seat: number }).seat, of: c.of });
        return;
      case "swap": {
        const { seat } = t as { seat: number };
        this.stack.pop();
        const [p, o] = [this.players[seat], this.players[c.seat]];
        p.hand = [...without(p.hand, c.give), c.take];
        o.hand = [...without(o.hand, c.take), c.give];
        return;
      }
      case "toss": {
        const toss = t as Extract<Task, { t: "toss" }>;
        const p = this.players[toss.seat];
        p.hand = without(p.hand, c.card);
        if (!c.card.mandate) (this.discard.push(c.card), toss.tossed++);
        toss.k++;
        return;
      }
      case "cluster": {
        const { seat } = t as { seat: number };
        this.stack.pop();
        const systems = [0, 1, 2, 3].flatMap((k) => this.spot(c.cluster * 4 + k) ?? []);
        return this.because(t.cause, () => this.land(seat, systems));
      }
      case "land": {
        const landing = t as Extract<Task, { t: "landing" }>;
        if (landing.built) this.launch(landing.seat, c.system);
        else this.place(landing.seat, c.system, 1);
        landing.systems = landing.systems.toSpliced(landing.systems.indexOf(c.system), 1);
        if (!this.players[landing.seat].ships) this.stack.pop();
        return;
      }
      case "outrage":
        this.stack.pop();
        if (t.t === "seize") {
          this.seizes(t.seat);
          return this.outrage(t.seat, c.resource, null);
        }
        // a simplification: 22.1.2 lets the player taking the turn pick the order, which changes only when Sycophants triggers (RULINGS.md)
        for (const seat of this.order()) this.outrage(seat, c.resource, null);
        return;
      case "liberate": {
        const { seat } = t as { seat: number };
        this.stack.pop();
        const b = this.buildings[c.system][c.slot]!;
        this.raze(c.system, c.slot);
        this.restore(b.owner, CITY);
        this.stack.push({ t: "initiative", seat, cause: t.cause });
        return;
      }
      case "initiative": {
        const { seat } = t as { seat: number };
        this.stack.pop();
        return this.seizes(seat);
      }
      case "fetch": {
        const { seat } = t as { seat: number };
        this.stack.pop();
        const from = this.courtDiscard.some((x) => x.id === c.card) ? this.courtDiscard : this.courtDeck;
        const [card] = pull(from, (x) => x.id === c.card);
        this.players[seat].guild.push(card);
        this.log?.(`${seat} takes ${card.id}`);
        if (from === this.courtDeck) this.shuffleIn();
        return;
      }
    }

    if (t.t === "catapult" && c.kind === "move") {
      this.stack.pop();
      const drops = t.fresh - c.fresh;
      this.hop(t.seat, c, true, t.hops, t.sprint && (drops ? [...t.sprint, [t.at, drops]] : t.sprint));
      return;
    }
    if (t.t === "sprint" && c.kind === "move") {
      this.stack.pop();
      this.hop(t.seat, c, this.catapults(t.seat, c.from), 0);
      return;
    }
    // Beloved and Bold
    if (c.kind === "influence" && (t.t === "beloved" || t.t === "bold" || t.t === "lobby")) {
      if (t.t === "beloved") this.stack.pop();
      else if (t.t === "lobby") t.n--;
      else t.done = [...t.done, c.card];
      this.players[t.seat].agents--;
      this.court[c.card].agents[t.seat]++;
      return;
    }

    // A concrete action, paid for by a pip or a resource.
    const turn = this.turn!;
    const pip = t.t !== "free" && t.t !== "extra";
    if (!pip) this.stack.pop();
    else {
      this.endPrelude();
      turn.pips--;
      // Tactical and Charismatic, after
      const pair = PAIRS[this.players[turn.seat].leader!];
      if (pair && c.kind === pair[1] && copyOrPivot(turn.mode)) this.stack.push({ t: "extra", seat: turn.seat, allowed: [pair[0]], bare: true, cause: this.players[turn.seat].leader! });
      // Efficient
      if (turn.mode === "copy" && !turn.doubled && this.is(turn.seat, "LEAD21")) {
        turn.doubled = true;
        this.stack.push({ t: "extra", seat: turn.seat, allowed: this.allowed(turn), like: c, cause: "LEAD21" });
      }
      // Influential
      if ((c.kind === "influence" || c.kind === "shift") && copyOrPivot(turn.mode) && this.is(turn.seat, "LEAD12")) this.stack.push({ t: "extra", seat: turn.seat, allowed: ["influence"], bare: true, cause: "LEAD12" });
    }
    this.act(turn.seat, c, pip);
  }

  /** Makes choice `c` of a new leader's or artifact's task, if `t` is one. */
  settled(t: Task, c: Choice) {
    const trove = this.trove!;
    const move = (from: number, to: number, card: Card) => {
      const p = this.players[from];
      p.hand = p.hand.filter((x) => !same(x, card));
      this.players[to].hand.push(card);
      trove.peeks.push({ by: from, of: to, cards: [card] });
    };
    if (t.t === "heir" && c.kind === "draft") {
      this.stack.pop();
      trove.offers[t.seat].pick = c.card;
    } else if (c.kind === "gather") {
      this.stack.pop();
      const { seat } = t as { seat: number };
      const gone = this.lore[Math.floor(this.rng() * this.lore.length)];
      this.lore = this.lore.filter((x) => x !== gone);
      this.log?.(`${seat} gathers support, discarding ${gone}`);
      this.stack.push({ t: "gathering", seat });
    } else if (t.t === "gathering" && c.kind === "slip") {
      this.stack.pop();
      trove.stack = trove.stack.filter((x) => !same(x, c.card));
      this.players[t.seat].hand.push(c.card);
    } else if (c.kind === "prophesy") {
      this.stack.pop();
      this.artifact("KA10")!.secret = c.ambition;
    } else if (t.t === "prophecy" && c.kind === "use") {
      this.stack.pop();
      const a = this.artifact("KA10")!;
      a.adding = a.shown = true;
      this.log?.(`${t.seat} reveals ${t.a}: +${this.chapter}`);
    } else if (t.t === "placing") {
      this.stack.pop();
      const free = this.markers.filter((m) => this.canPlace(m, t.seat)).sort((a, b) => b.first - a.first);
      this.mark(t.seat, t.a, free[c.kind === "use" ? 0 : 1]);
    } else if (t.t === "declare" && t.crown && c.kind === "declare") {
      this.stack.pop();
      this.mark(
        t.seat,
        c.ambition,
        this.markers.reduce((x, m) => (m.first > x.first ? m : x)),
      );
    } else if (t.t === "reap" && (c.kind === "gain" || c.kind === "steal")) {
      t.n--;
      if (c.kind === "gain") this.supply[t.r]--;
      else {
        this.vacate(c.from, c.slot);
        this.log?.(`${t.seat} steals ${t.r}`);
      }
      this.players[t.seat].extra.push(t.r);
    } else if (c.kind === "repatriate") {
      (t as Extract<Task, { t: "repatriate" }>).n--;
      if (c.crate) {
        this.uncrate(c.from, c.crate);
        this.expend(c.crate);
        return true;
      }
      if (c.piece === undefined) this.release(c.from, c.owner);
      else this.relinquish(c.from, c.owner, c.piece);
    } else if (c.kind === "pilfer") {
      (t as Extract<Task, { t: "raid" }>).keys -= keysOf(c.artifact);
      this.pilfer(this.battle!.attacker, this.artifact(c.artifact)!);
    } else if (c.kind === "keep") {
      this.stack.pop();
      const box = this.artifact("KA01")!;
      const gone = box.resources.toSpliced(box.resources.indexOf(c.resource), 1);
      box.resources = [c.resource];
      this.log?.(`${new Intl.ListFormat("en").format(gone)} scrapped from KA01`);
    } else if (t.t === "inquire" && c.kind === "inquire") {
      this.stack.pop();
      this.log?.(`${t.seat} asks ${c.of} for ${c.suit ?? c.number}`);
      if (this.players[c.of].hand.some((x) => asked(x, c))) this.stack.push({ t: "yield", seat: c.of, to: t.seat, suit: c.suit, number: c.number });
      else this.stack.push({ t: "peek", seat: t.seat, of: c.of }, { t: "tithe", seat: t.seat });
    } else if (t.t === "yield" && c.kind === "slip") {
      this.stack.pop();
      move(t.seat, t.to, c.card);
      this.stack.push({ t: "return", seat: t.to, to: t.seat });
    } else if (t.t === "return" && c.kind === "slip") {
      this.stack.pop();
      move(t.seat, t.to, c.card);
    } else if (c.kind === "creed") {
      this.stack.pop();
      trove.creed!.side = c.side;
      this.log?.(`${(t as { seat: number }).seat} sets the Doctrine to ${c.side}`);
    } else if (c.kind === "stoke") {
      this.stack.pop();
      const { stack } = trove.seizing!;
      trove.seizing = { shown: c.resource, stack: stack.filter((r) => r !== c.resource) };
      this.log?.(`${(t as { seat: number }).seat} plays the ${c.resource} Seizing card`);
    } else return false;
    return true;
  }

  /** Turns `p`'s copy of a Faithful card to the side played. */
  turnOver(p: Player, card: Card) {
    if (card.faithful) p.hand = p.hand.map((x) => (x.faithful && x.number === card.number ? card : x));
  }
  /** A Guild card's Prelude action. */
  prelude(seat: number, c: Of<"prelude">) {
    const p = this.players[seat];
    const id = c.card;
    if (LORE_ID.test(id)) return this.rite(seat, c);
    if (c.empty) return this.drop(seat, id);
    this.log?.(`${seat} uses ${id}`);
    if (id === "KA09") {
      this.artifact(id)!.used = true;
      this.stack.push({ t: "herald", seat });
      if (c.ambition) this.declare(seat, c.ambition);
      return;
    }
    if (INTERESTS[id]) {
      this.drop(seat, id);
      this.interest(seat, INTERESTS[id], c.count!);
    } else if (CARTELS[id]) {
      this.drop(seat, id);
      this.stack.push({ t: "rob", seat, what: CARTELS[id], n: 1, optional: false });
    } else if (UNIONS[id]) {
      const i = p.guild.findIndex((x) => x.id === id);
      this.unions.push({ seat, card: p.guild.splice(i, 1)[0], target: c.target! });
    } else if (id === "KC08") {
      this.drop(seat, id);
      for (let i = 0; i < c.count!; i++) this.gain(seat, "material");
      for (let i = 0; i < c.fuel!; i++) this.gain(seat, "fuel");
    } else if (AUDITORS[id]) {
      this.drop(seat, id);
      this.stack.push({ t: "rob", seat, what: AUDITORS[id], n: 1, optional: false, cards: true });
    } else if (id === "BC08") {
      this.drop(seat, id);
      const gates: number[] = [];
      for (let s = 0; s < this.buildings.length; s += 4) gates.push(...[this.spot(s) ?? []].flat());
      this.land(seat, gates);
    } else if (c.system !== undefined) {
      this.drop(seat, id);
      this.place(seat, c.system, 3);
    } else if (id === "BC16") {
      this.drop(seat, id);
      this.seizes(seat);
    } else if (id === "BC17") {
      this.drop(seat, id);
      this.stack.push({ t: "toss", seat, k: 1, tossed: 0 });
    } else if (id === "BC20") {
      this.drop(seat, id);
      this.stack.push({ t: "rob", seat, what: "any", n: 1, optional: false });
    } else if (id === "BC23") {
      this.drop(seat, id);
      this.award(seat, ["material", "fuel", "weapon"]);
    } else if (id === "BC24") {
      this.expend(this.vacate(seat, c.slot!));
      this.turn!.fenced++;
      this.gain(seat, "relic");
    }
  }

  /** A concrete action. `pip` is whether a card's pip paid for it, rather than a resource. */
  act(seat: number, c: Choice, pip = true) {
    const p = this.players[seat];
    const turn = this.turn!;
    if (turn) turn.went = c.kind === "move" && !c.imperial && !c.judged && !c.flagship ? c : undefined;
    switch (c.kind) {
      case "tax": {
        // Inspiring taxes an empty slot
        const b = this.buildings[c.system][c.slot];
        if (this.vaults) {
          if (b && !b.damaged && turn && !turn.pillaged && this.has(p.seat, "KC15")) this.when(seat, "tax", { system: c.system, slot: c.slot });
          if (b?.owner === seat || c.loyal) this.toll(seat);
        }
        turn?.taxed.push(`${c.system}.${c.slot}`);
        this.log?.(`${seat} taxes ${name(c.system)}`);
        const r = c.as ?? this.planet(c.system);
        if (r) this.gain(seat, r);
        if (b && b.owner !== seat && !c.loyal) this.capture(seat, b.owner);
        this.attuned(seat, pip);
        if (b && p.leader) this.taxed(seat, c);
        return;
      }
      case "nurture": {
        if (this.vaults && !this.buildings[c.system][c.slot]?.damaged && !turn.pillaged && this.has(p.seat, "KC15")) this.when(seat, "tax", { system: c.system, slot: c.slot });
        this.toll(seat);
        turn.taxed.push(`${c.system}.${c.slot}`);
        this.log?.(`${seat} nurtures ${name(c.system)}`);
        // a gate city without Gate Stations' types gains nothing
        const r = c.as ?? this.planet(c.system);
        if (r) this.gain(seat, r);
        this.attuned(seat, pip);
        if (p.leader) this.taxed(seat, c);
        return;
      }
      case "annex": {
        const b = this.buildings[c.system][c.slot]!;
        this.log?.(`${seat} annexes ${b.owner}'s ${b.kind} at ${name(c.system)}`);
        return this.convert(c.system, c.slot, seat);
      }
      case "guide":
        this.stack.push({ t: "guide", seat, from: c.from, to: c.to, owner: 0 });
        return;
      case "martyr":
        this.fresh[c.system][seat]--;
        if (!this.sink(c.system, seat)) this.perish(seat, 1);
        if (c.owner === undefined) return;
        (c.damaged ? this.damaged : this.fresh)[c.system][c.owner]--;
        if (!this.sink(c.system, c.owner)) this.trophy(seat, c.owner, SHIP);
        return;
      case "prune": {
        const b = this.buildings[c.system][c.slot]!;
        const city = b.kind === "starport";
        this.replaced(c.system, c.slot);
        p.starports += city ? 1 : -1;
        b.kind = city ? "city" : "starport";
        this.log?.(`${seat} prunes ${name(c.system)} into a ${b.kind}`);
        return this.rehome(seat, city ? -1 : 1);
      }
      case "rifles": {
        const dice = c.dice ?? Math.min(6, this.shots(seat, c.system));
        let hits = 0;
        for (let i = dice; i > 0; i--) hits += DICE.skirmish[this.die("skirmish")].hit;
        this.log?.(`${seat} fires rifles from ${name(c.system)} at ${c.defender} in ${name(c.target)}: ${hits} hit${hits === 1 ? "" : "s"}`);
        this.battle = { attacker: seat, defender: c.defender, system: c.target, roll: face(""), razed: [], fresh: true, assaults: 0, assault: null };
        this.battle.roll.hit = hits;
        this.stack.push({ t: "fought" }, { t: "outrage" }, { t: "volley" });
        if (dice && this.visionary(seat)) this.stack.push({ t: "reroll", seat, max: dice, hits, blanks: dice - hits });
        return;
      }
      case "trade": {
        const o = this.buildings[c.system][c.slot]!.owner;
        const r = c.as ?? this.planet(c.system)!;
        this.log?.(`${seat} trades ${c.give} for ${o}'s ${r}`);
        this.withdraw(o, r, c.from);
        this.withdraw(seat, c.give, c.pay);
        this.hold(seat, r);
        this.hold(o, c.give);
        return;
      }
      case "build": {
        const damaged = this.hostile(c.system, seat);
        this.log?.(`${seat} builds a ${c.piece} at ${name(c.system)}`);
        if (c.piece === "ship") {
          if (c.summon) turn.summoned = true;
          else turn?.built.push(c.system);
          // Hidden Harbors, then Starport Strikes
          this.place(seat, c.system, 1, (damaged && !this.knows(p.seat, "L05")) || (!c.summon && this.sitting("build") === "damaged"));
          // Ruthless
          if (this.is(p.seat, "LEAD10") && !c.summon && !c.flagship && turn && !turn.ruthless) this.stack.push({ t: "ruthless", seat, c });
        } else {
          if (c.cloud) {
            const paid = this.withdraw(seat, this.planet(c.system)!, c.slot);
            // the FAQ calls the cost spending, so it waits for the Prelude's end (8.1.2)
            if (turn?.prelude) turn.spent.push(paid);
            else this.expend(paid);
          }
          this.found(seat, c.system, c.piece, damaged, c.cloud);
        }
        if (c.piece === "city") this.fit(seat);
        // Empire Builder
        if (c.piece === "city" && this.is(p.seat, "LEAD17")) this.stack.push({ t: "riots", seat, left: this.dues(seat) });
        return;
      }
      case "unearth": {
        this.buildings[c.system][c.slot]!.damaged = true;
        const row = this.feature!.row!;
        const [id] = row.splice(Math.floor(this.rng() * row.length), 1) as (string | undefined)[];
        this.log?.(`${seat} unearths ${id ?? "nothing"} at ${name(c.system)}`);
        if (id) this.trove!.artifacts.push({ id, seat, resources: [], tucked: [], secret: null, shown: false, adding: false, used: false, scored: [] });
        this.stack.push({ t: "unearthed", seat, system: c.system, slot: c.slot, hit: !!DICE.skirmish[this.die("skirmish")].hit });
        if (id === "KA10") this.stack.push({ t: "prophesy", seat });
        return;
      }
      case "manufacture":
        return this.gain(seat, "material");
      case "synthesize":
        return this.gain(seat, "fuel");
      case "pressgang":
      case "execute":
        this.stack.push({ t: "captives", seat, as: c.kind });
        return;
      case "repair": {
        this.log?.(`${seat} repairs ${c.piece} at ${name(c.system)}`);
        if (c.piece === "ship") {
          this.damaged[c.system][seat]--;
          this.fresh[c.system][seat]++;
        } else this.buildings[c.system].find((b) => b?.owner === seat && b.kind === c.piece && b.damaged)!.damaged = false;
        return;
      }
      case "move": {
        this.embark(seat, c);
        return;
      }
      case "battle": {
        const s = c.system;
        this.battle = { attacker: seat, defender: c.defender, system: s, roll: face(""), razed: [], fresh: !this.damaged[s][seat], assaults: 0, assault: null };
        this.stack.push({ t: "fought" });
        const d = this.players[c.defender];
        // Resilient
        for (const q of [seat, c.defender]) if (this.is(q, "LEAD16")) this.stack.push({ t: "resilient", seat: q });
        if (this.is(c.defender, "LEAD01")) this.stack.push({ t: "beloved", seat: c.defender, trophies: this.trophied(p) });
        if (this.knows(p.seat, "L07")) this.stack.push({ t: "drones" });
        this.brace(c);
        return;
      }
      case "abduct": {
        const { agents } = this.court[c.card];
        agents.forEach((k, o) => {
          if (o === seat) return;
          agents[o] = 0;
          if (k) this.log?.(`${seat} captures ${k > 1 ? `${k} agents` : "an agent"} of ${o}`);
          this.imprison(seat, o, k);
        });
        return;
      }
      case "use":
        this.log?.(`${seat} uses ${c.card}`);
        if (c.system !== undefined) this.place(seat, c.system, 1, true);
        else if (c.slot !== undefined) this.steal(seat, c.target!, c.slot);
        else if (c.target !== undefined) this.capture(seat, c.target);
        else this.gain(seat, SMUGGLERS[c.card] ?? "weapon");
        return;
      case "influence":
        p.agents--;
        this.court[c.card].agents[seat]++;
        return;
      case "shift": {
        const { agents } = this.court[c.from];
        this.court[c.to].agents[seat] += agents[seat];
        agents[seat] = 0;
        return;
      }
      case "secure":
        this.secure(seat, c.card, "captives", c.instead);
        return;
    }
  }

  /** Assault dice `seat` may reroll in the battle under way, besides Seeker Torpedoes'. */
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  rerolls(seat: number) {
    return 0;
  }
  /** The hits an intercept would land in the battle under way: the defender's fresh ships, or the Irregular's Weapons instead. */
  interception() {
    const { defender, system } = this.battle!;
    const d = this.players[defender] as Player | undefined;
    return d && this.is(defender, "LEAD15") ? this.weapons(d) : this.fresh[system][defender];
  }
  /** Rolls a die: its face's index. */
  die(kind: keyof typeof DICE) {
    const f = Math.floor(this.rng() * 6);
    this.log?.(`die ${kind} ${f}`);
    return f;
  }
  /** Rolls a battle's dice. */
  roll(c: Of<"battle">) {
    const b = this.battle!;
    const seat = b.attacker;
    const p = this.players[seat];
    const { assault, skirmish, raid } = c;
    const roll = b.roll;
    let [hits, blanks] = [0, 0];
    const seeker = this.knows(p.seat, "L14");
    const vision = this.visionary(seat);
    const tricky = this.is(p.seat, "LEAD11");
    const counts = seeker || vision || this.rerolls(seat) ? [0, 0, 0, 0, 0, 0] : null;
    const raided = (tricky || vision) && raid ? [0, 0, 0, 0, 0, 0] : null;
    const dice: [keyof typeof DICE, number][] = [
      ["assault", assault],
      ["skirmish", skirmish],
      ["raid", raid],
    ];
    for (const [kind, k] of dice)
      for (let i = 0; i < k; i++) {
        const j = this.die(kind);
        const f = DICE[kind][j];
        for (const key in roll) roll[key as keyof Face] += f[key as keyof Face];
        if (kind === "assault" && counts) counts[j === 3 ? 2 : j]++;
        if (kind === "raid" && raided) raided[j === 3 ? 2 : j]++;
        if (kind !== "skirmish") continue;
        if (f.hit) hits++;
        else blanks++;
      }
    b.assaults = assault;
    b.assault = counts;
    if (raided) b.raided = raided;
    this.stack.push({ t: "rolled" });
    const cards = [
      vision && "L19",
      seeker && this.fresh[b.system][seat] && assault && "L14",
      assault && this.rerolls(seat) && "F107",
      skirmish && this.has(p.seat, "BC13") && !b.cadre && this.weapons(p) && "BC13",
      tricky && raid && this.varied(seat) && "LEAD11",
    ].filter((x) => typeof x === "string");
    if (!cards.length) return;
    const t: Extract<Task, { t: "recasts" }> = { t: "recasts", seat, cards, hits, blanks, raid };
    if (cards.length > 1) this.stack.push(t);
    else this.recast(t, cards[0]);
  }
  /** The types of resource `seat` has. */
  varied(seat: number) {
    return RESOURCES.filter((r) => this.owned(seat, r) > 0).length;
  }
  /** Asks `t.seat` which dice `card` rerolls. */
  recast({ seat, hits, blanks, raid }: Extract<Task, { t: "recasts" }>, card: string) {
    const b = this.battle!;
    const skirmish = hits + blanks;
    // Seeker Torpedoes and Hunter Squads
    if (card === "L14") this.stack.push({ t: "torpedo", seat, max: Math.min(b.assaults, this.fresh[b.system][seat]) });
    if (card === "F107") this.stack.push({ t: "torpedo", seat, max: Math.min(b.assaults, this.rerolls(seat)) });
    if (card === "BC13") this.stack.push({ t: "reroll", seat, max: Math.min(skirmish, this.weapons(this.players[seat])), hits, blanks });
    // Tricky
    if (card === "LEAD11") this.stack.push({ t: "torpedo", seat, max: Math.min(raid, this.varied(seat)), raid: true });
    // Empath's Vision: any of each kind of die
    if (card !== "L19") return;
    this.stack.push({ t: "vision" });
    if (raid) this.stack.push({ t: "torpedo", seat, max: raid, raid: true, vision: true });
    if (skirmish) this.stack.push({ t: "reroll", seat, max: skirmish, hits, blanks, vision: true });
    if (b.assaults) this.stack.push({ t: "torpedo", seat, max: b.assaults, vision: true });
  }
  /** Rerolls the assault or raid dice `c` names. */
  torpedo(c: Of<"torpedo">) {
    const b = this.battle!;
    const [faces, counts] = c.raid ? [DICE.raid, b.raided!] : [DICE.assault, b.assault!];
    for (const f of ASSAULT)
      for (let i = 0; i < c.dice[f]; i++) {
        counts[f]--;
        for (const key in b.roll) b.roll[key as keyof Face] -= faces[f][key as keyof Face];
        const g = this.die(c.raid ? "raid" : "assault");
        counts[g === 3 ? 2 : g]++;
        for (const key in b.roll) b.roll[key as keyof Face] += faces[g][key as keyof Face];
      }
  }
  /** Rerolls the skirmish dice `c` names. */
  shake(c: Of<"reroll">) {
    const roll = this.battle!.roll;
    let hits = 0;
    for (let i = 0; i < c.hits + c.blanks; i++) hits += DICE.skirmish[this.die("skirmish")].hit;
    roll.hit += hits - c.hits;
    // Skirmishers or Empath's Vision still to come
    const next = this.stack.findLast((t) => t.t === "recasts");
    if (!next) return;
    next.hits += hits - c.hits;
    next.blanks -= hits - c.hits;
  }
  /** Empath's Vision: whether `seat` may reroll the dice they roll. */
  visionary(seat: number) {
    const p = this.players[seat];
    return p.lore.length > 0 && this.knows(p.seat, "L19") && this.live("empath");
  }
  /** Before the attacker collects dice: Railgun Arrays' hit, then Predictive Sensors' moves (the attacker orders them, 22.1.2, and the hit first never costs it more). */
  brace(c: Of<"battle">) {
    const { system: s, defender: def } = c;
    const sensors = this.knows(def, "L15") && this.adj[s].some((x) => this.fresh[x][def]);
    const railgun = this.knows(def, "L12") && this.fresh[s][def] > 0;
    if (!sensors && !railgun) return this.roll(c);
    this.stack.push({ t: "railgun", c });
    if (sensors) this.stack.push({ t: "sensors", seat: def, system: s, done: [] });
    if (railgun) {
      this.log?.(`${def} uses L12`);
      this.stack.push({ t: "hits", on: "attacker", n: 1 });
    }
  }
  /** After a tax or Nurture: Mythic, once the player has arranged what they gained (rule 9.2.1), and Ruthless's offer. */
  taxed(seat: number, c: Of<"tax"> | Of<"nurture">) {
    const p = this.players[seat];
    if (this.is(p.seat, "LEAD14") && TYPE[c.system] && !this.mythic?.[c.system]) {
      const i = this.stack.findLastIndex((x) => x.t === "arrange" && x.seat === seat);
      this.stack.splice(i < 0 ? this.stack.length : i, 0, { t: "mythic", seat, system: c.system });
    }
    if (this.is(p.seat, "LEAD10") && this.turn && !this.turn.ruthless && c.slot >= 0) this.stack.push({ t: "ruthless", seat, c });
  }
  /** Tax Riots: taxing a Loyal city puts an agent in the taxer's own Captives. */
  toll(seat: number) {
    const p = this.players[seat];
    if (this.sitting("tax") !== "agent" || !p.agents) return;
    p.agents--;
    p.captives[seat]++;
  }
  /** Takes the action again that Ruthless repeats. */
  retake({ seat, c, of }: Extract<Task, { t: "retake" }>) {
    if (of !== undefined) this.capture(seat, of);
    this.act(seat, c, false);
    // the same starport built again
    if (c.kind === "build") this.turn!.built.splice(this.turn!.built.lastIndexOf(c.system), 1);
  }
  /** Ruthless: hits the city `c` taxed, or the starport it built at. A destroyed Loyal city Provokes Outrage. Returns a destroyed Rival's building. */
  wreck(seat: number, c: Of<"tax"> | Of<"nurture"> | Of<"build">): Building | undefined {
    const s = c.system;
    const bs = this.buildings[s];
    let i = c.kind === "build" ? (c.yard ?? bs.findIndex((b) => b?.kind === "starport" && b.owner === seat)) : c.slot;
    // Empath's Bond builds at a Rival's
    if (i < 0) i = bs.findIndex((b) => b?.kind === "starport");
    const b = bs[i];
    if (!b) return;
    if (!b.damaged) {
      b.damaged = true;
      this.log?.(`${seat} damages ${b.owner}'s ${b.kind} at ${name(s)}`);
      return;
    }
    if (b.owner !== seat) {
      this.hit(s, b.owner, `damaged ${b.kind}`, seat, undefined, i);
      return b;
    }
    this.log?.(`${seat} destroys ${seat}'s ${b.kind} at ${name(s)}`);
    this.raze(s, i);
    this.restore(seat, PIECE[b.kind]);
    if (b.kind === "city") for (const r of TYPE[s] ? [this.planet(s)!] : this.gateTypes(s)) this.outrage(seat, r, null);
    return b;
  }

  /** The players whose ships `c` moves. */
  sails(seat: number, c: Of<"move">) {
    return c.fresh || c.damaged ? [seat] : [];
  }
  /** A move's first hop. */
  embark(seat: number, c: Of<"move">) {
    this.hop(seat, c, this.catapults(seat, c.from), 0, this.drives(seat, c));
  }
  /** Sprinter Drives: starts the list of ships `c` moves that may move once more. */
  drives(seat: number, c: { fresh: number }): Moved | null {
    return c.fresh > 0 && this.knows(seat, "L03") ? [] : null;
  }
  /** Moves ships one hop; from a Loyal starport they keep going through gates nobody else controls. Then Sprinter Drives' move, with `sprint`, the ships dropped so far. */
  hop(seat: number, c: Of<"move">, catapult: boolean, hops: number, sprint: Moved | null = null) {
    const ctl = this.controller(c.to);
    const guards = ctl !== null && !this.hostile(c.to, ctl);
    this.fresh[c.from][seat] -= c.fresh;
    this.damaged[c.from][seat] -= c.damaged;
    this.fresh[c.to][seat] += c.fresh;
    this.damaged[c.to][seat] += c.damaged;
    // Gate Ports
    if (isGate(c.to) && guards && this.knows(ctl, "L08") && this.port(ctl, c.to)) for (const o of this.sails(seat, c)) if (o !== ctl) this.capture(ctl, o);
    if (catapult && isGate(c.to) && !this.halts(seat, c.to, ctl)) this.stack.push({ t: "catapult", seat, at: c.to, fresh: c.fresh, damaged: c.damaged, hops: hops + 1, sprint });
    else if (sprint) this.sprint(seat, c.fresh ? [...sprint, [c.to, c.fresh]] : sprint);
  }
  sprint(seat: number, moved: Moved) {
    // a Catapult can drop ships at the same gate twice
    const at = new Map<number, number>();
    for (const [s, k] of moved) at.set(s, (at.get(s) ?? 0) + k);
    if (at.size) this.stack.push({ t: "sprint", seat, moved: [...at] });
  }
  /** Moves of up to `fresh` and `damaged` ships from `from` to each neighbor, 2 at most for the Rebel (Disorganized). */
  moves(seat: number, from: number, fresh: number, damaged: number, out: Choice[]) {
    const most = this.is(seat, "LEAD05") ? 2 : Infinity;
    for (const to of this.adj[from]) for (let i = 0; i <= fresh; i++) for (let j = 0; j <= damaged && i + j <= most; j++) if (i || j) out.push({ kind: "move", from, to, fresh: i, damaged: j });
  }
  /** Fire Rifles from `s`, with every die, then with fewer. */
  fires(seat: number, s: number, target: number, defender: number, out: Choice[]) {
    out.push({ kind: "rifles", system: s, target, defender });
    for (let dice = 1; dice < Math.min(6, this.shots(seat, s)); dice++) out.push({ kind: "rifles", system: s, target, defender, dice });
  }
  /** Galactic Rifles' dice from `s`. */
  shots(seat: number, s: number) {
    return this.fresh[s][seat];
  }
  /** Whether something works after `seat` battles `def` at `s`, even with no dice. */
  drills(seat: number, s: number, def: number) {
    const p = this.players[seat];
    const hurt = this.damaged[s][seat] > 0;
    return (
      (hurt && this.knows(seat, "L07")) ||
      [seat, def].some((q) => this.is(q, "LEAD16") && this.damaged[s][q] > 0 && this.docks(q) > 0) ||
      (this.is(p.seat, "LEAD06") && this.tactical()) ||
      (p.guild.length > 0 && ((hurt && this.has(p.seat, "KC04")) || (this.fresh[s][seat] > 0 && this.has(p.seat, "KC10"))))
    );
  }
  /** Whether Tactical's move follows a battle: one a pip pays for, on a Copy or Pivot. */
  tactical() {
    if (!this.turn || !copyOrPivot(this.turn.mode)) return false;
    const t = this.stack.at(-1);
    if (t?.t !== "railgun") return t?.t !== "free" && t?.t !== "extra";
    let i = this.stack.findLastIndex((x) => x.t === "fought") - 1;
    while ((this.stack[i] as Task | undefined)?.t === ("liaison" as string)) i--;
    const next = this.stack[i];
    return next?.t === "extra" && next.allowed[0] === "move";
  }
  /** The starports `seat` controls. */
  docks(seat: number) {
    let k = 0;
    for (let x = 0; x < this.systems; x++) if (this.controls(x, seat)) for (const b of this.buildings[x]) if (b?.kind === "starport") k++;
    return k;
  }
  /** Battle dice beyond one a ship: Gatekeepers' at a gate, and Committed's. */
  extraDice(seat: number, s: number) {
    const p = this.players[seat];
    return (isGate(s) && this.has(p.seat, "BC08") ? 2 : 0) + (this.is(p.seat, "LEAD05") ? 2 : 0);
  }
  /** Whether a move from `s` may Catapult: from a Loyal starport, any starport with Empath's Bond, or only from gates for the Shaper (Ancient). */
  catapults(seat: number, s: number) {
    if (this.is(seat, "LEAD14")) return isGate(s);
    const bond = this.bonded(seat);
    return this.buildings[s].some((b) => b?.kind === "starport" && (b.owner === seat || bond));
  }
  /** The pips `p` has on a Pivot with `card`: Creative's are all of them when it outranks the lead card. */
  pivots(p: Player, card: Card) {
    return p.leader === "LEAD18" && card.number > this.leadNumber ? card.pips : 1;
  }
  /** Attuned, Insatiable and Firebrand: a Copy or Pivot's tax or nurture gains one more. */
  attuned(seat: number, pip: boolean) {
    const p = this.players[seat];
    if (!pip || !copyOrPivot(this.turn!.mode)) return;
    const extra = ATTUNED[p.leader ?? ""];
    if (extra) this.award(seat, [extra], 1, ` from ${p.leader}`);
  }
  /** Tactical and Charismatic: the action the move or influence on top of the stack must leave legal. */
  paired(): Action | null {
    const t = this.stack.at(-2);
    return t?.t === "free" && t.paired ? t.allowed[0] : null;
  }
  /** How many of `owner`'s ships `seat` may guide along with `loyal` Loyal ships. */
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  guidable(seat: number, owner: number, loyal: number) {
    return Infinity;
  }
  /** The ships Force Beams may guide, one owner at a time. */
  guides(t: Extract<Task, { t: "guide" }>): Choice[] | null {
    const out: Choice[] = [];
    for (let o = t.owner; o < this.navies() && !out.length; o++) {
      const [f, d] = [this.fresh[t.from][o], this.damaged[t.from][o]];
      const guide = { kind: "guide", from: t.from, to: t.to, owner: o } as const;
      const loose = this.loose(t.from, o);
      const most = this.guidable(t.seat, o, t.loyal ?? 0);
      if (f + d && most) for (let fresh = 0; fresh <= Math.min(loose, most); fresh++) for (let damaged = 0; damaged <= Math.min(d, most - fresh); damaged++) out.push({ ...guide, fresh, damaged });
      if (f > loose) for (let fresh = 1; fresh <= f; fresh++) for (let damaged = 0; damaged <= d; damaged++) out.push({ ...guide, fresh, damaged, flagship: true });
    }
    return out.length ? out : null;
  }
  /** Whether `then` is still legal after `c`, or after some way to go on with its move. */
  leaves(seat: number, c: Choice, then: Action, left = Infinity): boolean {
    const g = this.clone();
    g.log = undefined;
    const top = g.stack.at(-1)!.t;
    if (top === "catapult" || top === "sprint") {
      g.apply(c);
      return g.reaches(seat, then, left);
    }
    if (c.kind === "move") {
      g.embark(seat, c);
      return g.reaches(seat, then);
    }
    g.act(seat, c, false);
    return g.actions(seat, [then], true).some((x) => x.kind === then);
  }
  /** Whether `then` is legal now, or somewhere the moving ships can still go together in `left` hops. */
  reaches(seat: number, then: Action, left = Infinity, seen = new Set<string>()): boolean {
    if (this.actions(seat, [then], true).some((x) => x.kind === then)) return true;
    const t = this.stack.at(-1);
    if (!left || (t?.t !== "catapult" && t?.t !== "sprint")) return false;
    const out: Choice[] = t.t === "catapult" && t.sprint ? [{ kind: "stop" }] : [];
    if (t.t === "catapult") this.moves(seat, t.at, t.fresh, t.damaged, out);
    else for (const [from, fresh] of t.moved) this.moves(seat, from, fresh, 0, out);
    const all = (from: number) => (t.t === "catapult" ? t.fresh + t.damaged : t.moved.find(([s]) => s === from)![1]);
    return out.some((c) => {
      if (c.kind === "move" && (c.imperial || c.judged || c.fresh + c.damaged < all(c.from))) return false;
      const key = `${left} ` + (c.kind === "move" ? `${t.t} ${t.t === "catapult" && !!t.sprint} ${c.to}` : `stop ${t.t === "catapult" && t.at}`);
      if (seen.has(key)) return false;
      seen.add(key);
      const g = this.clone();
      g.log = undefined;
      g.apply(c);
      return g.reaches(seat, then, left - 1, seen);
    });
  }

  endPrelude() {
    const turn = this.turn!;
    if (!turn.prelude) return;
    turn.prelude = false;
    for (const r of turn.spent) this.expend(r);
    turn.spent = [];
  }

  /** The holder passes the initiative, then uses the cards that work when they do. */
  yields(chose: boolean) {
    const seat = this.initiative;
    this.passInitiative(chose);
    this.when(seat, "pass");
  }
  /** The holder skips their turn: initiative goes to the next player with cards and the round ends. */
  passInitiative(chose: boolean) {
    const withCards = this.players.filter((p) => p.hand.length).length;
    if (chose) this.passes++;
    for (let i = 1; i <= this.n; i++) {
      const seat = (this.initiative + i) % this.n;
      if (this.players[seat].hand.length) {
        this.initiative = seat;
        break;
      }
    }
    // the last pass hands the marker on too (5.1.2), and then the chapter ends
    if (!withCards || this.passes >= withCards) {
      this.log?.(`everyone passes`);
      this.stack.push({ t: "endChapter" });
      return;
    }
    this.stack.push({ t: "lead" });
  }

  /** Unions draw their cards back, the rest go to the action discard pile, and the initiative moves. */
  endRound() {
    const first = this.initiative;
    if (this.seized !== null) this.initiative = this.seized;
    else if (this.surpass) this.initiative = this.surpass[0];
    // a card both a Union and The Young Light claim goes to the first in Choice Order
    const after = (seat: number) => (seat - first + this.n) % this.n;
    for (const [i, u] of this.unions.entries()) {
      if (!this.unions.some((v, j) => v.target === u.target && (after(v.seat) < after(u.seat) || (after(v.seat) === after(u.seat) && j < i)))) this.players[u.seat].hand.push(this.played[u.target].card);
      this.ditch(u.card);
    }
    for (const [i, x] of this.played.entries()) if (!x.card.mandate && !this.unions.some((u) => u.target === i)) (this.split && x.up ? this.faceup : this.discard).push(x.card);
    if (this.truce) this.shuffleIn(this.truce);
    this.truce = null;
    this.played = [];
    this.unions = [];
    this.lead = null;
    this.declared = false;
    this.seized = null;
    this.surpass = null;
    this.battle = null;
    this.stack.push(this.players.some((p) => p.hand.length) ? { t: "lead" } : { t: "endChapter" });
  }

  /**
   * Each seat's place in ambition `a`, then the neutral's: 1st, 2nd, 3rd, or 0 for nothing. Players tied for a
   * place take the next one down, and nobody else takes that one. Only a 5-player game has a third place.
   */
  places(a: Box) {
    const all = [...this.players.map((p) => this.count(a, p.seat)), this.neutral?.[a as Ambition] ?? 0];
    const prophecy = this.artifact("KA10");
    if (prophecy?.adding) all[prophecy.seat] += this.chapter;
    const out = all.map(() => 0);
    const last = this.n === 5 ? 3 : 2;
    let left = all.slice();
    for (let place = 1; place <= last;) {
      const top = Math.max(...left);
      if (top <= 0) break;
      const tied = left.flatMap((k, i) => (k === top ? [i] : []));
      if (tied.length > 1) place++;
      if (place > last) break;
      for (const i of tied) out[i] = place;
      left = left.map((k, i) => (tied.includes(i) ? 0 : k));
      place++;
    }
    return out;
  }

  /** Whether the game ends after this chapter. */
  ends(best: number) {
    return best >= TARGET[this.n] || this.chapter === 5;
  }
  /** What follows this chapter's scoring. */
  following(): Task {
    return { t: "chapter" };
  }
  /** After ambition `a` scores: each seat's place, then the neutral's, and everyone's Power before. */
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  scored(a: Ambition, place: number[], before: number[]) {}

  endChapter() {
    for (const p of this.players) this.discard.push(...p.hand.splice(0).filter((c) => !c.mandate));
    // Parade-Masters and artifacts have choices to make in scoring
    if ((this.vaults && this.players.some((p) => this.has(p.seat, "KC22"))) || this.trove)
      this.stack.push(
        { t: "wrap" },
        ...AMBITIONS.filter((a) => this.live(a) || this.writ())
          .map((a): Task => ({ t: "tally", a }))
          .reverse(),
      );
    else {
      for (const a of AMBITIONS) this.score(a);
      this.wrap();
    }
  }
  /** Scores ambition `a`. With `parade`, that winner also takes second place's Power (Parade-Masters). */
  score(a: Ambition, parade: number | null = null) {
    let ms = this.markers.filter((m) => m.box === a);
    // Emperor's Writ
    const undeclared = !ms.length && this.writ();
    if (undeclared) ms = [this.markers.reduce((x, m) => (m.first < x.first ? m : x))];
    if (!ms.length) return;
    const place = this.places(a);
    const prophecy = this.artifact("KA10");
    const added = prophecy?.adding ? this.chapter : 0;
    if (prophecy) prophecy.adding = false;
    if (!place.some(Boolean)) return;
    if (parade !== null) this.drop(parade, "KC22");
    const before = this.players.map((p) => p.power);
    const sign = this.sitting("scores")?.(a) ?? 1;
    const first = sign * ms.reduce((x, m) => x + m.first, 0);
    const second = sign * ms.reduce((x, m) => x + m.second, 0);
    const third = sign * ms.reduce((x, m) => x + m.third, 0);
    this.players.forEach((p, i) => {
      // Just, Violent and Academic: second place's Power for first, and none for second. Proud: first place only.
      const just = p.leader === JUST[a];
      const proud = this.is(p.seat, "LEAD12");
      if (place[i] === 1) p.power += just ? second : first + (undeclared ? 0 : this.bonus(p));
      else if (place[i] === 2 && !just && !proud && parade === null) p.power += second;
      else if (place[i] === 3 && !proud) p.power += third;
      if (i === parade && !just) p.power += second;
    });
    // True Believer
    const testament = this.artifact("KA12");
    const believer = testament ? this.players.findIndex((p, i) => place[i] === 1 && this.is(p.seat, "LEAD23")) : -1;
    if (believer >= 0 && testament!.seat !== believer) this.pilfer(believer, testament!);
    this.scored(a, place, before);
    this.log?.(
      `${a}: ${this.players.map((p) => this.count(a, p.seat) + (p.seat === prophecy?.seat ? added : 0)).join(" ")}${this.neutral ? ` (${this.neutral[a] ?? 0})` : ""} → ${this.players.map((p) => p.power).join(" ")} +${this.players.map((p, i) => p.power - before[i]).join(" ")}`,
    );
  }
  /** Returns every Captive after Tyrant, or every Trophy after Warlord. */
  amnesty(a: Ambition) {
    if (a === "tyrant") for (const p of this.players) this.disperse(p.captives);
    if (a === "tyrant" && this.trove?.crates) for (const box of this.trove.crates) for (const r of box.splice(0)) this.expend(r);
    if (a === "warlord")
      for (const p of this.players)
        p.trophies.forEach((t, owner) => {
          p.trophies[owner] = [0, 0, 0, 0];
          t.forEach((count, k) => count && this.restore(owner, k, count));
        });
  }
  /** What a scored ambition's cleanup returns or discards. */
  clean(a: Ambition) {
    // Lavish
    if (a === "tycoon")
      for (const p of this.players)
        if (this.is(p.seat, "LEAD03")) {
          const k = this.strip(p.seat, "fuel");
          if (k) this.log?.(`${p.seat} discards ${k} fuel to LEAD03`);
        }
    this.amnesty(a);
  }
  /** The end of a chapter, once its ambitions have scored. */
  wrap() {
    this.cartels();
    const scored = (a: Ambition) => this.live(a) || this.writ() || !!this.artifact("KA09")?.scored.includes(a);
    if (scored("tycoon")) this.clean("tycoon");
    this.stack.push(this.following());
    if (scored("tyrant")) this.clean("tyrant");
    if (scored("warlord")) this.clean("warlord");
    for (const m of this.markers) m.box = null;
    if (this.trove) {
      for (const m of this.markers) delete m.on;
      this.trove.artifacts = this.trove.artifacts.filter((a) => !a.used);
      const { seizing } = this.trove;
      if (seizing) {
        seizing.shown = null;
        if (seizing.stack.length) this.stack.push({ t: "stoke", seat: this.players.findIndex((p) => this.is(p.seat, "LEAD24")) });
      }
    }
    if (this.feature) this.surge();
    const flip = this.markers.filter((m) => !m.flipped).sort((a, b) => a.first - b.first)[0];
    if (flip) {
      const i = this.markers.indexOf(flip);
      if (this.n === 5) [flip.first, flip.second, flip.third, flip.flipped] = [MARKERS5[i][3], MARKERS5[i][4], MARKERS5[i][5], true];
      else [flip.first, flip.second, flip.flipped] = [MARKERS[i][2], MARKERS[i][3], true];
    }
    const best = Math.max(...this.players.map((p) => p.power));
    if (this.ends(best)) {
      this.over = true;
      this.winner = this.order().find((s) => this.players[s].power === best)!;
      this.log?.(`winner ${this.winner} with ${best}`);
      return;
    }
    this.chapter++;
    if (this.politics !== "chaotic") return;
    const size = this.court.length;
    const empty = this.court.filter((x) => !x.agents.some(Boolean));
    this.court = this.court.filter((x) => !empty.includes(x));
    this.shuffleIn(...empty.map((x) => x.card));
    while (this.court.length < size) this.refill(this.court.length);
  }
}

/** Whether `a` is the same action as `b`, whatever its details. */
const alike = (a: Choice, b: Choice) =>
  a.kind === b.kind && (a.kind !== "use" || b.kind !== "use" || (a.card === b.card && (a.system === undefined) === (b.system === undefined) && (a.target === undefined) === (b.target === undefined)));

/** Whether `c` is a card the Oracle asked for. "zeal" asks for any Faithful card. */
const asked = (c: Card, by: { suit?: Suit; number?: number }) => (by.suit === "zeal" ? !!c.faithful : c.suit === by.suit) || c.number === by.number;

export const same = (a: Card, b: Card) => a.suit === b.suit && a.number === b.number;
/** `hand` less one `card`. Farseers can give a player a second Mandate. */
const without = (hand: Card[], card: Card) => {
  const i = hand.findIndex((x) => same(x, card));
  return i < 0 ? hand : hand.toSpliced(i, 1);
};

function seatOf(t: Task, g: Game): number {
  if ("seat" in t) return t.seat;
  if (t.t === "lead") return g.initiative;
  return g.battle!.attacker;
}
