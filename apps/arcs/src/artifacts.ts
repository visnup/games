import type { Ambition, Card } from "./cards.ts";
import type { Court } from "./court.ts";
import type { Leader } from "./leaders.ts";
import type { Resource } from "./map.ts";

/** An artifact held by `seat`. */
export type Artifact = {
  id: string;
  seat: number;
  /** Jade Box's. */
  resources: Resource[];
  /** The Monolith's, the first tucked first. */
  tucked: Court[];
  /** Ancient Prophecy's ambition, whether everyone has seen it, and whether it adds to the count being scored. */
  secret: Ambition | null;
  shown: boolean;
  adding: boolean;
  /** Whether Emperor's Writ or Herald's Trumpet was used this chapter, and the ambitions the Trumpet scored. */
  used: boolean;
  scored: Ambition[];
};

/** What a game with the new leaders and artifacts adds. */
export type Trove = {
  artifacts: Artifact[];
  /** Each seat's 2 leaders and artifact until everyone reveals, and the leader picked. */
  offers: { leaders: string[]; artifact: string; pick: string | null }[];
  /** The action cards left to gather in setup. */
  stack: Card[];
  /** Cards `by` has seen in `of`'s hand this chapter. */
  peeks: { by: number; of: number; cards: Card[] }[];
};

/** The base game's artifacts, from the print-and-play "Lost Vaults & Fated Leaders" (`rules/kit-three.md`). */
export const ARTIFACTS: readonly { id: string; name: string; text: string }[] = [
  {
    id: "KA01",
    name: "Jade Box",
    text: "When you **declare an ambition**, add a resource from the supply to Jade Box. These resources cannot be removed.\n\nWhen a player steals Jade Box, they scrap all but one resource on it.",
  },
  {
    id: "KA02",
    name: "Hegemon's Scepter",
    text: "When you **declare an ambition**, you may discard this to clear all your Outrage, then influence a number of times up to the Chapter.",
  },
  {
    id: "KA03",
    name: "Void Key",
    text: "When you **seize the initiative**, you may discard this to damage all ships. *(Even yours! Take Rival ships you destroy as Trophies.)*",
  },
  {
    id: "KA04",
    name: "The Monolith",
    text: "***When this card is stolen, scrap a random card tucked under it. Keep the rest tucked.***\n\nWhen you **declare an ambition**, reveal and tuck the bottom Guild card from the Court deck here, keeping its suit visible, or scrap this to take its tucked Guild cards.",
  },
  {
    id: "KA05",
    name: "Crystal Egg",
    text: "When a Rival **declares Keeper**, they use the lowest Available ambition marker.\n\nWhen you **declare an ambition**, you may discard this to gain or steal Relics up to the Chapter number.",
  },
  {
    id: "KA06",
    name: "Soul Waters",
    text: "When a Rival **declares Empath**, they use the lowest Available ambition marker.\n\nWhen you **declare an ambition**, you may discard this to gain or steal Psionic up to the Chapter number.",
  },
  {
    id: "KA07",
    name: "Emperor's Crown",
    text: "Keep the ambition marker of highest Power here. Only you can place it.\n\nWhen a player steals Emperor's Crown, discard it. If the ambition marker is on it, they may declare any ambition using it.",
  },
  {
    id: "KA08",
    name: "Emperor's Writ",
    text: "Once per game, when you **declare an ambition**, you may place the marker here—when **scoring**, undeclared ambitions score like they have the lowest-Power ambition marker, and they don't add city Power bonuses. Discard this card in **cleanup**.",
  },
  {
    id: "KA09",
    name: "Herald's Trumpet",
    text: "**Prelude:** Once per game, you may declare any ambition, then score all declared ambitions. Place scored ambition markers on here. You win immediately if you have the most Power and it is Chapter 4 or 5! Discard this in **cleanup**, returning markers on it to Available.",
  },
  {
    id: "KA10",
    name: "Ancient Prophecy",
    text: "Write down an ambition secretly. This secret ambition is stolen along with this card.\n\nWhen **scoring**, you may reveal the secret ambition to add the Chapter number to your value for it. *(So if you wrote Tyrant and it's Chapter 3, act like you have +3 Captives.)*",
  },
  {
    id: "KA11",
    name: "Glass Diadem",
    text: "When a Rival **declares Warlord or Tyrant**, they use the lowest Available marker.\n\nWhen you **declare an ambition**, you may discard this to return Trophies or Captives equal to the Chapter number from one Rival.",
  },
];

/** The same print-and-play's leaders who aren't Fated. */
export const VAULTS_LEADERS: readonly Leader[] = [
  {
    id: "LEAD17",
    name: "Imperator",
    text: "*Empire Builder*. After you **build** a city, tax all of your Loyal cities.\n \n*Expansionist*. Swap your cities on your board with your starports. Starports leave and return to your board exactly like cities. Cities cannot go in the building slots on your board.",
    place: [
      { ships: 3, building: "starport" },
      { ships: 3, building: "city" },
      { ships: 2, building: null },
    ],
    resources: ["material", "weapon"],
  },
  {
    id: "LEAD18",
    name: "Poet",
    text: "*Creative*. When you **Pivot**, if your card number is greater than the lead card's, you may use all of the action pips on your played card.\n \n*Pretentious*. When you **Copy**, you must discard a resource.",
    place: [
      { ships: 4, building: "city" },
      { ships: 2, building: null },
      { ships: 2, building: null },
    ],
    resources: ["psionic", "weapon"],
  },
  {
    id: "LEAD19",
    name: "Scavenger",
    text: "*Scrappy*. After attacking in **battle**, gain 1 Material or Fuel if you dealt or took any hits. *(Don't discard this if you provoked Outrage.)*\n \n*Messy*. You cannot **repair** by spending Construction pips. *(Only with Material or other ways.)*",
    place: [
      { ships: 3, building: "city" },
      { ships: 3, building: "starport" },
      { ships: 2, building: null },
    ],
    resources: ["material", "fuel"],
  },
  {
    id: "LEAD20",
    name: "Oracle",
    text: "*Prescient...* When you **declare an ambition**, you may choose a player and declare an action card suit or number. They must give you such a card, then you must give them any card.\n \n*...but Petulant*. If they don't have such a card, you instead must discard a resource, then you peek at their hand.",
    place: [
      { ships: 3, building: "city" },
      { ships: 3, building: "starport" },
      { ships: 2, building: null },
    ],
    resources: ["psionic", "material"],
  },
  {
    id: "LEAD21",
    name: "Brainbox",
    text: "*Efficient*. When you **Copy**, you may take a second action that is the same as the first. *(If you move, you may move again. If you spend the move to Smuggle using a Smuggler, you may Smuggle again. You cannot move and then Smuggle.)*\n \n*Rigid*. When you **Pivot**, you must discard a resource.",
    place: [
      { ships: 3, building: "city" },
      { ships: 3, building: "starport" },
      { ships: 2, building: null },
    ],
    resources: ["weapon", "material"],
  },
  {
    id: "LEAD22",
    name: "Schemer",
    text: "*Crafty*. When you **Copy** or **Pivot**, you may also reveal a card from your hand that you could have played to Surpass to seize the initiative.\n \n*Pompous*. When you **Surpass**, you must discard a resource.",
    place: [
      { ships: 3, building: "city" },
      { ships: 3, building: "starport" },
      { ships: 2, building: null },
    ],
    resources: ["relic", "material"],
  },
];
