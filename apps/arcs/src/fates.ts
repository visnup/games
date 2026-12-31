import { WEAPON_CARTEL } from "./artifacts.ts";
import { COURT, type Court } from "./court.ts";
import { HALLS_CARDS, NEW_FATES } from "./halls.ts";
import { LORE } from "./leaders.ts";
import type { Resource } from "./map.ts";

const base = (name: string, print: string): Court => ({ ...COURT.find((c) => c.name === name)!, print });
/** A Union with the words its errata gives the campaign's printings. */
const UNION = (name: string, print: string): Court => {
  const card = base(name, print);
  return { ...card, text: card.text.replace(" card. When", " card without a Union placed by it. When") };
};
const UPRISING = (print: string): Court => ({
  ...base("Mass Uprising", print),
  text: "**Crisis:** Destroy every damaged ship. Bury this card.\n\n**When Secured:** Choose a cluster on the map. You place 1 ship in each system of that cluster. Discard this card.",
});

/** A Flagship board's Upgrade slots. */
export const SLIPSTREAM = 0,
  TRACTOR = 1,
  CONTROL = 2,
  DEFENSE = 3,
  CRANE = 4,
  HULL = 5;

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
  UNION("Construction Union", "CC02"),
  base("Gatekeepers", "CC03"),
  base("Shipping Interest", "CC04"),
  base("Skirmishers", "CC05"),
  UNION("Arms Union", "CC06"),
  base("Lattice Spies", "CC07"),
  base("Silver-Tongues", "CC08"),
  base("Sworn Guardians", "CC09"),
  base("Elder Broker", "CC10"),
  {
    id: "CC11",
    name: "Populist Demands",
    kind: "vox",
    text: "**Crisis:** Return the declared ambition marker of highest Power to Available Ambitions.\n \n**When Secured:** You may declare any ambition. *(An ambition marker must be Available.)* Don't place the zero marker. Bury this card.",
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

/**
 * The 8 "A" Fates. `start` is the objective marker's starting space in Act I at 2, 3 and 4
 * players, read off arcs-ttpg's `f0Nb.jpg`.
 */
type Fate = { id: string; name: string; start: [number, number, number]; second: [number, number, number] };
export const FATES: readonly Fate[] = [
  { id: "F1", name: "Steward", start: [20, 17, 14], second: [22, 22, 22] },
  { id: "F2", name: "Founder", start: [18, 16, 14], second: [12, 14, 16] },
  { id: "F3", name: "Magnate", start: [10, 10, 10], second: [12, 12, 12] },
  { id: "F4", name: "Advocate", start: [18, 18, 18], second: [12, 12, 12] },
  { id: "F5", name: "Caretaker", start: [18, 18, 18], second: [7, 8, 9] },
  { id: "F6", name: "Partisan", start: [12, 11, 10], second: [18, 14, 12] },
  { id: "F7", name: "Admiral", start: [13, 13, 13], second: [30, 30, 30] },
  { id: "F8", name: "Believer", start: [10, 9, 8], second: [20, 18, 16] },
];

/** The 8 "B" Fates, which the Intermission after Act I deals. F9 to F12 gain a Flagship. */
export const B_FATES: readonly { id: string; name: string; second: [number, number, number] }[] = [
  { id: "F9", name: "Pathfinder", second: [8, 8, 8] },
  { id: "F10", name: "Hegemon", second: [14, 14, 14] },
  { id: "F11", name: "Planet Breaker", second: [12, 12, 12] },
  { id: "F12", name: "Pirate", second: [24, 21, 18] },
  { id: "F13", name: "Blight Speaker", second: [18, 16, 14] },
  { id: "F14", name: "Pacifist", second: [16, 14, 12] },
  { id: "F15", name: "Peacekeeper", second: [18, 16, 14] },
  { id: "F16", name: "Warden", second: [22, 22, 22] },
];

/** The 8 "C" Fates, which the Intermission after Act II deals. `third` is the final objective's starting space, read off arcs-ttpg's `fNNb.jpg`. */
export const C_FATES: readonly { id: string; name: string; third: [number, number, number] }[] = [
  { id: "F17", name: "Overlord", third: [20, 20, 20] },
  { id: "F18", name: "Survivalist", third: [22, 18, 14] },
  { id: "F19", name: "Redeemer", third: [16, 14, 12] },
  { id: "F20", name: "Guardian", third: [20, 18, 16] },
  { id: "F21", name: "Naturalist", third: [18, 16, 14] },
  { id: "F22", name: "Gate Wraith", third: [24, 21, 18] },
  { id: "F23", name: "Conspirator", third: [12, 9, 6] },
  { id: "F24", name: "Judge", third: [6, 6, 6] },
];
/** Every Fate, old and new. */
export const ALL_FATES: readonly { id: string; name: string }[] = [...FATES, ...B_FATES, ...C_FATES, ...NEW_FATES];
/** Each Fate's id, by the name cards call its player: "the Magnate". */
export const ROLES: Record<string, string> = Object.fromEntries(ALL_FATES.map((f) => [f.name, f.id]));

/** The Act that deals a Fate: 1 for an A Fate, 2 for a B Fate, 3 for a C Fate. */
export const dealtIn = (id: string) => NEW_FATES.find((f) => f.id === id)?.act ?? (C_FATES.some((f) => f.id === id) ? 3 : B_FATES.some((f) => f.id === id) ? 2 : 1);
/** Act III's Chapter track: the Power for one grand ambition and for both, by chapter. From arcs-ttpg's `chapter-back.jpg`. */
export const GRAND: readonly (readonly [number, number])[] = [
  [2, 4],
  [3, 8],
  [4, 14],
  [5, 20],
];

/** Guild cards with an "X" for a raid cost are protected (`keys: 0`). */
const guild = (id: string, name: string, suit: Court["suit"], text: string, keys = 0): Court => ({ id, name, kind: "guild", suit, keys, text });
const vox = (id: string, name: string, text: string): Court => ({ id, name, kind: "vox", text });
const LESSER = "**Prelude:** You may discard this to declare any ambition. Don't place the zero marker.";
const CARTEL = (id: string, name: string, ambition: string) =>
  guild(
    id,
    `${name} Cartel`,
    name.toLowerCase() as Resource,
    `You keep the ${name} supply on here. (You add it to ${ambition} but can't spend it.)\n \nAfter **scoring,** Rivals discard all ${name}.\n \n**Prelude:** You may discard this to steal 1 ${name}.`,
    2,
  );
const liaisons = (id: string, name: string, action: string, ambition: string) =>
  guild(
    id,
    `${name} Liaisons`,
    (name === "Weapons" ? "weapon" : name.toLowerCase()) as Resource,
    `When you Copy to **${action},** you may gain 1 ${name === "Weapons" ? "Weapon" : name}.\n \n**Prelude:** You may attach this to a Court card with no agents to declare the ${ambition} ambition. Don't place the zero marker.`,
    2,
  );
/** The Advocate's Liaison cards. */
export const LIAISONS: readonly Court[] = [
  liaisons("F405", "Material", "build", "Tycoon"),
  liaisons("F406", "Fuel", "move", "Tycoon"),
  liaisons("F407", "Weapons", "battle", "Warlord"),
  liaisons("F408", "Relic", "secure", "Keeper"),
  liaisons("F409", "Psionic", "influence", "Empath"),
];
const unstable = (id: string, golem: string, crisis: string) =>
  vox(id, `Unstable ${golem}`, `***Scrap this if the ${golem} is not in play.***\n \n**Crisis:** ${crisis}\n \n**When Secured:** Flip the ${golem} to Awake and take it. Discard this card.`);
/** The Caretaker's Unstable cards, in the Golems' order. */
export const ROGUES = ["F706", "F707"];
export const ARMISTICES = ["F216", "F217"];
export const UNSTABLE: readonly Court[] = [
  unstable("F511", "Warrior", "Destroy all damaged Loyal ships of the player with the Warrior."),
  unstable("F510", "Protector", "Repair all ships except those of the player with the Protector."),
  unstable("F509", "Seeker", "The player with the Seeker places their Loyal ships from planets of the rolled symbol onto the gate in the rolled cluster."),
  unstable("F508", "Harvester", "The player with the Harvester discards all of their resources."),
];
const ROGUE = (id: string) =>
  guild(
    id,
    "Rogue Admirals",
    "weapon",
    "***Bury this if you're an Outlaw.***\n \nYou ignore the Empire's Presence, Movement, and Truce Laws.\n \n**Prelude:** You may discard this to place 3 Imperial ships in a system you control.",
    2,
  );
const DEFECTORS = (id: string) =>
  vox(
    id,
    "Imperial Defectors",
    "**Crisis:** In the rolled cluster, replace all Imperial ships with ships of the Outlaw earliest in turn order. Bury this card.\n \n**When Secured:** You may resolve the Crisis in a cluster of your choice. Bury or discard this card.",
  );
/** The Steward's failed Resolution prints Imperial Defectors with its own When Secured. */
const STEWARD_DEFECTORS =
  "**Crisis:** In the rolled cluster, replace all Imperial ships with ships of the Outlaw earliest in turn order. Bury this card.\n \n**When Secured:** You may resolve the Crisis in a cluster of your choice. Bury or discard this card.";
const INTRIGUE = (id: string) =>
  vox(
    id,
    "Political Intrigue",
    "**Crisis:** Each player gives Favors as follows. If `symbol:arrow` was rolled, give one to your left. If `symbol:hex` was rolled, give one right. If `symbol:moon` was rolled, give one to both your left and right. Bury this card.\n \n**When Secured:** Take 1 Favor from each Rival. Discard this card.",
  );
const ARMISTICE = (id: string) =>
  vox(
    id,
    "Armistice",
    "***While this is in the Court,*** Members of the Commonwealth cannot **harm** each other or Free buildings. *(This card has no Crisis.)*\n \n**When Secured:** You must place ***all*** agents from here and the card to which it's attached onto any other Court cards. Tuck this card behind Edict 25.",
  );
const LIGHT = (id: string, name: string, keys: number) =>
  guild(
    id,
    name,
    "psionic",
    "**Prelude:** You may discard 1 non-Event action card to place this card next to a played Faithful card. *(Even one that's face down!)* When the round ends, draw it into your hand and take this card.",
    keys,
  );
/** The Planet Breaker's Refugees cards, by the planet type they resettle. */
export const REFUGEES: Record<string, Court> = Object.fromEntries(
  (
    [
      ["F1105", "Forgeworld", "material", "Material"],
      ["F1106", "Blazeworld", "fuel", "Fuel"],
      ["F1107", "Deadworld", "weapon", "Weapons"],
      ["F1108", "Lostworld", "relic", "Relic"],
      ["F1109", "Heartworld", "psionic", "Psionic"],
    ] as const
  ).map(([id, world, suit, gains]) => [
    suit,
    guild(
      id,
      `${world} Refugees`,
      suit,
      `***Scrap this if you have the Planet Hammer.***\n \n**Resettle (Build):** Build a Free city on a ${suit[0].toUpperCase()}${suit.slice(1)} planet you control. If you do, clear your ${suit[0].toUpperCase()}${suit.slice(1)} Outrage, gain ${gains} up to your number of empty resource slots, and tuck this card under the Breaking Worlds card.`,
      2,
    ),
  ]),
);
/** The Faithful action card numbered `k`, as a card in the Court. */
export const FAITH = (k: number): Court => ({ id: `FAITH${k}`, name: "Faithful Action Card", kind: "faithful", text: "When you secure this, draw it into your hand." });
const SPREADS = (print: string): Court => ({
  ...base("Outrage Spreads", print),
  text: "**Crisis:** Each player Provokes Outrage of the rolled planet. Discard this card.\n \n**When Secured:** You may choose an Outrage type. Each player *(even you)* must Provoke Outrage of that type. Discard this card.",
});

/**
 * The cards a Fate's Act I Resolution adds to the Court deck, for a completed objective and for a
 * failed one. A card that reads the same as another keeps that card's id, as in `CAMPAIGN_COURT`.
 */
export const RESOLUTION: Record<string, { done: readonly Court[]; failed: readonly Court[] }> = {
  F1: {
    done: [
      { ...CAMPAIGN_COURT.find((c) => c.id === "CC12")!, print: "F105" },
      guild("F106", "Tax Collectors", "relic", "***Bury this if you're an Outlaw.***\n \nWhen you *tax* an Outlaw's city, you may take the resource from their player board.", 3),
      guild(
        "F107",
        "Hunter Squads",
        "weapon",
        "When attacking an Outlaw in **battle**, you may reroll assault dice up to your total Weapons resources and cards.\n \n**Prelude:** You may discard this to place 3 ships in a system you control.",
        3,
      ),
    ],
    failed: [
      vox(
        "F109",
        "Empire Falls",
        "**Crisis:** If `symbol:arrow` was rolled, all Regents become Outlaws, hit each Imperial ship on the map, and discard this card.\n \n**When Secured:** You may take any Loyal agents from here and place them on other Court cards. Bury this card.",
      ),
      guild("F110", "Lesser Regent", "psionic", LESSER, 2),
      guild("F111", "Lesser Regent", "psionic", LESSER, 2),
    ],
  },
  F3: {
    done: [base("Elder Broker", "F304"), base("Relic Fence", "F305"), base("Prison Wardens", "F306")],
    failed: [base("Material Cartel", "F307"), base("Fuel Cartel", "F308"), { ...CARTEL("F309", "Weapon", "Warlord"), text: WEAPON_CARTEL.text }, CARTEL("F310", "Psionic", "Empath"), CARTEL("F311", "Relic", "Keeper")],
  },
  // Guild Overseers goes to the Court deck either way. A failed objective adds only the Liaisons of the suits the Advocate leads.
  F4: {
    done: [...LIAISONS, { ...CAMPAIGN_COURT.find((c) => c.id === "CC13")!, print: "F410" }],
    failed: [
      vox(
        "F411",
        "Guild Struggle",
        "**Crisis:** In turn order, each player gives 1 Guild card to their left, except the card they were given. Bury Guild Struggle.\n \n**When Secured:** You may steal 1 Guild card from a Rival. Shuffle all Guild cards from the Court discard pile into the Court deck. Bury Guild Struggle.",
      ),
    ],
  },
  F7: {
    done: [ROGUE("F706"), ROGUE("F707"), base("Court Enforcers", "F708"), base("Court Enforcers", "F709")],
    failed: [base("Court Enforcers", "F708"), base("Court Enforcers", "F709"), DEFECTORS("F710"), DEFECTORS("F711")],
  },
  // a completed objective gains Book of Liberation
  F2: {
    done: [INTRIGUE("F205"), INTRIGUE("F206"), INTRIGUE("F207")],
    failed: [UNION("Construction Union", "F208"), UNION("Construction Union", "F209"), UNION("Admin Union", "F210"), UNION("Admin Union", "F211")],
  },
  // a completed objective gains The Young Light
  F8: {
    done: [
      vox(
        "F817",
        "Plot to Kidnap",
        "**Crisis:** Attach The Young Light or The Prophet here. Each player discards their highest-number Faithful action card.\n \n**When Secured:** Search the action discard pile, draw the Faithful action card of highest number, then shuffle it. Discard Plot to Kidnap.",
      ),
    ],
    failed: [LIGHT("F818", "The Prodigal One", 1), base("Secret Order", "F819")],
  },
  // a completed objective gains Galactic Bards, the first of `failed`
  F6: {
    done: [base("Loyal Engineers", "F605"), base("Loyal Pilots", "F606"), base("Loyal Marines", "F607"), base("Loyal Empaths", "F608"), base("Loyal Keepers", "F609")],
    failed: [base("Galactic Bards", "F610"), UNION("Spacing Union", "F611"), UNION("Arms Union", "F612"), SPREADS("F613"), SPREADS("F614")],
  },
};
const EMPATHS = (id: string) =>
  vox(
    id,
    "Itinerant Empaths",
    "**Crisis:** The player with the least Power gains Psionic up to their number of empty resource slots. Discard this card.\n \n**When Secured:** Gain Psionic up to your number of empty resource slots. Discard this card.",
  );
/**
 * The cards a Fate's Act II Resolution adds to the Court deck. The Magnate's Cartels and the
 * Caretaker's Unstable cards depend on the game.
 */
export const RESOLUTION2: Record<string, { done: readonly Court[]; failed: readonly Court[] }> = {
  F1: {
    done: [
      vox(
        "F115",
        "Navy Reprisal",
        "**Crisis:** Each Imperial ship hits 1 ship of each Outlaw in its system, fresh ships first. Bury this card.\n \n**When Secured:** You may resolve the Crisis in one cluster you choose, or you may hit all Imperial ships in a cluster you choose. Bury this card.",
      ),
      guild("F116", "Council Insiders", "psionic", "When you **secure** a Guild card, you may flip the Imperial Council to In Session or you may influence the Imperial Council if it is already In Session.", 2),
      base("Galactic Bards", "F117"),
    ],
    failed: [
      { ...DEFECTORS("F710"), print: "F118", text: STEWARD_DEFECTORS },
      { ...DEFECTORS("F711"), print: "F119", text: STEWARD_DEFECTORS },
      { ...guild("F110", "Lesser Regent", "psionic", LESSER, 2), print: "F120" },
      { ...guild("F111", "Lesser Regent", "psionic", LESSER, 2), print: "F121" },
    ],
  },
  F2: { done: [], failed: RESOLUTION.F2.failed },
  F6: { done: [], failed: [UNION("Spacing Union", "F622"), UNION("Arms Union", "F623")] },
  F7: {
    done: [UPRISING("F717"), UPRISING("F718")],
    failed: [
      { ...DEFECTORS("F710"), print: "F715" },
      { ...DEFECTORS("F711"), print: "F716" },
    ],
  },
  F8: { done: [], failed: [base("Secret Order", "F826")] },
  F10: { done: [base("Prison Wardens", "F1007"), base("Prison Wardens", "F1008")], failed: [base("Prison Wardens", "F1007"), base("Prison Wardens", "F1008")] },
  F12: {
    done: [],
    failed: [
      {
        ...base("Call to Action", "F1206"),
        text: "**Crisis:** The player with the most resources takes the When Secured action.\n\n**When Secured:** Draw 1 action card from the bottom of the action discard pile. Discard Call to Action.",
      },
      base("Silver-Tongues", "F1207"),
    ],
  },
  F14: { done: [], failed: [{ ...LIAISONS[4], print: "F1405" }, EMPATHS("F1406"), EMPATHS("F1407")] },
  F16: { done: [], failed: [base("Skirmishers", "F1615"), base("Sworn Guardians", "F1616")] },
};
/** The Fate cards tagged Lore in the cards repo's `blightedreach.yml`. */
const FATE_LORE: ReadonlySet<string> = new Set([
  "F102",
  "F204",
  "F224",
  "F424",
  "F502",
  "F503",
  "F617",
  "F625",
  "F1004",
  "F1104",
  "F1202",
  "F1304",
  "F1313",
  "F1403",
  "F1502",
  "F1602",
  "F1612",
  "F1802",
  "F1902",
  "F2002",
  "F2003",
  "F2102",
  "F2202",
  "F2402",
  "CO09",
  "RA21",
]);
/** How many of `ids` are lore cards: the base game's and Leaders & Lore's (L01 to L28), and the Fate cards tagged Lore. */
export const lores = (ids: readonly string[]) => ids.filter((id) => id.startsWith("L") || FATE_LORE.has(id)).length;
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
    guild(
      "F513",
      "Librarians",
      "relic",
      "**Crisis:** The player holding this card must attach it to a card in the Court.\n \nAfter you **secure** a card, you may draw 1 lore card from the lore deck and attach it to the card that refilled the Court.",
    ),
    guild("F705", "Honor Guard", "weapon", "Your Weapon Guild cards cannot be stolen while you have any Weapons."),
    vox(
      "F713",
      "Command Chaos",
      "**Crisis:** Attach Imperial Officers here. Shuffle all Rogue Admirals from the Court discard pile into the Court deck.\n \n**When Secured:** Influence once. You may become a Regent. Shuffle this card into the Court deck.",
    ),
    guild("F802", "Faithful Disciples", "relic", "If you play a Faithful action card and **declare an ambition** you're winning, gain one more action pip."),
    guild("F227", "Freedom Fighters", "weapon", "**Incite Revolt (Battle):** In a system with a fresh Free city, destroy all damaged Rival and Imperial ships, ignoring the Imperial Truce Law. Don't take Trophies."),
    guild("F322", "Prospectors", "material", "You may **build** cities on ***any*** planets if you don't have the Monopoly matching that planet type. *(You don't need Loyal pieces there!)*"),
    ...["F323", "F324"].map((id) =>
      vox(
        id,
        "Extortion",
        "**Crisis:** For each resource type, the player with most of it, or the players tied for the most of it, must discard 1 resource of that type. Discard this card.\n \n**When Secured:** Steal 1 resource from a Rival. Discard this card.",
      ),
    ),
    vox(
      "F416",
      "Guild Fair",
      "**Crisis:** Players secure all Guild cards that they currently can. Bury this card.\n \n**When Secured:** Return all Rival agents from Guild cards in the Court. Secure all Guild cards that you currently can. Bury this card.",
    ),
    ...(
      [
        ["F417", "Material", "material", "Tycoon"],
        ["F418", "Fuel", "fuel", "Tycoon"],
        ["F419", "Weapons", "weapon", "Warlord"],
        ["F420", "Relic", "relic", "Keeper"],
        ["F421", "Psionic", "psionic", "Empath"],
      ] as const
    ).map(([id, name, suit, ambition]) => guild(id, `${name} Guildmasters`, suit, `When you **declare** the ${ambition} ambition, you may steal a ${name === "Weapons" ? "Weapon" : name} Guild card.`, 3)),
    vox(
      "F422",
      "Guilds Withdraw",
      "**Crisis:** If a `symbol:hex` or `symbol:arrow` was rolled, each player in turn order must bury 1 Guild card. Bury this card.\n \n**When Secured:** Each Rival must bury 1 Guild card. Bury this card.",
    ),
    ...["F517", "F518", "F519"].map((id) =>
      vox(
        id,
        "Golem Worship",
        "**Crisis:** In turn order, each player with any Golems must return 1 Loyal city to their player board. Bury this card.\n \n**When Secured:** Take any Golem and flip it to Awake. Discard this card.",
      ),
    ),
    ...["F620", "F621"].map((id) =>
      vox(
        id,
        "Terror Strike",
        "**Crisis:** Destroy all damaged pieces at planets matching any players' Outrage. Shuffle this into the Court deck.\n \n**When Secured:** Resolve the Crisis but do not destroy Loyal pieces.",
      ),
    ),
    vox(
      "F905",
      "Call to Pilgrimage",
      "**Crisis:** If `symbol:arrow` was rolled, each player in turn order must discard 1 Guild card.\n \n**When Secured:** Choose a suit of a Guild card you have. Clockwise from you, each Rival must discard all of their Guild cards of that suit. Shuffle Call to Pilgrimage into the Court deck.",
    ),
    base("Relic Fence", "F1904"),
    vox(
      "F2206",
      "Passage Storms",
      "**When Drawn:** The player with initiative attaches this to a card in the Court.\n \n**Crisis:** Hit each piece in the Twisted Passage. Place this under the top card of the Court deck.\n \n**When Secured:** Move any number of times from the Twisted Passage to ***any*** planets. This card remains in the Court.",
    ),
    guild(
      "F2103",
      "Spore Guides",
      "psionic",
      "**Seed (Build):** Roll the number die. For each Loyal agent you choose to return from the Court, change the roll by 1—“6” wraps to “1” and vice versa. In the rolled cluster, place 1 damaged Blight in a system with no Blight.",
    ),
    base("Farseers", "F2302"),
    guild(
      "F2403",
      "The Arbiter",
      "relic",
      "At the start of **scoring**, you may give resources to Rivals up to their number of empty resource slots, and give them any of your Trophies and Captives. Pieces Loyal to that Rival return to their supply.",
    ),
    ...["F1613", "F1614"].map((id) =>
      vox(
        id,
        "Feast Day",
        "***While this is in the Court,*** players cannot **harm** each other in Fiefs.\n \n**Crisis:** Scrap this card and agents on it.\n \n**When Secured:** You may replace 1 Rival city that has a Seat token with a Loyal city, keeping its Seat. Bury this card.",
      ),
    ),
    ...["F1505", "F1506"].map((id) =>
      guild(
        id,
        "Arms Interest",
        "weapon",
        "**Assemble (Build):** Gain 1 Weapon.\n \n**Prelude:** You may discard this to gain Weapons up to your number of empty resource slots. If the Weapon supply empties, steal the Weapon instead.",
        2,
      ),
    ),
    guild("F1305", "Blight Hunters", "weapon", "When attacking in **battle,** you can damage and destroy Blight by dealing only 1 hit *(instead of 2).*", 2),
    guild(
      "F1306",
      "Blight Reapers",
      "material",
      "**Harvest (Tax):** Destroy 1 damaged Blight from a system you control. Do not take it as a Trophy. Gain 1 resource of the planet in that system, or gain any 1 resource if it is a gate.",
      2,
    ),
    ...["F1307", "F1308", "F1309"].map((id) =>
      vox(
        id,
        "Blight Purge",
        "**Crisis:** Each player gains 2 Power per Blight Trophy they have. Bury this card.\n \n**When Secured:** Gain 2 Power per Blight Trophy you have. Return all Blight Trophies of Rivals to the supply. Discard this card.",
      ),
    ),
    vox(
      "F1310",
      "Blight Panic",
      "**Crisis** In turn order, each player must return 1 Loyal agent from the Court for each Blight at a Loyal building or Flagship. Bury this card.\n \n**When Secured:** Destroy all damaged Blight in a cluster with Loyal pieces, taking them as Trophies. Bury this card.",
    ),
    { ...CAMPAIGN_COURT.find((c) => c.id === "CC15")!, print: "F1311" },
    guild("F1205", "Pirate Smugglers", "weapon", "You may **tax** Rival cities with any Loyal ships, ignoring control, but you do not capture an agent if you do not control it.", 2),
    ...["F1209", "F1210"].map((id) =>
      vox(
        id,
        "Rumors Spread",
        "**Crisis:** In the rolled cluster, flip all Rumor tokens face up and return all agents on them. If this flipped any Rumors, discard this card.\n \n**When Secured:** You may place an agent on a Rumor token in a system with Loyal pieces. Discard this card.",
      ),
    ),
    vox(
      "F1111",
      "Planet-Eater Loose",
      "**Crisis:** Roll the event die again. If you roll the same symbol, place a Broken World token on the rolled planet. Resolve the Breaking Worlds card.\n \n**When Secured:** Roll 1 skirmish die per agent here. If you roll at least 3`symbol:hit`, gain 3 Power, draw the bottom card from the action discard pile, and bury this card. If not, this card and agents on it remain.",
    ),
    guild("F1006", "Mind Managers", "psionic", "**Manipulate (Influence):** Choose a Rival that you have a Captive of. Peek at their hand, take 1 card from it, then give any card from your hand."),
    ...["F1009", "F1010"].map((id) =>
      vox(id, "Against Hegemony", "***Scrap this if no Banners are on the map.***\n \n**Crisis:** Bury this card.\n \n**When Secured:** You may take any Banners you control as Trophies. Discard this card."),
    ),
    guild(
      "F1012",
      "Happy Hosts",
      "weapon",
      "**Pacify (Secure):** Capture all damaged ships you control except Loyal ones.\n \nWhen Captives are returned in **scoring**, you may keep 1 Captive per Banner that you control or is uncontrolled.",
    ),
    guild("F906", "Portal Seekers", "relic", "In **scoring**, you fulfill a grand ambition if you control the Portal token. *(Fulfilling three grand ambitions does not gain you more Power.)*", 2),
    ...["F909", "F910", "F911"].map((id) =>
      vox(
        id,
        "Seek the Portal",
        "**Crisis:** In turn order, each player must scrap 1 Loyal ship on the map.\n \n**When Secured:** If you control the Portal token, scrap any number of ***any*** ships in its system. Gain 2 Power per ship scrapped. Shuffle this card into the Court deck.",
      ),
    ),
    LIGHT("F816", "The Young Light", 3),
    LIGHT("F825", "The Prophet", 0),
    {
      id: "F1602",
      name: "Claims of Nobility",
      kind: "lore" as const,
      text: "**Crisis:** The player holding this card must take the Claim Fief action.\n \n**Claim Fief (Tax):** Attach this to a Court card. If you do, place a Seat token above a Loyal city you control in a cluster with no Seat.",
    },
    guild(
      "F1102",
      "Sycophants",
      "weapon",
      "When you **Provoke Outrage**, keep this card, and you may place 2 fresh ships at a planet of the Outrage type once per turn.\n \n**Prelude:** You may discard this to place 3 ships in a system you control.",
    ),
    guild(
      "F1203",
      "Pirate Fleet",
      "weapon",
      "When attacking in **battle**, you may collect raid dice even if there are no defending buildings or Flagships. If you do this, you can only steal resources, max 1 per damaged defending ship.",
    ),
    guild("F1302", "Spore Ships", "psionic", "When you take a **Catapult move,** Blight no longer ends it.\n \n**Spawn (Build):** Damage 1 fresh Blight you control to place 1 damaged Blight in the same system."),
    guild(
      "F1503",
      "Arsenal Keepers",
      "weapon",
      "When you take a Weapon, you may place it here instead. *(Even if you're taking for the Imperial Trust!)*\n \nWeapons on this card are frozen. Their raid cost is `symbol:key` `symbol:key` each.",
    ),
    ARMISTICE("F216"),
    ARMISTICE("F217"),
  ]
    .flatMap((c) => (c.id === "F1102" ? [c, { ...c, print: "F1702" }] : [c]))
    .map((c) => [c.print ?? c.id, c]),
);

