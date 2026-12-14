/** The Naturalist. */
import type { Campaign } from "../../src/campaign.ts";
import { SYSTEMS } from "../../src/map.ts";
import type { Sheets } from "./links.ts";

const systems = (g: Campaign, ok: (s: number) => boolean) => {
  let k = 0;
  for (let s = 0; s < SYSTEMS; s++) if (ok(s)) k++;
  return k;
};
const kin = (g: Campaign) => g.alts.some((i) => g.markers[i].box === "empath");
const gardens = (g: Campaign, seat: number) => systems(g, (s) => g.fresh[s][g.B] > 0 && g.holds(s, seat));

export default {
  "F21|3": [
    {
      name: "Live in the Garden: 1 a controlled system with fresh Blight, if Blightkin is won or undeclared",
      at: "thirdEnd",
      trigger: { task: "endChapter" },
      links: [
        { name: "has ships in a system with Blight", holds: (g, seat) => systems(g, (s) => g.fresh[s][g.B] + g.damaged[s][g.B] > 0 && g.fresh[s][seat] + g.damaged[s][seat] > 0) > 0 },
        {
          name: "controls a system with Blight",
          holds: (g, seat) => systems(g, (s) => g.fresh[s][g.B] + g.damaged[s][g.B] > 0 && g.holds(s, seat)) > 0,
          /** 2 fresh ships from supply in each of up to 4 Blight systems with no Rival or Imperial ships, as a fleet stationed among the Blight would. */
          grant: (g, seat) => {
            const p = g.players[seat];
            for (let s = 0, k = 0; s < SYSTEMS && k < 4 && p.ships >= 2; s++) {
              if (!(g.fresh[s][g.B] + g.damaged[s][g.B]) || g.fresh[s].some((x, o) => x && o !== seat && o !== g.B) || g.damaged[s].some((x, o) => x && o !== seat && o !== g.B)) continue;
              g.fresh[s][seat] += 2;
              p.ships -= 2;
              k++;
            }
          },
        },
        {
          name: "controls a system with fresh Blight",
          holds: (g, seat) => gardens(g, seat) > 0,
          /** Blight Society's repair of the Blight in its systems. */
          grant: (g, seat) => {
            for (let s = 0; s < SYSTEMS; s++)
              if (g.holds(s, seat)) {
                g.fresh[s][g.B] += g.damaged[s][g.B];
                g.damaged[s][g.B] = 0;
              }
          },
        },
        {
          name: "wins Blightkin or it is undeclared",
          holds: (g, seat) => {
            if (!kin(g)) return true;
            const all = g.players.map((_, o) => gardens(g, o));
            const top = Math.max(...all);
            return top > 0 && all[seat] === top && all.filter((k) => k === top).length === 1;
          },
        },
      ],
      per: (g) => systems(g, (s) => g.fresh[s][g.B] + g.damaged[s][g.B] > 0),
    },
  ],
} satisfies Sheets;
