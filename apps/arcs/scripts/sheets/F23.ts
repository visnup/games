/** The Conspirator. */
import type { Campaign } from "../../src/campaign.ts";
import type { Sheets } from "./links.ts";

/** Whether a Conspiracy would be revealed at this scoring, and whether it shows a player in or tied for first. */
const reveal = (g: Campaign, x: Campaign["plots"][number]) => {
  const scored = g.markers.some((m) => m.box === x.box);
  const place = scored ? g.places(x.box) : [];
  return { scored, right: x.of < g.n && (place[x.of] === 1 || (!place.includes(1) && place[x.of] === 2)) };
};

export default {
  "F23|3": [
    {
      name: "Control the Proceedings: 1 each unrevealed or right Conspiracy, less 1 each wrong one",
      at: "endChapter",
      trigger: { task: "endChapter" },
      links: [
        { name: "has a Conspiracy on an ambition box", holds: (g) => g.plots.length > 0 },
        { name: "has a Conspiracy unrevealed or right", holds: (g) => g.plots.some((x) => !reveal(g, x).scored || reveal(g, x).right) },
        { name: "no Conspiracy is revealed wrong", holds: (g) => g.plots.every((x) => !reveal(g, x).scored || reveal(g, x).right) },
      ],
      per: (g) => g.plots.length,
    },
    {
      name: "Foiling Conspiracies: 1 a Rival's wrong guess",
      at: "apply",
      via: ["foil"],
      trigger: { turn: true },
      links: [{ name: "has a Conspiracy on an ambition box", holds: (g) => g.plots.length > 0 }],
      per: () => 1,
    },
  ],
} satisfies Sheets;
