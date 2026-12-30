import { type Action, ACTIONS, AMBITIONS, type Ambition, type Card, deck, FAITHFUL, label, MACHINES } from "./cards.ts";
import type { Court } from "./court.ts";
import {
  B_FATES,
  C_FATES,
  dealtIn,
  CAMPAIGN_COURT,
  COUNCIL,
  DEMAND,
  FATE_CARDS,
  FAITH,
  FATES,
  GOVERN,
  type Govern,
  GRAND,
  LIAISONS,
  LORE_COURT,
  lores,
  REFUGEES,
  RESOLUTION,
  RESOLUTION2,
  UNSTABLE,
  UPGRADE_CARDS,
} from "./fates.ts";
import {
  AGENT,
  type Box,
  type Turn,
  CARTELS as BASE_CARTELS,
  CITY,
  type Choice,
  copying,
  DICE,
  discards,
  face,
  Game,
  LOYAL,
  MARKERS,
  type Of,
  PIECE,
  type Player,
  type Policy,
  RAID,
  same,
  SHIP,
  shuffle,
  STARPORT,
  type Target,
  type Task,
  standard,
} from "./game.ts";
import { HALLS_CARDS, HALLS_RESOLUTION, HALLS_RESOLUTION2, HERALD_EDICTS, HERALDS, NEW_FATES } from "./halls.ts";
import { cluster, isGate, name, RESOURCES, type Resource, SLOTS, SYSTEMS, TYPE } from "./map.ts";

type Piece = { kind: "city" | "starport"; damaged: boolean };
/** A Flagship: the system its piece is in, and its board's 6 Upgrade slots with an Armor slot above each. */
export type Flagship = { system: number; upgrades: (Piece | null)[]; armor: (Piece | null)[] };
/** The Flagship board's slots, left to right, and the planet type each Upgrade and its Armor builds at. Hull builds at any planet. */
export const UPGRADES = UPGRADE_CARDS.map((c) => c.name);
const [SLIPSTREAM, TRACTOR, CONTROL, DEFENSE, CRANE, HULL] = [0, 1, 2, 3, 4, 5];
export const UPGRADE_AT: (Resource | null)[] = ["fuel", "relic", "psionic", "weapon", "material", null];
export const ARMOR_AT: (Resource | null)[] = ["relic", "weapon", "material", "psionic", "fuel", null];
/** The B Fates whose Act II setup starts with a Flagship. */
/** Every ambition box, and the Ideal markers there are to go in them. */
const BOXES: readonly Box[] = [...AMBITIONS, "edenguard", "blightkin"];
const IDEALS = 5;
/** The tile a player may declare instead. */
const TILES: Partial<Record<Ambition, Box>> = { tycoon: "edenguard", empath: "blightkin" };
/** A Favor to give, and who picks which. */
type Boon = { from: number; to: number; by: number };
const FLAGSHIPS = ["F9", "F10", "F11", "F12"];
const ENV = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env;
/**
 * HRF's readings, for comparing with people's numbers only (`HRF=1`): Spread Empathy counts any
 * resource spent in the Prelude, the Guardian starts at 15, an ambition nobody qualifies for counts as
 * undeclared, and the Hegemon's Banners count twice only for exactly one ambition won.
 */
const HRF = !!ENV?.HRF;
/** Whether scripts' campaigns play Campaign Kit One (`KIT=1`). Online, each game says. */
const KIT = !!ENV?.KIT;
/** Whether those deal Beyond the Reach's new Fates too (`KIT=1 HALLS=1`). */
const HALLS = !!ENV?.HALLS;
/** Campaign Kit One's objective starts at 2, 3 and 4 players, by Fate and Act, where they changed. */
const KIT_START: Record<string, [number, number, number]> = { "F7|1": [20, 20, 20], "F3|2": [11, 11, 11], "F10|2": [18, 16, 14] };

/** A Negotiation action in a Summit: what one player does for a Rival. */
export type Deal =
  | { a: "cede"; system: number; piece: Target; forced?: Target[] } // Campaign Kit One: a force replaces several
  | { a: "delegate"; card: number; forced?: number }
  | { a: "favor" }
  | { a: "captive"; of: number; ship?: true }
  | { a: "trophy"; of: number; k: number }
  | { a: "owed"; of: number }
  | { a: "resource"; slot: number }
  | { a: "league"; k: number }
  | { a: "invite" }
  /** Campaign Kit One: the First Regent's consent to Petition Council. */
  | { a: "petition" }
  /** The Grand Ball: consent to swap one card with it. */
  | { a: "ball" }
  /** The Councilor's Shape Policy: `policy` is the one to change to, or the current one to keep. Then Administer, Forgive, and Honor. */
  | { a: "shape"; policy: Govern }
  | { a: "audit"; resource: Resource }
  | { a: "pardon" }
  | { a: "honor" }
  /** Dance Partners: the Socialite's Future Partner token. */
  | { a: "partner" }
  | { a: "lore"; id: string }
  | { a: "golem"; golem: number }
  | { a: "guild"; card: number }
  | { a: "forgive"; r: Resource }
  | { a: "share"; token: number }
  | { a: "peace"; cluster: number };

/** What a proposal of several actions has beyond its first `give` and `get`. While it's being made, `get` has everything asked for. */
export type Also = { give: Deal[]; get: Deal[] };
/** Each side of a proposal, whole. */
export const sides = (x: { give: Deal | null; get?: Deal | null; also?: Also }): Also => ({
  give: [...(x.give ? [x.give] : []), ...(x.also?.give ?? [])],
  get: [...(x.get ? [x.get] : []), ...(x.also?.get ?? [])],
});
/** Negotiation actions a proposal has at most one of. */
const ONCE = ["invite", "petition", "ball", "partner", "shape", "audit", "pardon", "honor"];

type Spoil = "trophy" | "captive" | "resource";
export type CampaignChoice =
  | { kind: "titles"; now: boolean }
  | { kind: "fate"; fate: string }
  | { kind: "settle"; system: number; piece: "city" | "starport" }
  | { kind: "event"; card: Card }
  | { kind: "summit" }
  | { kind: "resolve"; what: "crises" | "edicts" }
  | { kind: "laugh"; says: [boolean, boolean] }
  | { kind: "loot"; resource: Resource }
  | { kind: "petition" }
  | { kind: "leave" }
  | { kind: "revive" }
  | { kind: "force"; from: number; deal: Deal; spies?: number[] }
  | { kind: "offer"; to: number; deal: Deal | null }
  | { kind: "ask"; deal: Deal | null }
  /** One more thing in the proposal, given or asked for, before the `ask` that sends it. */
  | { kind: "add"; give: boolean; deal: Deal }
  | { kind: "answer"; accept: boolean }
  | { kind: "enforce" }
  | { kind: "policy"; policy: Govern }
  | { kind: "demand"; resource: Resource; slot?: number }
  | { kind: "claim"; what: "captive" | "trophy"; of: number; k: number }
  | { kind: "exile" }
  | { kind: "requisition"; system: number }
  | { kind: "plunder"; /** At a gate, whose cities can have several types. */ resource?: Resource }
  | { kind: "place"; card: number }
  | { kind: "drop"; card: number }
  | { kind: "purge"; cluster: number }
  | { kind: "parade"; system: number }
  | { kind: "export"; slots: number[] }
  | { kind: "spy"; to: number; card: Card }
  | { kind: "hand"; card: Card }
  | { kind: "teach"; card: number }
  | { kind: "awaken" }
  | { kind: "golem"; golem: number }
  | { kind: "smite"; system: number }
  | { kind: "lodge"; to: number; slot?: number }
  | { kind: "shed"; golem: number }
  | { kind: "bargain"; card: number; rival: number }
  | { kind: "snatch"; golem: number }
  | { kind: "hush"; golems?: number[] }
  | { kind: "recover"; card: number }
  | { kind: "fief"; card: number; system?: number; slot?: number }
  | { kind: "reprisal"; cluster: number; imperial: boolean }
  | { kind: "insiders" }
  | { kind: "revolt"; system: number }
  | { kind: "withdraw"; card: number }
  | { kind: "apostasy"; ambition: Box }
  /** An Imperial ship an Outlaw's replaces. */
  | { kind: "defect"; system: number; damaged: boolean }
  | { kind: "pilgrimage"; suit: Resource }
  | { kind: "scrapShip"; system: number; /** Which one, where there are both. */ damaged?: boolean }
  | { kind: "seek"; owner: number; damaged: boolean }
  | { kind: "pilgrim"; token: number; to: number }
  | { kind: "deliver" }
  | { kind: "rumor"; token: number }
  | { kind: "anger" }
  | { kind: "assemble" }
  | { kind: "levy"; vassal: number }
  | { kind: "feast"; cluster: number }
  | { kind: "agenda"; ambition: Ambition; marker: number }
  | { kind: "anoint"; seat: number }
  | { kind: "stash"; r: Resource }
  | { kind: "outfit"; slot: number; armor: boolean; piece: "city" | "starport" }
  | { kind: "colors"; system: number }
  | { kind: "freeze" }
  | { kind: "relics"; k: number; /** How many from each of `reliquaries`, when more than one holds any. */ from?: number[]; /** Which of their board's, when the copies' raid costs differ. */ slots?: number[] }
  | { kind: "guess"; system: number }
  | { kind: "alt" }
  | { kind: "seed" }
  | { kind: "seeded"; system: number }
  | { kind: "recall"; card: number }
  | { kind: "passage"; system: number }
  | { kind: "bunker"; system: number; rival: number | null }
  | { kind: "release"; system: number }
  | { kind: "clash"; card: number }
  | { kind: "mug"; of: number }
  | { kind: "surrender"; to: number }
  | { kind: "ambush" }
  | { kind: "ransom"; yield: boolean }
  | { kind: "plot"; of: number }
  | { kind: "break"; slot: number | null }
  | { kind: "precede"; cartel: boolean }
  | { kind: "foil"; plot: number; of: number }
  | { kind: "balk"; cluster: number }
  | { kind: "angered"; cluster: number }
  | { kind: "harvest"; system: number; as: Resource }
  /** Mind Managers peeks at `rival`'s hand, then takes and gives by place in each hand. */
  | { kind: "manipulate"; rival: number; take?: number; give?: number }
  | { kind: "pacify" }
  | { kind: "worship"; system: number; slot: number }
  | { kind: "idol"; golem: number }
  | { kind: "feed"; lore?: string; golem?: number }
  | { kind: "sate"; card: number }
  | { kind: "sponsor"; ambition: Ambition }
  | { kind: "endow"; resource: Resource; slot?: number }
  | { kind: "stipend"; resource: Resource }
  | { kind: "grant"; resource: Resource }
  | { kind: "foundry"; system: number; piece: "fresh" | "damaged" }
  | { kind: "flagship"; system: number }
  | { kind: "upgrade"; slot: number; armor: boolean; piece: "city" | "starport" }
  | { kind: "refit"; slot: number; armor: boolean; /** Whose Flagship, when it isn't the player's own. */ owner?: number }
  | { kind: "dismantle"; slot: number; armor: boolean }
  | { kind: "salve"; owner: number; system: number }
  | { kind: "slipstream"; to: number; fresh: number; damaged: number; flagship: boolean; imperial?: [fresh: number, damaged: number]; judged?: [fresh: number, damaged: number, flagship?: true]; by?: number }
  | { kind: "collect"; board: boolean; slot?: number }
  | { kind: "calm"; resource: Resource }
  | { kind: "enlist" }
  | { kind: "compel"; holder: number; spies?: number[] }
  | { kind: "broker"; cluster: number; favors: number[] }
  | { kind: "absolve"; from: number; r: Resource; slot: number }
  | { kind: "shelve" }
  | { kind: "shelf"; card: number }
  | { kind: "search"; discard: boolean; card: number }
  | { kind: "gift"; card: number }
  | { kind: "summon"; from: number; card: number }
  | { kind: "comply"; give: boolean }
  /** The Favor given: the giver's own agent, or a Rival's they hold. */
  | { kind: "boon"; of: number }
  /** Which of the event and number dice Empath's Vision rerolls. */
  | { kind: "omen"; event?: true; number?: true }
  | { kind: "inter"; bury: boolean }
  | { kind: "doctrine" }
  | { kind: "raise"; system: number; piece: "city" | "starport" }
  | { kind: "commonwealth" }
  | { kind: "armistice"; card: number }
  | { kind: "scatter"; card: number }
  | { kind: "tag"; k: number }
  | { kind: "clue"; slot: number }
  | { kind: "portal"; system: number }
  | { kind: "unclue"; clue: number }
  | { kind: "stow"; card: boolean }
  | { kind: "extort"; slot: number }
  | { kind: "eat"; of: number; ship?: true }
  | { kind: "haven"; system: number }
  | { kind: "spread"; system: number; says: "cluster" | "symbol" | "false" }
  | { kind: "banner" }
  | { kind: "infiltrate"; from: number; card: number; slot?: number }
  | { kind: "expose"; of: number }
  | { kind: "jam" }
  | { kind: "entrust"; card: string; to: number }
  | { kind: "expand"; card: Card }
  | { kind: "fee"; what: Spoil; owner: number; k: number }
  | { kind: "forge"; card: Card }
  | { kind: "ready" }
  /** Dance Caller gives the initiative to a Rival. */
  | { kind: "dance"; to: number }
  /** A card from the hand for one in the Grand Ball. */
  | { kind: "waltz"; give: Card; take: Card }
  /** An Invitation names an action card. */
  | { kind: "beckon"; card: Card }
  /** Nectar Dealer's swap with a Rival. */
  /** `slot` and `at` are the card slots `give` and `take` come from, when they aren't on a board. */
  | { kind: "barter"; give: Resource; take: Resource; from: number; slot?: number; at?: number }
  | { kind: "couple"; current: number; future: number }
  | { kind: "shape"; policy: Govern }
  | { kind: "pardon" }
  | { kind: "honor" }
  | { kind: "endorse"; to: number }
  | { kind: "tribute"; from: number }
  | { kind: "rebuke"; to: number }
  | { kind: "regime"; policy: Govern }
  /** The Radical's Rally, Solidarity's attaching, and Free States Revolt's damage to Imperial ships. */
  | { kind: "rally"; system: number }
  | { kind: "rise" }
  | { kind: "foremost"; first: "discontent" | "stoke" }
  | { kind: "mutiny" }
  | { kind: "reserve"; card: "RA07" | "RA08" }
  /** Whether a Free city's resource comes from Growing Discontent. */
  | { kind: "tap"; discontent: boolean }
  /** Resources onto and off an ambition box. A `canvass` with no box gains it. */
  | { kind: "pledge"; slot: number }
  | { kind: "unpledge"; resource: Resource }
  | { kind: "canvass"; resource: Resource; box: Ambition | null }
  /** Dance Partners passes a card. */
  | { kind: "present"; card: Card }
  | { kind: "proclaim"; edict: string }
  | { kind: "heed"; card: "HE10" | "HE11" }
  | { kind: "heist"; from: number; first: boolean }
  | { kind: "spirits"; system: number }
  | { kind: "bodies"; system: number }
  | { kind: "witness"; from: number; to: number; k: number }
  | { kind: "drift"; from: number; to: number; fresh: number; damaged: number }
  | { kind: "society"; slot: number }
  | { kind: "dread"; resource: Resource; system: number }
  | { kind: "scheme"; card: number; box: Box }
  | { kind: "sow"; rival: number; resource: Resource }
  | { kind: "court"; fief: number }
  | { kind: "uproot" }
  | { kind: "homestead"; system: number; slot: number }
  | { kind: "bestow"; to: number; what: Spoil; owner: number; k: number }
  | { kind: "fairness"; from: number; what: Exclude<Spoil, "resource">; owner: number; k: number }
  | { kind: "flip"; system: number }
  | { kind: "spawn"; system: number }
  | { kind: "station"; system: number }
  | { kind: "fawn"; system: number }
  | { kind: "fragment"; system: number }
  | { kind: "prepare"; system: number }
  | { kind: "breakWorld" }
  | { kind: "resettle"; card: string; system: number };

export type CampaignTask =
  | { t: "fate"; seat: number }
  | { t: "fateSetup"; seat: number }
  | { t: "regent" }
  | { t: "settle"; seat: number }
  | { t: "fill" }
  | { t: "council"; seat: number }
  | { t: "event"; seat: number }
  | { t: "call"; seat: number }
  | { t: "crown"; seat: number }
  /** `spared`: what the First Regent's Keeper's Trust kept as the steal began. */
  | { t: "loot"; seat: number; n?: number; spared?: Resource[] }
  | { t: "choose"; seat: number }
  | { t: "anoint"; seat: number }
  | { t: "stash"; seat: number }
  | { t: "outfit"; seat: number }
  | { t: "colors"; seat: number }
  | { t: "freeze"; seat: number; r: Resource; trust?: boolean }
  | { t: "verdict" }
  | { t: "relics"; seat: number }
  | { t: "guess"; seat: number }
  | { t: "finish"; seats: number[] }
  | { t: "dice"; seat: number; rolled?: true }
  | { t: "omen"; seat: number }
  | { t: "order"; seat: number; left: boolean; revived: boolean }
  | { t: "talks"; seat: number; passes: number; made: number[]; refused?: string[]; caller?: number; had?: number[]; audited?: true; pardoned?: number[] }
  | { t: "ask"; seat: number; to: number; give: Deal | null; also?: Also }
  | { t: "answer"; seat: number; from: number; give: Deal | null; get: Deal | null; also?: Also }
  | { t: "crises"; seat: number; rolled: boolean; asked?: true; /** The Blight has acted. */ cast?: true }
  | { t: "society"; seat: number }
  | { t: "fury"; cluster: number; asked?: true }
  | { t: "dread"; seat: number }
  | { t: "scheme"; seat: number }
  | { t: "sow"; seat: number }
  | { t: "court"; seat: number; card: Court }
  | { t: "arbiter"; seat: number; room: number[] }
  /** The Caretaker, at the end of a chapter in Act III: a lore card to scrap, then a Golem. */
  | { t: "feed"; seat: number; lore: boolean }
  | { t: "vox"; seat: number; card: Court }
  | { t: "fiasco"; seat: number; once?: boolean }
  | { t: "anthem"; seat: number }
  | { t: "agents"; seat: number; n: number }
  | { t: "looms"; seat: number; keep?: true }
  /** `again`: Empath's Vision rerolled it. */
  | { t: "anger"; seat: number; rolled: number; again?: true }
  | { t: "edict"; id: "F1412" | "F1510" }
  | { t: "balk"; seat: number }
  | { t: "feast"; seat: number }
  | { t: "agenda"; seat: number }
  | { t: "alt"; seat: number; marker: number; lead?: true; plot?: Ambition }
  | { t: "seed"; seat: number; rolled: number; again?: true }
  | { t: "spores"; seat: number; k: number; system: number }
  | { t: "panic"; seat: number; k: number; card?: Court }
  | { t: "lords"; cluster: number }
  | { t: "fealty"; seat: number; card: Court }
  | { t: "passage"; seat: number }
  | { t: "storm"; seat: number }
  | { t: "release"; seat: number }
  | { t: "ransom"; seat: number; rival: number; system: number }
  | { t: "plot"; seat: number; box: Box }
  | { t: "foil"; seat: number }
  | { t: "edicts"; rolled?: boolean; at?: number }
  | { t: "tops"; step: "action" | "policy" }
  | { t: "arms"; seat: number; among: number[]; picked: number[] }
  /** Campaign Kit One: with more than one Outlaw title, the player with initiative picks who becomes an Outlaw next. */
  | { t: "leaving"; seat: number }
  | { t: "manage"; seat: number; rival: number }
  /** Requisition Ships, with too few Imperial ships: the player with initiative picks which Regents' ships are replaced. */
  | { t: "short"; seat: number; among: number[]; picked: number[] }
  | { t: "dividends"; seat: number; gates: number[] }
  | { t: "laugh"; seat: number; can: [boolean, boolean] }
  | { t: "envoys" }
  | { t: "govern"; seat: number }
  | { t: "demand"; seat: number; from: number }
  | { t: "imperial"; seat: number }
  | { t: "requisition"; seat: number }
  | { t: "intermission" }
  | { t: "parade"; seat: number }
  | { t: "defect"; seat: number }
  | { t: "league"; seat: number; n: number }
  | { t: "foundries"; seat: number; used: number[] }
  | { t: "inform"; seat: number; to: number }
  | { t: "golemAct"; seat: number; golem: number; /** Whose Flagships the Protector repaired. */ refitted?: number[] }
  | { t: "lodge"; seat: number; golem: number }
  | { t: "shed"; seat: number }
  | { t: "speakers"; seat: number }
  /** Stone-Speakers, once its event die is final. */
  | { t: "hushed"; seat: number }
  /** A Clash at Court card `card`: the Rivals' agents (or only `of`'s) that the Clasher's hits still take, then the hits each Rival rolled for the Clasher's. */
  | { t: "mug"; seat: number; card: number; hits: number; of?: number }
  | { t: "surrender"; seat: number; card: number; hits: number[] }
  /** Empath's Vision: `seat` may reroll their Clash dice. */
  | { t: "clashed"; seat: number; hits: number; blanks: number }
  | { t: "exposed"; seat: number; of: number; hits: number; blanks: number }
  | { t: "expose"; seat: number }
  | { t: "jam"; seat: number }
  | { t: "entrust"; seat: number; to: number[] }
  | { t: "fee"; seat: number; left: number; from: number }
  | { t: "forge"; seat: number }
  | { t: "resume"; turn: Turn }
  | { t: "dance" | "waltz" | "beckon" | "barter" | "couple"; seat: number }
  /** `k` is where the first partner's pick is in their hand. */
  | { t: "present"; seat: number; to: number; k?: number }
  | { t: "proclaim"; seat: number }
  /** The Councilor picks the first First Regent, Council Inquisitor takes a Favor, and Institute Policy Regime. */
  | { t: "endorse" | "tribute" | "regime"; seat: number }
  /** The Radical: Solidarity, Free States Revolt's Crisis, the Resolution's pick, and Call the Congress. */
  | { t: "solidarity" | "freeing" | "reserve" | "congress"; seat: number }
  /** Growing Discontent: where a gain comes from, a city for an empty supply in cleanup, and its return. */
  | { t: "source"; seat: number; r: Resource; stolen?: true }
  | { t: "unrest"; seat: number; r: Resource }
  | { t: "discontent" }
  /** Whisperers waits for Finder before its burial. */
  | { t: "whisper"; seat: number }
  | { t: "foment"; chapter: number }
  | { t: "foremost"; seat: number; radical: number; chapter: number; empty: Resource[] }
  | { t: "pledge"; seat: number; a: Ambition }
  | { t: "unpledge"; seat: number; a: Ambition }
  | { t: "canvass"; seat: number; left: Resource[]; mine: boolean }
  | { t: "heed"; seat: number; card: "HE10" | "HE11"; done: number[] }
  | { t: "heist"; seat: number }
  /** Mob Captain: `by` is securing `card`, and `seat` may Clash first. Then whether the secure goes on. */
  | { t: "mob"; seat: number; by: number; card: number; as: "captives" | "trophies" }
  | { t: "siege"; by: number; card: number; as: "captives" | "trophies"; led: boolean }
  | { t: "fair"; seats: number[] }
  | { t: "liaison"; seat: number; resource: Resource }
  /** Campaign Kit One's Stone-Speakers rolled Edicts: steal an Awake Golem. */
  | { t: "speak"; seat: number }
  /** Campaign Kit One's Monopolies Crisis: the player with initiative picks which of the tied Monopolies returns. */
  | { t: "unmonopoly"; seat: number; tied: number[] }
  /** Rebuke of the Empaths without a Psionic for everyone: the player with initiative chooses who of `to` gains one. */
  | { t: "rebuke"; seat: number; to: number[] }
  /** Campaign Kit One's Requisition Ships: the Regents whose ship at a starport the holder of Imperial Officers may still replace. */
  | { t: "ships"; seat: number; regents: number[]; begun?: true }
  /** Campaign Kit One's Rogue Admirals Crisis: its holder buries a Guild card. */
  | { t: "rogue"; seat: number }
  /** Campaign Kit One's Imperial Quorum: the First Regent picks among the Regents tied for most. */
  | { t: "tiebreak"; seat: number; step: "action" | "policy"; among: number[] }
  /** Campaign Kit One: a Regent who just declared may place an Outlaw title on their played card. */
  | { t: "rebel"; seat: number }
  /** Campaign Kit One: at a round's end with both an Outlaw title to flip and the Council to resolve, the initiative holder picks their order (Choice Order). */
  | { t: "titles"; seat: number }
  /** Campaign Kit One: the Outlaw titles flip. */
  | { t: "outlaws" }
  /** Campaign Kit One's Escalation: a fresh Imperial ship at a starport of each Regent the Demand took a resource from. */
  | { t: "garrison"; seat: number; /** Who takes the Imperial Action, when `seat` only orders it. */ by?: number; regents: number[] }
  /** Campaign Kit One's Imperial Council: its securer may take the First Regent title. */
  | { t: "throne"; seat: number }
  /** Campaign Kit One's Free States Revolt: its securer gains any number of `r`, one at a time. */
  | { t: "revolt"; seat: number; r: Resource; left: number }
  /** Campaign Kit One's Diplomatic Fiasco: the Crisis returns a Favor of each player's, and the When Secured takes one of each Rival's agents. */
  | { t: "forfeit"; seat: number }
  | { t: "poach"; seat: number; rivals: number[] }
  | { t: "bargain"; seat: number; n: number }
  | { t: "next" }
  | { t: "flagship"; seat: number }
  | { t: "hide"; seat: number }
  | { t: "unclue"; seat: number }
  | { t: "stow"; seat: number; r: Resource; to: "hoard" | "well" | "arsenal"; /** The resource is in the Imperial Trust. */ trust?: true }
  | { t: "extort"; seat: number; r: Resource; paid?: true; /** Ceasefires: the pick that waits for the payment. */ then?: Choice }
  | { t: "eat"; seat: number; owner: number }
  | { t: "rumors"; seat: number }
  | { t: "collect"; seat: number; from: number; resource: Resource }
  | { t: "quorum"; seat: number; step: "action" | "policy" }
  | { t: "hero"; seat: number }
  | { t: "defectors"; seat: number; card: Court }
  | { t: "reprisal"; seat: number; card: Court }
  | { t: "insiders"; seat: number }
  | { t: "decree"; seat: number }
  | { t: "apostasy"; seat: number }
  | { t: "worship"; seat: number }
  | { t: "idol"; seat: number }
  | { t: "sate"; seat: number; n: number }
  | { t: "guildmaster"; seat: number; suit: Resource }
  | { t: "withdraw"; seat: number; discard?: true }
  | { t: "pilgrimage"; seat: number; card: Court }
  | { t: "scrapShip"; seat: number; supply?: true }
  | { t: "rumor"; seat: number; anywhere?: true }
  | { t: "seek"; seat: number; card: Court }
  | { t: "sponsor"; seat: number }
  | { t: "endow"; seat: number }
  | { t: "stipend"; seat: number }
  | { t: "grant"; seat: number; to: number }
  | { t: "sway"; seat: number }
  | { t: "enlist"; seat: number }
  | { t: "monopolies" }
  | { t: "librarians"; seat: number; i: number }
  | { t: "shelf"; seat: number }
  | { t: "storms"; seat: number }
  | { t: "vow"; seat: number; left: number; safe: number[]; ships?: number[] }
  | { t: "break"; seat: number; system: number; slots: (number | null)[]; owner?: number }
  | { t: "precede"; seat: number; redeemer: number }
  | { t: "hosts"; seat: number; left: number; ships: number[]; agents: number[] }
  | { t: "cartel"; seat: number }
  | { t: "riches"; seat: number }
  | { t: "inter"; seat: number; card: Court }
  | { t: "search"; seat: number }
  | { t: "pass"; seat: number }
  | { t: "mend"; card: Court }
  | { t: "summon"; seat: number }
  | { t: "comply"; seat: number; to: number; card: Court }
  | { t: "boon"; seat: number; from: number; to: number; /** The Favors still to give. */ rest: Boon[] }
  | { t: "doctrine"; seat: number }
  | { t: "commonwealth"; seat: number; ambition: Ambition }
  | { t: "armistice"; seat: number }
  | { t: "fief"; seat: number }
  | { t: "scatter"; seat: number; agents: number[] }
  | { t: "tag"; seat: number; from: number; to: number; n: number }
  | { t: "herd"; seat: number; from: number; to: number; fresh: number; damaged: number }
  | { t: "maul"; seat: number; as: "captives" | "trophies"; hits: number; blanks: number }
  /** Imperial Defectors with too few of `of`'s ships: `seat` picks what they replace. */
  | { t: "replace"; seat: number; of: number; cluster: number }
  | { t: "replenish"; seat: number; placed: number[]; loyal?: true }
  | { t: "resettle"; seat: number }
  | { t: "homestead"; seat: number; piece: "city" | "starport" }
  | { t: "sycophants"; seat: number; resource: Resource; /** Which printing. */ card: string }
  | { t: "resist"; seat: number; against: number }
  | { t: "shatter"; seat: number }
  | { t: "consent"; seat: number; rest: number[]; from: number; to: number; give: Deal | null; get: Deal | null; also?: Also; forced?: boolean; spies?: number[] };

/** Proposals a player may make in one Summit's Negotiations. */
export const PROPOSALS = 3;
/** A Summit proposal, as the talks task records the refused ones. */
export const proposal = (from: number, to: number, give: Deal | null, get: Deal | null, also?: Also) => `${from}>${to} ${JSON.stringify(give)} ${JSON.stringify(get)}${also ? ` ${JSON.stringify(also)}` : ""}`;
const AUTHORITY: Court = {
  id: "F102",
  name: "Imperial Authority",
  kind: "lore",
  text: "***Bury this if you're an Outlaw.***\n \nYou may **tax *any*** cities controlled by the Empire like they are Loyal, ignoring the Empire's Presence and Truce Laws. *(Don't take Captives.)*",
};
/** Removes the options from `start` on that fail `f`, in place. */
function keep(out: Choice[], start: number, f: (c: Choice) => boolean) {
  let j = start;
  for (let i = start; i < out.length; i++) if (f(out[i])) out[j++] = out[i];
  out.length = j;
}

/** The cards tied for the highest number in `hand`. Event cards have no number. */
function highest(hand: readonly Card[]) {
  const cards = hand.filter((c) => !c.event);
  const top = Math.max(...cards.map((c) => c.number));
  return cards.filter((c) => c.number === top);
}
/** Guild cards that read "Bury this if you're an Outlaw." */
const BURIED = ["F702", "F106", "F706", "F707"];
const ROGUES = ["F706", "F707"];
/** Summit actions that give and replace no piece. */
const PIECELESS: Deal["a"][] = ["petition", "invite", "peace", "share", "ball", "shape", "audit", "pardon"];
/** Campaign Kit One: the Summit actions no Favor can force. Honor replaces a piece. */
const UNFORCED: Deal["a"][] = ["favor", "owed", "partner", "honor"];
/** The Councilor's seat cards by Act: Council Seat, High Council Seat, and Prime Council Seat. */
export const SEATS = ["CO02", "CO08", "CO19"];
/** The printed numbers on the Edict cards, which resolve "from lowest number to highest" (rule 19). */
export const EDICTS = [0, 2, 3, 5, 6, 10, 15, 20, 25, 34, 35, 45, 55, 60, 65, 70, 75, 80, 85, 90, 95];
/** The campaign's Cartels. The Material and Fuel ones are the base game's. */
export const CARTELS: Record<string, Resource> = { F309: "weapon", F310: "psionic", F311: "relic" };
const ARMISTICES = ["F216", "F217"];
export const HOARD = 8;
export const WELL = 7;
export const ARSENAL = 99;
/** Council Sympathizer's Psionic, as a `steal` or `spend` slot. */
export const SYMPATHY = 98;
export const VAULT = 100;
export const TRUST = 200;
/** Merchant League, as a `steal` slot. */
export const LEAGUE = 300;
/** Unfrozen resources in a player's Captives, from War's Demand. */
export const CELLS = 400;
/** The Young Light and The Prodigal One. */
export const LIGHTS = ["F816", "F818", "F825"];
const SEEKS = ["F909", "F910", "F911"];
const ARMS = ["F1505", "F1506"];
/** The Steward's prints of Imperial Defectors. */
const STEWARD = ["F118", "F119"];
/** Each printing of Sycophants. Both have id `F1102`. */
const SYCOPHANTS = ["F1102", "F1702"];
/** Whether `slot` is in a Captives box. */
const captive = (slot: number) => slot >= CELLS || (slot >= VAULT && slot < TRUST);
const fawner = (c: Court) => c.print ?? c.id;
const FEASTS = ["F1613", "F1614"];
/** Trophies past a building, a ship or an agent, numbered after them. */
export const BANNER = 4;
export const BUNKER = 5;
/** A Cadre Trophy, plus its resource. */
export const CADRE = 6;
/** The Twisted Passage, a gate past the map's 24 systems once a Gate Wraith sets up. */
export const TWISTED = SYSTEMS;
/** The Court cards that can say to scrap them: `moot`. */
const MOOT = new Set(["F1009", "F1010", ...UNSTABLE.map((c) => c.id)]);
type Rumor = { system: number; says: "cluster" | "symbol" | "false"; up: boolean; agents: number[] };
/** What each Liaisons card's Copy acts as, what it gains, and what its Prelude declares. */
const LIAISON: Record<string, [kind: string, gains: Resource, declares: Ambition]> = {
  F405: ["build", "material", "tycoon"],
  F406: ["move", "fuel", "tycoon"],
  F407: ["battle", "weapon", "warlord"],
  F408: ["secure", "relic", "keeper"],
  F409: ["influence", "psionic", "empath"],
};
/** The options that are a standard action under another name: building Upgrades, Free buildings and Bunkers, and moving Blight. */
const STANDARD: Partial<Record<Choice["kind"], string>> = { upgrade: "build", raise: "build", bunker: "build", resettle: "build", drift: "move", bargain: "secure" };
export const GOLEMS = ["Warrior", "Protector", "Seeker", "Harvester"];
/** Whether a Golem token hides its kind: Sleeping, on the map. */
export const hidden = (g: { awake: boolean; system: number | null }) => !g.awake && g.system !== null;
/** Guild cards' new actions, which Guild Overseers limits. */
const GUILD_ACTIONS = ["manufacture", "synthesize", "pressgang", "execute", "abduct", "trade", "bargain", "revolt", "recover", "spy", "manipulate", "pacify", "resettle", "spawn", "harvest", "assemble", "seed"];
const GUILDMASTERS: Record<string, Resource> = { F417: "material", F418: "fuel", F419: "weapon", F420: "relic", F421: "psionic" };
/** The resources an ambition counts, for the Partisan. */
const COUNTS: Record<Ambition, readonly Resource[]> = { tycoon: ["material", "fuel"], tyrant: [], warlord: ["weapon"], keeper: ["relic"], empath: ["psionic"] };
/** Whether two cards are one: a Faithful card shows either side. */
const twin = (a: Card, b: Card) => (a.faithful && b.faithful ? a.number === b.number : same(a, b));
const EVENT = (i: number): Card => ({ suit: "administration", number: -1 - i, pips: 0, event: true });
const box = (r: Resource): Ambition => (r === "material" || r === "fuel" ? "tycoon" : r === "weapon" ? "warlord" : r === "relic" ? "keeper" : "empath");

/**
 * The Blighted Reach campaign. Imperial ships, Blight and Free buildings sit in the
 * same arrays as players' pieces, as seats `E`, `B` and `F` past the players.
 */
export class Campaign extends Game {
  era = 1;
  /** The Empire's, the Blight's and the Free States' seats. */
  E!: number;
  B!: number;
  F!: number;
  /** Pieces in the general supply. Free buildings past the supply are proxies, so these can go below 0. */
  imperial = 15;
  blight = 24;
  freeCities = 28;
  freeStarports = 14;
  /** The two Imperial clusters of setup. */
  clusters!: number[];
  regent!: boolean[];
  /** The First Regent's seat, and the Imperial Trust on their tile. A `steal` slot of `TRUST + i` is the Trust's resource `i`. */
  first: number | null = null;
  trust: Resource[] = [];
  /** Favors: `favors[holder][owner]` agents of `owner` on `holder`'s Fate card. */
  favors!: number[][];
  /** The 2 Fates each seat drew, then the one they chose. */
  offered!: string[][];
  /** Fates chosen and not yet revealed, by seat. */
  picked: string[] = [];
  fate!: (string | null)[];
  /** Each objective marker's space on the Power track. 0 is complete. */
  objective!: number[];
  /** Whether the Imperial Council is In Session, and whose played card it's tucked under. */
  session = true;
  tucked: number | null = null;
  /** Event cards played this round. */
  events = 0;
  /** Govern the Imperial Reach's Policies, the one in force first. */
  govern!: Govern[];
  /** The event and number dice as last rolled: a planet ID symbol 1 to 3, the Edict icon, and a cluster. */
  rolled = { symbol: 1, edict: false, cluster: 0 };
  /** Court cards scrapped. */
  scrapped: Court[] = [];
  /** Imperial ships moving with the Loyal ships in the hop under way, and a Catapult's limit on them. */
  moving = 0;
  cap: { imperial: [number, number]; judged: [number, number, true?] } | null = null;
  warlord = false;
  /** Fate cards gained in setup, which the Court deck's count grows by. */
  issued = 0;
  /** Resources on Merchant League. */
  league: Resource[] = [];
  /** Whether Summit Negotiations are under way, and the Favors and resources the Magnate gave each Rival in them. */
  talking = false;
  lent: string[][] = [];
  /** Whether Informants spied this turn. */
  spied = false;
  /** Cards attached to Court cards. */
  attachments: { under: Court; card: Court }[] = [];
  /** The Faithful action card stack by number, the top card last. */
  faith: number[] = [];
  /** Faithful cards in the action deck, by number, and base action cards scrapped from it. */
  joined: number[] = [];
  burned: Card[] = [];
  /**
   * The Golem tokens. Each is in a system or with a seat. Its `kind` indexes `GOLEMS`, which only its Awake side
   * shows. A Sleeping Golem on the map hides its kind (`hidden`). A player's Golem is public (F505), and none
   * returns to the map.
   */
  golems: { kind: number; awake: boolean; system: number | null; seat: number | null; slot: number | null }[] = [];
  /** 2 players: the resources on the ambition boxes. */
  boxed: Resource[] = [];
  /** Each seat's Flagship. Its piece is one of the seat's fresh ships in its system. */
  flagship!: (Flagship | null)[];
  /** This turn: ships the Flagship built, ships the Chosen built at the Judge's, whether Slipstream Drive moved, and whether the Flagship moved in the move under way. */
  craned = 0;
  judgedCraned = 0;
  slipped = false;
  rode = false;
  /** Whether the hop under way is Slipstream Drive's own move, by the last of `turn.drives`. */
  drive = false;
  /** In a Catapult move's options, whether the Flagship is among the ships moving. */
  riding: boolean | null = null;
  /** Fate cards in the rules booklet, by id. */
  laws: string[] = [];
  /** Who has each resource's Monopoly card, in `RESOURCES` order. Null is the supply. Empty until the Magnate's Act II. */
  monopolies: (number | null)[] = [];
  /** The Monopoly cards the Magnate's Act II Resolution scrapped, by resource index. */
  retired: number[] = [];
  /** The resources the Magnate's grand ambitions scrapped, by resource index. */
  removed: number[] = RESOURCES.map(() => 0);
  /** Monopoly holders whose consent this Summit's caller forced. */
  forced: number[] = [];
  /** The lore deck, and the lore cards the Caretaker gave away in this Summit. */
  loreDeck!: Court[];
  shared: string[] = [];
  /** Guild cards given in the Guild Struggle Crisis under way. */
  gifts: Court[] = [];
  /** The side Faithful cards play on, and each ambition box's Ideal, in `BOXES` order. The tiles' boxes join in Act III. Null until the Believer's Act II. */
  doctrine: "zeal" | "wisdom" | null = null;
  ideals: ("zeal" | "wisdom" | null)[] = [];
  /** The Commonwealth's Members by seat, the ambition box its marker is on, and the Armistices under Call for Armistice. Empty until the Founder's Act II. */
  members: boolean[] = [];
  commonwealth: Ambition | null = null;
  armistices = 0;
  /** The Pathfinder's Portal: the planet the player to their right wrote down, and whether its token is placed. The Clue tokens on the map, oldest first. */
  portal: number | null = null;
  opened = false;
  clues: { system: number; check: boolean }[] = [];
  /** The Hegemon's Banners by system, whether Song of the Banner called Spirits and Bodies this turn, and the ships each seat scrapped. */
  banners: number[] = [];
  spirited = false;
  bodied = false;
  scuttled: number[] = [];
  /** The seat whose Banners are on the map: the Hegemon who placed them, who keeps them into Act III even with a C Fate. */
  herald: number | null = null;
  /** The Planet Breaker: the systems with a Hammer Fragment, the Fragments on their card, the Hammer token's system, the Broken Worlds, and the buildings on Breaking Worlds. */
  fragments: number[] = [];
  hammers = 0;
  hammer: number | null = null;
  broken: number[] = [];
  rubble: { owner: number; kind: "city" | "starport" }[] = [];
  /** The planet types whose Refugee card isn't tucked under Breaking Worlds. */
  untucked: Resource[] = [];
  /** This turn: whether the Planet Hammer Prepared, and whether Sycophants placed ships. */
  prepared = false;
  fawned: readonly string[] = [];
  /** The Pirate Hoard's resources, and the resources Pirate Fleet's raid dice stole in the battle under way. A `steal` or `spend` slot of `HOARD + i` is the Hoard's resource `i`. */
  hoard: Resource[] = [];
  looted = 0;
  /** The Pacifist: the Witness tokens' systems, the Witnesses flipped to Psionic, and the Psionic on Well of Empathy. A `steal` or `spend` slot of `WELL` is one of the Well's Psionic. */
  witnesses: number[] = [];
  minted = 0;
  well = 0;
  /** The Weapons on Arsenal Keepers. A `steal` slot of `ARSENAL` is one of them. */
  arsenal = 0;
  /** Each cluster's Seat token: the system and building slot of the city it's above. */
  seats: ([number, number] | null)[] = Array(6).fill(null);
  /** Imperial Sponsor: the ambition box the Sponsored token is on. Null is the First Regent tile. */
  sponsored: Ambition | null = null;
  /** The ambitions this chapter scores with players tied for first, for the Judge. */
  ties = 0;
  /** The seats that won an ambition this chapter. */
  victors: boolean[] = [];
  /** Whether a Blight Crisis is hitting, for Blight Hunger. */
  blighting = false;
  /** Whether a Relic Cartel's discard waits for the Redeemer's Shatter the Relics, in the initiative holder's order. */
  waiting = false;
  /** The Pathfinder's Act III: each Pilgrim token's system, which of them moved this turn, the Pilgrims on the objective card, and the Seek the Portal cards still tucked. */
  pilgrims: number[] = [];
  walked: boolean[] = [];
  delivered = 0;
  seeks = 0;
  /** How Edenguard and Blightkin scored this chapter: whether either was declared and who won it. */
  eden: [boolean, number | null] = [false, null];
  kin: [boolean, number | null] = [false, null];
  /** Green Vault: the Material and Fuel in `keeper`'s Captives, frozen while they hold the card. */
  vault: Resource[] = [];
  keeper = -1;
  /** The Gate Wraith: gates with a Passage token, the event die's symbol by the Twisted Passage (system `TWISTED`), and the ships on The Dead Live by owner. */
  passages: number[] = [];
  twist = 0;
  dead: number[] = [];
  /** Material and Fuel War's Demand took from the Green Vault, in each First Regent's Captives. */
  cells: Resource[][] = [];
  /** The planets with the Survivalist's Bunkers. */
  bunkers: number[] = [];
  /** Hits each Bunker has taken: 2 damage it, and 4 destroy it. */
  worn: number[] = [];
  /** The Conspirator's facedown Conspiracy tokens: the ambition box each is in and the player color it shows. */
  plots: { box: Box; of: number; seen?: { places: number[]; power: number[] } }[] = [];
  /** This chapter's scoring, by ambition: whether it was declared, and who won it outright. */
  called: boolean[] = [];
  champions: (number | null)[] = [];
  /** The ships on Warden's Levy, by the Vassal they came from. */
  levy: number[] = [];
  /** The damaged ones among them. */
  scarred: number[] = [];
  /** Feudal Courts: the Court tokens on Court cards, by the Fief's cluster, and a Vassal's token waiting for the refill. */
  courts: { card: Court; fief: number }[] = [];
  relay: number | null = null;
  /** The Peacekeeper's Ceasefire tokens: whether each cluster is at Peace. Empty without them. */
  peace: boolean[] = [];
  /** Blight Hunger: the pieces Blight Crises destroyed this chapter, by owner and kind. */
  hunger: number[][] = [];
  /** The Pirate's Act III: the Haven's planet, and the Rumor tokens with the agents on each by seat. */
  haven: number | null = null;
  /** The Rivals who guessed the Haven right. */
  finders: number[] = [];
  rumors: Rumor[] = [];
  quiet = false;
  /** The Hegemon's Banner tokens left in the game, the Banners each seat took as Trophies, and the ships each seat has as Captives, by owner. */
  flags = 8;
  spoils: number[] = [];
  /** The systems of damaged Banners, and the Bunkers each seat took as Trophies. */
  tattered: number[] = [];
  wrecks: number[] = [];
  hosts: number[][] = [];
  /** The agents Golems Sate Their Appetite and Blight Society scrapped, by seat. */
  eaten: number[] = [];
  /** Blight Society: whether this action already scrapped an agent, and the seat whose Psionic spares their systems from this Blight Crisis. */
  culled = false;
  spared: number | null = null;
  /** Sower of Division: the Partisan's agents on Rivals' Outrage slots. */
  sown: { seat: number; on: number; r: Resource }[] = [];
  /** The Conspirator, while the Court refills after they secure a card. */
  securer: number | null = null;
  /** Whether The Arbiter's holder has had their turn to give before this chapter's scoring. */
  arbitrated = false;
  /** Which of the Pirate's two grand ambitions they declare at this chapter's scoring. */
  laughs: [boolean, boolean] | null = null;
  /** What the Caretaker scrapped for their grand ambitions this chapter: 1 a lore card, 2 a Golem, 4 once they've been asked. */
  fed = 0;
  /** The Rival holding Judge's Chosen. */
  chosen: number | null = null;
  /** Whether ambitions are scoring, for Judge's Chosen. */
  scoring = false;
  /** Whether it plays Campaign Kit One's core cards and Fate tweaks, from Beyond the Reach's print-and-play. */
  kit = false;
  /** Whether it deals Beyond the Reach's new Fates, which need the kit's cards. */
  halls = false;
  /** How many Spies are on Guild cards, each card's `spy` its owner. */
  spies = 0;
  /** Whether the player taking their Prelude has infiltrated. */
  infiltrated = false;
  /** Whether Comms Jamming is out this round. */
  jammed = false;
  /** The Council was secured this round, then flipped back. No Event card resolves (16.2.2). */
  returned = false;
  /** The Herald's Guild cards under The Herald's Duty, who holds each of the others, and the edicts not used yet. */
  duty: Court[] | null = null;
  callings: Record<string, number> = {};
  crier: string[] = [];
  /** The Machine: the action cards tucked under Machine Age, the Machine's own in the game, and the boxes its tokens are in. */
  mind: Card[] | null = null;
  forged: Card[] = [];
  marked: Box[] = [];
  /** The Socialite's Grand Ball, once it's in play: the action cards tucked there, faceup. */
  ball: Card[] | null = null;
  /** Whether Summits list no trades to propose, for a bot's playouts. Never set in a real game. */
  tradeless = false;
  /** The Rival Dance Caller gave the initiative, whose lead takes the zero marker. */
  zeroed: number | null = null;
  /** With Dance Caller in play, who has passed since the last lead. */
  passers: number[] = [];
  /** The Socialite's Current and Future Partners. */
  partners: [current: number, future: number] | null = null;
  /** Spotlight tokens by seat. */
  spotlights: number[] = [];
  /** Whether the Councilor's seat shows its Policy Agreement side. */
  agreed = false;
  /** The Policy Regime in play, by the Policy it goes with. */
  regime: Govern | null = null;
  /** Whether the First Regent changed players this chapter. */
  turned = false;
  /**
   * The Radical's Cadres, by resource: the planet it's at, the hits on it (2 damage it and 4 destroy it), and who has it as a Trophy,
   * or -1 once scrapped. Empty until the Radical is in play.
   */
  cadres: { at: number | null; worn: number; by: number | null }[] = [];
  /** The Vox card waiting for the Radical's Act II Resolution. */
  reserved: Court | null = null;
  /** The resources on Growing Discontent, once it's in play. */
  discontent: Resource[] | null = null;
  /** Whether a Free city's tax or raid is under way, which can gain from Growing Discontent. */
  tapping = false;
  /** The Psionic on Council Sympathizer. */
  sympathy = 0;
  /** Freestate Ambitions: the resources on each ambition box, besides a 2-player game's own. */
  pledges: Resource[][] = [];
  /** Cards `by`, or everyone for -1, knows are in `of`'s hand. */
  glimpsed: { by: number; of: number; cards: Card[] }[] = [];
  /**
   * Campaign Kit One's titles: Regent Probate, which a failed Demand makes an Outlaw and the next Act makes a
   * Regent again; Senior Regent, which Rivals can't make Probate or Outlaw; and the Outlaw titles placed on a
   * played card this round, which take effect at its end.
   */
  probate: boolean[] = [];
  senior: boolean[] = [];
  rebels: boolean[] = [];
  /** Campaign Kit One: what the Demand under way took from each seat, for the Imperial Action. */
  tithes: (Resource | "favor" | null)[] = [];

  constructor(o: { players: number; rng: () => number; policies?: Policy | Policy[]; first?: number; fates?: string[]; split?: boolean; kit?: boolean; halls?: boolean; log?: (line: string) => void }) {
    super({ players: o.players, rng: o.rng, policies: o.policies, first: o.first, setup: { name: "Campaign", blocked: [], seats: [] }, split: o.split, log: o.log });
    if (copying) return;
    this.kit = o.kit ?? KIT;
    this.halls = this.kit && (o.halls ?? HALLS);
    // the new Court deck's cards among theirs
    this.vaults = this.halls;
    const n = this.n;
    const rng = this.rng;
    [this.E, this.B, this.F] = [n, n + 1, n + 2];
    this.fresh = Array.from({ length: SYSTEMS }, () => Array(n + 3).fill(0));
    this.damaged = Array.from({ length: SYSTEMS }, () => Array(n + 3).fill(0));
    for (const p of this.players) p.trophies = Array.from({ length: n + 3 }, () => [0, 0, 0, 0]);
    this.regent = Array(n).fill(true);
    this.favors = Array.from({ length: n }, () => Array(n).fill(0));
    this.fate = Array(n).fill(null);
    this.objective = Array(n).fill(0);
    this.flagship = Array(n).fill(null);

    const cc = shuffle(CAMPAIGN_COURT, rng);
    this.court = [COUNCIL, ...cc.splice(0, n === 2 ? 3 : 4)].map((card) => ({ card, agents: Array(n).fill(0) }));
    // "Use the same lore deck as you use in the base game. You can add any lore cards you want from expansion packs."
    const lore = shuffle(LORE_COURT, rng);
    this.courtDeck = shuffle([...cc, ...lore.slice(0, n)], rng);
    this.loreDeck = lore.slice(n);
    this.courtDiscard = [];
    this.govern = shuffle(GOVERN, rng);

    const c = Math.floor(rng() * 6);
    this.clusters = [c, (c + 1) % 6];
    const symbol = 1 + Math.floor(rng() * 3);
    for (let s = 0; s < SYSTEMS; s++) {
      if (this.clusters.includes(cluster(s))) {
        this.fresh[s][this.E] = 1;
        this.imperial--;
        const r = TYPE[s];
        if (n === 2 && r) {
          this.supply[r]--;
          this.neutral![box(r)]++;
          this.boxed.push(r);
        }
        continue;
      }
      this.damaged[s][this.B] = 1;
      this.blight--;
      if (s % 4 === symbol) this.free(s, "city");
    }

    const fates = [...this.arrivals(), ...shuffle(FATES, rng).map((f) => f.id)];
    this.offered = this.players.map((_, seat) => (o.fates ? [o.fates[seat]] : fates.slice(2 * seat, 2 * seat + 2)));
    const order = this.order();
    const each = (t: (seat: number) => Task) => order.toReversed().map(t);
    this.stack = [
      { t: "chapter" },
      { t: "fill" },
      ...order.map((seat): Task => ({ t: "settle", seat })),
      ...each((seat) => ({ t: "settle", seat })),
      { t: "regent" },
      ...each((seat) => ({ t: "fateSetup", seat })),
      ...each((seat) => ({ t: "fate", seat })),
    ];
  }

  clone(): Campaign {
    const g = super.clone() as Campaign;
    g.clusters = this.clusters.slice();
    g.regent = this.regent.slice();
    g.trust = this.trust.slice();
    g.favors = this.favors.map((f) => f.slice());
    g.offered = this.offered.map((f) => f.slice());
    g.picked = this.picked.slice();
    g.fate = this.fate.slice();
    g.objective = this.objective.slice();
    g.govern = this.govern.slice();
    g.rolled = { ...this.rolled };
    g.scrapped = this.scrapped.slice();
    g.league = this.league.slice();
    g.lent = this.lent.map((x) => x.slice());
    g.attachments = this.attachments.map((x) => ({ ...x }));
    g.faith = this.faith.slice();
    g.joined = this.joined.slice();
    g.burned = this.burned.slice();
    g.golems = this.golems.map((x) => ({ ...x }));
    g.boxed = this.boxed.slice();
    g.laws = this.laws.slice();
    g.monopolies = this.monopolies.slice();
    g.retired = this.retired.slice();
    g.removed = this.removed.slice();
    g.forced = this.forced.slice();
    g.loreDeck = this.loreDeck.slice();
    g.shared = this.shared.slice();
    g.gifts = this.gifts.slice();
    g.ideals = this.ideals.slice();
    g.members = this.members.slice();
    g.clues = this.clues.slice();
    g.banners = this.banners.slice();
    g.scuttled = this.scuttled.slice();
    g.victors = this.victors.slice();
    g.finders = this.finders.slice();
    g.probate = this.probate.slice();
    g.senior = this.senior.slice();
    g.rebels = this.rebels.slice();
    g.tithes = this.tithes.slice();
    g.eaten = this.eaten.slice();
    g.vault = this.vault.slice();
    g.cells = this.cells.map((x) => x?.slice());
    g.passages = this.passages.slice();
    g.sown = this.sown.slice();
    g.dead = this.dead.slice();
    g.bunkers = this.bunkers.slice();
    g.worn = this.worn.slice();
    g.plots = this.plots.slice();
    g.called = this.called;
    g.champions = this.champions.slice();
    g.levy = this.levy.slice();
    g.scarred = this.scarred.slice();
    g.courts = this.courts.slice();
    g.peace = this.peace.slice();
    g.hunger = this.hunger.map((x) => x.slice());
    g.rumors = this.rumors.map((r) => ({ ...r, agents: r.agents.slice() }));
    g.spoils = this.spoils.slice();
    g.tattered = this.tattered.slice();
    g.wrecks = this.wrecks.slice();
    g.hosts = this.hosts.map((x) => x.slice());
    g.pilgrims = this.pilgrims.slice();
    g.walked = this.walked.slice();
    g.hoard = this.hoard.slice();
    g.witnesses = this.witnesses.slice();
    g.seats = this.seats.slice();
    g.fragments = this.fragments.slice();
    g.broken = this.broken.slice();
    g.rubble = this.rubble.slice();
    g.untucked = this.untucked.slice();
    g.duty = this.duty && this.duty.slice();
    g.callings = { ...this.callings };
    g.mind = this.mind && this.mind.slice();
    g.forged = this.forged.slice();
    g.marked = this.marked.slice();
    g.ball = this.ball && this.ball.slice();
    g.passers = this.passers.slice();
    g.partners = this.partners && [...this.partners];
    g.spotlights = this.spotlights.slice();
    g.cadres = this.cadres.map((c) => ({ ...c }));
    g.discontent = this.discontent && this.discontent.slice();
    g.pledges = this.pledges.map((x) => x.slice());
    g.glimpsed = this.glimpsed.slice();
    g.flagship = this.flagship.map((f) => f && { system: f.system, upgrades: f.upgrades.map((x) => x && { ...x }), armor: f.armor.map((x) => x && { ...x }) });
    return g;
  }

  cards(): readonly Card[] {
    const all = [
      ...deck(this.n).filter((c) => !this.burned.some((x) => same(x, c))),
      ...Array.from({ length: (this.n === 4 ? 3 : 2) + (this.laws.includes("F515") ? 1 : 0) + (this.laws.includes("SO03") ? 1 : 0) }, (_, i) => EVENT(i)),
      ...this.joined.map((k) => FAITHFUL[k - 1]),
      ...this.forged,
    ];
    return this.mind?.length ? all.filter((c) => !this.mind!.some((x) => twin(x, c))) : all;
  }
  /** `hand` with each Faithful card on both its sides. */
  sides(hand: Card[]): Card[] {
    const d = this.doctrine;
    if (d) return hand.map((c) => (c.faithful ? { ...c, suit: d } : c));
    return hand.flatMap((c) => (c.faithful ? [c, { ...c, suit: c.suit === "zeal" ? ("wisdom" as const) : ("zeal" as const) }] : [c]));
  }
  /** Doctrinal Faith: whether `seat`, who played a Faithful card this round, can't declare `a`. */
  barred(seat: number, a: Ambition, leads?: boolean) {
    // Oath of Peace
    if (a === "warlord" && this.knows(seat, "F1502")) return true;
    // Ire of the Keepers, Ire of the Tycoons and Vow of Survival
    if ((a === "keeper" && this.knows(seat, "F1902")) || (a === "tycoon" && this.knows(seat, "F2003") && !this.laws.includes("F2004")) || (a === "tyrant" && this.knows(seat, "F1802"))) return true;
    return this.faithless(seat, a, leads) && !(this.undecided(a) && !this.faithless(seat, TILES[a]!, leads));
  }
  /** The Ideal in box `a`. */
  ideal(a: Box) {
    return this.ideals[BOXES.indexOf(a)];
  }
  /** Whether the Ideal in box `a`, or the lack of one, keeps `seat` from declaring it. */
  faithless(seat: number, a: Box, leads?: boolean) {
    const faithful = leads ?? ((this.turn?.seat ?? seat) === seat && this.played.some((x) => x.seat === seat && x.card.faithful));
    const ideal = this.ideal(a);
    // Repressed Faith: a Faithful card declares no ambition without an Ideal
    if (faithful && !ideal && this.laws.includes("F828")) return true;
    // Dominant Faith: another card declares no ambition with one, on the turn someone plays it
    if (!faithful && !!ideal && this.laws.includes("F830") && (leads !== undefined || (this.turn?.seat === seat && this.played.some((x) => x.seat === seat)))) return true;
    return faithful && !!ideal && ideal !== this.doctrine;
  }
  /** `t`'s options with `seat`'s Faithful cards playable on either side. */
  eitherSide(seat: number, t: Task) {
    const p = this.players[seat];
    const hand = p.hand;
    p.hand = this.sides(hand);
    const out = super.options(t);
    p.hand = hand;
    return out;
  }
  /** `seat` draws the Faithful card `card` stands for into their hand. */
  draw(seat: number, card: Court) {
    const k = +card.id.slice(5);
    this.joined.push(k);
    this.issued--;
    this.players[seat].hand.push(FAITHFUL[k - 1]);
  }
  /** The seat with Golem Hearth, or -1. */
  hearth() {
    return this.players.findIndex((p) => p.lore.includes("F503"));
  }
  /** The resource slots Golems fill on `p`'s board. */
  filled(p: Player) {
    return this.golems?.flatMap((g) => (g.seat === p.seat && g.slot !== null ? [g.slot] : [])) ?? [];
  }
  empty(p: Player) {
    let k = 0;
    for (const g of this.golems ?? []) if (g.seat === p.seat && g.slot !== null) k++;
    return super.empty(p) - k;
  }
  /** `p`'s empty slots, the most costly to raid first. */
  rooms(p: Player) {
    const filled = this.filled(p);
    return this.spots(p).filter((i) => !p.slots[i] && !filled.includes(i));
  }
  /** Where `seat` can place a spent or discarded Golem: on the Hearth, or in a Rival's empty slot of each raid cost. */
  lodgings(seat: number) {
    const out: Choice[] = [];
    for (let to = 0; to < this.n; to++) {
      if (to === seat) continue;
      if (to === this.hearth()) out.push({ kind: "lodge", to });
      else {
        const rooms = this.rooms(this.players[to]);
        rooms.forEach((slot, k) => rooms.findIndex((x) => RAID[x] === RAID[slot]) === k && out.push({ kind: "lodge", to, slot }));
      }
    }
    return out;
  }
  /** Like the base game's, around the slots Golems fill. A Golem in a closed slot moves to an open one, and bumps a resource there. */
  fit(seat: number) {
    const p = this.players[seat];
    const mine = this.golems?.filter((g) => g.seat === seat && g.slot !== null) ?? [];
    if (!mine.length) return super.fit(seat);
    const open = this.open(p);
    let stuck = false;
    for (const g of mine) {
      if (g.slot! < open || g.slot === 6) continue;
      const taken = this.filled(p);
      const free = Array.from({ length: open }, (_, i) => i).filter((i) => !taken.includes(i));
      const to = free.find((i) => !p.slots[i]) ?? free[0];
      if (to !== undefined) g.slot = to;
      else if (seat === this.hearth()) g.slot = null;
      else stuck = true;
    }
    // a Golem past the open slots is discarded (9.2.1.1), to a Rival's empty slot or the Hearth (F505)
    if (stuck && this.lodgings(seat).length && !this.stack.some((t) => t.t === "shed" && t.seat === seat)) this.stack.push({ t: "shed", seat });
    const taken = this.filled(p);
    for (let i = 0; i < 6; i++) if (p.slots[i] && (i >= open || taken.includes(i))) [p.extra, p.slots[i]] = [[...p.extra, p.slots[i]!], null];
    for (let i = 0; i < open && p.extra.length; i++) if (!p.slots[i] && !taken.includes(i)) p.slots[i] = p.extra.shift()!;
    if (p.extra.length && !p.slots[6] && !taken.includes(6) && p.lore.includes("L13")) p.slots[6] = p.extra.shift()!;
    if (p.extra.length) this.overflow(seat);
  }
  /** A Golem's raid cost: 2 keys on Golem Hearth, or its slot's. */
  ransom(golem: number) {
    const { slot } = this.golems[golem];
    return slot === null ? 2 : RAID[slot];
  }
  /** The damaged ships the Warrior Golem destroys for `seat` in `s`, by owner. The Truce Law still binds a Regent without Rogue Admirals. */
  smites(seat: number, s: number) {
    const bound = this.regent[seat] && !this.ignores(seat, "truce");
    const safe = bound && this.truced(s);
    const out: number[] = [];
    for (let owner = 0; owner <= this.n; owner++) {
      // Feast Day: the Warrior can't skip a Rival's ships, so it can't go there at all
      if (owner < this.n && owner !== seat && this.damaged[s][owner] && this.feasting(s)) return [];
      if (!this.damaged[s][owner] || this.spares(seat, owner) || !this.mayHarm(seat, s, [owner])) continue;
      // the Twisted Passage: "Players cannot harm Rivals"
      if (s === TWISTED && owner < this.n && owner !== seat) continue;
      if (owner === this.E ? bound : owner !== seat && safe && this.regent[owner]) continue;
      out.push(owner);
    }
    return out;
  }
  /** `seat` takes Golem `i`: onto the Hearth, or into `slot`, by default their most costly empty one. With none empty, it bumps a resource, which they rearrange or discard. */
  receive(seat: number, i: number, slot: number | undefined = this.rooms(this.players[seat])[0]) {
    const g = this.golems[i];
    const p = this.players[seat];
    if (slot === undefined && seat !== this.hearth() && g.seat !== seat) {
      const filled = this.filled(p);
      slot = this.spots(p).find((x) => !filled.includes(x));
      if (slot !== undefined && p.slots[slot]) {
        p.extra.push(p.slots[slot]!);
        p.slots[slot] = null;
        this.overflow(seat);
      }
    }
    [g.system, g.seat, g.slot] = [null, seat, seat === this.hearth() ? null : (slot ?? null)];
  }
  is() {
    return false;
  }
  /** Cities in the Twisted Passage are Psionic. */
  gateTypes(s: number): Resource[] {
    return s === TWISTED ? ["psionic"] : super.gateTypes(s);
  }
  knows(seat: number, lore: string) {
    return seat < this.n && super.knows(seat, lore);
  }
  /** Imperial ships in `s`, fresh and damaged. */
  fleet(s: number, o = this.E) {
    return this.ships(s, o);
  }
  /** The fresh and damaged Imperial ships that attack in the battle. */
  escort(): [fresh: number, damaged: number] {
    const { imperial, escort, system: s } = this.battle!;
    const [fresh, damaged] = [this.fresh[s][this.E], this.damaged[s][this.E]];
    if (!imperial) return [0, 0];
    // Imperial Defectors can replace them mid-battle
    return escort ? [Math.min(escort[0], fresh), Math.min(escort[1], damaged)] : [fresh, damaged];
  }
  /** The fresh and damaged ships of `o` in `s` that another player can hit as ships: not the Judge's Flagship. */
  spare(s: number, o: number) {
    return [this.fresh[s][o] - (o < this.n && this.aboard(s, o) ? 1 : 0), this.damaged[s][o]];
  }
  /** Campaign Kit One's Judge's Chosen takes first place when tied for it while ambitions score. The other tied players take second. */
  places(a: Box) {
    const out = super.places(a);
    if (this.kit && this.scoring && this.chosen !== null && out[this.chosen] === 2 && !out.includes(1)) out[this.chosen] = 1;
    return out;
  }
  /** The Judge, whose ships `seat` acts with as the Judge's Chosen, or -1. */
  judge(seat: number) {
    return !this.kit && this.chosen === seat ? this.fate.indexOf("F24") : -1;
  }
  /** `seat`'s Flagship, if it's in `s`. */
  aboard(s: number, seat: number) {
    const f = this.flagship[seat];
    return f?.system === s ? f : null;
  }
  /** `seat`'s fresh ships in `s` other than their Flagship, which nothing removes. */
  loose(s: number, seat: number) {
    return this.fresh[s][seat] - (this.aboard(s, seat) ? 1 : 0);
  }
  /** The Judge's fleets the Chosen may move from `s`, up to `f` fresh and `d` damaged. Their Flagship, counted in `f`, moves only if picked (F2404 FAQ). */
  judgedFleets(s: number, o: number, f: number, d: number, flagship = true): [number, number, true?][] {
    const out: [number, number, true?][] = [];
    const ship = flagship && this.aboard(s, o) ? 1 : 0;
    for (let a = 0; a <= f - ship; a++) for (let b = 0; b <= d; b++) if (a || b) out.push([a, b]);
    if (ship) for (let a = 1; a <= f; a++) for (let b = 0; b <= d; b++) out.push([a, b, true]);
    return out;
  }
  /** `seat`'s Loyal starports in `s`, the Flagship's Upgrades and Armor included (rule 20.6.1). */
  starports(s: number, seat: number) {
    const f = this.aboard(s, seat);
    return this.buildings[s].filter((b) => b?.owner === seat && b.kind === "starport").length + (f ? [...f.upgrades, ...f.armor].filter((x) => x?.kind === "starport").length : 0);
  }
  /** Gate Ports counts a Flagship's starports as in its system. */
  port(seat: number, s: number) {
    const f = this.aboard(s, seat);
    return super.port(seat, s) || (!!f && this.ports(f) > 0);
  }
  /** The damaged Upgrades and Armor on `seat`'s Flagship. */
  refits(seat: number) {
    const f = this.flagship[seat];
    const out: Of<"refit">[] = [];
    for (let slot = 0; f && slot < 6; slot++) {
      if (f.armor[slot]?.damaged) out.push({ kind: "refit", slot, armor: true });
      if (f.upgrades[slot]?.damaged) out.push({ kind: "refit", slot, armor: false });
    }
    return out;
  }
  /** Fresh starports on a Flagship board: the dice the Flagship collects. */
  ports(f: Flagship) {
    return [...f.upgrades, ...f.armor].filter((x) => x?.kind === "starport" && !x.damaged).length;
  }
  /** The Flagship collects a die per fresh starport for Galactic Rifles too (20.6.4). */
  shots(seat: number, s: number) {
    return super.shots(seat, s) + this.rig(seat, s);
  }
  /** Battle dice `seat`'s Flagship in `s` collects beyond a ship's one. */
  rig(seat: number, s: number) {
    const f = this.aboard(s, seat);
    return f ? this.ports(f) - 1 : 0;
  }
  /** Whether a law of the Empire doesn't bind `seat`. */
  ignores(seat: number, law: "presence" | "movement" | "truce") {
    const p = this.players[seat];
    return (law !== "truce" && this.has(p, "F702")) || p.guild.some((c) => ROGUES.includes(c.id));
  }
  /** Merchant League's frozen resources, and the First Regent's Imperial Trust, count as resources their holder has. */
  holding(p: Player, r: Resource) {
    return super.holding(p, r) + (this.has(p, "F302") ? this.league.filter((x) => x === r).length : 0) + (this.first === p.seat ? this.trust.filter((x) => x === r).length : 0);
  }
  /** "Weapons resources and cards": every Weapon the player has (Counting covers the Trust), and their Weapon Guild cards. */
  weapons(p: Player) {
    return this.owned(p.seat, "weapon") + p.guild.filter((c) => c.suit === "weapon").length;
  }
  /** A Cartel or a Monopoly adds its supply to its ambition. War Profiteering adds Weapons to Warlord. */
  count(a: Box, p: Player) {
    if (a === "edenguard") return this.edenguard(p.seat);
    if (a === "blightkin") return this.blightkin(p.seat);
    let k = super.count(a, p);
    // the Weapon Cartel adds nothing to Warlord without War Profiteering, below. The Weapon Monopoly says it does (F317)
    if (a !== "warlord") for (const c of p.guild) if (CARTELS[c.id] && box(CARTELS[c.id]) === a) k += this.supply[CARTELS[c.id]];
    this.monopolies.forEach((seat, i) => seat === p.seat && box(RESOURCES[i]) === a && (k += this.supply[RESOURCES[i]]));
    const hoard = p.lore.includes("F1202") ? this.hoard.filter((r) => box(r) === a).length : 0;
    k += hoard;
    // The Mighty Do What they Will
    if (a === "tyrant" && this.halls && this.laws.includes("BO10")) k += this.weapons(p);
    // War Profiteering: less the Monopoly's supply and the Hoard, which count above
    if (a === "warlord" && this.laws.includes("F320")) k += this.weapons(p) - (this.monopolies[RESOURCES.indexOf("weapon")] === p.seat ? this.supply.weapon : 0) - hoard;
    if (a === "empath" && p.lore.includes("F1403")) k += this.well;
    if (a === "empath" && this.sympathy && this.has(p, "RA12")) k += this.sympathy;
    if (a === "warlord") {
      k += (this.spoils[p.seat] ?? 0) + (this.wrecks[p.seat] ?? 0);
      for (const c of this.cadres) if (c.by === p.seat) k++;
    }
    if (a === "tyrant" && this.hosts[p.seat]) for (const x of this.hosts[p.seat]) k += x;
    // Green Vault
    if ((a === "tyrant" || a === "tycoon") && this.keeper === p.seat) k += this.vault.length;
    if (a === "tyrant" || a === "tycoon") k += this.cells[p.seat]?.length ?? 0;
    // Guild Supremacy
    if (this.scoring && this.laws.includes("F425") && (a !== "warlord" || this.laws.includes("F320")))
      k += p.guild.filter((c) => COUNTS[a as Ambition]?.includes(c.suit!) || (a === "tyrant" && c.suit === "weapon" && this.halls && this.laws.includes("BO10"))).length;
    return k;
  }
  /** Whether a card of `seat`'s may hold the `r` they get. */
  stows(seat: number, r: Resource) {
    return ((r === "material" || r === "fuel") && this.knows(seat, "F2002")) || (r === "psionic" && this.knows(seat, "F1403")) || (r === "weapon" && this.has(this.players[seat], "F1503"));
  }
  /** Well of Empathy holds the Psionic its holder gains. */
  hold(seat: number, r: Resource) {
    // Green Vault: the Guardian's Material and Fuel go to their Captives
    if ((r === "material" || r === "fuel") && this.knows(seat, "F2002")) {
      super.hold(seat, r);
      this.stack.push({ t: "freeze", seat, r });
    } else if (r === "psionic" && this.knows(seat, "F1403")) this.stack.push({ t: "stow", seat, r, to: "well" });
    // Arsenal Keepers: "When you take a Weapon, you may place it here instead."
    else if (r === "weapon" && this.has(this.players[seat], "F1503")) this.stack.push({ t: "stow", seat, r, to: "arsenal" });
    else super.hold(seat, r);
  }
  /** Rumors of the Haven: stealing anything from the Pirate in battle may place an agent on a Rumor. */
  rumored(seat: number, from: number) {
    if (!this.battle || this.battle.rumored || !this.rumors.length || this.fate[from] !== "F12") return;
    this.battle.rumored = true;
    this.stack.push({ t: "rumor", seat, anywhere: true });
  }
  pinch(seat: number, from: number, i: number) {
    this.rumored(seat, from);
    super.pinch(seat, from, i);
  }
  /** The Pirate places what they steal on the Pirate Hoard. A slot from `HOARD` up steals from it. */
  steal(seat: number, from: number, slot: number) {
    this.looted++;
    this.rumored(seat, from);
    super.steal(seat, from, slot);
  }
  vacate(seat: number, slot: number) {
    if (slot < WELL) return super.vacate(seat, slot);
    const r = this.loot(seat, slot)!;
    if (slot === WELL) this.well--;
    else if (slot === ARSENAL) this.arsenal--;
    else if (slot === SYMPATHY) this.sympathy--;
    else if (slot >= CELLS) this.cells[seat].splice(slot - CELLS, 1);
    else if (slot >= LEAGUE) this.league.splice(slot - LEAGUE, 1);
    else if (slot >= TRUST) this.trust.splice(slot - TRUST, 1);
    else if (slot >= VAULT) this.vault.splice(slot - VAULT, 1);
    else this.hoard.splice(slot - HOARD, 1);
    return r;
  }
  /** The Pirate may place what they steal on the Hoard. */
  stolen(seat: number, r: Resource) {
    if (this.knows(seat, "F1202")) this.stack.push({ t: "stow", seat, r, to: "hoard" });
    else this.hold(seat, r);
  }
  /** The Lord of cluster `c`'s Fief: the player whose city has its Seat. */
  lord(c: number) {
    const x = this.seats[c];
    const b = x && this.buildings[x[0]][x[1]];
    return b?.kind === "city" && b.owner < this.n ? b.owner : null;
  }
  /** A Rival of cluster `c`'s Lord with a Loyal city or their Flagship in the Fief. */
  vassal(seat: number, c: number) {
    const lord = this.lord(c);
    if (lord === null || lord === seat || seat >= this.n) return false;
    for (let s = 4 * c; s < 4 * c + 4; s++) if (this.aboard(s, seat) || this.buildings[s].some((b) => b?.owner === seat && b.kind === "city")) return true;
    return false;
  }
  /** Feudal Courts: whether `seat` may influence or secure `card`, which needs a Lord or Vassal of its Court token's Fief. */
  peer(seat: number, card: Court) {
    const x = this.courts.find((x) => x.card === card);
    return !x || this.lord(x.fief) === seat || this.vassal(seat, x.fief);
  }
  /** Feudal Courts: the Fiefs whose Court token `seat` may place, as a Lord or Vassal, with the token in the supply. */
  tokens(seat: number) {
    if (!this.laws.includes("F1618")) return [];
    return this.seats.flatMap((_, c) => ((this.lord(c) === seat || this.vassal(seat, c)) && !this.courts.some((x) => x.fief === c) ? [c] : []));
  }
  /** Feudal Courts: `seat` influencing the empty Court card `i` may place a Court token. */
  annex(seat: number, i: number) {
    const { card, agents } = this.court[i];
    if (this.laws.includes("F1618") && card.kind !== "council" && !agents.some(Boolean) && this.tokens(seat).length) this.stack.push({ t: "court", seat, card });
  }
  /** Claim Fief: above a card with no attached card, and a Seat whenever there's a city for one. A forced claim with no such card ignores that requirement. */
  fiefs(seat: number, forced = false): Choice[] {
    const cities: [number, number][] = [];
    for (let s = 0; s < SYSTEMS; s++) if (this.lord(cluster(s)) === null && this.controls(s, seat)) this.buildings[s].forEach((b, slot) => b?.owner === seat && b.kind === "city" && cities.push([s, slot]));
    const free = this.court.flatMap(({ card: under }, card) => (this.attachments.some((x) => x.under === under) ? [] : [card]));
    const out: Choice[] = [];
    for (const card of free.length || !forced ? free : this.court.map((_, card) => card)) {
      if (!cities.length) out.push({ kind: "fief", card });
      for (const [system, slot] of cities) out.push({ kind: "fief", card, system, slot });
    }
    return out;
  }
  enfeoff(seat: number, c: Of<"fief">) {
    const p = this.players[seat];
    p.lore = p.lore.filter((x) => x !== "F1602");
    this.attachments.push({ under: this.court[c.card].card, card: FATE_CARDS.F1602 });
    if (c.system !== undefined) this.seats[cluster(c.system)] = [c.system, c.slot!];
  }
  /** Feudal Law: a Lord who harms their Vassal in the Fief, or a Vassal who harms their Lord there, Provokes Outrage with all the Fief's cities. Returns their types. */
  feud(s: number, owner: number, by: number): Resource[] {
    const c = cluster(s);
    if (!this.seats[c]) return [];
    const lord = this.lord(c);
    if (!((by === lord && this.vassal(owner, c)) || (owner === lord && this.vassal(by, c)))) return [];
    return [1, 2, 3].flatMap((k) => (this.buildings[4 * c + k].some((b) => b?.kind === "city") ? [TYPE[4 * c + k]!] : []));
  }
  /** Empathy for All: `by`, who harmed something in `s`, Provokes Outrage of its type if they have that resource. */
  empathize(s: number, by: number) {
    const r = TYPE[s];
    if (by >= this.n || !r || !this.laws.includes("F1409")) return;
    // Outraged already, it matters only for resources they can still discard
    if (this.players[by].outrage.includes(r) ? this.purse(by, r) : this.owned(by, r)) this.outrage(by, r, null);
  }
  /** What `by` harming `owner` in `s` sets off, with or without a hit. Choosing a defender does this once, at the battle's outrage step. */
  harm(s: number, owner: number, by: number) {
    const chosen = this.battle?.attacker === by && this.battle.defender === owner;
    if (!chosen) for (const r of this.feud(s, owner, by)) this.outrage(by, r, null);
    if (!chosen) this.empathize(s, by);
    // Disgrace
    if (owner === this.F && by < this.n && !chosen) this.members[by] = false;
  }
  raze(s: number, i: number) {
    const x = this.seats[cluster(s)];
    const before = this.buildings[s].length;
    super.raze(s, i);
    if (x?.[0] !== s) return;
    if (x[1] === i) {
      this.unseat(cluster(s));
    } else if (x[1] > i && this.buildings[s].length < before) this.seats[cluster(s)] = [s, x[1] - 1];
  }
  replaced(s: number, i: number) {
    super.replaced(s, i);
    const x = this.seats[cluster(s)];
    if (x?.[0] === s && x[1] === i) this.unseat(cluster(s));
  }
  /** The Seat in cluster `c` returns, and so does its Court token. */
  unseat(c: number) {
    this.seats[c] = null;
    this.courts = this.courts.filter((t) => t.fief !== c);
  }
  /** Pirate Fleet's raid dice: `seat` attacks `def` in `s`, where `def` has no building and no Flagship. */
  boards(seat: number, s: number, def: number) {
    return this.has(this.players[seat], "F1203") && def < this.n && !this.aboard(s, def) && !this.buildings[s].some((b) => b?.owner === def);
  }
  roll(c: Of<"battle">) {
    const b = this.battle!;
    if (b.defender < this.n && !b.cadre) {
      // choosing a defender harms them, whatever the hits then destroy
      const feud = this.feud(b.system, b.defender, b.attacker);
      if (feud.length) b.feud = feud;
      if (this.boards(b.attacker, b.system, b.defender)) {
        const homeless = !this.flagship[b.defender] && !this.buildings.some((bs) => bs.some((x) => x?.owner === b.defender));
        b.fleet = !homeless && c.raid > (this.knows(b.attacker, "L17") ? 1 : 0);
      }
    }
    super.roll(c);
  }
  /** The Relics `seat` has in the Trust, on Merchant League, in the Hoard, on their Monopoly or Cartel, and on their board. */
  reliquaries(seat: number) {
    const p = this.players[seat];
    const of = (x: readonly (Resource | null)[]) => x.filter((r) => r === "relic").length;
    const held = this.monopolizes(seat, "relic");
    return [this.first === seat ? of(this.trust) : 0, this.has(p, "F302") ? of(this.league) : 0, p.lore.includes("F1202") ? of(this.hoard) : 0, held ? this.supply.relic : 0, of(p.slots)];
  }
  /** Whether `seat` has the supply of `r`, on a Monopoly or Cartel. */
  monopolizes(seat: number, r: Resource) {
    return this.monopolies[RESOURCES.indexOf(r)] === seat || this.players[seat].guild.some((c) => (CARTELS[c.id] ?? BASE_CARTELS[c.id]) === r);
  }
  /** Resources of type `r` in `seat`'s play area, "including on cards and on tiles": their board, Merchant League, the Imperial Trust, the supply on their Monopoly or Cartel, the Hoard, Green Vault, the Arsenal and the Well. */
  owned(seat: number, r: Resource) {
    const p = this.players[seat];
    const of = (x: readonly (Resource | null)[]) => x.filter((y) => y === r).length;
    let k = of(p.slots) + (this.has(p, "F302") ? of(this.league) : 0) + (this.first === seat ? of(this.trust) : 0) + (this.monopolizes(seat, r) ? this.supply[r] : 0);
    if (p.lore.includes("F1202")) k += of(this.hoard);
    if (this.keeper === seat) k += of(this.vault);
    if (this.cells[seat]) k += of(this.cells[seat]);
    if (r === "weapon" && this.has(p, "F1503")) k += this.arsenal;
    if (r === "psionic" && p.lore.includes("F1403")) k += this.well;
    if (r === "psionic" && this.sympathy && this.has(p, "RA12")) k += this.sympathy;
    return k;
  }
  /** Gain Monopolies: a player with more than half of a type's resources in play takes its Monopoly. */
  monopolize() {
    RESOURCES.forEach((r, i) => {
      const total = 5 - this.boxed.filter((x) => x === r).length + (r === "psionic" ? this.minted : 0);
      const seat = this.order().find((s) => 2 * this.owned(s, r) > total);
      if (seat === undefined || this.monopolies[i] === seat || this.retired.includes(i)) return;
      if (this.monopolies[i] === null && this.fate[seat] === "F3") this.advance(seat, 1, 2);
      this.monopolies[i] = seat;
      this.log?.(`${seat} takes the ${r} Monopoly`);
    });
  }
  /** Monopoly Consent: the Monopoly holders, neither giving nor getting, whose consent these Negotiation actions still need. */
  consents(from: number, to: number, give: Deal | null, get: Deal | null, also?: Also) {
    const out: number[] = [];
    const all = sides({ give, get, also });
    for (const [d, giver] of [...all.give.map((d) => [d, from] as const), ...all.get.map((d) => [d, to] as const)]) {
      const r = d.a === "resource" ? this.loot(giver, d.slot) : d.a === "league" ? this.league[d.k] : null;
      // Guild Negotiations: the Advocate consents to a Guild card given
      const advocate = this.fate.indexOf("F4");
      const h = d.a === "guild" ? (advocate < 0 ? null : advocate) : r ? this.monopolies[RESOURCES.indexOf(r)] : null;
      if (h !== null && h !== undefined && h !== from && h !== to && !this.forced.includes(h) && !out.includes(h)) out.push(h);
    }
    return out;
  }
  /** Whether `seat` is in first or second place for a declared ambition. */
  placing(seat: number) {
    return this.markers.some((m) => m.box && this.places(m.box)[seat] > 0);
  }
  /** Whether `seat` is winning a declared ambition. */
  winning(seat: number) {
    return this.markers.some((m) => m.box && this.places(m.box)[seat] === 1);
  }
  /** The Presence Law: whether `seat`, a Regent, may act with the Imperial ships in `s`. */
  commands(seat: number, s: number) {
    return this.regent[seat] && !this.martial(seat) && (this.present(s, seat) || this.ignores(seat, "presence"));
  }
  /** Martial Law binds a Regent who isn't the Admiral and has neither Imperial Officers nor Rogue Admirals. */
  martial(seat: number) {
    const p = this.players[seat];
    return this.laws.includes("F720") && this.regent[seat] && this.fate[seat] !== "F7" && !p.guild.some((c) => c.id === "F702" || ROGUES.includes(c.id));
  }
  /** On their turn a Regent controls the Empire-controlled systems the Presence Law gives them. */
  controls(s: number, seat: number) {
    if (this.fresh[s][this.E]) return this.turn?.seat === seat && this.commands(seat, s);
    return this.controller(s) === seat;
  }
  /** Control for ambitions, objectives and events: the First Regent controls every Empire-controlled system. */
  holds(s: number, seat: number) {
    return this.fresh[s][this.E] ? this.first === seat && !this.martial(seat) : this.controller(s) === seat;
  }
  hostile(s: number, seat: number) {
    return this.fresh[s][this.E] ? !this.controls(s, seat) : super.hostile(s, seat);
  }
  halts(seat: number, to: number, ctl: number | null) {
    // Catapult Overdrive
    if (to === TWISTED && this.knows(seat, "F2202")) return false;
    // Spore Ships
    if (this.ships(to, this.B) && !this.has(this.players[seat], "F1302")) return true;
    if (this.fresh[to][this.E]) return !this.regent[seat] || this.martial(seat);
    if (ctl === null || ctl === seat) return false;
    return !(this.regent[ctl] && this.moving > 0);
  }
  catapults(seat: number, s: number) {
    if (super.catapults(seat, s) || (this.buildings[s].some((b) => b?.owner === this.F && b.kind === "starport") && this.uses(seat, s))) return true;
    // Catapult Overdrive
    return this.knows(seat, "F2202") && this.controls(s, seat) && this.buildings[s].some((b) => b && b.owner < this.n && b.kind === "starport");
  }
  /** Whether `seat` may act with `s`'s Free buildings like they are Loyal: by controlling `s`, or as a Member of the Commonwealth where the Empire doesn't. */
  uses(seat: number, s: number) {
    return this.controls(s, seat) || (this.members[seat] && !this.fresh[s][this.E]);
  }
  /** Sycophants stays. So does every card with Guild Loyalty, or Guild Revanchism's battle. */
  keeps(seat: number, _r: Resource, id: string) {
    if (id === "F1102" || this.knows(seat, "F424")) return true;
    return this.regent[seat] && this.laws.includes("RA14") && this.battle?.attacker === seat && this.battle.defender === this.F && !!this.battle.beside?.[this.battle.razed.length];
  }
  /** Sycophants may place 2 ships once a turn. */
  outrage(seat: number, r: Resource, victim: number | null, spared = false) {
    const p = this.players[seat];
    super.outrage(seat, r, victim, spared);
    if (p.ships) for (const c of p.guild) if (c.id === "F1102" && !this.fawned.includes(fawner(c))) this.stack.push({ t: "sycophants", seat, resource: r, card: fawner(c) });
  }
  /** Breaking Worlds, once the Planet Breaker controls the Hammer token's planet. */
  shatter(seat?: number) {
    const s = this.hammer!;
    const r = TYPE[s]!;
    for (const o of this.order()) this.outrage(o, r, null);
    for (const b of this.buildings[s])
      if (b) {
        this.rubble.push({ owner: b.owner, kind: b.kind });
        if (seat !== undefined && b.kind === "city") this.apostatize(seat, b.owner);
      }
    this.buildings[s] = [];
    if (this.seats[cluster(s)]?.[0] === s) this.unseat(cluster(s));
    // Bunkers and Banners go on the card too
    const bunker = this.bunkers.indexOf(s);
    if (bunker >= 0) {
      this.bunkers.splice(bunker, 1);
      this.worn.splice(bunker, 1);
      const owner = this.fate.indexOf("F18");
      if (seat !== undefined && owner >= 0 && owner !== seat) this.unbar(seat, owner);
    }
    if (this.banners.includes(s)) {
      this.banners.splice(this.banners.indexOf(s), 1);
      this.flags--;
    }
    if (this.tattered.includes(s)) this.tattered.splice(this.tattered.indexOf(s), 1);
    this.broken.push(s);
    this.hammer = null;
    if (!this.untucked.includes(r)) {
      this.untucked.push(r);
      this.courtDeck.unshift(REFUGEES[r]);
      this.issued++;
    }
    for (let i = this.court.length - 1; i >= 0; i--) {
      const { card } = this.court[i];
      if (card.kind !== "guild" || card.suit !== r) continue;
      this.disperse(this.court[i].agents);
      this.scrapped.push(this.remove(i));
    }
    this.log?.(`${seat ?? "Planet-Eater Loose"} breaks ${name(s)}`);
    if (seat !== undefined && this.fate[seat] === "F11") this.advance(seat, 6, 2);
  }
  /** Blight Panic's Crisis buries the card once the last player has returned their agents. */
  panicked(card?: Court) {
    const i = card ? this.court.findIndex((c) => c.card === card) : -1;
    if (i >= 0) this.bury(this.remove(i));
  }
  /** Ire of the Keepers and Ire of the Tycoons: `seat` can't tax its Loyal cities on these planets without control. */
  ire(seat: number, s: number) {
    const r = TYPE[s];
    return !this.controls(s, seat) && ((r === "relic" && this.knows(seat, "F1902")) || ((r === "material" || r === "fuel") && this.knows(seat, "F2003")));
  }
  /** Living Structures' Nurture taxes, so the Ires bar it too. */
  builds(seat: number) {
    return this.untaxed(seat, () => super.builds(seat)).filter((c) => c.kind !== "nurture" || !(this.ire(seat, c.system) || this.closed(seat, c.system)));
  }
  dues(seat: number) {
    return this.untaxed(seat, () => super.dues(seat)).filter(([s]) => !this.ire(seat, s) && !this.closed(seat, s));
  }
  /** The Magnate while an Economy law is out, or -1. */
  magnate() {
    return this.laws.includes("F327") ? this.fate.indexOf("F3") : -1;
  }
  /** Closed Economy: whether `seat` can't tax in `s`, which the Empire controls, for a resource of type `r`. */
  closed(seat: number, s: number, r = TYPE[s]) {
    const magnate = this.magnate();
    if (magnate < 0 || !this.regent[magnate] || !this.regent[seat] || seat === magnate || !this.fresh[s][this.E]) return false;
    return !r || this.monopolies[RESOURCES.indexOf(r)] !== seat;
  }
  /** Runs `list`, which offers Loyal cities to tax. In an Open Economy it can offer those taxed this turn. */
  untaxed<T>(seat: number, list: () => T): T {
    const magnate = this.magnate();
    const turn = this.turn;
    if (magnate < 0 || this.regent[magnate] || !turn) return list();
    const { taxed } = turn;
    turn.taxed = [];
    const out = list();
    turn.taxed = taxed;
    return out;
  }
  /** The Regent's Imperial ships and the Chosen's Judge's ships attack too (14.3.2), so they raid with no Loyal ship left. */
  raiders() {
    const b = this.battle!;
    return super.raiders() + this.escort()[0] + this.escort()[1] + (b.judged ? this.fleet(b.system, this.judge(b.attacker)) : 0);
  }
  /** "Build at them": Imperial Officers build where only Imperial ships are (14.1.2). */
  founds(s: number, seat: number) {
    return super.founds(s, seat) || (this.regent[seat] && this.fleet(s) > 0 && this.ignores(seat, "presence"));
  }
  /** Banners are the Hegemon's Loyal pieces, Bunkers the Survivalist's, Pilgrims the Pathfinder's, and an agent on a Rumor its owner's (F1211's FAQ). */
  present(s: number, seat: number) {
    return (
      super.present(s, seat) ||
      (this.herald === seat && this.banners.includes(s)) ||
      (this.fate[seat] === "F18" && this.bunkers.includes(s)) ||
      (this.knows(seat, "F1402") && this.witnesses.includes(s)) ||
      (this.fate[seat] === "F9" && this.pilgrims.includes(s)) ||
      this.rumors.some((x) => x.system === s && x.agents[seat] > 0)
    );
  }
  /** Campaign Kit One's Council: "Regents cannot capture Regent agents from this card". */
  shielded(seat: number, card: number, owner: number, secured = false) {
    // the Prime Council returns them only instead of Captives, and only when secured
    return this.kit && this.court[card].card.kind === "council" && this.regent[seat] && this.regent[owner] && !(this.prime() && (!secured || this.fate[seat] === "F25"));
  }
  /** Whether the Prime Council is in the Imperial Council's place. */
  prime() {
    return this.era === 3 && this.fate.includes("F25");
  }
  /** Who holds Council Seat, High Council Seat, or Prime Council Seat. */
  councilor() {
    return this.players.findIndex((p) => SEATS.some((id) => p.lore.includes(id)));
  }
  /** Policy Agreement on Council Seat and High Council Seat: "you cannot become First Regent". */
  bound(seat: number) {
    return this.agreed && (this.knows(seat, "CO02") || this.knows(seat, "CO08"));
  }
  /** `seat` becomes First Regent, once the game is set up. */
  reign(seat: number) {
    if (this.first === seat) return;
    this.turned ||= this.first !== null;
    this.first = seat;
    const councilor = this.fate.indexOf("F25");
    if (this.regent[councilor]) this.advance(councilor, 2);
  }
  /** Whether the Truce Law protects Rival Regents in `s`. Imperial Protection widens it to the cluster. */
  truced(s: number) {
    return this.regime === "war" && s < SYSTEMS ? this.navy(cluster(s)) : this.fleet(s) > 0;
  }
  /** What the Imperial Action of `policy` advances the Councilor's Act II objective. */
  guidance(policy: Govern) {
    const holds = ({ seat }: Player) => [...this.jailed(seat), ...this.taken(seat)].some(({ owner }) => !this.regent[owner]);
    return policy === "peace" ? this.chapter : policy === "war" ? this.players.filter((p) => this.regent[p.seat] && holds(p)).length : new Set(this.trust).size;
  }
  /** Whether an Armistice is in the Court. */
  armistice() {
    return this.attachments.some((x) => ARMISTICES.includes(x.card.id));
  }
  /** Whether `by` can't harm `owner`'s pieces: Book of Liberation spares Free buildings, and the Armistice spares Members and Free buildings from Members. */
  spares(by: number, owner: number) {
    if (by >= this.n) return false;
    const truce = this.members[by] && (owner === this.F || this.members[owner]) && this.armistice();
    return truce || (owner === this.F && this.knows(by, "F204"));
  }
  /** The Favors `giver` can give: their own agent, and any Rival's they hold (the designer on GitHub, LederCards/cards#147). */
  payable(giver: number) {
    return this.players.flatMap((_, of) => ((of === giver ? this.players[giver].agents : this.favors[giver][of]) ? [of] : []));
  }
  /** Gives each of `boons` in turn, stopping to ask which Favor. */
  boons(boons: Boon[]) {
    for (const [i, { from, to, by }] of boons.entries()) {
      const options = this.payable(from);
      if (options.length > 1) return void this.stack.push({ t: "boon", seat: by, from, to, rest: boons.slice(i + 1) });
      if (options.length) this.bestowed(from, to, options[0]);
    }
  }
  /** `from` gives `to` the Favor of `of`'s agent, which goes home if it's `to`'s own. */
  bestowed(from: number, to: number, of: number) {
    if (of === from) return this.favor(from, to);
    this.favors[from][of]--;
    this.outlay(from, of);
    if (of === to) this.restore(to, AGENT);
    else this.favors[to][of]++;
  }
  holdings() {
    return { ...super.holdings(), favors: this.favors.map((f) => f.slice()) };
  }
  /** `giver` gives `to` a Favor, if they have an agent for it. */
  favor(giver: number, to: number) {
    if (!this.players[giver].agents) return;
    this.players[giver].agents--;
    this.favors[to][giver]++;
  }
  /** The Commonwealth Ambition: its Members' combined value against each non-Member's. Only an untied first place gains Power. */
  share(a: Ambition, before: number[]) {
    this.players.forEach((p, i) => (p.power = before[i]));
    const total = this.markers.reduce((x, m) => (m.box === a ? x + m.first + m.second : x), 0);
    const members = this.players.filter((_, seat) => this.members[seat]);
    const common = members.reduce((x, p) => x + this.count(a, p), 0);
    const rest = this.players.filter((_, seat) => !this.members[seat]);
    const values = [common, ...rest.map((p) => this.count(a, p)), this.neutral?.[a] ?? 0];
    const top = Math.max(...values);
    // Campaign Kit One's Judge's Chosen takes first place in a tie
    const chosen = this.kit && this.chosen !== null && !this.members[this.chosen] ? 1 + rest.indexOf(this.players[this.chosen]) : 0;
    if (!top || (values.filter((v) => v === top).length > 1 && !(chosen && values[chosen] === top))) return;
    const winner = chosen && values[chosen] === top ? chosen : values.indexOf(top);
    if (winner > rest.length) return;
    if (winner) {
      const p = rest[winner - 1];
      p.power += 2 * total + this.bonus(p);
      return;
    }
    for (const p of members) p.power += Math.floor(total / members.length);
    this.advance(this.fate.indexOf("F2"), 2 * members.length, 2);
  }
  capture(by: number, owner: number) {
    if (owner >= this.n || this.quiet) return;
    super.capture(by, owner);
  }
  captured(by: number, owner: number, n: number) {
    super.captured(by, owner, n);
    this.dominate(by, owner, n);
  }
  /** The Admiral's Act II: a Regent Admiral advances 2 for each Regent agent they capture. */
  dominate(by: number, owner: number, k: number) {
    if (this.fate[by] === "F7" && this.regent[by] && this.regent[owner]) this.advance(by, 2 * k, 2);
  }
  /** `seat`'s `copies` of an `r` but the leftmost one. */
  others(seat: number, r: Resource) {
    return this.copies(seat, r).filter((i) => i !== this.players[seat].slots.indexOf(r));
  }
  /** The Imperial Trust's resources that the First Regent's Keeper's Trust keeps from `thief`. */
  trusted(thief: number) {
    return RESOURCES.filter((r) => this.entrusted(thief, this.first!, r));
  }
  /** Honor Guard: whether `c` takes a Weapon Guild card from its holder while they have any Weapons. */
  honored(thief: number, c: Choice) {
    if (super.honored(thief, c)) return true;
    return c.kind === "take" && this.players[c.from].guild[c.card].suit === "weapon" && this.has(this.players[c.from], "F705") && this.owned(c.from, "weapon") > 0;
  }
  /** Material and Fuel in `seat`'s Captives that aren't frozen: the Green Vault's once the card has left whoever froze them, and what War's Demand took from it. */
  thawed(seat: number): readonly { r: Resource; slot: number }[] {
    if (!this.vault.length && !this.cells.length) return [];
    const vault = this.keeper === seat && !this.knows(seat, "F2002") ? this.vault.map((r, i) => ({ r, slot: VAULT + i })) : [];
    return [...vault, ...(this.cells[seat] ?? []).map((r, i) => ({ r, slot: CELLS + i }))];
  }
  /** The Green Vault's next resource is `seat`'s. What another player froze stays in their Captives, thawed (F2002 FAQ). */
  keep(seat: number) {
    if (this.vault.length && this.keeper !== null && this.keeper !== seat) (this.cells[this.keeper] ??= []).push(...this.vault.splice(0));
    this.keeper = seat;
  }
  /** The slots `thawed` has, one per type. */
  thaws(seat: number) {
    return this.thawed(seat).flatMap(({ r, slot }, i, all) => (all.findIndex((x) => x.r === r) === i ? [slot] : []));
  }
  /** The slots of `seat`'s frozen resources, one per type on each card. Only their Rivals can take one off (13.3.1). */
  frozen(seat: number) {
    const p = this.players[seat];
    const out: number[] = [];
    if (this.league.length && this.has(p, "F302")) this.league.forEach((r, i) => this.league.indexOf(r) === i && out.push(LEAGUE + i));
    if (this.arsenal && this.has(p, "F1503")) out.push(ARSENAL);
    if (this.vault.length && this.keeper === seat && this.knows(seat, "F2002")) this.vault.forEach((r, i) => this.vault.indexOf(r) === i && out.push(VAULT + i));
    return out;
  }
  /** How many of `seat`'s frozen resources are `r`. */
  iced(seat: number, r: Resource) {
    const p = this.players[seat];
    const of = (pile: Resource[]) => pile.filter((x) => x === r).length;
    return (this.has(p, "F302") ? of(this.league) : 0) + (r === "weapon" && this.has(p, "F1503") ? this.arsenal : 0) + (this.keeper === seat && this.knows(seat, "F2002") ? of(this.vault) : 0);
  }
  loot(from: number, slot: number): Resource | null {
    return slot < WELL
      ? super.loot(from, slot)
      : slot === WELL
        ? "psionic"
        : slot === ARSENAL
          ? "weapon"
          : slot === SYMPATHY
            ? "psionic"
            : slot >= CELLS
              ? this.cells[from][slot - CELLS]
              : slot >= LEAGUE
                ? this.league[slot - LEAGUE]
                : slot >= TRUST
                  ? this.trust[slot - TRUST]
                  : slot >= VAULT
                    ? this.vault[slot - VAULT]
                    : this.hoard[slot - HOARD];
  }
  /** A discarded lore card goes to the Court discard pile. */
  unlearn(seat: number, id: string) {
    super.unlearn(seat, id);
    this.ditch(LORE_COURT.find((c) => c.id === id)!);
  }
  /** Imperial ships are ships too. */
  navies() {
    return this.E + 1;
  }
  /** Force Beams follows the Movement Law and Martial Law (LederCards/cards#123). */
  guidable(seat: number, owner: number, loyal: number) {
    if (owner !== this.E || !this.regent[seat] || this.ignores(seat, "movement")) return Infinity;
    return this.martial(seat) ? 0 : loyal;
  }
  /** The Arbiter: where `seat` has each unfrozen resource to give, one per type a place, as a `steal` slot. */
  givable(seat: number): [number, Resource][] {
    return this.tender(seat).map(({ r, slot }): [number, Resource] => [slot, r]);
  }
  /** The Well of Empathy, Council Sympathizer, the Pirate Hoard and a thawed Green Vault. Frozen resources stay out. */
  stores(seat: number) {
    const p = this.players[seat];
    const out: number[] = [];
    if (this.well && this.knows(seat, "F1403")) out.push(WELL);
    if (this.sympathy && this.has(p, "RA12")) out.push(SYMPATHY);
    if (this.hoard.length && this.knows(seat, "F1202")) this.hoard.forEach((r, i) => this.hoard.indexOf(r) === i && out.push(HOARD + i));
    out.push(...this.thaws(seat));
    return out;
  }
  purse(seat: number, r: Resource) {
    let k = super.purse(seat, r);
    if (r === "psionic" && this.knows(seat, "F1403")) k += this.well;
    if (r === "psionic" && this.has(this.players[seat], "RA12")) k += this.sympathy;
    if (this.knows(seat, "F1202")) for (const x of this.hoard) if (x === r) k++;
    for (const x of this.thawed(seat)) if (x.r === r) k++;
    return k;
  }
  /** The Pirate Hoard holds any number of stolen resources, once the supply runs out. */
  capacity(seat: number, r: Resource) {
    const room = super.capacity(seat, r);
    if (!this.knows(seat, "F1202") || this.supply[r] > room) return room;
    const theirs = this.players.reduce(
      (k, q) => k + (q.seat === seat || this.guarded(q.seat) ? 0 : this.purse(q.seat, r) + this.iced(q.seat, r) + (this.first === q.seat ? this.trust.filter((x) => x === r).length : 0)),
      0,
    );
    return Math.max(room, this.supply[r] + theirs);
  }
  /** Whether a card of `seat`'s holds any number of `r` (card FAQ, The Arbiter). */
  unlimited(seat: number, r: Resource) {
    if (r === "psionic") return this.knows(seat, "F1403");
    if (r === "weapon") return this.has(this.players[seat], "F1503");
    return (r === "material" || r === "fuel") && this.knows(seat, "F2002");
  }
  /** Imperial Defectors: in cluster `c`, ships of the Outlaw earliest in turn order replace the Imperial ships. When their supply runs short, whoever orders things (22.1.2) picks which. */
  defect(c: number) {
    const seat = this.order().find((s) => !this.regent[s]);
    if (seat === undefined) return;
    const p = this.players[seat];
    const systems = [4 * c, 4 * c + 1, 4 * c + 2, 4 * c + 3];
    if (systems.reduce((k, s) => k + this.ships(s, this.E), 0) > p.ships) return void this.stack.push({ t: "replace", seat: this.turn?.seat ?? this.initiative, of: seat, cluster: c });
    this.report(
      `${seat} replaces ${this.E}'s ships`,
      this.fresh.map((_, s) => (systems.includes(s) ? this.ships(s, this.E) : 0)),
    );
    for (const s of systems)
      for (const row of [this.fresh, this.damaged]) {
        const k = row[s][this.E];
        row[s][this.E] = 0;
        row[s][seat] += k;
        this.imperial += k;
        p.ships -= k;
      }
  }
  /** A tucked Seek the Portal card goes on top of the Court deck. */
  untuck() {
    if (!this.seeks) return;
    this.courtDeck.unshift(FATE_CARDS[SEEKS[3 - this.seeks--]]);
    this.issued++;
  }
  /** Whether `s` could be the Pirate's Haven, by the Rumors `seat` has seen. */
  hideout(s: number, seat: number) {
    return !!TYPE[s] && !this.blocked[s] && this.rumors.every((r) => !(r.up || r.agents[seat]) || (r.says === "cluster" ? cluster(s) === cluster(r.system) : r.says === "symbol" ? s % 4 === r.system % 4 : true));
  }
  /** Scraps a ship of `owner`'s in `s`, never a Flagship: a damaged one if `damaged`, which defaults to whether there is one. */
  scuttle(s: number, owner: number, damaged = this.damaged[s][owner] > 0) {
    if (damaged) this.damaged[s][owner]--;
    else this.fresh[s][owner]--;
    this.scuttled[owner] = (this.scuttled[owner] ?? 0) + 1;
  }
  /** Terror Strike: destroys the damaged pieces at planets matching any player's Outrage, but not `spare`'s. No one takes a Trophy. */
  terror(spare: number | null) {
    const types = new Set(this.players.flatMap((p) => p.outrage));
    for (let s = 0; s < SYSTEMS; s++) {
      if (!TYPE[s] || !types.has(TYPE[s]!)) continue;
      for (let o = 0; o <= this.E; o++) {
        if (o === spare) continue;
        this.perish(o, this.damaged[s][o]);
        this.damaged[s][o] = 0;
      }
      this.blight += this.damaged[s][this.B];
      this.damaged[s][this.B] = 0;
      // damaged Flagship Armor, and a damaged Upgrade with no Armor (card FAQ)
      for (let o = 0; o < this.n; o++) {
        const f = o === spare ? null : this.aboard(s, o);
        for (const row of f ? [f.upgrades, f.armor] : [])
          row.forEach((x, i) => {
            if (!x?.damaged || (row === f!.upgrades && f!.armor[i])) return;
            row[i] = null;
            this.restore(o, PIECE[x.kind]);
          });
      }
      for (let i = this.buildings[s].length - 1; i >= 0; i--) {
        const b = this.buildings[s][i];
        if (!b?.damaged || b.owner === spare) continue;
        this.raze(s, i);
        this.restore(b.owner, PIECE[b.kind]);
      }
      const bunker = this.bunkers.indexOf(s);
      if (bunker >= 0 && this.worn[bunker] >= 2 && this.fate.indexOf("F18") !== spare) {
        this.bunkers.splice(bunker, 1);
        this.worn.splice(bunker, 1);
      }
      if (this.tattered.includes(s) && this.herald !== spare) {
        this.banners = this.banners.filter((x) => x !== s);
        this.tattered = this.tattered.filter((x) => x !== s);
      }
      const cadre = this.cadre(s);
      if (cadre && cadre.worn >= 2) [cadre.at, cadre.worn] = [null, 0];
    }
  }
  /** Guild Fair: each of `seats` secures every Guild card in the Court they can. */
  fair(seats: number[]) {
    for (const [k, seat] of seats.entries())
      for (;;) {
        const i = this.court.findIndex(({ card, agents }, i) => card.kind === "guild" && agents[seat] > 0 && (!this.courts.length || this.peer(seat, card)) && (this.leads(seat, i) || this.spirit(seat, i)));
        if (i < 0) break;
        if (this.mob(seat, i) !== undefined) {
          this.stack.push({ t: "fair", seats: seats.slice(k) });
          return this.secure(seat, i, "captives");
        }
        this.take(seat, i, "captives");
      }
  }
  /** The Court cards with no attached card but `but`, or every card when each has one (rule 13.2.3). */
  bare(but?: string) {
    const all = this.court.map((_, i) => i);
    const free = all.filter((i) => !this.attachments.some((x) => x.under === this.court[i].card && x.card.id !== but));
    return free.length ? free : all;
  }
  /** Whether `seat` ties for the most agents on Court card `i` with a Rival who isn't a Member, which secures it with Spirit of Freedom. */
  spirit(seat: number, i: number) {
    const { agents } = this.court[i];
    const k = agents[seat];
    return k > 0 && this.knows(seat, "F224") && agents.every((x) => x <= k) && agents.some((x, o) => o !== seat && x === k && !this.members[o]);
  }
  /** Whether `seat` has more agents on Court card `i` than each Rival. */
  leads(seat: number, i: number) {
    const { agents } = this.court[i];
    return agents.every((k, o) => o === seat || k < agents[seat]);
  }
  /** Spies: `owner` places one on `from`'s Guild card `i`. */
  infiltrate(owner: number, from: number, i: number) {
    const { guild } = this.players[from];
    this.log?.(`${owner} infiltrates ${guild[i].id} of ${from}`);
    guild[i] = { ...guild[i], suit: undefined, spy: owner, bare: guild[i] };
    this.players[owner].agents--;
    this.spies++;
    if (this.fate[owner] === "F29") this.advance(owner, 1, 2);
  }
  /** Sends the Spy on `cards[i]` home, or to where `to` puts it. */
  unmole(cards: Court[], i: number, to = (owner: number) => this.restore(owner, AGENT)) {
    const { spy, bare } = cards[i];
    cards[i] = bare!;
    this.spies--;
    to(spy!);
  }
  /** `seat`'s Captives, by owner and piece: agents, and ships from Happy Hosts. */
  jailed(seat: number) {
    const ships = this.hosts[seat] ?? [];
    return Array.from({ length: this.E + 1 }, (_, owner) => [
      { owner, k: AGENT, n: this.players[seat].captives[owner] ?? 0 },
      { owner, k: SHIP, n: ships[owner] ?? 0 },
    ])
      .flat()
      .filter((x) => x.n);
  }
  jails(seat: number) {
    return super.jails(seat) || !!this.hosts[seat]?.some(Boolean);
  }
  /** `seat`'s Trophies, by owner and piece, with Banners and Bunkers. */
  taken(seat: number) {
    const out = this.players[seat].trophies.flatMap((row, owner) => row.map((n, k) => ({ owner, k, n })));
    out.push({ owner: this.herald ?? -1, k: BANNER, n: this.spoils[seat] ?? 0 });
    out.push({ owner: this.fate.indexOf("F18"), k: BUNKER, n: this.wrecks[seat] ?? 0 });
    this.cadres.forEach(({ by }, i) => by === seat && out.push({ owner: this.F, k: CADRE + i, n: 1 }));
    return out.filter((x) => x.n);
  }
  /** Adds `n` Banner, Bunker or Cadre Trophies `k` to `seat`'s. */
  hoist(seat: number, k: number, n: number) {
    if (k >= CADRE) return void (this.cadres[k - CADRE].by = n > 0 ? seat : null);
    const pile = k === BANNER ? this.spoils : this.wrecks;
    pile[seat] = (pile[seat] ?? 0) + n;
  }
  /** `seat` loses a Captive, which goes nowhere yet. */
  parole(seat: number, owner: number, k: number) {
    if (k === SHIP) this.hosts[seat][owner]--;
    else this.players[seat].captives[owner]--;
  }
  /** The different items `seat` could spend to Expand, in groups to spend one from: a resource of each type, a Captive of each player, and a Trophy of each piece of each owner. */
  items(seat: number): Of<"fee">[][] {
    const payable = this.tender(seat);
    const jailed = this.jailed(seat);
    return [
      ...RESOURCES.map((r) => payable.filter((x) => x.r === r).map(({ slot: k }): Of<"fee"> => ({ kind: "fee", what: "resource", owner: seat, k }))),
      ...Array.from({ length: this.E + 1 }, (_, o) => jailed.filter((x) => x.owner === o).map(({ owner, k }): Of<"fee"> => ({ kind: "fee", what: "captive", owner, k }))),
      ...this.taken(seat).map(({ owner, k }): Of<"fee">[] => [{ kind: "fee", what: "trophy", owner, k }]),
    ].filter((x) => x.length);
  }
  /** The Machine's turn before `turn`'s first action, if `turn` played one of the Machine's cards for its own actions and the Machine has one to take. */
  minds(turn: Turn, sure = false): Turn | null {
    if ((!sure && turn.ready) || !this.forged.length || turn.mode === "copy" || turn.mode === "event") return null;
    const seat = this.fate.indexOf("F30");
    if (seat === turn.seat || !this.played.findLast((x) => x.seat === turn.seat && x.up)?.card.machine) return null;
    const own: Turn = { seat, suit: turn.suit, pips: 0, mode: "lead", prelude: false, weapon: false, taxed: [], built: [], spent: [], preludes: 0, secured: [], fenced: 0, summoned: false };
    if (sure) return own;
    this.turn = own;
    const can = this.actions(seat, ACTIONS[turn.suit]).some(standard);
    this.turn = turn;
    return can ? own : null;
  }
  /** The Herald's Duty: Herald Guilds in a Court pile go under it, and a player who took one since the last decision resolves its "When taken". */
  tuck() {
    const duty = this.duty!;
    for (const pile of [this.courtDeck, this.courtDiscard]) for (let i = pile.length - 1; i >= 0; i--) if (HERALDS[pile[i].id]) duty.push(...pile.splice(i, 1));
    for (const id in HERALDS) {
      const seat = this.players.findIndex((p) => this.has(p, id));
      if (seat === (this.callings[id] ?? -1)) continue;
      this.callings[id] = seat;
      if (seat < 0) continue;
      if (id === "HE10" || id === "HE11") this.stack.push({ t: "heed", seat, card: id, done: [] });
      else this.gain(seat, HALLS_CARDS[id].suit!);
    }
  }
  /** Where the Monarch influences or the Warrior builds: Court cards, or a system for each Loyal starport yet to build. */
  calls(t: Extract<Task, { t: "heed" }>): number[] {
    if (t.card === "HE10") return this.court.flatMap(({ card }, i) => (!t.done.includes(i) && (card.kind === "council" ? this.session && !this.jammed : !this.courts.length || this.peer(t.seat, card)) ? [i] : []));
    const built = [...(this.turn?.built ?? []), ...(this.turn ? [] : t.done)];
    return this.fresh.flatMap((_, s) => (this.blocked[s] ? [] : Array<number>(Math.max(0, this.starports(s, t.seat) - built.filter((x) => x === s).length)).fill(s)));
  }
  /** One of `calls`. */
  answer(t: Extract<Task, { t: "heed" }>, at: number) {
    const p = this.players[t.seat];
    t.done = [...t.done, at];
    if (t.card === "HE10") {
      this.annex(t.seat, at);
      p.agents--;
      this.court[at].agents[t.seat]++;
      return;
    }
    this.turn?.built.push(at);
    this.log?.(`${t.seat} builds a ship at ${name(at)}`);
    this.place(t.seat, at, 1, (this.hostile(at, t.seat) && !p.lore.includes("L05")) || this.sits("KC29"));
  }
  /** Spies go home from cards that left a Rival's play area (`RULINGS.md`). */
  recall() {
    // a payment made partway through an action comes first
    for (let i = this.stack.length - 1; i >= 0; i--) {
      const t = this.stack[i];
      if (t.t !== "extort" || !t.paid) continue;
      this.stack.push(...this.stack.splice(i, 1));
      break;
    }
    if (this.spies) this.exfiltrate();
    if (this.duty) this.tuck();
    this.shun();
    // Arsenal Keepers' Weapons return to the supply once nobody holds the card: Weapons Outrage, Ransacking
    if (this.sympathy && !this.players.some((p) => this.has(p, "RA12"))) {
      this.expend("psionic", this.sympathy);
      this.sympathy = 0;
    }
    if (this.arsenal && !this.players.some((p) => this.has(p, "F1503"))) [this.supply.weapon, this.arsenal] = [this.supply.weapon + this.arsenal, 0];
  }
  /** Whether Court card `c` says to scrap it now: an Unstable card with its Golem out of play, or Against Hegemony with no Banners on the map. */
  moot(c: Court) {
    if (c.kind !== "vox" || !MOOT.has(c.id)) return false;
    if (c.id === "F1009" || c.id === "F1010") return !this.banners.length;
    const kind = UNSTABLE.findIndex((x) => x.id === c.id);
    return kind >= 0 && !this.golems.some((g) => g.kind === kind && (g.seat !== null || g.system !== null));
  }
  /** Buries and scraps the cards whose text sends them away from the player who has them, however they came. */
  shun() {
    for (let i = 0; i < this.court.length; i++) if (this.moot(this.court[i].card)) (this.scrapped.push(this.remove(i)), (i = -1));
    for (let i = 0; i < this.attachments.length; i++) if (this.moot(this.attachments[i].card)) this.scrapped.push(this.attachments.splice(i--, 1)[0].card);
    for (const p of this.players) {
      const { seat, guild, lore } = p;
      if (!this.regent[seat] && (guild.length || lore.length)) this.repent(seat);
      for (const id of lore) {
        // Refugees: "Scrap this if you have the Planet Hammer."
        if (id === "F1104") {
          const refugee = (c: Court) => REFUGEES[c.suit ?? ""] === c;
          this.scrapped.push(...p.guild.filter(refugee));
          p.guild = p.guild.filter((c) => !refugee(c));
        }
        // Oath of Peace: "Scrap this if you're not the Peacekeeper."
        else if (id === "F1502" && this.fate[seat] !== "F15") this.forget(id);
      }
    }
    // Warden's Levy: past its limit, ships return "at any time" (card FAQ), damaged ones first
    this.levy.forEach((k, vassal) => {
      const over = k - this.levies(this.fate.indexOf("F16"), vassal);
      if (over <= 0) return;
      this.levy[vassal] -= over;
      this.scarred[vassal] = Math.max(0, (this.scarred[vassal] ?? 0) - over);
      this.restore(vassal, SHIP, over);
    });
  }
  /** How many ships `lord` may levy from `vassal`: one for each Fief they share. */
  levies(lord: number, vassal: number) {
    return this.seats.filter((_, c) => this.lord(c) === lord && this.vassal(vassal, c)).length;
  }
  exfiltrate() {
    let held = 0;
    for (const { seat, guild } of this.players)
      guild.forEach((c, i) => {
        if (c.spy === seat) this.unmole(guild, i);
        else if (c.spy !== undefined) held++;
      });
    if (held === this.spies) return;
    for (const pile of [this.courtDeck, this.courtDiscard, this.scrapped, this.duty ?? []]) pile.forEach((c, i) => c.spy !== undefined && this.unmole(pile, i));
    for (const x of [...this.court, ...this.unions, ...this.attachments]) if (x.card.spy !== undefined) this.unmole([x.card], 0, (owner) => ((x.card = x.card.bare!), this.restore(owner, AGENT)));
  }
  /** `seat`'s Spies on `from`'s cards, or on everyone's. */
  moles(seat: number, from?: number) {
    return this.spies ? this.players.reduce((x, { seat: s, guild }) => x + ((from ?? s) === s ? guild.filter((c) => c.spy === seat).length : 0), 0) : 0;
  }
  /** Whether Secret War is in the Court. */
  warring() {
    return this.court.some(({ card }) => card.id === "SP05" || card.id === "SP06");
  }
  /** Where `seat` may infiltrate in their Prelude: a Rival's card with no Spy, of the suit they spend, or of any suit for free under Secret War. */
  infiltrable(seat: number, out: Choice[]) {
    const p = this.players[seat];
    if (!p.agents) return;
    const free = this.warring();
    const loyal = p.guild.flatMap((c) => LOYAL[c.id] ?? []);
    const stores = this.stores(seat);
    for (const { seat: from, guild } of this.players) {
      if (from === seat) continue;
      guild.forEach(({ suit, spy }, card) => {
        if (spy !== undefined) return;
        if (free) out.push({ kind: "infiltrate", from, card });
        else for (const slot of stores) if (this.loot(seat, slot) === suit || loyal.includes(suit!)) out.push({ kind: "infiltrate", from, card, slot });
        if (!free) p.slots.forEach((r, slot) => r && (r === suit || loyal.includes(suit!)) && !p.slots.some((x, i) => i < slot && x === r && RAID[i] === RAID[slot]) && out.push({ kind: "infiltrate", from, card, slot }));
      });
    }
  }
  /** Spies: `seat` just seized the initiative, and may expose a Rival. */
  exposes(seat: number) {
    if (this.spies && this.players[seat].guild.some((c) => c.spy !== undefined)) this.stack.push({ t: "expose", seat });
  }
  when(...args: Parameters<Game["when"]>) {
    super.when(...args);
    if (args[1] === "seize") this.exposes(args[0]);
  }
  /** `seat` rolls for each Spy on their cards, or each of `of`'s. */
  expose(seat: number, of?: number) {
    for (const o of of === undefined ? this.order() : [of]) {
      const n = this.players[seat].guild.filter((c) => c.spy === o).length;
      const hits = this.volley(n);
      if (n && this.visionary(seat)) this.stack.push({ t: "exposed", seat, of: o, hits, blanks: n - hits });
      else this.arrest(seat, o, hits);
    }
  }
  /** `seat` takes `of`'s Spies on their cards, `hits` of them as Trophies and the rest as Captives. */
  arrest(seat: number, of: number, hits: number) {
    const { guild } = this.players[seat];
    guild.forEach((c, i) => {
      if (c.spy !== of) return;
      const hit = hits-- > 0;
      this.log?.(`${seat} exposes a Spy of ${of} on ${c.id}: a ${hit ? "Trophy" : "Captive"}`);
      this.unmole(guild, i, () => (hit ? this.trophy(seat, of, AGENT) : this.imprison(seat, of)));
    });
  }
  /** The Spies' owners, or only `by`, steal the cards they're on, but Protected ones and those Sworn Guardians cover. `by` alone steals Sworn Guardians first. */
  heist(by?: number) {
    if (by !== undefined)
      for (const { seat, guild } of this.players) {
        const i = guild.findIndex((c) => c.id === "BC22" && c.spy === by && c.keys);
        if (i >= 0 && seat !== by) this.pinch(by, seat, i);
      }
    const safe = this.players.map(({ seat }) => this.guarded(seat));
    for (const { seat, guild } of this.players)
      for (let i = guild.length - 1; i >= 0; i--) {
        const { spy, keys, id } = guild[i];
        if (spy === undefined || spy === seat || (by ?? spy) !== spy || !keys || (safe[seat] && id !== "BC22")) continue;
        this.pinch(spy, seat, i);
      }
    this.recall();
  }
  /** A card with a Spy can't be discarded. */
  drop(seat: number, id: string) {
    if (this.spies && this.players[seat].guild.find((c) => c.id === id)!.spy !== undefined) return;
    super.drop(seat, id);
    if (id === "F302") this.unload();
  }
  /** Rule 9.3.2: the resources on a buried, discarded or scrapped Merchant League return to the supply. */
  unload() {
    for (const r of this.league.splice(0)) this.restock(r);
  }
  jobs(seat: number, a: Action, out: Choice[]) {
    super.jobs(seat, a, out);
    if (a === "secure" && this.has(this.players[seat], "SP07")) for (const q of this.players) if (q.seat !== seat && q.captives[seat] && q.agents) out.push({ kind: "use", card: "SP07", target: q.seat });
  }
  powers(t: Extract<Task, { t: "when" }>) {
    const { guild } = this.players[t.seat];
    const out = (super.powers(t) ?? [{ kind: "stop" }]).filter((c) => c.kind !== "use" || !guild.some((x) => x.id === c.card && x.spy !== undefined && x.text.includes("may discard this")));
    if (t.on === "declare" && !t.done.includes("SP08") && this.has(this.players[t.seat], "SP08") && this.courtDeck.some((c) => c.kind === "guild"))
      out.push({ kind: "use", card: "SP08" }, ...(this.stack.some((x) => x.t === "whisper") ? [{ kind: "use", card: "SP07" } as const] : []));
    return out.length > 1 ? out : null;
  }
  power(t: Extract<Task, { t: "when" }>, c: Choice) {
    if (c.kind === "use" && c.card === "SP07") {
      this.stack = this.stack.filter((x) => x.t !== "whisper");
      return this.inter(t.seat, "SP07");
    }
    if (c.kind !== "use" || c.card !== "SP08") return super.power(t, c);
    t.done = [...t.done, c.card];
    this.log?.(`${t.seat} uses ${c.card}`);
    const p = this.players[t.seat];
    const i = this.courtDeck.findLastIndex((x) => x.kind === "guild");
    const [card] = this.courtDeck.splice(i, 1);
    if (p.guild.some((x) => x.suit === card.suit)) this.inter(t.seat, "SP08");
    const insiders = this.has(p, "F116");
    p.guild.push(card);
    if (this.turn?.prelude && this.turn.seat === t.seat) this.turn.secured.push(card.id);
    this.log?.(`${t.seat} secures ${card.id}`);
    this.hired(t.seat, card, insiders);
  }
  declares(seat: number, a: Ambition, marker?: number) {
    if (this.halls && a === "tyrant" && this.has(this.players[seat], "SP07")) {
      // with Finder too, its player picks the order (rule 22.1.2)
      if (this.has(this.players[seat], "SP08")) this.stack.push({ t: "whisper", seat });
      else this.inter(seat, "SP07");
    }
    super.declares(seat, a, marker);
  }
  inter(seat: number, id: string) {
    super.inter(seat, id);
    this.recall();
  }
  /** Info Dealer: the sets of `from`'s spied cards, by index, that a Summit's caller may spend as Favors. */
  bribes(caller: number, from: number): number[][] {
    if (!this.spies || !this.has(this.players[caller], "SP11")) return [[]];
    return this.players[from].guild.reduce<number[][]>((sets, c, i) => (c.spy === caller ? [...sets, ...sets.map((x) => [...x, i])] : sets), [[]]);
  }
  /** Mob Captain's holder, if they have agents on Court card `i` that `by` is securing. */
  mob(by: number, i: number) {
    return this.halls ? this.players.find((p) => p.seat !== by && this.court[i].agents[p.seat] && this.has(p, "BO02"))?.seat : undefined;
  }
  secure(seat: number, i: number, as: "captives" | "trophies", instead?: number) {
    const boss = i >= 0 && instead === undefined ? this.mob(seat, i) : undefined;
    if (boss === undefined) return super.secure(seat, i, as, instead);
    this.stack.push({ t: "siege", by: seat, card: i, as, led: this.leads(seat, i) }, { t: "mob", seat: boss, by: seat, card: i, as });
  }
  /** The hits `k` skirmish dice roll. */
  volley(k: number) {
    let hits = 0;
    for (; k > 0; k--) hits += DICE.skirmish[this.die("skirmish")].hit;
    return hits;
  }
  /** Clashes: `seat` rolls a skirmish die plus 1 per agent on Court card `i`. Each Rival there, or only `of`, rolls 1 per agent. */
  clash(seat: number, i: number, of?: number) {
    const { card, agents } = this.court[i];
    this.log?.(`${seat} clashes at ${card.id}`);
    const hits = this.volley(1 + agents[seat]);
    const blows = agents.map(() => 0);
    for (const o of this.order()) if (o !== seat && agents[o] && (of ?? o) === o) blows[o] = this.volley(agents[o]);
    this.stack.push({ t: "surrender", seat, card: i, hits: blows }, { t: "mug", seat, card: i, hits, of });
    blows.forEach((k, o) => o !== seat && agents[o] && (of ?? o) === o && this.visionary(o) && this.stack.push({ t: "clashed", seat: o, hits: k, blanks: agents[o] - k }));
    if (this.visionary(seat)) this.stack.push({ t: "clashed", seat, hits, blanks: 1 + agents[seat] - hits });
  }
  /** `by` takes up to `k` of `owner`'s agents on Court card `i` as Trophies. */
  seizeAgents(by: number, owner: number, i: number, k: number) {
    const { card, agents } = this.court[i];
    k = Math.min(k, agents[owner]);
    if (!k) return;
    agents[owner] -= k;
    this.log?.(`${by} takes ${k} of ${owner}'s agents from ${card.id}`);
    for (; k > 0; k--) this.trophy(by, owner, AGENT);
  }
  /** Navy Reprisal: in systems `from` up to `to`, each Imperial ship hits 1 ship of each Outlaw, fresh ships first. */
  reprisal(from: number, to: number) {
    for (let s = from; s < to; s++)
      for (const seat of this.order()) {
        if (this.regent[seat]) continue;
        // as the Free States' hits, which take no Trophies: 14.4.1.1 gives the First Regent some only when the Empire defends
        this.batter(s, seat, this.ships(s, this.E), this.F);
      }
  }
  /** `by` lands up to `k` hits on `seat`'s ships in `s`, fresh first. A Flagship takes them once no other fresh ship is left: on its rightmost Armor, then its rightmost Upgrade. Returns the hits left over. */
  batter(s: number, seat: number, k: number, by: number) {
    const f = this.aboard(s, seat);
    for (; k > 0; k--) {
      const i = f ? f.armor.findLastIndex(Boolean) : -1;
      const slot = i >= 0 ? i : (f?.upgrades.findLastIndex(Boolean) ?? -1);
      if (this.loose(s, seat) > 0) this.hit(s, seat, "fresh", by);
      else if (slot >= 0) this.hit(s, seat, `flagship ${slot}`, by);
      else if (this.damaged[s][seat]) this.hit(s, seat, "damaged", by);
      else break;
    }
    return k;
  }
  /** The seats tied for the most Power, in turn order. */
  ahead(seats = this.order()) {
    const best = Math.max(...seats.map((s) => this.players[s].power));
    return seats.filter((s) => this.players[s].power === best);
  }

  /** Places a Free building in `s`'s first empty slot. */
  free(s: number, kind: "city" | "starport", by: number | null = null) {
    const i = this.buildings[s].indexOf(null);
    if (i < 0) return;
    this.buildings[s][i] = { owner: this.F, kind, damaged: false };
    if (kind === "city") this.freeCities--;
    else this.freeStarports--;
    if (kind === "city") this.freed(by);
  }
  /** A Free city was placed on the map, by player `by` or by nobody. */
  freed(by: number | null) {
    const radical = this.fate.indexOf("F26");
    if (radical >= 0) this.advance(radical, by === radical ? 4 : 2);
  }
  /** The Cadre on the map at `s`. */
  cadre(s: number) {
    return this.cadres.find((c) => c.at === s);
  }
  /** Whether Free pieces are at `s`. */
  freestate(s: number) {
    return !!this.cadre(s) || this.buildings[s].some((b) => b?.owner === this.F);
  }
  /** The dice Strike rolls against `def` at `s`: 1, and 1 for each of `seat`'s icons of the planet's type once Ceasefires' Weapon is paid. */
  strike(seat: number, s: number, def: number) {
    const r = TYPE[s]!;
    const spent = r === "weapon" && this.breaches(seat, s, [def]) && (!!this.discontent || !this.monopolizes(seat, r));
    return Math.min(6, 1 - +spent + this.owned(seat, r) + this.players[seat].guild.filter((c) => c.suit === r).length);
  }
  /** Whether the Radical's card `id` is where it's tucked, and can attach to a Council with no attached card. */
  tuckedAway(id: "RA05" | "RA20") {
    const out = [this.courtDeck, this.courtDiscard, this.scrapped, this.court.map((c) => c.card), this.attachments.map((x) => x.card)].some((pile) => pile.some((c) => c.id === id));
    return !out && !this.attachments.some((x) => x.under.kind === "council");
  }
  /** Attaches the Radical's card `id` to the Imperial Council. */
  rise(id: "RA05" | "RA20") {
    const council = this.court.find((c) => c.card.kind === "council");
    if (!council) return;
    this.attachments.push({ under: council.card, card: HALLS_CARDS[id] });
    this.issued++;
    this.log?.(`${id} attaches to the Imperial Council`);
  }
  /** Who has Solidarity. */
  comrade() {
    return this.players.findIndex((_, seat) => this.knows(seat, "RA04"));
  }
  /** Freestate Congress: what each Free city at a Cadre can take from Growing Discontent. */
  congress() {
    const left = this.discontent?.slice() ?? [];
    return this.cadres.flatMap((c, i): Resource[] => {
      if (c.at === null) return [];
      return this.buildings[c.at].flatMap((b) => {
        const k = b?.owner === this.F && b.kind === "city" ? left.indexOf(RESOURCES[i]) : -1;
        return k < 0 ? [] : left.splice(k, 1);
      });
    });
  }
  /** The ambition boxes that can hold a resource of type `r`. */
  holders(r: Resource): Ambition[] {
    return [...new Set<Ambition>([box(r), "warlord", "tyrant"])];
  }
  /** Places a resource on `a`'s box, which competes with one more. */
  pledge(a: Ambition, r: Resource) {
    this.pledges[AMBITIONS.indexOf(a)].push(r);
    this.neutral![a]++;
    this.log?.(`${r} goes on the ${a} box`);
  }
  /** The resources on `a`'s box, a 2-player game's own included. */
  pledged(a: Ambition): Resource[] {
    return [...(this.pledges[AMBITIONS.indexOf(a)] ?? []), ...this.boxed.filter((r) => box(r) === a)];
  }
  /** Returns a resource from `a`'s box to the supply. */
  unpledge(a: Ambition, r: Resource) {
    const pile = this.pledges[AMBITIONS.indexOf(a)];
    const i = pile.indexOf(r);
    if (i >= 0) pile.splice(i, 1);
    else this.boxed.splice(this.boxed.indexOf(r), 1);
    this.restock(r);
    this.neutral![a]--;
  }
  sits(id: string) {
    return super.sits(id) || (id === "KC28" ? super.sits("RA07") : id === "KC29" && super.sits("RA08"));
  }
  /** Rolls the event die by the Twisted Passage. Ships leave the Passage for the planets with its symbol. */
  twirl() {
    this.twist = 1 + Math.floor(this.rng() * 3);
    this.adj = this.adj.slice();
    this.adj[TWISTED] = [0, 1, 2, 3, 4, 5].map((c) => c * 4 + this.twist).filter((s) => !this.blocked[s]);
  }
  /** Places a Passage token on `gate`. Its ships, Blight, Flagships and Golems go to the Twisted Passage, and its buildings to their supplies. */
  breach(gate: number) {
    this.passages.push(gate);
    for (let o = 0; o < this.fresh[gate].length; o++) {
      this.fresh[TWISTED][o] += this.fresh[gate][o];
      this.damaged[TWISTED][o] += this.damaged[gate][o];
      this.fresh[gate][o] = this.damaged[gate][o] = 0;
    }
    for (const f of this.flagship) if (f?.system === gate) f.system = TWISTED;
    for (const g of this.golems) if (g.system === gate) g.system = TWISTED;
    for (const tokens of ["witnesses", "pilgrims", "banners", "tattered", "bunkers"] as const) this[tokens] = this[tokens].map((s) => (s === gate ? TWISTED : s));
    for (const b of this.buildings[gate]) if (b) this.restore(b.owner, PIECE[b.kind]);
    this.buildings[gate] = [];
    if (this.seats[cluster(gate)]?.[0] === gate) this.unseat(cluster(gate));
    this.blocked = this.blocked.slice();
    this.blocked[gate] = true;
    this.adj = this.adj.map((a, s) => (s === gate ? [] : a.includes(gate) ? [...a.filter((x) => x !== gate && x !== TWISTED), TWISTED] : a));
  }
  /** A gate with a Passage token sends its pieces to the Twisted Passage. */
  spot(s: number) {
    return this.passages.includes(s) ? TWISTED : super.spot(s);
  }
  /** Adds `n` of `owner`'s ships to `seat`'s Captives. */
  impound(seat: number, owner: number, n = 1) {
    const row = (this.hosts[seat] ??= Array(this.E + 1).fill(0));
    row[owner] += n;
  }
  /** `seat` keeps `n` of `owner`'s agents or ships as Captives when the rest return, which captures no one. */
  retain(seat: number, owner: number, n = 1, k = AGENT) {
    this.restore(owner, k, -n);
    if (k === SHIP) this.impound(seat, owner, n);
    else this.players[seat].captives[owner] += n;
  }
  /** Scraps one of `of`'s agents or ships from `seat`'s Captives. */
  devour(seat: number, of: number, k = AGENT) {
    this.parole(seat, of, k);
    const pile = k === SHIP ? this.scuttled : this.eaten;
    pile[of] = (pile[of] ?? 0) + 1;
  }
  /** Moves a Trophy or Captive from `from` to `to`. One Loyal to `to` returns to their supply. */
  hand(from: number, to: number, what: "trophy" | "captive", owner: number, k: number) {
    const [p, q] = [this.players[from], this.players[to]];
    if (what === "captive") {
      this.parole(from, owner, k);
      if (owner === to) this.restore(to, k);
      else if (k === SHIP) this.impound(to, owner);
      else q.captives[owner]++;
      return;
    }
    if (k >= BANNER) {
      this.hoist(from, k, -1);
      // Oath of Peace
      if (owner !== to && !this.knows(to, "F1502")) this.hoist(to, k, 1);
      return;
    }
    p.trophies[owner][k]--;
    if (owner === to) this.discharge(to, k);
    else this.mount(to, owner, k);
  }
  /** Blight Society and Blight Fury: `seat` moves and repairs the Blight in `s` when they control it. */
  tends(seat: number, s: number) {
    return (this.knows(seat, "F2102") || this.knows(seat, "F1304")) && this.controls(s, seat);
  }
  /** The Gate Wraith in Act III, or -1. */
  wraith() {
    return this.fresh.length > SYSTEMS ? this.fate.indexOf("F22") : -1;
  }
  /** Returns `owner`'s destroyed ships to their supply, or to The Dead Live. */
  perish(owner: number, count: number) {
    if (this.fresh.length > SYSTEMS) this.dead[owner] = (this.dead[owner] ?? 0) + count;
    else this.restore(owner, SHIP, count);
  }
  /** Returns a piece of `owner`'s to its supply. */
  restore(owner: number, k: number, count = 1) {
    const p = this.players[owner];
    if (owner === this.E) this.imperial += count;
    else if (owner === this.B) this.blight += count;
    else if (owner === this.F) {
      if (k === CITY) this.freeCities += count;
      else this.freeStarports += count;
    } else if (k === SHIP) p.ships += count;
    else if (k === AGENT) p.agents += count;
    else if (k === STARPORT) p.starports += count;
    else this.rehome(owner, count);
  }
  /** War's Imperial Action: a Weapon from the supply, or from the Trust once it's empty. */
  arm(seat: number) {
    if (this.supply.weapon) return this.gain(seat, "weapon");
    const i = this.trust.indexOf("weapon");
    if (i < 0) return;
    this.trust.splice(i, 1);
    this.hold(seat, "weapon");
  }
  /** Returns `n` of `owner`'s pieces from Trophies. Destroyed ships go to The Dead Live while it's out. */
  discharge(owner: number, k: number, n = 1) {
    if (k === SHIP && owner !== this.B) this.perish(owner, n);
    else this.restore(owner, k, n);
  }
  relinquish(seat: number, owner: number, k: number) {
    if (k >= BANNER) this.hoist(seat, k, -1);
    else super.relinquish(seat, owner, k);
  }
  mount(seat: number, owner: number, k: number, n = 1) {
    // Oath of Peace
    if (owner !== this.B && this.knows(seat, "F1502")) return this.discharge(owner, k, n);
    super.mount(seat, owner, k, n);
  }
  /** Whoever controls a system controls the cities on a Flagship there (the designer on GitHub, LederCards/cards#162). */
  urban(s: number) {
    return super.urban(s) || this.flagship.some((f) => f?.system === s && [...f.upgrades, ...f.armor].some((x) => x?.kind === "city"));
  }
  /** The Court cards agents can be placed on: all but a Decided Council. */
  postable() {
    return this.court.flatMap(({ card }, i) => (card.kind === "council" && !this.session ? [] : [i]));
  }
  /** Whether Well of Empathy returns a Trophy `by` takes now: defending, or with Campaign Kit One any time but attacking. */
  wells(by: number) {
    return this.knows(by, "F1403") && (this.kit ? this.battle?.attacker !== by : this.battle?.defender === by);
  }
  /** `by` destroyed a piece of `owner`'s, or takes one from a Rival's Trophies. The First Regent takes what the Empire destroys. Blight and the Free States take nothing. */
  trophy(by: number, owner: number, k: number) {
    // Blight Hunger
    if (by === this.B && this.blighting && this.players.some((_, seat) => this.knows(seat, "F1313"))) {
      (this.hunger[owner] ??= [0, 0, 0, 0])[k]++;
      return;
    }
    // a Regent attacker's too (the designer on GitHub, LederCards/cards#106)
    if (by === this.E) by = this.first ?? by;
    if (by >= this.n || by === owner) return this.discharge(owner, k);
    // Well of Empathy
    if (this.wells(by)) {
      this.discharge(owner, k);
      return this.gain(by, "psionic");
    }
    this.mount(by, owner, k);
    this.admiral(by, owner, 1);
  }
  /** Blight Society: damaging or destroying Blight scraps an agent from the supply, once an action. */
  cull(by: number) {
    if (this.culled || !this.knows(by, "F2102") || !this.players[by].agents) return;
    this.culled = true;
    this.players[by].agents--;
    this.eaten[by] = (this.eaten[by] ?? 0) + 1;
  }
  /** The Admiral: `k` Trophies of `owner`'s that `by` took in battle. */
  admiral(by: number, owner: number, k: number) {
    if (this.fate[by] !== "F7" || !this.regent[by] || !this.battle) return;
    if (this.era === 1 ? this.battle.imperial && this.battle.attacker === by : owner < this.n && !this.regent[owner]) this.advance(by, this.era * k, this.era);
  }
  /** `by` takes `owner`'s destroyed Banner, Bunker or Cadre as Trophy `k`, through Oath of Peace and Well of Empathy like trophy(). */
  prize(by: number, owner: number, k: number) {
    if (by === this.E) by = this.first ?? by;
    if (by >= this.n) return;
    // Oath of Peace
    if (this.knows(by, "F1502")) return;
    // Well of Empathy
    if (this.wells(by)) return this.gain(by, "psionic");
    this.hoist(by, k, 1);
    this.admiral(by, owner, 1);
  }
  /** `by` destroyed `owner`'s Bunker, and scraps one of their Captives. */
  unbar(by: number, owner: number) {
    const held = this.jailed(owner);
    if (held.length === 1) this.devour(owner, held[0].owner, held[0].k);
    else if (held.length) this.stack.push({ t: "eat", seat: by, owner });
  }
  hit(s: number, owner: number, target: Target, by: number, self?: true, slot?: number) {
    // Warden's Levy: its ships take an attacking Warden's hits first, fresh ones first, and destroyed ones return to their Vassal
    if (this.battle?.attacker === owner && owner < this.n && this.knows(owner, "F1612")) {
      const fresh = this.levy.findIndex((k, o) => (k ?? 0) > (this.scarred[o] ?? 0));
      const levied = fresh >= 0 ? fresh : this.levy.findIndex(Boolean);
      if (fresh >= 0) return void (this.scarred[fresh] = (this.scarred[fresh] ?? 0) + 1);
      if (levied >= 0) {
        this.levy[levied]--;
        this.scarred[levied]--;
        this.perish(levied, 1);
        return;
      }
    }
    const escort = this.battle?.attacker === owner ? this.battle.escort : undefined;
    if (escort && target === "imperial") [escort[0], escort[1]] = [escort[0] - 1, escort[1] + 1];
    if (escort && target === "damaged imperial") escort[1]--;
    if (target === "imperial" || target === "damaged imperial") [owner, target] = [this.E, target === "imperial" ? "fresh" : "damaged"];
    if (target === "judged" || target === "damaged judged") [owner, target] = [this.judge(owner), target === "judged" ? "fresh" : "damaged"];
    if (target.startsWith("judged flagship")) [owner, target] = [this.judge(owner), target.slice(7) as Target];
    this.log?.(`${by} hits ${owner}'s ${target} at ${name(s)}`);
    // Cadres Provoke no Outrage, and the Radical's cards don't affect them
    const struck = !!this.battle?.cadre && this.battle.attacker === by;
    if (!struck && !self) this.harm(s, owner, by);
    if (target === "cadre") {
      const c = this.cadre(s)!;
      if (++c.worn < 4) return;
      [c.at, c.worn] = [null, 0];
      return this.prize(by, owner, CADRE + this.cadres.indexOf(c));
    }
    if (owner === this.B && by < this.n && !struck) this.cull(by);
    if (target === "banner") {
      const i = this.tattered.indexOf(s);
      if (i < 0) return void this.tattered.push(s);
      this.tattered.splice(i, 1);
      this.banners.splice(this.banners.indexOf(s), 1);
      // 14.4.1.1's Trophies for the First Regent are an Outlaw's attacking pieces, never a Banner
      if (by < this.n) this.prize(by, owner, BANNER);
      return;
    }
    if (target === "bunker") {
      // Tough: 2 hits damage a Bunker and 2 more destroy it, and its destroyer scraps a Captive the Survivalist has
      const i = this.bunkers.indexOf(s);
      if (++this.worn[i] < 4) return;
      this.bunkers.splice(i, 1);
      this.worn.splice(i, 1);
      this.prize(by, owner, BUNKER);
      return this.unbar(by, owner);
    }
    if (target.startsWith("flagship")) {
      // Armor before its Upgrade. A city here Provokes no Outrage.
      const f = this.flagship[owner]!;
      const i = +target.slice(9);
      const row = f.armor[i] ? f.armor : f.upgrades;
      const piece = row[i]!;
      if (!piece.damaged) piece.damaged = true;
      else {
        row[i] = null;
        this.trophy(by, owner, PIECE[piece.kind]);
        if (piece.kind === "city") this.apostatize(by, owner);
      }
      return;
    }
    if (target === "fresh") {
      this.fresh[s][owner]--;
      this.damaged[s][owner]++;
      return;
    }
    if (target === "damaged") {
      this.damaged[s][owner]--;
      // the Radical's Act I
      const radical = this.battle?.rolled && this.battle.attacker === by && owner !== by ? this.fate.indexOf("F26") : -1;
      if (radical >= 0 && struck) this.advance(radical, owner < this.n && owner !== radical ? 2 : 0);
      else if (radical === by && (owner === this.E || this.regent[owner])) this.advance(radical, 1);
      return this.trophy(by, owner, SHIP);
    }
    const kind = target.endsWith("city") ? "city" : "starport";
    const damaged = target.startsWith("damaged");
    const i = slot ?? this.buildings[s].findIndex((b) => b?.owner === owner && b.kind === kind && b.damaged === damaged);
    if (!damaged) {
      this.buildings[s][i]!.damaged = true;
      return;
    }
    this.raze(s, i);
    this.trophy(by, owner, PIECE[kind]);
    if (kind !== "city" || by >= this.n) return;
    this.apostatize(by, owner);
    if (struck) return;
    // Feudal Law: a Vassal destroys a Rival Vassal's city in the Fief
    if (this.vassal(by, cluster(s)) && this.vassal(owner, cluster(s))) return;
    const types = TYPE[s] ? [TYPE[s]] : this.gateTypes(s);
    if (this.battle) {
      if (this.cadre(s)) (this.battle.beside ??= [])[this.battle.razed.length] = true;
      this.battle.razed.push(types);
    } else this.fall(by, types, owner);
  }
  /** Breaking the Faith: `by` destroyed a city of `owner`'s. */
  apostatize(by: number, owner: number) {
    if (this.laws.includes("F831") && by < this.n && by !== owner && this.fate[owner] === "F8") this.stack.push({ t: "apostasy", seat: by });
  }
  /** Places up to `k` Blight in `s`. An empty supply takes it from the player with the most Blight Trophies. */
  infest(s: number, k: number, damaged: boolean) {
    if (this.passages.includes(s)) s = TWISTED;
    for (; k > 0; k--) {
      if (this.blight) this.blight--;
      else {
        const most = this.order().reduce((a, b) => (this.players[b].trophies[this.B][SHIP] > this.players[a].trophies[this.B][SHIP] ? b : a));
        if (!this.players[most].trophies[this.B][SHIP]) return;
        this.players[most].trophies[this.B][SHIP]--;
      }
      if (damaged) this.damaged[s][this.B]++;
      else this.fresh[s][this.B]++;
    }
  }
  /** Advances `seat`'s objective marker `k` spaces, for an objective of Act `act`. */
  // `part` names the objective's line for `scripts/funnel.ts`, where one method advances two
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  advance(seat: number, k: number, act = 1, part?: string) {
    if (act !== this.era || k <= 0 || !this.objective[seat]) return;
    this.objective[seat] = Math.max(0, this.objective[seat] - k);
    this.log?.(`${seat} advances ${k}, to ${this.objective[seat]}`);
  }
  /** Flips the Imperial Council to In Session. If it's tucked under a card, it returns to the Court unresolved. */
  convene() {
    this.session = true;
    if (this.tucked === null) return;
    this.tucked = null;
    this.court.unshift(this.seated(COUNCIL));
    // a space waiting for its refill moves along
    this.stack = this.stack.map((t) => (t.t === "refill" ? { ...t, i: t.i + 1 } : t));
    this.returned = !!this.lead;
  }
  /** `seat` flips their title to Outlaw. A First Regent hands the tile to the Regent with the most Power. */
  outlaw(seat: number) {
    this.regent[seat] = false;
    this.probate[seat] = this.senior[seat] = this.rebels[seat] = false;
    this.log?.(`${seat} becomes an Outlaw`);
    const p = this.players[seat];
    this.repent(seat);
    if (this.first !== seat) return;
    const regents = this.order().filter((s) => this.regent[s] && !this.bound(s));
    if (regents.length) {
      this.reign(this.ahead(regents)[0]);
      return;
    }
    p.power -= this.trust.length;
    for (const r of this.trust) this.restock(r);
    this.trust = [];
    this.first = null;
  }
  /** An Outlaw buries the cards that say so. */
  repent(seat: number) {
    const p = this.players[seat];
    if (this.regent[seat]) return;
    if (p.lore.includes("F102")) {
      p.lore = p.lore.filter((x) => x !== "F102");
      this.bury(AUTHORITY);
    }
    // Campaign Kit One's Rogue Admirals don't say so
    const buried = (c: Court) => BURIED.includes(c.id) && !(this.kit && ROGUES.includes(c.id));
    if (!p.guild.some(buried)) return;
    const cards = p.guild.filter(buried);
    p.guild = p.guild.filter((c) => !cards.includes(c));
    this.bury(...cards);
  }
  /** Clears `seat`'s Outrage of type `r`, or all of it. The agents on those Outrage slots go home, and placeholders go first. */
  calm(seat: number, r?: Resource) {
    const p = this.players[seat];
    let cleared = p.outrage.filter((x) => !r || x === r).length;
    // a Partisan's agent goes back to the Partisan
    this.sown = this.sown.filter((x) => {
      if (x.on !== seat || (r && x.r !== r)) return true;
      this.restore(x.seat, AGENT);
      cleared--;
      return false;
    });
    const placeholders = Math.min(cleared, p.owed);
    p.owed -= placeholders;
    this.owing -= placeholders;
    p.agents += cleared - placeholders;
    p.outrage = r ? p.outrage.filter((x) => x !== r) : [];
  }
  /** Partisan Seizing: "Scrap this and clear all your Outrage if you're not the Partisan." */
  forsake(seat: number) {
    const p = this.players[seat];
    if (!p.lore.includes("F603")) return;
    p.lore = p.lore.filter((x) => x !== "F603");
    this.issued--;
    this.calm(seat);
  }
  /** Buildings of a kind `seat` has built, on the map and on their Flagship board. */
  built(seat: number, kind: "city" | "starport") {
    let k = 0;
    for (const at of this.buildings) for (const b of at) if (b?.owner === seat && b.kind === kind) k++;
    const f = this.flagship[seat];
    if (f) for (const x of [...f.upgrades, ...f.armor]) if (x?.kind === kind) k++;
    return k;
  }
  /** Imperial Quorum: the Regent with the most of a kind of building built, or null on a tie. */
  most(kind: "city" | "starport") {
    const tied = this.tops(kind);
    return tied.length === 1 ? tied[0] : null;
  }
  /** The Regents tied for the most `kind` built. */
  tops(kind: "city" | "starport") {
    const regents = this.order().filter((s) => this.regent[s]);
    const k = regents.map((s) => this.built(s, kind));
    const top = Math.max(...k);
    return regents.filter((_, i) => k[i] === top);
  }
  /** Hunter Squads */
  rerolls(seat: number) {
    const p = this.players[seat];
    const def = this.battle!.defender;
    return this.has(p, "F107") && def < this.n && !this.regent[def] ? this.weapons(p) : 0;
  }
  /** Collect Demand: the First Regent takes from each Regent, and from themself unless the Policy is War. */
  demands(seat: number) {
    this.tithes = [];
    // Govern with Authority: and from each Outlaw with a Loyal city or their Flagship in a system the Empire controls
    const subject = (s: number) => this.laws.includes("F124") && this.fresh.some((row, x) => row[this.E] && (this.aboard(x, s) || this.buildings[x].some((b) => b?.owner === s && b.kind === "city")));
    return this.order()
      .filter((s) => (this.regent[s] && (s !== seat || this.govern[0] !== "war")) || (!this.regent[s] && subject(s)))
      .map((s): Task => ({ t: "demand", seat, from: s }));
  }
  /** Command Chaos and Plot to Kidnap: card `id` in the Court row, as a Court card or an attached card, attaches to `to`. */
  kidnap(to: Court, id: string) {
    const j = this.court.findIndex((c) => c.card.id === id);
    const k = this.attachments.findIndex((x) => x.card.id === id && x.under !== to);
    const card = j >= 0 ? this.remove(j) : k >= 0 ? this.attachments.splice(k, 1)[0].card : null;
    if (card) this.attachments.push({ under: to, card });
  }
  /** Removes Court card `i` without anyone securing it: its agents go home, or onto its attached card as that slides down, and the Court refills. */
  remove(i: number) {
    const [{ card, agents }] = this.court.splice(i, 1);
    const slides = this.attachments.some((x) => x.under === card);
    if (!slides) this.disperse(agents);
    this.refill(i);
    if (slides) this.court[i].agents = agents;
    return card;
  }
  /** Campaign Kit One's Guild Conspiracy: Court slot `i` refills with the discard pile's topmost Guild card, and `card` is buried in a shuffled Court deck. */
  conspire(i: number, card: Court) {
    const k = this.courtDiscard.findLastIndex((c) => c.kind === "guild");
    if (k >= 0) this.court.splice(i, 0, this.seated(this.courtDiscard.splice(k, 1)[0]));
    else this.refill(i);
    this.shuffleIn(card);
  }
  /** Rolls the event and number dice, which the player with initiative may reroll with Empath's Vision (16.2.1.2, 18.3), or whoever else rolls. */
  cast(by = this.initiative) {
    this.dice();
    if (this.visionary(by)) this.stack.push({ t: "omen", seat: by });
  }
  /** Rolls the event and number dice, or one of them. */
  dice(event = true, number = true) {
    let { symbol, edict, cluster: k } = this.rolled;
    if (event) {
      const f = Math.floor(this.rng() * 6);
      [symbol, edict] = [1 + (f % 3), f >= 3];
    }
    if (number) k = Math.floor(this.rng() * 6);
    this.rolled = { symbol, edict, cluster: k };
    this.log?.(`rolls ${["arrow", "moon", "hex"][symbol - 1]}${edict ? " edict" : " crisis"} and ${k + 1}`);
  }

  actions(seat: number, allowed: readonly Action[], any = false, out: Choice[] = []): Choice[] {
    const p = this.players[seat];
    const turn = this.turn!;
    const reg = this.regent[seat];
    const flag = this.flagship[seat];
    // Guild Overseers
    const overseen = this.has(p, "F403") && !this.placing(seat);
    for (const a of allowed) {
      if (any && out.length) return out;
      const start = out.length;
      if (a === "battle") {
        // Clashes
        if (this.halls && this.laws.includes("BO03")) this.court.forEach(({ agents }, card) => agents[seat] && agents.some((k, o) => k && o !== seat) && out.push({ kind: "clash", card }));
        // Planet Hammer's Break World
        if (this.knows(seat, "F1104") && this.hammer !== null && !this.prepared && this.breakable(seat, this.hammer)) out.push({ kind: "breakWorld" });
        // Freedom Fighters' Incite Revolt
        if (this.has(p, "F227"))
          for (let s = 0; s < SYSTEMS; s++)
            if (this.buildings[s].some((b) => b?.owner === this.F && b.kind === "city" && !b.damaged) && this.revolted(seat, s).length && this.mayHarm(seat, s, this.revolted(seat, s)))
              out.push({ kind: "revolt", system: s });
        this.battles(seat, out, true);
        super.actions(seat, [a], false, []).forEach((c) => c.kind !== "battle" && c.kind !== "abduct" && c.kind !== "rifles" && out.push(c));
        // Galactic Rifles: a battle's defenders, under the Truce Law, the Twisted Passage, the Armistice, Feast Day and Ceasefires
        if (p.lore.includes("L02")) {
          for (let s = 0; s < this.fresh.length; s++)
            if (this.fresh[s][seat] && s !== TWISTED) for (const target of this.adj[s]) if (target !== TWISTED) for (const defender of this.targets(seat, target)) this.fires(seat, s, target, defender, out);
        }
        // Court Enforcers' Abduct counts every Weapon the player has
        if (this.has(p, "BC14")) {
          const weapons = this.weapons(p);
          this.court.forEach(({ agents }, card) => {
            const rivals = agents.reduce((x, k, o) => x + (o === seat ? 0 : k), 0);
            if (rivals && rivals < weapons) out.push({ kind: "abduct", card });
          });
        }
        if (overseen) keep(out, start, (c) => !GUILD_ACTIONS.includes(c.kind));
        continue;
      }
      super.actions(seat, [a], false, out);
      if (a === "move" && p.lore.includes("L18")) keep(out, start, (c) => c.kind !== "martyr" || c.owner === undefined || this.targets(seat, c.system).includes(c.owner));
      if (a === "tax") {
        const lawful = (c: Choice) => {
          if (c.kind !== "tax") return true;
          const o = this.buildings[c.system][c.slot]!.owner;
          if (o === seat && this.ire(seat, c.system)) return false;
          // the Truce Law, which Imperial Authority ignores
          if (this.knows(seat, "F102") && this.fresh[c.system][this.E]) return true;
          return !(reg && o !== seat && o < this.n && this.regent[o] && this.truced(c.system) && !this.ignores(seat, "truce"));
        };
        keep(out, start, lawful);
        // Imperial Authority
        if (this.knows(seat, "F102"))
          for (let s = 0; s < this.fresh.length; s++)
            if (this.fresh[s][this.E])
              this.buildings[s].forEach((b, slot) => {
                if (b?.kind !== "city" || this.tapped(seat, s, slot)) return;
                if (out.some((c, i) => i >= start && c.kind === "tax" && c.system === s && c.slot === slot)) return;
                if (TYPE[s] || !this.gateTypes(s).length) out.push({ kind: "tax", system: s, slot });
                else for (const as of this.gateTypes(s)) out.push({ kind: "tax", system: s, slot, as });
              });
        // Commonwealth Membership
        if (this.members[seat])
          for (let s = 0; s < SYSTEMS; s++)
            if (TYPE[s] && !this.fresh[s][this.E])
              this.buildings[s].forEach((b, slot) => {
                if (b?.kind !== "city" || b.owner !== this.F || this.tapped(seat, s, slot)) return;
                if (!out.some((c, i) => i >= start && c.kind === "tax" && c.system === s && c.slot === slot)) out.push({ kind: "tax", system: s, slot });
              });
        // Warden's Levy: a ship from a Vassal's supply for each Fief where the Warden is their Lord
        if (this.knows(seat, "F1612"))
          this.players.forEach((q, vassal) => {
            if (q.ships && (this.levy[vassal] ?? 0) < this.levies(seat, vassal)) out.push({ kind: "levy", vassal });
          });
        // Blight Reapers' Harvest
        if (this.has(p, "F1306"))
          for (let s = 0; s < this.fresh.length; s++)
            if (this.damaged[s][this.B] && this.controls(s, seat)) {
              // with an empty supply, it gains nothing
              const types = TYPE[s] ? [TYPE[s]!] : RESOURCES.filter((as) => this.supply[as]);
              for (const as of types.length ? types : [RESOURCES[0]]) out.push({ kind: "harvest", system: s, as });
            }
        // Pirate Smugglers
        if (this.has(p, "F1205"))
          for (let s = 0; s < this.fresh.length; s++)
            if (this.ships(s, seat))
              this.buildings[s].forEach((b, slot) => {
                if (b?.kind !== "city" || b.owner === seat || b.owner >= this.n || this.tapped(seat, s, slot)) return;
                if (out.some((c, i) => i >= start && c.kind === "tax" && c.system === s && c.slot === slot)) return;
                if (TYPE[s] || !this.gateTypes(s).length) out.push({ kind: "tax", system: s, slot });
                else for (const as of this.gateTypes(s)) out.push({ kind: "tax", system: s, slot, as });
              });
        // Song of the Banner's Call Spirits
        if (this.knows(seat, "F1004") && !this.spirited) for (const s of this.banners) if (this.stocked(TYPE[s]!)) out.push({ kind: "spirits", system: s });
        // Control Array
        const every = (gate: number) => {
          for (let s = gate; s < gate + 4; s++)
            this.buildings[s].forEach((b, slot) => {
              if (b?.kind !== "city" || this.tapped(seat, s, slot)) return;
              if (out.some((c, i) => i >= start && c.kind === "tax" && c.system === s && c.slot === slot)) return;
              if (TYPE[s] || !this.gateTypes(s).length) out.push({ kind: "tax", system: s, slot });
              else for (const as of this.gateTypes(s)) out.push({ kind: "tax", system: s, slot, as });
            });
        };
        for (const f of [flag, this.judge(seat) >= 0 ? this.flagship[this.judge(seat)] : null]) if (f?.upgrades[CONTROL] && isGate(f.system) && f.system < SYSTEMS) every(f.system);
        // a Lord taxes any city in their Fief
        this.seats.forEach((x, c) => x && this.lord(c) === seat && every(4 * c));
        // Claims of Nobility
        if (this.knows(seat, "F1602")) out.push(...this.fiefs(seat));
        keep(out, start, lawful);
        // Closed & Open Economy
        const magnate = this.magnate();
        if (magnate >= 0) keep(out, start, (c) => c.kind !== "tax" || !this.closed(seat, c.system, c.as ?? TYPE[c.system]));
        if (magnate >= 0 && !this.regent[magnate] && turn.taxed.length) {
          // Open: Loyal cities tax again, and the Magnate's Rival and Free cities too
          const taxed = turn.taxed;
          turn.taxed = [];
          const again = this.actions(seat, ["tax"]).filter((c) => c.kind === "tax" && taxed.includes(`${c.system}.${c.slot}`) && (seat === magnate || this.buildings[c.system][c.slot]!.owner === seat));
          turn.taxed = taxed;
          out.push(...again);
        }
      }
      // Pilgrims' Use the Portal
      if (a === "move" && this.era === 3 && this.fate[seat] === "F9" && this.opened && this.controls(this.portal!, seat)) out.push({ kind: "deliver" });
      // Building Bunkers: 1 a planet, for an agent scrapped from the supply, and it captures an agent from a Rival's supply
      if (a === "build" && p.agents && this.era === 3 && this.fate[seat] === "F18" && this.bunkers.length + this.wrecks.reduce((x, k) => x + (k ?? 0), 0) < 9) {
        const rivals = this.players.flatMap((q, o) => (o !== seat && q.agents ? [o] : []));
        for (let s = 0; s < SYSTEMS; s++) if (TYPE[s] && !this.bunkers.includes(s) && this.present(s, seat)) for (const rival of rivals.length ? rivals : [null]) out.push({ kind: "bunker", system: s, rival });
      }
      // Machine Age's Expand the Machine Mind
      if (a === "build" && this.mind && this.forged.length < MACHINES.length && this.knows(seat, "MA03") && this.items(seat).length > this.mind.length)
        for (const card of p.hand) if (!card.event) out.push({ kind: "expand", card });
      // Solidarity's Rally
      if (a === "influence" && this.cadres.length && this.knows(seat, "RA04"))
        for (let s = 0; s < SYSTEMS; s++) {
          const c = TYPE[s] && this.cadres[RESOURCES.indexOf(TYPE[s]!)];
          if (c && c.by === null && !(c.at === s && c.worn >= 2)) out.push({ kind: "rally", system: s });
        }
      // Spore Guides' Seed
      if (a === "build" && this.has(p, "F2103")) out.push({ kind: "seed" });
      // Arms Interest's Assemble
      if (a === "build" && this.supply.weapon && p.guild.some((x) => ARMS.includes(x.id))) out.push({ kind: "assemble" });
      // Mind Managers
      if (a === "influence" && this.has(p, "F1006"))
        this.players.forEach((_, rival) => {
          if ((p.captives[rival] || this.hosts[seat]?.[rival]) && this.players[rival].hand.length) out.push({ kind: "manipulate", rival });
        });
      // Happy Hosts
      if (a === "secure" && this.has(p, "F1012") && this.damaged.some((row, s) => this.controls(s, seat) && row.some((k, o) => k && o !== seat && o !== this.B))) out.push({ kind: "pacify" });
      // Witnesses
      if (a === "move" && this.knows(seat, "F1402"))
        for (const from of new Set(this.witnesses))
          if (this.controls(from, seat)) for (const to of this.adj[from]) for (let k = this.witnesses.filter((s) => s === from).length; k > 0; k--) out.push({ kind: "witness", from, to, k });
      if (a === "move")
        for (let from = 0; from < this.fresh.length; from++) {
          const [f, d] = [this.fresh[from][this.B], this.damaged[from][this.B]];
          if (f + d && this.tends(seat, from)) for (const to of this.lanes(seat, from)) for (let x = 0; x <= f; x++) for (let y = 0; y <= d; y++) if (x || y) out.push({ kind: "drift", from, to, fresh: x, damaged: y });
        }
      if (a === "move" && this.fresh.length > SYSTEMS) this.moves(seat, TWISTED, this.fresh[TWISTED][seat], this.damaged[TWISTED][seat], out);
      if (a === "move") {
        // Imperial Officers and Judge's Chosen: the fleet moves without Loyal ships
        for (const [o, key] of [
          [reg && this.ignores(seat, "movement") ? this.E : -1, "imperial"],
          [this.judge(seat), "judged"],
        ] as const)
          if (o >= 0)
            for (let from = 0; from < this.fresh.length; from++) {
              const [f, d] = [this.fresh[from][o], this.damaged[from][o]];
              if (!(f + d)) continue;
              const fleets = key === "judged" ? this.judgedFleets(from, o, f, d) : null;
              for (const to of this.lanes(seat, from))
                if (fleets) for (const fleet of fleets) out.push({ kind: "move", from, to, fresh: 0, damaged: 0, judged: fleet });
                else for (let x = 0; x <= f; x++) for (let y = 0; y <= d; y++) if (x || y) out.push({ kind: "move", from, to, fresh: 0, damaged: 0, imperial: [x, y] });
            }
        // Guild Investigators
        if (this.has(p, "F402") && this.courtDiscard.some((c) => c.kind === "guild")) {
          // a tucked Council is "technically still" in the Court (FAQ on 13.2)
          if (this.tucked !== null && !this.attachments.some((x) => x.under.kind === "council")) out.push({ kind: "recover", card: -1 });
          this.court.forEach(({ card, agents }, i) => !agents.some(Boolean) && !this.attachments.some((x) => x.under === card) && out.push({ kind: "recover", card: i }));
        }
      }
      if (a === "influence") {
        // Spreading the Faith
        if (this.knows(seat, "F803") && this.faith.length) {
          const types = new Set<Resource | null>();
          // Campaign Kit One: or a city they control
          this.buildings.forEach((bs, s) => bs.some((b) => b?.kind === "city" && (b.owner === seat || (this.kit && this.controls(s, seat)))) && types.add(TYPE[s]));
          this.court.forEach(({ card }, i) => card.kind === "guild" && types.has(card.suit!) && !this.attachments.some((x) => x.under === card) && out.push({ kind: "teach", card: i }));
        }
        // Uncovering Clues
        if (this.kit) this.uncoverable(seat, out);
        // Golem Beacon
        if (this.knows(seat, "F502") && this.golems.some((g) => g.system !== null && this.controls(g.system, seat))) out.push({ kind: "awaken" });
      }
      // Informants
      if (a === "influence" && this.has(p, "F602") && !this.spied) for (const card of highest(p.hand)) for (let to = 0; to < this.n; to++) if (to !== seat) out.push({ kind: "spy", to, card });
      if (a === "build" && p.ships)
        for (let s = 0; s < this.fresh.length; s++) {
          let [own, free] = [0, 0];
          for (const b of this.buildings[s]) {
            if (b?.kind !== "starport") continue;
            if (b.owner === seat) own++;
            else if (b.owner === this.F) free++;
          }
          if (!free || !this.uses(seat, s)) continue;
          const built = turn.built.filter((x) => x === s).length;
          if (own <= built && own + free > built) out.push({ kind: "build", system: s, piece: "ship" });
        }
      // Prospectors: a city on any planet whose Monopoly the player doesn't have
      if (a === "build" && p.cities && this.has(p, "F322"))
        for (let s = 0; s < SYSTEMS; s++) {
          if (!TYPE[s] || !this.buildings[s].includes(null) || this.monopolies[RESOURCES.indexOf(TYPE[s]!)] === seat) continue;
          if (!out.some((c, i) => i >= start && c.kind === "build" && c.system === s && c.piece === "city" && !c.summon && !c.cloud && !c.flagship)) out.push({ kind: "build", system: s, piece: "city" });
        }
      // Spore Ships' Spawn
      if (a === "build" && this.has(p, "F1302")) for (let s = 0; s < this.fresh.length; s++) if (this.fresh[s][this.B] && this.controls(s, seat)) out.push({ kind: "spawn", system: s });
      // Planet Hammer's Prepare: 6 Hammer tokens
      if (a === "build" && this.knows(seat, "F1104") && this.broken.length < 6) for (let s = 0; s < SYSTEMS; s++) if (TYPE[s] && s !== this.hammer && this.controls(s, seat)) out.push({ kind: "prepare", system: s });
      // Refugees' Resettle
      if (a === "build" && this.freeCities)
        for (const c of p.guild)
          if (REFUGEES[c.suit ?? ""] === c) for (let s = 0; s < SYSTEMS; s++) if (TYPE[s] === c.suit && this.buildings[s].includes(null) && this.controls(s, seat)) out.push({ kind: "resettle", card: c.id, system: s });
      // Hammer Fragments' Repair Hammer
      if (a === "repair" && this.knows(seat, "F1103")) for (const s of this.fragments) if (this.controls(s, seat)) out.push({ kind: "fragment", system: s });
      // Song of the Banner's Call Bodies
      if (a === "build" && p.ships && this.knows(seat, "F1004") && !this.bodied) for (const s of this.banners) out.push({ kind: "bodies", system: s });
      if (a === "build" && (this.members[seat] || this.knows(seat, "F204")))
        for (let s = 0; s < SYSTEMS; s++) {
          if (this.fresh[s][this.E] || !this.buildings[s].includes(null)) continue;
          // Commonwealth Membership: a Free building is enough to build beside
          if (this.members[seat] && !this.present(s, seat) && this.buildings[s].some((b) => b?.owner === this.F)) {
            if (p.cities) out.push({ kind: "build", system: s, piece: "city" });
            if (p.starports) out.push({ kind: "build", system: s, piece: "starport" });
          }
          // Book of Liberation
          if (!this.knows(seat, "F204") || !this.present(s, seat)) continue;
          if (this.freeCities) out.push({ kind: "raise", system: s, piece: "city" });
          if (this.freeStarports) out.push({ kind: "raise", system: s, piece: "starport" });
        }
      if (a === "build" && flag) {
        // Loyal buildings go on the Flagship board, or outside building slots with a lore card
        keep(out, start, (c) => !(c.kind === "build" && c.piece !== "ship" && !c.cloud && !isGate(c.system)));
        const r = TYPE[flag.system];
        const pieces = [...(p.cities ? ["city" as const] : []), ...(p.starports ? ["starport" as const] : [])];
        if (r)
          for (let slot = 0; slot < 6; slot++) {
            const up = flag.upgrades[slot];
            const at = up ? ARMOR_AT[slot] : UPGRADE_AT[slot];
            if ((at && at !== r) || (up && (up.damaged || flag.armor[slot]))) continue;
            for (const piece of pieces) out.push({ kind: "upgrade", slot, armor: !!up, piece });
          }
        if (p.ships && this.craned < (flag.upgrades[CRANE] ? 2 : 1)) out.push({ kind: "build", system: flag.system, piece: "ship", flagship: true });
      }
      // the Judge's Flagship builds the Chosen's ships (F2404 FAQ: "You could use their Flagship to build ships")
      const judged = this.judge(seat) >= 0 ? this.flagship[this.judge(seat)] : null;
      if (a === "build" && judged && p.ships && this.judgedCraned < (judged.upgrades[CRANE] ? 2 : 1)) out.push({ kind: "build", system: judged.system, piece: "ship", flagship: true, judged: true });
      if (a === "repair") out.push(...this.refits(seat));
      if (a === "repair")
        for (let s = 0; s < this.fresh.length; s++) {
          if (this.damaged[s][this.E] && this.commands(seat, s)) out.push({ kind: "repair", system: s, piece: "imperial" });
          // Judge's Chosen: the Judge's ships, like their own
          if (this.chosen === seat && this.damaged[s][this.judge(seat)]) out.push({ kind: "repair", system: s, piece: "judged" });
          if (this.damaged[s][this.B] && this.tends(seat, s)) out.push({ kind: "repair", system: s, piece: "blight" });
          if (this.fate[seat] === "F18" && this.worn[this.bunkers.indexOf(s)] >= 2) out.push({ kind: "repair", system: s, piece: "bunker" });
          if (this.herald === seat && this.tattered.includes(s)) out.push({ kind: "repair", system: s, piece: "banner" });
          if ((this.cadre(s)?.worn ?? 0) >= 2 && this.has(p, "RA03")) out.push({ kind: "repair", system: s, piece: "cadre" });
          if (!this.uses(seat, s)) continue;
          for (const kind of ["city", "starport"] as const) if (this.buildings[s].some((b) => b?.owner === this.F && b.kind === kind && b.damaged)) out.push({ kind: "repair", system: s, piece: `free ${kind}` });
        }
      // Spirit of Freedom: tied for the most agents with a Rival who is not a Member
      if (a === "secure" && this.knows(seat, "F224")) this.court.forEach((_, card) => this.spirit(seat, card) && out.push({ kind: "secure", card }));
      // Dealmakers
      if (a === "secure" && this.has(p, "F103"))
        this.court.forEach(({ agents }, card) => {
          const rival = agents.findIndex((k, o) => o !== seat && k > 0 && agents.every((x, other) => other === o || x < k));
          if (rival >= 0) out.push({ kind: "bargain", card, rival });
        });
      // Feudal Courts: only a Lord or Vassal of its Fief influences or secures a card with a Court token
      if ((a === "influence" || a === "secure") && this.courts.length) {
        keep(out, start, (c) => !((c.kind === "influence" || c.kind === "secure" || c.kind === "bargain") && !this.peer(seat, this.court[c.card].card)));
      }
      if (a === "influence" || a === "secure") {
        const council = this.court.findIndex((c) => c.card.kind === "council");
        if ((!this.session || this.jammed) && council >= 0) {
          keep(out, start, (c) => !((c.kind === "influence" || c.kind === "secure" || c.kind === "bargain") && c.card === council));
        }
      }
      if (overseen) keep(out, start, (c) => !GUILD_ACTIONS.includes(c.kind));
    }
    return out;
  }

  /** Whether the `imperial` ships in `s` join an attack on `defender`: none, all, or which against another Regent (the FAQ on Rogue Admirals). */
  escorts(s: number, imperial: number, defender: number, on: boolean): (boolean | [fresh: number, damaged: number])[] {
    if (!imperial || defender === this.E) return [false];
    if (defender >= this.n || !this.regent[defender]) return [false, true];
    if (on) {
      const [f, d] = this.escort();
      return f + d ? [false, [f, d]] : [false];
    }
    const out: (boolean | [number, number])[] = [false];
    // all of them first, so a bot that ties leaves none behind
    for (let f = this.fresh[s][this.E]; f >= 0; f--) for (let d = this.damaged[s][this.E]; d >= 0; d--) if (f + d) out.push([f, d]);
    return out;
  }

  /** Battles: against a Rival, the Empire, the Blight or the Free States, with or without the Imperial ships a Regent commands and the Judge's ships the Chosen uses. */
  battles(seat: number, out: Choice[], strikes = false) {
    const reg = this.regent[seat];
    const truce = reg && !this.ignores(seat, "truce");
    const armistice = this.members[seat] && this.armistice();
    let homeless: boolean[] | null = null;
    const from = out.length;
    const judge = this.judge(seat);
    // Blight Fury's Anger
    if (this.knows(seat, "F1304")) out.push({ kind: "anger" });
    // the Twisted Passage: no Rival can be harmed there
    for (let s = 0; s < this.fresh.length; s++) {
      const loyal = this.ships(s, seat) + this.rig(seat, s);
      const fleet = this.fleet(s);
      const on = s === this.braced();
      // a fleet that joined the attack stays in it once Railgun Arrays destroys the last Loyal ship
      const imperial = fleet && (this.commands(seat, s) || (on && this.battle!.imperial)) ? fleet : 0;
      const judged = judge >= 0 ? this.fleet(s, judge) + this.rig(judge, s) : 0;
      if (!loyal && !imperial && !judged && !on) continue;
      const extra = super.extraDice(seat, s);
      const defenders: [number, number][] = [];
      const exo = this.knows(seat, "L17");
      for (let def = 0; def < this.n; def++) {
        if (def === seat || s === TWISTED || !this.present(s, def) || (truce && this.regent[def] && this.truced(s)) || (armistice && this.members[def])) continue;
        const f = this.aboard(s, def);
        const harbor = this.knows(def, "L05") && (this.buildings[s].some((b) => b?.owner === def && b.kind === "starport" && !b.damaged) || (f && this.ports(f) > 0));
        homeless ??= this.players.map((_, d) => !this.flagship[d] && !this.buildings.some((bs) => bs.some((b) => b?.owner === d)));
        // a defending Flagship allows raid dice, unless it has a Tractor Beam
        const built = this.buildings[s].some((b) => b?.owner === def);
        const raids = f ? !f.upgrades[TRACTOR] : built || homeless[def];
        // Raider Exosuits: up to 1 raid die with no defending buildings. Pirate Fleet's FAQ: one or the other.
        defenders.push([def, (!harbor && raids) || this.boards(seat, s, def) ? 6 : exo && !built && !f ? 1 : 0]);
      }
      // the Raid Dice Limit: the Empire and the Blight have no Loyal buildings on the map
      if (!truce && fleet) defenders.push([this.E, 6]);
      if (this.ships(s, this.B)) defenders.push([this.B, 6]);
      // Book of Liberation and the Armistice name Free buildings, and a Cadre is none
      const free = this.buildings[s].some((b) => b?.owner === this.F);
      if (free ? !armistice && !this.knows(seat, "F204") : this.cadre(s)) defenders.push([this.F, free ? 6 : 0]);
      for (const [defender, raids] of defenders) {
        // Judge's Chosen: the Judge's ships defend against an attack on the Judge
        const ally = defender !== judge ? judged : 0;
        for (const fleet of this.escorts(s, imperial, defender, on))
          for (const withJudge of ally ? [false, true] : [false]) {
            const dice = loyal + (Array.isArray(fleet) ? fleet[0] + fleet[1] : fleet ? imperial : 0) + (withJudge ? ally : 0) + extra;
            if (!fleet && !withJudge && !loyal && !on) continue;
            const none = this.drills(seat, s, defender);
            for (let x = 0; x <= Math.min(6, dice); x++)
              for (let y = 0; x + y <= dice && y <= 6; y++)
                for (let z = 0; x + y + z <= dice && z <= raids; z++) {
                  if (!x && !y && !z && !none) continue;
                  const c: Choice = { kind: "battle", system: s, defender, assault: x, skirmish: y, raid: z };
                  if (fleet) c.imperial = true;
                  if (Array.isArray(fleet)) c.escort = fleet;
                  if (withJudge) c.judged = true;
                  out.push(c);
                }
          }
      }
    }
    // Freedom Fighters' Strike, which ignores the Truce Law
    if (strikes && this.has(this.players[seat], "RA03"))
      for (const { at, worn } of this.cadres) {
        if (at === null || worn >= 2) continue;
        const defenders = this.players.flatMap((_, def) => (def !== seat && this.present(at, def) && !(armistice && this.members[def]) ? [def] : []));
        if (this.fleet(at)) defenders.push(this.E);
        if (this.ships(at, this.B)) defenders.push(this.B);
        for (const defender of defenders) out.push({ kind: "battle", system: at, defender, assault: 0, skirmish: this.strike(seat, at, defender), raid: 0, cadre: true });
      }
    // Feast Day: no player harms another in a Fief while one is in the Court
    const feast = this.court.some((c) => FEASTS.includes(c.card.id));
    // Ceasefires: harm in a cluster at Peace, except to Blight, costs a Weapon
    const peace = this.peace.some(Boolean) && !this.funds(seat, "weapon");
    if (!feast && !peace) return;
    keep(out, from, (c) => c.kind !== "battle" || !((feast && c.defender < this.n && this.seats[cluster(c.system)]) || (peace && c.defender !== this.B && this.peace[cluster(c.system)])));
  }
  /** Whether a Loyal Guild card lets `seat` spend any resource as `r`. */
  loyal(seat: number, r: Resource) {
    return this.players[seat].guild.some((c) => LOYAL[c.id] === r);
  }
  /** How many resources `seat` can spend as `r`: on their board and on the cards that hold resources. */
  funds(seat: number, r: Resource) {
    return this.loyal(seat, r) ? RESOURCES.reduce((k, x) => k + this.purse(seat, x), 0) : this.purse(seat, r);
  }
  /** The slots of `seat`'s `r`: each copy whose raid cost differs, and each card that holds one. */
  held(seat: number, r: Resource) {
    return [...this.copies(seat, r), ...this.stores(seat).filter((slot) => this.loot(seat, slot) === r)];
  }
  /** Like `held`, with every resource a Loyal Guild card lets `seat` spend as `r`. */
  coins(seat: number, r: Resource) {
    return this.loyal(seat, r) ? RESOURCES.flatMap((x) => this.held(seat, x)) : this.held(seat, r);
  }
  /** Spends one `r` of `seat`'s. They pick which at the next decision, when there's a choice. */
  pay(seat: number, r: Resource) {
    const coins = this.coins(seat, r);
    if (coins.length > 1) this.stack.push({ t: "extort", seat, r, paid: true });
    else this.expend(coins.length ? this.vacate(seat, coins[0]) : this.withdraw(seat, r));
  }
  /** Whether `seat` may harm pieces of `owners` in `s`: Feast Day bars players harming each other in a Fief, and Ceasefires needs a Weapon in a cluster at Peace. */
  mayHarm(seat: number, s: number, owners: number[]) {
    const others = owners.filter((o) => o !== seat && o !== this.B);
    if (others.some((o) => o < this.n) && this.feasting(s)) return false;
    return !others.length || !this.peace[cluster(s)] || this.funds(seat, "weapon") > 0;
  }
  /** Whom `seat` may harm in `s`, as a battle's defenders: under the Truce Law, the Twisted Passage, the Armistice, Feast Day and Ceasefires. */
  targets(seat: number, s: number) {
    const out: number[] = [];
    const truce = this.regent[seat] && !this.ignores(seat, "truce");
    const armistice = this.members[seat] && this.armistice();
    for (let o = 0; o < this.n; o++) if (o !== seat && s !== TWISTED && this.present(s, o) && !(truce && this.regent[o] && this.truced(s)) && !(armistice && this.members[o])) out.push(o);
    if ((!this.regent[seat] || this.ignores(seat, "truce")) && this.fleet(s)) out.push(this.E);
    if (this.ships(s, this.B)) out.push(this.B);
    return out.filter((o) => this.mayHarm(seat, s, [o]));
  }
  /** Feast Day: while one is in the Court, `s` is in a Fief where players can't harm each other. */
  feasting(s: number) {
    return !!this.seats[cluster(s)] && this.court.some((c) => FEASTS.includes(c.card.id));
  }
  /** Incite Revolt's targets in `s`: the owners of damaged Rival and Imperial ships. */
  revolted(seat: number, s: number) {
    const out: number[] = [];
    // the Armistice spares Members (card FAQ)
    for (let o = 0; o <= this.E; o++) if (o !== seat && this.damaged[s][o] && !this.spares(seat, o)) out.push(o);
    return out;
  }
  /** Whether cluster `c` has Imperial ships. */
  navy(c: number) {
    for (let s = 4 * c; s < 4 * c + 4; s++) if (this.ships(s, this.E)) return true;
    return false;
  }
  /** Whether `seat` may Break World at `s`: the Truce Law and the Armistice block it whole (F1103B's FAQ). */
  breakable(seat: number, s: number) {
    const owners = this.smashed(s);
    const truce = this.regent[seat] && this.truced(s) && !this.ignores(seat, "truce");
    return this.mayHarm(seat, s, owners) && !owners.some((o) => o !== seat && (this.spares(seat, o) || (truce && this.regent[o])));
  }
  /** What Break World harms at `s`: the owners of its buildings, Bunker and Banner. */
  smashed(s: number) {
    const out = this.buildings[s].flatMap((b) => (b ? [b.owner] : []));
    if (this.bunkers.includes(s)) out.push(this.fate.indexOf("F18"));
    if (this.banners.includes(s) && this.herald !== null) out.push(this.herald);
    return out;
  }
  /** Where the pick `c` of `seat`'s would harm pieces, and whose. */
  strife(seat: number, c: Choice): [number, number[]] | null {
    switch (c.kind) {
      case "battle":
        return [c.system, [c.defender]];
      case "rifles":
        return [c.target, [c.defender]];
      case "martyr":
        return c.owner === undefined ? null : [c.system, [c.owner]];
      case "revolt":
        return [c.system, this.revolted(seat, c.system)];
      case "breakWorld":
        return [this.hammer!, this.smashed(this.hammer!)];
      case "smite":
        return [c.system, this.smites(seat, c.system)];
      case "reprisal":
        return c.imperial && this.navy(c.cluster) ? [4 * c.cluster, [this.E]] : null;
      default:
        return null;
    }
  }
  /** Whether harming `owners` in `s` breaks a peace. */
  breaches(seat: number, s: number, owners: number[]) {
    return !!this.peace[cluster(s)] && owners.some((o) => o !== seat && o !== this.B);
  }
  /** Ceasefires: harming anything but Loyal pieces and Blight in a cluster at Peace spends a Weapon and flips it to War. */
  ceasefire(seat: number, s: number, owners: number[]) {
    if (!this.breaches(seat, s, owners)) return;
    this.pay(seat, "weapon");
    this.peace[cluster(s)] = false;
  }
  extraDice(seat: number, s: number) {
    const b = this.battle?.attacker === seat && this.battle.system === s ? this.battle : null;
    return super.extraDice(seat, s) + this.rig(seat, s) + (b ? this.escort()[0] + this.escort()[1] : 0) + (b?.judged ? this.fleet(s, this.judge(seat)) + this.rig(this.judge(seat), s) : 0);
  }

  /** Where `seat` can move to from `s`. With Song of the Banner, planets with Banners are adjacent. */
  lanes(seat: number, s: number) {
    const adj = this.adj[s];
    if (!this.knows(seat, "F1004") || !this.banners.includes(s)) return adj;
    const more = this.banners.filter((x) => x !== s && !adj.includes(x));
    return more.length ? [...adj, ...more] : adj;
  }
  /** The Movement Law: a Regent moves 1 Imperial ship for each Loyal ship moving along. */
  moves(seat: number, from: number, fresh: number, damaged: number, out: Choice[]) {
    const lanes = this.lanes(seat, from);
    if (lanes !== this.adj[from]) {
      const adj = this.adj[from];
      this.adj[from] = lanes;
      this.moves(seat, from, fresh, damaged, out);
      this.adj[from] = adj;
      return;
    }
    const start = out.length;
    // `fresh` counts the Flagship when it's here and moving: always in an action, in a Catapult if it rode in, in a Sprint if it moved
    const rides = this.aboard(from, seat) && (this.riding ?? (this.stack.at(-1)?.t === "sprint" ? this.rode : true));
    if (!rides) super.moves(seat, from, fresh, damaged, out);
    else
      for (const to of this.adj[from])
        for (let i = 0; i < fresh; i++)
          for (let j = 0; j <= damaged; j++) {
            if (i || j) out.push({ kind: "move", from, to, fresh: i, damaged: j });
            out.push({ kind: "move", from, to, fresh: i + 1, damaged: j, flagship: true });
          }
    if (this.regent[seat]) {
      const free = this.ignores(seat, "movement");
      const [f, d] = this.cap?.imperial ?? [this.fresh[from][this.E], this.damaged[from][this.E]];
      for (let i = start, end = out.length; i < end; i++) {
        const m = out[i] as Of<"move">;
        for (let a = 0; a <= f; a++) for (let b = 0; b <= d && (free || a + b <= m.fresh + m.damaged); b++) if (a || b) out.push({ ...m, imperial: [a, b] });
      }
      // a Catapult keeps moving the Imperial ships with no Loyal ones
      if (free && this.cap) for (const to of this.adj[from]) for (let a = 0; a <= f; a++) for (let b = 0; b <= d; b++) if (a || b) out.push({ kind: "move", from, to, fresh: 0, damaged: 0, imperial: [a, b] });
    }
    const o = this.judge(seat);
    if (o >= 0) this.judged(seat, from, o, start, out);
    // Breaking Gates needs a Catapult, which "you may take" (7.3.2)
    const gate = from - (from % 4);
    if (seat !== this.wraith() || from === gate || from >= SYSTEMS || ["golemAct", "sensors"].includes(this.stack.at(-1)?.t ?? "") || !this.catapults(seat, from)) return;
    for (let i = start, end = out.length; i < end; i++) if ((out[i] as Of<"move">).to === gate) out.push({ ...(out[i] as Of<"move">), plain: true });
  }
  /** The Judge's fleet, along with the moves in `out` from `start` on. */
  judged(seat: number, from: number, o: number, start: number, out: Choice[]) {
    const cap = this.cap?.judged;
    const fleets = this.judgedFleets(from, o, cap ? cap[0] : this.fresh[from][o], cap ? cap[1] : this.damaged[from][o], cap ? !!cap[2] : true);
    for (let i = start, end = out.length; i < end; i++) for (const judged of fleets) out.push({ ...(out[i] as Of<"move">), judged });
    // a Catapult keeps moving the Judge's ships with none of the Chosen's
    if (cap) for (const to of this.adj[from]) for (const judged of fleets) out.push({ kind: "move", from, to, fresh: 0, damaged: 0, judged });
  }
  /** Gate Ports: the Judge's ships are the Judge's, and Imperial ships are no player's (card FAQ). */
  sails(seat: number, c: Of<"move">) {
    const o = this.judge(seat);
    return c.judged && o >= 0 && c.judged[0] + c.judged[1] ? [...super.sails(seat, c), o] : super.sails(seat, c);
  }
  drift(c: Of<"drift">) {
    this.fresh[c.from][this.B] -= c.fresh;
    this.damaged[c.from][this.B] -= c.damaged;
    this.fresh[c.to][this.B] += c.fresh;
    this.damaged[c.to][this.B] += c.damaged;
  }
  /** Blight `seat` tends may move along, which makes it a plain move: "Blight cannot Catapult move, period" (F1304 FAQ). */
  embark(seat: number, c: Of<"move">) {
    const { from, to } = c;
    const [fresh, damaged] = this.tends(seat, from) ? [this.fresh[from][this.B], this.damaged[from][this.B]] : [0, 0];
    super.embark(seat, c);
    if (fresh + damaged && !this.passages.includes(to)) this.stack.push({ t: "herd", seat, from, to, fresh, damaged });
  }
  hop(seat: number, c: Of<"move">, catapult: boolean, hops: number, sprint: [number, number][] | null = null) {
    if (c.plain) catapult = false;
    // Witnesses ride along from where the Pacifist controls them before the ships leave
    const riders = this.witnesses.length && this.knows(seat, "F1402") && this.controls(c.from, seat) ? this.witnesses.filter((s) => s === c.from).length : 0;
    const fleets: [number, [number, number, true?]][] = [];
    for (const [o, fleet] of [
      [this.E, c.imperial],
      [this.judge(seat), c.judged],
    ] as const) {
      if (!fleet) continue;
      this.fresh[c.from][o] -= fleet[0];
      this.damaged[c.from][o] -= fleet[1];
      if (o === this.E) this.moving = fleet[0] + fleet[1];
      fleets.push([o, fleet]);
    }
    // Breaking Gates & Placing Passages
    const breaking = catapult && seat === this.wraith() && c.from < SYSTEMS && !isGate(c.from) && c.to === c.from - (c.from % 4);
    const used = breaking ? this.launchers(seat, c.from) : [];
    const storm = this.stack.at(-1)?.t === "storm";
    super.hop(seat, c, catapult, hops, sprint);
    this.moving = 0;
    // they arrive only now: control of a gate counts before the ships move in (FAQ)
    for (const [o, fleet] of fleets) {
      this.fresh[c.to][o] += fleet[0];
      this.damaged[c.to][o] += fleet[1];
      if (o < this.n && fleet[2]) this.flagship[o]!.system = c.to;
    }
    const top = this.stack.at(-1);
    if (breaking && ["catapult", "sprint"].includes(top!.t)) this.stack.pop();
    if (breaking && sprint && c.fresh) this.sprint(seat, [...sprint, [TWISTED, c.fresh]]);
    if (riders) this.stack.push({ t: "tag", seat, from: c.from, to: c.to, n: riders });
    if (c.flagship) [this.flagship[seat]!.system, this.rode] = [c.to, true];
    // Passage Storms' moves aren't the movement rule's, so they don't reroll the event die (card FAQ)
    if (c.from === TWISTED && !storm) this.twirl();
    if (breaking) {
      this.breach(c.to);
      if (used.length > 1) this.stack.push({ t: "break", seat, system: c.from, slots: used, ...(this.drive && { owner: this.turn!.drives!.at(-1)! }) });
      else if (used.length) this.smash(used[0] === null ? this.turn!.drives!.at(-1)! : seat, c.from, used[0]);
      return;
    }
    if (top?.t !== "catapult" || top.at !== c.to) return;
    if (c.imperial) top.imperial = c.imperial;
    if (c.judged) top.judged = c.judged;
    top.flagship = !!c.flagship;
  }

  /** Breaking Gates: what let `seat` Catapult from `s`, each starport's slot, or null for the Flagship's Slipstream Drive. */
  launchers(seat: number, s: number): (number | null)[] {
    const out: (number | null)[] = [];
    const overdrive = this.bonded(seat) || (this.knows(seat, "F2202") && this.controls(s, seat));
    this.buildings[s].forEach((b, i) => {
      if (b?.kind !== "starport") return;
      if (b.owner === seat || (b.owner === this.F ? this.bonded(seat) || this.uses(seat, s) : b.owner < this.n && overdrive)) out.push(i);
    });
    if (this.drive) out.push(null);
    return out;
  }
  /** Breaking Gates: destroys starport `slot` in `s`, or with null `owner`'s Slipstream Drive and its Armor, as no one's Trophy. */
  smash(owner: number, s: number, slot: number | null) {
    if (slot !== null) {
      this.restore(this.buildings[s][slot]!.owner, STARPORT);
      return this.raze(s, slot);
    }
    const f = this.flagship[owner]!;
    for (const part of [f.upgrades, f.armor]) {
      if (part[SLIPSTREAM]) this.restore(owner, PIECE[part[SLIPSTREAM].kind]);
      part[SLIPSTREAM] = null;
    }
  }
  /** The Favors of `from` that the Summit's caller may return. Campaign Kit One: none gained in this Summit. */
  returnable(caller: number, from: number) {
    const had = this.stack.findLast((x) => x.t === "talks")?.had;
    return Math.min(this.favors[caller][from], had?.[from] ?? Infinity);
  }
  /** `caller` returns `k` of `from`'s Favors, or the Spies on their cards `spies` in place of some. */
  repay(caller: number, from: number, k: number, spies: number[] = []) {
    for (const i of spies) this.unmole(this.players[from].guild, i);
    k -= spies.length;
    this.favors[caller][from] -= k;
    this.restore(from, AGENT, k);
    const talks = this.stack.findLast((x) => x.t === "talks");
    if (talks?.had) talks.had = talks.had.with(from, talks.had[from] - k);
  }
  /** `seat` gave up a Favor of `of`'s without forcing: one gained in this Summit goes first. */
  outlay(seat: number, of: number) {
    const talks = this.stack.findLast((x) => x.t === "talks");
    if (talks?.had && talks.caller === seat) talks.had = talks.had.with(of, Math.min(talks.had[of], this.favors[seat][of]));
  }
  /** Negotiation actions `from` can take for `to`. */
  deals(from: number, to: number): Deal[] {
    const p = this.players[from];
    const q = this.players[to];
    const out: Deal[] = [];
    let [ships, cities, starports] = [0, 0, 0];
    for (let s = 0; s < this.fresh.length; s++) {
      ships += this.ships(s, from);
      for (const b of this.buildings[s]) {
        if (b?.owner !== from) continue;
        if (b.kind === "city") cities++;
        else starports++;
      }
    }
    for (let s = 0; s < this.fresh.length; s++) {
      if (q.ships && ships > 1) {
        if (this.loose(s, from) > 0) out.push({ a: "cede", system: s, piece: "fresh" });
        if (this.damaged[s][from]) out.push({ a: "cede", system: s, piece: "damaged" });
      }
      // Campaign Kit One: only the last ship is protected
      if (!this.kit && this.ships(s, from)) continue;
      const seen = new Set<Target>();
      for (const b of this.buildings[s]) {
        if (b?.owner !== from || (b.kind === "city" ? (!this.kit && cities < 2) || !q.cities : (!this.kit && starports < 2) || !q.starports)) continue;
        const piece: Target = b.damaged ? `damaged ${b.kind}` : b.kind;
        if (!seen.has(piece)) out.push({ a: "cede", system: s, piece });
        seen.add(piece);
      }
    }
    if (q.agents) this.court.forEach(({ agents }, card) => agents[from] && out.push({ a: "delegate", card }));
    if (p.agents) out.push({ a: "favor" });
    for (const { owner: of, k } of this.jailed(from)) out.push({ a: "captive", of, ...(k === SHIP && { ship: true }) });
    for (const { owner: of, k } of this.taken(from)) out.push({ a: "trophy", of, k });
    this.favors[from].forEach((k, of) => k && out.push({ a: "owed", of }));
    p.slots.forEach((r, slot) => r && this.copies(from, r).includes(slot) && out.push({ a: "resource", slot }));
    for (const slot of this.stores(from)) out.push({ a: "resource", slot });
    if (this.has(p, "F302")) this.league.forEach((r, k) => this.league.indexOf(r) === k && out.push({ a: "league", k }));
    // Campaign Kit One: Becoming a Regent needs no Imperial Trophies
    if (this.first === from && !this.regent[to] && !(this.kit && q.trophies[this.E].some(Boolean))) out.push({ a: "invite" });
    if (this.kit && this.first === from && !this.session) out.push({ a: "petition" });
    if (this.ball?.length && q.hand.length && from === this.host()) out.push({ a: "ball" });
    if (this.partners && this.fate[from] === "F27" && this.partners[1] !== to) out.push({ a: "partner" });
    if (this.halls) {
      const talks = this.stack.findLast((x) => x.t === "talks");
      const shapes =
        !this.agreed && (this.knows(to, "CO02") ? this.first === from : this.knows(to, "CO08") ? this.first === from || (this.regent[from] && talks?.caller === to) : this.knows(to, "CO19") && this.regent[from]);
      if (shapes) for (const policy of this.permits(to)) out.push({ a: "shape", policy });
      if (this.has(q, "CO03") && this.regent[from] && !talks?.audited && this.first !== null && this.first !== to && !this.guarded(this.first))
        for (const resource of new Set(this.trust)) if (!this.entrusted(to, this.first, resource)) out.push({ a: "audit", resource });
      if (this.knows(to, "CO09") && this.regent[from]) {
        if (this.probate[from]) out.push({ a: "pardon" });
        else if (!this.senior[from] && !talks?.pardoned?.includes(from)) out.push({ a: "honor" });
      }
    }
    // Guild Negotiations
    if (this.laws.includes("F414")) p.guild.forEach((c, card) => c.keys !== 0 && out.push({ a: "guild", card }));
    // Reconcile with the Outraged: anyone takes a Rival's Outrage as a Favor
    if (this.laws.includes("F1411")) for (const r of p.outrage) out.push({ a: "forgive", r });
    // Sharing Rumors: a Rival of the Pirate lets another place an agent on a Rumor with their agent
    if (this.laws.includes("F1212") && ![from, to].includes(this.fate.indexOf("F12")) && q.agents) this.rumors.forEach((r, token) => r.agents[from] && !r.agents[to] && out.push({ a: "share", token }));
    // Peace Accords: Broker Peace, with the consent of players who control 2 systems of the cluster between them
    if (this.laws.includes("F1511"))
      this.peace.forEach((at, c) => {
        if (at) return;
        let k = 0;
        for (let s = 4 * c; s < 4 * c + 4; s++) if (this.holds(s, from) || this.holds(s, to)) k++;
        if (k >= 2) out.push({ a: "peace", cluster: c });
      });
    // Knowledge Set Free
    if (this.laws.includes("F514")) {
      for (const id of p.lore) if (lores([id])) out.push({ a: "lore", id });
      this.golems.forEach((g, golem) => g.seat === from && out.push({ a: "golem", golem }));
    }
    return out;
  }
  /**
   * Negotiation actions `from` can take for `to` in the same proposal as `parts`, each with its giver. They
   * resolve at once (17.2.2), so each needs its own piece, from what its giver has before any of them.
   */
  beside(from: number, to: number, parts: { by: number; d: Deal }[]): Deal[] {
    const all = this.deals(from, to);
    if (!parts.length) return all;
    // whose supply an action takes an agent from: the giver's for a Favor, the taker's for a delegate or a shared Rumor
    const spends = (by: number, d: Deal) => (d.a === "favor" ? by : d.a === "delegate" || d.a === "share" ? (by === from ? to : from) : -1);
    const p = this.players[from];
    const q = this.players[to];
    const mine = parts.filter((x) => x.by === from).map((x) => x.d);
    const ceded = (kind: string) => mine.filter((x) => x.a === "cede" && (kind === "ship" ? x.piece === "fresh" || x.piece === "damaged" : x.piece.endsWith(kind))).length;
    const out: Deal[] = [];
    for (let d of all) {
      if (d.a === "league") {
        // each resource of the type is an action of its own
        const r = this.league[d.k];
        const k = this.league.findIndex((x, i) => x === r && !mine.some((y) => y.a === "league" && y.k === i));
        if (k < 0) continue;
        d = { a: "league", k };
      }
      if (d.a === "resource" && p.slots[d.slot]) {
        // so is each copy of a resource at one raid cost
        const { slot } = d;
        const next = p.slots.findIndex((x, i) => x === p.slots[slot] && RAID[i] === RAID[slot] && !mine.some((y) => y.a === "resource" && y.slot === i));
        if (next < 0) continue;
        d = { a: "resource", slot: next };
      }
      if (ONCE.includes(d.a) && parts.some((x) => x.d.a === d.a)) continue;
      const spent = spends(from, d);
      if (spent >= 0 && parts.filter((x) => spends(x.by, x.d) === spent).length >= this.players[spent].agents) continue;
      const key = JSON.stringify(d);
      const same = mine.filter((x) => JSON.stringify(x) === key).length;
      let have = 1;
      if (d.a === "favor") have = p.agents;
      else if (d.a === "delegate") have = this.court[d.card].agents[from];
      else if (d.a === "captive") have = d.ship ? this.hosts[from][d.of] : p.captives[d.of];
      else if (d.a === "trophy") have = this.taken(from).find((x) => x.owner === d.of && x.k === d.k)!.n;
      else if (d.a === "owed") have = this.favors[from][d.of];
      else if (d.a === "cede") {
        const { system, piece } = d;
        const ship = piece === "fresh" || piece === "damaged";
        const kind = ship ? "ship" : piece.endsWith("city") ? "city" : "starport";
        const built = this.buildings.flat().filter((b) => b?.owner === from && b.kind === kind).length;
        const [total, room] = ship ? [this.fresh.reduce((x, _, s) => x + this.ships(s, from), 0), q.ships] : [built, kind === "city" ? q.cities : q.starports];
        // the last piece on the map stays, but Campaign Kit One protects only the last ship
        if (ceded(kind) >= Math.min(room, total - (ship || !this.kit ? 1 : 0))) continue;
        have =
          piece === "fresh"
            ? this.loose(system, from)
            : piece === "damaged"
              ? this.damaged[system][from]
              : this.buildings[system].filter((b) => b?.owner === from && b.kind === kind && b.damaged === piece.startsWith("damaged")).length;
      }
      if (same < have) out.push(d);
    }
    return out;
  }
  /** Resolves an accepted proposal from `from` to `to`. */
  exchange(from: number, to: number, x: { give: Deal | null; get: Deal | null; also?: Also }) {
    const { give, get } = sides(x);
    // Slots, League and Guild cards go by where they were before the deal. A lore card can take a slot along
    const late = (d: Deal) => (d.a === "resource" && d.slot >= HOARD ? -d.slot : d.a === "league" ? 100 - d.k : d.a === "cede" ? 200 : d.a === "guild" ? 400 - d.card : d.a === "lore" ? 500 : 0);
    const parts = [...give.map((d) => ({ by: from, on: to, d })), ...get.map((d) => ({ by: to, on: from, d }))];
    if (x.also) parts.sort((a, b) => late(a.d) - late(b.d));
    this.talking = true;
    this.credits(parts);
    for (const { by, on, d } of parts) this.deal(by, on, d, true);
    this.talking = false;
    // a slot the deal emptied can hold what it brought
    for (const seat of [from, to]) if (this.players[seat].extra.length) this.fit(seat);
  }
  /** Both sides of a deal change hands at once, so what the Magnate gives in it isn't what they get back. */
  credits(parts: { by: number; on: number; d: Deal }[]) {
    for (const { by, on, d } of parts.toSorted((a, b) => +(this.fate[a.by] === "F3") - +(this.fate[b.by] === "F3"))) this.credit(by, on, d);
  }
  /** The Magnate's objective, for `d` before it changes hands. */
  credit(from: number, to: number, d: Deal) {
    if (d.a !== "favor" && d.a !== "owed" && d.a !== "resource" && d.a !== "league") return;
    // "except one that you gave them during this Summit": the same piece back, a Favor of the same owner or a resource of the same type
    const piece = d.a === "favor" ? `agent ${from}` : d.a === "owed" ? `agent ${d.of}` : d.a === "resource" ? this.loot(from, d.slot)! : this.league[d.k];
    if (this.fate[from] === "F3") (this.lent[to] ??= []).push(piece);
    else if (this.talking && this.fate[to] === "F3") {
      const i = this.lent[from]?.indexOf(piece) ?? -1;
      if (i >= 0) this.lent[from].splice(i, 1);
      else this.advance(to, 2);
    }
  }
  /** `from` takes Negotiation action `d` for `to`. */
  deal(from: number, to: number, d: Deal, credited = false) {
    const p = this.players[from];
    const q = this.players[to];
    this.log?.(`${from} to ${to}: ${JSON.stringify(d)}`);
    if (!credited) this.credit(from, to, d);
    switch (d.a) {
      case "cede": {
        const s = d.system;
        if (d.piece === "fresh" || d.piece === "damaged") {
          const row = d.piece === "fresh" ? this.fresh[s] : this.damaged[s];
          row[from]--;
          row[to]++;
          this.restore(from, SHIP);
          q.ships--;
          return;
        }
        const kind = d.piece.endsWith("city") ? "city" : "starport";
        const i = this.buildings[s].findIndex((b) => b?.owner === from && b.kind === kind && b.damaged === d.piece.startsWith("damaged"));
        return this.convert(s, i, to);
      }
      case "delegate":
        this.court[d.card].agents[from]--;
        this.court[d.card].agents[to]++;
        this.restore(from, AGENT);
        q.agents--;
        return;
      case "favor":
        return this.favor(from, to);
      case "ball":
        this.stack.push({ t: "waltz", seat: to });
        return;
      case "partner":
        this.partners![1] = to;
        return;
      case "shape":
        return this.shape(to, d.policy);
      case "audit": {
        const talks = this.stack.findLast((x) => x.t === "talks");
        if (talks) talks.audited = true;
        this.trust.splice(this.trust.indexOf(d.resource), 1);
        return this.stolen(to, d.resource);
      }
      case "pardon":
        return this.pardon(from);
      case "honor":
        this.senior[from] = true;
        return;
      case "captive":
        return this.hand(from, to, "captive", d.of, d.ship ? SHIP : AGENT);
      case "trophy":
        return this.hand(from, to, "trophy", d.of, d.k);
      case "owed":
        return this.bestowed(from, to, d.of);
      case "lore":
        p.lore = p.lore.filter((x) => x !== d.id);
        q.lore = [...q.lore, d.id];
        if (d.id === "L13") {
          q.slots = [...q.slots, p.slots[6] ?? null];
          p.slots = p.slots.slice(0, 6);
          for (const g of this.golems) if (g.seat === from && g.slot === 6) g.seat = to;
        }
        // the Golems on the Hearth go with it, and the new holder's own Golems move onto it
        if (d.id === "F503") for (const g of this.golems) if ((g.seat === from && g.slot === null) || g.seat === to) [g.seat, g.slot] = [to, null];
        // the Caretaker: a Rival's lore card, unless the Caretaker gave it in this Summit
        if (this.fate[from] === "F5") this.shared.push(d.id);
        else if (this.fate[to] === "F5" && this.talking && !this.shared.includes(d.id)) this.advance(to, 1, 2);
        return;
      case "golem":
        return this.receive(to, d.golem);
      case "guild":
        q.guild.push(...p.guild.splice(d.card, 1));
        return;
      case "resource": {
        return this.hold(to, this.vacate(from, d.slot));
      }
      case "league":
        return this.hold(to, this.league.splice(d.k, 1)[0]);
      case "invite":
        this.regent[to] = true;
        this.probate[to] = this.kit;
        return;
      case "petition":
        return this.convene();
      case "share":
        this.players[to].agents--;
        this.rumors[d.token].agents[to] = 1;
        return;
      case "forgive": {
        p.outrage = p.outrage.filter((r) => r !== d.r);
        // the agent on the slot becomes the Favor, a Partisan's included
        const sown = this.sown.find((x) => x.on === from && x.r === d.r);
        this.sown = this.sown.filter((x) => x !== sown);
        const owner = sown?.seat ?? from;
        if (owner === to) this.restore(to, AGENT);
        else this.favors[to][owner]++;
        return;
      }
      case "peace":
        this.peace[d.cluster] = true;
        return;
    }
  }

  /** The Policies `seat` may pick. Oath of Peace: they can't change it to War. */
  permits(seat: number) {
    return this.govern.filter((x) => x !== "war" || this.govern[0] === "war" || !this.knows(seat, "F1502"));
  }
  /** Shape Policy: `seat` flips their Council Seat, and the Policy becomes `policy`. */
  shape(seat: number, policy: Govern) {
    this.agreed = true;
    if (policy === this.govern[0]) return;
    this.govern = [policy, ...this.govern.filter((x) => x !== policy)];
    if (this.fate[seat] === "F25" && this.regent[seat]) this.advance(seat, 2);
  }
  /** Forgive: `seat` flips Regent Probate to Imperial Regent, which this Summit's Honor can't replace. */
  pardon(seat: number) {
    this.probate[seat] = false;
    const talks = this.stack.findLast((x) => x.t === "talks");
    if (talks) talks.pardoned = [...(talks.pardoned ?? []), seat];
  }

  options(t: Task): Choice[] | null {
    const n = this.n;
    switch (t.t) {
      case "lead": {
        const out = this.eitherSide(this.initiative, t);
        let legal = out && out.filter((c) => !(c.kind === "lead" && (c.card.event || (c.declare && this.barred(this.initiative, c.declare, !!c.card.faithful)))));
        // the Herald's Guild cards: "you must declare … if able, ignoring your card number"
        const lists = this.listed(this.initiative);
        if (legal && lists.length && this.placeable(this.initiative) && this.canDeclare(this.initiative))
          legal = legal.flatMap((c): Choice[] => {
            if (c.kind !== "lead") return [c];
            const must = lists.filter((a) => !this.barred(this.initiative, a, !!c.card.faithful));
            return !must.length ? [c] : c.declare ? [] : must.map((declare) => ({ ...c, declare }));
          });
        // Machine Laws' Must Declare
        const declares = legal && this.knows(this.initiative, "MA02") ? legal.filter((c) => c.kind === "lead" && c.declare) : [];
        return declares.length ? declares : legal;
      }
      case "declare": {
        const out = super.options(t);
        const open = out && out.filter((c) => !(c.kind === "declare" && this.barred(t.seat, c.ambition)));
        return open?.length ? open : null;
      }
      case "doctrine":
        return [{ kind: "stop" }, { kind: "doctrine" }];
      case "society":
        return [{ kind: "stop" }, ...this.coins(t.seat, "psionic").map((slot): Choice => ({ kind: "society", slot }))];
      case "court":
        return this.court.some((x) => x.card === t.card) ? [{ kind: "stop" }, ...this.tokens(t.seat).map((fief): Choice => ({ kind: "court", fief }))] : null;
      case "ransack": {
        // Feudal Courts: a ransack secures a card with a Court token only for a city destroyed in its Fief, by its Lord or a Vassal
        const s = this.battle?.system;
        const out = super.options(t);
        // the Council only In Session, and Campaign Kit One's Council in Session says a Regent may not
        const council = this.court.findIndex((c) => c.card.kind === "council");
        const sits = this.session && !this.jammed && !(this.kit && this.regent[t.seat] && !this.prime());
        const watched = this.regime === "escalation" && this.regent[t.seat];
        const kept = out?.filter(
          (c) =>
            c.kind !== "ransack" ||
            ((c.card !== council || sits) &&
              !(watched && this.court[c.card].agents.some((k, o) => k && o !== t.seat && this.regent[o])) &&
              this.peer(t.seat, this.court[c.card].card) &&
              !this.courts.some((x) => x.card === this.court[c.card].card && (s === undefined || cluster(s) !== x.fief))),
        );
        return kept?.length ? kept : null;
      }
      case "sow": {
        const out: Choice[] = [{ kind: "stop" }];
        this.players.forEach((q, rival) => rival !== t.seat && RESOURCES.forEach((resource) => !q.outrage.includes(resource) && out.push({ kind: "sow", rival, resource })));
        return out;
      }
      case "scheme": {
        const p = this.players[t.seat];
        const out: Choice[] = [{ kind: "stop" }];
        for (const box of this.boxes(t.seat)) p.guild.forEach((c, card) => c.keys !== 0 && p.guild.findIndex((x) => x.id === c.id) === card && out.push({ kind: "scheme", card, box }));
        return out;
      }
      case "dread": {
        // the Overlord's setup: Provoke Outrage once to place 2 ships at a planet of its type
        const out: Choice[] = [{ kind: "stop" }];
        for (let s = 0; s < SYSTEMS; s++) if (TYPE[s] && !this.blocked[s]) out.push({ kind: "dread", resource: TYPE[s]!, system: s });
        return out;
      }
      case "feed": {
        const lore = t.lore ? this.players[t.seat].lore.filter((x) => x !== "F503").toReversed() : [];
        if (lore.length) return [...lore.map((x): Choice => ({ kind: "feed", lore: x })), { kind: "stop" }];
        const golems = this.golems.flatMap((g, i): Choice[] => (g.seat === t.seat ? [{ kind: "feed", golem: i }] : []));
        return golems.length ? [...golems, { kind: "stop" }] : null;
      }
      case "arbiter": {
        const out: Choice[] = [{ kind: "stop" }];
        // only resources count against the Rival's empty slots
        this.players.forEach((_, to) => {
          if (to === t.seat) return;
          for (const { owner, k } of this.taken(t.seat)) out.push({ kind: "bestow", to, what: "trophy", owner, k });
          for (const { owner, k } of this.jailed(t.seat)) out.push({ kind: "bestow", to, what: "captive", owner, k });
          for (const [k, r] of this.givable(t.seat)) if (t.room[to] || this.unlimited(to, r)) out.push({ kind: "bestow", to, what: "resource", owner: t.seat, k });
        });
        return out.length > 1 ? out : null;
      }
      case "commonwealth":
        return [{ kind: "stop" }, { kind: "commonwealth" }];
      case "replenish": {
        // the Blight Speaker's fleet: 1 ship each in any systems, up to 8 Loyal ships on the map
        let loyal = 0;
        for (let s = 0; s < SYSTEMS; s++) loyal += this.ships(s, t.seat);
        if (loyal >= 8 || !this.players[t.seat].ships) return null;
        const out: Choice[] = [];
        // Resettling: any number a system, where the player has Loyal pieces
        const mine = (s: number) => this.ships(s, t.seat) > 0 || this.buildings[s].some((b) => b?.owner === t.seat);
        for (let s = 0; s < SYSTEMS; s++) if (t.loyal ? mine(s) : !t.placed.includes(s)) out.push({ kind: "station", system: s });
        return out.length ? out : null;
      }
      case "resettle":
        return [{ kind: "stop" }, { kind: "uproot" }];
      case "homestead": {
        const p = this.players[t.seat];
        if (!(t.piece === "city" ? p.cities : p.starports)) return null;
        const out: Choice[] = [];
        const add = (free: boolean) => {
          for (let s = 0; s < SYSTEMS; s++)
            if (!this.blocked[s]) for (let slot = 0; slot < SLOTS[s]; slot++) if (free ? this.buildings[s][slot]?.owner === this.F : !this.buildings[s][slot]) out.push({ kind: "homestead", system: s, slot });
        };
        add(false);
        if (!out.length) add(true);
        return out.length ? out : null;
      }
      case "sycophants": {
        const out: Choice[] = [{ kind: "stop" }];
        if (!this.fawned.includes(t.card) && this.players[t.seat].ships) for (let s = 0; s < SYSTEMS; s++) if (TYPE[s] === t.resource) out.push({ kind: "fawn", system: s });
        return out.length > 1 ? out : null;
      }
      case "resist": {
        if (this.hammer === null) return null;
        const out: Choice[] = [];
        this.battles(t.seat, out);
        const fights = out.filter((c) => c.kind === "battle" && c.system === this.hammer && c.defender === t.against);
        return fights.length ? [{ kind: "stop" }, ...fights] : null;
      }
      case "armistice":
        return this.court.length && this.armistices ? [{ kind: "stop" }, ...this.bare().map((card): Choice => ({ kind: "armistice", card }))] : null;
      case "scatter": {
        const cards = this.postable();
        return cards.length ? cards.map((card): Choice => ({ kind: "scatter", card })) : null;
      }
      case "tag":
        return Array.from({ length: t.n + 1 }, (_, k): Choice => ({ kind: "tag", k }));
      case "herd": {
        const out: Choice[] = [{ kind: "stop" }];
        for (let x = 0; x <= t.fresh; x++) for (let y = 0; y <= t.damaged; y++) if (x || y) out.push({ kind: "drift", from: t.from, to: t.to, fresh: x, damaged: y });
        return out;
      }
      case "replace": {
        const out: Choice[] = [];
        if (this.players[t.of].ships)
          for (let s = 4 * t.cluster; s < 4 * t.cluster + 4; s++) for (const damaged of [false, true]) if ((damaged ? this.damaged : this.fresh)[s][this.E]) out.push({ kind: "defect", system: s, damaged });
        return out.length ? out : null;
      }
      case "fief":
        return this.court.length && this.knows(t.seat, "F1602") ? this.fiefs(t.seat, true) : null;
      case "follow": {
        const out = this.eitherSide(t.seat, t);
        if (!out) return out;
        const p = this.players[t.seat];
        // Machine Laws' Must Surpass
        const surpasses = this.knows(t.seat, "MA02") ? out.filter((c) => c.kind === "play" && c.mode === "surpass") : [];
        if (surpasses.length) return surpasses;
        const events = this.jammed ? [] : p.hand.filter((c) => c.event && !(c.machine && (this.events || this.tucked !== null)));
        // a Faithful card copies face down, so its side doesn't matter
        const copies = (c: Choice) => !this.doctrine && c.kind === "play" && c.mode === "copy" && c.card.faithful && !p.hand.some((x) => x.faithful && same(x, c.card));
        const all = [...out.filter((c) => !(c.kind === "play" && c.card.event) && !copies(c)), ...events.map((card): Choice => ({ kind: "event", card }))];
        // Comms Jamming leaves a hand of events nothing to play
        return all.length ? all : null;
      }
      case "flagship": {
        // with no ships on the map, 3 ships go to a gate first
        const out: Choice[] = [];
        if (this.fresh.some((row) => row[t.seat]) || this.damaged.some((row) => row[t.seat])) {
          for (let s = 0; s < SYSTEMS; s++) if (this.present(s, t.seat)) out.push({ kind: "flagship", system: s });
        } else for (let s = 0; s < SYSTEMS; s += 4) out.push({ kind: "flagship", system: s });
        return out;
      }
      case "drones": {
        const { attacker, system } = this.battle!;
        const refits = this.aboard(system, attacker) ? this.refits(attacker) : [];
        return refits.length ? [...(this.damaged[system][attacker] ? [{ kind: "salve", owner: attacker, system } as const] : []), ...refits] : null;
      }
      case "golemAct": {
        const kind = this.golems[t.golem].kind;
        if (kind === 1) {
          const out: Choice[] = [{ kind: "stop" }];
          this.damaged.forEach((row, system) => {
            for (let owner = 0; owner <= this.E; owner++) if (row[owner]) out.push({ kind: "salve", owner, system });
          });
          // "Also 1 Upgrade or Armor with a Flagship"
          for (let owner = 0; owner < this.n; owner++) if (!t.refitted?.includes(owner)) out.push(...this.refits(owner).map((c) => (owner === t.seat ? c : { ...c, owner })));
          return out.length > 1 ? out : null;
        }
        if (kind === 0) {
          const out: Choice[] = [{ kind: "stop" }];
          for (let s = 0; s < this.fresh.length; s++) if (this.smites(t.seat, s).length) out.push({ kind: "smite", system: s });
          return out.length > 1 ? out : null;
        }
        if (kind === 2) {
          const moves = this.actions(t.seat, ["move"]).filter((c) => c.kind === "move");
          return moves.length ? [{ kind: "stop" }, ...moves] : null;
        }
        if (kind === 3) {
          const out: Choice[] = [{ kind: "stop" }];
          for (const resource of RESOURCES) if (this.supply[resource]) out.push({ kind: "gain", resource });
          return out.length > 1 ? out : null;
        }
        return null;
      }
      case "lodge": {
        const out = this.lodgings(t.seat);
        return out.length ? out : null;
      }
      case "shed": {
        // none, if Golem Hearth came later in the same proposal
        const out = this.golems.flatMap((g, golem) => (g.seat === t.seat && g.slot !== null && g.slot !== 6 ? [{ kind: "shed" as const, golem }] : []));
        return out.length ? out : null;
      }
      case "overflow": {
        // a Golem can be discarded like a resource, if it has somewhere to go
        const out = super.options(t);
        if (out && this.lodgings(t.seat).length) this.golems.forEach((g, golem) => g.seat === t.seat && g.slot !== null && out.push({ kind: "shed", golem }));
        return out;
      }
      case "arrange": {
        // Golems rearrange like resources: each takes an empty slot of some raid cost, and the resources fill the rest
        const p = this.players[t.seat];
        const mine = this.golems.flatMap((g, k) => (g.seat === t.seat && g.slot !== null ? [k] : []));
        if (!mine.length) break;
        const spots = this.spots(p);
        const held = p.slots.filter((r) => r);
        const out: Choice[] = [];
        const at: number[] = [];
        const pick = (j: number) => {
          if (j === mine.length) {
            const order = spots.filter((i) => !at.includes(i));
            const slots: (Resource | null)[] = p.slots.map(() => null);
            held.forEach((r, k) => (slots[order[k]] = r));
            for (const s of super.arrangements({ ...p, slots }, order)) out.push({ kind: "arrange", slots: s, golems: at.slice() });
            return;
          }
          const costs = new Set<number>();
          for (const i of spots) {
            if (at.includes(i) || costs.has(RAID[i])) continue;
            costs.add(RAID[i]);
            at.push(i);
            pick(j + 1);
            at.pop();
          }
        };
        pick(0);
        return out.length ? out : null;
      }
      case "bargain": {
        // Dealmakers: an influence for each agent the Rival had, then a secure
        const all = this.actions(t.seat, t.n ? ["influence", "secure"] : ["secure"]);
        const influences = all.filter((c) => c.kind === "influence");
        const out = influences.length ? influences : all.filter((c) => c.kind === "secure");
        return out.length ? out : null;
      }
      case "liaison":
        return this.supply[t.resource] ? [{ kind: "gain", resource: t.resource }, { kind: "stop" }] : null;
      case "speakers": {
        if (this.kit) return [{ kind: "stop" }, { kind: "hush" }];
        // a declaration on another player's turn, as after a Bargain, leaves no turn to end
        if (this.turn?.seat !== t.seat && !this.stack.some((x) => x.t === "turn" && x.seat === t.seat)) return null;
        const theirs = this.golems.flatMap((g, k) => (g.seat !== null && g.seat !== t.seat ? [k] : []));
        const out: Choice[] = [{ kind: "stop" }];
        for (let m = (1 << theirs.length) - 1; m >= 0; m--) out.push({ kind: "hush", golems: theirs.filter((_, j) => m & (1 << j)) });
        return out;
      }
      case "ships": {
        // "you may replace a ship of each Regent": every Regent's or none
        const ships = t.regents.length ? this.requisitions(t.regents[0]) : [];
        return ships.length ? [...(t.begun ? [] : [{ kind: "stop" } as const]), ...ships] : null;
      }
      case "rebel":
        // Parade Fleets may have made them an Outlaw first, and only a Regent title places this
        return this.regent[t.seat] ? [{ kind: "stop" }, { kind: "leave" }] : null;
      case "forfeit":
        return this.favors[t.seat].flatMap((k, seat): Choice[] => (k ? [{ kind: "anoint", seat }] : []));
      case "poach": {
        const r = t.rivals[0];
        const out: Choice[] = this.players[r].agents ? [{ kind: "anoint", seat: r }] : [];
        this.court.forEach((c, card) => c.agents[r] && out.push({ kind: "place", card }));
        return out.length ? out : null;
      }
      case "revolt":
        return this.supply[t.r] && t.left ? [{ kind: "stop" }, { kind: "gain", resource: t.r }] : null;
      case "throne":
        return this.first === t.seat || this.bound(t.seat) ? null : [{ kind: "stop" }, { kind: "enlist" }];
      case "garrison": {
        const out: Choice[] = [];
        const among = this.imperial < t.regents.length ? t.regents : t.regents.slice(0, 1);
        if (this.imperial) for (let s = 0; s < this.fresh.length; s++) if (among.some((o) => this.starports(s, o))) out.push({ kind: "requisition", system: s });
        return out.length ? out : null;
      }
      case "tiebreak":
        return t.among.map((seat): Choice => ({ kind: "anoint", seat }));
      case "arms":
        return t.among.length && (this.supply.weapon || this.trust.includes("weapon")) ? t.among.map((seat): Choice => ({ kind: "anoint", seat })) : null;
      case "leaving":
        return this.order().flatMap((seat): Choice[] => (this.rebels[seat] ? [{ kind: "anoint", seat }] : []));
      case "short":
        return t.among.map((seat): Choice => ({ kind: "anoint", seat }));
      case "dividends":
        return t.gates.length && this.players[t.seat].ships ? [...new Set(t.gates)].map((system): Choice => ({ kind: "parade", system })) : null;
      case "laugh":
        return [true, false].flatMap((a) => [true, false].flatMap((b): Choice[] => ((a && !t.can[0]) || (b && !t.can[1]) ? [] : [{ kind: "laugh", says: [a, b] }])));
      case "toss": {
        // Campaign Kit One: Event cards can't be discarded
        const out = super.options(t)!;
        return this.kit ? out.filter((c) => !(c.kind === "toss" && c.card.event)) : out;
      }
      case "rogue": {
        const out: Choice[] = [];
        this.players[t.seat].guild.forEach((c, card) => c.keys !== 0 && out.push({ kind: "drop", card }));
        return out.length ? out : null;
      }
      case "titles":
        return [
          { kind: "titles", now: true },
          { kind: "titles", now: false },
        ];
      case "rebuke":
        return this.supply.psionic && t.to.length ? t.to.map((to): Choice => ({ kind: "rebuke", to })) : null;
      case "unmonopoly":
        return t.tied.map((i): Choice => ({ kind: "gain", resource: RESOURCES[i] }));
      case "speak": {
        const out: Choice[] = [];
        this.golems.forEach((g, golem) => g.awake && g.seat !== null && g.seat !== t.seat && out.push({ kind: "snatch", golem }));
        return out.length ? out : null;
      }
      case "seize": {
        // Partisan Seizing
        if (this.knows(t.seat, "F603") || this.laws.includes("F616")) {
          const free = RESOURCES.filter((r) => !this.players[t.seat].outrage.includes(r));
          return this.canSeize(t.seat) && free.length ? [{ kind: "seize", card: null }, ...free.map((resource): Choice => ({ kind: "outrage", resource }))] : null;
        }
        const out = super.options(t);
        return out && out.filter((c) => !(c.kind === "seize" && c.card?.event));
      }
      case "catapult": {
        this.cap = { imperial: t.imperial ?? [0, 0], judged: t.judged ?? [0, 0] };
        this.riding = !!t.flagship;
        const out = super.options(t);
        this.cap = this.riding = null;
        return out;
      }
      case "hits": {
        const b = this.battle!;
        const s = b.system;
        const targets: Target[] = [];
        let aims: Of<"hit">[] = [];
        const [ef, ed] = this.escort();
        const ships = (seat: number, [fresh, damaged]: number[], judged?: boolean) => {
          if (this.loose(s, seat) > 0) targets.push("fresh");
          if (this.damaged[s][seat]) targets.push("damaged");
          if (fresh) targets.push("imperial");
          if (damaged) targets.push("damaged imperial");
          const [f, d] = judged ? this.spare(s, this.judge(seat)) : [0, 0];
          if (f) targets.push("judged");
          if (d) targets.push("damaged judged");
        };
        // a Flagship's Upgrades and Armor: hit like ships attacking, like buildings defending
        const board = (seat: number) => this.aboard(s, seat)?.upgrades.forEach((x, i) => x && targets.push(`flagship ${i}`));
        if (t.on === "attacker") {
          if (b.cadre) return null;
          ships(b.attacker, [ef, ed], b.judged);
          board(b.attacker);
          // the Judge's Flagship, attacking with the Chosen (the user ruled 2026-12-21)
          if (b.judged) this.aboard(s, this.judge(b.attacker))?.upgrades.forEach((x, i) => x && targets.push(`judged flagship ${i}`));
        } else {
          if (t.on === "ships") ships(b.defender, b.guard ? [this.fresh[s][this.E] - ef, this.damaged[s][this.E] - ed] : []);
          if (!targets.length) {
            aims = this.aims(s, b.defender);
            board(b.defender);
            if (this.bunkers.includes(s) && this.fate[b.defender] === "F18") targets.push("bunker");
            if (this.banners.includes(s) && b.defender === this.herald) targets.push("banner");
            if (b.defender === this.F && this.cadre(s)) targets.push("cadre");
          }
        }
        const out = [...aims, ...targets.map((target): Of<"hit"> => ({ kind: "hit", target }))];
        return out.length ? out : null;
      }
      case "raid": {
        const b = this.battle!;
        if (b.defender < n) {
          let out = (super.options(t) ?? []).filter((c) => c.kind !== "stop" && !this.honored(b.attacker, c));
          // Sworn Guardians: no resource steals
          const guarded = this.guarded(b.defender);
          // Arsenal Keepers' Weapons cost 2 keys
          if (!guarded && this.has(this.players[b.defender], "F1503") && this.arsenal && t.keys >= 2 && this.raiders()) out.push({ kind: "steal", from: b.defender, slot: ARSENAL });
          // Well of Empathy's Psionic cost 2 keys
          if (!guarded && this.knows(b.defender, "F1403") && this.well && t.keys >= 2 && this.raiders()) out.push({ kind: "steal", from: b.defender, slot: WELL });
          // Vow of Fairness: Trophies and Captives cost 1 key each
          if (this.knows(b.defender, "F2402") && t.keys >= 1 && this.raiders()) {
            for (const { owner, k } of this.taken(b.defender)) out.push({ kind: "fairness", from: b.defender, what: "trophy", owner, k });
            for (const { owner, k } of this.jailed(b.defender)) out.push({ kind: "fairness", from: b.defender, what: "captive", owner, k });
          }
          // the Pirate Hoard's resources cost 2 keys
          if (!guarded && this.knows(b.defender, "F1202") && t.keys >= 2 && this.raiders()) this.hoard.forEach((r, i) => this.hoard.indexOf(r) === i && out.push({ kind: "steal", from: b.defender, slot: HOARD + i }));
          // Keeper's Trust on the Arsenal, the Well and the Hoard
          if (this.players[b.defender].lore.length) out = out.filter((c) => !this.honored(b.attacker, c));
          // Pirate Fleet: only resources, 1 for each damaged defending ship
          if (b.fleet) {
            const steals = this.looted < this.damaged[b.system][b.defender] ? out.filter((c) => c.kind === "steal") : [];
            return steals.length ? [{ kind: "stop" }, ...steals] : null;
          }
          // Golems
          if (this.raiders()) this.golems.forEach((g, golem) => g.seat === b.defender && this.ransom(golem) <= t.keys && out.push({ kind: "snatch", golem }));
          return out.length ? [{ kind: "stop" }, ...out] : null;
        }
        if (b.defender !== this.F) return null;
        const types = (TYPE[b.system] ? [TYPE[b.system]!] : this.gateTypes(b.system)).filter((r) => this.supply[r] || this.discontent?.includes(r));
        return types.length && this.raiders() ? [{ kind: "stop" }, ...types.map((resource): Choice => ({ kind: "plunder", ...(!TYPE[b.system] && { resource }) }))] : null;
      }
      case "song": {
        const out: Choice[] = [{ kind: "stop" }];
        // Campaign Kit One's Free States Revolt frees any city they control, Free ones aside
        for (let s = 0; s < this.fresh.length; s++) if (this.controls(s, t.seat)) this.buildings[s].forEach((b, slot) => b?.kind === "city" && b.owner < n && out.push({ kind: "liberate", system: s, slot }));
        return out.length > 1 ? out : null;
      }
      case "fate":
        return this.offered[t.seat].map((fate) => ({ kind: "fate", fate }));
      case "settle": {
        const p = this.players[t.seat];
        const out: Choice[] = [];
        for (let s = 0; s < SYSTEMS; s++) {
          if (!TYPE[s] || !this.fleet(s) || !this.buildings[s].includes(null)) continue;
          if (p.cities) out.push({ kind: "settle", system: s, piece: "city" });
          if (p.starports) out.push({ kind: "settle", system: s, piece: "starport" });
        }
        return out.length ? out : null;
      }
      case "call":
        return [{ kind: "stop" }, { kind: "summit" }];
      case "loot": {
        if ((t.n === undefined ? !this.empty(this.players[t.seat]) && !this.knows(t.seat, "F1202") : !t.n) || !this.trust.length || this.guarded(this.first!)) return null;
        // the Trust is the First Regent's, so their Keeper's Trust covers it
        const spared = t.spared ?? this.trusted(t.seat);
        const loot = [...new Set(this.trust)].filter((resource) => !spared.includes(resource));
        return loot.length ? [{ kind: "stop" }, ...loot.map((resource): Choice => ({ kind: "loot", resource }))] : null;
      }
      case "choose":
        return [
          { kind: "resolve", what: "crises" },
          { kind: "resolve", what: "edicts" },
        ];
      case "order": {
        const out: Choice[] = [{ kind: "stop" }];
        // Campaign Kit One: a Rival Petitions with the First Regent's consent, a deal. Nobody leaves or revives the Empire
        if (!this.session && (!this.kit || this.first === t.seat)) out.push({ kind: "petition" });
        const talks = this.stack.findLast((x) => x.t === "talks");
        if (!this.kit && this.regent[t.seat] && !t.left) out.push({ kind: "leave" });
        if (!this.kit && !this.regent.includes(true) && !t.revived) out.push({ kind: "revive" });
        for (let from = 0; from < n; from++) {
          const favors = this.returnable(t.seat, from);
          const moles = this.bribes(t.seat, from);
          if (from === t.seat || (!favors && moles.length < 2)) continue;
          const ceded = new Set<number>();
          // the returned Favor's agent is the one they give
          if (!this.kit && !this.players[from].agents) out.push({ kind: "force", from, deal: { a: "favor" } });
          const { agents } = this.players[t.seat];
          const deals = this.deals(from, t.seat).flatMap((deal): Deal[] => {
            // the Rival takes the caller's Outrage: forced actions target the caller (17.1.1)
            if (deal.a === "forgive") return [];
            if (!this.kit || deal.a !== "cede") return [deal];
            if (ceded.has(deal.system)) return [];
            ceded.add(deal.system);
            return this.cedes(from, t.seat, deal.system).map((forced) => ({ ...deal, piece: forced[0], forced }));
          });
          if (this.laws.includes("F1411")) for (const r of this.players[t.seat].outrage) deals.push({ a: "forgive", r });
          // a returned Spy can replace an agent
          if (this.kit && !agents && moles.some((x) => x.length)) this.court.forEach((c, card) => c.agents[from] && deals.push({ a: "delegate", card }));
          for (const deal of deals) {
            // Campaign Kit One: Promise Favor, a Favor you hold of any Rival included, can't be forced
            if (this.kit && UNFORCED.includes(deal.a)) continue;
            // Campaign Kit One: someone else with a Monopoly may consent freely
            const asks = this.consents(from, t.seat, deal, null).length > 0;
            if (asks && (!this.kit || talks?.refused?.includes(proposal(from, t.seat, deal, null)))) continue;
            for (const spies of moles) {
              const all = this.kit && deal.a === "delegate" ? { ...deal, forced: Math.min(agents + spies.length, this.court[deal.card].agents[from]) } : deal;
              const cost = all.a === "lore" ? 0 : this.price(from, all);
              if (cost > 0 && spies.length <= cost && cost - spies.length <= favors) out.push({ kind: "force", from, deal: all, ...(spies.length && { spies }) });
            }
          }
        }
        // Monopoly Consent. Campaign Kit One's Monopolies can't be forced
        for (const holder of new Set([...(this.kit ? [] : this.monopolies), this.laws.includes("F414") && this.fate.includes("F4") ? this.fate.indexOf("F4") : null]))
          if (holder !== null && holder !== t.seat && !this.forced.includes(holder)) {
            if (this.returnable(t.seat, holder)) out.push({ kind: "compel", holder });
            for (const spies of this.bribes(t.seat, holder)) if (spies.length === 1) out.push({ kind: "compel", holder, spies });
          }
        // Reconcile with the Outraged: the caller forces a Forgive by giving a Psionic
        const paid = this.laws.includes("F1411") ? this.tender(t.seat).filter((x) => x.r === "psionic") : [];
        for (const { slot } of paid)
          this.players.forEach((q, from) => {
            if (from === t.seat || this.consents(t.seat, from, { a: "resource", slot }, null).length) return;
            for (const r of q.outrage) out.push({ kind: "absolve", from, r, slot });
          });
        return out;
      }
      case "talks": {
        const out: Choice[] = [{ kind: "stop" }];
        // the Magnate's Act I objective
        if (this.era === 1 && this.fate[t.seat] === "F3") {
          const slots = this.players[t.seat].slots;
          const seen = new Set<string>();
          for (let i = 0; i < slots.length; i++)
            for (let j = i + 1; j < slots.length; j++)
              for (let k = j + 1; k < slots.length; k++) {
                if (!slots[i] || !slots[j] || !slots[k]) continue;
                const key = [slots[i], slots[j], slots[k]].sort().join();
                if (!seen.has(key)) out.push({ kind: "export", slots: [i, j, k] });
                seen.add(key);
              }
        }
        if (this.kit) {
          // Campaign Kit One: the First Regent may Petition on their own consent, and the caller may return a Favor any time for an action that gives and replaces no piece
          if (this.first === t.seat && !this.session) out.push({ kind: "petition" });
          if (t.caller === t.seat)
            for (let from = 0; from < n; from++) if (from !== t.seat && this.returnable(t.seat, from)) for (const deal of this.deals(from, t.seat)) if (PIECELESS.includes(deal.a)) out.push({ kind: "force", from, deal });
        }
        // Peace Accords: Broker Peace alone, or by returning a Favor of each Rival whose systems it takes
        if (this.laws.includes("F1511"))
          this.peace.forEach((at, cluster) => {
            if (at) return;
            const held = (seat: number) => [0, 1, 2, 3].filter((k) => this.holds(4 * cluster + k, seat)).length;
            const own = held(t.seat);
            if (own >= 2) return void out.push({ kind: "broker", cluster, favors: [] });
            const rivals = this.players.flatMap((_, o) => (o !== t.seat && this.favors[t.seat][o] && held(o) ? [o] : []));
            for (const [i, a] of rivals.entries())
              if (own + held(a) >= 2) out.push({ kind: "broker", cluster, favors: [a] });
              else for (const b of rivals.slice(i + 1)) if (own + held(a) + held(b) >= 2 && own + held(b) < 2) out.push({ kind: "broker", cluster, favors: [a, b] });
          });
        if (t.made[t.seat] >= PROPOSALS) return out;
        if (this.host() === t.seat) out.push(...this.waltzes(t.seat));
        // High Council Seat asks for the First Regent's consent, who may be its player, and Council Privilege for the title's player's
        if (!this.agreed && this.first === t.seat && this.knows(t.seat, "CO08")) for (const policy of this.permits(t.seat)) out.push({ kind: "shape", policy });
        if (this.knows(t.seat, "CO09") && this.regent[t.seat]) {
          if (this.probate[t.seat]) out.push({ kind: "pardon" });
          else if (!this.senior[t.seat] && !t.pardoned?.includes(t.seat)) out.push({ kind: "honor" });
        }
        if (this.tradeless) return out;
        for (let to = 0; to < n; to++) {
          if (to === t.seat) continue;
          out.push({ kind: "offer", to, deal: null });
          for (const deal of this.deals(t.seat, to)) out.push({ kind: "offer", to, deal });
        }
        return out;
      }
      case "ask": {
        const { give, get } = sides(t);
        const parts = [...give.map((d) => ({ by: t.seat, d })), ...get.map((d) => ({ by: t.to, d }))];
        const asks = this.beside(t.to, t.seat, parts);
        const out: Choice[] = asks.map((deal) => ({ kind: "ask", deal }));
        if (parts.length) out.push({ kind: "ask", deal: null });
        if (!out.length) return null;
        for (const deal of this.beside(t.seat, t.to, parts)) out.push({ kind: "add", give: true, deal });
        for (const deal of asks) out.push({ kind: "add", give: false, deal });
        return out;
      }
      case "consent":
      case "answer":
        return [
          { kind: "answer", accept: false },
          { kind: "answer", accept: true },
        ];
      case "fiasco": {
        const p = this.players[t.seat];
        if (p.guild.length <= p.agents) return null;
        const out: Choice[] = [];
        p.guild.forEach((c, card) => c.keys !== 0 && c.spy === undefined && out.push({ kind: "drop", card }));
        return out.length ? out : null;
      }
      case "anthem": {
        const out: Choice[] = [];
        this.buildings.forEach((bs, system) => bs.forEach((b, slot) => b?.owner === t.seat && b.kind === "city" && out.push({ kind: "liberate", system, slot })));
        return out.length ? out : null;
      }
      case "agents": {
        if (!t.n || !this.players[t.seat].agents) return null;
        return [{ kind: "stop" }, ...this.postable().map((card): Choice => ({ kind: "place", card }))];
      }
      case "looms": {
        if (this.kit) return Array.from({ length: SYSTEMS }, (_, system): Choice => ({ kind: "parade", system })).filter((c) => !this.blocked[(c as Of<"parade">).system]);
        const out: Choice[] = [{ kind: "stop" }];
        for (let c = 0; c < 6; c++) {
          const systems = [0, 1, 2, 3].map((k) => c * 4 + k);
          if (systems.some((s) => this.present(s, t.seat)) && systems.some((s) => this.damaged[s][this.B])) out.push({ kind: "purge", cluster: c });
        }
        // Blight Panic's destroy is mandatory
        if (t.keep) out.shift();
        return out.length > (t.keep ? 0 : 1) ? out : null;
      }
      case "rob": {
        const honored = (c: Choice) => (t.spared ? c.kind === "steal" && t.spared.includes(c.from) : this.honored(t.seat, c));
        const out = (super.options(t) ?? []).filter((c) => !honored(c) && c.kind !== "stop");
        // a Rival's play area includes the Pirate Hoard, the Well of Empathy and the Imperial Trust (19.2.1)
        if (t.what !== "guild")
          for (let from = 0; from < this.n; from++) {
            if (from === t.seat || this.guarded(from)) continue;
            const steal = (slot: number) => {
              const c: Choice = { kind: "steal", from, slot };
              if (!honored(c)) out.push(c);
            };
            if (this.knows(from, "F1403") && this.well && (t.what === "any" || t.what === "psionic")) steal(WELL);
            if (this.sympathy && this.has(this.players[from], "RA12") && (t.what === "any" || t.what === "psionic")) steal(SYMPATHY);
            if (this.knows(from, "F1202")) this.hoard.forEach((r, i) => this.hoard.indexOf(r) === i && (t.what === "any" || r === t.what) && steal(HOARD + i));
            for (const slot of [...this.thaws(from), ...this.frozen(from)]) if (t.what === "any" || this.loot(from, slot) === t.what) steal(slot);
            if (this.first === from) this.trust.forEach((r, i) => this.trust.indexOf(r) === i && (t.what === "any" || r === t.what) && steal(TRUST + i));
          }
        return out.length ? (t.optional ? [{ kind: "stop" }, ...out] : out) : null;
      }
      case "mug": {
        const { agents } = this.court[t.card];
        const of = agents.flatMap((k, o) => (k && o !== t.seat && (t.of ?? o) === o ? [o] : []));
        return of.length > 1 && t.hits && t.hits < of.reduce((x, o) => x + agents[o], 0) ? of.map((o) => ({ kind: "mug", of: o })) : null;
      }
      case "surrender": {
        const to = t.hits.flatMap((k, o) => (k ? [o] : []));
        const own = this.court[t.card].agents[t.seat];
        return to.length > 1 && own && own < t.hits.reduce((x, k) => x + k, 0) ? to.map((o) => ({ kind: "surrender", to: o })) : null;
      }
      case "mob":
        return [{ kind: "stop" }, { kind: "ambush" }];
      case "expose":
        return [{ kind: "stop" }, ...this.order().flatMap((of): Choice[] => (this.players[t.seat].guild.some((c) => c.spy === of) ? [{ kind: "expose", of }] : []))];
      case "jam":
        return [{ kind: "stop" }, { kind: "jam" }];
      case "dance":
        return [{ kind: "stop" }, ...this.players.flatMap((p): Choice[] => (p.seat !== t.seat && p.hand.length ? [{ kind: "dance", to: p.seat }] : []))];
      case "waltz": {
        const out = this.waltzes(t.seat);
        return out.length ? [{ kind: "stop" }, ...out] : null;
      }
      case "beckon": {
        const out = [...this.players[t.seat].hand, ...(this.ball ?? [])];
        const event = out.some((c) => c.event) ? [] : [this.cards().find((c) => c.event)!];
        return [...this.cards().filter((c) => !c.event && !out.some((x) => twin(x, c))), ...event].map((card): Choice => ({ kind: "beckon", card }));
      }
      case "barter": {
        const out: Choice[] = [];
        for (let from = 0; from < n; from++)
          if (from !== t.seat)
            for (const { r: give, slot } of this.usable(t.seat))
              for (const { r: take, slot: at } of this.usable(from))
                if (give !== take && (give === "fuel" || take === "fuel")) out.push({ kind: "barter", give, take, from, ...(slot !== undefined && { slot }), ...(at !== undefined && { at }) });
        return out.length ? [{ kind: "stop" }, ...out] : null;
      }
      case "couple": {
        const rivals = this.order().filter((s) => s !== t.seat);
        return rivals.flatMap((current) => rivals.filter((s) => s !== current).map((future): Choice => ({ kind: "couple", current, future })));
      }
      case "present":
        return this.players[t.seat].hand.map((card): Choice => ({ kind: "present", card }));
      case "act": {
        // before a Rival's action from the Machine's card, the Machine's
        const turn = this.turn!;
        if (!turn.pips || !this.minds(turn)) return super.options(t);
        const { pips } = turn;
        turn.pips = 0;
        const out = super.options(t)!;
        turn.pips = pips;
        return [{ kind: "ready" }, ...out];
      }
      case "captives": {
        const out = super.options(t) ?? [{ kind: "stop" }];
        this.hosts[t.seat]?.forEach((k, owner) => {
          if (!k) return;
          for (const resource of t.as === "execute" ? [null] : [null, ...RESOURCES.filter((r) => this.supply[r])]) out.push({ kind: "captive", owner, resource, ship: true });
        });
        return out.length > 1 ? out : null;
      }
      case "fee": {
        const items = this.items(t.seat);
        return items.slice(t.from, items.length - t.left + 1).flat();
      }
      case "forge":
        return MACHINES.filter((c) => !this.forged.some((x) => same(x, c))).map((card): Choice => ({ kind: "forge", card }));
      case "entrust":
        return t.to.length && this.duty!.length ? this.duty!.flatMap(({ id }) => t.to.map((to): Choice => ({ kind: "entrust", card: id, to }))) : null;
      case "endorse":
        return this.players.flatMap((_, to): Choice[] => (to !== t.seat && this.regent[to] ? [{ kind: "endorse", to }] : []));
      case "tribute": {
        const out = this.players.flatMap((q, from): Choice[] => (from !== t.seat && this.regent[from] && q.agents ? [{ kind: "tribute", from }] : []));
        return out.length ? out : null;
      }
      case "solidarity":
        return this.tuckedAway("RA05") ? [{ kind: "stop" }, { kind: "rise" }] : null;
      case "congress":
        return this.tuckedAway("RA20") && this.court.some((c) => c.card.kind === "council") ? [{ kind: "stop" }, { kind: "rise" }] : null;
      case "freeing": {
        const out: Choice[] = [];
        for (let s = 0; s < this.fresh.length; s++) this.buildings[s].forEach((b, slot) => b?.kind === "city" && this.regent[b.owner] && out.push({ kind: "liberate", system: s, slot }));
        return [...out, { kind: "mutiny" }];
      }
      case "reserve":
        return [
          { kind: "reserve", card: "RA07" },
          { kind: "reserve", card: "RA08" },
        ];
      case "charm": {
        // under Growing Discontent a discard doesn't refill the supply
        const out = super.options(t)?.filter((c) => c.kind !== "charm" || !this.discontent || this.supply[c.gain]);
        return out && out.length > 1 ? out : null;
      }
      case "source":
        return [
          { kind: "tap", discontent: false },
          { kind: "tap", discontent: true },
        ];
      case "foremost":
        return [
          { kind: "foremost", first: "discontent" },
          { kind: "foremost", first: "stoke" },
        ];
      case "unrest": {
        if (t.seat < 0 || this.supply[t.r]) return null;
        const out: Choice[] = [{ kind: "stop" }];
        for (let s = 0; s < SYSTEMS; s++) if (TYPE[s] === t.r) this.buildings[s].forEach((b, slot) => b?.kind === "city" && b.owner < n && out.push({ kind: "liberate", system: s, slot }));
        return out.length > 1 ? out : null;
      }
      case "pledge": {
        const out = this.tender(t.seat).flatMap(({ r, slot }): Choice[] => (this.holders(r).includes(t.a) ? [{ kind: "pledge", slot }] : []));
        return out.length ? [{ kind: "stop" }, ...out] : null;
      }
      case "unpledge": {
        const rs = [...new Set(this.pledged(t.a))];
        return rs.length ? rs.map((resource): Choice => ({ kind: "unpledge", resource })) : null;
      }
      case "canvass": {
        const [resource] = t.left;
        if (!resource || t.seat < 0) return null;
        return [...(t.mine ? [null] : []), ...this.holders(resource)].map((box): Choice => ({ kind: "canvass", resource, box }));
      }
      case "regime":
        return [{ kind: "stop" }, { kind: "regime", policy: this.govern[0] }];
      case "proclaim":
        return this.crier.map((edict): Choice => ({ kind: "proclaim", edict }));
      case "heed": {
        const p = this.players[t.seat];
        const at = this.calls(t);
        const left = t.card === "HE10" ? p.agents : p.ships;
        if (!at.length || !left) return null;
        const first: Choice[] = t.done.length ? [] : [{ kind: "stop" }];
        // "not fewer": all of them, or as many as the pieces reach
        if (!t.done.length && left >= at.length) return [...first, { kind: "heed", card: t.card }];
        return [...first, ...[...new Set(at)].map((x): Choice => (t.card === "HE10" ? { kind: "influence", card: x } : { kind: "build", system: x, piece: "ship" }))];
      }
      case "heist": {
        // stealing Sworn Guardians first bares the holder's other cards
        const from = this.players.findIndex(({ guild }) => guild.some((c) => c.id === "BC22" && c.spy !== undefined) && guild.some((c) => c.id !== "BC22" && c.spy !== undefined && c.keys));
        return from < 0 ? null : [true, false].map((first): Choice => ({ kind: "heist", from, first }));
      }
      case "search": {
        const seen = new Set<string>();
        const out: Choice[] = [];
        for (const discard of [false, true]) (discard ? this.courtDiscard : this.courtDeck).forEach((x, card) => x.kind === "guild" && !seen.has(x.id) && seen.add(x.id) && out.push({ kind: "search", discard, card }));
        return out.length ? out : null;
      }
      case "pass": {
        const out: Choice[] = [];
        this.players[t.seat].guild.forEach((x, card) => x.keys !== 0 && !this.gifts.includes(x) && out.push({ kind: "gift", card }));
        return out.length ? out : null;
      }
      case "summon": {
        // Advocate's Demand
        const suits = this.players[t.seat].guild.map((x) => x.suit);
        const out: Choice[] = [{ kind: "stop" }];
        this.players.forEach((q, from) => from !== t.seat && q.guild.forEach((x, card) => x.suit && !suits.includes(x.suit) && out.push({ kind: "summon", from, card })));
        return out.length > 1 ? out : null;
      }
      case "comply":
        // a protected Guild card: the holder gives a Favor (card FAQ)
        return !this.payable(t.seat).length
          ? null
          : t.card.keys === 0
            ? [{ kind: "comply", give: false }]
            : [
                { kind: "comply", give: true },
                { kind: "comply", give: false },
              ];
      case "boon":
        return this.payable(t.from).map((of): Choice => ({ kind: "boon", of }));
      case "librarians":
        return this.court[t.i] && this.loreDeck.length ? [{ kind: "stop" }, { kind: "shelve" }] : null;
      case "shelf":
        return this.bare().map((card): Choice => ({ kind: "shelf", card }));
      case "storms": {
        // Passage Storms: a card with no other attached card, or any card if none is free
        const out = this.bare("F2206").map((card): Choice => ({ kind: "shelf", card }));
        return out.length ? out : null;
      }
      case "break":
        return t.slots.map((slot): Choice => ({ kind: "break", slot }));
      case "hosts": {
        if (!t.left) return null;
        const out: Choice[] = [];
        t.ships.forEach((k, of) => k && (of === this.E ? this.imperial : this.players[of].ships) && out.push({ kind: "claim", what: "captive", of, k: SHIP }));
        t.agents.forEach((k, of) => k && this.players[of].agents && out.push({ kind: "claim", what: "captive", of, k: AGENT }));
        return out.length ? [{ kind: "stop" }, ...out] : null;
      }
      case "precede":
        return [
          { kind: "precede", cartel: true },
          { kind: "precede", cartel: false },
        ];
      case "vow": {
        const out = [
          ...(t.ships ?? []).flatMap((k, of): Choice[] => (k ? [{ kind: "claim", what: "captive", of, k: SHIP }] : [])),
          ...t.safe.flatMap((k, of): Choice[] => (k && this.players[of].agents ? [{ kind: "claim", what: "captive", of, k: AGENT }] : [])),
        ];
        return t.left && out.length ? out : null;
      }
      case "inter":
        return [
          { kind: "inter", bury: true },
          { kind: "inter", bury: false },
        ];
      case "riches": {
        const out = RESOURCES.flatMap((resource, i): Choice[] => (this.monopolies[i] === t.seat ? [{ kind: "demand", resource }] : []));
        return out.length ? out : null;
      }
      case "defectors":
        return [{ kind: "stop" }, ...[0, 1, 2, 3, 4, 5].map((cluster): Choice => ({ kind: "cluster", cluster }))];
      case "guildmaster": {
        const takes = this.options({ t: "rob", seat: t.seat, what: "guild", n: 1, optional: false }) ?? [];
        const out = takes.filter((c) => c.kind === "take" && this.players[c.from].guild[c.card].suit === t.suit);
        return out.length ? [{ kind: "stop" }, ...out] : null;
      }
      case "withdraw": {
        const cards = this.players[t.seat].guild.flatMap((c, card): Choice[] => (c.keys === 0 || (t.discard && c.spy !== undefined) ? [] : [{ kind: "withdraw", card }]));
        return cards.length ? cards : null;
      }
      case "pilgrimage": {
        const suits = [...new Set(this.players[t.seat].guild.flatMap((c) => c.suit ?? []))].map((suit): Choice => ({ kind: "pilgrimage", suit }));
        return suits.length ? suits : [{ kind: "stop" }];
      }
      case "stash":
        // the Pirate's Resolution: Hoard resources onto the player board, or Fuel, Material and Relics spent for their Prelude actions; the rest to the supply
        return [
          { kind: "stop" },
          ...(this.empty(this.players[t.seat]) ? [...new Set(this.hoard)].map((r): Choice => ({ kind: "stash", r })) : []),
          ...this.hoard.flatMap((r, i): Choice[] =>
            (r === "fuel" || r === "material" || r === "relic") && this.hoard.indexOf(r) === i && (!this.players[t.seat].outrage.includes(r) || this.loyal(t.seat, r)) ? [{ kind: "spend", slot: HOARD + i, as: r }] : [],
          ),
        ];
      case "relics": {
        const held = this.reliquaries(t.seat);
        const k = held.reduce((x, y) => x + y, 0);
        /** `c`, once for each mix of `n` Relics from the board. */
        const each = (c: Of<"relics">, n: number) => {
          const mixes = this.mixes(t.seat, "relic", n);
          return mixes.length > 1 ? mixes.map((slots): Choice => ({ ...c, slots })) : [c];
        };
        if (held.filter(Boolean).length < 2) return Array.from({ length: k + 1 }, (_, k) => each({ kind: "relics", k }, held[4] && k)).flat();
        const ways = held.reduce<number[][]>((out, n) => out.flatMap((x) => Array.from({ length: n + 1 }, (_, i) => [...x, i])), [[]]);
        return ways.flatMap((from) => each({ kind: "relics", k: from.reduce((x, y) => x + y, 0), from }, from[4]));
      }
      case "guess": {
        // Rivals of the Pirate guess the Haven among the planets they control
        const out: Choice[] = [];
        for (let s = 0; s < SYSTEMS; s++) if (TYPE[s] && this.holds(s, t.seat)) out.push({ kind: "guess", system: s });
        return out.length ? out : null;
      }
      case "freeze": {
        // Green Vault: the Material or Fuel just taken, into the Captives
        const p = this.players[t.seat];
        return (t.trust ? this.trust.includes(t.r) : p.extra.includes(t.r) || p.slots.includes(t.r)) ? [{ kind: "stop" }, { kind: "freeze" }] : null;
      }
      case "colors": {
        // Against Hegemony: any Banners the Rival controls, as Trophies
        const out = this.banners.filter((s) => this.controls(s, t.seat)).map((system): Choice => ({ kind: "colors", system }));
        return out.length ? [{ kind: "stop" }, ...out] : null;
      }
      case "outfit": {
        // the Pathfinder's Resolution: an Upgrade or Armor at any planet
        const p = this.players[t.seat];
        const f = this.flagship[t.seat];
        const out: Choice[] = [];
        for (let slot = 0; f && slot < 6; slot++) {
          const up = f.upgrades[slot];
          if (up && (up.damaged || f.armor[slot])) continue;
          if (p.cities) out.push({ kind: "outfit", slot, armor: !!up, piece: "city" });
          if (p.starports) out.push({ kind: "outfit", slot, armor: !!up, piece: "starport" });
        }
        return out.length ? out : null;
      }
      case "anoint":
        return this.players.flatMap((_, seat): Choice[] => (seat === t.seat ? [] : [{ kind: "anoint", seat }]));
      case "agenda": {
        // Judge Sets Agenda: any ambition, with any unplaced marker
        const out: Choice[] = [{ kind: "stop" }];
        this.markers.forEach((m, marker) => {
          if (!m.box) for (const ambition of AMBITIONS) out.push({ kind: "agenda", ambition, marker });
        });
        return out.length > 1 ? out : null;
      }
      case "alt": {
        // Ire of the Tycoons: the Guardian declares Tycoon only as Edenguard (card FAQ)
        const a = t.plot ?? (this.markers[t.marker].box as Ambition);
        const leads = t.lead && this.played.some((x) => x.seat === t.seat && !!x.card.faithful);
        const keeps = !(this.knows(t.seat, "F2003") && a === "tycoon") && !this.faithless(t.seat, a, leads);
        return [...(keeps ? [{ kind: "stop" } as const] : []), ...(!keeps || !this.faithless(t.seat, TILES[a]!, leads) ? [{ kind: "alt" } as const] : [])];
      }
      case "passage": {
        const out: Choice[] = [];
        for (let s = 0; s < SYSTEMS; s += 4) if (!this.blocked[s]) out.push({ kind: "passage", system: s });
        return out.length ? out : null;
      }
      case "storm": {
        // Passage Storms: any number of moves from the Twisted Passage to any planets
        const out: Choice[] = [{ kind: "stop" }];
        const adj = this.adj;
        this.adj = adj.slice();
        this.adj[TWISTED] = Array.from({ length: SYSTEMS }, (_, s) => s).filter((s) => !isGate(s) && !this.blocked[s]);
        this.moves(t.seat, TWISTED, this.fresh[TWISTED][t.seat], this.damaged[TWISTED][t.seat], out);
        this.adj = adj;
        return out.length > 1 ? out : null;
      }
      case "seed": {
        // Spore Guides: each Loyal agent returned from the Court shifts the rolled cluster by 1
        const agents = this.court.reduce((x, c) => x + c.agents[t.seat], 0);
        const out: Choice[] = [];
        for (let s = 0; s < SYSTEMS; s++) {
          const d = Math.min((cluster(s) - t.rolled + 6) % 6, (t.rolled - cluster(s) + 6) % 6);
          const at = this.spot(s);
          if (d <= agents && at !== null && !this.fresh[at][this.B] && !this.damaged[at][this.B]) out.push({ kind: "seeded", system: s });
        }
        if (this.visionary(t.seat) && !t.again) out.push({ kind: "reroll", hits: 0, blanks: 1 }, ...(out.length ? [] : [{ kind: "stop" } as const]));
        return out.length ? out : null;
      }
      case "spores":
        return this.court.flatMap(({ agents }, card): Choice[] => (agents[t.seat] ? [{ kind: "recall", card }] : []));
      case "panic": {
        const out = this.court.flatMap(({ agents }, card): Choice[] => (agents[t.seat] ? [{ kind: "recall", card }] : []));
        return out.length ? out : null;
      }
      case "fealty": {
        // secure, then influence, then neither
        const card = this.court.findIndex((c) => c.card === t.card);
        if (card < 0) return null;
        const { agents } = this.court[card];
        const out: Choice[] = [];
        if (agents[t.seat] && this.leads(t.seat, card)) out.push({ kind: "secure", card });
        if (this.players[t.seat].agents) out.push({ kind: "influence", card });
        return out.length ? [...out, { kind: "stop" }] : null;
      }
      case "release": {
        // Captive Release: a Bunker the Rival controls
        const survivalist = this.fate.indexOf("F18");
        if (!this.jailed(survivalist).some((x) => x.owner === t.seat)) return null;
        const out: Choice[] = [{ kind: "stop" }];
        for (const system of this.bunkers) if (this.holds(system, t.seat)) out.push({ kind: "release", system });
        return out.length > 1 ? out : null;
      }
      case "ransom":
        return [
          { kind: "ransom", yield: true },
          { kind: "ransom", yield: false },
        ];
      case "plot":
        return [0, 1, 2, 3].filter((of) => this.plots.filter((x) => x.of === of).length < 2).map((of): Choice => ({ kind: "plot", of }));
      case "foil": {
        const out: Choice[] = [{ kind: "stop" }];
        this.plots.forEach((_, plot) => {
          for (let of = 0; of < 4; of++) out.push({ kind: "foil", plot, of });
        });
        return out.length > 1 ? out : null;
      }
      case "feast": {
        // Feast Day: a Rival city under a Seat token becomes a Loyal city
        const out: Choice[] = [{ kind: "stop" }];
        if (this.players[t.seat].cities) this.seats.forEach((_, c) => this.lord(c) !== null && this.lord(c) !== t.seat && out.push({ kind: "feast", cluster: c }));
        return out.length > 1 ? out : null;
      }
      case "balk": {
        // Empire Balks at Peace: a cluster where the Empire controls 2 systems
        const out: Choice[] = [{ kind: "stop" }];
        this.peace.forEach((at, c) => at && [0, 1, 2, 3].filter((k) => this.fresh[4 * c + k][this.E]).length >= 2 && out.push({ kind: "balk", cluster: c }));
        return out.length > 1 ? out : null;
      }
      case "anger": {
        const psionic = this.funds(t.seat, "psionic");
        const out = [0, 1, 2, 3, 4, 5].filter((c) => Math.min((c - t.rolled + 6) % 6, (t.rolled - c + 6) % 6) <= psionic).map((cluster): Choice => ({ kind: "angered", cluster }));
        return this.visionary(t.seat) && !t.again ? [...out, { kind: "reroll", hits: 0, blanks: 1 }] : out;
      }
      case "omen":
        // Stone-Speakers rolls only the event die
        if (this.stack.at(-2)?.t === "hushed") return [{ kind: "stop" }, { kind: "omen", event: true }];
        return [{ kind: "stop" }, { kind: "omen", event: true, number: true }, { kind: "omen", event: true }, { kind: "omen", number: true }];
      case "maul":
      case "exposed":
      case "clashed": {
        const out: Choice[] = [];
        for (let hits = 0; hits <= t.hits; hits++) for (let blanks = 0; blanks <= t.blanks; blanks++) out.push({ kind: "reroll", hits, blanks });
        return out;
      }
      case "rumor": {
        if (!this.players[t.seat].agents) return null;
        const out: Choice[] = [{ kind: "stop" }];
        this.rumors.forEach((r, token) => !r.agents[t.seat] && (t.anywhere || this.present(r.system, t.seat)) && out.push({ kind: "rumor", token }));
        return out.length > 1 ? out : null;
      }
      case "scrapShip": {
        const out: Choice[] = t.supply && this.players[t.seat].ships ? [{ kind: "scrapShip", system: -1 }] : [];
        for (let s = 0; s < this.fresh.length; s++) {
          const [fresh, damaged] = [this.loose(s, t.seat) > 0, this.damaged[s][t.seat] > 0];
          if (fresh && damaged) out.push({ kind: "scrapShip", system: s, damaged: true }, { kind: "scrapShip", system: s, damaged: false });
          else if (fresh || damaged) out.push({ kind: "scrapShip", system: s });
        }
        return out.length ? out : null;
      }
      case "seek": {
        const out: Choice[] = [{ kind: "stop" }];
        const s = this.portal!;
        if (this.opened && this.controls(s, t.seat))
          for (let owner = 0; owner <= this.E; owner++) {
            if ((owner < this.n ? this.loose(s, owner) : this.fresh[s][owner]) > 0) out.push({ kind: "seek", owner, damaged: false });
            if (this.damaged[s][owner]) out.push({ kind: "seek", owner, damaged: true });
          }
        return out;
      }
      case "worship": {
        const out: Choice[] = [];
        this.buildings.forEach((bs, system) => bs.forEach((b, slot) => b?.owner === t.seat && b.kind === "city" && out.push({ kind: "worship", system, slot })));
        // a city on the Flagship, but never an Upgrade from under its Armor
        const f = this.flagship[t.seat];
        f?.armor.forEach((x, slot) => x?.kind === "city" && out.push({ kind: "dismantle", slot, armor: true }));
        f?.upgrades.forEach((x, slot) => x?.kind === "city" && !f.armor[slot] && out.push({ kind: "dismantle", slot, armor: false }));
        return out.length ? out : null;
      }
      case "idol": {
        const out: Choice[] = [];
        this.golems.forEach((g, golem) => (g.seat !== null || g.system !== null) && out.push({ kind: "idol", golem }));
        return out.length ? out : null;
      }
      case "sate": {
        const cards = this.players[t.seat].guild;
        return cards.length ? cards.map((_, card): Choice => ({ kind: "sate", card })) : null;
      }
      case "apostasy": {
        const open = BOXES.filter((a) => this.ideal(a) && !this.markers.some((m) => m.box === a));
        return open.length ? [{ kind: "stop" }, ...open.map((ambition): Choice => ({ kind: "apostasy", ambition }))] : null;
      }
      case "decree":
        // Oath of Peace: "You cannot change Imperial Policy to War"
        return this.permits(t.seat).map((policy): Choice => ({ kind: "policy", policy }));
      case "sponsor": {
        const open = AMBITIONS.filter((a) => !this.markers.some((m) => m.box === a));
        return open.length ? open.map((ambition): Choice => ({ kind: "sponsor", ambition })) : null;
      }
      case "endow":
        return [{ kind: "stop" }, ...this.tender(t.seat).map(({ r, slot }): Choice => ({ kind: "endow", resource: r, slot }))];
      case "stipend":
        return this.trust.length ? [...new Set(this.trust)].map((resource): Choice => ({ kind: "stipend", resource })) : null;
      case "grant": {
        // Govern with Authority's War: any 1 resource from the supply, or from the Imperial Trust once the supply is empty
        const supply = RESOURCES.filter((r) => this.supply[r]);
        const from = supply.length ? supply : [...new Set(this.trust)];
        return from.length ? from.map((resource): Choice => ({ kind: "grant", resource })) : null;
      }
      case "reprisal": {
        // Ceasefires: hitting Imperial ships in a cluster at Peace needs a Weapon
        const truce = this.regent[t.seat] && !this.ignores(t.seat, "truce");
        const armed = (c: number) => !truce && (!this.navy(c) || this.mayHarm(t.seat, 4 * c, [this.E]));
        return [{ kind: "stop" }, ...[0, 1, 2, 3, 4, 5].flatMap((cluster): Choice[] => [false, true].flatMap((imperial) => (!imperial || armed(cluster) ? [{ kind: "reprisal", cluster, imperial }] : [])))];
      }
      case "insiders":
        return !this.session || (!this.jammed && this.players[t.seat].agents && this.court.some((c) => c.card.kind === "council")) ? [{ kind: "stop" }, { kind: "insiders" }] : null;
      case "sway": {
        const out = this.actions(t.seat, ["influence"]).filter((c) => c.kind === "influence");
        return out.length ? out : null;
      }
      case "enlist":
        return this.regent[t.seat] ? null : [{ kind: "stop" }, { kind: "enlist" }];
      case "hero": {
        // People's Hero
        const p = this.players[t.seat];
        const cards = (q: Player, r: Resource) => q.guild.filter((c) => c.suit === r).length;
        const out: Choice[] = [{ kind: "stop" }];
        for (const resource of p.outrage) if (this.players.every((q) => q === p || cards(p, resource) > cards(q, resource))) out.push({ kind: "calm", resource });
        return out.length > 1 ? out : null;
      }
      case "collect":
        return [{ kind: "collect", board: false }, { kind: "collect", board: true }, ...this.others(t.from, t.resource).map((slot): Choice => ({ kind: "collect", board: true, slot }))];
      case "quorum":
      case "govern": {
        // Policy Agreement: "The Imperial Policy cannot change"
        const out: Choice[] = [{ kind: "enforce" }, ...(this.agreed ? [] : this.govern.slice(1)).map((policy): Choice => ({ kind: "policy", policy }))];
        const quorum = t.t === "quorum" ? [{ kind: "stop" } as Choice, ...out.filter((c) => (c.kind === "enforce") === (t.step === "action"))] : out;
        // Oath of Peace
        if (!this.knows(t.seat, "F1502")) return quorum;
        const peaceful = quorum.filter((c) => !(c.kind === "policy" && c.policy === "war") && !(c.kind === "enforce" && this.govern[0] === "war"));
        return peaceful.length ? peaceful : null;
      }
      case "demand": {
        const p = this.players[t.from];
        const out: Choice[] = [];
        const kit = this.kit && !this.laws.includes("F124");
        if (this.govern[0] === "war") {
          const outside = ({ owner }: { owner: number }) => owner !== this.E && !this.regent[owner];
          for (const { owner: of, k } of this.jailed(t.from).filter(outside)) out.push({ kind: "claim", what: "captive", of, k });
          for (const { owner: of, k } of this.taken(t.from).filter(outside)) out.push({ kind: "claim", what: "trophy", of, k });
          // Material and Fuel in Captives are Captives (F2002 FAQ)
          if (t.from !== t.seat) for (const slot of new Set([...this.thaws(t.from), ...this.frozen(t.from)])) if (captive(slot)) out.push({ kind: "demand", resource: this.loot(t.from, slot)!, slot });
        } else
          for (const resource of kit && this.govern[0] === "peace" ? [...DEMAND.peace, "weapon" as const] : DEMAND[this.govern[0]]) {
            if (p.slots.includes(resource)) out.push({ kind: "demand", resource });
            for (const slot of this.others(t.from, resource)) out.push({ kind: "demand", resource, slot });
            // "from any slot" (rules FAQ on 19.2), and a card that holds resources has slots for them (9.3.1)
            for (const slot of this.stores(t.from)) if (this.loot(t.from, slot) === resource) out.push({ kind: "demand", resource, slot });
            // the First Regent can't take their own frozen ones (13.3.1)
            if (t.from !== t.seat) for (const slot of this.frozen(t.from)) if (this.loot(t.from, slot) === resource) out.push({ kind: "demand", resource, slot });
          }
        if (out.length) return out;
        // Campaign Kit One: a Favor, or Probate, or an Outlaw if already Probate. Never for a Senior Regent
        if (this.senior[t.from]) return null;
        if (kit) return t.from === t.seat ? null : p.agents ? [{ kind: "stop" }, { kind: "exile" }] : [{ kind: "exile" }];
        return t.from !== t.seat && !p.agents ? [{ kind: "stop" }, { kind: "exile" }] : null;
      }
      case "parade": {
        if (!this.players[t.seat].ships) return null;
        const out: Choice[] = [{ kind: "stop" }];
        for (let s = 0; s < this.fresh.length; s++) if (this.buildings[s].some((b) => b?.owner === this.F && b.kind === "city")) out.push({ kind: "parade", system: s });
        return out.length > 1 ? out : null;
      }
      case "defect":
        return this.regent[t.seat] ? [{ kind: "stop" }, { kind: "leave" }] : null;
      case "league": {
        const out: Choice[] = [{ kind: "stop" }];
        if (t.n) for (const resource of RESOURCES) if (this.supply[resource]) out.push({ kind: "gain", resource });
        return out.length > 1 ? out : null;
      }
      case "manage": {
        const { hand } = this.players[t.seat];
        const { length } = hand;
        // giving back the card they took changes nothing, whichever it was
        const out: Choice[] = [{ kind: "manipulate", rival: t.rival, take: 0, give: length }];
        this.players[t.rival].hand.forEach((_, take) => hand.forEach((_, give) => out.push({ kind: "manipulate", rival: t.rival, take, give })));
        return out;
      }
      case "inform":
        return highest(this.players[t.seat].hand).map((card) => ({ kind: "hand", card }));
      case "foundries": {
        const out: Choice[] = [{ kind: "stop" }];
        if (this.imperial)
          for (let s = 0; s < this.fresh.length; s++) {
            const ports = this.starports(s, t.seat);
            if (ports <= t.used.filter((x) => x === s).length) continue;
            if (this.loose(s, t.seat) > 0) out.push({ kind: "foundry", system: s, piece: "fresh" });
            if (this.damaged[s][t.seat]) out.push({ kind: "foundry", system: s, piece: "damaged" });
          }
        return out.length > 1 ? out : null;
      }
      case "rumors": {
        const planets = Array.from({ length: SYSTEMS }, (_, s) => s).filter((s) => TYPE[s] && !this.blocked[s]);
        const haven = this.haven;
        if (haven === null) return planets.map((system): Choice => ({ kind: "haven", system }));
        const says = (["cluster", "symbol", "false", "false", "false"] as const)[this.rumors.length];
        const on = (s: number) => !this.rumors.some((r) => r.system === s) && (says === "cluster" ? cluster(s) === cluster(haven) : says === "symbol" ? s % 4 === haven % 4 : true);
        return planets.filter(on).map((system): Choice => ({ kind: "spread", system, says }));
      }
      case "eat":
        return this.jailed(t.owner).map(({ owner: of, k }): Choice => ({ kind: "eat", of, ...(k === SHIP && { ship: true }) }));
      case "stow":
        return [
          { kind: "stow", card: true },
          { kind: "stow", card: false },
        ];
      case "extort": {
        const p = this.players[t.seat];
        const out: Choice[] = [];
        for (const slot of t.paid ? this.coins(t.seat, t.r) : this.held(t.seat, t.r)) out.push({ kind: "extort", slot });
        if (p.extra.includes(t.r)) out.push({ kind: "extort", slot: -1 });
        return out.length ? out : null;
      }
      case "unclue":
        return this.clues.slice(0, 6).map((_, clue) => ({ kind: "unclue", clue }));
      case "hide": {
        const out: Choice[] = [];
        for (let s = 0; s < SYSTEMS; s++) if (!isGate(s) && !this.blocked[s]) out.push({ kind: "portal", system: s });
        return out;
      }
      case "requisition": {
        if (!this.imperial) return null;
        const out: Choice[] = [];
        for (let s = 0; s < this.fresh.length; s++) if (this.fresh[s][this.E]) out.push({ kind: "requisition", system: s });
        if (!out.length) for (let s = 0; s < this.fresh.length; s++) if (this.starports(s, t.seat)) out.push({ kind: "requisition", system: s });
        return out.length ? out : null;
      }
    }
    return super.options(t);
  }
  /** Favors `from` returns to force `d`: a Guild card's keys, a resource's raid cost, or 1. A protected Guild card costs 0, which can't be forced. */
  price(from: number, d: Deal) {
    // Campaign Kit One: forced Cede System and Delegate Authority cost a Favor for each piece
    if (d.a === "cede") return d.forced?.length ?? 1;
    if (d.a === "delegate") return d.forced ?? 1;
    return d.a === "guild" ? this.players[from].guild[d.card].keys! : d.a === "resource" ? (d.slot < WELL ? RAID[d.slot] : d.slot < SYMPATHY ? 2 : 0) : d.a === "golem" ? this.ransom(d.golem) : 1;
  }
  /** Campaign Kit One's forced Cede System: the ways to replace as many of `from`'s pieces in system `s` as `to`'s supply and `from`'s last ship allow. */
  cedes(from: number, to: number, s: number): Target[][] {
    const q = this.players[to];
    const built = (kind: Piece["kind"], damaged: boolean) => this.buildings[s].filter((b) => b?.owner === from && b.kind === kind && b.damaged === damaged).length;
    const last = this.fresh.every((_, x) => x === s || !this.ships(x, from)) && !this.aboard(s, from);
    const ships = this.ships(s, from) - (last ? 1 : 0);
    let out: Target[][] = [[]];
    for (const [kind, fresh, damaged, most] of [
      ["fresh", this.loose(s, from), this.damaged[s][from], Math.min(ships, q.ships)],
      ["city", built("city", false), built("city", true), q.cities],
      ["starport", built("starport", false), built("starport", true), q.starports],
    ] as const) {
      const n = Math.min(fresh + damaged, most);
      const worn: Target = kind === "fresh" ? "damaged" : `damaged ${kind}`;
      const ways: Target[][] = [];
      for (let k = Math.max(0, n - fresh); k <= Math.min(damaged, n); k++) ways.push([...Array<Target>(n - k).fill(kind), ...Array<Target>(k).fill(worn)]);
      out = out.flatMap((x) => ways.map((w) => [...x, ...w]));
    }
    return out.filter((x) => x.length);
  }

  auto(t: Task) {
    const n = this.n;
    const b = this.battle;
    switch (t.t) {
      case "hushed":
        this.stack.pop();
        if (!this.rolled.edict) this.stack.push({ t: "crises", seat: t.seat, rolled: false });
        else if (this.kit) this.stack.push({ t: "speak", seat: t.seat });
        return;
      case "chapter": {
        this.glimpsed = [];
        if (!this.halls) break;
        super.auto(t);
        if (this.ball) {
          this.ball = this.discard.splice(0, 2);
          this.seen.push(...this.ball);
        }
        if (this.partners && this.chapter > 1) this.stack.push({ t: "present", seat: this.fate.indexOf("F27"), to: this.partners[0] });
        return;
      }
      case "whisper":
        this.stack.pop();
        return this.inter(t.seat, "SP07");
      case "discontent":
        this.stack.pop();
        for (const r of this.discontent?.splice(0) ?? []) this.restock(r);
        return;
      case "foment":
        this.stack.pop();
        return this.foment(t.chapter);
      case "fought":
        // one hit on a Cadre or a Bunker does nothing
        for (const c of this.cadres) c.worn -= c.worn % 2;
        this.worn = this.worn.map((k) => k - (k % 2));
        break;
      case "volley":
        // Blight is Tough: 2 hits to damage or destroy one
        if (b!.defender !== this.B) break;
        this.stack.pop();
        if (b!.roll.hit > 1) this.stack.push({ t: "hits", on: "ships", n: b!.roll.hit >> 1 });
        return;
      case "outrage":
        // choosing a defender harms them, even with no hits: Disgrace and Feudal Law, after hits and before raids
        if (b && !b.razed.length && b.attacker < n) {
          // the base pops this task first, since Outrage can push one
          super.auto(t);
          if (b.cadre) return;
          if (b.defender === this.F && !b.lone) this.members[b.attacker] = false;
          this.empathize(b.system, b.attacker);
          for (const r of b.feud ?? []) this.outrage(b.attacker, r, null);
          return;
        }
        break;
      case "mug":
        this.stack.pop();
        this.court[t.card].agents.forEach((_, o) => o !== t.seat && (t.of ?? o) === o && this.seizeAgents(t.seat, o, t.card, t.hits));
        return;
      case "surrender":
        this.stack.pop();
        t.hits.forEach((k, o) => this.seizeAgents(o, t.seat, t.card, k));
        return;
      case "siege":
        this.stack.pop();
        if (!t.led || this.leads(t.by, t.card)) this.take(t.by, t.card, t.as);
        return;
      case "heist":
        this.stack.pop();
        return this.heist();
      case "fair":
        this.stack.pop();
        return this.fair(t.seats);
      case "refill": {
        // Conspiracies: the Conspirator who secured may refill with a Guild card of theirs to place a Conspiracy
        const seat = this.securer;
        this.securer = null;
        if (seat === null || !this.boxes(seat).length || !this.players[seat].guild.length) break;
        this.stack.push({ t: "scheme", seat });
        return;
      }
      case "endChapter": {
        // The Arbiter, at the start of scoring
        const seat = this.players.findIndex((p) => this.has(p, "F2403"));
        if (seat >= 0 && !this.arbitrated) {
          this.arbitrated = true;
          this.stack.push({ t: "arbiter", seat, room: this.players.map((q, o) => (o === seat ? 0 : this.empty(q))) });
          return;
        }
        const pirate = this.era === 3 && !this.laughs ? this.fate.indexOf("F12") : -1;
        const can = pirate < 0 ? null : this.grand(pirate);
        if (can?.includes(true)) {
          this.laughs = can;
          this.stack.push({ t: "laugh", seat: pirate, can });
          return;
        }
        const keeper = this.era === 3 ? this.fate.indexOf("F5") : -1;
        if (keeper < 0 || this.fed & 4 || !this.golems.some((g) => g.seat === keeper)) break;
        this.fed |= 4;
        this.stack.push({ t: "feed", seat: keeper, lore: true });
        return;
      }
      case "arrange": {
        // more Golems than open slots, after a city went back to the board: the last ones leave play
        const mine = this.golems.filter((g) => g.seat === t.seat && g.slot !== null);
        for (const g of mine.slice(this.spots(this.players[t.seat]).length)) [g.seat, g.slot] = [null, null];
        break;
      }
      case "rolled":
        // Blight Hunters hit Blight with 1 hit, not 2
        if (b!.defender === this.B) [b!.roll.hit, b!.roll.building] = [this.has(this.players[b!.attacker], "F1305") ? b!.roll.hit : Math.floor(b!.roll.hit / 2), 0];
        if (b!.defender >= n && b!.defender !== this.F) b!.roll.key = 0;
        break;
      case "intercept": {
        this.stack.pop();
        if (!t.rolled || b!.defender === this.B) return;
        const k = this.interception();
        if (k) this.stack.push({ t: "hits", on: "attacker", n: k });
        return;
      }
      case "fateSetup":
        this.stack.pop();
        return this.fateSetup(t.seat);
      case "regent":
        this.stack.pop();
        this.first ??= this.initiative;
        return;
      case "fill":
        this.stack.pop();
        for (let s = 0; s < SYSTEMS; s++) if (TYPE[s] && this.fleet(s)) while (this.buildings[s].includes(null)) this.free(s, "city");
        return;
      case "council":
        this.stack.pop();
        this.tucked = null;
        this.session = false;
        this.court.unshift(this.seated(COUNCIL));
        // Campaign Kit One: First Regent, then the Outlaw's steal, then the Summit
        if (this.kit) this.stack.push({ t: "choose", seat: t.seat }, { t: "call", seat: t.seat }, { t: "crown", seat: t.seat });
        else this.stack.push({ t: "choose", seat: t.seat }, { t: "crown", seat: t.seat }, { t: "call", seat: t.seat });
        return;
      case "event":
        this.stack.pop();
        // Campaign Kit One: an Event card flips the Council to In Session first
        if (this.kit) this.convene();
        this.stack.push({ t: "dice", seat: t.seat }, { t: "call", seat: t.seat });
        return;
      case "crown":
        // Campaign Kit One: a Regent, or anyone when there are none, may take the First Regent title. An Outlaw steals up to the Chapter
        this.stack.pop();
        if (this.kit) {
          if (this.regent[t.seat] || !this.regent.includes(true)) this.stack.push({ t: "throne", seat: t.seat });
          else if (this.first !== null) this.stack.push({ t: "loot", seat: t.seat, n: this.chapter, spared: this.trusted(t.seat) });
          return;
        }
        if (this.regent[t.seat]) this.first = t.seat;
        else if (this.first !== null) this.stack.push({ t: "loot", seat: t.seat, spared: this.trusted(t.seat) });
        return;
      case "dice":
        if (!t.rolled) {
          t.rolled = true;
          return this.cast();
        }
        this.stack.pop();
        this.stack.push(this.rolled.edict ? { t: "edicts", rolled: true } : { t: "crises", seat: t.seat, rolled: true });
        return;
      case "fury":
      case "crises": {
        // Blight Society: a Psionic spares the systems with the Naturalist's Loyal ships
        const society = t.asked ? -1 : this.players.findIndex((_, seat) => this.knows(seat, "F2102") && this.coins(seat, "psionic").length > 0);
        if (society >= 0) {
          t.asked = true;
          this.stack.push({ t: "society", seat: society });
          return;
        }
        if (t.t === "fury") {
          this.stack.pop();
          this.blights(t.cluster);
          this.spared = null;
          return;
        }
        if (!t.cast) {
          this.blights();
          this.spared = null;
          t.asked = t.cast = true;
          if (!t.rolled) this.cast();
          return;
        }
        this.stack.pop();
        // left to right, each card's attached Vox cards before it (rule 18.3.1)
        const vox = this.court
          .flatMap(({ card }) => [...this.attachments.filter((x) => x.under === card).map((x) => x.card), card])
          .filter((card) => card.kind === "vox")
          .map((card): Task => ({ t: "vox", seat: t.seat, card }));
        this.stack.push(...vox.reverse(), ...this.fateCrises().reverse());
        return;
      }
      case "vox":
        this.stack.pop();
        return this.because(t.card.id, () => this.crisis(t.card));
      case "edicts": {
        const { at = 0, rolled } = t;
        this.stack.pop();
        if (!at && this.kit && !rolled) {
          this.stack.push({ t: "edicts", rolled: true });
          return this.cast();
        }
        if (at + 1 < EDICTS.length) this.stack.push({ t: "edicts", at: at + 1 });
        this.stack.push(...this.edict(EDICTS[at]).reverse());
        return;
      }
      case "tops": {
        this.stack.pop();
        const among = this.tops(t.step === "action" ? "starport" : "city");
        if (among.length === 1) this.stack.push({ t: "quorum", seat: among[0], step: t.step });
        // Campaign Kit One: the First Regent breaks the tie
        else if (this.kit && among.length && this.first !== null) this.stack.push({ t: "tiebreak", seat: this.first, step: t.step, among });
        return;
      }
      case "envoys": {
        this.stack.pop();
        const idle = this.court.flatMap((c, i) => (c.card.kind === "guild" && !c.agents.some(Boolean) ? [i] : []));
        // Campaign Kit One: the event die's hex buries the leftmost unagented Guild card, its arrow the rightmost, and its moon all of them
        const gone = !this.kit || this.rolled.symbol === 2 ? idle : this.rolled.symbol === 3 ? idle.slice(0, 1) : idle.slice(-1);
        for (const i of gone) {
          this.bury(this.court.splice(i, 1)[0].card);
          this.refill(i);
        }
        while (this.court.length < (n === 2 ? 4 : 5) && this.courtDeck.length) this.refill(this.court.length);
        return;
      }
      case "demand": {
        this.stack.pop();
        if (t.from !== t.seat) this.favor(t.from, t.seat);
        return;
      }
      case "imperial": {
        this.stack.pop();
        const policy = this.govern[0];
        const regents = this.order().filter((s) => this.regent[s]);
        if (this.fate.includes("F25")) this.advance(this.fate.indexOf("F25"), this.guidance(policy), 2);
        // Council Sympathizer
        if (this.players.some((p) => this.has(p, "RA12"))) {
          const k = policy === "peace" ? -Math.min(1, this.sympathy) : Math.min(1, this.supply.psionic);
          this.sympathy += k;
          this.supply.psionic -= k;
        }
        // Govern with Authority doubles Peace's Power and adds any 1 resource to War's Weapon
        const authority = this.laws.includes("F124");
        const kit = this.kit && !authority;
        // Campaign Kit One, which has no Govern with Authority: Peace pays 2 Power to each Regent the Demand took a Psionic or Relic from, and Escalation places a ship at a starport of each it took a resource from
        const paid = (r: (typeof this.tithes)[number]) => regents.filter((s) => this.tithes[s] === r);
        if (kit && policy === "peace") for (const s of [...paid("psionic"), ...paid("relic")]) this.players[s].power += 2;
        else if (kit && policy === "escalation") {
          const regents = this.order().filter((s) => this.tithes[s] && this.tithes[s] !== "favor" && this.regent[s] && this.fresh.some((_, x) => this.starports(x, s)));
          // with too few to go around, the player with initiative picks the order (rule 22.1.2)
          if (regents.length) this.stack.push({ t: "garrison", seat: this.imperial < regents.length ? this.initiative : t.seat, by: t.seat, regents });
        } else if (policy === "peace") for (const s of regents) this.players[s].power += (authority ? 2 : 1) * this.bonus(this.players[s]);
        else if (policy === "escalation") this.stack.push({ t: "requisition", seat: t.seat });
        else {
          if (authority) for (const s of regents.toReversed()) this.stack.push({ t: "grant", seat: t.seat, to: s });
          // with too few to go around: "you choose which Regents get them" (campaign rulebook of April 2024, p. 21). The kit's card gives nobody the choice (rule 22.1.2)
          if (this.supply.weapon + this.trust.filter((r) => r === "weapon").length < regents.length) this.stack.push({ t: "arms", seat: kit ? this.initiative : t.seat, among: regents, picked: [] });
          else for (const s of regents.toReversed()) this.arm(s);
        }
        return;
      }
      case "intermission":
        this.stack.pop();
        return this.intermission();
      case "resume":
        this.stack.pop();
        // the copy keeps a clone's turn its own
        this.turn = structuredClone(t.turn);
        return;
      case "turn":
        this.spied = this.slipped = this.spirited = this.bodied = this.prepared = this.infiltrated = false;
        if (this.fawned.length) this.fawned = [];
        if (this.walked.length) this.walked = [];
        this.craned = this.judgedCraned = 0;
        if (!this.halls) break;
        if (t.mode === "lead" && this.zeroed === t.seat) this.leadNumber = 0;
        this.zeroed = null;
        super.auto(t);
        // Nectar Dealer, for a card that seized too
        if (this.has(this.players[t.seat], "SO07"))
          for (const x of this.played) if (x.seat === t.seat && !x.card.event && ["mobilization", "administration"].includes(x.card.suit)) this.stack.push({ t: "barter", seat: t.seat });
        return;
      case "next":
        this.stack.pop();
        return this.next();
      case "monopolies":
        this.stack.pop();
        return this.monopolize();
      case "mend": {
        // Guild Struggle's When Secured
        this.stack.pop();
        this.shuffleIn(...this.dredge((c) => c.kind === "guild"));
        return this.bury(t.card);
      }
      case "comply":
        // with no agent for a Favor, the Rival gives the card, unless it's protected
        this.stack.pop();
        if (t.card.keys === 0) return;
        return this.comply(t.seat, t.to, t.card, true);
      case "talks":
        this.stack.pop();
        this.talking = false;
        return;
      case "cartel":
        this.stack.pop();
        return this.cartel(t.seat, "relic", "F311");
      case "scatter":
        this.stack.pop();
        this.disperse(t.agents);
        return;
      case "shatter":
        this.stack.pop();
        if (this.hammer !== null && this.controls(this.hammer, t.seat)) this.shatter(t.seat);
        return;
      case "sate": {
        // no Guild card: the Court's leftmost Guild card with agents goes, and so do its agents
        this.stack.pop();
        const i = this.court.findIndex((c) => c.card.kind === "guild" && c.agents.some(Boolean));
        if (i < 0) return;
        this.court[i].agents.forEach((k, owner) => (this.eaten[owner] = (this.eaten[owner] ?? 0) + k));
        this.court[i].agents.fill(0);
        this.scrapped.push(this.remove(i));
        return;
      }
      case "edict":
        this.stack.pop();
        if (t.id === "F1412") {
          // Rebuke of the Empaths
          if (!this.markers.some((m) => m.box === "empath")) return;
          for (const p of this.players) for (const r of new Set(p.outrage)) this.strip(p, r);
          const to = this.order().filter((seat) => !this.players[seat].outrage.includes("psionic"));
          if (to.length > this.supply.psionic) this.stack.push({ t: "rebuke", seat: this.initiative, to });
          else for (const seat of to) this.gain(seat, "psionic");
          return;
        }
        // Peace Dividends: the First Regent's Empire-controlled systems count under a Policy of Peace
        this.players.forEach((p, seat) => {
          for (let s = 0; s < SYSTEMS; s++) if (this.peace[cluster(s)] && (this.fresh[s][this.E] ? this.first === seat && this.govern[0] === "peace" : this.controller(s) === seat)) p.power += 2;
        });
        // Campaign Kit One: then the Peacekeeper places a ship at each gate at Peace
        if (this.kit) {
          const keeper = this.fate.indexOf("F15");
          const gates = this.peace.flatMap((on, c) => (on ? (this.spot(4 * c) ?? []) : []));
          if (keeper < 0) return;
          if (gates.length <= this.players[keeper].ships) for (const s of gates) this.place(keeper, s, 1);
          else this.stack.push({ t: "dividends", seat: keeper, gates });
        }
        return;
      case "verdict":
        this.stack.pop();
        return this.verdict();
      case "finish":
        this.stack.pop();
        this.unmask();
        return this.finish(t.seats);
      case "panic":
        this.stack.pop();
        return this.panicked(t.card);
      case "lords": {
        // Lords Gain Power: the Lord gains 3, then may influence or secure the card with the Fief's Court token
        this.stack.pop();
        const lord = this.lord(t.cluster);
        if (lord === null) return;
        this.players[lord].power += 3;
        const x = this.courts.find((x) => x.fief === t.cluster);
        if (x && this.court.some((c) => c.card === x.card)) this.stack.push({ t: "fealty", seat: lord, card: x.card });
        return;
      }
      case "poach":
        t.rivals.shift();
        if (!t.rivals.length) this.stack.pop();
        return;
      case "outlaws":
        this.stack.pop();
        this.flipTitles();
        return;
    }
    super.auto(t);
  }

  apply(c: Choice): void {
    const t = this.stack.at(-1)!;
    if (t && "seat" in t && this.peace.includes(true)) {
      const { seat } = t;
      const harm = this.strife(seat, c);
      if (harm && this.breaches(seat, ...harm) && this.coins(seat, "weapon").length > 1) return void this.stack.push({ t: "extort", seat, r: "weapon", paid: true, then: c });
    }
    if (t?.t === "heed" && (c.kind === "influence" || c.kind === "build")) return this.answer(t, c.kind === "build" ? c.system : c.card);
    const n = this.n;
    // Highborn's gains wait to be arranged, but one that can go on a card is asked about now
    if (t?.t === "hoard" && c.kind === "gain" && this.stows(t.seat, c.resource)) return this.gain(t.seat, c.resource);
    switch (c.kind) {
      case "guide":
        if (c.flagship) this.flagship[c.owner!]!.system = c.to;
        break;
      case "mulligan": {
        if (!c.redraw) break;
        this.stack.pop();
        const p = this.players[(t as { seat: number }).seat];
        const rest = p.hand.filter((x) => !x.event);
        p.hand = [...p.hand.filter((x) => x.event), ...this.facedown(rest.length).splice(-rest.length)];
        this.discard.unshift(...rest);
        return;
      }
      case "event": {
        const { seat } = t as { seat: number };
        this.stack.pop();
        const p = this.players[seat];
        p.hand = p.hand.filter((x) => !same(x, c.card));
        this.played.push({ seat, card: c.card, up: true });
        const lead = this.lead!;
        // Campaign Kit One: "or the Imperial Council was secured this round", so even one that flipped back
        const live = !this.events && this.tucked === null && !(this.kit && this.returned);
        this.events++;
        this.log?.(`${seat} plays an Event`);
        this.stack.push({ t: "turn", seat, card: c.card, suit: lead.suit, pips: live ? lead.pips : 0, mode: "event" });
        // the initiative icon the 7s have
        if (c.card.machine && this.canSeize(seat)) this.seizes(seat);
        else this.stack.push({ t: "seize", seat });
        return;
      }
      case "fate": {
        // chosen secretly, then revealed together
        const { seat } = t as { seat: number };
        this.stack.pop();
        this.picked[seat] = c.fate;
        if (this.stack.some((x) => x.t === "fate")) return;
        this.picked.forEach((fate, seat) => {
          const old = this.fate[seat];
          this.fate[seat] = fate;
          if (old === null) this.objective[seat] = this.start(fate, 1);
          else if (old !== fate) {
            // Switching Fates: the Favors they have go back to their Rivals
            this.log?.(`${seat} switches Fate to ${fate}`);
            this.disperse(this.favors[seat]);
            this.forsake(seat);
            // the Radical's pieces out of play are scrapped
            if (old === "F26") {
              this.reserved = null;
              for (const c of this.cadres) if (c.at === null) c.by = -1;
            }
          }
        });
        this.picked = [];
        return;
      }
      case "settle": {
        const { seat } = t as { seat: number };
        this.stack.pop();
        this.place(seat, c.system, 3);
        this.found(seat, c.system, c.piece, false);
        if (c.piece === "city") this.fit(seat);
        this.gain(seat, TYPE[c.system]!);
        return;
      }
      case "plunder": {
        this.stack.pop();
        const r = c.resource ?? TYPE[this.battle!.system]!;
        const seat = this.battle!.attacker;
        const tapped = this.discontent?.includes(r);
        // "This counts as stealing" (15.2.4)
        if (tapped && this.supply[r]) this.stack.push({ t: "source", seat, r, stolen: true });
        else if (tapped) this.siphon(seat, r, true);
        else if (this.supply[r]) {
          this.supply[r]--;
          this.stolen(seat, r);
        }
        return;
      }
      case "spend": {
        // the Pirate's Resolution, between Acts: each spend is its own Prelude, so ships build past a turn's limits
        if (t.t === "stash")
          this.turn = {
            seat: t.seat,
            suit: "construction",
            pips: 0,
            mode: "pivot",
            prelude: true,
            weapon: false,
            taxed: [],
            built: [],
            spent: this.turn?.spent ?? [],
            preludes: 0,
            secured: [],
            fenced: 0,
            summoned: false,
          };
        const turn = this.turn!;
        const r = this.loot(turn.seat, c.slot)!;
        // the Pacifist: "each Psionic you spend in your Prelude while Empath is declared", Loyal Empaths' too (card FAQ)
        if ((HRF || r === "psionic" || c.as === "psionic") && this.fate[turn.seat] === "F14" && this.markers.some((m) => m.box === "empath")) this.advance(turn.seat, 1, 2);
        if (c.slot < WELL) break;
        turn.spent.push(this.vacate(turn.seat, c.slot));
        turn.preludes++;
        if (c.empty) return;
        if (c.as === "weapon") turn.weapon = true;
        else this.stack.push({ t: "free", seat: turn.seat, allowed: this.grants(c.as), may: true });
        return;
      }
      case "liberate": {
        const { seat } = t as { seat: number };
        this.stack.pop();
        this.convert(c.system, c.slot, this.F);
        this.freed(t.t === "freeing" ? null : seat);
        // Campaign Kit One's Free States Revolt: any number of resources of the city's types
        if (this.kit && t.t === "song") {
          for (const r of TYPE[c.system] ? [TYPE[c.system]!] : this.gateTypes(c.system)) this.stack.push({ t: "revolt", seat, r, left: this.supply[r] });
          return;
        }
        if (t.t === "song") this.stack.push({ t: "initiative", seat, cause: t.cause });
        return;
      }
      case "summit": {
        const { seat } = t as { seat: number };
        this.stack.pop();
        this.log?.(`${seat} calls a Summit`);
        this.agreed = false;
        this.lent = Array.from({ length: n }, () => []);
        this.forced = [];
        this.shared = [];
        this.stack.push({ t: "talks", seat, passes: 0, made: Array(n).fill(0), ...(this.kit && { caller: seat, had: this.favors[seat].slice() }) }, { t: "order", seat, left: false, revived: false });
        return;
      }
      case "resolve": {
        const { seat } = t as { seat: number };
        this.stack.pop();
        this.stack.push(c.what === "edicts" ? { t: "edicts" } : { t: "crises", seat, rolled: false });
        return;
      }
      case "loot": {
        const { seat } = t as { seat: number };
        if (t.t === "loot" && t.n) t.n--;
        this.trust.splice(this.trust.indexOf(c.resource), 1);
        const first = this.players[this.first!];
        first.power--;
        return this.stolen(seat, c.resource);
      }
      case "petition":
        return this.convene();
      case "laugh":
        this.stack.pop();
        this.laughs = c.says;
        return;
      case "leave":
        if (t.t === "rebel") {
          this.stack.pop();
          this.rebels[t.seat] = true;
          return;
        }
        if (t.t === "order") t.left = true;
        else this.stack.pop();
        return this.outlaw((t as { seat: number }).seat);
      case "outrage":
        if (t.t !== "seize") break;
        this.stack.pop();
        this.seizes(t.seat);
        return this.outrage(t.seat, c.resource, null);
      case "parade": {
        const { seat } = t as { seat: number };
        this.stack.pop();
        if (t.t === "dividends") {
          this.stack.push({ ...t, gates: t.gates.toSpliced(t.gates.indexOf(c.system), 1) });
          return this.place(seat, c.system, 1);
        }
        if (t.t === "looms") {
          const k = Array.from({ length: 4 }, (_, j) => cluster(c.system) * 4 + j).reduce((x, s) => x + this.ships(s, this.B), 0);
          return this.place(seat, c.system, k);
        }
        return this.place(seat, c.system, Math.min(2, this.players[seat].ships));
      }
      case "lead":
      case "play": {
        // the Partisan's Act II: "each time you play an action card while you have the initiative"
        if (c.kind === "lead" && this.fate[this.initiative] === "F6") this.advance(this.initiative, 1, 2);
        if (this.halls) {
          const seat = c.kind === "lead" ? this.initiative : (t as { seat: number }).seat;
          if (this.fate[seat] === "F27") this.advance(seat, c.kind === "lead" ? 1 : c.mode === "surpass" ? 2 : 0, 2);
          if (c.kind === "lead" && this.partners && this.spotlights.reduce((x, k) => x + k, 0) < 6) this.spotlights[seat]++;
        }
        if (!c.card.faithful) break;
        // the hand's copy turns to the side played
        const seat = c.kind === "lead" ? this.initiative : (t as { seat: number }).seat;
        const p = this.players[seat];
        p.hand = p.hand.map((x) => (x.faithful && x.number === c.card.number ? c.card : x));
        return super.apply(c);
      }
      case "golem": {
        const seat = this.turn!.seat;
        const g = this.golems[c.golem];
        g.awake = false;
        this.log?.(`${seat} spends the ${GOLEMS[g.kind]} Golem`);
        this.advance(this.fate.indexOf("F5"), 2);
        this.stack.push({ t: "golemAct", seat, golem: c.golem });
        this.stack.push({ t: "lodge", seat, golem: c.golem });
        return;
      }
      case "smite": {
        const { seat } = t as { seat: number };
        this.stack.pop();
        const owners = this.smites(seat, c.system);
        this.ceasefire(seat, c.system, owners);
        for (const owner of owners) while (this.damaged[c.system][owner]) this.hit(c.system, owner, "damaged", seat);
        return;
      }
      case "passage":
        this.stack.pop();
        return this.breach(c.system);
      case "move": {
        if (t.t !== "golemAct" && t.t !== "storm") break;
        if (t.t === "golemAct") this.stack.pop();
        this.rode = false;
        return this.hop(t.seat, c, t.t === "golemAct", 0, this.drives(t.seat, c));
      }
      case "salve":
        if (t.t === "drones") this.stack.pop();
        this.fresh[c.system][c.owner]++;
        this.damaged[c.system][c.owner]--;
        return;
      case "refit": {
        if (t.t !== "golemAct" && t.t !== "drones") break;
        const owner = c.owner ?? (t.t === "drones" ? this.battle!.attacker : t.seat);
        if (t.t === "drones") this.stack.pop();
        else t.refitted = [...(t.refitted ?? []), owner];
        const f = this.flagship[owner]!;
        (c.armor ? f.armor : f.upgrades)[c.slot]!.damaged = false;
        return;
      }
      case "flagship": {
        const { seat } = t as { seat: number };
        // the 3 ships first, then the Flagship anywhere with Loyal pieces
        if (!this.fresh.some((row) => row[seat]) && !this.damaged.some((row) => row[seat]) && this.players[seat].ships) return this.place(seat, c.system, 3);
        this.stack.pop();
        this.fresh[c.system][seat]++;
        this.flagship[seat] = { system: c.system, upgrades: Array(6).fill(null), armor: Array(6).fill(null) };
        this.log?.(`${seat} gains a Flagship at ${name(c.system)}`);
        // Loyal buildings on the map become Free
        this.buildings.forEach((bs, s) =>
          bs.forEach((b, i) => {
            if (b?.owner !== seat) return;
            this.convert(s, i, this.F);
            if (b.kind === "city") this.freed(seat);
          }),
        );
        return this.equip(seat);
      }
      case "flip": {
        const seat = this.turn!.seat;
        this.turn!.preludes++;
        this.witnesses.splice(this.witnesses.indexOf(c.system), 1);
        this.minted++;
        this.well++;
        this.stack.push({ t: "declare", seat, ambitions: ["empath"] });
        return;
      }
      case "station": {
        const task = t as Extract<Task, { t: "replenish" }>;
        task.placed = [...task.placed, c.system];
        return this.place(task.seat, c.system, 1);
      }
      case "fawn": {
        const { seat, card } = t as Extract<Task, { t: "sycophants" }>;
        this.stack.pop();
        this.fawned = [...this.fawned, card];
        return this.place(seat, c.system, Math.min(2, this.players[seat].ships));
      }
      case "battle":
        if (t.t !== "resist") break;
        this.stack.pop();
        return this.act(t.seat, c, false);
      case "banner":
        this.turn!.preludes++;
        this.banners.push(this.flagship[this.turn!.seat]!.system);
        this.herald = this.turn!.seat;
        return;
      case "clue":
        if (this.kit) break;
        this.turn!.preludes++;
        return this.uncover(this.turn!.seat, c.slot);
      case "slipstream": {
        const seat = this.turn!.seat;
        this.turn!.preludes++;
        this.rode = false;
        const owner = c.by ?? seat;
        if (owner === seat) this.slipped = true;
        this.turn!.drives = [...(this.turn!.drives ?? []), owner];
        const move = { kind: "move" as const, from: this.flagship[owner]!.system, to: c.to, fresh: c.fresh, damaged: c.damaged, ...(c.imperial && { imperial: c.imperial }), ...(c.judged && { judged: c.judged }) };
        this.drive = true;
        this.hop(seat, c.flagship ? { ...move, flagship: true } : move, true, 0, this.drives(seat, c));
        this.drive = false;
        return;
      }
      case "break": {
        const { seat, system, owner = seat } = t as Extract<Task, { t: "break" }>;
        this.stack.pop();
        return this.smash(owner, system, c.slot);
      }
      case "precede": {
        const { redeemer } = t as Extract<Task, { t: "precede" }>;
        this.stack.pop();
        const holder = this.players.findIndex((p) => this.has(p, "F311"));
        if (c.cartel) this.cartel(holder, "relic", "F311");
        else this.stack.push({ t: "cartel", seat: holder });
        if (this.owned(redeemer, "relic")) this.stack.push({ t: "relics", seat: redeemer });
        return;
      }
      case "lodge": {
        const { golem } = t as Extract<Task, { t: "lodge" }>;
        this.stack.pop();
        return this.receive(c.to, golem, c.slot);
      }
      case "snatch": {
        if (t.t === "speak") {
          this.stack.pop();
          this.receive(t.seat, c.golem);
          if (t.seat !== this.hearth()) this.stack.push({ t: "arrange", seat: t.seat });
          return;
        }
        const { attacker, defender } = this.battle!;
        this.rumored(attacker, defender);
        (t as { keys: number }).keys -= this.ransom(c.golem);
        this.receive(attacker, c.golem);
        if (attacker !== this.hearth() && !this.stack.some((x) => x.t === "arrange" && x.seat === attacker)) this.stack.push({ t: "arrange", seat: attacker });
        return;
      }
      case "shed": {
        const { seat } = t as { seat: number };
        const g = this.golems[c.golem];
        [g.awake, g.slot] = [false, null];
        if (t.t === "shed") this.stack.splice(this.stack.lastIndexOf(t), 1);
        this.fit(seat);
        if (t.t === "overflow" && !this.players[seat].extra.length) this.stack.splice(this.stack.lastIndexOf(t), 1);
        this.stack.push({ t: "lodge", seat, golem: c.golem });
        return;
      }
      case "arrange":
        c.golems?.forEach((slot, j) => (this.golems.filter((g) => g.seat === (t as { seat: number }).seat && g.slot !== null)[j].slot = slot));
        break;
      case "enlist":
        this.stack.pop();
        this.regent[(t as { seat: number }).seat] = true;
        if (t.t === "throne") this.reign(t.seat);
        return;
      case "mug": {
        const task = t as Extract<Task, { t: "mug" }>;
        task.hits--;
        return this.seizeAgents(task.seat, c.of, task.card, 1);
      }
      case "surrender": {
        const task = t as Extract<Task, { t: "surrender" }>;
        task.hits = task.hits.map((k, o) => k - +(o === c.to));
        return this.seizeAgents(c.to, task.seat, task.card, 1);
      }
      case "ready": {
        const turn = this.turn!;
        this.endPrelude();
        turn.ready = true;
        const own = this.minds(turn, true)!;
        this.stack.push({ t: "resume", turn }, { t: "free", seat: own.seat, allowed: ACTIONS[turn.suit], bare: true });
        this.turn = own;
        return;
      }
      case "fee": {
        const task = t as Extract<Task, { t: "fee" }>;
        this.stack.pop();
        const at = this.items(task.seat).findIndex((group) => group.some((x) => x.what === c.what && x.owner === c.owner && x.k === c.k));
        const p = this.players[task.seat];
        const left = this.items(task.seat).length;
        if (c.what === "resource") {
          const r = this.vacate(p.seat, c.k);
          // spent in the Prelude, the resource waits for it to end
          if (this.turn!.prelude) this.turn!.spent.push(r);
          else this.expend(r);
        } else if (c.what === "captive") {
          this.parole(p.seat, c.owner, c.k);
          this.restore(c.owner, c.k);
        } else this.relinquish(p.seat, c.owner, c.k);
        const gone = this.items(task.seat).length < left;
        if (task.left > 1) this.stack.push({ ...task, left: task.left - 1, from: gone ? at : at + 1 });
        return;
      }
      case "forge": {
        const { seat } = t as { seat: number };
        this.stack.pop();
        this.log?.(`${seat} draws ${c.card.event ? "the Machine's Event" : label(c.card)}`);
        this.forged.push(c.card);
        this.seen.push(c.card);
        this.players[seat].hand.push(c.card);
        this.advance(this.fate.indexOf("F30"), 3, 3);
        return;
      }
      case "entrust":
        this.stack.pop();
        this.log?.(`${(t as { seat: number }).seat} gives ${c.card} to ${c.to}`);
        this.players[c.to].guild.push(
          ...this.duty!.splice(
            this.duty!.findIndex((x) => x.id === c.card),
            1,
          ),
        );
        return;
      case "endorse":
        this.stack.pop();
        [this.first, this.initiative] = [c.to, c.to];
        return;
      case "tribute":
        this.stack.pop();
        return this.favor(c.from, (t as { seat: number }).seat);
      case "rise":
        this.stack.pop();
        if (t.t === "congress") return this.rise("RA20");
        this.convene();
        return this.rise("RA05");
      case "mutiny":
        this.stack.pop();
        for (let s = 0; s < SYSTEMS; s++) {
          if (!this.freestate(s)) continue;
          this.imperial += this.damaged[s][this.E];
          [this.fresh[s][this.E], this.damaged[s][this.E]] = [0, this.fresh[s][this.E]];
        }
        return;
      case "reserve": {
        this.stack.pop();
        const other = c.card === "RA07" ? "RA08" : "RA07";
        this.issue(HALLS_CARDS[c.card]);
        this.reserved = HALLS_CARDS[other];
        return;
      }
      case "tap": {
        const { seat, r, stolen } = t as Extract<Task, { t: "source" }>;
        this.stack.pop();
        if (c.discontent) return this.siphon(seat, r, stolen);
        if (!stolen) return super.gain(seat, r);
        this.supply[r]--;
        return this.stolen(seat, r);
      }
      case "pledge": {
        const { seat, a } = t as Extract<Task, { t: "pledge" }>;
        return this.pledge(a, this.vacate(seat, c.slot));
      }
      case "unpledge":
        return this.unpledge((this.stack.pop() as Extract<Task, { t: "unpledge" }>).a, c.resource);
      case "foremost": {
        const { radical, chapter, empty } = this.stack.pop() as Extract<Task, { t: "foremost" }>;
        return this.stir(radical, chapter, empty, c.first);
      }
      case "canvass": {
        const task = t as Extract<Task, { t: "canvass" }>;
        task.left = task.left.slice(1);
        if (!task.left.length) this.stack.pop();
        if (!c.box) return this.siphon(task.seat, c.resource);
        this.discontent!.splice(this.discontent!.indexOf(c.resource), 1);
        return this.pledge(c.box, c.resource);
      }
      case "regime":
        this.stack.pop();
        this.regime = c.policy;
        return;
      case "shape":
        return this.shape((t as { seat: number }).seat, c.policy);
      case "pardon":
        return this.pardon((t as { seat: number }).seat);
      case "honor":
        this.senior[(t as { seat: number }).seat] = true;
        return;
      case "proclaim":
        this.stack.pop();
        this.log?.(`${(t as { seat: number }).seat} proclaims ${c.edict}`);
        this.crier = this.crier.filter((id) => id !== c.edict);
        this.laws.push(c.edict);
        return;
      case "heed": {
        const task = t as Extract<Task, { t: "heed" }>;
        this.stack.pop();
        this.log?.(`${task.seat} uses ${c.card}`);
        for (const at of this.calls(task)) this.answer(task, at);
        return;
      }
      case "infiltrate": {
        const turn = this.turn!;
        this.infiltrated = true;
        turn.preludes++;
        if (c.slot !== undefined) turn.spent.push(this.vacate(turn.seat, c.slot));
        return this.infiltrate(turn.seat, c.from, c.card);
      }
      case "expose": {
        const { seat } = t as { seat: number };
        this.stack.pop();
        return this.expose(seat, c.of);
      }
      case "dance":
        this.log?.(`${(t as { seat: number }).seat} passes the initiative to ${c.to}`);
        this.stack.pop();
        this.initiative = c.to;
        if (this.stack.at(-1)!.t === "lead") this.zeroed = c.to;
        return this.handed((t as { seat: number }).seat);
      case "waltz": {
        const { seat } = t as { seat: number };
        if (t.t === "talks") {
          t.made = t.made.with(seat, t.made[seat] + 1);
          t.passes = 0;
          t.seat = (seat + 1) % n;
        } else this.stack.pop();
        const p = this.players[seat];
        this.log?.(`${seat} swaps ${label(c.give)} for ${label(c.take)} in the Grand Ball`);
        p.hand = [...p.hand.filter((x) => !same(x, c.give)), c.take];
        this.ball = [...this.ball!.filter((x) => !same(x, c.take)), c.give];
        this.seen.push(c.give);
        this.glimpsed.push({ by: -1, of: seat, cards: [c.take] });
        return;
      }
      case "beckon": {
        const { seat } = t as { seat: number };
        this.stack.pop();
        this.log?.(`${seat} names ${c.card.event ? "an Event" : label(c.card)}`);
        const holder = this.order().find((s) => s !== seat && this.players[s].hand.some((x) => (c.card.event ? x.event : twin(x, c.card))));
        if (holder !== undefined) {
          const { hand } = this.players[holder];
          const [card] = hand.splice(
            hand.findIndex((x) => (c.card.event ? x.event : twin(x, c.card))),
            1,
          );
          this.players[seat].hand.push(card);
          this.glimpsed.push({ by: -1, of: seat, cards: [card] });
          this.log?.(`${holder} gives it to ${seat}`);
        }
        this.players[holder ?? seat].hand.push(...this.facedown(1).splice(0, 1));
        return;
      }
      case "barter": {
        const { seat } = t as { seat: number };
        this.stack.pop();
        const [give, take] = [this.withdraw(seat, c.give, c.slot), this.withdraw(c.from, c.take, c.at)];
        this.hold(c.from, give);
        this.hold(seat, take);
        this.log?.(`${seat} swaps ${c.give} for ${c.take} with ${c.from}`);
        return;
      }
      case "couple":
        this.stack.pop();
        this.partners = [c.current, c.future];
        this.log?.(`${(t as { seat: number }).seat} takes ${c.current} as Current Partner and ${c.future} as Future Partner`);
        return;
      case "present": {
        const { seat, to, k } = t as Extract<Task, { t: "present" }>;
        this.stack.pop();
        const mine = this.players[seat].hand;
        const i = mine.findIndex((x) => same(x, c.card));
        if (k === undefined) return void this.stack.push({ t: "present", seat: to, to: seat, k: i });
        const theirs = this.players[to].hand;
        const [a] = mine.splice(i, 1);
        const [b] = theirs.splice(k, 1);
        mine.push(b);
        theirs.push(a);
        this.glimpsed.push({ by: to, of: seat, cards: [b] }, { by: seat, of: to, cards: [a] });
        this.log?.(`${to} and ${seat} pass each other a card`);
        return;
      }
      case "jam":
        this.log?.(`${(t as { seat: number }).seat} plays SP02`);
        this.stack.pop();
        this.jammed = true;
        return;
      case "heist": {
        const { guild } = this.players[c.from];
        const i = guild.findIndex((x) => x.id === "BC22");
        if (c.first) return this.pinch(guild[i].spy!, c.from, i);
        this.stack.pop();
        return this.heist();
      }
      case "ambush": {
        const { seat, card, by } = t as Extract<Task, { t: "mob" }>;
        this.stack.pop();
        return this.clash(seat, card, by);
      }
      case "search": {
        const { seat } = t as { seat: number };
        this.stack.pop();
        this.players[seat].guild.push(...(c.discard ? this.courtDiscard : this.courtDeck).splice(c.card, 1));
        if (!c.discard) this.shuffleIn();
        return;
      }
      case "gift": {
        const { seat } = t as { seat: number };
        this.stack.pop();
        const [card] = this.players[seat].guild.splice(c.card, 1);
        const left = (seat + 1) % n;
        this.players[left].guild.push(card);
        this.gifts.push(card);
        return;
      }
      case "summon": {
        const { seat } = t as { seat: number };
        this.stack.pop();
        this.stack.push({ t: "comply", seat: c.from, to: seat, card: this.players[c.from].guild[c.card] });
        return;
      }
      case "comply": {
        const d = t as Extract<Task, { t: "comply" }>;
        this.stack.pop();
        return this.comply(d.seat, d.to, d.card, c.give);
      }
      case "boon": {
        const { from, to, rest } = this.stack.pop() as Extract<Task, { t: "boon" }>;
        this.bestowed(from, to, c.of);
        return this.boons(rest);
      }
      case "doctrine":
        this.stack.pop();
        this.doctrine = this.doctrine === "zeal" ? "wisdom" : "zeal";
        return;
      case "uproot": {
        const { seat } = t as Extract<Task, { t: "resettle" }>;
        this.stack.pop();
        const f = this.flagship[seat]!;
        for (const x of [...f.upgrades, ...f.armor]) if (x) this.restore(seat, PIECE[x.kind]);
        if (this.players[seat].ships) this.players[seat].ships--;
        else this.fresh[f.system][seat]--;
        this.flagship[seat] = null;
        this.stack.push({ t: "replenish", seat, placed: [], loyal: true }, { t: "homestead", seat, piece: "starport" }, { t: "homestead", seat, piece: "city" });
        return;
      }
      case "homestead": {
        const { seat, piece } = t as Extract<Task, { t: "homestead" }>;
        this.stack.pop();
        const was = this.buildings[c.system][c.slot];
        if (was) {
          this.replaced(c.system, c.slot);
          this.restore(was.owner, PIECE[was.kind]);
        }
        const p = this.players[seat];
        if (piece === "city") p.cities--;
        else p.starports--;
        this.buildings[c.system][c.slot] = { owner: seat, kind: piece, damaged: false };
        if (piece === "city") this.fit(seat);
        return;
      }
      case "court": {
        const { card } = t as Extract<Task, { t: "court" }>;
        this.stack.pop();
        this.courts.push({ card, fief: c.fief });
        return;
      }
      case "sow": {
        const { seat } = t as Extract<Task, { t: "sow" }>;
        this.stack.pop();
        this.players[seat].agents--;
        this.players[c.rival].outrage.push(c.resource);
        this.sown.push({ seat, on: c.rival, r: c.resource });
        return;
      }
      case "scheme": {
        const { seat } = t as Extract<Task, { t: "scheme" }>;
        this.stack.pop();
        const { i } = this.stack.pop() as Extract<Task, { t: "refill" }>;
        const p = this.players[seat];
        this.court.splice(i, 0, { card: p.guild.splice(c.card, 1)[0], agents: Array<number>(this.n).fill(0) });
        this.stack.push({ t: "plot", seat, box: c.box });
        return;
      }
      case "dread": {
        const { seat } = t as Extract<Task, { t: "dread" }>;
        this.stack.pop();
        const fawned = this.fawned;
        this.fawned = SYCOPHANTS;
        this.outrage(seat, c.resource, null);
        this.fawned = fawned;
        return this.place(seat, c.system, 2);
      }
      case "bestow": {
        const a = t as Extract<Task, { t: "arbiter" }>;
        if (c.what !== "resource") return this.hand(a.seat, c.to, c.what, c.owner, c.k);
        const r = this.vacate(a.seat, c.k);
        if (!this.unlimited(c.to, r)) a.room = a.room.map((k, o) => (o === c.to ? k - 1 : k));
        return this.hold(c.to, r);
      }
      case "fairness": {
        (t as { keys: number }).keys--;
        return this.hand(c.from, this.battle!.attacker, c.what, c.owner, c.k);
      }
      case "society": {
        const { seat } = t as Extract<Task, { t: "society" }>;
        this.stack.pop();
        this.expend(this.vacate(seat, c.slot));
        this.spared = seat;
        return;
      }
      case "fief":
        if (t.t !== "fief") break;
        this.stack.pop();
        return this.enfeoff(t.seat, c);
      case "commonwealth":
        this.stack.pop();
        this.commonwealth = (t as Extract<Task, { t: "commonwealth" }>).ambition;
        return;
      case "armistice":
        this.stack.pop();
        this.attachments.push({ under: this.court[c.card].card, card: FATE_CARDS[ARMISTICES[--this.armistices]] });
        this.issued++;
        return;
      case "drift":
        if (t.t !== "herd") break;
        this.stack.pop();
        this.drift(c);
        {
          // Witnesses may still choose to come along
          const tag = this.stack.at(-1)?.t === "tag" ? this.stack.pop()! : null;
          if (this.stack.at(-1)?.t === "catapult") this.apply({ kind: "stop" });
          if (tag) this.stack.push(tag);
        }
        return;
      case "defect": {
        const { of } = t as Extract<Task, { t: "replace" }>;
        const row = (c.damaged ? this.damaged : this.fresh)[c.system];
        row[this.E]--;
        row[of]++;
        this.imperial++;
        this.players[of].ships--;
        return;
      }
      case "tag": {
        const { from, to } = t as Extract<Task, { t: "tag" }>;
        this.stack.pop();
        for (let k = 0; k < c.k; k++) this.witnesses[this.witnesses.indexOf(from)] = this.spot(to)!;
        return;
      }
      case "scatter": {
        const task = t as Extract<Task, { t: "scatter" }>;
        const owner = task.agents.findIndex(Boolean);
        this.court[c.card].agents[owner]++;
        task.agents = task.agents.map((k, o) => (o === owner ? k - 1 : k));
        if (!task.agents.some(Boolean)) this.stack.pop();
        return;
      }
      case "shelve": {
        const { i } = t as Extract<Task, { t: "librarians" }>;
        this.stack.pop();
        this.attachments.push({ under: this.court[i].card, card: this.loreDeck.pop()! });
        this.issued++;
        return;
      }
      case "shelf": {
        const { seat } = t as { seat: number };
        this.stack.pop();
        if (t.t === "storms") {
          const x = this.attachments.find((x) => x.card.id === "F2206");
          if (x) x.under = this.court[c.card].card;
          return;
        }
        const p = this.players[seat];
        this.attachments.push({
          under: this.court[c.card].card,
          card: p.guild.splice(
            p.guild.findIndex((x) => x.id === "F513"),
            1,
          )[0],
        });
        return;
      }
      case "reprisal": {
        const { seat, card } = t as Extract<Task, { t: "reprisal" }>;
        this.stack.pop();
        this.bury(card);
        if (!c.imperial) return this.reprisal(4 * c.cluster, 4 * c.cluster + 4);
        if (this.navy(c.cluster)) this.ceasefire(seat, 4 * c.cluster, [this.E]);
        for (let s = 4 * c.cluster; s < 4 * c.cluster + 4; s++) {
          const [fresh, damaged] = [this.fresh[s][this.E], this.damaged[s][this.E]];
          for (let k = 0; k < damaged; k++) this.hit(s, this.E, "damaged", seat);
          for (let k = 0; k < fresh; k++) this.hit(s, this.E, "fresh", seat);
        }
        return;
      }
      case "insiders": {
        const { seat } = t as Extract<Task, { t: "insiders" }>;
        this.stack.pop();
        if (!this.session) return this.convene();
        this.court.find((x) => x.card.kind === "council")!.agents[seat]++;
        this.players[seat].agents--;
        return;
      }
      case "cluster":
        if (t.t !== "defectors") break;
        this.stack.pop();
        this.defect(c.cluster);
        // the Steward's Imperial Defectors: "Bury or discard this card."
        if (STEWARD.includes(t.card.print!)) this.stack.push({ t: "inter", seat: t.seat, card: t.card });
        else this.bury(t.card);
        return;
      case "inter":
        this.stack.pop();
        if (t.t === "inter") c.bury ? this.bury(t.card) : this.ditch(t.card);
        return;
      case "influence":
      case "secure": {
        if (t.t === "sway" || (t.t === "fealty" && c.kind === "influence")) {
          this.stack.pop();
          this.players[t.seat].agents--;
          this.court[c.card].agents[t.seat]++;
          return;
        }
        if (t.t === "fealty") {
          this.stack.pop();
          return this.secure(t.seat, c.card, "captives");
        }
        if (t.t !== "bargain") break;
        if (c.kind === "secure") {
          this.stack.pop();
          return this.secure(t.seat, c.card, "captives");
        }
        t.n--;
        this.players[t.seat].agents--;
        this.court[c.card].agents[t.seat]++;
        return;
      }
      case "hush": {
        const { seat } = t as { seat: number };
        this.stack.pop();
        // Campaign Kit One: the turn goes on. Edicts steal an Awake Golem
        if (this.kit) {
          this.stack.push({ t: "hushed", seat });
          return this.cast(seat);
        }
        // the turn ends: one not begun leaves the stack, and one under way loses its pips and Prelude
        const i = this.stack.findLastIndex((x) => x.t === "turn" && x.seat === seat);
        if (i >= 0) this.stack.splice(i, 1);
        else if (this.turn?.seat === seat) {
          this.endPrelude();
          this.turn.pips = 0;
        }
        this.golems.forEach((g, k) => g.seat !== null && g.seat !== seat && (c.golems ?? [k]).includes(k) && this.receive(seat, k));
        this.stack.push({ t: "hushed", seat });
        return this.cast(seat);
      }
      case "gain": {
        if (t.t === "liaison") {
          this.stack.pop();
          // only the Copy's own action, not Faithful Disciples' extra one (F802 FAQ)
          if (this.turn) this.turn.liaised = true;
          return this.gain(t.seat, c.resource);
        }
        if (t.t === "revolt") {
          t.left--;
          return this.gain(t.seat, c.resource);
        }
        if (t.t === "unmonopoly") {
          this.stack.pop();
          this.monopolies[RESOURCES.indexOf(c.resource)] = null;
          return;
        }
        if (t.t === "golemAct") {
          this.stack.pop();
          return this.gain(t.seat, c.resource);
        }
        if (t.t !== "league") break;
        this.supply[c.resource]--;
        this.league.push(c.resource);
        if (!--t.n) this.stack.pop();
        return;
      }
      case "hand": {
        const { seat, to } = t as Extract<Task, { t: "inform" }>;
        this.stack.pop();
        this.players[seat].hand = this.players[seat].hand.filter((x) => !same(x, c.card));
        this.players[to].hand = [...this.players[to].hand, c.card];
        return;
      }
      case "export": {
        const { seat } = t as { seat: number };
        const p = this.players[seat];
        for (const i of c.slots) [this.supply[p.slots[i]!], p.slots[i]] = [this.supply[p.slots[i]!] + 1, null];
        return this.advance(seat, 2);
      }
      case "portal":
        this.stack.pop();
        this.portal = c.system;
        return;
      case "unclue":
        this.stack.pop();
        this.clues.splice(c.clue, 1);
        return;
      case "captive": {
        if (!c.ship) return super.apply(c);
        const { seat, as } = t as Extract<Task, { t: "captives" }>;
        this.parole(seat, c.owner, SHIP);
        if (as === "execute") return this.mount(seat, c.owner, SHIP);
        this.restore(c.owner, SHIP);
        if (c.resource) this.gain(seat, c.resource);
        return;
      }
      case "eat": {
        const { owner } = this.stack.pop() as Extract<Task, { t: "eat" }>;
        return this.devour(owner, c.of, c.ship ? SHIP : AGENT);
      }
      case "extort": {
        const { seat, r, then } = this.stack.pop() as Extract<Task, { t: "extort" }>;
        if (c.slot === -1) this.part(seat, r);
        this.expend(c.slot === -1 ? r : this.vacate(seat, c.slot));
        if (!then) return;
        this.peace[cluster(this.strife(seat, then)![0])] = false;
        return this.apply(then);
      }
      case "stow": {
        const s = this.stack.pop() as Extract<Task, { t: "stow" }>;
        if (s.trust && c.card) this.trust.splice(this.trust.lastIndexOf(s.r), 1);
        else if (s.trust) return;
        if (!c.card) return s.to === "hoard" ? this.hold(s.seat, s.r) : super.hold(s.seat, s.r);
        if (s.to === "hoard") this.hoard.push(s.r);
        else if (s.to === "well") this.well++;
        else this.arsenal++;
        return this.tidy(s.seat);
      }
      case "haven":
        this.haven = c.system;
        return;
      case "spread":
        this.rumors.push({ system: c.system, says: c.says, up: false, agents: Array<number>(this.n).fill(0) });
        if (this.rumors.length === (this.kit ? 5 : 4)) this.stack.pop();
        return;
      case "foundry": {
        if (t.t === "ships") {
          const r = t.regents[0];
          const row = c.piece === "fresh" ? this.fresh[c.system] : this.damaged[c.system];
          row[r]--;
          row[this.E]++;
          this.restore(r, SHIP);
          this.imperial--;
          t.begun = true;
          t.regents = t.regents.slice(1).filter((o) => this.requisitions(o).length);
          if (!t.regents.length) this.stack.pop();
          return this.placed(1, t.seat);
        }
        const f = t as Extract<Task, { t: "foundries" }>;
        const row = c.piece === "fresh" ? this.fresh[c.system] : this.damaged[c.system];
        row[f.seat]--;
        row[this.E]++;
        this.restore(f.seat, SHIP);
        this.imperial--;
        f.used.push(c.system);
        return this.placed(1, f.seat);
      }
      case "revive": {
        const order = t as Extract<Task, { t: "order" }>;
        order.revived = true;
        this.regent[order.seat] = true;
        this.first = order.seat;
        return;
      }
      case "broker":
        for (const o of c.favors) {
          const { seat } = t as { seat: number };
          this.favors[seat][o]--;
          this.restore(o, AGENT);
          this.outlay(seat, o);
        }
        this.peace[c.cluster] = true;
        return;
      case "absolve": {
        const { seat } = t as { seat: number };
        this.deal(seat, c.from, { a: "resource", slot: c.slot });
        return this.deal(c.from, seat, { a: "forgive", r: c.r });
      }
      case "force": {
        const { seat } = t as { seat: number };
        const cost = this.price(c.from, c.deal);
        const holders = this.consents(c.from, seat, c.deal, null);
        if (holders.length) {
          this.stack.push({ t: "consent", seat: holders[0], rest: holders.slice(1), from: c.from, to: seat, give: c.deal, get: null, forced: true, ...(c.spies && { spies: c.spies }) });
          return;
        }
        this.repay(seat, c.from, cost, c.spies);
        const { deal } = c;
        if (deal.a === "cede" && deal.forced) return deal.forced.forEach((piece) => this.deal(c.from, seat, { ...deal, piece }));
        if (deal.a === "delegate" && deal.forced) {
          for (let k = deal.forced; k > 0; k--) this.deal(c.from, seat, deal);
          return;
        }
        return deal.a === "forgive" ? this.deal(seat, c.from, deal) : this.deal(c.from, seat, deal);
      }
      case "offer": {
        const talks = t as Extract<Task, { t: "talks" }>;
        const seat = talks.seat;
        talks.made = talks.made.with(seat, talks.made[seat] + 1);
        talks.passes = 0;
        talks.seat = (seat + 1) % n;
        this.stack.push({ t: "ask", seat, to: c.to, give: c.deal });
        return;
      }
      case "ask": {
        const ask = t as Extract<Task, { t: "ask" }>;
        this.stack.pop();
        const { give, get } = sides(ask);
        if (c.deal) get.push(c.deal);
        const also = (give.length > 1 || get.length > 1) && { also: { give: give.slice(1), get: get.slice(1) } };
        this.stack.push({ t: "answer", seat: ask.to, from: ask.seat, give: ask.give, get: get[0] ?? null, ...also });
        return;
      }
      case "add": {
        const ask = t as Extract<Task, { t: "ask" }>;
        const { give, get } = ask.also ?? { give: [], get: [] };
        if (!c.give) ask.also = { give, get: [...get, c.deal] };
        else if (ask.give) ask.also = { give: [...give, c.deal], get };
        else ask.give = c.deal;
        return;
      }
      case "compel": {
        const { seat } = t as { seat: number };
        this.repay(seat, c.holder, 1, c.spies);
        this.forced.push(c.holder);
        return;
      }
      case "answer": {
        const a = t.t === "consent" ? { ...t, seat: t.to } : (t as Extract<Task, { t: "answer" }>);
        this.stack.pop();
        if (!c.accept) {
          const talks = this.stack.findLast((x) => x.t === "talks");
          if (talks) talks.refused = [...(talks.refused ?? []), proposal(a.from, a.seat, a.give, a.get, a.also)];
          return;
        }
        const holders = t.t === "consent" ? t.rest : this.consents(a.from, a.seat, a.give, a.get, a.also);
        if (holders.length) {
          this.stack.push({
            t: "consent",
            seat: holders[0],
            rest: holders.slice(1),
            from: a.from,
            to: a.seat,
            give: a.give,
            get: a.get,
            ...(a.also && { also: a.also }),
            ...(t.t === "consent" && t.forced && { forced: true, ...(t.spies && { spies: t.spies }) }),
          });
          return;
        }
        if (t.t === "consent" && t.forced) {
          this.repay(a.seat, a.from, this.price(a.from, a.give!), t.spies);
          return this.deal(a.from, a.seat, a.give!);
        }
        this.exchange(a.from, a.seat, a);
        // a Favor the caller gave away is no longer one they came with
        const talks = this.stack.findLast((x) => x.t === "talks");
        if (talks?.had) talks.had = talks.had.map((k, of) => Math.min(k, this.favors[talks.caller!][of]));
        return;
      }
      case "drop": {
        const { seat } = t as { seat: number };
        const { id } = this.players[seat].guild[c.card];
        if (t.t === "rogue") {
          this.stack.pop();
          return this.inter(seat, id);
        }
        if (t.t === "fiasco" && t.once) this.stack.pop();
        return this.drop(seat, id);
      }
      case "place": {
        if (t.t === "poach") {
          const r = t.rivals.shift()!;
          if (!t.rivals.length) this.stack.pop();
          this.court[c.card].agents[r]--;
          this.favors[t.seat][r]++;
          return;
        }
        const agents = t as Extract<Task, { t: "agents" }>;
        agents.n--;
        this.players[agents.seat].agents--;
        this.court[c.card].agents[agents.seat]++;
        return;
      }
      case "purge": {
        const { seat } = t as Extract<Task, { t: "looms" }>;
        this.stack.pop();
        this.cull(seat);
        for (let s = c.cluster * 4; s < c.cluster * 4 + 4; s++) {
          if (this.damaged[s][this.B]) this.harm(s, this.B, seat);
          for (let k = this.damaged[s][this.B]; k > 0; k--) this.trophy(seat, this.B, SHIP);
          this.damaged[s][this.B] = 0;
        }
        return;
      }
      case "enforce": {
        const { seat } = t as { seat: number };
        this.stack.pop();
        this.stack.push({ t: "imperial", seat });
        if (t.t !== "quorum") this.stack.push(...this.demands(seat).reverse());
        return;
      }
      case "calm": {
        const { seat } = t as { seat: number };
        this.stack.pop();
        this.calm(seat, c.resource);
        if (this.fate[seat] === "F6") this.advance(seat, this.players[seat].guild.length, 2);
        return;
      }
      case "collect": {
        const d = t as Extract<Task, { t: "collect" }>;
        this.stack.pop();
        if (!c.board) return this.gain(d.seat, d.resource);
        return this.hold(d.seat, this.vacate(d.from, c.slot ?? this.players[d.from].slots.indexOf(d.resource)));
      }
      case "policy":
        this.stack.pop();
        this.govern = [c.policy, ...this.govern.filter((x) => x !== c.policy)];
        return;
      case "sponsor":
        this.stack.pop();
        this.sponsored = c.ambition;
        return;
      case "worship": {
        const { seat } = t as Extract<Task, { t: "worship" }>;
        this.stack.pop();
        this.raze(c.system, c.slot);
        return this.restore(seat, CITY);
      }
      case "dismantle": {
        const { seat } = t as Extract<Task, { t: "worship" }>;
        this.stack.pop();
        const f = this.flagship[seat]!;
        (c.armor ? f.armor : f.upgrades)[c.slot] = null;
        return this.restore(seat, CITY);
      }
      case "idol": {
        const { seat } = t as Extract<Task, { t: "idol" }>;
        this.stack.pop();
        if (this.golems[c.golem].seat !== seat) this.receive(seat, c.golem);
        this.golems[c.golem].awake = true;
        return;
      }
      case "feed": {
        const task = t as Extract<Task, { t: "feed" }>;
        const p = this.players[task.seat];
        if (c.golem !== undefined) {
          this.stack.pop();
          [this.golems[c.golem].seat, this.golems[c.golem].slot] = [null, null];
          this.fed |= 2;
          return;
        }
        task.lore = false;
        this.fed |= 1;
        p.lore = p.lore.filter((x) => x !== c.lore);
        this.issued--;
        // resources on a scrapped card return to the supply (9.3.1)
        if (c.lore === "F1202") for (const r of this.hoard.splice(0)) this.restock(r);
        if (c.lore === "F1403") {
          this.restock("psionic", this.well);
          this.well = 0;
        }
        // Ancient Holdings' resource returns to the supply, and a Golem in its slot leaves play
        if (c.lore === "L13") {
          if (p.slots[6]) this.restock(p.slots[6]);
          p.slots = p.slots.slice(0, 6);
          for (const x of this.golems) if (x.seat === task.seat && x.slot === 6) [x.seat, x.slot] = [null, null];
        }
        return;
      }
      case "sate": {
        const task = t as Extract<Task, { t: "sate" }>;
        const [card] = this.players[task.seat].guild.splice(c.card, 1);
        this.scrapped.push(card);
        if (card.id === "F302") this.unload();
        if (--task.n <= 0 || !this.players[task.seat].guild.length) this.stack.pop();
        return;
      }
      case "apostasy":
        this.stack.pop();
        this.ideals[BOXES.indexOf(c.ambition)] = null;
        return;
      case "take":
        if (t.t !== "guildmaster") break;
        this.stack.pop();
        return this.pinch(t.seat, c.from, c.card);
      case "withdraw": {
        const { seat, discard } = t as Extract<Task, { t: "withdraw" }>;
        this.stack.pop();
        const { id } = this.players[seat].guild[c.card];
        return discard ? this.drop(seat, id) : this.inter(seat, id);
      }
      case "pilgrimage": {
        const { seat, card } = t as Extract<Task, { t: "pilgrimage" }>;
        this.stack.pop();
        this.shuffleIn(card);
        for (const q of this.players) if (q.seat !== seat) for (const x of q.guild.filter((x) => x.suit === c.suit && x.keys !== 0)) this.drop(q.seat, x.id);
        return;
      }
      case "balk":
        this.stack.pop();
        this.peace[c.cluster] = false;
        return;
      case "agenda": {
        const { seat } = t as Extract<Task, { t: "agenda" }>;
        this.stack.pop();
        const declared = this.declared;
        this.players[seat].power -= this.markers[c.marker].second;
        this.declare(seat, c.ambition, c.marker);
        this.declared = declared;
        return;
      }
      case "anoint":
        if (t.t === "forfeit") {
          this.stack.pop();
          this.favors[t.seat][c.seat]--;
          this.restore(c.seat, AGENT);
          return;
        }
        if (t.t === "poach") {
          t.rivals.shift();
          if (!t.rivals.length) this.stack.pop();
          this.players[c.seat].agents--;
          this.favors[t.seat][c.seat]++;
          return;
        }
        this.stack.pop();
        if (t.t === "leaving") {
          this.outlaw(c.seat);
          return this.flipTitles();
        }
        if (t.t === "short") {
          const [among, picked] = [t.among.filter((s) => s !== c.seat), [...t.picked, c.seat]];
          if (picked.length < this.imperial) this.stack.push({ ...t, among, picked });
          else this.stack.push({ t: "ships", seat: this.players.findIndex((p) => this.has(p, "F702")), regents: picked });
          return;
        }
        if (t.t === "arms") {
          const [among, picked] = [t.among.filter((s) => s !== c.seat), [...t.picked, c.seat]];
          // all gain at once, so a Weapon one discards isn't the next one's
          if (picked.length < this.supply.weapon + this.trust.filter((r) => r === "weapon").length) this.stack.push({ ...t, among, picked });
          else for (const s of picked) this.arm(s);
          return;
        }
        if (t.t === "tiebreak") return void this.stack.push({ t: "quorum", seat: c.seat, step: t.step });
        this.chosen = c.seat;
        return;
      case "manipulate": {
        if (t.t !== "manage") break;
        const { seat, rival } = t;
        this.stack.pop();
        const [mine, theirs] = [this.players[seat].hand, this.players[rival].hand];
        const [taken] = theirs.splice(c.take!, 1);
        mine.push(taken);
        const [given] = mine.splice(c.give!, 1);
        theirs.push(given);
        if (given !== taken) this.glimpsed.push({ by: seat, of: rival, cards: [given] }, { by: rival, of: seat, cards: [taken] });
        return;
      }
      case "relics": {
        const { seat } = t as Extract<Task, { t: "relics" }>;
        this.stack.pop();
        const from = c.from ?? this.reliquaries(seat).map((n) => n && c.k);
        [this.trust, this.league, this.hoard].forEach((pile, i) => {
          for (let k = from[i]; k > 0; k--) pile.splice(pile.lastIndexOf("relic"), 1);
        });
        this.supply.relic -= from[3];
        for (const slot of c.slots ?? this.mixes(seat, "relic", from[4])[0]) this.vacate(seat, slot);
        this.removed[RESOURCES.indexOf("relic")] += c.k;
        return this.advance(seat, 2 * c.k, 3);
      }
      case "guess": {
        const { seat } = t as Extract<Task, { t: "guess" }>;
        this.stack.pop();
        if (c.system === this.haven) this.finders.push(seat);
        return;
      }
      case "freeze": {
        const { seat, r, trust } = t as Extract<Task, { t: "freeze" }>;
        this.stack.pop();
        if (trust) this.trust.splice(this.trust.lastIndexOf(r), 1);
        else this.part(seat, r);
        this.keep(seat);
        this.vault.push(r);
        return;
      }
      case "rebuke": {
        const task = t as Extract<Task, { t: "rebuke" }>;
        task.to = task.to.filter((seat) => seat !== c.to);
        return this.gain(c.to, "psionic");
      }
      case "colors": {
        const { seat } = t as Extract<Task, { t: "colors" }>;
        this.banners.splice(this.banners.indexOf(c.system), 1);
        if (this.tattered.includes(c.system)) this.tattered.splice(this.tattered.indexOf(c.system), 1);
        return this.prize(seat, this.herald!, BANNER);
      }
      case "outfit": {
        const { seat } = t as Extract<Task, { t: "outfit" }>;
        this.stack.pop();
        const f = this.flagship[seat]!;
        (c.armor ? f.armor : f.upgrades)[c.slot] = { kind: c.piece, damaged: this.hostile(f.system, seat) };
        return this.restore(seat, PIECE[c.piece], -1);
      }
      case "stash":
        this.hoard.splice(this.hoard.indexOf(c.r), 1);
        return this.hold((t as Extract<Task, { t: "stash" }>).seat, c.r);
      case "alt": {
        const { seat, marker, lead, plot } = t as Extract<Task, { t: "alt" }>;
        this.stack.pop();
        const a = plot ?? (this.markers[marker].box as Ambition);
        // Galactic Bards spares the zero marker only for Keeper and Empath
        if (a === "empath" && lead && this.has(this.players[seat], "BC18")) this.leadNumber = 0;
        if (!plot) this.markers[marker].box = TILES[a]!;
        return this.follow(seat, TILES[a]!, !!plot);
      }
      case "reroll": {
        if (t.t === "seed" || t.t === "anger") {
          [t.rolled, t.again] = [Math.floor(this.rng() * 6), true];
          return;
        }
        if (t.t !== "clashed" && t.t !== "exposed" && t.t !== "maul") break;
        this.stack.pop();
        const gain = this.volley(c.hits + c.blanks) - c.hits;
        if (t.t === "maul") {
          const i = this.court.findIndex((x) => x.card.id === "F1111");
          return i >= 0 && t.hits + gain >= 3 ? this.reap(t.seat, i, t.as) : undefined;
        }
        if (t.t === "exposed") return this.arrest(t.seat, t.of, t.hits + gain);
        const mug = this.stack.findLast((x) => x.t === "mug")!;
        if (mug.seat === t.seat) mug.hits += gain;
        else {
          const theirs = this.stack.findLast((x) => x.t === "surrender")!;
          theirs.hits = theirs.hits.with(t.seat, theirs.hits[t.seat] + gain);
        }
        return;
      }
      case "omen":
        this.stack.pop();
        return this.dice(!!c.event, !!c.number);
      case "seeded": {
        const { seat, rolled } = t as Extract<Task, { t: "seed" }>;
        this.stack.pop();
        const k = Math.min((cluster(c.system) - rolled + 6) % 6, (rolled - cluster(c.system) + 6) % 6);
        if (k) return void this.stack.push({ t: "spores", seat, k, system: c.system });
        return this.infest(c.system, 1, true);
      }
      case "recall": {
        const t = this.stack.at(-1) as Extract<Task, { t: "spores" | "panic" }>;
        this.court[c.card].agents[t.seat]--;
        this.restore(t.seat, AGENT);
        if (--t.k) return;
        this.stack.pop();
        if (t.t === "spores") this.infest(t.system, 1, true);
        else this.panicked(t.card);
        return;
      }
      case "release": {
        const { seat } = t as Extract<Task, { t: "release" }>;
        this.stack.pop();
        this.stack.push({ t: "ransom", seat: this.fate.indexOf("F18"), rival: seat, system: c.system });
        return;
      }
      case "ransom": {
        const { seat, rival, system } = t as Extract<Task, { t: "ransom" }>;
        this.stack.pop();
        if (!c.yield) return this.outrage(seat, TYPE[system]!, null);
        this.release(seat, rival, this.players[seat].captives[rival]);
        this.restore(rival, SHIP, this.hosts[seat]?.[rival] ?? 0);
        if (this.hosts[seat]) this.hosts[seat][rival] = 0;
        return;
      }
      case "plot": {
        const { box } = t as Extract<Task, { t: "plot" }>;
        this.stack.pop();
        this.plots.push({ box, of: c.of, seen: { places: this.places(box), power: this.players.map((p) => p.power) } });
        return;
      }
      case "foil": {
        const { seat } = t as { seat: number };
        this.stack.pop();
        // Foiling Conspiracies: a right guess returns the token, and a wrong one advances the Conspirator
        if (this.plots[c.plot].of === c.of) {
          this.plots.splice(c.plot, 1);
          this.log?.(`${seat} guesses right`);
          return;
        }
        this.log?.(`${seat} guesses wrong`);
        this.advance(this.fate.indexOf("F23"), 1, 3);
        return;
      }
      case "feast": {
        const { seat } = t as Extract<Task, { t: "feast" }>;
        this.stack.pop();
        const [s, slot] = this.seats[c.cluster]!;
        // "keeping its Seat"
        this.convert(s, slot, seat);
        this.seats[c.cluster] = [s, slot];
        return;
      }
      case "angered": {
        const { seat, rolled } = t as Extract<Task, { t: "anger" }>;
        this.stack.pop();
        this.stack.push({ t: "fury", cluster: c.cluster });
        for (let k = Math.min((c.cluster - rolled + 6) % 6, (rolled - c.cluster + 6) % 6); k > 0; k--) this.pay(seat, "psionic");
        return;
      }
      case "rumor": {
        const { seat } = t as Extract<Task, { t: "rumor" }>;
        this.stack.pop();
        this.rumors[c.token].agents[seat] = 1;
        this.players[seat].agents--;
        return;
      }
      case "scrapShip": {
        this.stack.pop();
        const { seat } = t as Extract<Task, { t: "scrapShip" }>;
        if (c.system >= 0) return this.scuttle(c.system, seat, c.damaged);
        this.players[seat].ships--;
        this.scuttled[seat] = (this.scuttled[seat] ?? 0) + 1;
        return;
      }
      case "seek":
        this.scuttle(this.portal!, c.owner, c.damaged);
        this.players[(t as Extract<Task, { t: "seek" }>).seat].power += 2;
        return;
      case "pilgrim":
        this.pilgrims[c.token] = c.to;
        this.walked[c.token] = true;
        return;
      case "endow": {
        const { seat } = this.stack.pop() as Extract<Task, { t: "endow" }>;
        this.trust.push(this.withdraw(seat, c.resource, c.slot));
        return;
      }
      case "stipend":
        this.stack.pop();
        this.trust.splice(this.trust.indexOf(c.resource), 1);
        return this.hold((t as Extract<Task, { t: "stipend" }>).seat, c.resource);
      case "grant": {
        const { to } = t as Extract<Task, { t: "grant" }>;
        this.stack.pop();
        if (this.supply[c.resource]) return this.gain(to, c.resource);
        this.trust.splice(this.trust.indexOf(c.resource), 1);
        return this.hold(to, c.resource);
      }
      case "demand": {
        if (t.t === "riches") {
          this.stack.pop();
          return this.riches(t.seat, RESOURCES.indexOf(c.resource));
        }
        const d = t as Extract<Task, { t: "demand" }>;
        this.stack.pop();
        this.vacate(d.from, c.slot ?? this.players[d.from].slots.indexOf(c.resource));
        // Trophies and Captives go in the First Regent's boxes (19.2.2)
        if (this.govern[0] === "war") {
          if (!this.knows(d.seat, "F2002")) return void (this.cells[d.seat] ??= []).push(c.resource);
          this.keep(d.seat);
          return void this.vault.push(c.resource);
        }
        this.tithes[d.from] = c.resource;
        // Arsenal Keepers and Green Vault, "Even if you're taking for the Imperial Trust!"
        this.trust.push(c.resource);
        this.tidy(d.seat);
        if (c.resource === "weapon" && this.has(this.players[d.seat], "F1503")) this.stack.push({ t: "stow", seat: d.seat, r: "weapon", to: "arsenal", trust: true });
        if ((c.resource === "material" || c.resource === "fuel") && this.knows(d.seat, "F2002")) this.stack.push({ t: "freeze", seat: d.seat, r: c.resource, trust: true });
        return;
      }
      case "claim": {
        if (t.t === "vow") {
          t.left--;
          if (c.k === SHIP) t.ships = t.ships!.map((k, o) => (o === c.of ? k - 1 : k));
          else t.safe = t.safe.map((k, o) => (o === c.of ? k - 1 : k));
          return this.retain(t.seat, c.of, 1, c.k);
        }
        if (t.t === "hosts") {
          t.left--;
          (c.k === SHIP ? t.ships : t.agents)[c.of]--;
          return this.retain(t.seat, c.of, 1, c.k);
        }
        const d = t as Extract<Task, { t: "demand" }>;
        this.stack.pop();
        if (c.what === "captive") return this.hand(d.from, d.seat, "captive", c.of, c.k);
        if (c.k >= BANNER) {
          this.relinquish(d.from, c.of, c.k);
          return this.prize(d.seat, c.of, c.k);
        }
        this.players[d.from].trophies[c.of][c.k]--;
        return this.trophy(d.seat, c.of, c.k);
      }
      case "exile": {
        this.stack.pop();
        const { from } = t as Extract<Task, { t: "demand" }>;
        this.tithes[from] = "favor";
        if (this.kit && !this.laws.includes("F124") && !this.probate[from]) return void (this.probate[from] = true);
        return this.outlaw(from);
      }
      case "requisition": {
        if (t.t === "garrison") {
          const at = this.imperial < t.regents.length ? t.regents.findIndex((o) => this.starports(c.system, o)) : 0;
          t.regents.splice(at, 1);
          if (!t.regents.length) this.stack.pop();
          this.imperial--;
          this.fresh[c.system][this.E]++;
          return this.placed(1, t.by ?? t.seat);
        }
        this.stack.pop();
        const k = Math.min(this.laws.includes("F124") ? 4 : 2, this.imperial);
        this.imperial -= k;
        this.fresh[c.system][this.E] += k;
        return this.placed(k, (t as { seat: number }).seat);
      }
      case "titles":
        this.stack.pop();
        if (c.now) this.flipTitles();
        return;
      case "stop":
        if (t.t === "dance") {
          this.stack.pop();
          return this.handed(t.seat);
        }
        if (this.kit && t.t === "demand") {
          this.stack.pop();
          if (!this.players[t.from].agents) return;
          this.tithes[t.from] = "favor";
          return this.favor(t.from, t.seat);
        }
        if (t.t === "ships") return void this.stack.pop();
        if (t.t === "defectors") {
          this.stack.pop();
          if (STEWARD.includes(t.card.print!)) this.stack.push({ t: "inter", seat: t.seat, card: t.card });
          else this.ditch(t.card);
          return;
        }
        if (t.t === "feed" && t.lore) {
          t.lore = false;
          return;
        }
        if (t.t === "reprisal") {
          this.stack.pop();
          this.bury(t.card);
          return;
        }
        if (t.t === "stash") {
          this.stack.pop();
          for (const r of this.hoard.splice(0)) this.restock(r);
          for (const r of this.turn?.spent ?? []) this.expend(r);
          this.turn = null;
          return;
        }
        if (t.t === "scheme") {
          this.stack.pop();
          const { i } = this.stack.pop() as Extract<Task, { t: "refill" }>;
          return this.refill(i);
        }
        if (t.t === "alt") {
          this.stack.pop();
          const a = t.plot ?? (this.markers[t.marker].box as Ambition);
          if (this.vaults) super.shuns(t.seat, a);
          return this.follow(t.seat, a, !!t.plot);
        }
        if (t.t === "seek" || t.t === "pilgrimage") {
          this.stack.pop();
          this.shuffleIn(t.card);
          return;
        }
        if (t.t === "talks") {
          if (++t.passes >= n) this.stack.pop();
          else t.seat = (t.seat + 1) % n;
          return;
        }
        break;
    }
    super.apply(c);
  }

  /** Uncovering Clues: the Flagship's planet gets a Clue, paid for with the resource in `slot`. */
  uncover(seat: number, slot: number) {
    const p = this.players[seat];
    const s = this.flagship[seat]!.system;
    // spent in the Prelude, the resource waits for it to end
    const r = this.vacate(seat, slot);
    if (this.turn!.prelude) this.turn!.spent.push(r);
    else this.expend(r);
    if (s === this.portal) {
      this.opened = true;
      this.clues = [];
      p.lore = p.lore.filter((x) => x !== "F902");
      this.issued--;
      this.advance(seat, 8, 2);
    } else {
      // the 6 Clue tokens: with none left, the player who places it picks one to come off the map
      if (this.clues.length === 6) this.stack.push({ t: "unclue", seat: (seat + this.n - 1) % this.n });
      const check = cluster(s) === cluster(this.portal!) || s % 4 === this.portal! % 4;
      this.clues.push({ system: s, check });
      if (check) this.advance(seat, Math.min(1, this.objective[seat] - 1), 2);
    }
    this.log?.(`${seat} uncovers a Clue at ${name(s)}`);
    for (const b of this.buildings[s]) {
      if (b?.kind === "city") this.gain(seat, TYPE[s]!);
      else if (b) this.place(seat, s, Math.min(2, p.ships));
    }
  }
  /** Uncover's options: a resource unlike every planet in the Flagship's cluster. */
  uncoverable(seat: number, out: Choice[]) {
    const f = this.flagship[seat];
    if (!f || !this.knows(seat, "F902") || !TYPE[f.system] || this.clues.some((x) => x.system === f.system)) return;
    const gate = f.system - (f.system % 4);
    const types = [TYPE[gate + 1], TYPE[gate + 2], TYPE[gate + 3]];
    this.players[seat].slots.forEach((r, k) => r && !types.includes(r) && out.push({ kind: "clue", slot: k }));
    for (const slot of this.stores(seat)) if (!types.includes(this.loot(seat, slot)!)) out.push({ kind: "clue", slot });
  }

  act(seat: number, c: Choice, pip = true) {
    if (c.kind === "tax" && this.discontent && !this.tapping && this.buildings[c.system][c.slot]?.owner === this.F) {
      this.tapping = true;
      this.act(seat, c, pip);
      this.tapping = false;
      return;
    }
    this.culled = false;
    if (this.turn) this.turn.went = undefined;
    if (c.kind === "influence") this.annex(seat, c.card);
    // Liaisons: a new action counts only if it contains the standard action (rules FAQ on 5.2.2), so Bargain and Resettle do, and Nurture and Fire Rifles don't
    if (pip && this.turn?.mode === "copy" && !this.turn.liaised)
      for (const x of this.players[seat].guild) if (LIAISON[x.id]?.[0] === (STANDARD[c.kind] ?? c.kind)) this.stack.push({ t: "liaison", seat, resource: LIAISON[x.id][1] });
    if (c.kind === "rifles") {
      this.ceasefire(seat, c.target, [c.defender]);
      const feud = c.defender < this.n ? this.feud(c.target, c.defender, seat) : [];
      super.act(seat, c, pip);
      if (feud.length) this.battle!.feud = feud;
      return;
    }
    if (c.kind === "martyr" && c.owner !== undefined) {
      this.ceasefire(seat, c.system, [c.owner]);
      this.harm(c.system, c.owner, seat);
    }
    if (c.kind === "battle") {
      const s = c.system;
      const def = c.defender;
      this.ceasefire(seat, s, [def]);
      const guard = def < this.n && this.regent[def] && this.fleet(s) > 0 && (!c.imperial || !!c.escort);
      this.looted = 0;
      this.battle = {
        attacker: seat,
        defender: def,
        system: s,
        roll: face(""),
        razed: [],
        fresh: !this.damaged[s][seat] && !(c.imperial && (c.escort ? c.escort[1] : this.damaged[s][this.E])) && !(c.judged && this.damaged[s][this.judge(seat)]),
        assaults: 0,
        assault: null,
        imperial: !!c.imperial,
        ...(c.escort && { escort: [...c.escort] }),
        judged: !!c.judged,
        guard,
        ...(c.cadre && { cadre: true }),
        ...(def === this.F && !this.buildings[s].some((x) => x?.owner === this.F) && { lone: true }),
      };
      this.stack.push({ t: "fought" });
      if (this.knows(seat, "L07") && !c.cadre) this.stack.push({ t: "drones" });
      this.brace(c);
      return;
    }
    const p = this.players[seat];
    const f = this.flagship[seat];
    // Pirate Smugglers: no Captive from a city in a system they don't control
    this.quiet = c.kind === "tax" && this.has(p, "F1205") && !this.controls(c.system, seat);
    if (c.kind === "tax") {
      // Imperial Authority and Control Array: like a Loyal city, without a Captive
      const b = this.buildings[c.system][c.slot]!;
      const authority = this.knows(seat, "F102") && this.fresh[c.system][this.E];
      const arrayed = (f: Flagship | null | undefined) => f?.upgrades[CONTROL] && isGate(f.system) && cluster(c.system) === cluster(f.system);
      const array = arrayed(f) || (this.judge(seat) >= 0 && arrayed(this.flagship[this.judge(seat)]));
      const r = c.as ?? TYPE[c.system];
      // Tax Collectors
      const collect = r && b.owner < this.n && b.owner !== seat && !this.regent[b.owner] && this.has(p, "F106") && this.players[b.owner].slots.includes(r);
      const free = b.owner !== seat && (authority || array);
      if (free || collect) {
        this.turn!.taxed.push(`${c.system}.${c.slot}`);
        this.log?.(`${seat} taxes ${name(c.system)}`);
        if (collect) this.stack.push({ t: "collect", seat, from: b.owner, resource: r });
        else if (r) this.gain(seat, r);
        if (!free && !c.loyal) this.capture(seat, b.owner);
        return this.attuned(seat, pip);
      }
    }
    if (c.kind === "bargain") {
      // the Rival secures and captures nobody. The Court refills before the influences and the secure.
      const { agents } = this.court[c.card];
      this.log?.(`${seat} bargains with ${c.rival}`);
      this.stack.push({ t: "bargain", seat, n: agents[c.rival] });
      this.disperse(agents, (o) => o !== c.rival);
      return this.secure(c.rival, c.card, "captives");
    }
    if (c.kind === "move") this.rode = false;
    if (c.kind === "upgrade") {
      const damaged = this.hostile(f!.system, seat);
      (c.armor ? f!.armor : f!.upgrades)[c.slot] = { kind: c.piece, damaged };
      this.log?.(`${seat} builds a ${c.piece} as ${UPGRADES[c.slot]}${c.armor ? " Armor" : ""}`);
      return this.restore(seat, PIECE[c.piece], -1);
    }
    if (c.kind === "refit") {
      (c.armor ? f!.armor : f!.upgrades)[c.slot]!.damaged = false;
      return;
    }
    if (c.kind === "witness") {
      for (let k = 0; k < c.k; k++) this.witnesses[this.witnesses.indexOf(c.from)] = c.to;
      return;
    }
    if (c.kind === "fief") return this.enfeoff(seat, c);
    if (c.kind === "clash") return this.clash(seat, c.card);
    if (c.kind === "assemble") return this.gain(seat, "weapon");
    if (c.kind === "seed") {
      this.stack.push({ t: "seed", seat, rolled: Math.floor(this.rng() * 6) });
      return;
    }
    if (c.kind === "bunker") {
      p.agents--;
      this.eaten[seat] = (this.eaten[seat] ?? 0) + 1;
      this.bunkers.push(c.system);
      this.worn.push(this.hostile(c.system, seat) ? 2 : 0);
      if (c.rival === null) return;
      return this.capture(seat, c.rival);
    }
    if (c.kind === "levy") {
      this.players[c.vassal].ships--;
      this.levy[c.vassal] = (this.levy[c.vassal] ?? 0) + 1;
      return;
    }
    if (c.kind === "anger") {
      this.stack.push({ t: "anger", seat, rolled: Math.floor(this.rng() * 6) });
      return;
    }
    if (c.kind === "harvest") {
      this.damaged[c.system][this.B]--;
      this.blight++;
      this.cull(seat);
      this.harm(c.system, this.B, seat);
      return this.gain(seat, c.as);
    }
    if (c.kind === "manipulate") {
      this.glimpsed.push({ by: seat, of: c.rival, cards: this.players[c.rival].hand.slice() });
      this.stack.push({ t: "manage", seat, rival: c.rival });
      return;
    }
    if (c.kind === "pacify") {
      this.damaged.forEach((row, s) => {
        if (!this.controls(s, seat)) return;
        row.forEach((k, o) => {
          if (!k || o === seat || o === this.B) return;
          this.impound(seat, o, k);
          row[o] = 0;
        });
      });
      return;
    }
    if (c.kind === "deliver") {
      const here = this.pilgrims.map((s) => s === this.portal);
      this.delivered += here.filter(Boolean).length;
      this.pilgrims = this.pilgrims.filter((_, k) => !here[k]);
      this.walked = this.walked.filter((_, k) => !here[k]);
      return this.untuck();
    }
    if (c.kind === "revolt") {
      const revolted = this.revolted(seat, c.system);
      this.ceasefire(seat, c.system, revolted);
      for (const o of revolted) {
        this.harm(c.system, o, seat);
        this.perish(o, this.damaged[c.system][o]);
        this.damaged[c.system][o] = 0;
      }
      return;
    }
    if (c.kind === "spawn") {
      this.cull(seat);
      this.harm(c.system, this.B, seat);
      const before = this.damaged[c.system][this.B];
      this.fresh[c.system][this.B]--;
      this.damaged[c.system][this.B]++;
      this.infest(c.system, 1, true);
      if (this.fate[seat] === "F13") this.advance(seat, this.damaged[c.system][this.B] - before - 1, 2);
      return;
    }
    if (c.kind === "fragment") {
      this.fragments = this.fragments.filter((s) => s !== c.system);
      this.place(seat, c.system, Math.min(1, p.ships));
      this.advance(seat, 1, 2);
      if (++this.hammers < 6) return;
      // the Planet Hammer
      this.grant(seat, "F1104");
      return;
    }
    if (c.kind === "prepare") {
      this.hammer = c.system;
      this.prepared = true;
      return;
    }
    if (c.kind === "breakWorld") {
      // "This action harms all buildings on the planet", with no hits. Then each Rival may battle, in turn order.
      const s = this.hammer!;
      this.ceasefire(seat, s, this.smashed(s));
      for (const b of this.buildings[s]) if (b && !this.spares(seat, b.owner)) this.harm(s, b.owner, seat);
      this.stack.push(
        { t: "shatter", seat },
        ...this.order()
          .filter((o) => o !== seat)
          .reverse()
          .map((o): Task => ({ t: "resist", seat: o, against: seat })),
      );
      return;
    }
    if (c.kind === "resettle") {
      const r = TYPE[c.system]!;
      this.free(c.system, "city", seat);
      this.calm(seat, r);
      // tucked back under Breaking Worlds
      p.guild.splice(
        p.guild.findIndex((x) => x.id === c.card),
        1,
      );
      this.issued--;
      this.untucked = this.untucked.filter((x) => x !== r);
      for (let k = this.empty(p); k > 0; k--) this.gain(seat, r);
      return;
    }
    if (c.kind === "spirits") {
      this.spirited = true;
      for (let i = 0; i < 2; i++) this.gain(seat, TYPE[c.system]!);
      return;
    }
    if (c.kind === "bodies") {
      this.bodied = true;
      return this.place(seat, c.system, Math.min(2, p.ships));
    }
    if (c.kind === "raise") {
      this.log?.(`${seat} builds a Free ${c.piece} at ${name(c.system)}`);
      this.free(c.system, c.piece, seat);
      if (TYPE[c.system]) this.calm(seat, TYPE[c.system]!);
      return;
    }
    // Commonwealth Membership: "Pieces built in this way are always placed fresh."
    if (c.kind === "build" && !c.flagship && !c.cloud && this.members[seat] && !this.fresh[c.system][this.E] && this.buildings[c.system].some((b) => b?.owner === this.F)) {
      this.log?.(`${seat} builds a ${c.piece} at ${name(c.system)}`);
      if (c.piece === "ship") {
        this.turn!.built.push(c.system);
        return this.place(seat, c.system, 1);
      }
      this.found(seat, c.system, c.piece, false);
      if (c.piece === "city") this.fit(seat);
      return;
    }
    if (c.kind === "build" && c.flagship) {
      if (c.judged) this.judgedCraned++;
      else this.craned++;
      this.log?.(`${seat} builds a ship at ${c.judged ? "the Judge's" : "their"} Flagship`);
      return this.place(seat, c.system, 1, this.hostile(c.system, seat) && !this.knows(seat, "L05"));
    }
    if (c.kind === "clue") return this.uncover(seat, c.slot);
    if (c.kind === "expand") {
      p.hand = p.hand.filter((x) => !same(x, c.card));
      this.mind!.push(c.card);
      this.log?.(`${seat} expands the Machine Mind with ${label(c.card)}`);
      this.stack.push({ t: "forge", seat }, { t: "fee", seat, left: this.mind!.length, from: 0 });
      return;
    }
    if (c.kind === "teach") {
      const k = this.faith.pop()!;
      this.attachments.push({ under: this.court[c.card].card, card: FAITH(k) });
      this.issued++;
      const i = this.facedown(1).findIndex((x) => !x.event && !(this.kit && x.faithful));
      if (i < 0) return;
      const [x] = this.discard.splice(i, 1);
      if (x.faithful) this.joined = this.joined.filter((n) => n !== x.number);
      this.burned.push(x);
      return;
    }
    if (c.kind === "awaken") {
      const awake = this.winning(seat);
      this.golems.forEach((g, k) => {
        if (g.system === null || !this.controls(g.system, seat)) return;
        this.receive(seat, k);
        g.awake ||= awake;
      });
      return;
    }
    if (c.kind === "spy") {
      const q = this.players[c.to];
      p.hand = p.hand.filter((x) => !same(x, c.card));
      q.hand = [...q.hand, c.card];
      this.spied = true;
      this.stack.push({ t: "inform", seat: c.to, to: seat });
      return;
    }
    if (c.kind === "recover") {
      const i = this.courtDiscard.findLastIndex((x) => x.kind === "guild");
      this.attachments.push({ under: c.card < 0 ? COUNCIL : this.court[c.card].card, card: this.courtDiscard.splice(i, 1)[0] });
      if (this.fate[seat] === "F4" && this.has(p, "F403")) this.advance(seat, 2);
      return;
    }
    if (c.kind === "repair" && !["ship", "city", "starport"].includes(c.piece)) this.log?.(`${seat} repairs ${c.piece} at ${name(c.system)}`);
    if (c.kind === "repair" && (c.piece === "imperial" || c.piece === "judged" || c.piece === "blight")) {
      const o = c.piece === "imperial" ? this.E : c.piece === "judged" ? this.judge(seat) : this.B;
      this.damaged[c.system][o]--;
      this.fresh[c.system][o]++;
      return;
    }
    if (c.kind === "drift") {
      this.drift(c);
      if (c.from === TWISTED) this.twirl();
      return;
    }
    if (c.kind === "repair" && c.piece === "cadre") {
      this.cadre(c.system)!.worn = 0;
      return;
    }
    if (c.kind === "rally") {
      const cadre = this.cadres[RESOURCES.indexOf(TYPE[c.system]!)];
      [cadre.at, cadre.worn] = [c.system, 2];
      this.log?.(`${seat} places a damaged Cadre at ${name(c.system)}`);
      return;
    }
    if (c.kind === "repair" && c.piece === "bunker") {
      this.worn[this.bunkers.indexOf(c.system)] = 0;
      return;
    }
    if (c.kind === "repair" && c.piece === "banner") {
      this.tattered.splice(this.tattered.indexOf(c.system), 1);
      return;
    }
    if (c.kind === "repair" && (c.piece === "free city" || c.piece === "free starport")) {
      this.buildings[c.system].find((b) => b?.owner === this.F && b.damaged && b.kind === c.piece.slice(5))!.damaged = false;
      return;
    }
    if (c.kind === "abduct") {
      const { agents } = this.court[c.card];
      const safe = agents.map((k, o) => (this.shielded(seat, c.card, o) ? k : 0));
      safe.forEach((k, o) => (agents[o] -= k));
      super.act(seat, c, pip);
      safe.forEach((k, o) => (agents[o] += k));
      return;
    }
    super.act(seat, c, pip);
  }

  /** A card's attached card slides down into its place in the Court. */
  refill(i: number) {
    // the base constructor fills the Court before `attachments` exists
    const k = this.attachments?.findIndex((x) => !this.court.some((c) => c.card === x.under) && (this.tucked === null || x.under.kind !== "council" || x.under === x.card)) ?? -1;
    if (k >= 0) {
      // the first attached card slides in, and the rest stay attached to it
      const [{ under, card }] = this.attachments.splice(k, 1);
      this.court.splice(i, 0, this.seated(card));
      for (const x of this.attachments) if (x.under === under) x.under = card;
    } else if (this.attachments && this.courtDeck[0]?.id === "F2206") {
      // Passage Storms' When Drawn: the player with initiative attaches it to a card in the Court, and the slot draws again
      const storms = this.courtDeck.shift()!;
      this.refill(i);
      if (!this.court.length) return void this.court.splice(i, 0, this.seated(storms));
      this.attachments.push({ under: this.court[Math.min(i, this.court.length - 1)].card, card: storms });
      this.stack.push({ t: "storms", seat: this.initiative, cause: "F2206" });
      return;
    } else super.refill(i);
    // Feudal Courts: a Vassal's secure leaves the Court token on the refilled card
    if (typeof this.relay !== "number") return;
    if (this.court[i]) this.courts.push({ card: this.court[i].card, fief: this.relay });
    this.relay = null;
  }
  /** Slipstream Drive: a Catapult move of `owner`'s Flagship alone, or of other ships from it. The Judge's Chosen uses the Judge's too, and each Drive moves once a turn. */
  slips(seat: number, owner: number, out: Choice[]) {
    const f = this.flagship[owner];
    const own = owner === seat;
    if (!f?.upgrades[SLIPSTREAM] || (own ? this.slipped : this.turn!.drives?.includes(owner))) return;
    const s = f.system;
    const o = this.judge(seat);
    const by = own ? {} : { by: owner };
    // the Chosen's own Flagship is another ship at the Judge's
    const rider = !own && this.aboard(s, seat);
    const fleets = o < 0 ? [] : this.judgedFleets(s, o, this.fresh[s][o] - +!own, this.damaged[s][o], own);
    for (const to of this.lanes(seat, s)) {
      out.push(own ? { kind: "slipstream", to, fresh: 1, damaged: 0, flagship: true } : { kind: "slipstream", to, fresh: 0, damaged: 0, flagship: false, judged: [1, 0, true], ...by });
      const start = out.length;
      for (let i = 0; i <= this.loose(s, seat); i++)
        for (let j = 0; j <= this.damaged[s][seat]; j++) {
          if (i || j) out.push({ kind: "slipstream", to, fresh: i, damaged: j, flagship: false, ...by });
          if (rider) out.push({ kind: "slipstream", to, fresh: i + 1, damaged: j, flagship: true, ...by });
        }
      // Imperial ships go along under the Movement Law
      if (this.regent[seat]) {
        const free = this.ignores(seat, "movement");
        for (let k = start, end = out.length; k < end; k++) {
          const m = out[k] as Of<"slipstream">;
          for (let a = 0; a <= this.fresh[s][this.E]; a++) for (let b = 0; b <= this.damaged[s][this.E] && (free || a + b <= m.fresh + m.damaged); b++) if (a || b) out.push({ ...m, imperial: [a, b] });
        }
      }
      for (let k = start, end = out.length; k < end; k++) for (const judged of fleets) out.push({ ...(out[k] as Of<"slipstream">), judged });
      for (const judged of fleets) out.push({ kind: "slipstream", to, fresh: 0, damaged: 0, flagship: false, judged, ...by });
    }
  }
  preludes(seat: number): Choice[] {
    const out = super.preludes(seat);
    // Golem Actions
    this.golems.forEach((g, golem) => g.seat === seat && g.awake && out.push({ kind: "golem", golem }));
    const f = this.flagship[seat];
    // Pilgrims: each moves once a turn, into a system the Pathfinder controls or their Flagship is in
    if (this.era === 3 && this.fate[seat] === "F9")
      this.pilgrims.forEach((from, token) => {
        if (!this.walked[token]) for (const to of this.adj[from]) if (this.controls(to, seat) || this.aboard(to, seat)) out.push({ kind: "pilgrim", token, to });
      });
    // Arms Interest
    for (const { id } of this.players[seat].guild)
      if (ARMS.includes(id) && !this.turn!.secured.includes(id)) for (let count = 1; count <= this.capacity(seat, "weapon"); count++) out.push({ kind: "prelude", card: id, count });
    // Witnesses
    if (this.knows(seat, "F1402")) for (const s of new Set(this.witnesses)) if (TYPE[s] === "psionic" && this.controls(s, seat)) out.push({ kind: "flip", system: s });
    // Well of Empathy
    const taboo = new Set(this.players[seat].outrage);
    const spend = (slot: number, as: Resource) => {
      const turn = this.turn!;
      const works = !taboo.has(as) && (as === "weapon" ? !turn.weapon && turn.pips > 0 && !ACTIONS[turn.suit].includes("battle") : this.actions(seat, this.grants(as), true).length);
      out.push({ kind: "spend", slot, as, ...(!works && { empty: true }) });
    };
    if (this.knows(seat, "F1403") && this.well) spend(WELL, "psionic");
    // Council Sympathizer
    if (this.sympathy && this.has(this.players[seat], "RA12") && !this.turn!.secured.includes("RA12")) spend(SYMPATHY, "psionic");
    // Pirate Hoard
    if (this.knows(seat, "F1202")) this.hoard.forEach((r, i) => this.hoard.indexOf(r) === i && spend(HOARD + i, r));
    // the Green Vault's resources thaw once the card leaves its keeper (RULINGS.md)
    for (const slot of this.thaws(seat)) spend(slot, this.loot(seat, slot)!);
    // Planting Banners
    if (f && this.knows(seat, "F1002") && TYPE[f.system] && this.banners.length + this.spoils.reduce((x, k) => x + (k ?? 0), 0) < this.flags && !this.banners.includes(f.system)) {
      const s = f.system;
      const others = this.fresh[s].some((k, o) => o !== seat && o !== this.B && k + this.damaged[s][o] > 0) || this.buildings[s].some((b) => b && b.owner !== seat);
      if (!others) out.push({ kind: "banner" });
    }
    // Uncovering Clues
    if (!this.kit) this.uncoverable(seat, out);
    this.slips(seat, seat, out);
    if (this.judge(seat) >= 0) this.slips(seat, this.judge(seat), out);
    const p = this.players[seat];
    for (const [i, { id }] of p.guild.entries()) {
      if (this.turn!.secured.includes(id)) continue;
      if (id === "F107" && p.ships) for (let s = 0; s < this.fresh.length; s++) if (this.controls(s, seat)) out.push({ kind: "prelude", card: id, system: s });
      if ((id === "F110" || id === "F111") && this.markers.some((m) => !m.box)) out.push({ kind: "prelude", card: id });
      if (LIGHTS.includes(id))
        this.played.forEach((x, target) => {
          if (x.card.faithful && (x.up || x.seat === seat) && !this.unions.some((u) => u.target === target && LIGHTS.includes(u.card.id)))
            p.hand.forEach((h, slot) => !h.event && out.push({ kind: "prelude", card: id, target, slot }));
        });
      if (LIAISON[id] && !this.barred(seat, LIAISON[id][2]) && this.markers.some((m) => !m.box))
        this.court.forEach((x, target) => !x.agents.some(Boolean) && !this.attachments.some((a) => a.under === x.card) && out.push({ kind: "prelude", card: id, target }));
      if (CARTELS[id] && this.players.some((q) => q !== p && !this.guarded(q.seat) && this.stealable(q.seat, CARTELS[id])) && this.robs(seat, i, CARTELS[id])) out.push({ kind: "prelude", card: id });
      if (id === "F1102" && p.ships) for (let s = 0; s < this.fresh.length; s++) if (this.controls(s, seat)) out.push({ kind: "prelude", card: id, system: s });
      if (!this.kit && ROGUES.includes(id) && this.imperial) for (let s = 0; s < this.fresh.length; s++) if (this.controls(s, seat)) out.push({ kind: "prelude", card: id, system: s });
    }
    // Guild Overseers, which spares lore
    const barred = this.has(p, "F403") && !this.placing(seat);
    if (this.laws.includes("SP03") && !this.infiltrated) this.infiltrable(seat, out);
    const spied = this.spies ? p.guild.filter((c) => c.spy !== undefined && discards(c)).map((c) => c.id) : [];
    return out.filter((c) => c.kind !== "prelude" || (!this.turn!.secured.includes(c.card) && !spied.includes(c.card) && (!barred || p.lore.includes(c.card))));
  }
  prelude(seat: number, c: Of<"prelude">) {
    if (this.players[seat].lore.includes(c.card)) return super.prelude(seat, c);
    if (c.empty) {
      if (this.fate[seat] === "F4" && this.has(this.players[seat], "F403")) this.advance(seat, 3);
      return super.prelude(seat, c);
    }
    if (ROGUES.includes(c.card)) {
      this.drop(seat, c.card);
      const k = Math.min(3, this.imperial);
      this.imperial -= k;
      this.fresh[c.system!][this.E] += k;
      return this.placed(k, seat);
    }
    const p = this.players[seat];
    if (ARMS.includes(c.card)) {
      this.drop(seat, c.card);
      return this.interest(seat, "weapon", c.count!);
    }
    if (c.card === "F1102") {
      this.drop(seat, c.card);
      return this.place(seat, c.system!, Math.min(3, p.ships));
    }
    if (LIGHTS.includes(c.card)) {
      this.discard.push(...p.hand.splice(c.slot!, 1));
      this.unions.push({
        seat,
        card: p.guild.splice(
          p.guild.findIndex((x) => x.id === c.card),
          1,
        )[0],
        target: c.target!,
      });
      return;
    }
    super.prelude(seat, c);
    if (LIAISON[c.card]) {
      this.attachments.push({
        under: this.court[c.target!].card,
        card: p.guild.splice(
          p.guild.findIndex((x) => x.id === c.card),
          1,
        )[0],
      });
      this.declare(seat, LIAISON[c.card][2]);
    }
    if (CARTELS[c.card]) {
      this.drop(seat, c.card);
      this.stack.push({ t: "rob", seat, what: CARTELS[c.card], n: 1, optional: false });
    }
    if (c.card === "F110" || c.card === "F111") {
      this.drop(seat, c.card);
      this.stack.push({ t: "declare", seat, ambitions: AMBITIONS });
    }
    if (this.fate[seat] === "F4" && this.has(p, "F403") && !this.has(p, c.card)) this.advance(seat, 3);
  }
  /** The Conspirator declares with a Conspiracy token left. */
  canDeclare(seat: number) {
    return super.canDeclare(seat) && !(this.era === 3 && this.fate[seat] === "F23" && this.plots.length >= 8);
  }
  /** Conspiracies: the ambition boxes with no marker, where a secure may place a Conspiracy, while the Conspirator has one left. */
  boxes(seat: number): Box[] {
    if (this.fate[seat] !== "F23" || this.plots.length >= 8) return [];
    return BOXES.filter((a) => (a !== "edenguard" || this.laws.includes("F2004")) && (a !== "blightkin" || this.laws.includes("F2104")) && !this.markers.some((m) => m.box === a));
  }
  /** Edenguard for Tycoon, and Blightkin for Empath: whether a player declaring `a` may still declare the other instead. */
  undecided(a: Ambition) {
    return (a === "tycoon" && this.laws.includes("F2004")) || (a === "empath" && this.laws.includes("F2104"));
  }
  shuns(seat: number, a: Ambition) {
    if (!this.undecided(a)) super.shuns(seat, a);
  }
  /** `marker`: Judge Sets Agenda places that marker instead of the highest. */
  declare(seat: number, a: Ambition, marker?: number) {
    // Conspiracies: a facedown Conspiracy in the box, and no ambition marker. With none left, a Prelude's declare does nothing.
    const plot = this.era === 3 && this.fate[seat] === "F23";
    if (plot && this.plots.length >= 8) return;
    const open = this.markers.map((m) => !m.box);
    if (plot) this.declares(seat, a);
    else super.declare(seat, a);
    if (marker !== undefined && !plot) {
      this.markers.forEach((m, i) => open[i] && (m.box = null));
      this.markers[marker].box = a;
    }
    // Campaign Kit One: Becoming an Outlaw, "on your played card"
    if (this.kit && this.regent[seat] && !this.rebels[seat] && this.played.some((x) => x.seat === seat)) this.stack.push({ t: "rebel", seat });
    // what the declaration sets off waits on which it is
    if (this.undecided(a)) {
      this.stack.push({
        t: "alt",
        seat,
        ...(this.stack.some((t) => t.t === "turn" && t.seat === seat && t.mode === "lead") && { lead: true }),
        marker: this.markers.findIndex((m, i) => open[i] && m.box),
        ...(plot && { plot: a }),
      });
      return;
    }
    this.follow(seat, a, plot);
  }
  /** What declaring `a` sets off in the campaign. Edenguard and Blightkin set off only what any declaration does. */
  follow(seat: number, a: Box, plot: boolean) {
    const p = this.players[seat];
    if (this.fate[seat] === "F30" && this.mind && this.marked.length < 3) this.marked.push(a);
    // Imperial Sponsor
    if (a === this.sponsored) {
      this.sponsored = null;
      if (!plot) p.power += this.markers.filter((m) => m.box === a).reduce((x, m) => Math.min(x, m.second), Infinity);
      this.regent[seat] = true;
      this.stack.push({ t: "stipend", seat });
    }
    if (this.doctrine && (this.turn?.seat ?? seat) === seat && this.played.some((x) => x.seat === seat && x.card.faithful) && this.ideals.filter(Boolean).length < IDEALS) this.ideals[BOXES.indexOf(a)] ??= this.doctrine;
    if (this.knows(seat, "RA04")) this.stack.push({ t: "solidarity", seat });
    // Reach Congress
    if (this.pledges.length && this.knows(seat, "RA21") && AMBITIONS.includes(a as Ambition) && this.places(a as Ambition)[seat] === 1) this.stack.push({ t: "pledge", seat, a: a as Ambition });
    if (this.knows(seat, "F617")) this.stack.push({ t: "hero", seat });
    // Founder of the Commonwealth
    if (this.fate[seat] === "F2" && this.laws.includes("F214") && !this.commonwealth && AMBITIONS.includes(a as Ambition)) this.stack.push({ t: "commonwealth", seat, ambition: a as Ambition });
    if (this.has(p, "F202")) this.stack.push({ t: "defect", seat }, { t: "parade", seat });
    if (this.has(p, "F302")) this.stack.push({ t: "league", seat, n: 2 });
    // Guildmasters
    for (const x of p.guild) if (GUILDMASTERS[x.id] && COUNTS[a as Ambition]?.includes(GUILDMASTERS[x.id])) this.stack.push({ t: "guildmaster", seat, suit: GUILDMASTERS[x.id] });
    if (this.has(p, "F504")) this.stack.push({ t: "speakers", seat });
    // Faithful Disciples
    if (this.has(p, "F802") && this.played.some((x) => x.seat === seat && x.card.faithful) && this.places(a)[seat] === 1) {
      const turn = this.stack.findLast((t): t is Extract<Task, { t: "turn" }> => t.t === "turn" && t.seat === seat);
      if (turn) turn.pips++;
      else if (this.turn?.seat === seat) this.turn.pips++;
    }
    if (plot) this.stack.push({ t: "plot", seat, box: a });
  }
  passInitiative(chose: boolean) {
    const before = this.initiative;
    const dances = this.halls && this.has(this.players[before], "SO02");
    if (this.halls || this.zeroed !== null || this.passers.length) {
      // Dance Caller can skip a player, and the chapter waits on their pass too
      if (!this.passes) this.passers = [];
      if (chose && !this.passers.includes(before)) this.passers.push(before);
      const waits = this.players.some((p) => p.hand.length && !this.passers.includes(p.seat));
      if (chose) this.passes = this.players.filter((p) => p.hand.length).length - (waits ? 2 : 1);
    }
    this.zeroed = null;
    super.passInitiative(chose);
    if (dances) this.stack.push({ t: "dance", seat: before });
    else this.handed(before);
    if (!this.jammed && this.knows(before, "SP02") && this.stack.some((t) => t.t === "lead")) this.stack.push({ t: "jam", seat: before });
  }
  /** Who consents to a swap with the Grand Ball: the Socialite, or the Summit's caller with no Socialite in play. */
  host() {
    if (!this.ball) return -1;
    const seat = this.fate.indexOf("F27");
    return seat >= 0 ? seat : (this.stack.findLast((x) => x.t === "talks")?.caller ?? -1);
  }
  waltzes(seat: number): Choice[] {
    return this.players[seat].hand.flatMap((give) => this.ball!.map((take): Choice => ({ kind: "waltz", give, take })));
  }
  /** The Partisan advances each time they get the initiative marker. */
  handed(before: number) {
    if (this.era === 1 && this.initiative !== before && this.fate[this.initiative] === "F6") this.advance(this.initiative, 1);
  }

  interception() {
    const { system, defender, guard } = this.battle!;
    if (defender === this.B) return 0;
    // a Flagship intercepts only with a Defense Array, for each fresh starport on its board
    const f = this.aboard(system, defender);
    return this.loose(system, defender) + (f?.upgrades[DEFENSE] ? this.ports(f) : 0) + (guard ? this.fresh[system][this.E] - this.escort()[0] : 0);
  }

  take(seat: number, i: number, as: "captives" | "trophies") {
    const { card, agents } = this.court[i];
    // Planet-Eater Loose: a skirmish die per agent here, and under 3 hits the card and its agents stay
    if (card.id === "F1111") {
      const dice = agents.reduce((x, n) => x + n, 0);
      const hits = this.volley(dice);
      if (dice && this.visionary(seat)) return void this.stack.push({ t: "maul", seat, as, hits, blanks: dice - hits });
      if (hits < 3) return;
    }
    this.reap(seat, i, as);
  }
  /** `seat` takes the card, past Planet-Eater Loose's roll. */
  reap(seat: number, i: number, as: "captives" | "trophies") {
    const { card, agents } = this.court[i];
    const p = this.players[seat];
    // a card's own secure doesn't trigger it (card FAQ, Librarians and Council Insiders)
    const [librarians, insiders] = [this.has(p, "F513"), this.has(p, "F116")];
    this.securer = this.era === 3 && this.fate[seat] === "F23" ? seat : null;
    // Feudal Courts: a Lord returns the token and the Vassals' agents, and a Vassal's token stays for the refill
    const token = this.courts.find((x) => x.card === card);
    if (token) {
      this.courts = this.courts.filter((x) => x !== token);
      if (this.lord(token.fief) === seat) this.disperse(agents, (o) => this.vassal(o, token.fief));
      else if (this.vassal(seat, token.fief)) this.relay = token.fief;
    }
    // Foiling Conspiracies
    const conspirator = this.plots.length ? this.fate.indexOf("F23") : -1;
    if (conspirator >= 0 && conspirator !== seat) {
      // a guess for each Vox card secured, attached ones too
      const guesses = +(card.kind === "vox" || !!agents[conspirator]) + this.attachments.filter((x) => x.under === card && x.card.kind === "vox").length;
      for (let k = 0; k < guesses; k++) this.stack.push({ t: "foil", seat });
    }
    // attached cards are secured too (13.2.2), so their Prelude actions wait as well
    if (this.turn?.prelude && this.turn.seat === seat) this.turn.secured.push(card.id, ...this.attachments.filter((x) => x.under === card).map((x) => x.card.id));
    // the Armistice scatters in When Secured, before the refill
    let scatter: Task | null = null;
    for (const { card: attached } of this.attachments.filter((x) => x.under === card)) {
      if (attached.kind === "faithful") this.draw(seat, attached);
      else if (ARMISTICES.includes(attached.id)) {
        this.armistices++;
        this.issued--;
        if (agents.some(Boolean)) scatter = { t: "scatter", seat, agents: agents.slice() };
        agents.fill(0);
      } else if (attached.kind === "lore") this.learn(seat, attached);
      else if (attached.kind === "vox") this.because(attached.id, () => this.secured(seat, attached, 0));
      else {
        p.guild.push(attached);
        if (as === "trophies" && this.battle) (this.battle.kept ??= []).push(attached.id);
        this.hired(seat, attached, insiders);
      }
    }
    this.attachments = this.attachments.filter((x) => x.under !== card);
    // Librarians, after the Court refills
    if (card.kind !== "council" && librarians) this.stack.push({ t: "librarians", seat, i });
    // Imperial Surveillance: Regents return Rival Regents' agents
    if (this.regime === "escalation" && as === "captives" && this.regent[seat]) this.disperse(agents, (o) => o !== seat && this.regent[o]);
    const safe = agents.map((_, owner) => this.shielded(seat, i, owner, as === "captives"));
    // the Admiral: agents a battle's ransack takes are Trophies taken in battle
    if (as === "trophies") agents.forEach((n, owner) => owner !== seat && n && !safe[owner] && this.admiral(seat, owner, n));
    if (card.kind === "guild") {
      super.take(seat, i, as);
      if (scatter) this.stack.push(scatter);
      return this.hired(seat, card, insiders);
    }
    this.court.splice(i, 1);
    agents.forEach((k, owner) => {
      if (owner === seat) p.agents += k;
      // Campaign Kit One: Regents can't capture Regent agents from the Council
      else if (safe[owner]) this.restore(owner, AGENT, k);
      else if (as === "trophies") this.mount(seat, owner, AGENT, k);
      else {
        this.imprison(seat, owner, k);
      }
    });
    this.log?.(`${seat} secures ${card.id}`);
    // the Council's slot stays empty, but Passage Storms attached to it remains in the Court
    if (card.kind !== "council" || this.attachments.some((x) => x.under === x.card)) this.stack.push({ t: "refill", i });
    if (scatter) this.stack.push(scatter);
    if (card.kind === "council") {
      this.session = false;
      this.tucked = seat;
      return;
    }
    if (card.kind === "faithful") return this.draw(seat, card);
    if (card.kind === "lore") return this.learn(seat, card);
    this.because(card.id, () => this.secured(seat, card, agents[seat]));
  }
  /** `seat` secured Guild card `card`, and may have had Council Insiders then. */
  hired(seat: number, card: Court, insiders: boolean) {
    // Guild Overseers' When Secured
    if (card.id === "F403") this.stack.push({ t: "search", seat });
    if (insiders) this.stack.push({ t: "insiders", seat });
  }
  /** `seat` gains lore card `id` from a Fate. */
  grant(seat: number, id: string) {
    this.players[seat].lore = [...this.players[seat].lore, id];
    this.issued++;
  }
  /** `seat` gains Guild card `card` from a Fate. */
  hire(seat: number, card: Court) {
    this.players[seat].guild.push(card);
    this.issued++;
  }
  /** Adds new `cards` to the Court deck. */
  issue(...cards: Court[]) {
    this.courtDeck.push(...cards);
    this.issued += cards.length;
  }
  /** Whoever holds lore card `id` loses it. */
  forget(id: string) {
    for (const q of this.players) {
      if (q.lore.includes(id)) this.issued--;
      q.lore = q.lore.filter((x) => x !== id);
    }
  }
  /** `seat` secures a lore card. The Caretaker's Act II advances 2. */
  learn(seat: number, card: Court) {
    const p = this.players[seat];
    p.lore = [...p.lore, card.id];
    if (card.id === "L13") p.slots = [...p.slots, null];
    if (this.fate[seat] === "F5") this.advance(seat, 2, 2);
  }
  /** A Resolution's "your" card: `seat` buries it if they have it. */
  reclaim(seat: number, id: string) {
    const { guild } = this.players[seat];
    const i = guild.findIndex((c) => c.id === id);
    if (i >= 0) this.bury(...guild.splice(i, 1));
    return i >= 0;
  }
  /** Advocate's Demand: `seat` gives `card` to the Advocate for a Favor of theirs, or gives the Advocate a Favor. */
  comply(seat: number, to: number, card: Court, give: boolean) {
    const [p, q] = [this.players[seat], this.players[to]];
    if (!give) return this.boons([{ from: seat, to, by: seat }]);
    q.guild.push(...p.guild.splice(p.guild.indexOf(card), 1));
    this.boons([{ from: to, to: seat, by: seat }]);
  }
  /** Logs what a Crisis did to pieces, `counts` of them at each system. */
  report(did: string, counts: number[], where = "at") {
    const all = counts.flatMap((k, s) => (k ? [`${k} ${where} ${name(s)}`] : []));
    if (all.length) this.log?.(`${did}: ${all.join(", ")}`);
  }
  /** An Unstable card's Crisis, on the player with its Golem. */
  unstable(golem: number) {
    const seat = this.golems.find((g) => g.kind === golem)?.seat ?? null;
    if (seat === null) return;
    const p = this.players[seat];
    const { id } = UNSTABLE[golem];
    if (golem === 0)
      this.report(
        `${id} destroys ${seat}'s damaged ships`,
        this.damaged.map((x) => x[seat]),
      );
    if (golem === 1)
      for (let o = 0; o <= this.n; o++)
        if (o !== seat)
          this.report(
            `${id} repairs ${o}'s ships`,
            this.damaged.map((x) => x[o]),
          );
    if (golem === 0)
      for (let s = 0; s < this.fresh.length; s++) {
        this.perish(seat, this.damaged[s][seat]);
        this.damaged[s][seat] = 0;
      }
    if (golem === 1) for (let s = 0; s < this.fresh.length; s++) for (let o = 0; o <= this.n; o++) if (o !== seat) [this.fresh[s][o], this.damaged[s][o]] = [this.ships(s, o), 0];
    if (golem === 2) {
      const gate = this.passages.includes(this.rolled.cluster * 4) ? TWISTED : this.rolled.cluster * 4;
      const f = this.flagship[seat];
      this.report(
        `${id} moves ${seat}'s ships to ${name(gate)}`,
        this.fresh.map((_, s) => (s < SYSTEMS && s % 4 === this.rolled.symbol ? this.ships(s, seat) : 0)),
        "from",
      );
      for (let s = this.rolled.symbol; s < SYSTEMS; s += 4) {
        this.fresh[gate][seat] += this.fresh[s][seat];
        this.damaged[gate][seat] += this.damaged[s][seat];
        this.fresh[s][seat] = this.damaged[s][seat] = 0;
        if (f?.system === s) f.system = gate;
      }
    }
    if (golem === 3) {
      if (RESOURCES.some((r) => this.owned(seat, r))) this.log?.(`${id} discards ${seat}'s resources`);
      for (const r of RESOURCES) this.strip(p, r);
      for (const r of p.extra.splice(0)) this.expend(r);
    }
  }
  /** A campaign Vox card's When Secured. */
  secured(seat: number, card: Court, loyal: number) {
    const order = this.order();
    const kind = UNSTABLE.findIndex((c) => c.id === card.id);
    if (kind >= 0) {
      const golem = this.golems.findIndex((g) => g.kind === kind);
      const g = this.golems[golem];
      if (g && (g.seat !== null || g.system !== null)) {
        if (g.seat !== seat) this.receive(seat, golem);
        g.awake = true;
      }
      this.ditch(card);
      return;
    }
    // Mass Uprising and Call to Action, the Admiral's and the Pirate's prints
    if (card.id === "BC26" || card.id === "BC31") {
      if (card.id === "BC26") this.stack.push({ t: "uprising", seat });
      else this.players[seat].hand.push(...this.facedown(1).splice(0, 1));
      this.ditch(card);
      return;
    }
    if (this.kit)
      switch (card.id) {
        // Guild Conspiracy: seize the initiative, then the Crisis, in place of the secure's refill
        case "CC12": {
          if (this.canSeize(seat)) {
            this.seizes(seat);
          }
          const k = this.stack.findLastIndex((x) => x.t === "refill");
          const [{ i }] = this.stack.splice(k, 1) as Extract<Task, { t: "refill" }>[];
          this.conspire(i, card);
          return;
        }
        case "CC13": {
          const rivals = order.filter((s) => s !== seat && (this.players[s].agents || this.court.some((c) => c.agents[s])));
          if (rivals.length) this.stack.push({ t: "poach", seat, rivals });
          break;
        }
        // Free States Revolt: free a city they control for its resources
        case "CC14":
          this.stack.push({ t: "song", seat });
          break;
        case "RA05":
          this.issued--;
          this.stack.push({ t: "song", seat });
          return;
        case "RA20":
          this.issued--;
          this.stack.push({ t: "canvass", seat, left: this.congress(), mine: true });
          return;
        case "RA07": {
          this.bury(card);
          const left = this.dues(seat);
          if (left.length) this.stack.push({ t: "riots", seat, left });
          return;
        }
        case "RA08":
          this.bury(card);
          for (let s = 0; s < this.fresh.length; s++)
            for (let o = 0; o < this.n; o++) {
              const f = this.aboard(s, o);
              if (!this.buildings[s].some((b) => b?.owner === o && b.kind === "starport") && !(f && [...f.upgrades, ...f.armor].some((x) => x?.kind === "starport"))) continue;
              if (o === seat) [this.fresh[s][o], this.damaged[s][o]] = [this.ships(s, o), 0];
              else {
                // the Twisted Passage: only a Crisis harms Rivals there
                const k = s === TWISTED ? 0 : this.loose(s, o);
                [this.fresh[s][o], this.damaged[s][o]] = [this.fresh[s][o] - k, this.damaged[s][o] + k];
              }
            }
          return;
        case "SP05":
        case "SP06":
          this.bury(card);
          return this.seizes(seat);
        case "SO06":
          // it says nothing of where it goes, so it stays with its player and does nothing
          this.scrapped.push(card);
          this.stack.push({ t: "beckon", seat });
          return;
        case "BO05":
          this.shuffleIn(card);
          this.stack.push({ t: "propaganda", seat, search: true });
          return;
      }
    else
      switch (card.id) {
        case "CC12":
          this.convene();
          this.stack.push({ t: "agents", seat, n: loyal });
          break;
        case "CC13":
          this.stack.push(
            ...order
              .filter((s) => s !== seat)
              .reverse()
              .map((s): Task => ({ t: "fiasco", seat: s })),
          );
          break;
        case "CC14":
          this.shuffleIn(card);
          this.stack.push({ t: "song", seat });
          return;
      }
    switch (card.id) {
      // Blight Looms: ships in a system, 1 for each Blight in its cluster
      case "CC15":
        this.stack.push({ t: "looms", seat });
        break;
      case "CC11":
        if (this.markers.some((m) => !m.box)) this.stack.push({ t: "declare", seat, ambitions: AMBITIONS });
        break;
      case "F109":
        this.stack.push({ t: "agents", seat, n: loyal });
        break;
      case "BC28":
        this.stack.push({ t: "spreads", seat });
        this.ditch(card);
        return;
      case "F115":
        this.stack.push({ t: "reprisal", seat, card });
        return;
      case "F323":
      case "F324":
        this.ditch(card);
        this.stack.push({ t: "rob", seat, what: "any", n: 1, optional: false });
        return;
      case "F905":
        this.stack.push({ t: "pilgrimage", seat, card });
        return;
      case "F1209":
      case "F1210":
        this.ditch(card);
        this.stack.push({ t: "rumor", seat });
        return;
      case "F1613":
      case "F1614":
        this.bury(card);
        this.stack.push({ t: "feast", seat });
        return;
      case "F1307":
      case "F1308":
      case "F1309":
        // Blight Purge
        this.players.forEach((q, o) => {
          const t = q.trophies[this.B];
          if (o === seat) q.power += 2 * t[SHIP];
          else [this.blight, t[SHIP]] = [this.blight + t[SHIP], 0];
        });
        this.ditch(card);
        return;
      case "F1310":
        this.bury(card);
        this.stack.push({ t: "looms", seat, keep: true });
        return;
      case "F2206":
        // Passage Storms stays in the Court
        this.attachments.push({ under: card, card }); // slides into the spot instead of a refill
        this.stack.push({ t: "storm", seat });
        return;
      case "F1111": {
        // Planet-Eater Loose: take() rolled its 3 hits
        this.players[seat].power += 3;
        if (this.facedown(1).length) this.players[seat].hand.push(this.discard.shift()!);
        this.bury(card);
        return;
      }
      case "F1009":
      case "F1010":
        // Against Hegemony: a Rival takes the Banners they control as Trophies
        if (!this.banners.length) return void this.scrapped.push(card);
        this.ditch(card);
        if (seat !== this.herald) this.stack.push({ t: "colors", seat });
        return;
      case "F909":
      case "F910":
      case "F911":
        this.stack.push({ t: "seek", seat, card });
        return;
      case "F620":
      case "F621":
        this.terror(seat);
        this.shuffleIn(card);
        return;
      case "F517":
      case "F518":
      case "F519":
        this.ditch(card);
        this.stack.push({ t: "idol", seat });
        return;
      case "F416":
        // Guild Fair: Rival agents leave the Court's Guild cards
        this.bury(card);
        for (const x of this.court) {
          if (x.card.kind !== "guild") continue;
          this.disperse(x.agents, (o) => o !== seat);
        }
        return this.fair([seat]);
      case "F422":
        this.bury(card);
        this.stack.push(
          ...order
            .filter((s) => s !== seat)
            .reverse()
            .map((s): Task => ({ t: "withdraw", seat: s })),
        );
        return;
      case "F1406":
      case "F1407":
        this.ditch(card);
        for (let k = this.empty(this.players[seat]); k > 0; k--) this.gain(seat, "psionic");
        return;
      case "F710":
      case "F711":
        this.stack.push({ t: "defectors", seat, card });
        return;
      case "F411":
        this.stack.push({ t: "mend", card }, { t: "rob", seat, what: "guild", n: 1, optional: true });
        return;
      case "F205":
      case "F206":
      case "F207":
        this.ditch(card);
        return this.boons(order.filter((rival) => rival !== seat).map((from) => ({ from, to: seat, by: seat })));
      case "F817": {
        this.discard.push(...this.faceup.splice(0));
        const top = this.discard.reduce((best, x, i) => (x.faithful && (best < 0 || x.number > this.discard[best].number) ? i : best), -1);
        if (top >= 0) this.players[seat].hand.push(...this.discard.splice(top, 1));
        this.discard = shuffle(this.discard, this.rng);
        this.ditch(card);
        return;
      }
      case "F713":
        this.shuffleIn(card);
        this.stack.push({ t: "enlist", seat }, { t: "sway", seat });
        return;
    }
    this.bury(card);
  }
  /** A Vox card's Crisis, if it's still in the Court. */
  crisis(card: Court) {
    const i = this.court.findIndex((c) => c.card === card);
    const attached = this.attachments.findIndex((x) => x.card === card);
    if (i < 0 && (attached < 0 || !["F2206", "CC13", "RA05", "RA20"].includes(card.id))) return;
    const bury = () => this.bury(i < 0 ? this.attachments.splice(attached, 1)[0].card : this.remove(i));
    const golem = UNSTABLE.findIndex((c) => c.id === card.id);
    if (golem >= 0) return this.unstable(golem);
    // the Radical's cards go back where they were tucked
    if (card.id === "RA05" || card.id === "RA20") {
      if (i < 0) this.attachments.splice(attached, 1);
      else this.remove(i);
      this.issued--;
      if (card.id === "RA20") this.stack.push({ t: "canvass", seat: this.fate.indexOf("F26"), left: this.congress(), mine: false });
      else if (this.comrade() >= 0) this.stack.push({ t: "freeing", seat: this.comrade() });
      return;
    }
    if (card.id === "RA07" || card.id === "RA08") {
      const kind = card.id === "RA07" ? "city" : "starport";
      const spared = this.comrade();
      for (const { at } of this.cadres)
        if (at !== null)
          for (let slot = this.buildings[at].length - 1; slot >= 0; slot--) {
            const b = this.buildings[at][slot];
            if (b?.kind !== kind || b.owner === spared) continue;
            this.log?.(`${card.id} ${b.damaged ? "destroys" : "damages"} ${b.owner}'s ${kind} at ${name(at)}`);
            if (!b.damaged) b.damaged = true;
            else {
              this.raze(at, slot);
              this.restore(b.owner, PIECE[kind]);
            }
          }
      // Armor stops only a hit or destruction of its Upgrade (rule 20.3)
      for (const { seat } of this.players) {
        const f = seat === spared ? null : this.flagship[seat];
        if (!f || !this.cadre(f.system)) continue;
        for (const row of [f.upgrades, f.armor])
          row.forEach((x, i) => {
            if (x?.kind !== kind || (x.damaged && row === f.upgrades && f.armor[i])) return;
            this.log?.(`${card.id} ${x.damaged ? "destroys" : "damages"} ${seat}'s flagship ${i} at ${name(f.system)}`);
            if (!x.damaged) x.damaged = true;
            else {
              row[i] = null;
              this.restore(seat, PIECE[kind]);
            }
          });
      }
      return;
    }
    if (this.kit)
      switch (card.id) {
        case "CC12": {
          // an attached card slides down with the agents (rule 13.2.4)
          if (this.attachments.some((x) => x.under === card)) return this.shuffleIn(this.remove(i));
          const [{ agents }] = this.court.splice(i, 1);
          this.disperse(agents);
          return this.conspire(i, card);
        }
        case "CC13":
          this.stack.push(
            ...this.order()
              .reverse()
              .filter((seat) => this.favors[seat].some(Boolean))
              .map((seat): Task => ({ t: "forfeit", seat })),
          );
          return;
        case "CC14":
          if (this.first !== null) this.stack.push({ t: "anthem", seat: this.first });
          return;
        // Secret War: every holder exposes the Spies on their cards
        case "SP05":
        case "SP06":
          for (const seat of this.order()) this.expose(seat);
          return void bury();
        // Violent Rhetoric
        case "BO05":
          this.stack.push({ t: "declare", seat: this.initiative, ambitions: ["warlord", "tyrant"], must: true });
          return;
      }
    switch (card.id) {
      case "CC11": {
        const m = this.markers.filter((m) => m.box).sort((a, b) => b.first - a.first)[0];
        if (!m) return;
        this.log?.(`the ${m.first}/${m.second} marker on ${m.box} returns to the Available Ambitions`);
        m.box = null;
        return;
      }
      case "CC12": {
        const back = +(this.tucked !== null);
        this.convene();
        const [{ agents }] = this.court.splice(
          this.court.findIndex((c) => c.card === card),
          1,
        );
        const council = this.court.find((c) => c.card.kind === "council")!;
        agents.forEach((k, owner) => (council.agents[owner] += k));
        this.bury(card);
        this.refill(i + back);
        return;
      }
      case "CC13":
        bury();
        this.stack.push(
          ...this.order()
            .reverse()
            .map((seat): Task => ({ t: "fiasco", seat })),
        );
        return;
      case "CC14":
        this.stack.push({ t: "anthem", seat: this.ahead()[0] });
        return;
      case "F115":
        this.reprisal(0, this.fresh.length);
        bury();
        return;
      case "BC26":
        // Mass Uprising: every damaged ship
        for (let o = 0; o <= this.E; o++)
          this.report(
            `${card.id} destroys ${o}'s damaged ships`,
            this.damaged.map((x) => x[o]),
          );
        for (let s = 0; s < this.fresh.length; s++) {
          for (let o = 0; o <= this.E; o++) {
            this.perish(o, this.damaged[s][o]);
            this.damaged[s][o] = 0;
          }
        }
        bury();
        return;
      case "BC31": {
        // Call to Action: the most resources, first in turn order on a tie
        const wealth = (seat: number) => RESOURCES.reduce((x, r) => x + this.owned(seat, r), 0);
        const seat = this.order().reduce((a, b) => (wealth(b) > wealth(a) ? b : a));
        this.players[seat].hand.push(...this.facedown(1).splice(0, 1));
        this.ditch(this.remove(i));
        return;
      }
      case "F1613":
      case "F1614":
        // Feast Day: scrapped with the agents on it
        this.court[i].agents.forEach((k, owner) => (this.eaten[owner] = (this.eaten[owner] ?? 0) + k));
        this.court[i].agents.fill(0);
        this.scrapped.push(this.remove(i));
        return;
      case "F1307":
      case "F1308":
      case "F1309":
        for (const q of this.players) q.power += 2 * q.trophies[this.B][SHIP];
        bury();
        return;
      case "F1310":
        // Blight Panic: each player returns a Loyal agent of their choice from the Court for each Blight at a Loyal building or Flagship, then it's buried
        const panics = this.order().flatMap((seat): Extract<Task, { t: "panic" }>[] => {
          let k = 0;
          for (let s = 0; s < this.fresh.length; s++) if (this.aboard(s, seat) || this.buildings[s].some((b) => b?.owner === seat)) k += this.ships(s, this.B);
          k = Math.min(
            k,
            this.court.reduce((x, { agents }) => x + agents[seat], 0),
          );
          return k ? [{ t: "panic", seat, k }] : [];
        });
        if (!panics.length) return bury();
        panics[panics.length - 1].card = card;
        this.stack.push(...panics.reverse());
        return;
      case "F1209":
      case "F1210": {
        // Rumors Spread
        const hidden = this.rumors.filter((r) => !r.up && cluster(r.system) === this.rolled.cluster);
        for (const r of hidden) {
          r.up = true;
          this.disperse(r.agents);
        }
        if (hidden.length) this.ditch(this.remove(i));
        return;
      }
      case "F2206": {
        // Passage Storms: a hit on each piece in the Twisted Passage, which Blight shrugs off, and a Flagship takes on its rightmost Armor, then Upgrade. Nobody takes Trophies.
        const [fresh, damaged] = [this.fresh[TWISTED], this.damaged[TWISTED]];
        for (let o = 0; o < fresh.length; o++) {
          if (o === this.B) continue;
          const f = this.aboard(TWISTED, o);
          const flagship = f ? 1 : 0;
          if (damaged[o]) this.log?.(`${card.id} destroys ${o}'s damaged ships: ${damaged[o]} at ${name(TWISTED)}`);
          if (fresh[o] > flagship) this.log?.(`${card.id} damages ${o}'s ships: ${fresh[o] - flagship} at ${name(TWISTED)}`);
          this.perish(o, damaged[o]);
          [fresh[o], damaged[o]] = [flagship, fresh[o] - flagship];
          const armor = f ? f.armor.findLastIndex(Boolean) : -1;
          const slot = armor >= 0 ? armor : (f?.upgrades.findLastIndex(Boolean) ?? -1);
          if (slot >= 0) this.hit(TWISTED, o, `flagship ${slot}`, this.F);
        }
        for (const b of [...this.buildings[TWISTED]]) if (b) this.hit(TWISTED, b.owner, `${b.damaged ? "damaged " : ""}${b.kind}` as Target, this.F);
        this.courtDeck.splice(1, 0, i >= 0 ? this.remove(i) : this.attachments.splice(attached, 1)[0].card);
        return;
      }
      case "F1111": {
        // only the event die rerolls, and the planet the first roll named breaks
        const { symbol } = this.rolled;
        const again = 1 + (Math.floor(this.rng() * 6) % 3);
        this.log?.(`Planet-Eater Loose rolls ${["arrow", "moon", "hex"][again - 1]}`);
        const s = this.rolled.cluster * 4 + symbol;
        if (again !== symbol || this.broken.length >= 6) return;
        this.hammer = s;
        this.shatter();
        return;
      }
      case "F1009":
      case "F1010":
        if (this.banners.length) bury();
        else this.scrapped.push(this.remove(i));
        return;
      case "F905":
        if (this.rolled.symbol === 1)
          this.stack.push(
            ...this.order()
              .reverse()
              .map((seat): Task => ({ t: "withdraw", seat, discard: true })),
          );
        return;
      case "F909":
      case "F910":
      case "F911":
        this.stack.push(
          ...this.order()
            .reverse()
            .map((seat): Task => ({ t: "scrapShip", seat })),
        );
        return;
      case "F620":
      case "F621":
        this.terror(null);
        this.shuffleIn(this.remove(i));
        return;
      case "F517":
      case "F518":
      case "F519":
        bury();
        this.stack.push(
          ...this.order()
            .filter((seat) => this.golems.some((g) => g.seat === seat))
            .reverse()
            .map((seat): Task => ({ t: "worship", seat })),
        );
        return;
      case "F416":
        bury();
        return this.fair(this.order());
      case "F422":
        bury();
        if (this.rolled.symbol !== 2)
          this.stack.push(
            ...this.order()
              .reverse()
              .map((seat): Task => ({ t: "withdraw", seat })),
          );
        return;
      case "F323":
      case "F324":
        // Extortion: whoever has the most of a type, ties included, discards 1 of it
        this.ditch(this.remove(i));
        // "most of it" counts the play area. The player picks the discard off the board, the Hoard or the Well: frozen ones and a Monopoly's supply stay.
        for (const r of RESOURCES.toReversed()) {
          const have = this.players.map((_, seat) => this.owned(seat, r));
          const most = Math.max(...have);
          if (most) for (const seat of this.order().reverse()) if (have[seat] === most) this.stack.push({ t: "extort", seat, r });
        }
        return;
      case "F1406":
      case "F1407": {
        // the least Power, the earliest in turn order among a tie
        const low = Math.min(...this.players.map((p) => p.power));
        const seat = this.order().find((s) => this.players[s].power === low)!;
        this.ditch(this.remove(i));
        for (let k = this.empty(this.players[seat]); k > 0; k--) this.gain(seat, "psionic");
        return;
      }
      case "BC28": {
        const r = TYPE[this.rolled.cluster * 4 + this.rolled.symbol]!;
        this.ditch(this.remove(i));
        for (const seat of this.order()) this.outrage(seat, r, null);
        return;
      }
      case "F710":
      case "F711":
        this.defect(this.rolled.cluster);
        bury();
        return;
      case "F411":
        bury();
        this.gifts = [];
        this.stack.push(
          ...this.order()
            .reverse()
            .map((seat): Task => ({ t: "pass", seat })),
        );
        return;
      case "F205":
      case "F206":
      case "F207":
        bury();
        // the arrow gives left, the moon both ways, and the hex right
        return this.boons(
          this.order().flatMap((from) => [...(this.rolled.symbol < 3 ? [{ from, to: (from + 1) % this.n, by: from }] : []), ...(this.rolled.symbol > 1 ? [{ from, to: (from + this.n - 1) % this.n, by: from }] : [])]),
        );
      case "F817": {
        for (const pile of this.players.map((p) => p.guild)) {
          const k = pile.findIndex((c) => c.id === "F816" || c.id === "F825");
          if (k >= 0) this.attachments.push({ under: card, card: pile.splice(k, 1)[0] });
        }
        const u = this.unions.findIndex((x) => x.card.id === "F816" || x.card.id === "F825");
        if (u >= 0) this.attachments.push({ under: card, card: this.unions.splice(u, 1)[0].card });
        for (const id of ["F816", "F825"]) this.kidnap(card, id);
        for (const p of this.players) {
          const top = p.hand.reduce((best, x, k) => (x.faithful && (best < 0 || x.number > p.hand[best].number) ? k : best), -1);
          if (top >= 0) this.discard.push(...p.hand.splice(top, 1));
        }
        return;
      }
      case "F713": {
        for (const pile of this.players.map((p) => p.guild)) {
          const k = pile.findIndex((c) => c.id === "F702");
          if (k >= 0) this.attachments.push({ under: card, card: pile.splice(k, 1)[0] });
        }
        this.kidnap(card, "F702");
        const rogues = this.dredge((c) => ROGUES.includes(c.id));
        if (rogues.length) this.shuffleIn(...rogues);
        return;
      }
      case "F109":
        if (this.rolled.symbol !== 1) return;
        // all at once, so the title passes to nobody
        const regents = this.order().filter((seat) => this.regent[seat]);
        for (const seat of regents) this.regent[seat] = false;
        for (const seat of regents) this.outlaw(seat);
        this.report(
          `${card.id} destroys ${this.E}'s damaged ships`,
          this.damaged.map((x) => x[this.E]),
        );
        this.report(
          `${card.id} damages ${this.E}'s ships`,
          this.fresh.map((x) => x[this.E]),
        );
        for (let s = 0; s < this.fresh.length; s++) {
          this.perish(this.E, this.damaged[s][this.E]);
          [this.fresh[s][this.E], this.damaged[s][this.E]] = [0, this.fresh[s][this.E]];
        }
        this.ditch(this.remove(i));
        return;
      case "CC15": {
        const c = this.rolled.cluster;
        this.report(
          `${card.id} repairs ${this.B}'s ships`,
          this.damaged.map((x, s) => (s < SYSTEMS && cluster(s) === c ? x[this.B] : 0)),
        );
        const before = this.damaged.map((x) => x[this.B]);
        for (let s = c * 4; s < c * 4 + 4; s++) [this.fresh[s][this.B], this.damaged[s][this.B]] = [this.ships(s, this.B), 0];
        for (let s = this.rolled.symbol; s < SYSTEMS; s += 4) if (!this.fresh[s][this.B] && !this.damaged[s][this.B]) this.infest(s, 1, true);
        this.report(
          `${card.id} places ${this.B}'s damaged ships`,
          this.damaged.map((x, s) => (s < SYSTEMS && cluster(s) === c ? x[this.B] : x[this.B] - before[s])),
        );
        bury();
        return;
      }
    }
  }

  /** Blight Crises: each fresh Blight deals 3 hits and each damaged one 1, to Imperial ships first, then to every player's Loyal ships. */
  blights(only?: number) {
    for (let s = 0; s < (only === undefined ? this.fresh.length : SYSTEMS); s++) {
      if (only !== undefined && cluster(s) !== only) continue;
      let hits = 3 * this.fresh[s][this.B] + this.damaged[s][this.B];
      // Imperial Protectors
      if (!hits || (this.fresh[s][this.E] && this.laws.includes("F108"))) continue;
      if (this.spared !== null && this.ships(s, this.spared)) continue;
      // Protect Against the Blight
      if (this.bunkers.includes(s)) this.advance(this.fate.indexOf("F18"), 1, 3);
      this.blighting = true;
      hits = this.batter(s, this.E, hits, this.B);
      for (let seat = 0; seat < this.n; seat++) this.batter(s, seat, hits, this.B);
      this.blighting = false;
    }
  }

  /** Campaign Kit One: each Regent who placed an Outlaw title this round becomes an Outlaw. */
  flipTitles() {
    const leaving = this.order().filter((seat) => this.rebels[seat]);
    // the order matters only for who holds the Trust last
    if (leaving.length > 1 && this.first !== null && leaving.includes(this.first)) this.stack.push({ t: "leaving", seat: this.initiative });
    else leaving.forEach((seat) => this.outlaw(seat));
  }

  endRound() {
    const events = this.events;
    const before = this.initiative;
    const surpassed = this.seized === null && this.surpass ? this.surpass[0] : null;
    this.events = 0;
    const { jammed } = this;
    this.jammed = false;
    const { returned } = this;
    this.returned = false;
    const lights = this.unions.filter((u) => LIGHTS.includes(u.card.id));
    super.endRound();
    if (jammed) this.stack.push({ t: "crises", seat: this.initiative, rolled: false });
    for (const u of lights) this.players[u.seat].guild.push(...this.courtDiscard.splice(this.courtDiscard.indexOf(u.card), 1));
    this.handed(before);
    const next: Task | null = this.tucked !== null ? { t: "council", seat: this.tucked } : events && !returned ? { t: "event", seat: this.initiative } : null;
    if (next && this.rebels.some(Boolean)) this.stack.push({ t: "outlaws" }, next, { t: "titles", seat: this.initiative });
    else {
      this.flipTitles();
      if (next) this.stack.push(next);
    }
    // Sower of Division
    if (surpassed !== null && surpassed !== before && this.knows(surpassed, "F625") && this.players[surpassed].agents) this.stack.push({ t: "sow", seat: surpassed });
  }

  ends() {
    return false;
  }
  following(): Task {
    return this.chapter >= (this.era < 3 ? 3 : 4) ? { t: "intermission" } : { t: "chapter" };
  }
  score(a: Ambition, parade: number | null = null) {
    // an ambition nobody places in still scores (`RULINGS.md`)
    const empty = this.halls && a === "tyrant" && (this.markers.some((m) => m.box === a) || this.writ()) && !this.places(a).some(Boolean);
    super.score(a, parade);
    if (empty) this.racket(a, []);
  }
  /** The Boss's Act II objective. */
  racket(a: Ambition, place: number[]) {
    const boss = this.halls && this.era === 2 ? this.fate.indexOf("F28") : -1;
    if (boss < 0 || (a !== "warlord" && a !== "tyrant")) return;
    const p = this.players[boss];
    this.advance(boss, (a === "warlord" ? p.trophies.reduce((x, t) => x + t[AGENT], 0) : this.weapons(p)) * (place[boss] === 1 ? 2 : 1), 2);
  }
  scored(a: Ambition, place: number[], before: number[]) {
    if (a === "warlord") this.warlord = true;
    // Imperial Celebration
    if (this.regime === "peace" && this.players.some((p) => this.regent[p.seat] && place[p.seat] === 1)) for (const p of this.players) if (this.regent[p.seat] && place[p.seat] === 2) p.power += this.bonus(p);
    // Campaign Kit One's Steward: all the Power scoring gives the First Regent
    const steward = this.fate.indexOf("F1");
    if (this.kit && this.era === 1 && steward >= 0 && this.first === steward) this.advance(steward, this.players[steward].power - before[steward]);
    // Campaign Kit One's Admiral: each ambition won as a Regent advances 1 per cluster with an Empire-controlled system
    const admiral = this.fate.indexOf("F7");
    if (this.kit && this.era === 1 && admiral >= 0 && this.regent[admiral] && place[admiral] === 1)
      this.advance(
        admiral,
        new Set(
          Array.from({ length: SYSTEMS }, (_, s) => s)
            .filter((s) => this.fresh[s][this.E])
            .map(cluster),
        ).size,
      );
    if (a === this.commonwealth) this.share(a, before);
    // the Boss
    this.racket(a, place);
    // Oath of Peace
    if (a === "warlord") this.players.forEach((p, seat) => this.knows(seat, "F1502") && (p.power = before[seat]));
    // Ire of the Tycoons
    if (a === "tycoon") this.players.forEach((p, seat) => this.knows(seat, "F2003") && (p.power = before[seat]));
    // Vow of Survival: second place's Power for a win
    const second = this.markers.filter((m) => m.box === a).reduce((x, m) => x + m.second, 0);
    this.players.forEach((p, seat) => place[seat] === 1 && this.knows(seat, "F1802") && !(a === this.commonwealth && this.members[seat]) && (p.power = Math.min(p.power, before[seat] + second)));
    this.players.forEach((p, seat) => place[seat] === 1 && this.won(seat, a, p.power - before[seat]));
    // Banners of Hegemony: 2 Power for each Banner in a player's Trophies, placed or not
    if (a === "warlord" && this.laws.includes("F1003")) this.players.forEach((p, seat) => (p.power += 2 * (this.spoils[seat] ?? 0)));
  }
  endChapter() {
    this.warlord = false;
    // grand ambitions score with the declared ones, before Trophies and Captives return
    const chapter = this.chapter;
    // Portal Seekers: controlling the Portal token fulfills one more, of two at most
    const seeker = (seat: number) => this.has(this.players[seat], "F906") && this.opened && this.holds(this.portal!, seat);
    this.scoring = true;
    const grand =
      this.era === 3
        ? this.players.map((_, seat): [boolean, boolean] => {
            const [a, b] = this.grand(seat).map((x, i) => x && (this.fate[seat] !== "F12" || !this.laughs || this.laughs[i]));
            return seeker(seat) ? [true, a || b] : [a, b];
          })
        : [];
    this.scoring = false;
    // the Councilor's Act I: Regents who win an ambition, and Outlaws who win none
    const councilor = this.era === 1 ? this.fate.indexOf("F25") : -1;
    if (councilor >= 0 && this.regent[councilor]) {
      this.scoring = true;
      const winners = new Set(AMBITIONS.filter((a) => this.markers.some((m) => m.box === a)).map((a) => this.places(a).indexOf(1)));
      this.scoring = false;
      this.advance(councilor, 2 * this.players.filter((p) => this.regent[p.seat] === winners.has(p.seat)).length);
    }
    // Edenguard and Blightkin score here, and their markers leave the Tycoon and Empath boxes first
    let tied = 0;
    const alt = (box: Ambition, count: (seat: number) => number): [boolean, number | null] => {
      const ms = this.markers.filter((m) => m.box === (box === "tycoon" ? "edenguard" : "blightkin"));
      for (const m of ms) m.box = null;
      if (!ms.length) return [false, null];
      const all = this.players.map((_, seat) => count(seat));
      const before = this.players.map((p) => p.power);
      const logged = (r: [boolean, number | null]) => (
        this.log?.(`${box === "tycoon" ? "edenguard" : "blightkin"}: ${all.join(" ")} → ${this.players.map((p) => p.power).join(" ")} +${this.players.map((p, i) => p.power - before[i]).join(" ")}`),
        r
      );
      const top = Math.max(...all);
      const firsts = all.flatMap((k, i) => (k === top ? [i] : []));
      if (!top) return logged([true, null]);
      const [first, second] = [ms.reduce((x, m) => x + m.first, 0), ms.reduce((x, m) => x + m.second, 0)];
      if (firsts.length > 1) {
        tied++;
        // Campaign Kit One's Judge's Chosen takes first place, and the Rivals tied with them second
        if (this.kit && this.chosen !== null && firsts.includes(this.chosen)) {
          const gain = this.knows(this.chosen, "F1802") ? second : first + this.bonus(this.players[this.chosen]);
          this.players[this.chosen].power += gain;
          for (const i of firsts) if (i !== this.chosen) this.players[i].power += second + (this.regime === "peace" && this.regent[this.chosen] && this.regent[i] ? this.bonus(this.players[i]) : 0);
          this.won(this.chosen, box, gain, true);
          return logged([true, this.chosen]);
        }
        for (const i of firsts) this.players[i].power += second;
        return logged([true, null]);
      }
      // Vow of Survival: second place's Power for a win
      const gain = this.knows(firsts[0], "F1802") ? second : first + this.bonus(this.players[firsts[0]]);
      this.players[firsts[0]].power += gain;
      const runner = Math.max(...all.filter((_, i) => i !== firsts[0]));
      const seconds = all.flatMap((k, i) => (i !== firsts[0] && k === runner ? [i] : []));
      if (runner > 0 && seconds.length === 1) this.players[seconds[0]].power += second + (this.regime === "peace" && this.regent[firsts[0]] && this.regent[seconds[0]] ? this.bonus(this.players[seconds[0]]) : 0);
      this.won(firsts[0], box, gain, true);
      return logged([true, firsts[0]]);
    };
    this.eden = alt("tycoon", (seat) => this.edenguard(seat));
    this.kin = alt("empath", (seat) => this.blightkin(seat));
    this.scoring = true;
    this.ties = tied + AMBITIONS.filter((a) => this.markers.some((m) => m.box === a) && super.places(a).some(Boolean) && !super.places(a).includes(1)).length;
    this.scoring = false;
    this.called = AMBITIONS.map((a) => this.markers.some((m) => m.box === a) && (!HRF || this.places(a).some(Boolean)));
    this.champions = AMBITIONS.map(() => null);
    // Scoring Conspiracies: 1 for each still facedown and each showing a player in or tied for first, less 1 for each other
    const conspirator = this.fate.indexOf("F23");
    if (conspirator >= 0 && this.era === 3) {
      let k = 0;
      this.plots = this.plots.filter((x) => {
        const scored = x.box === "edenguard" ? this.eden[0] : x.box === "blightkin" ? this.kin[0] : this.called[AMBITIONS.indexOf(x.box)];
        // Guild Supremacy counts, and Judge's Chosen breaks no tie here (`RULINGS.md`)
        this.scoring = true;
        const counts = [...this.players.map((p) => this.count(x.box, p)), this.neutral?.[x.box as Ambition] ?? 0];
        this.scoring = false;
        const right = scored && x.of < this.n && counts[x.of] > 0 && counts[x.of] === Math.max(...counts);
        k += !scored || right ? 1 : -1;
        return !scored;
      });
      if (k > 0) this.advance(conspirator, k, 3);
      else this.objective[conspirator] -= k;
    }
    const tyrant = this.markers.some((m) => m.box === "tyrant");
    const host = tyrant ? this.players.findIndex((p) => this.has(p, "F1012")) : -1;
    const captives = host < 0 ? [] : this.players[host].captives.slice();
    const survivalist = this.bunkers.length && this.called[AMBITIONS.indexOf("tyrant")] ? this.players.findIndex((_, seat) => this.knows(seat, "F1802")) : -1;
    const safe = survivalist < 0 ? [] : this.players[survivalist].captives.slice();
    // Control the Twisted Passage, before scoring
    const wraith = this.wraith();
    if (wraith >= 0 && this.holds(TWISTED, wraith)) this.advance(wraith, this.passages.length, 3);
    const fallen = wraith < 0 ? [] : Array.from({ length: this.E + 1 }, (_, o) => this.players.reduce((x, p) => x + p.trophies[o][SHIP], 0));
    this.scoring = true;
    super.endChapter();
    this.scoring = false;
    if (this.warlord) {
      [this.spoils, this.wrecks] = [[], []];
      for (const c of this.cadres) if (c.by !== null && c.by >= 0) c.by = null;
    }
    // Green Vault empties when Tyrant scores
    if (this.called[AMBITIONS.indexOf("tyrant")]) for (const pile of [this.vault, ...this.cells]) for (const r of pile?.splice(0) ?? []) this.restock(r);
    const hosted = tyrant ? this.hosts.splice(0) : [];
    for (const row of hosted) row?.forEach((k, o) => this.restore(o, SHIP, k));
    const none: number[] = Array(this.E + 1).fill(0);
    const total = (...rows: number[][]) => rows.flat().reduce((x, k) => x + k, 0);
    // Vow of Survival keeps a Captive for each Bunker on the map, which the Survivalist chooses
    const guests = hosted[survivalist] ?? none;
    if (total(safe, guests) <= this.bunkers.length) {
      safe.forEach((k, o) => this.retain(survivalist, o, k));
      guests.forEach((k, o) => k && this.retain(survivalist, o, k, SHIP));
    } else this.stack.push({ t: "vow", seat: survivalist, left: this.bunkers.length, safe, ...(total(guests) && { ships: guests }) });
    // Blight Hunger returns its pieces after scoring
    this.hunger.forEach((t, owner) => t?.forEach((count, k) => (k === SHIP ? this.perish(owner, count) : this.restore(owner, k, count))));
    this.hunger = [];
    if (host >= 0) {
      // Happy Hosts keeps a Captive for each Banner its holder controls or nobody does, which its holder chooses
      // Campaign Kit One's Happy Hosts keeps no Captives
      const keep = this.kit ? 0 : this.banners.filter((s) => this.holds(s, host) || (this.controller(s) === null && !this.fresh[s][this.E])).length;
      const ships = hosted[host] ?? none;
      if (total(ships, captives) <= keep) {
        captives.forEach((k, o) => this.retain(host, o, k));
        ships.forEach((k, o) => k && this.retain(host, o, k, SHIP));
      } else if (keep) this.stack.push({ t: "hosts", seat: host, left: keep, ships, agents: captives });
    }
    grand.forEach(([a, b], seat) => {
      if (!a && !b) return;
      const power = GRAND[chapter - 1][a && b ? 1 : 0];
      this.players[seat].power += power;
      this.log?.(`${seat} fulfills ${a && b ? "both grand ambitions" : "a grand ambition"} for ${power} Power`);
      // the Magnate scraps 1 Monopoly of their choice
      const held = this.fate[seat] === "F3" ? RESOURCES.flatMap((_, i) => (this.monopolies[i] === seat ? [i] : [])) : [];
      if (held.length === 1) this.riches(seat, held[0]);
      else if (held.length) this.stack.push({ t: "riches", seat });
    });
    this.commonwealth = null;
    // Shatter the Relics and a Rival's Relic Cartel happen together, in the order the initiative holder picks (card FAQ)
    const redeemer = this.era === 3 ? this.fate.indexOf("F19") : -1;
    this.waiting = redeemer >= 0 && !!this.victors[redeemer] && this.purse(redeemer, "relic") > 0 && this.players.some((p, o) => o !== redeemer && this.has(p, "F311"));
    for (const p of this.players)
      for (const c of p.guild) {
        const r = CARTELS[c.id];
        if (r && !(this.waiting && r === "relic")) this.cartel(p.seat, r, c.id);
      }
    if (this.warlord)
      for (const p of this.players)
        for (const owner of [this.E, this.B, this.F])
          p.trophies[owner].forEach((count, k) => {
            this.restore(owner, k, count);
            p.trophies[owner][k] = 0;
          });
    // The Dead Live: the ships destroyed this chapter return fresh on the Twisted Passage
    fallen.forEach((k, o) => {
      const left = this.players.reduce((x, p) => x + p.trophies[o][SHIP], 0);
      for (const p of this.players) p.trophies[o][SHIP] = 0;
      if (o === this.E) this.imperial -= k - left;
      else this.players[o].ships -= k - left;
      this.fresh[TWISTED][o] += k + (this.dead[o] ?? 0);
    });
    if (wraith >= 0) this.dead = [];
    if (this.cadres.length) {
      const radical = this.fate.indexOf("F26");
      // Freestate Ambitions, after scoring and so before cleanup
      const boxes = this.pledges.length ? AMBITIONS : [];
      for (const a of boxes) if (this.champions[AMBITIONS.indexOf(a)] !== null) for (const r of this.pledged(a)) this.unpledge(a, r);
      const empty = RESOURCES.filter((r) => !this.supply[r]);
      // freeing a city beside a Cadre moves Stoke Discontent, so the order matters
      const matters =
        this.era === 2 && radical >= 0 && this.cadres.some(({ at }, i) => at !== null && !this.fresh[at][this.E] && empty.includes(RESOURCES[i]) && this.buildings[at].some((b) => b?.kind === "city" && b.owner < this.n));
      if (this.discontent && matters) this.stack.push({ t: "foremost", seat: this.initiative, radical, chapter, empty });
      else this.stir(radical, chapter, empty);
      for (const a of boxes) if (this.pledged(a).length) this.stack.push({ t: "unpledge", seat: radical, a });
    }
    this.marked = [];
    this.turned = false;
    if (this.partners) {
      const [current, future] = this.partners;
      const socialite = this.fate.indexOf("F27");
      this.players.forEach((p, seat) => seat !== socialite && seat !== current && (p.power += 2 * this.spotlights[seat]));
      this.spotlights = this.spotlights.map(() => 0);
      this.partners = [future, current];
    }
    if (this.ball) this.discard.push(...this.ball.splice(0));
    if (this.duty) {
      // The Herald's Duty, in cleanup
      for (const p of this.players) {
        this.duty.push(...p.guild.filter((c) => HERALDS[c.id]));
        p.guild = p.guild.filter((c) => !HERALDS[c.id]);
      }
      this.recall();
      this.laws = this.laws.filter((id) => !HERALD_EDICTS.includes(id));
      if (chapter < 4) this.stack.push({ t: "proclaim", seat: this.fate.indexOf("F31") });
    }
    this.finale();
    this.victors = [];
    this.arbitrated = false;
    this.laughs = null;
    this.fed = 0;
  }

  stealable(seat: number, r: Resource) {
    return (
      super.stealable(seat, r) ||
      (r === "psionic" && this.knows(seat, "F1403") && this.well > 0) ||
      (r === "psionic" && this.sympathy > 0 && this.has(this.players[seat], "RA12")) ||
      (this.knows(seat, "F1202") && this.hoard.includes(r)) ||
      this.thawed(seat).some((x) => x.r === r) ||
      this.iced(seat, r) > 0 ||
      (this.first === seat && this.trust.includes(r))
    );
  }
  /** From the Pirate Hoard and the Well of Empathy too: cards that hold resources have slots for them. */
  strip(p: Player, r: Resource, stored = true) {
    let k = 0;
    if (p.lore.includes("F1202") && stored) {
      k += this.hoard.filter((x) => x === r).length;
      this.hoard = this.hoard.filter((x) => x !== r);
    }
    if (r === "psionic" && p.lore.includes("F1403")) [k, this.well] = [k + this.well, 0];
    if (r === "psionic" && this.has(p, "RA12")) [k, this.sympathy] = [k + this.sympathy, 0];
    // the Green Vault's, once thawed
    if (this.keeper === p.seat && !this.knows(p.seat, "F2002")) {
      k += this.vault.filter((x) => x === r).length;
      this.vault = this.vault.filter((x) => x !== r);
    }
    if (this.cells[p.seat]) {
      k += this.cells[p.seat].filter((x) => x === r).length;
      this.cells[p.seat] = this.cells[p.seat].filter((x) => x !== r);
    }
    this.expend(r, k);
    return super.strip(p, r, stored) + k;
  }
  expend(r: Resource, k = 1) {
    if (!this.discontent) return super.expend(r, k);
    for (; k > 0; k--) this.discontent.push(r);
  }
  /** Growing Discontent takes what a Prelude spent. */
  stocked(r: Resource) {
    return this.discontent ? this.supply[r] > 0 : super.stocked(r);
  }
  /** A Free city's tax or raid may gain from Growing Discontent. */
  gain(seat: number, r: Resource) {
    if (!this.tapping || !this.discontent?.includes(r)) return super.gain(seat, r);
    if (this.supply[r]) this.stack.push({ t: "source", seat, r });
    else this.siphon(seat, r);
  }
  /** `seat` gains a resource of type `r` from Growing Discontent. */
  siphon(seat: number, r: Resource, stolen = false) {
    this.discontent!.splice(this.discontent!.indexOf(r), 1);
    if (stolen) this.stolen(seat, r);
    else this.hold(seat, r);
  }
  /** Content with Your Riches: the Magnate scraps Monopoly `i` and every resource of its type in their play area. */
  riches(seat: number, i: number) {
    const r = RESOURCES[i];
    const p = this.players[seat];
    const of = (x: readonly (Resource | null)[]) => x.filter((y) => y === r).length;
    let k = this.supply[r] + of(p.slots) + of(p.extra);
    this.supply[r] = 0;
    p.slots = p.slots.map((x) => (x === r ? null : x));
    p.extra = p.extra.filter((x) => x !== r);
    for (const [has, pile] of [
      [this.has(p, "F302"), "league"],
      [this.first === seat, "trust"],
      [p.lore.includes("F1202"), "hoard"],
      [this.keeper === seat, "vault"],
    ] as const) {
      if (!has) continue;
      k += of(this[pile]);
      this[pile] = this[pile].filter((x) => x !== r);
    }
    if (this.cells[seat]) {
      k += of(this.cells[seat]);
      this.cells[seat] = this.cells[seat].filter((x) => x !== r);
    }
    if (r === "weapon" && this.has(p, "F1503")) [k, this.arsenal] = [k + this.arsenal, 0];
    if (r === "psionic" && p.lore.includes("F1403")) [k, this.well] = [k + this.well, 0];
    if (r === "psionic" && this.has(p, "RA12")) [k, this.sympathy] = [k + this.sympathy, 0];
    this.removed[i] += k;
    this.monopolies[i] = null;
    this.retired.push(i);
  }
  /** The cards `seat` holds, the Court deck's, and the Laws, for `recount`. */
  dealt(seat: number) {
    const { guild, lore } = this.players[seat];
    return { gains: [...guild.map((c) => c.id), ...lore], adds: this.courtDeck.map((c) => c.id), laws: [...this.laws] };
  }
  /** Logs `seat`'s objective, and what resolving it changed since `before`. */
  recount(seat: number, before: ReturnType<Campaign["dealt"]>) {
    const now = this.dealt(seat);
    // by count, since the kit and later Fates add copies of cards already there
    const fresh = (a: string[], b: string[]) => {
      const had = [...b];
      return a.filter((id) => !had.includes(id) || !had.splice(had.indexOf(id), 1));
    };
    const adds = fresh(now.adds, before.adds);
    // the Caretaker's lore cards come off the deck unseen
    const lore = adds.filter((id) => /^L\d/.test(id)).length;
    const faith = adds.filter((id) => id.startsWith("FAITH")).length;
    const many = (n: number, card: string) => (n ? [`${n} ${card}${n > 1 ? "s" : ""}`] : []);
    const parts = [
      ["gains", fresh(now.gains, before.gains)],
      ["loses", fresh(before.gains, [...now.gains, ...adds])],
      ["adds to the Court deck", [...adds.filter((id) => !/^(L\d|FAITH)/.test(id)), ...many(lore, "lore card"), ...many(faith, "Faithful action card")]],
      ["adds to the Laws", fresh(now.laws, before.laws)],
      ["removes from the Laws", fresh(before.laws, now.laws)],
    ] as const;
    const said = parts.flatMap(([verb, ids]) => (ids.length ? [`${verb} ${ids.join(", ")}`] : []));
    this.log!(`${seat} ${this.objective[seat] ? "fails" : "completes"} their objective${said.length ? `: ${said.join("; ")}` : ""}`);
  }
  /** Requisition Ships: the ships of `seat` an Imperial ship can replace. */
  requisitions(seat: number): Choice[] {
    const out: Choice[] = [];
    if (this.imperial)
      for (let s = 0; s < this.fresh.length; s++) {
        if (!this.starports(s, seat)) continue;
        if (this.loose(s, seat) > 0) out.push({ kind: "foundry", system: s, piece: "fresh" });
        if (this.damaged[s][seat]) out.push({ kind: "foundry", system: s, piece: "damaged" });
      }
    return out;
  }
  /** The objective marker's starting space for `fate` in Act `act`. An A or B Fate has none in Act III. */
  start(fate: string, act: number) {
    const added = NEW_FATES.find((f) => f.id === fate);
    const spaces = added
      ? added.start[act]
      : (this.kit && KIT_START[`${fate}|${act}`]) ||
        (act === 1 ? FATES.find((f) => f.id === fate)!.start : act === 2 ? [...FATES, ...B_FATES].find((f) => f.id === fate)!.second : C_FATES.find((f) => f.id === fate)?.third);
    return spaces?.[this.n - 2] ?? 0;
  }
  /** The new Fates an Act deals. They go out before the old ones, so a table that asked for them meets them. */
  arrivals(act = 1) {
    if (!this.halls) return [];
    return shuffle(
      NEW_FATES.filter((f) => f.act === act && (f.id !== "F27" || this.n > 2)).map((f) => f.id),
      this.rng,
    );
  }
  /** The Intermission after Acts I and II: each player chooses a Fate and the next Act begins. Act III ends the campaign instead. */
  intermission() {
    const n = this.n;
    if (this.era === 3) return this.finish(this.order());
    for (const seat of this.order()) {
      const before = this.log && this.dealt(seat);
      if (this.era === 1) this.resolve(seat);
      else this.conclude(seat);
      if (before) this.recount(seat, before);
    }
    const power = this.players.map((p) => p.power);
    this.players.forEach((p, seat) => (p.power -= this.objective[seat]));
    // B. Clear Court
    for (const { card, agents } of this.court) {
      this.disperse(agents);
      if (card.kind !== "council") this.courtDeck.push(card);
    }
    this.court = this.court.filter((c) => c.card.kind === "council");
    this.courtDeck.push(...this.attachments.splice(0).map((x) => x.card));
    this.scrapped.push(...this.courtDiscard.splice(0));
    // C. Clear Pieces
    for (const row of this.hosts.splice(0)) row?.forEach((k, o) => this.restore(o, SHIP, k));
    [this.spoils, this.wrecks] = [[], []];
    for (const c of this.cadres) if (c.by !== null && c.by >= 0) c.by = null;
    this.levy.forEach((k, o) => this.restore(o, SHIP, k ?? 0));
    this.levy = [];
    this.scarred = [];
    for (const p of this.players) {
      this.disperse(p.captives);
      p.trophies.forEach((x, owner) =>
        x.forEach((count, k) => {
          this.restore(owner, k, count);
          x[k] = 0;
        }),
      );
    }
    for (const r of [...this.trust.splice(0), ...this.league.splice(0)]) this.restock(r);
    // Arsenal Keepers' frozen Weapons
    this.restock("weapon", this.arsenal);
    this.arsenal = 0;
    for (const r of this.boxed.splice(0)) {
      this.restock(r);
      this.neutral![box(r)]--;
    }
    // D. Repair & Destroy Pieces
    this.flagship.forEach((f, seat) => {
      for (const row of f ? [f.upgrades, f.armor] : [])
        row.forEach((x, i) => {
          // an Upgrade with Armor, damaged or not, cannot be destroyed (rule 20.3)
          if (!x?.damaged || (row === f!.upgrades && f!.armor[i])) return;
          row[i] = null;
          this.restore(seat, PIECE[x.kind]);
        });
    });
    for (let s = 0; s < SYSTEMS; s++) {
      [this.fresh[s][this.B], this.damaged[s][this.B]] = [this.ships(s, this.B), 0];
      for (let seat = 0; seat <= n; seat++) {
        this.restore(seat, SHIP, this.damaged[s][seat]);
        this.damaged[s][seat] = 0;
      }
      const empty = this.fresh[s][this.B] > 0 && !this.fresh[s].some((k, seat) => k && seat !== this.B);
      for (let i = this.buildings[s].length - 1; i >= 0; i--) {
        const b = this.buildings[s][i];
        if (!b || !(b.damaged || empty)) continue;
        this.raze(s, i);
        this.restore(b.owner, PIECE[b.kind]);
      }
      // Banners of Hegemony: Banners are destroyed like buildings
      if (this.banners.includes(s) && (empty || this.tattered.includes(s))) this.banners.splice(this.banners.indexOf(s), 1);
    }
    this.tattered = [];
    // E. Shift Initiative & Power
    this.initiative = this.ahead()[0];
    for (const p of this.players) if (p.power > 1) p.power -= Math.floor(p.power / 2);
    this.log?.(`Act ${this.era} ends: Power ${power.join(" ")}, objectives ${this.objective.join(" ")}, then ${this.players.map((p) => p.power).join(" ")}`);
    // F. Choose Fate: 1 new Fate beside their own for a completed objective, 2 new Fates for a failed one
    const fates = [
      ...this.arrivals(this.era + 1),
      ...shuffle(
        (this.era === 1 ? B_FATES : C_FATES).map((f) => f.id),
        this.rng,
      ),
    ];
    const order = this.order();
    for (const seat of order) this.offered[seat] = this.objective[seat] ? fates.splice(0, 2) : [this.fate[seat]!, ...fates.splice(0, 1)];
    // slots that closed in step D discard before anyone picks a Fate
    const discards: Task[] = this.stack.filter((t) => t.t === "overflow" || t.t === "shed");
    this.stack = [...this.stack.filter((t) => !discards.includes(t)), { t: "next" }, ...order.reverse().map((seat): Task => ({ t: "fate", seat })), ...discards];
    // the Radical picks before anyone chooses a Fate
    const radical = this.era === 1 ? this.fate.indexOf("F26") : -1;
    if (radical >= 0 && !this.objective[radical]) this.stack.push({ t: "reserve", seat: radical });
  }

  /** The campaign's winner among `seats`: the most Power, then an A Fate over a B Fate over a C Fate, then turn order. */
  finish(seats: number[]) {
    const pirate = this.fate.indexOf("F12");
    if (this.haven !== null && pirate >= 0)
      return void this.stack.push(
        { t: "finish", seats },
        ...this.order()
          .filter((seat) => seat !== pirate)
          .reverse()
          .map((seat): Task => ({ t: "guess", seat })),
      );
    const tier = (seat: number) => dealtIn(this.fate[seat]!);
    const best = this.ahead(seats);
    const top = Math.min(...best.map(tier));
    this.over = true;
    this.winner = best.find((s) => tier(s) === top)!;
    if (tier(this.winner) === 3 && !this.objective[this.winner] && this.players[this.winner].power >= 1) this.log?.(`${this.winner} finishes the final objective`);
    this.log?.(`winner ${this.winner} with ${this.players[this.winner].power}`);
  }
  /** The Pirate Haven at the end of Act III, after each Rival's `guess`. A right guess is 10 Power from the Pirate, and none is 10 Power to the Pirate. */
  unmask() {
    const pirate = this.fate.indexOf("F12");
    if (this.haven === null || pirate < 0) return;
    const haven = this.haven;
    this.haven = null;
    for (const seat of this.finders) {
      this.players[seat].power += 10;
      this.log?.(`${seat} finds the Pirate Haven at ${name(haven)}`);
    }
    const p = this.players[pirate];
    p.power += this.finders.length ? -10 : 10;
    this.finders = [];
  }
  /** Who would win Edenguard or Blightkin, if it's declared and anyone would. */
  victor(a: "edenguard" | "blightkin") {
    if (!this.markers.some((m) => m.box === a)) return;
    const all = this.players.map((p) => this.count(a, p));
    const top = Math.max(...all);
    const firsts = all.flatMap((k, i) => (top && k === top ? [i] : []));
    return firsts.length === 1 ? firsts[0] : firsts.find((i) => this.kit && i === this.chosen);
  }
  /** Whether `seat` fulfills each of their A or B Fate's two grand ambitions. The Caretaker's scrap what they cost here. */
  grand(seat: number): [boolean, boolean] {
    const p = this.players[seat];
    const rivals = this.players.filter((_, s) => s !== seat);
    const won = (a: Ambition) => (this.markers.some((m) => m.box === a) ? this.places(a).indexOf(1) : -1);
    const beaten = (a: Ambition) => won(a) < 0 || won(a) === seat || won(a) >= this.n;
    const planets = Array.from({ length: SYSTEMS }, (_, s) => s).filter((s) => TYPE[s]);
    const afloat = (s: number) => this.fresh.reduce((x, r, i) => x + r[s] + this.damaged[i][s], 0);
    switch (this.fate[seat]) {
      case "F1": {
        const outlaws = this.buildings.every((bs, s) => bs.every((b) => b?.kind !== "city" || b.owner >= this.n || this.regent[b.owner] || this.fresh[s][this.E]));
        return [this.regent[seat] && outlaws, this.first === seat && this.trust.length > this.chapter];
      }
      case "F2": {
        const a = this.commonwealth;
        if (!a) return [false, false];
        const tally = (member: boolean) => this.players.filter((_, s) => this.members[s] === member).map((q) => this.count(a, q));
        const common = tally(true).reduce((x, k) => x + k, 0);
        if (!common || [...tally(false), this.neutral?.[a] ?? 0].some((k) => k >= common)) return [false, false];
        let free = 0;
        this.buildings.forEach((bs, s) => {
          const c = this.controller(s);
          if (!this.fresh[s][this.E] && (c === null || this.members[c])) free += bs.filter((b) => b?.owner === this.F && b.kind === "city").length;
        });
        return [free >= 3, free >= 7];
      }
      case "F3": {
        const k = this.monopolies.filter((s) => s === seat).length;
        return [k >= 1, k >= 2];
      }
      case "F4": {
        const cards = [...this.court.map((c) => c.card), ...this.attachments.map((x) => x.card)];
        return [new Set(p.guild.flatMap((c) => c.suit ?? [])).size > this.chapter, 2 * cards.filter((c) => c.kind === "guild").length > cards.length];
      }
      case "F6":
        return [rivals.every((q) => p.guild.length > q.guild.length), this.initiative === seat];
      case "F7":
        return this.regent[seat] ? [planets.filter((s) => this.holds(s, seat)).length >= 9, this.players.every((_, s) => s === seat || afloat(seat) > afloat(s))] : [false, false];
      case "F8": {
        const k = this.markers.filter((m) => m.box && this.ideal(m.box)).length;
        return [k >= 2, k >= 3];
      }
      case "F9":
        return [this.opened && this.holds(this.portal!, seat), this.delivered > this.chapter];
      case "F10":
        return [beaten("tyrant"), this.banners.length > this.chapter];
      case "F12": {
        const s = this.haven;
        if (s === null || this.hoard.length < 2) return [false, false];
        return [!this.players.some((_, o) => o !== seat && this.present(s, o)), this.present(s, seat)];
      }
      case "F11": {
        const none = this.buildings.every((bs) => !bs.some(Boolean));
        return beaten("warlord") ? [this.players.every((q) => q.outrage.length > 0), this.rubble.length > this.chapter || none] : [false, false];
      }
      case "F5":
        return [!!(this.fed & 1), !!(this.fed & 2)];
      case "F15": {
        const k = this.peace.filter(Boolean).length;
        return [k >= 2, k >= 5];
      }
      case "F13":
        return [beaten("warlord"), this.hunger.reduce((x, t) => x + (t?.reduce((y, k) => y + k, 0) ?? 0), 0) > this.chapter];
      case "F14": {
        const psionic = (q: Player) => this.owned(q.seat, "psionic");
        return [!this.jails(seat) && !this.taken(seat).length, rivals.reduce((x, q) => x + psionic(q), 0) > psionic(p)];
      }
      case "F26":
        return [AMBITIONS.every(beaten) && (["edenguard", "blightkin"] as const).every((a) => [undefined, seat].includes(this.victor(a))), RESOURCES.filter((r) => !this.supply[r]).length >= this.chapter];
      case "F25":
        return [beaten("tyrant"), this.turned || (this.regent[seat] && this.regent.filter(Boolean).length === 1)];
      case "F29": {
        const suits = (q: Player) => new Set(q.guild.flatMap((c) => c.suit ?? [])).size;
        return [beaten("tyrant"), rivals.every((q) => suits(p) > suits(q))];
      }
      case "F27": {
        const k = this.partners ? this.spotlights[seat] + this.spotlights[this.partners[0]] : 0;
        return [k >= 3, k >= 5];
      }
      case "F28": {
        const agents = (q: Player) => q.trophies.reduce((x, t) => x + t[AGENT], 0);
        return [rivals.every((q) => agents(p) > agents(q)), rivals.every((q) => this.weapons(p) > this.weapons(q))];
      }
      case "F16": {
        const fiefs = (s: number) => this.seats.filter((_, c) => this.lord(c) === s).length;
        return [this.players.every((_, s) => s === seat || fiefs(seat) > fiefs(s)), this.seats.filter((x) => x && this.holds(x[0], seat)).length > this.chapter];
      }
    }
    return [false, false];
  }

  /** A Fate's Act II Resolution card. `RESOLUTION2` holds the cards it adds to the Court deck. */
  conclude(seat: number) {
    const fate = this.fate[seat]!;
    const done = !this.objective[seat];
    if (done && fate === "F29") this.heist(seat);
    if (!done && fate === "F25") this.forget("CO09");
    if (fate === "F26" && this.reserved) {
      if (done) {
        this.issue(this.reserved);
      }
      this.reserved = null;
    }
    const cards = [...((RESOLUTION2[fate] ?? HALLS_RESOLUTION2[fate])?.[done ? "done" : "failed"] ?? [])];
    const bury = (which: (c: Court) => boolean) => this.bury(...this.dredge(which));
    switch (fate) {
      case "F2":
        // Spirit of Freedom, or the Commonwealth Ambition marker goes
        if (done) {
          this.grant(seat, "F224");
        } else this.laws = this.laws.filter((x) => x !== "F214");
        break;
      case "F3":
        if (done) {
          bury((c) => c.name === "Mining Interest" || c.name === "Shipping Interest");
          this.hire(seat, FATE_CARDS.F322);
        } else {
          cards.push(FATE_CARDS.F323, FATE_CARDS.F324);
          this.monopolies.forEach((holder, i) => {
            if (holder !== null) return;
            this.retired.push(i);
            cards.push(RESOLUTION.F3.failed.find((c) => c.suit === RESOURCES[i])!);
          });
        }
        break;
      case "F4":
        if (done) cards.push(...["F416", "F417", "F418", "F419", "F420", "F421"].map((id) => FATE_CARDS[id]));
        else {
          cards.push(FATE_CARDS.F422);
          this.laws = this.laws.filter((x) => x !== "F413");
        }
        break;
      case "F8": {
        // The Prophet for The Young Light, or Set Lay Doctrine and Repressed Faith
        const p = this.players[seat];
        const light = p.guild.findIndex((c) => c.id === "F816");
        if (!done) this.laws.push("F827", "F828");
        else if (light >= 0) {
          this.scrapped.push(...p.guild.splice(light, 1));
          this.hire(seat, FATE_CARDS.F825);
        }
        break;
      }
      case "F6":
        if (!done) break;
        this.laws.push("F619");
        cards.push(FATE_CARDS.F620, FATE_CARDS.F621);
        break;
      case "F5":
        if (done) cards.push(FATE_CARDS.F517, FATE_CARDS.F518, FATE_CARDS.F519);
        else bury((c) => UNSTABLE.some((u) => u.id === c.id));
        break;
      case "F9":
        cards.push(FATE_CARDS[done ? "F905" : "F906"]);
        if (done && this.flagship[seat]) this.stack.push({ t: "outfit", seat });
        if (done) break;
        this.opened = true;
        this.clues = [];
        this.forget("F902");
        break;
      case "F10":
        if (done) {
          this.hire(seat, FATE_CARDS.F1006);
        } else {
          cards.push(FATE_CARDS.F1009, FATE_CARDS.F1010);
          this.flags = this.banners.length;
        }
        break;
      case "F13":
        if (done) {
          // Blight Fury
          this.grant(seat, "F1304");
          cards.push(...["F1305", "F1306", "F1307", "F1308", "F1309"].map((id) => FATE_CARDS[id]));
        } else cards.push(FATE_CARDS.F1309, FATE_CARDS.F1310, FATE_CARDS.F1311);
        break;
      case "F11":
        if (done) break;
        cards.push(FATE_CARDS.F1111);
        this.forget("F1103");
        this.forget("F1104");
        this.fragments = [];
        this.hammer = null;
        break;
      case "F12": {
        if (done) {
          this.hire(seat, FATE_CARDS.F1205);
        } else cards.push(FATE_CARDS.F1205);
        if (done) this.stack.push({ t: "stash", seat });
        else for (const r of this.hoard.splice(0)) this.restock(r);
        if (!done) this.reclaim(seat, "F1203");
        break;
      }
      case "F14":
        this.forget("F1402");
        // a completed objective flips the Witnesses on the map to Psionic in the supply
        if (done) {
          this.restock("psionic", this.witnesses.length);
          this.minted += this.witnesses.length;
        }
        this.witnesses = [];
        break;
      case "F15": {
        if (done) {
          cards.push(FATE_CARDS.F1505, FATE_CARDS.F1506);
          break;
        }
        this.forget("F1502");
        if (this.reclaim(seat, "F1503")) {
          this.restock("weapon", this.arsenal);
          this.arsenal = 0;
        }
        break;
      }
      case "F16":
        if (done) {
          // Warden's Levy and 2 Feast Days
          this.grant(seat, "F1612");
          cards.push(FATE_CARDS.F1613, FATE_CARDS.F1614);
          break;
        }
        this.forget("F1602");
        if (this.attachments.some((x) => x.card.id === "F1602")) this.issued--;
        this.attachments = this.attachments.filter((x) => x.card.id !== "F1602");
        break;
    }
    this.issue(...cards);
  }

  /** A Fate's Act I Resolution card. */
  resolve(seat: number) {
    const fate = this.fate[seat]!;
    const done = !this.objective[seat];
    const cards = (RESOLUTION[fate] ?? HALLS_RESOLUTION[fate])?.[done ? "done" : "failed"] ?? [];
    this.issue(...cards);
    switch (fate) {
      case "F26":
        for (const c of this.cadres) {
          if (done) c.worn = 0;
          else if (c.worn >= 2) [c.at, c.worn] = [null, 0];
        }
        return;
      case "F25":
        if (!done) {
          this.forget("CO02");
          this.agreed = false;
        }
        return;
      case "F1":
        if (done) this.laws.push("F108");
        else this.reclaim(seat, "F103");
        return;
      case "F4": {
        this.reclaim(seat, "F403");
        if (done) return;
        const suits = (p: Player, r?: Resource) => p.guild.filter((c) => c.suit === r).length;
        const mine = LIAISONS.filter((c) => this.players.every((q, s) => s === seat || suits(this.players[seat], c.suit) > suits(q, c.suit)));
        this.issue(...mine);
        return;
      }
      case "F5": {
        this.forget("F502");
        const map = this.golems.filter((g) => g.system !== null);
        if (done) {
          for (const g of map) [g.system, g.seat, g.slot] = [null, seat, null];
          const lore = this.loreDeck.splice(-this.n);
          this.issue(...lore, ...UNSTABLE);
          return;
        }
        // a scrapped Golem is nowhere
        for (const g of map) g.system = null;
        const cards = UNSTABLE.filter((_, k) => this.golems.some((g) => g.kind === k && g.seat !== null));
        this.reclaim(seat, "F504");
        this.issue(...cards);
        return;
      }
      case "F3":
        if (!done) return;
        for (const id of ["BC02", "BC09"]) {
          const i = this.courtDiscard.findIndex((c) => c.id === id);
          if (i >= 0) this.bury(...this.courtDiscard.splice(i, 1));
        }
        return;
      case "F7":
        if (!done) {
          this.laws = this.laws.filter((x) => x !== "F703");
          return;
        }
        this.hire(seat, FATE_CARDS.F705);
        return;
      case "F6":
        if (!done) return this.forsake(seat);
        this.hire(seat, RESOLUTION.F6.failed[0]);
        return;
      case "F2":
        if (!done) return;
        this.grant(seat, "F204");
        return;
      case "F8": {
        this.forget("F803");
        if (done) this.hire(seat, FATE_CARDS.F816);
        this.issue(...this.faith.map(FAITH));
        this.faith = [];
        return;
      }
    }
  }

  /** A B Fate's Act II setup steps that follow gaining the Flagship. */
  equip(seat: number) {
    const p = this.players[seat];
    const f = this.flagship[seat]!;
    if (this.fate[seat] === "F9") {
      f.upgrades[SLIPSTREAM] = { kind: "starport", damaged: false };
      f.upgrades[HULL] = { kind: "city", damaged: false };
      p.starports--;
      p.cities--;
      this.fit(seat);
      // the player to the right writes down a planet
      this.stack.push({ t: "hide", seat: (seat + this.n - 1) % this.n });
    }
    if (this.fate[seat] === "F11") {
      f.upgrades[SLIPSTREAM] = { kind: "starport", damaged: false };
      p.starports--;
    }
    if (this.fate[seat] === "F12") {
      f.upgrades[TRACTOR] = { kind: "starport", damaged: false };
      f.upgrades[DEFENSE] = { kind: "starport", damaged: false };
      p.starports -= 2;
      // Replenish: a ship on the gate of each cluster with no Loyal ships
      for (let gate = 0; gate < SYSTEMS; gate += 4) if (![0, 1, 2, 3].some((k) => this.ships(gate + k, seat))) this.place(seat, gate, 1);
    }
    if (this.fate[seat] === "F10") {
      f.upgrades[SLIPSTREAM] = { kind: "starport", damaged: false };
      f.upgrades[DEFENSE] = { kind: "starport", damaged: false };
      p.starports -= 2;
      // Replenish to 6 Loyal ships beside the Flagship, then scrap any 4
      let loyal = -1;
      for (let s = 0; s < SYSTEMS; s++) loyal += this.ships(s, seat);
      this.place(seat, f.system, Math.max(0, Math.min(6 - loyal, p.ships)));
      for (let k = 0; k < 4; k++) this.stack.push({ t: "scrapShip", seat, supply: true });
    }
  }

  /** Replaces the Councilor's seat card with `id`, on its front. */
  seatCouncilor(seat: number, id: string) {
    for (const old of SEATS) this.forget(old);
    this.grant(seat, id);
    this.agreed = false;
  }

  /** A Fate's Act II setup card: a kept A Fate's, or a B Fate's. */
  secondSetup(seat: number) {
    const fate = this.fate[seat]!;
    this.objective[seat] = this.start(fate, 2);
    if (fate === "F25") {
      this.seatCouncilor(seat, "CO08");
      this.grant(seat, "CO09");
      this.laws.push("CO10");
    }
    if (fate === "F26") {
      this.laws.push("RA13", "RA14");
      this.discontent = [];
      this.hire(seat, HALLS_CARDS.RA12);
    }
    if (fate === "F27") {
      this.hire(seat, HALLS_CARDS.SO02);
      this.laws.push("SO03");
      this.ball = [];
      this.discard.push(this.cards().findLast((c) => c.event)!);
    }
    if (fate === "F29") {
      this.laws.push("SP03");
      this.grant(seat, "SP02");
    }
    if (fate === "F28") {
      // Clashes and Mob Captain
      this.laws.push("BO03");
      this.hire(seat, HALLS_CARDS.BO02);
    }
    if (fate === "F9") {
      // Uncovering Clues. The player to the right writes down a planet.
      this.grant(seat, "F902");
    }
    if (fate === "F16") {
      // Claims of Nobility
      this.grant(seat, "F1602");
    }
    if (fate === "F15") {
      // Oath of Peace and Arsenal Keepers, after Provoking Weapon Outrage
      this.calm(seat);
      this.outrage(seat, "weapon", null);
      this.grant(seat, "F1502");
      this.hire(seat, FATE_CARDS.F1503);
    }
    if (fate === "F14") {
      // Witnesses and Well of Empathy: a Witness at each Weapon planet
      this.calm(seat);
      this.grant(seat, "F1402");
      this.grant(seat, "F1403");
      for (let s = 0; s < SYSTEMS; s++) if (TYPE[s] === "weapon") this.witnesses.push(s);
    }
    if (fate === "F13") {
      // Spore Ships. `next()` scraps 2 Loyal ships from the supply or the map and refills the fleet to 8.
      this.hire(seat, FATE_CARDS.F1302);
    }
    if (fate === "F12") {
      // Pirate Hoard and Pirate Fleet
      this.grant(seat, "F1202");
      this.hire(seat, FATE_CARDS.F1203);
    }
    if (fate === "F11") {
      // Sycophants and Hammer Fragments: a Fragment on each planet of the rolled symbol
      this.hire(seat, FATE_CARDS.F1102);
      this.grant(seat, "F1103");
      this.dice();
      for (let s = this.rolled.symbol; s < SYSTEMS; s += 4) this.fragments.push(s);
    }
    if (fate === "F10") {
      // Planting Banners, Banners of Hegemony and Song of the Banner
      this.grant(seat, "F1002");
      this.grant(seat, "F1004");
      this.laws.push("F1003");
    }
    if (fate === "F1") this.laws.push("F113");
    if (fate === "F3") {
      // the Monopoly cards, Gain Monopolies, Monopoly Consent and War Profiteering
      this.monopolies = RESOURCES.map(() => null);
      this.laws.push("F318", "F319", "F320");
    }
    // Advocate's Demand and Guild Negotiations
    if (fate === "F4") this.laws.push("F413", "F414");
    if (fate === "F5") {
      // Librarians, Knowledge Set Free and the extra Event card
      this.hire(seat, FATE_CARDS.F513);
      this.laws.push("F514", "F515");
    }
    if (fate === "F2") {
      // Commonwealth Ambition, Call for Armistice and Commonwealth Membership
      this.laws.push("F214", "F215", "F222");
      this.members = this.players.map(() => true);
      this.armistices = 2;
    }
    if (fate === "F8") {
      // Set Doctrine and Doctrinal Faith
      this.doctrine = this.initiative === seat ? "zeal" : "wisdom";
      this.ideals = AMBITIONS.map(() => null);
    }
    if (fate === "F7") {
      this.issue(FATE_CARDS.F713);
    }
    if (fate === "F6") {
      // Partisan Seizing is now everyone's, and the Partisan gains People's Hero
      this.laws.push("F616");
      this.forget("F603");
      this.grant(seat, "F617");
    }
  }

  /** A Fate's Act III setup card. Only a C Fate has an objective. */
  thirdSetup(seat: number) {
    const fate = this.fate[seat]!;
    this.objective[seat] = HRF && fate === "F20" ? 15 : this.start(fate, 3);
    // Imperial Sponsor, and Govern with Authority in place of Govern the Imperial Reach
    if (fate === "F1") this.laws.push("F123", "F124");
    // Closed & Open Economy
    if (fate === "F3") this.laws.push("F327");
    // The Mighty Do What they Will
    if (fate === "F25") {
      this.seatCouncilor(seat, "CO19");
      this.turned = false;
    }
    if (fate === "F26") {
      this.laws.push("RA22", "RA19");
      this.grant(seat, "RA21");
      this.pledges = AMBITIONS.map(() => []);
      this.neutral ??= { tycoon: 0, tyrant: 0, warlord: 0, keeper: 0, empath: 0 };
    }
    if (fate === "F27") {
      this.laws.push("SO12", "SO13");
      this.spotlights = Array(this.n).fill(0);
    }
    if (fate === "F28") this.laws.push("BO10");
    if (fate === "F29") this.hire(seat, HALLS_CARDS.SP11);
    if (fate === "F30") {
      this.grant(seat, "MA02");
      this.grant(seat, "MA03");
      this.mind = [];
    }
    if (fate === "F31") {
      // The Herald's Duty and its Guild cards, and the five edicts
      this.grant(seat, "HE07");
      this.duty = Object.keys(HERALDS).map((id) => HALLS_CARDS[id]);
      this.issued += this.duty.length;
      this.crier = [...HERALD_EDICTS];
    }
    // Sower of Division
    if (fate === "F6") {
      this.grant(seat, "F625");
    }
    if (fate === "F22") {
      // Catapult Overdrive, Breaking Gates & Placing Passages, Passages & The Twisted Passage
      const row = () => this.fresh[0].map(() => 0);
      this.fresh.push(row());
      this.damaged.push(row());
      this.buildings.push([]);
      this.grant(seat, "F2202");
      this.laws.push("F2205");
      this.twirl();
    }
    if (fate === "F20") {
      // Fuel and Material Outrage, Green Vault, Ire of the Tycoons and the Edenguard Ambition
      this.outrage(seat, "fuel", null);
      this.outrage(seat, "material", null);
      this.grant(seat, "F2002");
      this.grant(seat, "F2003");
      this.laws.push("F2004");
    }
    if (fate === "F21") {
      // Blight Society, Spore Guides and the Blightkin Ambition
      this.grant(seat, "F2102");
      this.hire(seat, FATE_CARDS.F2103);
      this.laws.push("F2104");
    }
    if (fate === "F18") {
      // Vow of Survival, Building Bunkers, Bunkers and Captive Release
      this.grant(seat, "F1802");
      this.bunkers = [];
      this.worn = [];
      this.laws.push("F1804", "F1805");
    }
    if (fate === "F24") {
      // Vow of Fairness, The Arbiter and Judge Sets Agenda
      this.grant(seat, "F2402");
      this.hire(seat, FATE_CARDS.F2403);
      this.laws.push("F2405");
    }
    if (fate === "F23") {
      // Farseers, Scoring Conspiracies and Foiling Conspiracies
      this.hire(seat, FATE_CARDS.F2302);
      this.plots = [];
      this.laws.push("F2304", "F2305");
    }
    if (fate === "F19") {
      // Relic Outrage, Ire of the Keepers and Rebuke of the Keepers
      this.outrage(seat, "relic", null);
      this.grant(seat, "F1902");
      this.laws.push("F1903");
    }
    if (fate === "F17") {
      // Sycophants and Reach Rejects Overlord
      this.hire(seat, FATE_CARDS.F1702);
      this.laws.push("F1703");
    }
    // Feudal Courts and Lords Gain Power
    if (fate === "F16") this.laws.push("F1618", "F1619");
    // Empathy for All, Reconcile with the Outraged and Rebuke of the Empaths
    if (fate === "F14") this.laws.push("F1409", "F1411", "F1412");
    if (fate === "F15") {
      // Ceasefires, at Peace where the Peacekeeper controls a system, with Empire Balks at Peace, Peace Dividends and Peace Accords
      this.peace = [0, 1, 2, 3, 4, 5].map((c) => [0, 1, 2, 3].some((k) => this.holds(4 * c + k, seat)));
      this.laws.push("F1508", "F1509", "F1510", "F1511");
    }
    if (fate === "F13") {
      // Blight Hunger
      this.grant(seat, "F1313");
    }
    if (fate === "F12") {
      // the Pirate places the Haven's 2 True and 2 False Rumors (`rumors`), and 2 Rumors Spread
      this.haven = null;
      this.rumors = [];
      this.issue(FATE_CARDS.F1209, FATE_CARDS.F1210);
      this.laws.push("F1211", "F1212");
    }
    if (fate === "F10") {
      // Happy Hosts
      this.hire(seat, FATE_CARDS.F1012);
    }
    if (fate === "F9") {
      // Pilgrims: a token at each planet of the rolled symbol, and 3 Seek the Portal cards
      this.dice();
      this.pilgrims = [0, 1, 2, 3, 4, 5].map((c) => 4 * c + this.rolled.symbol);
      this.walked = [];
      this.delivered = 0;
      this.seeks = 3;
    }
    // Martial Law
    if (fate === "F7") this.laws.push("F720");
    // Dominant Faith and Breaking the Faith
    if (fate === "F8") {
      this.laws.push("F830", "F831");
      while (this.ideals.length < BOXES.length) this.ideals.push(null);
    }
    // the Doctrine, whoever's Fate it was, matches the Ideal on more ambitions, Wisdom on a tie
    if (this.doctrine) {
      const zeal = this.ideals.filter((x) => x === "zeal").length;
      this.doctrine = 2 * zeal > this.ideals.filter(Boolean).length ? "zeal" : "wisdom";
    }
    // Golems Sate Their Appetite. `next()` wakes the Golems.
    if (fate === "F5") this.laws.push("F521");
    if (fate === "F4") {
      // Guild Loyalty and Guild Supremacy
      this.grant(seat, "F424");
      this.laws.push("F425");
    }
    if (fate === "F2") {
      // Mass Call for Armistice and Freedom Fighters
      this.laws.push("F226");
      this.hire(seat, FATE_CARDS.F227);
    }
  }

  /** Act II's or Act III's setup. F9 to F12 get their Act II setup's first step, the Flagship. In Act III only a C Fate has an objective. */
  next() {
    const n = this.n;
    this.era++;
    this.probate.fill(false);
    this.chapter = 1;
    this.objective.fill(0);
    const dealt = new Set(this.courtDeck);
    for (const seat of this.order()) {
      if (this.era === 2) this.secondSetup(seat);
      else this.thirdSetup(seat);
    }
    for (const g of this.golems) g.awake = true;
    this.markers = MARKERS.map(([first, second, high, low], i) => (i > 3 - this.era ? { first: high, second: low, third: 0, flipped: true, box: null } : { first, second, third: 0, flipped: false, box: null }));
    // the Court is dealt before the setups shuffle their cards in (Command Chaos, Rumors Spread)
    const added = this.courtDeck.filter((c) => !dealt.has(c));
    this.courtDeck = shuffle(
      this.courtDeck.filter((c) => dealt.has(c)),
      this.rng,
    );
    for (let i = 0; i < (n === 2 ? 3 : 4); i++) this.refill(this.court.length);
    if (added.length) this.shuffleIn(...added);
    // the Pathfinder's first Seek the Portal
    if (this.seeks === 3) this.untuck();
    // the Redeemer's Relic Fence
    if (this.era === 3 && this.fate.includes("F19")) {
      this.courtDeck.unshift(FATE_CARDS.F1904);
      this.issued++;
    }
    // the Gate Wraith's Passage Storms
    if (this.era === 3 && this.fate.includes("F22")) {
      this.courtDeck.unshift(FATE_CARDS.F2206);
      this.issued++;
    }
    this.session = true;
    const blighted = (s: number) => this.ships(s, this.B) > 0;
    for (let s = 0; s < SYSTEMS; s += 4) if (!blighted(s) && !this.fresh[s].some(Boolean) && !this.damaged[s].some(Boolean)) this.infest(s, 1, true);
    this.dice();
    for (let c = 0; c < 24; c += 4) {
      const at = c + this.rolled.symbol;
      for (const s of blighted(at) ? [c + 1, c + 2, c + 3] : [at]) if (!blighted(s)) this.infest(s, 1, true);
    }
    if (n === 2)
      for (let i = 0; i < 2; i++) {
        const c = 4 * Math.floor(this.rng() * 6);
        for (const r of [TYPE[c + 1]!, TYPE[c + 2]!, TYPE[c + 3]!]) {
          // the Peacekeeper returns the Warlord box's Weapons to the supply, the Redeemer the Keeper box's Relics, and the Guardian the Tycoon box's
          if (!this.supply[r] || (r === "weapon" && this.fate.includes("F15"))) continue;
          if (this.era === 3 && ((r === "relic" && this.fate.includes("F19")) || ((r === "material" || r === "fuel") && this.fate.includes("F20")))) continue;
          this.supply[r]--;
          this.neutral![box(r)]++;
          this.boxed.push(r);
        }
      }
    const order = this.order().reverse();
    this.stack.push(
      { t: "chapter" },
      ...order.map((seat): Task => ({ t: "arrange", seat })),
      ...order.filter((seat) => FLAGSHIPS.includes(this.fate[seat]!) && !this.flagship[seat]).map((seat): Task => ({ t: "flagship", seat })),
      ...order.filter((seat) => this.era === 2 && ["F13", "F14", "F15", "F16"].includes(this.fate[seat]!)).map((seat): Task => ({ t: "replenish", seat, placed: [] })),
      ...order
        .filter((seat) => this.era === 2 && this.fate[seat] === "F13")
        .flatMap((seat): Task[] => [
          { t: "scrapShip", seat, supply: true },
          { t: "scrapShip", seat, supply: true },
        ]),
      ...order.filter((seat) => this.era === 3 && this.fate[seat] === "F12").map((seat): Task => ({ t: "rumors", seat })),
      ...order.filter((seat) => this.era === 3 && this.fate[seat] === "F22").map((seat): Task => ({ t: "passage", seat })),
      ...order.filter((seat) => this.era === 3 && this.fate[seat] === "F17" && !this.players[seat].outrage.length).map((seat): Task => ({ t: "dread", seat })),
      ...order.filter((seat) => this.era === 3 && this.flagship[seat] && dealtIn(this.fate[seat]!) === 3).map((seat): Task => ({ t: "resettle", seat })),
    );
    if (this.duty) this.stack.push({ t: "proclaim", seat: this.fate.indexOf("F31") });
    if (this.era === 3 && this.fate.includes("F27")) this.stack.push({ t: "couple", seat: this.fate.indexOf("F27") });
    // Govern with Authority: the First Regent chooses the top Policy
    if (this.era === 3 && this.laws.includes("F124") && this.first !== null) this.stack.push({ t: "decree", seat: this.first });
  }

  // Fates

  /** A Fate's Act I setup card. */
  fateSetup(seat: number) {
    const gain = (...ids: string[]) => ids.forEach((id) => this.hire(seat, FATE_CARDS[id]));
    switch (this.fate[seat]) {
      case "F1":
        this.grant(seat, "F102");
        gain("F103");
        this.first = seat;
        // Campaign Kit One: a Senior Regent, with the initiative marker
        if (this.kit) {
          this.senior[seat] = true;
          this.opens(seat);
        }
        return;
      case "F2":
        return gain("F202");
      case "F3":
        return gain("F302");
      case "F4":
        return gain("F402", "F403");
      case "F5": {
        this.grant(seat, "F502");
        this.grant(seat, "F503");
        gain("F504");
        const gates = [0, 1, 2, 3, 4, 5].filter((c) => !this.clusters.includes(c)).map((c) => c * 4);
        const kinds = shuffle([0, 1, 2, 3], this.rng);
        this.golems = gates.map((system, i) => ({ kind: kinds[i], awake: false, system, seat: null, slot: null }));
        return;
      }
      case "F6":
        this.grant(seat, "F603");
        return gain("F602");
      case "F26": {
        this.cadres = RESOURCES.map(() => ({ at: null, worn: 0, by: null }));
        this.hire(seat, HALLS_CARDS.RA03);
        this.laws.push("RA02");
        this.grant(seat, "RA04");
        const revolt = this.courtDeck.findIndex((c) => c.id === "CC14");
        if (revolt >= 0) this.scrapped.push(...this.courtDeck.splice(revolt, 1));
        const dealt = this.court.findIndex((c) => c.card.id === "CC14");
        if (dealt >= 0) this.scrapped.push(this.remove(dealt));
        return;
      }
      case "F25":
        this.senior[seat] = true;
        this.hire(seat, HALLS_CARDS.CO03);
        this.seatCouncilor(seat, "CO02");
        if (!this.fate.includes("F1") && !this.fate.includes("F7")) this.stack.push({ t: "endorse", seat });
        return;
      case "F8":
        this.grant(seat, "F803");
        this.faith = [1, 2, 3, 4, 5, 6, 7, 8, 9];
        return gain("F802");
      case "F7":
        gain("F702");
        this.laws.push("F703");
        if (this.kit) this.senior[seat] = true;
        if (!this.fate.includes("F1")) {
          this.first = seat;
          if (this.kit) this.opens(seat);
        }
        return;
    }
  }
  /** Campaign Kit One: `seat` takes the initiative in setup, before the placements in turn order (3.2.2.7). */
  opens(seat: number) {
    this.initiative = seat;
    const order = this.order();
    const seats = [...order, ...order.toReversed()];
    this.stack = this.stack.map((t) => (t.t === "settle" ? { t: "settle", seat: seats.shift()! } : t));
  }
  /** Fate cards' Crises. Merchant League discards its resources. */
  fateCrises(): Task[] {
    for (const r of this.league.splice(0)) this.expend(r);
    // Golem Hearth
    if (this.hearth() >= 0) for (const g of this.golems) if (g.seat !== null) g.awake = true;
    const librarian = this.players.findIndex((p) => this.has(p, "F513"));
    const out: Task[] = librarian < 0 ? [] : [{ t: "shelf", seat: librarian }];
    // Campaign Kit One's Monopolies: the Monopoly with the fewest resources returns to the supply
    if (this.kit && this.laws.includes("F319")) {
      const held = RESOURCES.flatMap((_, i) => (this.monopolies[i] !== null && this.monopolies[i] !== undefined ? [i] : []));
      const low = Math.min(...held.map((i) => this.supply[RESOURCES[i]]));
      const tied = held.filter((i) => this.supply[RESOURCES[i]] === low);
      if (tied.length === 1) this.monopolies[tied[0]] = null;
      else if (tied.length) out.push({ t: "unmonopoly", seat: this.initiative, tied });
    }
    // Campaign Kit One's Rogue Admirals: each holder buries a Guild card, in turn order
    if (this.kit) for (const seat of this.order()) for (const c of this.players[seat].guild) if (ROGUES.includes(c.id)) out.push({ t: "rogue", seat });
    // Council Inquisitor
    for (const seat of this.order()) if (this.has(this.players[seat], "CO03")) out.push({ t: "tribute", seat });
    // Spies, unless Secret War exposes them instead
    if (this.spies && !this.warring()) out.push({ t: "heist", seat: this.initiative });
    // Claims of Nobility
    const claimant = this.players.findIndex((_, seat) => this.knows(seat, "F1602"));
    if (claimant >= 0) out.push({ t: "fief", seat: claimant });
    return out;
  }
  /** What the Edict cards numbered `no` do now. */
  edict(no: number): Task[] {
    const { first, laws } = this;
    const fate = (id: string) => this.fate.indexOf(id);
    switch (no) {
      case 0:
        // Campaign Kit One's Guild Envoys Convene, at every player count
        if (this.kit) return [{ t: "envoys" }, ...this.order().map((seat): Task => ({ t: "fiasco", seat, once: true }))];
        return this.n === 2 ? [{ t: "envoys" }] : [];
      case 2:
        // Imperial Quorum
        return first === null || !laws.includes("F113") ? [] : [...this.demands(first), { t: "tops", step: "action" }, { t: "tops", step: "policy" }];
      case 3:
        if (first === null || laws.includes("F113")) return [];
        // Campaign Kit One's Steward: resolving Govern as First Regent advances by the Chapter
        if (this.kit && this.era === 1 && this.fate[first] === "F1") this.advance(first, this.chapter);
        return [{ t: "govern", seat: first }];
      case 5:
        // Imperial Sponsor
        return laws.includes("F123") && first !== null
          ? [
              { t: "sponsor", seat: first },
              { t: "endow", seat: first },
            ]
          : [];
      case 6: {
        // Institute Policy Regime
        if (!laws.includes("CO10")) return [];
        this.regime = null;
        const seat = this.councilor();
        return seat < 0 ? [] : [{ t: "regime", seat }];
      }
      case 10: {
        // Golems Sate Their Appetite
        if (!laws.includes("F521")) return [];
        const out = this.order().flatMap((s): Task[] => {
          const n = this.golems.filter((g) => g.seat === s && g.awake).length;
          return n ? [{ t: "sate", seat: s, n }] : [];
        });
        for (const g of this.golems) g.awake = true;
        return out;
      }
      case 15:
        // Judge Sets Agenda
        return laws.includes("F2405") && fate("F24") >= 0
          ? [
              { t: "agenda", seat: fate("F24") },
              { t: "anoint", seat: fate("F24") },
            ]
          : [];
      case 20:
        return laws.includes("F318") ? [{ t: "monopolies" }] : [];
      case 25: {
        // Call for Armistice: the Member with the least Power, unless tied. Mass Call for Armistice: then the Founder may do the same
        if (!this.armistices) return [];
        const members = this.order().filter((s) => this.members[s]);
        const low = Math.min(...members.map((s) => this.players[s].power));
        const least = members.filter((s) => this.players[s].power === low);
        const seats = [...(least.length === 1 ? least : []), ...(members.length && laws.includes("F226") && fate("F2") >= 0 ? [fate("F2")] : [])];
        return seats.map((seat): Task => ({ t: "armistice", seat }));
      }
      case 34:
        // Empire Balks at Peace, under a Policy of War with the Peacekeeper an Outlaw
        return laws.includes("F1509") && first !== null && this.govern[0] === "war" && fate("F15") >= 0 && !this.regent[fate("F15")] ? [{ t: "balk", seat: first }] : [];
      case 35:
        return laws.includes("F1510") ? [{ t: "edict", id: "F1510" }] : [];
      case 45:
        return laws.includes("F413") && fate("F4") >= 0 ? [{ t: "summon", seat: fate("F4") }] : [];
      case 55: {
        // whoever has Imperial Officers may Use Imperial Foundries
        const seat = this.players.findIndex((p) => this.has(p, "F702"));
        if (seat < 0 || !laws.includes("F703")) return [];
        if (!this.kit) return [{ t: "foundries", seat, used: [] }];
        const regents = this.order().filter((s) => this.regent[s] && this.requisitions(s).length);
        if (!this.winning(seat)) return [];
        if (this.imperial && this.imperial < regents.length) return [{ t: "short", seat: this.initiative, among: regents, picked: [] }];
        return [{ t: "ships", seat, regents }];
      }
      case 60:
        return laws.includes("F1412") ? [{ t: "edict", id: "F1412" }] : [];
      case 65: {
        // Reach Rejects Overlord
        const overlord = laws.includes("F1703") ? this.players[fate("F17")] : null;
        if (overlord) overlord.power -= [0, 1, 3, 6, 8, 10][overlord.outrage.length];
        return [];
      }
      case 70: {
        // Rebuke of the Keepers: a Redeemer not winning a declared Keeper loses its first place's Power
        const redeemer = laws.includes("F1903") ? fate("F19") : -1;
        if (redeemer < 0) return [];
        if (this.places("keeper")[redeemer] !== 1) {
          const p = this.players[redeemer];
          p.power -= this.markers.filter((m) => m.box === "keeper").reduce((x, m) => x + m.first, 0);
        }
        // and with Keeper undeclared, the player with the most Relics may declare it, the Redeemer aside
        if (this.markers.some((m) => m.box === "keeper")) return [];
        const relics = this.players.map((_, seat) => this.owned(seat, "relic"));
        const top = Math.max(...relics);
        const most = relics.flatMap((k, s) => (k === top ? [s] : []));
        return top && most.length === 1 && most[0] !== redeemer ? [{ t: "declare", seat: most[0], ambitions: ["keeper"] }] : [];
      }
      case 75: {
        // Guilds Decry Terror: Diplomatic Fiasco leaves the Court deck for the Imperial Council, In Session
        const fiasco = laws.includes("F619") && !this.court.some((c) => c.card.id === "CC13") ? this.courtDeck.findIndex((c) => c.id === "CC13") : -1;
        if (fiasco < 0) return [];
        this.convene();
        this.attachments.push({ under: this.court.find((c) => c.card.kind === "council")!.card, card: this.courtDeck.splice(fiasco, 1)[0] });
        return [];
      }
      case 80:
        // Lords Gain Power: for each Fief from Cluster 1 clockwise
        return laws.includes("F1619") ? this.seats.flatMap((x, c): Task[] => (x ? [{ t: "lords", cluster: c }] : [])) : [];
      case 85: {
        // Captive Release: each player with more Power than the Survivalist, in turn order
        const survivalist = laws.includes("F1805") ? fate("F18") : -1;
        if (survivalist < 0) return [];
        return this.order()
          .filter((s) => this.players[s].power > this.players[survivalist].power)
          .map((seat): Task => ({ t: "release", seat }));
      }
      case 95: {
        // the Herald's edict in force
        const seat = fate("F31");
        const held = HERALD_EDICTS.find((id) => laws.includes(id));
        // Call the Congress
        const call: Task[] = laws.includes("RA19") && fate("F26") >= 0 ? [{ t: "congress", seat: fate("F26") }] : [];
        if (seat < 0 || !held) return call;
        const order = this.order();
        const power = order.map((s) => this.players[s].power);
        const rivals = order.filter((s) => s !== seat);
        const to = { HE02: rivals.filter((s) => this.regent[s]), HE03: [order[power.indexOf(Math.min(...power))]], HE04: [order[power.indexOf(Math.max(...power))]], HE05: rivals, HE06: [seat] }[held]!;
        return [{ t: "entrust", seat, to }, ...call];
      }
      case 90: {
        // Set Lay Doctrine: whoever reveals the highest Faithful card sets it instead
        if (!this.doctrine) return [];
        const top = (p: Player) => Math.max(0, ...p.hand.filter((c) => c.faithful).map((c) => c.number));
        const lay = this.players.reduce((best, p, seat) => (top(p) > top(this.players[best]) ? seat : best), 0);
        const light = laws.includes("F827") ? (top(this.players[lay]) ? lay : -1) : this.players.findIndex((p) => this.has(p, "F816") || this.has(p, "F825"));
        return light >= 0 ? [{ t: "doctrine", seat: light }] : [];
      }
    }
    return [];
  }
  /** The Edenguard Ambition's count: the Fuel and Material planets `seat` controls. The Twisted Passage is a gate, so a system. */
  edenguard(seat: number) {
    let k = 0;
    for (let s = 0; s < this.fresh.length; s++) if ((TYPE[s] === "material" || TYPE[s] === "fuel") && this.holds(s, seat)) k++;
    return k;
  }
  /** The Blightkin Ambition's count: the systems with fresh Blight `seat` controls. */
  blightkin(seat: number) {
    let k = 0;
    for (let s = 0; s < this.fresh.length; s++) if (this.fresh[s][this.B] > 0 && this.holds(s, seat)) k++;
    return k;
  }
  /** The ambitions the Herald's Guild cards `seat` holds list. */
  listed(seat: number): Ambition[] {
    return this.duty ? [...new Set(this.players[seat].guild.flatMap((c) => HERALDS[c.id] ?? []))] : [];
  }
  /** Growing Discontent and Stoke Discontent in cleanup, in either order. */
  stir(radical: number, chapter: number, empty: Resource[], first: "discontent" | "stoke" = "discontent") {
    const stoke: Task = { t: "foment", chapter };
    const discontent: Task[] = this.discontent ? [{ t: "discontent" }, ...empty.map((r): Task => ({ t: "unrest", seat: radical, r }))] : [];
    this.stack.push(...(first === "stoke" ? [...discontent, stoke] : [stoke, ...discontent]));
  }
  /** The Radical's Act II objective, in cleanup. */
  foment(chapter = this.chapter) {
    const radical = this.fate.indexOf("F26");
    if (this.era !== 2 || radical < 0) return;
    let k = (this.regent[radical] ? 0 : chapter) + (this.first === radical ? chapter : 0);
    for (const { at } of this.cadres) if (at !== null && !this.fresh[at][this.E]) k += 1 + this.buildings[at].filter((b) => b?.owner === this.F).length;
    this.advance(radical, k, 2);
  }
  /** `seat` won ambition `a`, first place and not tied, for `power` Power. `alt`: it was Edenguard or Blightkin, from `a`'s box. */
  won(seat: number, a: Ambition, power: number, alt = false) {
    const p = this.players[seat];
    // the Herald: whoever wins, holding any of the Herald's Guild cards
    const lists = this.listed(seat);
    if (lists.length) this.advance(this.fate.indexOf("F31"), !alt && lists.includes(a) ? 2 : 1, 3);
    // the Machine, "for each power scored"
    if (this.marked.includes(alt ? (a === "tycoon" ? "edenguard" : "blightkin") : a)) {
      const machine = this.fate.indexOf("F30");
      if (seat === machine) this.advance(machine, power, 3);
      else if (power > 0) {
        this.objective[machine] += power;
        this.log?.(`${machine} falls back ${power}, to ${this.objective[machine]}`);
      }
    }
    this.victors[seat] = true;
    this.champions[AMBITIONS.indexOf(a)] = seat;
    if (this.knows(seat, "RA04") && !this.stack.some((x) => x.t === "solidarity")) this.stack.push({ t: "solidarity", seat });
    switch (this.fate[seat]) {
      case "F1":
        if (!this.kit && this.era === 1 && this.first === seat) this.advance(seat, power);
        return;
      case "F2":
        if (!this.regent[seat]) this.advance(seat, 3);
        return;
      case "F22":
        // Collapse the Gates of the Reach
        return this.era === 3 ? this.advance(seat, this.passages.length, 3) : undefined;
      case "F18":
        // Keep the People Safe: the lower of the Survivalist's Captives and the Bunkers on the map
        return this.advance(
          seat,
          Math.min(
            this.jailed(seat).reduce((x, { n }) => x + n, 0),
            this.bunkers.length,
          ),
          3,
        );
      case "F29":
        return this.advance(seat, this.moles(seat), 2);
      case "F5":
        return this.advance(seat, 2 * this.golems.filter((g) => g.seat === seat).length);
      case "F6":
        if (this.era === 1 && !COUNTS[a].some((r) => p.outrage.includes(r))) this.advance(seat, 2);
        return;
      case "F13": {
        let blight = 0;
        for (let s = 0; s < SYSTEMS; s++) if (this.ships(s, seat)) blight += this.ships(s, this.B);
        return this.advance(seat, blight, 2);
      }
      case "F8":
        if (this.ideals[AMBITIONS.indexOf(a)]) this.advance(seat, power, 2);
        return this.advance(seat, this.faith.length ? FAITHFUL[this.faith.at(-1)! - 1].pips : 10);
    }
  }
  /** Objectives advance right after the scoring, before the effects after it and the cleanup (rules FAQ on 6). */
  wrap() {
    this.scoring = false;
    this.chapterEnd();
    this.scoring = true;
    super.wrap();
  }
  /** After a chapter's scoring. An Outlaw Founder advances for each system they control. */
  chapterEnd() {
    if (this.era === 2) return this.secondEnd();
    if (this.era === 3) return this.thirdEnd();
    const seat = this.fate.indexOf("F2");
    if (seat < 0 || this.regent[seat]) return;
    let k = 0;
    for (let s = 0; s < this.fresh.length; s++) if (this.holds(s, seat)) k++;
    this.advance(seat, k);
  }
  /** After a chapter's scoring in Act III: the C Fates' final objectives. */
  thirdEnd() {
    const of = (fate: string) => this.fate.indexOf(fate);
    const overlord = of("F17");
    if (overlord >= 0) {
      const p = this.players[overlord];
      this.advance(overlord, p.outrage.filter((r) => this.owned(overlord, r) > 0).length, 3, "held");
      this.advance(overlord, 2 * p.outrage.filter((r) => TYPE.some((t, s) => t === r && this.holds(s, overlord))).length, 3, "controlled");
    }
    const free = (seat: number, a: Ambition) => !this.called[AMBITIONS.indexOf(a)] || this.champions[AMBITIONS.indexOf(a)] === seat;
    const guardian = of("F20");
    if (guardian >= 0) {
      // Give Back to the Land, and Guard the Reach's Splendor
      if (free(guardian, "tyrant")) this.advance(guardian, (this.keeper === guardian ? this.vault.length : 0) + (this.cells[guardian]?.length ?? 0), 3);
      if (!this.eden[0] || this.eden[1] === guardian) this.advance(guardian, this.edenguard(guardian), 3);
    }
    const naturalist = of("F21");
    if (naturalist >= 0 && (!this.kin[0] || this.kin[1] === naturalist)) {
      // Live in the Garden
      this.advance(naturalist, this.blightkin(naturalist), 3);
    }
    const judge = of("F24");
    if (judge >= 0) this.advance(judge, this.ties, 3);
    const redeemer = of("F19");
    // Subdue the Keepers
    if (redeemer >= 0 && free(redeemer, "keeper")) this.advance(redeemer, 3, 3);
  }
  /** Act III's end of a chapter: Shatter the Relics, then a completed final objective wins. */
  finale() {
    if (this.era !== 3) return;
    const redeemer = this.fate.indexOf("F19");
    // a winner may scrap any number of Relics
    if (this.waiting) {
      this.waiting = false;
      this.stack.push({ t: "verdict" }, { t: "precede", seat: this.initiative, redeemer });
      return;
    }
    if (redeemer >= 0 && this.victors[redeemer] && this.owned(redeemer, "relic")) return void this.stack.push({ t: "verdict" }, { t: "relics", seat: redeemer });
    this.verdict();
  }
  /** A completed final objective with at least 1 Power wins. */
  verdict() {
    const done = this.order().filter((seat) => dealtIn(this.fate[seat]!) === 3 && !this.objective[seat] && this.players[seat].power >= 1);
    if (done.length) this.finish(done);
  }
  /** After a chapter's scoring in Act II. */
  secondEnd() {
    const of = (fate: string) => this.fate.indexOf(fate);
    const steward = of("F1");
    if (steward >= 0) {
      if (this.first === steward) this.advance(steward, [0, 4, 8, 12, 16, 20].filter((c) => [0, 1, 2, 3].some((k) => this.fresh[c + k][this.E])).length, 2);
      this.advance(steward, this.trust.length, 2);
    }
    const admiral = of("F7");
    if (admiral >= 0 && this.regent[admiral]) {
      let planets = 0;
      for (let s = 0; s < SYSTEMS; s++) if (!isGate(s) && this.fresh[s][this.E]) planets++;
      this.advance(admiral, planets, 2);
    }
    const advocate = of("F4");
    if (advocate >= 0) {
      const mine = this.players[advocate].guild;
      this.advance(advocate, new Set(mine.flatMap((c) => c.suit ?? [])).size + this.players.filter((p) => p.guild.length < mine.length).length, 2);
    }
    const caretaker = of("F5");
    if (caretaker >= 0) {
      const mine = lores(this.players[caretaker].lore);
      this.advance(caretaker, this.players.filter((p) => lores(p.lore) < mine).length, 2);
    }
    const spymaster = of("F29");
    if (spymaster >= 0) {
      const suits = (q: Player) => new Set(q.guild.flatMap((c) => c.suit ?? []));
      const theirs = this.players.filter((_, seat) => seat !== spymaster).map(suits);
      this.advance(spymaster, 2 * [...suits(this.players[spymaster])].filter((r) => !theirs.some((x) => x.has(r))).length, 2);
    }
    const peacekeeper = of("F15");
    if (peacekeeper >= 0) {
      this.advance(peacekeeper, this.owned(peacekeeper, "weapon"), 2, "held");
      let k = 0;
      for (let s = 0; s < SYSTEMS; s++) if (TYPE[s] === "weapon" && this.holds(s, peacekeeper)) k++;
      this.advance(peacekeeper, k, 2, "controlled");
    }
    const warden = of("F16");
    if (warden >= 0) {
      let [seats, cities] = [0, 0];
      this.seats.forEach((x, c) => {
        if (!x) return;
        if (this.holds(x[0], warden)) seats += 2;
        if (this.lord(c) === warden) for (let s = 4 * c; s < 4 * c + 4; s++) cities += this.buildings[s].filter((b) => b?.kind === "city").length;
      });
      this.advance(warden, seats, 2, "seats");
      this.advance(warden, cities, 2, "cities");
    }
    const pacifist = of("F14");
    if (pacifist >= 0) {
      this.advance(pacifist, (this.taken(pacifist).length ? 0 : 2) + (this.jails(pacifist) ? 0 : 1), 2);
    }
    const pirate = of("F12");
    if (pirate >= 0) {
      const mine = (r: Resource) => this.hoard.filter((x) => x === r).length;
      const rivals = this.players.flatMap((_, s) => (s === pirate ? [] : [s]));
      const boxed = (r: Resource) => (this.n === 2 ? [this.boxed.filter((x) => x === r).length] : []);
      const more = RESOURCES.filter((r) => [...rivals.map((s) => this.owned(s, r)), ...boxed(r)].every((k) => k < mine(r)));
      this.advance(pirate, this.hoard.length + 2 * more.length, 2);
    }
    const hegemon = of("F10");
    if (hegemon >= 0) this.advance(hegemon, this.banners.length * ((HRF ? this.champions.filter((x) => x === hegemon).length === 1 : this.victors[hegemon]) ? 2 : 1), 2);
    const founder = of("F2");
    if (founder >= 0) {
      let cities = 0;
      for (let s = 0; s < SYSTEMS; s++) if (!this.fresh[s][this.E]) for (const b of this.buildings[s]) if (b?.owner === this.F && b.kind === "city") cities++;
      this.advance(founder, cities, 2);
    }
    const magnate = of("F3");
    if (magnate >= 0) this.advance(magnate, this.monopolies.filter((x) => x === magnate).length, 2);
  }
  /** Someone placed `k` Imperial ships on the map. A Regent Admiral winning an ambition advances, and Campaign Kit One's Admiral advances for each one it places. */
  placed(k: number, by: number) {
    const seat = this.fate.indexOf("F7");
    if (this.era === 1 && seat >= 0 && (this.kit ? by === seat : this.regent[seat] && this.winning(seat))) this.advance(seat, k);
  }
}

/** The Fates whose Act I the engine plays. */
export const READY = ["F1", "F2", "F3", "F4", "F5", "F6", "F7", "F8"];
