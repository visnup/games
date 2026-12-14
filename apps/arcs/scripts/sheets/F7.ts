/** The Admiral. */
import type { Campaign } from "../../src/campaign.ts";
import { AMBITIONS } from "../../src/cards.ts";
import { SLOTS, SYSTEMS } from "../../src/map.ts";
import { regent, winning, type Sheets } from "./links.ts";

const ports = (g: Campaign, seat: number) => {
  let k = 0;
  for (let s = 0; s < SYSTEMS; s++) if (g.starports(s, seat) && g.loose(s, seat)) k++;
  return k;
};

export default {
  "F7|1": [
    {
      name: "Use Imperial Foundries: 1 a Loyal starport with a fresh Loyal ship, at each Edict",
      at: "placed",
      via: ["foundry"],
      trigger: { task: "edicts" },
      links: [
        { name: "Use Imperial Foundries is in play", holds: (g, seat) => g.laws.includes("F703") && g.players[seat].guild.some((c) => c.id === "F702") },
        regent,
        {
          name: "has a Loyal starport with a fresh Loyal ship",
          holds: (g, seat) => ports(g, seat) > 0,
          /** Up to 3 starports, each with a fresh ship, on planets with a free slot and no other ships. */
          grant: (g, seat) => {
            for (let built = 0, s = 0; s < SYSTEMS && built < 3; s++) {
              const free = g.buildings[s].findIndex((b, i) => !b && i < SLOTS[s]);
              const p = g.players[seat];
              if (free < 0 || p.starports <= 0 || p.ships <= 0 || g.fresh[s].some((k, o) => k && o !== seat)) continue;
              g.buildings[s][free] = { owner: seat, kind: "starport", damaged: false };
              p.starports--;
              if (!g.fresh[s][seat]) {
                g.fresh[s][seat]++;
                p.ships--;
              }
              built++;
            }
          },
        },
        { name: "leads an ambition, declared or not", holds: (g, seat) => AMBITIONS.some((a) => g.places(a)[seat] === 1) },
        winning,
        { name: "Imperial ships are in supply", holds: (g) => g.imperial > 0 },
      ],
      per: (g) => Math.min(3, g.imperial),
    },
    {
      name: "Escalation and others' placements: 1 an Imperial ship placed",
      at: "placed",
      via: ["requisition", "prelude"],
      trigger: { offered: "requisition" },
      links: [regent, winning],
      per: (g) => Math.min(4, g.imperial),
    },
    {
      name: "Trophies taken attacking with Imperial ships: 1 each",
      at: "trophy",
      trigger: { offered: "battle", ok: (o, g) => o.kind === "battle" && !!o.imperial && o.defender >= g.n },
      links: [regent],
      per: () => 1,
    },
  ],
} satisfies Sheets;
