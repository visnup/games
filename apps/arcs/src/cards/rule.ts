import type { Artifact } from "../artifacts.ts";
import type { Campaign, Deal } from "../campaign.ts";
import { type Action, AMBITIONS, type Ambition, type Card, type Suit } from "../cards.ts";
import type { Court } from "../court.ts";
import type { Govern } from "../fates.ts";
import type { Battle, Box, Choice, Game, Of, Task, Turn } from "../game.ts";
import { type Resource, SYSTEMS } from "../map.ts";

/** Where each store's `steal` and `spend` slots start. A player board's slots come first. */
export const WELL = 7;
export const HOARD = 8;
/** Council Sympathizer's Psionic. */
export const SYMPATHY = 98;
export const ARSENAL = 99;
export const VAULT = 100;
export const TRUST = 200;
/** Merchant League. */
export const LEAGUE = 300;
/** Unfrozen resources in a player's Captives, from War's Demand. */
export const CELLS = 400;

/** Whether `slot` is in a player's Captives: War's Demand's resources, or the Vault's. */
export const captive = (slot: number) => slot >= CELLS || (slot >= VAULT && slot < TRUST);

/** The Twisted Passage, as a system. */
export const TWISTED = SYSTEMS;

/** A card or tile that holds resources. The engine's verbs do the moving. */
export type Store<G extends Game = Campaign> = {
  /** Its first slot. A pile's resource `i` is at `at + i`. */
  at: number;
  /** Whose play area it's in. A card's store is its holder's unless this says otherwise. */
  held?(g: G, seat: number): boolean;
  /** Only Rivals take from it (13.3.1). */
  frozen?(g: G, seat: number): boolean;
  /** The types its holder may place here as they get them, any number of them. */
  takes?: readonly Resource[];
  /** Outrage doesn't discard what's here. */
  spared?: true;
  /** Whether its holder may place here what they steal. */
  steals?: true;
  /** The keys a raid pays for one, and the Favors that force one in a Summit. Without it, no raid reaches the store. */
  keys?: number;
  /** Its holder may give its resources in a Summit, frozen or not. */
  summits?: true;
  /** Its resources return to the supply once nobody holds the card (9.3.2). A card without this empties as it leaves its holder. */
  lapses?: true;
  /** Its resources are Captives too. */
  captive?: true;
  /** The task that asks its holder whether an `r` they take for the Imperial Trust goes here instead. */
  trust?(seat: number, r: Resource): Task;
} & (
  | { /** The field of the game that counts them. */ in: "well" | "sympathy" | "arsenal"; /** The one type it holds. */ of: Resource }
  | { /** The field of the game with the pile. */ in: "hoard" | "vault" | "league" | "trust" | "cells"; of?: undefined }
);

/** The ambition boxes, with the two tiles' that join in Act III. */
export const BOXES: readonly Box[] = [...AMBITIONS, "edenguard", "blightkin"];
/** The ambition a resource's type adds to. */
export const box = (r: Resource): Ambition => (r === "material" || r === "fuel" ? "tycoon" : r === "weapon" ? "warlord" : r === "relic" ? "keeper" : "empath");

