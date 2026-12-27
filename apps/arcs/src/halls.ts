import type { Court } from "./court.ts";
import type { Ambition } from "./cards.ts";
import type { Resource } from "./map.ts";
import { VAULTS_COURT } from "./vaults.ts";

const guild = (id: string, name: string, suit: Resource, text: string, keys = 0): Court => ({ id, name, kind: "guild", suit, keys, text });
const vox = (id: string, name: string, text: string): Court => ({ id, name, kind: "vox", text });

const must = (a: string, n: number) => `\n\nWhen you have initiative, you must **declare ${a}** if able *(or another "${n}" ambition)*, ignoring your card number.`;

/** Beyond the Reach's new Fates, from Campaign Kit One (`rules/kit-one.md`). `start` holds the objective marker's starting space by Act. */
export const NEW_FATES: readonly { id: string; name: string; act: 1 | 2 | 3; start: Record<number, [number, number, number]> }[] = [
  { id: "F25", name: "Councilor", act: 1, start: { 1: [16, 18, 20], 2: [20, 20, 20] } },
  { id: "F26", name: "Radical", act: 1, start: { 1: [22, 20, 18], 2: [25, 25, 25] } },
  { id: "F27", name: "Socialite", act: 2, start: { 2: [12, 12, 12] } },
  { id: "F28", name: "Boss", act: 2, start: { 2: [20, 20, 20] } },
  { id: "F29", name: "Spymaster", act: 2, start: { 2: [18, 18, 18] } },
  { id: "F30", name: "Machine", act: 3, start: { 3: [30, 30, 30] } },
  { id: "F31", name: "Herald", act: 3, start: { 3: [14, 14, 14] } },
];

