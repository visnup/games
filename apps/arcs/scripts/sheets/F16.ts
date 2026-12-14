/** The Warden. */
import type { Campaign } from "../../src/campaign.ts";
import { cluster, SYSTEMS } from "../../src/map.ts";
import type { Link, Sheets } from "./links.ts";

const placed = (g: Campaign) => g.seats.filter((x): x is [number, number] => !!x);
const cities = (g: Campaign, c: number) => {
  let k = 0;
  for (let s = 4 * c; s < 4 * c + 4; s++) k += g.buildings[s].filter((b) => b?.kind === "city").length;
  return k;
};
/** A Seat above one of the seat's cities in every cluster with no Seat, as repeated Claim Fiefs would. */
const lord: Link = {
  name: "is the Lord of a Fief",
  holds: (g, seat) => g.seats.some((_, c) => g.lord(c) === seat),
  grant: (g, seat) => {
    for (let s = 0; s < SYSTEMS; s++) {
      const slot = g.buildings[s].findIndex((b) => b?.owner === seat && b.kind === "city");
      if (slot >= 0 && !g.seats[cluster(s)]) g.seats[cluster(s)] = [s, slot];
    }
  },
};
/** Up to 3 fresh ships from supply in each of its Seats' systems with no Imperial ships. */
const seated: Link = {
  name: "controls a Seat's system",
  holds: (g, seat) => placed(g).some(([s]) => g.holds(s, seat)),
  grant: (g, seat) => {
    const p = g.players[seat];
    g.seats.forEach((x, c) => {
      if (!x || g.lord(c) !== seat || g.fresh[x[0]][g.E]) return;
      const k = Math.min(3, p.ships);
      g.fresh[x[0]][seat] += k;
      p.ships -= k;
    });
  },
};

export default {
  "F16|2": [
    {
      name: "Control the Fiefs' Seats: 2 a Seat controlled (spaces include the Fiefs' cities below)",
      at: "secondEnd",
      trigger: { task: "endChapter" },
      links: [{ name: "a Seat is on the map", holds: (g) => placed(g).length > 0 }, lord, seated],
      per: (g) => 2 * placed(g).length,
    },
    {
      name: "Lord Over the Fiefs: 1 a city in its Fiefs (spaces counted above)",
      at: "secondEnd",
      trigger: { task: "endChapter" },
      links: [lord],
      per: (g) => g.seats.reduce((k, x, c) => k + (x ? cities(g, c) : 0), 0),
    },
  ],
} satisfies Sheets;
