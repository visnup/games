/** The Founder. */
import type { Campaign } from "../../src/campaign.ts";
import { SYSTEMS } from "../../src/map.ts";
import { winning, type Link, type Sheets, leads } from "./links.ts";

const controlled = (g: Campaign, seat: number) => {
  let k = 0;
  for (let s = 0; s < SYSTEMS; s++) if (g.controller(s) === seat) k++;
  return k;
};
const outlaw: Link = { name: "is an Outlaw", holds: (g, seat) => !g.regent[seat], grant: (g, seat) => g.outlaw(seat) };

export default {
  "F2|1": [
    {
      name: "Ambitions won as an Outlaw: 3 each",
      at: "won",
      trigger: { task: "endChapter" },
      links: [outlaw, { name: "an ambition is declared", holds: (g) => g.markers.some((m) => m.box) }, leads, winning],
      per: (g) => 3 * new Set(g.markers.flatMap((m) => (m.box ? [m.box] : []))).size,
    },
    {
      name: "Systems controlled at a chapter's end as an Outlaw: 1 each",
      at: "chapterEnd",
      trigger: { task: "endChapter" },
      links: [outlaw, { name: "controls a system", holds: (g, seat) => controlled(g, seat) > 0 }],
      per: controlled,
    },
  ],
} satisfies Sheets;
