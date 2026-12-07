import type { Resource } from "./map.ts";

/** Where a leader's starting pieces go: ships, and a building or none. */
export type Placement = { ships: number; building: "city" | "starport" | null };

/** A leader card: its powers, then its A, B and C starting pieces and its 2 starting resources. */
export type Leader = { id: string; name: string; text: string; place: [Placement, Placement, Placement]; resources: [Resource, Resource] };

/** A lore card. */
export type Lore = { id: string; name: string; text: string };

const at = (ships: number, building: Placement["building"] = null): Placement => ({ ships, building });

/**
 * The base game's 8 leaders, from the cards repo's `arcsbasegame.yml`. Starting pieces and
 * resources come from arcs-ttpg's `leader.json`.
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
];

/** The base game's 14 lore cards, from the cards repo's `arcsbasegame.yml`. */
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
  { id: "L10", name: "Living Structures", text: "**Nurture (Build):** Tax a Loyal city.\n \n**Prune (Repair):** Replace a Loyal starport with a Loyal city or vice versa." },
  {
    id: "L11",
    name: "Gate Stations",
    text: "You may **build** cities on gates, max 1 per gate.\n \nA gate city's type matches all cities in its cluster. *(Players may tax it for 1 resource of any of those cities. If it is destroyed, Provoke Outrage of all those city types.)*",
  },
  { id: "L12", name: "Railgun Arrays", text: "When defending in **battle**, before the attacker collects dice, they must take 1 hit if any Loyal defending ships are fresh." },
  { id: "L13", name: "Ancient Holdings", text: "This card has one resource slot with a raid cost of 4 keys.\n \n*(You can hold one resource here. It adds to your ambitions. You can spend it.)*" },
  { id: "L14", name: "Seeker Torpedoes", text: "When attacking in **battle**, after rolling dice, you may reroll up to 1 assault die for each fresh Loyal attacking ship." },
];
