/** The Steward. */
import type { Campaign } from "../../src/campaign.ts";
import { RESOURCES } from "../../src/map.ts";
import { winning, type Link, type Sheets, leads } from "./links.ts";

const boxes = (g: Campaign) => new Set(g.markers.flatMap((m) => (m.box ? [m.box] : [])));
const first: Link = {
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
};
const clusters = (g: Campaign) => [0, 4, 8, 12, 16, 20].filter((c) => [0, 1, 2, 3].some((k) => g.fresh[c + k][g.E])).length;

export default {
  "F1|1": [
    {
      name: "Ambitions won as First Regent: 1 for each Power gained",
      at: "won",
      trigger: { task: "endChapter" },
      links: [first, { name: "an ambition is declared", holds: (g) => g.markers.some((m) => m.box) }, leads, winning],
      per: (g, seat) => g.markers.reduce((x, m) => x + (m.box ? m.first : 0), 0) + boxes(g).size * g.bonus(g.players[seat]),
    },
  ],
  /** Both advance in `secondEnd`, so the funnel puts all their spaces on the first. */
  "F1|2": [
    {
      name: "Expand the Empire, at a chapter's end as First Regent: 1 a cluster with an Imperial system (spaces of both sources)",
      at: "secondEnd",
      trigger: { task: "endChapter" },
      links: [first, { name: "the Empire controls a system", holds: (g) => clusters(g) > 0 }],
      per: clusters,
    },
    {
      name: "Emperor's Tribute, at a chapter's end: 1 a resource in the Imperial Trust (counted above)",
      at: "secondEnd",
      trigger: { task: "endChapter" },
      links: [
        {
          name: "the Imperial Trust holds a resource",
          holds: (g) => g.trust.length > 0,
          /** 1 of each type from the supply, once. */
          grant: (g) => {
            for (const r of RESOURCES)
              if (g.supply[r] > 0) {
                g.supply[r]--;
                g.trust.push(r);
              }
          },
        },
      ],
      per: (g) => g.trust.length,
    },
  ],
} satisfies Sheets;
