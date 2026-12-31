/** The Hegemon. */
import { TYPE } from "../../src/map.ts";
import { winning, type Sheets, leads } from "./links.ts";

export default {
  "F10|2": [
    {
      name: "Banners at a chapter's end: 1 each, again if it won an ambition",
      at: "chapterEnd",
      trigger: { task: "endChapter" },
      links: [
        { name: "has a Flagship", holds: (g, seat) => !!g.flagship[seat] },
        {
          name: "a Banner is on the map",
          holds: (g) => g.banners.length > 0,
          /** A Banner at the Flagship's planet, once. */
          grant: (g, seat) => {
            const s = g.flagship[seat]?.system;
            if (s !== undefined && TYPE[s] && !g.banners.includes(s)) g.banners.push(s);
          },
        },
        { name: "3 or more Banners are on the map", holds: (g) => g.banners.length >= 3 },
        leads,
        winning,
      ],
      per: (g) => 2 * g.banners.length,
    },
  ],
} satisfies Sheets;