/** Where a card goes when it's done. "conspire" is Guild Conspiracy's: the Court refills from the discard pile, and the Court deck is shuffled with the card in it. "tuck" is the Radical's. */
export type Goes = "bury" | "discard" | "shuffle" | "scrap" | "conspire" | "tuck";
/** The card's own words that a part of its record carries out, without their markup. A test holds each to the card's text. */
type Quote = { says: string | string[] };
/** A step of a When Secured, for `seat`, who had `loyal` agents on the card. */
export type Secured<G extends Game = Campaign> = Quote & ({ does(g: G, seat: number, card: Court, loyal: number): unknown } | { goes: Goes });
/** A step of a Crisis: `does` for a card in the Court, `holder` for a card in a play area. A Law's holder is the player with initiative. */
export type Crisis<G extends Game = Campaign> = Quote & ({ does(g: G, card: Court): unknown } | { goes: Goes } | { holder(g: G, seat: number): unknown });
/** The Laws that the Empire's Regents follow (14). */
export type Empire = "presence" | "movement" | "truce";
/** Something a card's holder cannot do: declare `a`, declare any ambition (`declares`), use the actions on Guild cards (`guild`), spend a pip on an action (`pip`), change or enforce Imperial Policy (`policy`), tax their Loyal cities in `s`, provoke Outrage by destroying a city, secure a card, harm an owner's pieces or tax their cities, Command the Imperial Fleet, move Imperial ships, or declare with the card they play. With `any`, its words are "cities": it bars a Rival's city that they tax like a Loyal one too. A Law's holder is every player. */
export type Cannot<G extends Game = Campaign> = Quote & { /** The Empire's Law it is, which some cards ignore. */ law?: Empire } & (
    | { declare(g: G, seat: number, a: Ambition): boolean; /** Its holder may still declare the tile that joins `a`'s box, in its place. */ tile?: true }
    | { declares(g: G, seat: number): boolean }
    | { guild(g: G, seat: number): boolean }
    | { tax(g: G, seat: number, s: number): boolean; any?: true }
    | { /** Whether a pip of `turn`'s card cannot pay for `c`. */ pip(g: G, turn: Turn, c: Choice): boolean }
    | { /** Whether its holder cannot change Imperial Policy to `policy`, or enforce it. */ policy(g: G, seat: number, policy: Govern): boolean }
    | { /** Whether its holder cannot provoke Outrage of type `r` by destroying a city. */ outrage(g: G, seat: number, r: Resource): boolean }
    | { /** Whether its holder cannot secure the card in the Court's slot `i`, where they have the most agents. */ secure(g: G, seat: number, i: number): boolean }
    | { /** Whether its holder cannot harm `owner`'s pieces in `s`. */ harm(g: G, seat: number, owner: number, s: number): boolean }
    | { /** Whether its holder cannot tax `owner`'s cities in `s`. */ levy(g: G, seat: number, owner: number, s: number): boolean }
    | { /** The most Imperial ships its holder can move along with `loyal` ships. */ convoy(loyal: number): number }
    | {
        /** Whether its holder cannot Command the Imperial Fleet, in `s` where the question is about one system. Without `s`, they control no Empire-controlled system, and its control ends their Catapult move. */ command(
          g: G,
          seat: number,
          s?: number,
        ): boolean;
      }
    | { /** Whether the card its holder plays this turn, `faithful` or not, cannot declare an ambition whose box has an `ideal` or none. */ played(g: G, faithful: boolean, ideal: boolean): boolean }
  );
/** A Prelude action of a Guild card, a lore card, a Fate's ability card, or a Law. */
export type Prelude<G extends Game = Campaign, K extends Choice["kind"] = "prelude"> = Quote & {
  /** The kind of choice it adds, where the card has a kind of its own. */
  kind?: K;
  /** Adds its choices to `out`, for card `i` of `seat`'s Guild cards, or of their lore. */
  offers(g: G, seat: number, card: { id: string }, i: number, out: Choice[]): void;
  does(g: G, seat: number, c: Of<K>): void;
};
/** A Prelude action whose choices are of its own `kind`. The engine hands its `does` only those. */
export const prelude = <K extends Choice["kind"]>(x: Prelude<Campaign, K>) => x as unknown as Prelude;
/** An action a card adds: its choices for the standard action it's taken as, and what one of them does. A card that only widens a standard action adds choices of that action's kind, and has no `does`. */
export type Act<G extends Game = Campaign, K extends Choice["kind"] = Choice["kind"]> = Quote & {
  as: Action;
  /** The kind of choice it adds. */
  kind: K;
  offers(g: G, seat: number, out: Choice[], pip: boolean): unknown;
  /** The resource that a choice of it with no target gains. The engine carries that choice out. */
  gains?: Resource;
  /** `pip` is whether a card's pip paid for it. */
  does?(g: G, seat: number, c: Of<K>, pip: boolean): unknown;
};
/** An `Act` whose `does` takes its own kind of choice. The engine hands it only choices of its `kind`. */
const acts =
  <G extends Game>() =>
  <K extends Choice["kind"]>(x: Act<G, K>) =>
    x as Act<G>;
