/** The Caretaker. */
import type { Campaign } from "../../src/campaign.ts";
import { winning, type Link, type Sheets, leads } from "./links.ts";

const golems = (g: Campaign, seat: number) => g.golems.filter((x) => x.seat === seat);
/** Takes every Golem on the map onto the Hearth, as Awaken would. */
const holding: Link = {
  name: "holds a Golem",
  holds: (g, seat) => golems(g, seat).length > 0,
  grant: (g, seat) => g.golems.forEach((x, i) => x.system !== null && g.receive(seat, i)),
};

export default {
  "F5|1": [
    {
      name: "Find the Golems: 2 a Golem held, each ambition won",
      at: "won",
      trigger: { task: "endChapter" },
      links: [holding, { name: "an ambition is declared", holds: (g) => g.markers.some((m) => m.box) }, leads, winning],
      per: (g, seat) => 2 * Math.max(1, golems(g, seat).length) * g.markers.filter((m) => m.box).length,
    },
    {
      name: "Use the Golems: 2 a Golem spent in a Prelude",
      at: "apply",
      via: ["golem"],
      trigger: { turn: true },
      links: [
        holding,
        {
          name: "holds an Awake Golem",
          holds: (g, seat) => golems(g, seat).some((x) => x.awake),
          /** Crises and a winning Awaken flip held Golems to Awake. */
          grant: (g, seat) => golems(g, seat).forEach((x) => (x.awake = true)),
        },
      ],
      per: (g, seat) => 2 * Math.max(1, golems(g, seat).filter((x) => x.awake).length),
    },
  ],
} satisfies Sheets;
