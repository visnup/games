import type { Court } from "./court.ts";
import type { Resource } from "./map.ts";
import { VAULTS_COURT } from "./vaults.ts";

const guild = (id: string, name: string, suit: Resource, text: string, keys = 0): Court => ({ id, name, kind: "guild", suit, keys, text });
const vox = (id: string, name: string, text: string): Court => ({ id, name, kind: "vox", text });

/** Beyond the Reach's new Fates, from Campaign Kit One (`rules/kit-one.md`). `start` holds the objective marker's starting space by Act. */
export const NEW_FATES: readonly { id: string; name: string; act: 1 | 2 | 3; start: Record<number, [number, number, number]> }[] = [
  { id: "F28", name: "Boss", act: 2, start: { 2: [20, 20, 20] } },
  { id: "F29", name: "Spymaster", act: 2, start: { 2: [18, 18, 18] } },
];

/** Their cards. The kit numbers the Boss's `F2`, which is the Founder's, so these ids are ours. The new Court deck prints some of them too, and those keep its ids. */
export const HALLS_CARDS: Record<string, Court> = Object.fromEntries(
  [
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
  ].map((c) => [c.id, c]),
);
HALLS_CARDS.SP06 = { ...HALLS_CARDS.SP05, id: "SP06" };
const vaults = (...ids: string[]) => ids.map((id) => VAULTS_COURT.find((c) => c.id === id)!);
/** The cards each Act II Resolution adds to the Court deck. */
export const HALLS_RESOLUTION2: Record<string, { done: readonly Court[]; failed: readonly Court[] }> = {
  F28: { done: [HALLS_CARDS.BO05, ...vaults("KC11", "KC13", "KC14")], failed: vaults("KC11", "KC13", "KC14") },
  F29: { done: ["SP05", "SP06", "SP07", "SP08"].map((id) => HALLS_CARDS[id]), failed: [HALLS_CARDS.SP07, HALLS_CARDS.SP08] },
};
