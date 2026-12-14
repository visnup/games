/** The Overlord. */
import type { Campaign } from "../../src/campaign.ts";
import { SYSTEMS, TYPE, type Resource } from "../../src/map.ts";
import type { Link, Sheets } from "./links.ts";

const outrage = (g: Campaign, seat: number) => g.players[seat].outrage as Resource[];
const kept = (g: Campaign, seat: number) => outrage(g, seat).filter((r) => g.players[seat].slots.includes(r)).length;
const ruled = (g: Campaign, seat: number) => outrage(g, seat).filter((r) => TYPE.some((t, s) => t === r && g.holds(s, seat))).length;
const outraged: Link = { name: "has Outrage", holds: (g, seat) => outrage(g, seat).length > 0 };
/** A resource of each Outrage type from the supply into an empty slot. */
const stocked: Link = {
  name: "has a resource matching its Outrage",
  holds: (g, seat) => kept(g, seat) > 0,
  grant: (g, seat) => {
    const p = g.players[seat];
    for (const r of outrage(g, seat)) {
      const i = p.slots.indexOf(null);
      if (i < 0 || p.slots.includes(r) || !g.supply[r]) continue;
      p.slots[i] = r;
      g.supply[r]--;
    }
  },
};
/** Up to 3 fresh ships from supply on the planet of each Outrage type with the fewest Rival ships and no Imperial ships. */
const ruling: Link = {
  name: "controls a planet matching its Outrage",
  holds: (g, seat) => ruled(g, seat) > 0,
  grant: (g, seat) => {
    const p = g.players[seat];
    for (const r of outrage(g, seat)) {
      let best = -1;
      let low = Infinity;
      for (let s = 0; s < SYSTEMS; s++) {
        if (TYPE[s] !== r || g.fresh[s][g.E]) continue;
        const most = Math.max(0, ...g.players.map((_, o) => (o === seat ? 0 : g.fresh[s][o])));
        if (most < low) [best, low] = [s, most];
      }
      if (best < 0) continue;
      const k = Math.min(3, p.ships);
      g.fresh[best][seat] += k;
      p.ships -= k;
    }
  },
};

export default {
  "F17|3": [
    {
      name: "Rule by Fear Alone: 1 a resource type held matching Outrage (one advance pays both lines: spaces include Control below)",
      at: "thirdEnd",
      trigger: { task: "endChapter" },
      links: [outraged, stocked],
      per: (g, seat) => outrage(g, seat).length,
    },
    {
      name: "Control by Fear Alone: 2 a planet type controlled matching Outrage (spaces counted above)",
      at: "thirdEnd",
      trigger: { task: "endChapter" },
      links: [outraged, ruling],
      per: (g, seat) => 2 * outrage(g, seat).length,
    },
  ],
} satisfies Sheets;
