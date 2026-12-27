import type { Court } from "./court.ts";
import type { Resource } from "./map.ts";
import { VAULTS_COURT } from "./vaults.ts";

const guild = (id: string, name: string, suit: Resource, text: string, keys = 0): Court => ({ id, name, kind: "guild", suit, keys, text });
const vox = (id: string, name: string, text: string): Court => ({ id, name, kind: "vox", text });

/** Beyond the Reach's new Fates, from Campaign Kit One (`rules/kit-one.md`). `start` holds the objective marker's starting space by Act. */
export const NEW_FATES: readonly { id: string; name: string; act: 1 | 2 | 3; start: Record<number, [number, number, number]> }[] = [{ id: "F28", name: "Boss", act: 2, start: { 2: [20, 20, 20] } }];

/** Their cards. The kit numbers the Boss's `F2`, which is the Founder's, so these ids are ours. The new Court deck prints some of them too, and those keep its ids. */
export const HALLS_CARDS: Record<string, Court> = Object.fromEntries(
  [
    guild("BO02", "Mob Captain", "weapon", "When a Rival wants to **secure** a card with your agents, you may Clash against them first. If they no longer have the most agents on the card, they don't secure the card."),
    vox(
      "BO05",
      "Violent Rhetoric",
      "**Crisis:** The player with initiative must declare Warlord or Tyrant.\n\n**When Secured:** Steal a Weapon card, take one from the discard pile, or search and take one from the Court deck. Shuffle this into the Court deck.\n\n**While in the Court:** Players may **declare Warlord or Tyrant** with any card number.",
    ),
  ].map((c) => [c.id, c]),
);
const vaults = (...ids: string[]) => ids.map((id) => VAULTS_COURT.find((c) => c.id === id)!);
/** The cards each Act II Resolution adds to the Court deck. */
export const HALLS_RESOLUTION2: Record<string, { done: readonly Court[]; failed: readonly Court[] }> = {
  F28: { done: [HALLS_CARDS.BO05, ...vaults("KC11", "KC13", "KC14")], failed: vaults("KC11", "KC13", "KC14") },
};
