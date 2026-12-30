import type { Resource } from "./map.ts";

/** Where a leader's starting pieces go: ships, and a building or none. */
export type Placement = { ships: number; building: "city" | "starport" | null };

/** A leader card: its powers, then its A, B and C starting pieces and its 2 starting resources. */
export type Leader = { id: string; name: string; text: string; place: [Placement, Placement, Placement]; resources: [Resource, Resource] };

/** A lore card. */
type Lore = { id: string; name: string; text: string };

const at = (ships: number, building: Placement["building"] = null): Placement => ({ ships, building });

/**
 * The base game's 8 leaders, from the cards repo's `arcsbasegame.yml`, then the Leaders & Lore
 * pack's 8, from its `leaders-lore.yml` with the errata. Starting pieces and resources come from
 * arcs-ttpg's `leader.json` and `leader-2.json`.
 */
export const LEADERS: readonly Leader[] = [
  {
    id: "LEAD01",
    name: "Elder",
    text: "*Beloved*. After defending in **battle**, you may influence if the attacker took any Trophies. Rivals cannot Ransack the Court when they **battle** you.\n \n*Just*. When you're **scoring** Tyrant, gain no Power for second place, and gain Power for second place if you get first place. *(Don't get bonus city Power.)*",
    place: [at(3, "city"), at(3, "starport"), at(2)],
    resources: ["relic", "material"],
  },
  {
    id: "LEAD02",
    name: "Mystic",
    text: "*Attuned*. When you Copy or Pivot in order to **tax**, you gain 1 Psionic along with the taxed resource.\n \n*Cryptic*. In **setup**, place agents on your Material and Fuel Outrage slots on your player board.",
    place: [at(3, "city"), at(3, "starport"), at(2)],
    resources: ["psionic", "relic"],
  },
  {
    id: "LEAD03",
    name: "Fuel-Drinker",
    text: "*Insatiable*. When you Copy or Pivot in order to **tax**, you gain 1 Fuel along with the taxed resource.\n \n*Lavish*. After **scoring**, you must discard all of your Fuel if the Tycoon ambition was scored.",
    place: [at(3, "city"), at(3, "starport"), at(2)],
    resources: ["fuel", "fuel"],
  },
  {
    id: "LEAD04",
    name: "Upstart",
    text: "*Ambitious*. When you **declare an ambition**, you may gain any resource. *(You must declare the ambition before taking any actions, including Prelude actions from resources.)*\n \n*Callow*. You can only **tax** Loyal cities if you control them.",
    place: [at(4, "city"), at(3, "starport"), at(2)],
    resources: ["psionic", "material"],
  },
  {
    id: "LEAD05",
    name: "Rebel",
    text: "*Committed*. In **battle**, you collect 2 extra dice.\n \n*Disorganized*. You cannot **move** more than 2 ships at a time.",
    place: [at(4, "starport"), at(4), at(2)],
    resources: ["material", "weapon"],
  },
  {
    id: "LEAD06",
    name: "Warrior",
    text: "*Tactical*. When you Copy or Pivot to **battle**, you may move before or after you battle. *(You may do this even if you spent a Weapon to let you battle.)*\n \n*Violent*. When you're **scoring** Empath, gain no Power for second place, and gain Power for second place if you get first place. *(Don't get bonus city Power.)*",
    place: [at(3, "city"), at(3, "starport"), at(2)],
    resources: ["weapon", "material"],
  },
  {
    id: "LEAD07",
    name: "Feastbringer",
    text: "*Charismatic*. When you Copy or Pivot in order to **secure** a card, you may influence before or after you secure.\n \n*Generous*. To **declare an ambition**, you must give 1 Guild card to your Rival with the least Power.",
    place: [at(3, "city"), at(3, "city"), at(3)],
    resources: ["relic", "material"],
  },
  {
    id: "LEAD08",
    name: "Demagogue",
    text: "*Bold*. When you **declare an ambition**, you may influence any number of cards in the Court once.\n \n*Paranoid*. You cannot **secure** Guild cards with only 1 Loyal agent on them. *(You can secure Vox cards as normal.)* Ignore this if you Ransack the Court.",
    place: [at(3, "city"), at(3, "starport"), at(2)],
    resources: ["psionic", "weapon"],
  },
  {
    id: "LEAD09",
    name: "Archivist",
    text: "*Learned*. After **setup**, gain 2 extra lore cards—draw 5 lore, keep 2, and scrap the other 3 *(returning them to the box).*\n \n*Academic*. When you're **scoring** Tycoon, gain no Power for second place, and gain Power for second place if you get first place. *(Don't get bonus city Power.)*",
    place: [at(3, "city"), at(3, "city"), at(2)],
    resources: ["relic", "relic"],
  },
  {
    id: "LEAD10",
    name: "Overseer",
    text: "*Ruthless*. Once per turn, when you **tax** any city or **build** a ship at a starport, you may hit the building to take that action again with it. If you destroy a Loyal city, you Provoke Outrage. *(If you destroy a Rival city, Provoke Outrage and Ransack the Court.)*\n \n*Hated*. In **setup**, scrap 2 Loyal ships and 3 Loyal agents. *(Return them to the box.)*",
    place: [at(3, "city"), at(3, "starport"), at(2)],
    resources: ["fuel", "material"],
  },
  {
    id: "LEAD11",
    name: "Corsair",
    text: "*Tricky*. When attacking in **battle**, you may reroll raid dice up to the number of different resources you have.\n \n*Wary*. When attacking in **battle**, you cannot collect more assault dice than skirmish dice.",
    place: [at(4, "starport"), at(3), at(2)],
    resources: ["fuel", "weapon"],
  },
  {
    id: "LEAD12",
    name: "Noble",
    text: "*Connected*. When you **declare an ambition** that's not declared, draw and secure the top card of the Court deck. *(You can't use its Prelude action now.)*\n \n*Influential*. When you Copy or Pivot to **influence**, you may influence twice.\n \n*Proud*. When **scoring**, you only gain Power if you get first place *(not tied).*",
    place: [at(3, "city"), at(3, "starport"), at(2)],
    resources: ["psionic", "psionic"],
  },
  {
    id: "LEAD13",
    name: "Anarchist",
    text: "*Decentralized*. In **setup**, scrap your 2 leftmost cities from your player board.\n \n*Inspiring*. In systems with Loyal ships, you may **tax** Rival cities ignoring control, and you may tax empty building slots like Loyal cities.\n \n*Principled*. You cannot **tax** Loyal cities.\n \n*Remember, if you have no buildings on the map, Rivals can raid your ships!*",
    place: [at(4), at(3), at(2)],
    resources: ["relic", "weapon"],
  },
  {
    id: "LEAD14",
    name: "Shaper",
    text: "*Mythic*. After you **tax** a city, you may place 1 resource you have over the planet's resource icon. From now on, its planet type is the placed resource, and its planet type cannot be changed again with *Mythic*.\n \n*Ancient*. You cannot Catapult **move** from starports, but you can Catapult **move** from gates.",
    place: [at(3, "city"), at(3), at(3)],
    resources: ["relic", "material"],
  },
  {
    id: "LEAD15",
    name: "Agitator",
    text: "*Firebrand*. When you Copy or Pivot in order to **tax**, you gain 1 Weapon along with the taxed resource.\n \n*Irregular*. If a Rival attacks you in **battle** and is intercepted, they ***do not*** take hits from fresh defending ships. Instead, they take 1 hit per Weapon icon you have from cards and resources, then you discard 1 Weapon resource you have.",
    place: [at(3, "city"), at(4, "starport"), at(2)],
    resources: ["fuel", "material"],
  },
  {
    id: "LEAD16",
    name: "Quartermaster",
    text: "*Resilient*. After any **battle** with you, repair 1 Loyal ship in the battle system per starport on the map you control. *(Even Rival ones!)*\n \n*Greedy*. In **setup**, place an agent on your Material Outrage slot.",
    place: [at(4, "starport"), at(3), at(2)],
    resources: ["fuel", "weapon"],
  },
];

