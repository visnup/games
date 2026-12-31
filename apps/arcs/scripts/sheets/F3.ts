/** The Magnate. Both sources pay in Summits, so each triggers when the Magnate may call one. */
import type { Campaign } from "../../src/campaign.ts";
import { RESOURCES } from "../../src/map.ts";
import type { Link, Sheets } from "./links.ts";

const held = (g: Campaign, seat: number) => g.players[seat].slots.filter(Boolean).length;
const unclaimed = (g: Campaign) => RESOURCES.flatMap((_, i) => (g.monopolies[i] === null && !g.retired.includes(i) ? [i] : []));
/** As `monopolize` counts it. */
const total = (g: Campaign, i: number) => 5 - g.boxed.filter((x) => x === RESOURCES[i]).length + (RESOURCES[i] === "psionic" ? g.minted : 0);
const cornered = (g: Campaign, seat: number) => unclaimed(g).filter((i) => 2 * g.owned(seat, RESOURCES[i]) > total(g, i)).length;
const monopolies = (g: Campaign, seat: number) => g.monopolies.filter((x) => x === seat).length;
const call = { offered: "summit" } as const;
const giving: Link = {
  name: "a Rival has a Favor or resource to give",
  holds: (g, seat) => g.players.some((p, s) => s !== seat && (p.agents > 0 || p.slots.some(Boolean))),
};
/** Fills the Magnate's empty slots at its first turn, as if it had hoarded. */
const hoard: Link = {
  name: "holds at least 3 resources",
  holds: (g, seat) => held(g, seat) >= 3,
  grant: (g, seat) => {
    const p = g.players[seat];
    p.slots.forEach((r, i) => {
      const t = RESOURCES.find((x) => g.supply[x] > 0);
      if (r || !t) return;
      g.supply[t]--;
      p.slots[i] = t;
    });
  },
};

export default {
  "F3|1": [
    {
      name: "Close Deals: 2 a Favor or resource a Rival gives",
      at: "deal",
      via: ["answer"],
      trigger: call,
      links: [giving, { name: "has a Favor or resource to give back", holds: (g, seat) => g.players[seat].agents > 0 || held(g, seat) > 0 }],
      /** Its own 3 proposals, each asking for one. */
      per: () => 6,
    },
    {
      name: "Export: 2 each 3 resources discarded",
      at: "apply",
      via: ["export"],
      trigger: call,
      links: [hoard],
      per: (g, seat) => 2 * Math.floor(held(g, seat) / 3),
    },
  ],
  "F3|2": [
    {
      name: "Corner the Market: 1 a Monopoly gained from the supply",
      at: "monopolize",
      trigger: { task: "monopolies" },
      links: [
        { name: "a Monopoly is in the supply", holds: (g) => unclaimed(g).length > 0 },
        { name: "holds a resource of an unclaimed type", holds: (g, seat) => unclaimed(g).some((i) => g.owned(seat, RESOURCES[i]) > 0) },
        {
          name: "holds more than half of an unclaimed type in play",
          holds: (g, seat) => cornered(g, seat) > 0,
          /** Fills empty slots with the unclaimed type it holds most of, from the supply, once. */
          grant: (g, seat) => {
            const i = unclaimed(g).sort((a, b) => g.owned(seat, RESOURCES[b]) - g.owned(seat, RESOURCES[a]))[0];
            if (i === undefined) return;
            const p = g.players[seat];
            p.slots.forEach((r, k) => {
              if (r || !g.supply[RESOURCES[i]]) return;
              g.supply[RESOURCES[i]]--;
              p.slots[k] = RESOURCES[i];
            });
          },
        },
      ],
      per: (g, seat) => Math.max(1, cornered(g, seat)),
    },
    {
      name: "...And Hold It: 1 a Monopoly held at a chapter's end",
      at: "chapterEnd",
      trigger: { task: "endChapter" },
      links: [{ name: "holds a Monopoly", holds: (g, seat) => monopolies(g, seat) > 0 }],
      per: monopolies,
    },
  ],
} satisfies Sheets;
