/** The Gate Wraith. */
import type { Campaign } from "../../src/campaign.ts";
import { TWISTED } from "../../src/campaign.ts";
import type { Link, Sheets } from "./links.ts";

const declared = (g: Campaign) => new Set(g.markers.flatMap((m) => (m.box ? [m.box] : []))).size;
const passage: Link = { name: "has a Passage on the map", holds: (g) => g.passages.length > 0 };
/** Breaks open gates with no Loyal building until 3 carry a Passage, as Catapults from their planets would. */
const passages: Link = {
  name: "has 3 or more Passages on the map",
  holds: (g) => g.passages.length >= 3,
  grant: (g) => {
    for (let c = 0; c < 6 && g.passages.length < 3; c++) if (!g.blocked[4 * c] && !g.buildings[4 * c].some(Boolean)) g.breach(4 * c);
  },
};

export default {
  "F22|3": [
    {
      name: "Collapse the Gates: 1 a Passage, each ambition won",
      at: "won",
      trigger: { task: "endChapter" },
      links: [passage, { name: "an ambition is declared", holds: (g) => declared(g) > 0 }, { name: "is winning a declared ambition alone", holds: (g, seat) => g.winning(seat) }, passages],
      per: (g) => g.passages.length * declared(g),
    },
    {
      name: "Control the Twisted Passage: 1 a Passage, before scoring",
      at: "endChapter",
      trigger: { task: "endChapter" },
      links: [
        passage,
        {
          name: "has ships in or beside the Twisted Passage",
          holds: (g, seat) => [TWISTED, ...g.adj.flatMap((a, s) => (a.includes(TWISTED) ? [s] : []))].some((s) => g.fresh[s][seat] + g.damaged[s][seat] > 0),
        },
        {
          name: "has ships in the Twisted Passage",
          holds: (g, seat) => g.fresh[TWISTED][seat] + g.damaged[TWISTED][seat] > 0,
          /** Up to 3 fresh ships from supply. */
          grant: (g, seat) => {
            const k = Math.min(3, g.players[seat].ships);
            g.fresh[TWISTED][seat] += k;
            g.players[seat].ships -= k;
          },
        },
        { name: "controls the Twisted Passage", holds: (g, seat) => g.holds(TWISTED, seat) },
        passages,
      ],
      per: (g) => g.passages.length,
    },
  ],
} satisfies Sheets;
