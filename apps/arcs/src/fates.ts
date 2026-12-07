import { COURT, type Court } from "./court.ts";
import { LORE } from "./leaders.ts";
import type { Resource } from "./map.ts";

const base = (name: string, print: string): Court => ({ ...COURT.find((c) => c.name === name)!, print });

/** The Imperial Council, the Court's leftmost card in the campaign (♦01). */
export const COUNCIL: Court = {
  id: "AID01",
  name: "Imperial Council",
  kind: "council",
  text: "**When Secured:** Flip this card over to its Imperial Council Decided side. When the round ends, return it to the Court, then: 1. You may call a Summit. 2. If you're a Regent, become First Regent. 3. If you're an Outlaw, steal from the First Regent tile. 4. You must resolve either Crises or Edicts.",
};

/**
 * The campaign Court deck: 10 Guild cards and 5 Vox, from the cards repo's `blightedreach.yml`.
 * A Guild card that reads the same as a base one keeps the base card's id, which the engine
 * acts on, and its campaign number as `print`.
 */
export const CAMPAIGN_COURT: readonly Court[] = [
  base("Mining Interest", "CC01"),
  base("Construction Union", "CC02"),
  base("Gatekeepers", "CC03"),
  base("Shipping Interest", "CC04"),
  base("Skirmishers", "CC05"),
  base("Arms Union", "CC06"),
  base("Lattice Spies", "CC07"),
  base("Silver-Tongues", "CC08"),
  base("Sworn Guardians", "CC09"),
  base("Elder Broker", "CC10"),
  {
    id: "CC11",
    name: "Populist Demands",
    kind: "vox",
    text: "**Crisis:** Return the declared ambition marker of highest Power to Available Ambitions.\n \n**When Secured:** You may declare any ambition. *(An ambition marker must be Available.)* Bury this card.",
  },
  {
    id: "CC12",
    name: "Council Intrigue",
    kind: "vox",
    text: "**Crisis:** Flip the Imperial Council to In Session. Move agents from here to it. Bury this card.\n \n**When Secured:** Flip the Imperial Council to In Session. You may move any Loyal agents from here to other Court cards *(even the Council)*. Bury this card.",
  },
  {
    id: "CC13",
    name: "Diplomatic Fiasco",
    kind: "vox",
    text: "**Crisis:** In turn order, each player with more Guild cards than agents in their supply must discard Guild cards until their Guild cards equal their agents. Bury this card. *(Count protected Guild cards but don't discard them.)*\n \n**When Secured:** Rivals resolve the Crisis.",
  },
  {
    id: "CC14",
    name: "Song of Freedom",
    kind: "vox",
    text: "**Crisis:** The player with the most Power must replace a Loyal city with a Free city.\n \n**When Secured:** You may replace ***any*** Loyal or Rival city you control with a Free city. If you do, you may seize the initiative. Shuffle this card into the Court deck.",
  },
  {
    id: "CC15",
    name: "Blight Looms",
    kind: "vox",
    text: "**Crisis:** Repair all Blight in the rolled cluster. Place 1 damaged Blight at each planet of the rolled symbol with no Blight. Bury this card.\n \n**When Secured:** You may destroy all damaged Blight in a cluster with Loyal pieces. Bury this card.",
  },
];

/** The base lore cards as Court cards: the campaign shuffles one per player into the Court deck. */
export const LORE_COURT: readonly Court[] = LORE.map((l) => ({ id: l.id, name: l.name, kind: "lore", text: l.text }));

/** Govern the Imperial Reach's three Policies, ♦03 to ♦05. */
export type Govern = "war" | "peace" | "escalation";
export const GOVERN: readonly Govern[] = ["war", "peace", "escalation"];
/** What each Policy's Demand takes. War takes a Trophy or Captive. */
export const DEMAND: Record<Govern, readonly Resource[]> = { war: [], peace: ["relic", "psionic"], escalation: ["weapon", "fuel", "material"] };

/** The event die: a planet ID symbol on each face, three of them with the Edict icon. From arcs-ttpg's `event.json`. */
export const SYMBOLS = ["arrow", "moon", "hex"] as const;

/**
 * The 8 "A" Fates. `start` is the objective marker's starting space in Act I at 2, 3 and 4
 * players, read off arcs-ttpg's `f0Nb.jpg`.
 */
export type Fate = { id: string; name: string; start: [number, number, number] };
export const FATES: readonly Fate[] = [
  { id: "F1", name: "Steward", start: [20, 17, 14] },
  { id: "F2", name: "Founder", start: [18, 16, 14] },
  { id: "F3", name: "Magnate", start: [10, 10, 10] },
  { id: "F4", name: "Advocate", start: [18, 18, 18] },
  { id: "F5", name: "Caretaker", start: [18, 18, 18] },
  { id: "F6", name: "Partisan", start: [12, 11, 10] },
  { id: "F7", name: "Admiral", start: [13, 13, 13] },
  { id: "F8", name: "Believer", start: [10, 9, 8] },
];

/** Cards a Fate's Act I setup gains, by Fate. Guild cards with an "X" for a raid cost are protected (`keys: 0`). */
const guild = (id: string, name: string, suit: Court["suit"], text: string): Court => ({ id, name, kind: "guild", suit, keys: 0, text });
export const FATE_CARDS: Record<string, Court> = Object.fromEntries(
  [
    guild(
      "F103",
      "Dealmakers",
      "psionic",
      "**Bargain (Secure):** Choose a Court card that a Rival could secure. They secure it but return agents they would capture. You influence once for each agent they had on the card, then you secure once.",
    ),
    guild("F202", "Parade Fleets", "fuel", "When you **declare an ambition**, you may place 2 fresh ships at a Free city. Then, if you are a Regent, you may become an Outlaw."),
    guild(
      "F302",
      "Merchant League",
      "fuel",
      "**Crisis:** Discard all resources from here.\n \nWhen you **declare an ambition,** you may gain any 2 resources onto here. These resources are frozen except for the Transfer Asset action in **Summits.**",
    ),
    guild("F402", "Guild Investigators", "psionic", "**Recover (Move):** Attach the topmost Guild card from the Court discard pile to a card in the Court with no agents."),
    guild(
      "F403",
      "Guild Overseers",
      "relic",
      "To use actions on Guild cards, you must be in first or second place for a declared ambition. *(That is, you'd gain Power if it scored now.)*\n \n**When Secured:** Search the Court deck and discard pile to take any 1 Guild card. If you searched the deck, shuffle it.",
    ),
    guild(
      "F504",
      "Stone-Speakers",
      "material",
      "When you **declare an ambition,** you may end your turn immediately. If you do, take any Golems from Rivals, then roll the event die and resolve Crises if you roll it. *(Don't resolve Edicts.)*",
    ),
    guild(
      "F602",
      "Informants",
      "psionic",
      "**Spy (Influence):** Once per turn, give your action card of highest number to a Rival. After you do, they must give you their action card of highest number. *(It can be the same card.)*",
    ),
    guild(
      "F702",
      "Imperial Officers",
      "weapon",
      "***Bury this if you are an Outlaw.***\n \nYou ignore the Empire's Presence and Movement Laws. *(Basically, on your turn, you can take actions with **any** Imperial ships and you control **all** Empire-controlled systems! You don't need Loyal pieces in either case.)*",
    ),
    guild("F802", "Faithful Disciples", "relic", "If you play a Faithful action card and **declare an ambition** you're winning, gain one more action pip."),
  ].map((c) => [c.id, c]),
);
