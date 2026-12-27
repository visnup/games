import type { Resource } from "./map.ts";

/** A Reach Politics card: the suit of the other Court deck it mixes in, or its Vox, and its rule. The cards have no ids, so these are ours. */
export type Politics = { id: string; name: string; adds: Resource | "vox"; text: string };

/** Reach Politics, from the print-and-play Lost Vaults & Fated Leaders (Kit Three). */
export const POLITICS: readonly Politics[] = [
  {
    id: "chaotic",
    name: "Chaotic Politics",
    adds: "vox",
    text: "In **setup**, scrap 6 random cards from the Court deck facedown, then shuffle in the 6 Vox cards from the other Court deck.\n\n***This game, the Court has one fewer card.***\n\nAfter a player **secures** a Vox card, bury all other cards in the Court and refill them too, leaving agents on the new cards.\n\nIn **cleanup**, place all Court cards with no agents back in the Court deck, shuffle the Court deck, and refill the Court.",
  },
  {
    id: "corrupt",
    name: "Corrupt Politics",
    adds: "relic",
    text: "In **setup**, scrap 5 random cards from the Court deck facedown, then shuffle in the 5 Relic cards from the other Court deck.\n\nScrap one resource of each type.\n\nIf a player starts with a resource but cannot gain it, they may gain any other resource. *(Resolve this in turn order.)*\n\nThis game, you may spend a resource in **Prelude** to secure a Guild card of matching suit. *(Even if Outraged!)*",
  },
  {
    id: "cordial",
    name: "Cordial Politics",
    adds: "psionic",
    text: "In **setup**, scrap 5 random cards from the Court deck facedown, then shuffle in the 5 Psionic cards from the other Court deck.\n\nThis game, when you **secure** a Guild card with Rival agents, that Rival may give you a matching resource to prevent you from taking their agents as Captives, leaving the agents on the card that refills the Court. *(If multiple Rivals are on it, you choose the order they resolve this.)*",
  },
  {
    id: "bloody",
    name: "Bloody Politics",
    adds: "weapon",
    text: "In **setup**, scrap 5 random cards from the Court deck facedown, then shuffle in the 5 Weapon cards from the other Court deck.\n\nAlso, each player scraps 4 agents.\n\nThis game, when a player takes an agent as a Captive, they may take it as a Trophy instead.",
  },
  {
    id: "pragmatic",
    name: "Pragmatic Politics",
    adds: "material",
    text: "In **setup**, scrap 5 random cards from the Court deck facedown, then shuffle in the 5 Material cards from the other Court deck.\n\nThis game, reveal the top card of the Court deck. *(This card is still in the deck.)*\n\nWhen a player would **secure** a card, they may instead secure the top card of the Court deck or a different card with no agents. If they do, they return Loyal agents, leaving Rival agents on the card.",
  },
  {
    id: "conniving",
    name: "Conniving Politics",
    adds: "fuel",
    text: "In **setup**, scrap 5 random cards from the Court deck facedown, then shuffle in the 5 Fuel cards from the other Court deck.\n\nThis game, players may Shift.\n\n**Shift (Move):** Take all Loyal agents from a Court card and influence with them on an adjacent Court card.",
  },
];