/** The base game's 14 lore cards, then the Leaders & Lore pack's 14, from the same files. */
export const LORE: readonly Lore[] = [
  { id: "L01", name: "Tool-Priests", text: "**Summon (Build):** Once per turn, build 1 ship at ***any*** city you control.\n \n*Yes, even Rival cities you control!*" },
  {
    id: "L02",
    name: "Galactic Rifles",
    text: "**Fire Rifles (Battle):** Like in a battle, choose a system and collect **skirmish** dice for fresh Loyal ships there, choose a defender in an adjacent system, roll the collected dice, and deal 1 hit to the defender per hit rolled.\n \n*(Hit ships before buildings.)*",
  },
  {
    id: "L03",
    name: "Sprinter Drives",
    text: "When you **move** fresh Loyal ships, you may move any of them one more time. *(Damaged ships can move with them once, but won't move one more time. Resolve this after all Catapult moves.)*",
  },
  { id: "L04", name: "Mirror Plating", text: "When you defend in **battle**, add 1 intercept to the attacker's roll if they rolled any number of assault dice." },
  { id: "L05", name: "Hidden Harbors", text: "You always **build** ships fresh.\n \nWhen defending in **battle**, the attacker cannot collect raid dice if you have a fresh defending starport." },
  { id: "L06", name: "Signal Breaker", text: "When attacking in **battle**, if all attacking ships are fresh at the start of the battle, you ignore 1 intercept you roll." },
  { id: "L07", name: "Repair Drones", text: "After you **battle** as the attacker, repair 1 Loyal attacking ship." },
  { id: "L08", name: "Gate Ports", text: "You may **build** starports on gates, max 1 per gate.\n \nWhen Rival ships take a **move** into a gate you control with a fresh Loyal starport, capture 1 agent of that Rival." },
  { id: "L09", name: "Cloud Cities", text: "You may **build** cities on planets outside their building slots, max 1 per planet.\n \nThis costs 1 resource of the planet type." },
  { id: "L10", name: "Living Structures", text: "**Nurture (Build):** Tax a Loyal city.\n \n**Prune (Repair):** Replace a Loyal starport **in a slot** with a Loyal city or vice versa." },
  {
    id: "L11",
    name: "Gate Stations",
    text: "You may **build** cities on gates, max 1 per gate.\n \nA gate city's type matches all cities in its cluster. *(Players may tax it for 1 resource of any of those cities. If it is destroyed, Provoke Outrage of all those city types.)*",
  },
  { id: "L12", name: "Railgun Arrays", text: "When defending in **battle**, before the attacker collects dice, they must take 1 hit if any Loyal defending ships are fresh." },
  { id: "L13", name: "Ancient Holdings", text: "This card has one resource slot with a raid cost of 4 keys.\n \n*(You can hold one resource here. It adds to your ambitions. You can spend it.)*" },
  { id: "L14", name: "Seeker Torpedoes", text: "When attacking in **battle**, after rolling dice, you may reroll up to 1 assault die for each fresh Loyal attacking ship." },
  { id: "L15", name: "Predictive Sensors", text: "When defending in **battle**, before the attacker collects dice, you may move any number of fresh Loyal ships from systems adjacent to the battle system into it." },
  {
    id: "L16",
    name: "Force Beams",
    text: "**Guide (Move):** Move any number of ***any*** ships *(even if not Loyal)* from a system with a fresh Loyal starport to an adjacent system, or vice versa, ignoring **move** modifiers in play areas.",
  },
  { id: "L17", name: "Raider Exosuits", text: "When attacking in **battle**, if there are no defending buildings, you may collect up to 1 raid die. *(This is not an extra die. Follow the limit of 1 die per ship.)*" },
  {
    id: "L18",
    name: "Survival Overrides",
    text: "**Martyr (Move):** Destroy 1 fresh Loyal ship on the map to destroy 1 ship that is not Loyal in its system, taking it as a Trophy. *(Your Loyal ship does not become a Trophy.)*",
  },
  {
    id: "L19",
    name: "Empath's Vision",
    text: "***While Empath is declared***, if you roll ***any*** dice *(even outside battle)*, you may reroll any number of them once.\n \n**Prelude:** You may discard this to clear your Psionic Outrage.",
  },
  {
    id: "L20",
    name: "Empath's Bond",
    text: "***While Empath is declared***, you may **tax** ***any*** cities, and **build** ships and Catapult **move** with ***any*** starports, like they are Loyal. *(Don't take Captives. Build ships damaged in systems controlled by anyone else.)*",
  },
  {
    id: "L21",
    name: "Keeper's Trust",
    text: "***While Keeper is declared***, Rivals cannot steal resources from you that are the same as resources they have already.\n \n**Prelude:** You may discard this to clear your Relic Outrage.",
  },
  {
    id: "L22",
    name: "Keeper's Solidarity",
    text: "***While Keeper is declared***, Rivals cannot steal Guild cards from you while you have any resources of the same type. *(If you have both Relics and Sworn Guardians, neither can be stolen!)*",
  },
  { id: "L23", name: "Warlord's Cruelty", text: "***While Warlord is declared***, you may **tax** cities that you already taxed this turn.\n \n**Prelude:** You may discard this to clear your Weapon Outrage." },
  { id: "L24", name: "Warlord's Terror", text: "***While Warlord is declared***, you may spend Trophies in your Prelude, returning them, to influence once for each." },
  {
    id: "L25",
    name: "Tyrant's Ego",
    text: "***While Tyrant is declared***, you may spend Captives in your Prelude, returning them, to secure once for each.\n \n**Prelude:** You may discard this to clear your Weapon Outrage.",
  },
  {
    id: "L26",
    name: "Tyrant's Authority",
    text: "**Annex (Build):** ***While Tyrant is declared***, replace ***any*** city or starport you control with a Loyal city or starport, respectively. *(Cities return to player boards.)*",
  },
  {
    id: "L27",
    name: "Tycoon's Ambition",
    text: "**Prelude:** ***While Tycoon is declared***, before taking any other actions, you may discard all of your Material and Fuel to declare exactly 1 undeclared ambition. Do not place the zero marker. *(You may do this just after declaring Tycoon.)*",
  },
  {
    id: "L28",
    name: "Tycoon's Charm",
    text: "**Prelude:** ***While Tycoon is declared***, you may discard any number of Material and Fuel to gain 1 resource for each.\n \n**Prelude:** You may discard this to clear your Material and Fuel Outrage.",
  },
];
