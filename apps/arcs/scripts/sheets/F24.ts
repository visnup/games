/** The Judge. */
import type { Campaign } from "../../src/campaign.ts";
import { AMBITIONS } from "../../src/cards.ts";
import type { Sheets } from "./links.ts";

/** `endChapter` runs twice when someone holds The Arbiter: before its gifts and after. Count only the pass that scores. */
const scoring = (g: Campaign) => g.arbitrated || !g.players.some((p) => g.has(p, "F2403"));
const declared = (g: Campaign) => AMBITIONS.filter((a) => g.markers.some((m) => m.box === a));

export default {
  "F24|3": [
    {
      name: "Balance the Reach: 1 each declared ambition tied for first",
      at: "thirdEnd",
      trigger: { task: "endChapter" },
      links: [
        { name: "scoring starts, after The Arbiter's gifts", holds: scoring },
        { name: "an ambition is declared", holds: (g) => declared(g).length > 0 },
        { name: "someone places in a declared ambition", holds: (g) => declared(g).some((a) => g.places(a).some(Boolean)) },
        { name: "a declared ambition is tied for first", holds: (g) => declared(g).some((a) => g.places(a).some(Boolean) && !g.places(a).includes(1)) },
      ],
      per: (g) => (scoring(g) ? declared(g).length : 0),
    },
  ],
} satisfies Sheets;
