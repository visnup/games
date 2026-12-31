/** The Redeemer. */
import type { Campaign } from "../../src/campaign.ts";
import type { Link, Sheets } from "./links.ts";

const relics = (g: Campaign, seat: number) => g.players[seat].slots.filter((r) => r === "relic").length;
/** Every Relic in the supply into its empty slots. */
const relicked: Link = {
  name: "holds a Relic",
  holds: (g, seat) => relics(g, seat) > 0,
  grant: (g, seat) => {
    const p = g.players[seat];
    for (let i = p.slots.indexOf(null); i >= 0 && g.supply.relic > 0; i = p.slots.indexOf(null)) {
      p.slots[i] = "relic";
      g.supply.relic--;
    }
  },
};

export default {
  "F19|3": [
    {
      name: "Subdue the Keepers: 3 if it wins Keeper or Keeper isn't declared",
      at: "chapterEnd",
      trigger: { task: "endChapter" },
      links: [{ name: "Keeper isn't declared, or it leads Keeper", holds: (g, seat) => !g.markers.some((m) => m.box === "keeper") || g.places("keeper")[seat] === 1 }],
      per: () => 3,
    },
    {
      name: "Shatter the Relics: 2 a Relic scrapped after winning an ambition",
      at: "apply",
      via: ["relics"],
      trigger: { task: "endChapter" },
      links: [relicked, { name: "is winning a declared ambition", holds: (g, seat) => g.winning(seat) }],
      per: (g, seat) => 2 * relics(g, seat),
    },
  ],
} satisfies Sheets;
