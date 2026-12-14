/** The Survivalist. */
import type { Campaign } from "../../src/campaign.ts";
import { SYSTEMS, TYPE } from "../../src/map.ts";
import type { Link, Sheets } from "./links.ts";

const captives = (g: Campaign, seat: number) => g.players[seat].captives.reduce((x, k) => x + k, 0);
const declared = (g: Campaign) => g.markers.filter((m) => m.box).length;
/** Up to 3 Bunkers on planets with its fresh ships, each scrapping its agent and capturing one of the Rival with most agents, as Building Bunkers would. */
const bunkered: Link = {
  name: "has a Bunker on the map",
  holds: (g) => g.bunkers.length > 0,
  grant: (g, seat) => {
    const p = g.players[seat];
    for (let built = 0, s = 0; s < SYSTEMS && built < 3 && p.agents > 0; s++) {
      if (!TYPE[s] || g.bunkers.includes(s) || !g.fresh[s][seat]) continue;
      p.agents--;
      g.bunkers.push(s);
      g.worn.push(0);
      built++;
      const rival = g.players.reduce((best, o, i) => (i !== seat && o.agents > (best < 0 ? 0 : g.players[best].agents) ? i : best), -1);
      if (rival < 0) continue;
      g.players[rival].agents--;
      p.captives[rival]++;
    }
  },
};
const held: Link = { name: "has a Captive", holds: (g, seat) => captives(g, seat) > 0 };

export default {
  "F18|3": [
    {
      name: "Keep the People Safe: the lower of Captives and Bunkers, each ambition won",
      at: "won",
      trigger: { task: "endChapter" },
      links: [bunkered, held, { name: "an ambition is declared", holds: (g) => declared(g) > 0 }, { name: "is winning a declared ambition", holds: (g, seat) => g.winning(seat) }],
      per: (g, seat) => Math.min(captives(g, seat), g.bunkers.length) * declared(g),
    },
    {
      name: "Protect Against the Blight: 1 a Blight Crisis at a Bunker",
      at: "blights",
      trigger: { task: "crises" },
      links: [bunkered, { name: "a Bunker's planet has Blight", holds: (g) => g.bunkers.some((s) => g.fresh[s][g.B] + g.damaged[s][g.B] > 0) }],
      per: (g) => g.bunkers.length,
    },
  ],
} satisfies Sheets;
