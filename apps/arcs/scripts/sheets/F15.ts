/** The Peacekeeper. */
import type { Campaign } from "../../src/campaign.ts";
import { SYSTEMS, TYPE } from "../../src/map.ts";
import type { Link, Sheets } from "./links.ts";

const WEAPONS = Array.from({ length: SYSTEMS }, (_, s) => s).filter((s) => TYPE[s] === "weapon");
const weapons = (g: Campaign, seat: number) => g.arsenal + g.players[seat].slots.filter((r) => r === "weapon").length;
const planets = (g: Campaign, seat: number) => WEAPONS.filter((s) => g.holds(s, seat)).length;
/** Takes every Weapon in the supply onto Arsenal Keepers. */
const armed: Link = {
  name: "has a Weapon",
  holds: (g, seat) => weapons(g, seat) > 0,
  grant: (g) => {
    g.arsenal += g.supply.weapon;
    g.supply.weapon = 0;
  },
};
/** Up to 3 fresh ships from supply on each Weapons planet with no Imperial ships. */
const manned: Link = {
  name: "controls a Weapons planet",
  holds: (g, seat) => planets(g, seat) > 0,
  grant: (g, seat) => {
    const p = g.players[seat];
    for (const s of WEAPONS) {
      if (g.fresh[s][g.E]) continue;
      const k = Math.min(3, p.ships);
      g.fresh[s][seat] += k;
      p.ships -= k;
    }
  },
};

export default {
  "F15|2": [
    {
      name: "Restrict the Weapons Supply: 1 a Weapon held (spaces include the Weapons planets below)",
      at: "secondEnd",
      trigger: { task: "endChapter" },
      links: [{ name: "holds Arsenal Keepers", holds: (g, seat) => g.players[seat].guild.some((c) => c.id === "F1503") }, armed],
      per: (g, seat) => weapons(g, seat) + g.supply.weapon,
    },
    {
      name: "Control the Arms Manufacturers: 1 a Weapons planet controlled (spaces counted above)",
      at: "secondEnd",
      trigger: { task: "endChapter" },
      links: [{ name: "has a fresh ship on a Weapons planet", holds: (g, seat) => WEAPONS.some((s) => g.fresh[s][seat] > 0) }, manned],
      per: () => WEAPONS.length,
    },
  ],
} satisfies Sheets;
