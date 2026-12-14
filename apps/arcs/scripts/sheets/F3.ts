/** The Magnate. Both sources pay in Summits, so each triggers when the Magnate may call one. */
import type { Campaign } from "../../src/campaign.ts";
import { RESOURCES } from "../../src/map.ts";
import type { Link, Sheets } from "./links.ts";

const held = (g: Campaign, seat: number) => g.players[seat].slots.filter(Boolean).length;
const call = { offered: "summit" } as const;
const giving: Link = {
  name: "a Rival has a Favor or resource to give",
  holds: (g, seat) => g.players.some((p, s) => s !== seat && (p.agents > 0 || p.slots.some(Boolean))),
};
/** Fills the Magnate's empty slots at its first turn, as if it had hoarded. */
const hoard: Link = {
  name: "holds at least 3 resources",
  holds: (g, seat) => held(g, seat) >= 3,
  grant: (g, seat) => {
    const p = g.players[seat];
    p.slots.forEach((r, i) => {
      const t = RESOURCES.find((x) => g.supply[x] > 0);
      if (r || !t) return;
      g.supply[t]--;
      p.slots[i] = t;
    });
  },
};

export default {
  "F3|1": [
    {
      name: "Close Deals: 2 a Favor or resource a Rival gives",
      at: "deal",
      via: ["answer"],
      trigger: call,
      links: [giving, { name: "has a Favor or resource to give back", holds: (g, seat) => g.players[seat].agents > 0 || held(g, seat) > 0 }],
      /** Its own 3 proposals, each asking for one. */
      per: () => 6,
    },
    {
      name: "Export: 2 each 3 resources discarded",
      at: "apply",
      via: ["export"],
      trigger: call,
      links: [hoard],
      per: (g, seat) => 2 * Math.floor(held(g, seat) / 3),
    },
  ],
} satisfies Sheets;