/** An action of a campaign card. */
export const act = acts<Campaign>();
/** An action of a card that the base game plays too. */
export const play = acts<Game>();
/** A power that a card's holder may use at a moment the engine names: as they seize, pass, play a card, or declare, or after they battle or tax. */
export type Power<G extends Game = Campaign> = Quote & {
  on: Doing<"when">["on"];
  /** Adds its choices for the card `id`: "use" choices that name the card, moves, or choices of its own. */
  offers(g: G, t: Doing<"when">, id: string, out: Choice[]): unknown;
  /** Its holder must make one of its choices. */
  must?: true;
  does?(g: G, t: Doing<"when">, c: Of<"use">): unknown;
  /** What a move among its choices does. */
  moved?(g: G, t: Doing<"when">, c: Of<"move">): unknown;
  /** What a choice of its own among them does, one that is neither a "use" nor a move. */
  picked?(g: G, t: Doing<"when">, c: Choice): unknown;
};
/** What a card changes about the dice an attacker collects in a battle. */
export type Dice<G extends Game = Campaign> = Quote & {
  /** The dice its holder collects beyond one a ship, attacking in `s`. */
  more?(g: G, seat: number, s: number): number;
  /** Its holder collects those dice without a "may": their battles roll at least that many. */
  always?: true;
  /** Its holder collects no more assault dice than skirmish dice. */
  wary?: true;
  /** The raid dice its holder may collect where no building defends. */
  raid?: number;
  /** Its holder may collect raid dice where the defender has no building and no Flagship. Then they steal only resources, one for each damaged defending ship at most. */
  unbuilt?: true;
  /** Whether no attacker collects raid dice against its holder, who defends in `s`. */
  harbors?(g: G, seat: number, s: number): boolean;
  /** Before the attacker collects dice in battle `c`, which its holder defends in: the task. */
  braces?(g: G, seat: number, c: Of<"battle">): Task | undefined;
  /** What it changes of the roll once the dice land in battle `b`, which its holder attacks or defends in. */
  rolled?(g: G, seat: number, b: Battle): void;
  /** The hits its holder deals to damage or destroy a Blight, in place of 2. */
  blight?: 1;
  /** What an attacker takes when its holder intercepts them: these hits in place of 1 for each fresh defending ship, and then the task. */
  intercepts?: { hits(g: G, seat: number): number; then(g: G, seat: number): Task };
};
/** What a card changes for every player while it's in the Court. */
export type Sitting<G extends Game = Campaign> = Quote & {
  /** The ambitions a player may declare with any card number. */
  declare?: readonly Ambition[];
  /** The Available marker a declaring player places. */
  marker?: "lowest";
  /** How starports build ships. */
  build?: "damaged";
  /** What taxing a Loyal city costs: a Loyal agent, into the taxer's own Captives. */
  tax?: "agent";
  /** What the Power of ambition `a`'s markers is multiplied by when it scores. */
  scores?(a: Ambition): number;
  /** What infiltrating costs. */
  infiltrate?: "free";
  /** Whether players cannot harm each other in system `s`. */
  calm?(g: G, s: number): boolean;
};
/** An Edict. Edicts resolve from the lowest printed number to the highest (rule 19). */
export type Edict<G extends Game = Campaign> = Quote & {
  /** Its printed number. */
  no: number;
  /** Whether it resolves now. Without this, it resolves while it's a Law. */
  if?(g: G): boolean;
  /** The number of the Edict that it resolves in place of. */
  skips?: number;
  /** It waits its turn as an `edict` task. Without this, `does` runs as its number comes up. */
  step?: true;
  /** What it does, and the tasks it opens, first to last. */
  does(g: G): Task[] | void;
};
// a method, so that a base game's record is a campaign's too
type Pick<G, T, C> = { does(g: G, t: T, c: C): unknown }["does"];
/** The task named `K`. */
export type Doing<K extends Task["t"]> = Task & { t: K };
/** A task only this card opens. The task waits on the stack as plain data, and this is everything the engine does with it. */
export type Asked<G extends Game, K extends Task["t"]> = Partial<Quote> & {
  /** Its choices. With null, or without this part, nobody is asked and `auto` runs. */
  options?(g: G, t: Doing<K>): Choice[] | null;
  /** What a pick of each kind does, with the task still on the stack. The engine carries out a kind that's missing here: its "stop" takes the task off. */
  apply?: { [C in Choice as C["kind"]]?: Pick<G, Doing<K>, C> };
  /** What it does with nobody asked, once it's off the stack. */
  auto?(g: G, t: Doing<K>): unknown;
};
/** The tasks a card owns, by name. */
export type Tasks<G extends Game = Campaign> = { [K in Task["t"]]?: Asked<G, K> };
/** A card's rules as one print has them. */
type Print<G extends Game> = {
  store?: Store<G> & Quote;
  cannot?: Cannot<G>[];
  /** Null on a print that has none. */
  prelude?: Prelude<G> | null;
  /** When its holder declares an ambition, in box `a`. A Law's holder is every player. */
  declared?: Quote & {
    /** It answers as the marker is placed. Without this, it waits for a campaign's choice between the ambition and its tile. */
    placed?: true;
    does(g: G, seat: number, a: Box): unknown;
    /** Rule 22.1.2: offers it to its holder again, ahead of the task that a card asked later put over its own. */
    early?(g: G, seat: number): unknown;
  };
  /** The ambitions its holder declares without placing the zero marker. */
  zero?: Quote & { spares: readonly Ambition[] };
  /** After ambition `a` scores, for its holder: `place` is each seat's place, and `before` each seat's Power before it scored. */
  scored?: Quote & { does(g: G, seat: number, a: Ambition, place: number[], before: number[]): unknown };
  /** What it changes as an ambition scores. An artifact's holder is the player who has it. */
  scoring?: Quote & {
    /** What it adds to its holder's value for `a`. */
    adds?(g: G, seat: number, a: Box): number;
    /** The task that asks its holder before `a` scores. */
    asks?(g: G, seat: number, a: Ambition): Task | undefined;
    /** The task that scores `a` in the engine's place, where its holder alone is first. */
    wins?(g: G, seat: number, a: Ambition): Task | undefined;
    /** The ambition its holder scores second place's Power for when first, and no Power for when second. */
    second?: Ambition;
    /** Its holder gains Power for first place only. */
    first?: true;
    /** Whether the undeclared ambitions score, like they have the marker of lowest Power, and without city bonuses. */
    undeclared?(g: G): boolean;
    /** The task that asks its holder at the start of a chapter's scoring. */
    starts?(g: G, seat: number): Task | undefined;
    /** After a scoring that scored `a`: a chapter's end, or a card's like Herald's Trumpet. */
    after?(g: G, seat: number, a: Ambition): unknown;
  };
  /** In cleanup, at a chapter's end. */
  cleanup?: Quote & { does(g: G, seat: number): unknown };
  /** When chosen, for a leader. */
  chosen?: Quote & { does(g: G, seat: number): unknown };
  /** An artifact's: as a player first takes it, in setup or from a Vault. */
  found?: Quote & { does(g: G, seat: number): unknown };
  /** When `thief` steals it. */
  stolen?: Quote & {
    /** What an artifact does. */
    does?(g: G, thief: number, a: Artifact): unknown;
    /** Where a Guild card goes, in place of the thief's play area. */
    goes?: Goes;
  };
  /** An artifact's: the ambition marker it keeps, which only its holder places. */
  keeps?: Quote & { marker: "highest" };
  /** An artifact's: the ambitions a Rival of its holder declares with the lowest Available marker. */
  humbles?: Quote & { ambitions: readonly Ambition[] };
  /** After the First Regent enforces Imperial Policy `policy`. */
  enforced?: Quote & { does(g: G, seat: number, policy: Govern): unknown };
  /** In Blight Crises. */
  crises?: Quote & {
    /** The task that asks its holder before they resolve. */
    asks?(g: G, seat: number): Task | undefined;
    /** A Law's: whether none happens in `s`. */
    spared?(g: G, s: number): boolean;
  };
  /** A Law's: the tile a player may declare in place of the ambition whose box it joins. */
  tile?: Quote & { box: "edenguard" | "blightkin" };
  /** As its holder influences the card in the Court's slot `i`, before their agent is on it: the task that asks them. A Law's holder is every player. */
  influenced?: Quote & { asks(g: G, seat: number, i: number): Task | undefined };
  /** When Revealed, for the card with `id`: a card on top of the Court deck can be revealed there. */
  revealed?: Quote & { does(g: G, id: string): unknown };
  /** When Drawn, for the Court's slot `i`. */
  drawn?: Quote & { does(g: G, card: Court, i: number): unknown };
  /** "Scrap this if": whether it leaves the Court now. */
  moot?: Quote & { if(g: G): boolean };
  /** When taken, for a Guild card that the Herald's Edicts hand out. */
  taken?: Quote & { does(g: G, seat: number): unknown };
  /** When Secured, a step at a time. */
  secured?: Secured<G>[];
  /** Crisis, a step at a time. */
  crisis?: Crisis<G>[];
  /** While in the Court. */
  court?: Sitting<G>;
  /** When its holder Copies to take the standard action `taken`. */
  copied?: Quote & { does(g: G, seat: number, taken: Action): unknown };
  /** When its holder taxes a city. */
  taxed?: Quote & {
    /** The resource its holder gains along with the taxed one, when they Copy or Pivot to tax. */
    along?: Resource;
    /** Whether tax `c` captures an agent. It captures none if a card says no. */
    captive?(g: G, seat: number, c: Of<"tax">): boolean;
    /** Takes the tax's resource `r` its own way, and says whether it did. */
    gain?(g: G, seat: number, c: Of<"tax">, r: Resource): boolean;
    /** After the tax, or the Naturalist's nurture. */
    after?(g: G, seat: number, c: Of<"tax"> | Of<"nurture">): unknown;
  };
  /** What it lets its holder tax again. */
  taxes?: Quote & {
    /** Whether its holder may tax a city they taxed this turn. */
    again(g: G, seat: number): boolean;
  };
  /** Its holder uses any city and starport like a Loyal one, while `if` holds. */
  bonds?: Quote & { if(g: G, seat: number): boolean };
  /** What it changes about its holder's moves. */
  moving?: Quote & {
    /** The most ships its holder moves at a time. */
    most?: number;
    /** Its holder may move the fresh ships of a move one more time. */
    again?: true;
    /** Where its holder's Catapult moves start, in place of starports. */
    catapult?: "gates";
    /** Whether its holder may Catapult with a Rival's starport in `s`. */
    borrows?(g: G, seat: number, s: number): boolean;
    /** What no longer ends its holder's Catapult move into gate `to`: Blight, or Blight and a Rival's control. */
    through?(g: G, seat: number, to: number): "blight" | "all" | undefined;
    /** The systems its holder moves to from `s` as if they were adjacent. */
    lanes?(g: G, seat: number, s: number): number[];
    /** After `by`'s ships take move `c` into a system its holder controls. */
    entered?(g: G, seat: number, by: number, c: Of<"move">): unknown;
  };
  /** Where its holder has Loyal pieces beyond their ships, buildings, and agents. */
  present?: Quote & { in(g: G, seat: number, s: number): boolean };
  /** What its holder's Rivals cannot steal from them. */
  guards?: Quote & {
    /** Their resources, and every Guild card but this one. */
    all?: true;
    /** Whether `thief` cannot steal an `r`. */
    resource?(g: G, seat: number, thief: number, r: Resource): boolean;
    /** Whether nobody steals a Guild card of `suit`. */
    card?(g: G, seat: number, suit: Resource): boolean;
  };
  /** After its holder harms. A Law's holder is every player. */
  harms?: Quote & {
    /** After they harm anything in `s`. */
    at?(g: G, seat: number, s: number): unknown;
    /** After they damage or destroy Blight. */
    blight?(g: G, seat: number): unknown;
    /** After they destroy a city of `owner`'s. */
    city?(g: G, seat: number, owner: number): unknown;
  };
  /** The pieces its holder repairs and moves where they control them, beyond their Loyal ones. */
  tends?: Quote & { pieces: "blight" };
  /** When its holder wins ambition `a`. */
  won?: Quote & { does(g: G, seat: number, a: Ambition): unknown };
  /** How its holder builds. */
  building?: Quote & {
    /** The ships they build are fresh. */
    ships?: "fresh";
    /** Whether building a ship is worth it to them with none in supply. */
    idle?(g: G, seat: number): boolean;
    /** After they build with `c`. */
    after?(g: G, seat: number, c: Of<"build">): unknown;
  };
  /** The card has a resource slot: the seventh of its holder's board (`RAID[6]`), which comes and goes with the card. */
  slot?: Quote;
  /** When the initiative marker moves. */
  initiative?: Quote & {
    /** As its holder passes it: the task that picks who takes it, and hands it on. */
    passes?(g: G, seat: number): Task | undefined;
    /** After its holder passes it: the task. */
    passed?(g: G, seat: number): Task | undefined;
    /** At the end of a round where its holder gets it from Surpassing: the task. */
    surpassed?(g: G, seat: number): Task | undefined;
  };
  /** The type its holder may spend any resource as, ignoring that type's Outrage. */
  spends?: Quote & { as: Resource };
  /** The standard action its holder may also take with a Construction card's pips. */
  pips?: Quote & { construction: Action };
  /** Before its holder's actions on a turn they play a card in one of `modes`: they may declare the card's ambition, if none is declared this round. */
  overture?: Quote & { modes: readonly Turn["mode"][] };
  /** A leader's setup, once their pieces are out and before their resources. */
  setup?: Quote & { does(g: G, seat: number): unknown };
  /** Whether its holder's Pivot with `card` has all of the card's pips. */
  pivots?: Quote & { all(g: G, card: Card): boolean };
  /** The Trophies its holder returns. */
  trophies?: Quote & {
    /** Whether they return a Trophy of `owner`'s as they gain it. */
    returns?(g: G, seat: number, owner: number): boolean;
    /** The resource they gain for a Trophy they take now, and return. */
    yields?(g: G, seat: number): Resource | undefined;
  };
  /** Whether its holder may secure the card in the Court's slot `i` without the most agents there. */
  secures?: Quote & { tied(g: G, seat: number, i: number): boolean };
  /** What a raid steals from its holder beyond their resources and Guild cards. */
  raided?: Quote & {
    /** Adds the choices of a raid with `keys` left. With `guarded`, a card keeps their resources from Rivals. */
    offers(g: G, seat: number, keys: number, guarded: boolean, out: Choice[]): void;
  };
  /** After its holder secures a card. The card they secure isn't asked (card FAQ). */
  securing?: Quote & {
    /** The task after they secure the card in the Court's slot `i`. */
    card?(g: G, seat: number, i: number): Task | undefined;
    /** The task after they secure a Guild card. */
    guild?(g: G, seat: number): Task | undefined;
  };
  /** A lore card's Prelude that discards it to clear its holder's Outrage of these types. */
  clears?: Quote & { outrage: readonly Resource[] };
  /** When its holder plays a card to Copy, Pivot, or Surpass. */
  played?: Quote & { mode: "surpass" | "copy" | "pivot"; does(g: G, seat: number): unknown };
  /** After its holder takes action `c` with a pip of `turn`'s card: the task that lets them act again. */
  acted?: Quote & { again(g: G, seat: number, c: Choice, turn: Turn): Task | undefined };
  /** How its holder seizes the initiative as they play a card. */
  seizing?: Quote & {
    /** Its holder cannot seize by discarding a second action card. */
    discards?: false;
    /** Adds the other ways they may seize. */
    offers?(g: G, seat: number, out: Choice[]): void;
    /** They seize when they Surpass with a card of this suit, or Pivot with one and spend none of its pips. */
    suit?: Suit;
  };
  /** What its holder must do with the card they play, if they can. */
  must?: Quote & { surpass?: true; declare?: true };
  /** When its holder plays an action card of one of `suits`, for each such card as their turn starts. A card they seized with counts. */
  plays?: Quote & { suits: readonly Suit[]; does(g: G, seat: number): unknown };
  /** When its holder Copies or Pivots to take the action `to`: they may take the action `may` before or after it. */
  pairs?: Quote & { may: Action; to: Action };
  /** The Empire's Laws that don't bind its holder. With `taxing`, only for a tax in a system where that holds. */
  ignores?: Quote & { laws: readonly Empire[]; taxing?(g: G, seat: number, s: number): boolean };
  /** "Bury this if" or "Scrap this if", on a card in a play area: whether it leaves its holder now, and where it goes. Null on a print that doesn't say so. */
  leaves?: (Quote & { if(g: G, seat: number): boolean; goes: "bury" | "scrap" }) | null;
  /** "Discard this if you declare" an ambition. */
  shuns?: Quote & {
    declare: Ambition;
    /** "Bury this" instead. */
    goes?: "bury";
    /** Rule 22.1.2: the task that sends it off later, where its holder orders that with a power of the same declaration. */
    waits?(g: G, seat: number): Task | undefined;
  };
  /** When its holder provokes Outrage of type `r`, and would ransack `victim`. */
  provoked?: Quote & {
    /** The task that asks its holder first, in the Outrage's place. */
    asks?(g: G, seat: number, r: Resource, victim: number | null): Task | undefined;
    /** Its holder discards it, whatever the Outrage's type. */
    discards?: true;
    /** Its holder keeps it. */
    stays?: true;
    /** Whether its holder keeps every Guild card. A Law's holder is every player. */
    keeps?(g: G, seat: number): boolean;
    /** After the Outrage, for its copy `card`. */
    after?(g: G, seat: number, r: Resource, card: Court): unknown;
  };
  /** The dice of a battle that its holder attacks or defends in. */
  battle?: Dice<G>;
  /** After its holder rolls as the attacker in a battle: the dice they may reroll. */
  rerolls?: Quote & {
    /** The kind of die, or every kind. */
    of: "assault" | "skirmish" | "raid" | "any";
    /** The most of them, for the battle under way. */
    max(g: G, seat: number): number;
    /** They may reroll the dice they roll outside a battle too. */
    outside?: true;
  };
  /** What it changes about what counts for an ambition. A Law changes it for every player. */
  counts?: Quote & {
    /** What it adds to what `seat` has for ambition `a`. */
    adds?(g: G, seat: number, a: Box): number;
    /** More types of resource whose icons count for `a`. */
    types?(g: G, a: Box): readonly Resource[];
  };
  /** The supply of a type that's kept on it, which its holder has but can't spend. */
  supply?: Quote & { of: Resource };
  /** The Negotiation actions it adds to a Summit. */
  deals?: Quote & {
    /** Its holder is the player who gets what the action gives. Without this, its holder gives. */
    taker?: true;
    /** Adds the actions `from` can take for `to`. */
    offers(g: G, from: number, to: number, out: Deal[]): void;
    /** Adds the ways its holder takes the action in Summit `t` with no proposal: on their own consent, or by returning Favors. */
    alone?(g: G, seat: number, t: Doing<"talks">, out: Choice[]): void;
    /** Adds what the Summit's caller may do with it in the Call to Order. */
    called?(g: G, seat: number, out: Choice[]): void;
    /** A Law's: the player whose consent its action requires too, or -1. The caller may force it like a Monopoly holder's. */
    consent?(g: G): number;
  };
  /** It's every player's card while `if` holds. Each of them may use its powers. */
  everyone?: Quote & { if(g: G): boolean };
  /** The powers its holder may use, each at its moment. An artifact's holder is the player who has it. */
  powers?: Power<G>[];
  /** After a battle that its holder is in. */
  fought?: Quote & {
    /** The task that waits for the end of battle `c`, for `seat`: the `attacker`, or the defender. */
    after?(g: G, seat: number, c: Of<"battle">, attacker: number): Task | undefined;
    /** Whether that makes a battle in `s` worth starting with no dice, where `seat` attacks or, with `attacks` false, defends. */
    drills?(g: G, seat: number, s: number, attacks: boolean): boolean;
    /** The task once battle `b` is over, where its holder attacked. */
    ended?(g: G, seat: number, b: Battle): Task | undefined;
  };
  /** The actions it adds for its holder. A Law adds them for every player. */
  actions?: Act<G>[];
  edict?: Edict<G>;
  /** The tasks it opens. Cards that share a rule share an entry. */
  tasks?: Tasks<G>;
};
/** A card's rules, for the game that plays them: `Game` for a card the base game plays, which a campaign plays the same way. */
export type Rule<G extends Game = Campaign> = Print<G> & {
  /** Campaign Kit One's print, where its words differ. */
  kit?: Print<G>;
};
/** The same rules for each id a card is printed under. */
export const copies = <G extends Game = Campaign>(ids: string[], rule: Rule<G>): Record<string, Rule<G>> => Object.fromEntries(ids.map((id) => [id, rule]));
export const BURY = { says: "Bury this card.", goes: "bury" } as const;
/** Tax Riots, in both Court decks that have it. */
export const RIOTS: Sitting<Game> = {
  says: ["Tyrant scores negative Power for its ambition markers.", "To tax a Loyal city, you must place a Loyal agent in your own Captives."],
  tax: "agent",
  scores: (a) => (a === "tyrant" ? -1 : 1),
};
/** Starport Strikes, in both. */
export const STRIKES: Sitting<Game> = { says: "Starports always build damaged ships.", build: "damaged" };
export const DISCARD = { says: "Discard this card.", goes: "discard" } as const;
