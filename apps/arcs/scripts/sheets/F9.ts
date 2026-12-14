/** The Pathfinder. */
import type { Campaign } from "../../src/campaign.ts";
import { cluster, RESOURCES, TYPE } from "../../src/map.ts";
import type { Link, Sheets } from "./links.ts";

const at = (g: Campaign, seat: number) => g.flagship[seat]?.system ?? -1;
const pays = (g: Campaign, seat: number) => {
  const s = at(g, seat);
  const gate = s - (s % 4);
  const types = [TYPE[gate + 1], TYPE[gate + 2], TYPE[gate + 3]];
  return g.players[seat].slots.some((r) => r && !types.includes(r));
};
const check = (g: Campaign, seat: number) => g.portal !== null && (cluster(at(g, seat)) === cluster(g.portal) || at(g, seat) % 4 === g.portal % 4);
const resources: Link = {
  name: "holds a resource unlike the cluster's planets",
  holds: pays,
  /** One of each resource in the empty slots, once. */
  grant: (g, seat) => {
    const p = g.players[seat];
    let k = 0;
    p.slots.forEach((r, i) => !r && k < RESOURCES.length && (p.slots[i] = RESOURCES[k++]));
  },
};

export default {
  "F9|2": [
    {
      name: "Uncover a Clue: 1 a Check (never the last space), 8 the Portal",
      at: "apply",
      via: ["clue"],
      trigger: { turn: true },
      links: [
        { name: "has a Flagship", holds: (g, seat) => !!g.flagship[seat] },
        { name: "its Flagship is at a planet", holds: (g, seat) => !!TYPE[at(g, seat)] },
        { name: "the planet has no Clue", holds: (g, seat) => !g.clues.some((x) => x.system === at(g, seat)) },
        { name: "holds any resource", holds: (g, seat) => g.players[seat].slots.some((r) => r) },
        resources,
        {
          name: "the planet is a Check or the Portal",
          holds: check,
          /** Moves the Flagship to the Portal, once. */
          grant: (g, seat) => {
            if (g.flagship[seat] && g.portal !== null) g.flagship[seat]!.system = g.portal;
          },
        },
      ],
      per: (g, seat) => (at(g, seat) === g.portal ? g.objective[seat] : Math.min(1, g.objective[seat] - 1)),
    },
  ],
} satisfies Sheets;
