/** The Guardian. */
import type { Campaign } from "../../src/campaign.ts";
import { SYSTEMS, TYPE } from "../../src/map.ts";
import type { Link, Sheets } from "./links.ts";

const GREEN = Array.from({ length: SYSTEMS }, (_, s) => s).filter((s) => TYPE[s] === "material" || TYPE[s] === "fuel");
const planets = (g: Campaign, seat: number) => GREEN.filter((s) => g.holds(s, seat)).length;
const eden = (g: Campaign) => g.alts.some((i) => g.markers[i].box === "tycoon");
/** Every Material and Fuel in the supply into the Green Vault. */
const vaulted: Link = {
  name: "has Material or Fuel in its Captives",
  holds: (g) => g.vault.length > 0,
  grant: (g) => {
    for (const r of ["material", "fuel"] as const) for (; g.supply[r] > 0; g.supply[r]--) g.vault.push(r);
  },
};
/** Up to 3 fresh ships from supply on each Material and Fuel planet with no Imperial ships. */
const green: Link = {
  name: "controls a Material or Fuel planet",
  holds: (g, seat) => planets(g, seat) > 0,
  grant: (g, seat) => {
    const p = g.players[seat];
    for (const s of GREEN) {
      if (g.fresh[s][g.E]) continue;
      const k = Math.min(3, p.ships);
      g.fresh[s][seat] += k;
      p.ships -= k;
    }
  },
};

export default {
  "F20|3": [
    {
      name: "Give Back to the Land: 1 a Material or Fuel Captive, if it wins Tyrant or Tyrant isn't declared (spaces include Guard below)",
      at: "thirdEnd",
      trigger: { task: "endChapter" },
      links: [vaulted, { name: "Tyrant isn't declared, or it leads Tyrant", holds: (g, seat) => !g.markers.some((m) => m.box === "tyrant") || g.places("tyrant")[seat] === 1 }],
      per: (g) => g.vault.length,
    },
    {
      name: "Guard the Reach's Splendor: 1 a Material or Fuel planet controlled, if it wins Edenguard or Edenguard isn't declared (spaces counted above)",
      at: "thirdEnd",
      trigger: { task: "endChapter" },
      links: [
        green,
        {
          name: "Edenguard isn't declared, or it leads Edenguard",
          holds: (g, seat) => {
            if (!eden(g)) return true;
            const all = g.players.map((_, o) => planets(g, o));
            return all.filter((k) => k === all[seat]).length === 1 && all[seat] === Math.max(...all) && all[seat] > 0;
          },
        },
      ],
      per: () => GREEN.length,
    },
  ],
} satisfies Sheets;
