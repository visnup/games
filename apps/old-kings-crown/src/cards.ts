import data from "../cards.json" with { type: "json" };

export const FACTIONS = ["clans", "uprising", "nobility", "gathering"] as const;
export type Faction = (typeof FACTIONS)[number];

export type Arch = "ruse" | "trader" | "follower" | "agent" | "cavalry" | "war" | "captain" | "heir" | "champion";

/** Traits and Commands, as bits. */
export const INV = 1;
export const RES = 2;
export const PATH = 4;
export const AMBUSH = 8;
export const RETREAT = 16;
export const FLANK = 32;
export const DEADLY = 64;
export const RALLY = 128;
export const RALLY2 = 256;
export const DEPLOY = 512;
/** The Ruse's "Ambush OR Retreat": one of the two a Clash. */
export const EITHER = 1024;

/** The rules text a Faction Card carries beyond its Traits and Commands. */
export type Rule = "agent" | "champion" | "raze" | "riders" | "embassy" | "harbour" | "ploy" | "guerrilla" | "cove" | "syndicate" | "court" | "queen" | "wall" | "bank" | "bringer" | "tooth" | "eye" | "door";

export type Card = {
  id: number;
  key: string;
  name: string;
  faction: number;
  strength: number;
  arch: Arch | null;
  flags: number;
  votes: number;
  lore: number;
  /** Lore Cost, for the cards that start on the Site of Power. */
  cost: number;
  hq: boolean;
  rule: Rule | null;
};

/** Councils, in the order of their Suits: Relics (O, trade), Secrets (M, intrigue), Oaths (F, martial). */
export const RELICS = 0;
export const SECRETS = 1;
export const OATHS = 2;

export type Kingdom = { id: number; key: string; name: string; n: number; suit: number };

type Raw = { id: string; name: string; product: string; text?: string; tags: string[]; meta?: { strength?: number | null; archetype?: string | null; lorecost?: number } };

const ARCH: Record<string, Arch> = {
  RUSE: "ruse",
  TRADER: "trader",
  FOLLOWER: "follower",
  AGENT: "agent",
  CAVALRY: "cavalry",
  WAR_MACHINE: "war",
  CAPTAIN: "captain",
  HEIR: "heir",
  CHAMPION: "champion",
};

const RULES: Record<string, Rule> = {
  "07": "agent",
  "15": "champion",
  "CLANS-16": "raze",
  "CLANS-17": "riders",
  "CLANS-18": "embassy",
  "CLANS-19": "harbour",
  "UPRISING-16": "ploy",
  "UPRISING-17": "guerrilla",
  "UPRISING-18": "cove",
  "UPRISING-19": "syndicate",
  "NOBILITY-16": "court",
  "NOBILITY-17": "queen",
  "NOBILITY-18": "wall",
  "NOBILITY-19": "bank",
  "GATHERING-16": "bringer",
  "GATHERING-17": "tooth",
  "GATHERING-18": "eye",
  "GATHERING-19": "door",
};

const raw = data as Raw[];
const count = (text: string, icon: string) => text.split(`[${icon}]`).length - 1;

function flags(text: string) {
  const line = (name: string) => text.match(new RegExp(`^${name}: (.*)$`, "m"))?.[1] ?? "";
  const traits = line("Traits");
  const commands = line("Commands");
  let f = 0;
  if (traits.includes("Invulnerable")) f |= INV;
  if (traits.includes("Resilient")) f |= RES;
  if (traits.includes("Pathfinder")) f |= PATH;
  if (commands.includes("Ambush")) f |= AMBUSH;
  if (commands.includes("Retreat")) f |= RETREAT;
  if (commands.includes("OR")) f |= EITHER;
  if (commands.includes("Flank")) f |= FLANK;
  if (commands.includes("Deadly")) f |= DEADLY;
  if (commands.includes("Rally (self)")) f |= RALLY;
  if (commands.includes("Rally (any two)")) f |= RALLY2;
  if (commands.includes("Deploy")) f |= DEPLOY;
  return f;
}

/** Every base-game Faction Card, 19 a Faction. */
export const CARDS: Card[] = raw
  .filter((c) => c.product === "tokc-base-faction-cards" && !c.id.endsWith("SITE-OF-POWER"))
  .map((c, id) => {
    const text = c.text ?? "";
    const [faction, n] = c.id.split("-");
    return {
      id,
      key: c.id,
      name: c.name,
      faction: FACTIONS.indexOf(faction.toLowerCase() as Faction),
      strength: c.meta?.strength ?? 0,
      arch: ARCH[c.meta?.archetype?.match(/\[(\w+)\]/)?.[1] ?? ""] ?? null,
      flags: flags(text),
      votes: count(text.match(/^Votes: .*$/m)?.[0] ?? "", "VOTES"),
      lore: count(text.match(/^Lore: .*$/m)?.[0] ?? "", "LORE"),
      cost: c.meta?.lorecost ?? 0,
      hq: c.tags.includes("HQ"),
      rule: RULES[c.id] ?? RULES[n] ?? null,
    };
  });

/** Each Faction's cards by their number on the card, from 1: `DECK[f][14]` is the Heir. */
export const DECK: Card[][] = FACTIONS.map((_, f) => [null!, ...CARDS.filter((c) => c.faction === f)]);

const SUITS = ["Trade Suit", "Intrigue Suit", "Martial Suit"];

/** The 51 Kingdom Cards. `n` is the number in their key, `KC1` to `KC51`. */
export const KINGDOM: Kingdom[] = raw.filter((c) => c.product === "tokc-base-kingdom-cards").map((c, id) => ({ id, key: c.id, name: c.name, n: Number(c.id.slice(2)), suit: SUITS.findIndex((s) => c.tags.includes(s)) }));

/** Every card's printed text, by its key. */
export const TEXT = new Map(raw.map((c) => [c.id, c.text ?? ""]));

/** Kingdom Card ids by number: `KC[21]` is the Book of True Names. */
export const KC: number[] = [];
for (const k of KINGDOM) KC[k.n] = k.id;

export const REGIONS = ["Highlands", "Plateau", "Lowlands"] as const;
/** Locations by Region: 0 and 1 are the Highlands', 2 and 3 the Plateau's, 4 and 5 the Lowlands'. */
export const LOCATIONS = ["Castle", "Wilderness", "Harvest Field", "Battlefield", "Shrine", "Necropolis"] as const;
export const CASTLE = 0;
export const WILDERNESS = 1;
export const HARVEST = 2;
export const BATTLEFIELD = 3;
export const SHRINE = 4;
export const NECROPOLIS = 5;
export const COUNCILS = ["Relics", "Secrets", "Oaths"] as const;

/** Each Faction's four Tactics, in the order of their `TACTICS-<FACTION>-0N` cards. */
export const TACTICS: string[][] = [
  ["School of the Storms", "Sea Lanes", "Salt Toughness", "River Runners"],
  ["School of the Streets", "False Orders", "Safehouses", "Night Raids"],
  ["School of the Stones", "Royal Seal", "Witch Trial", "Martial Law"],
  ["School of the Stars", "Out Beyond the Lights", "Moonlit Foragers", "Ritual Sacrifice"],
];
/** Markers a Tactic starts with: uses before it Exhausts. */
export const TACTIC_USES: number[][] = [
  [1, 3, 1, 1],
  [1, 1, 3, 1],
  [1, 1, 1, 2],
  [1, 1, 1, 1],
];
export const FAVOURS = ["Prophet of the Waves", "Spy Network", "Regal Guard", "Herald of the Moon"];
