/** The Pirate. */
import type { Campaign } from "../../src/campaign.ts";
import { RESOURCES, type Resource } from "../../src/map.ts";
import type { Sheets } from "./links.ts";

const mine = (g: Campaign, r: Resource) => g.hoard.filter((x) => x === r).length;
const rivals = (g: Campaign, seat: number) => [...g.players.filter((_, s) => s !== seat).map((p) => p.slots), ...(g.n === 2 ? [g.boxed] : [])];
const more = (g: Campaign, seat: number) => RESOURCES.filter((r) => rivals(g, seat).every((slots) => slots.filter((x) => x === r).length < mine(g, r))).length;

export default {
  "F12|2": [
    {
      name: "Hoard and riches at a chapter's end: 1 a resource in the Hoard, 2 a type it has more of than each Rival",
      at: "chapterEnd",
      trigger: { task: "endChapter" },
      links: [
        {
          name: "Hoard holds a resource",
          holds: (g) => g.hoard.length > 0,
          /** 1 of each type from the supply, as 5 steals would. */
          grant: (g) => {
            for (const r of RESOURCES)
              if (g.supply[r] > 0) {
                g.supply[r]--;
                g.hoard.push(r);
              }
          },
        },
        { name: "Hoard holds 3 resources", holds: (g) => g.hoard.length >= 3 },
        { name: "Hoard has more of a type than each Rival", holds: (g, seat) => more(g, seat) > 0 },
      ],
      per: (g) => g.hoard.length + 2 * new Set(g.hoard).size,
    },
  ],
} satisfies Sheets;
