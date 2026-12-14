/** The Blight Speaker. */
import type { Campaign } from "../../src/campaign.ts";
import { AMBITIONS } from "../../src/cards.ts";
import { SYSTEMS } from "../../src/map.ts";
import { winning, type Sheets, leads } from "./links.ts";

const near = (g: Campaign, seat: number) => {
  let k = 0;
  for (let s = 0; s < SYSTEMS; s++) if (g.ships(s, seat)) k += g.fresh[s][g.B] + g.damaged[s][g.B];
  return k;
};
const spawnable = (g: Campaign, seat: number) => {
  let k = 0;
  for (let s = 0; s < SYSTEMS; s++) if (g.controls(s, seat)) k += g.fresh[s][g.B];
  return k;
};

export default {
  "F13|2": [
    {
      name: "Contact an Ancient Intelligence: 1 a Blight in systems with Loyal ships, each ambition won",
      at: "won",
      trigger: { task: "endChapter" },
      links: [
        {
          name: "has Blight in systems with Loyal ships",
          holds: (g, seat) => near(g, seat) > 0,
          /** 1 fresh Blight in each of up to 3 systems with Loyal ships. */
          grant: (g, seat) => {
            for (let placed = 0, s = 0; s < SYSTEMS && placed < 3; s++)
              if (g.ships(s, seat) && !g.fresh[s][g.B] && g.blight > 0) {
                g.infest(s, 1, false);
                placed++;
              }
          },
        },
        { name: "an ambition is declared", holds: (g) => g.markers.some((m) => m.box) },
        { name: "leads an ambition, declared or not", holds: (g, seat) => AMBITIONS.some((a) => g.places(a)[seat] === 1) },
        leads,
        winning,
      ],
      per: (g, seat) => near(g, seat) * new Set(g.markers.flatMap((m) => (m.box ? [m.box] : []))).size,
    },
    {
      name: "Spread the Spores: 1 a Blight placed with Spawn",
      at: "act",
      via: ["spawn"],
      trigger: { turn: true },
      links: [
        {
          name: "controls a system with fresh Blight",
          holds: (g, seat) => spawnable(g, seat) > 0,
          /** 1 fresh Blight in each of up to 3 systems the seat controls. */
          grant: (g, seat) => {
            for (let placed = 0, s = 0; s < SYSTEMS && placed < 3; s++)
              if (g.controls(s, seat) && !g.fresh[s][g.B] && g.blight > 0) {
                g.infest(s, 1, false);
                placed++;
              }
          },
        },
        { name: "holds a Construction card", holds: (g, seat) => g.players[seat].hand.some((c) => c.suit === "construction") },
        { name: "Blight in supply", holds: (g) => g.blight > 0 },
      ],
      per: spawnable,
    },
  ],
} satisfies Sheets;