/** Their cards. The kit numbers the Boss's `F2`, which is the Founder's, so these ids are ours. The new Court deck prints some of them too, and those keep its ids. */
export const HALLS_CARDS: Record<string, Court> = Object.fromEntries(
  [
    guild(
      "CO03",
      "Council Inquisitor",
      "relic",
      "**Crisis:** Take 1 Favor from a Regent's supply.\n\n**Administer (Summit):** Once per Summit, steal a resource from the Imperial Trust, ignoring frozen, with a Rival Regent's consent.",
    ),
    guild(
      "RA03",
      "Freedom Fighters",
      "material",
      "**Arm (Repair):** Repair a Cadre.\n\n**Strike (Battle):** Battle with a ***fresh*** Cadre, rolling 1 skirmish die plus 1 per icon you have matching its planet. Take Trophies for this battle. *(Ignore the Truce Law.)*",
    ),
    vox(
      "RA05",
      "Free States Revolt",
      "**Crisis:** The player with Solidarity chooses a Regent city to replace with a Free city, or damages each Imperial ship at a Free piece. Tuck this card.\n\n**When Secured:** You may replace ***any*** city you control with a Free city to gain any number of matching resources. Tuck this card.",
    ),
    vox(
      "RA07",
      "Tax Riots",
      "**Crisis:** Damage each city at a Cadre, except Solidarity's holder.\n\n**When Secured:** Tax all Loyal cities. *(Don't take Captives.)* Bury this card.\n\n**While in the Court:** Tyrant **scores** negative Power for its ambition markers. To **tax** a Loyal city, you must place a Loyal agent in your own Captives.",
    ),
    vox(
      "RA08",
      "Starport Strikes",
      "**Crisis:** Damage each starport at a Cadre, except Solidarity's holder.\n\n**When Secured:** Repair all Loyal ships at Loyal starports. Damage all fresh Rival ships at their own starports. Bury this card.\n\n**While in the Court:** Starports always **build** damaged ships.",
    ),
    guild(
      "RA12",
      "Council Sympathizer",
      "psionic",
      "***You may spend Psionic on this card.***\n\nAfter War or Escalation Policy is enforced, gain 1 Psionic onto this card.\n\nAfter Peace Policy is enforced, return 1 Psionic from here to the supply.",
    ),
    vox(
      "RA20",
      "Freestate Congress",
      "**Crisis:** For each Free city with a Cadre, the Radical places a matching resource from Growing Discontent on an ambition box. *(See Freestate Ambitions.)* Tuck this card.\n\n**When Secured:** You resolve the Crisis *(not the Radical)* and may gain any of these resources instead of placing them.",
    ),
    guild(
      "SO02",
      "Dance Caller",
      "psionic",
      "When you **pass the initiative**, you may give the initiative marker to ***any*** Rival with at least one action card.\n\nWhen they play a card, place the zero marker on it. *(They can still choose to declare or not. If they also pass the initiative, ignore this.)*",
    ),
    vox(
      "SO06",
      "An Invitation",
      "**When Secured:** Declare an action card you don't have that isn't tucked in the Grand Ball. If a Rival holds it, they must give it to you and draw the bottom action card from the discard pile. Otherwise, you draw the bottom action card from the discard pile.",
    ),
    guild("SO07", "Nectar Dealer", "fuel", "When you **play a Mobilization or Administration card**, you may swap 1 Fuel for any resource, or any resource for 1 Fuel.", 3),
    guild("BO02", "Mob Captain", "weapon", "When a Rival wants to **secure** a card with your agents, you may Clash against them first. If they no longer have the most agents on the card, they don't secure the card."),
    vox(
      "BO05",
      "Violent Rhetoric",
      "**Crisis:** The player with initiative must declare Warlord or Tyrant.\n\n**When Secured:** Steal a Weapon card, take one from the discard pile, or search and take one from the Court deck. Shuffle this into the Court deck.\n\n**While in the Court:** Players may **declare Warlord or Tyrant** with any card number.",
    ),
    vox(
      "SP05",
      "Secret War",
      "**Crisis:** Instead of stealing cards, all Spies are exposed. Bury this card.\n\n**When Secured:** You seize the initiative. Bury this card.\n\n**While in the Court:** Players may infiltrate without spending a resource.",
    ),
    guild("SP07", "Whisperers", "psionic", "***Bury this if you declare Tyrant.***\n\n**Whisper (Secure):** Choose a Rival who has any of your agents in their Captives. Capture an agent from their supply.", 2),
    guild("SP08", "Finder", "relic", "When you **declare an ambition**, you may draw and secure the bottommost Guild card of the Court deck. If it's the same suit as a Guild card you already have, bury Finder.", 2),
    guild("SP11", "Info Dealer", "weapon", "If you call a **Summit**, you may spend Loyal spies on Rival cards like Favors of that Rival."),
    guild("HE08", "The Builder", "material", `When taken, gain 1 Material.${must("Tycoon", 2)}`),
    guild("HE09", "The Explorer", "fuel", `When taken, gain 1 Fuel.${must("Tycoon", 2)}`),
    guild("HE10", "The Monarch", "weapon", `When taken, you may influence each card in the Court (not fewer).${must("Tyrant", 3)}`),
    guild("HE11", "The Warrior", "weapon", `When taken, you may build a ship at each Loyal starport (not fewer).${must("Warlord", 4)}`),
    guild("HE12", "The Priest", "relic", `When taken, gain 1 Relic.${must("Keeper", 5)}`),
    guild("HE13", "The Ancestor", "psionic", `When taken, gain 1 Psionic.${must("Empath", 6)}`),
  ].map((c) => [c.id, c]),
);
HALLS_CARDS.SP06 = { ...HALLS_CARDS.SP05, id: "SP06" };
const vaults = (...ids: string[]) => ids.map((id) => VAULTS_COURT.find((c) => c.id === id)!);
/** The cards each Act I Resolution adds to the Court deck. */
export const HALLS_RESOLUTION: Record<string, { done: readonly Court[]; failed: readonly Court[] }> = {
  F25: { done: vaults("KC17", "KC25"), failed: vaults("KC17", "KC25") },
  F26: { done: vaults("KC01", "KC06"), failed: vaults("KC01", "KC06") },
};
/** The cards each Act II Resolution adds to the Court deck. */
export const HALLS_RESOLUTION2: Record<string, { done: readonly Court[]; failed: readonly Court[] }> = {
  F25: { done: [HALLS_CARDS.SP07, ...vaults("KC23")], failed: [HALLS_CARDS.SP07, ...vaults("KC23")] },
  F26: { done: vaults("KC04", "KC10"), failed: vaults("KC04", "KC10") },
  F27: { done: [HALLS_CARDS.SO06, HALLS_CARDS.SO07, ...vaults("KC24")], failed: [HALLS_CARDS.SO06, ...vaults("KC17", "KC25")] },
  F28: { done: [HALLS_CARDS.BO05, ...vaults("KC11", "KC13", "KC14")], failed: vaults("KC11", "KC13", "KC14") },
  F29: { done: ["SP05", "SP06", "SP07", "SP08"].map((id) => HALLS_CARDS[id]), failed: [HALLS_CARDS.SP07, HALLS_CARDS.SP08] },
};
/** The ambition each of the Herald's Guild cards lists, and the Herald's edicts. */
export const HERALDS: Record<string, Ambition> = { HE08: "tycoon", HE09: "tycoon", HE10: "tyrant", HE11: "warlord", HE12: "keeper", HE13: "empath" };
export const HERALD_EDICTS = ["HE02", "HE03", "HE04", "HE05", "HE06"];