/** The Flagship board's Upgrades, left to right: each one's text, and the side of the Flagship Upgrades card it's on. */
export const UPGRADE_CARDS = [
  { id: "AID10A", name: "Slipstream Drive", text: "Prelude: Once per turn, you may Catapult move either your Flagship alone or other ships from your Flagship." },
  { id: "AID10A", name: "Tractor Beam", text: "When your Flagship is defending in battle, the attacker cannot collect raid dice." },
  { id: "AID10A", name: "Control Array", text: "While your Flagship is in a gate, you may tax any cities in its cluster like they are Loyal. (Don't take Captives.)" },
  { id: "AID10B", name: "Defense Array", text: "When defending in battle, your Flagship can intercept, dealing 1 hit for each fresh starport on your Flagship board." },
  { id: "AID10B", name: "Ship Crane", text: "Your Flagship may build up to 2 ships per turn, not 1. (You still must build twice to build 2 ships.)" },
  { id: "AID10B", name: "Hull", text: "This has no special benefit. It may be hit like any other Upgrade." },
];

/** Every Court card the campaign adds, by id. */
export const CAMPAIGN_CARDS: ReadonlyMap<string, Court> = new Map(
  [
    COUNCIL,
    ...CAMPAIGN_COURT,
    ...LIAISONS,
    ...UNSTABLE,
    ...Object.values(REFUGEES),
    ...[RESOLUTION, RESOLUTION2].flatMap((r) => Object.values(r).flatMap((x) => [...x.done, ...x.failed])),
    ...Object.values(FATE_CARDS),
    ...Object.values(HALLS_CARDS),
  ].flatMap((c) => [[c.id, c] as const, [c.print ?? c.id, c] as const]),
);
/** Each printing of Sycophants. Both have id `F1102`. */
export const SYCOPHANTS = ["F1102", "F1702"];
/** A Banner among a player's Trophies. */
export const BANNER = 4;
