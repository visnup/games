/** A Reach Feature card and its rule. The cards have no ids, so these are ours. */
export type Feature = { id: string; name: string; text: string };

/** Reach Features, from the print-and-play Lost Vaults & Fated Leaders (Kit Three). */
export const FEATURES: readonly Feature[] = [
  {
    id: "current",
    name: "The Current",
    text: "In **setup**, place the Current on a random side in the central map area.\n\nIn **cleanup**, move all damaged ships at planets to their adjacent gates, then move all ships in gates by one gate in the direction shown on the Current.",
  },
  {
    id: "storm",
    name: "Psionic Storm",
    text: "In **setup**, place the Psionic Storm on a random gate.\n\nPlayers with ships in the Storm can **tax** Psionic, once per turn.\n\nIn **cleanup**, roll the number die—if you roll greater than the number of Psionic in the supply, hit all ships in its cluster. Then, move the Storm one gate clockwise, and players discard all of their Psionic.",
  },
  {
    id: "vaults",
    name: "Lost Vaults",
    text: "In **setup**, place a fresh Vault city in one building slot of each planet with no players. Deal out that many random artifacts in a face-up row.\n\nPlayers can **tax** Vaults they control.\n\nIn **battle**, Vaults can be the defender and add to a player's defending pieces.\n\n**Unearth (Build):** Damage a fresh Vault you control to shuffle the artifact row, take a random one, and return the rest to the row, then roll a skirmish die—on a hit, destroy the Vault *(provoking Outrage)*.",
  },
  {
    id: "void",
    name: "The Void",
    text: "In **setup**, place a Void on a random planet with no players. Set aside the other four.\n\nPlanets covered with Void markers now form a single gate called the **Void**.\n\nThe Void's controller may **tax** it for any resource, once per turn.\n\nShips destroyed in the Void go here *(not Trophies)*.\n\nIn **cleanup**, roll the number die. Place the rolled number of fresh ships of each player from here into the Void. Then, place a Void marker to cover the closest planet to the Void—clockwise on an even roll and counterclockwise on an odd roll. Destroy all buildings on the covered planet.",
  },
];
