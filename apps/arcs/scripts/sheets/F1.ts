/** The Steward. */
import type { Campaign } from "../../src/campaign.ts";
import { winning, type Sheets, leads } from "./links.ts";

const boxes = (g: Campaign) => new Set(g.markers.flatMap((m) => (m.box ? [m.box] : [])));

export default {
  "F1|1": [
    {
      name: "Ambitions won as First Regent: 1 for each Power gained",
      at: "won",
      trigger: { task: "endChapter" },
      links: [
        {
          name: "is the First Regent",
          holds: (g, seat) => g.first === seat,
          /** Keeps the tile while a Regent: no one else's Summit crowns them. */
          grant: (g, seat) => {
            let held: number | null = seat;
            Object.defineProperty(g, "first", {
              get: () => (g.regent[seat] ? seat : held),
              set: (v: number | null) => (held = v),
              configurable: true,
            });
          },
        },
        { name: "an ambition is declared", holds: (g) => g.markers.some((m) => m.box) },
        leads,
        winning,
      ],
      per: (g, seat) => g.markers.reduce((x, m) => x + (m.box ? m.first : 0), 0) + boxes(g).size * g.bonus(g.players[seat]),
    },
  ],
} satisfies Sheets;
