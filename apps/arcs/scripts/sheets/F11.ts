/** The Planet Breaker. */
import type { Campaign } from "../../src/campaign.ts";
import type { Link, Sheets } from "./links.ts";

const held = (g: Campaign, seat: number) => g.fragments.filter((s) => g.controls(s, seat)).length;
const hammer: Link = {
  name: "has the Planet Hammer",
  holds: (g, seat) => g.knows(seat, "F1104"),
  /** All 6 Fragments repaired, once. */
  grant: (g, seat) => {
    if (g.knows(seat, "F1104")) return;
    g.fragments = [];
    g.hammers = 6;
    g.players[seat].lore = [...g.players[seat].lore, "F1104"];
    g.issued++;
  },
};

export default {
  "F11|2": [
    {
      name: "Repair Hammer: 1 a Fragment taken",
      at: "act",
      via: ["fragment"],
      trigger: { turn: true },
      links: [
        { name: "a Fragment is on the map", holds: (g) => g.fragments.length > 0 },
        { name: "has a piece at a Fragment's planet", holds: (g, seat) => g.fragments.some((s) => g.present(s, seat)) },
        { name: "controls a Fragment's planet", holds: (g, seat) => held(g, seat) > 0 },
      ],
      per: held,
    },
    {
      name: "Break World: 6 a world broken",
      at: "shatter",
      trigger: { turn: true },
      links: [hammer, { name: "a Hammer token is on the map", holds: (g) => g.hammer !== null }, { name: "controls the Hammer's planet", holds: (g, seat) => g.hammer !== null && g.controls(g.hammer, seat) }],
      per: () => 6,
    },
  ],
} satisfies Sheets;
