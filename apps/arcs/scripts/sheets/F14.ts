/** The Pacifist. */
import type { Campaign } from "../../src/campaign.ts";
import type { Sheets } from "./links.ts";

const declared = (g: Campaign, a: string) => g.markers.some((m) => m.box === a);
const psionic = (g: Campaign, seat: number) => g.players[seat].slots.filter((r) => r === "psionic").length + g.well;

export default {
  "F14|2": [
    {
      name: "Commit to Pacifism: 2 for no Trophies, 1 for no Captives, at a chapter's end",
      at: "chapterEnd",
      trigger: { task: "endChapter" },
      links: [
        {
          name: "has no Trophies after scoring",
          holds: (g, seat) => declared(g, "warlord") || !(g.players[seat].trophies.some((x) => x.some(Boolean)) || g.spoils[seat] || g.wrecks[seat]),
        },
        { name: "has no Captives after scoring", holds: (g, seat) => declared(g, "tyrant") || !g.players[seat].captives.some(Boolean) },
      ],
      per: () => 3,
    },
    {
      name: "Spread Empathy: 1 a Psionic spent in the Prelude while Empath is declared",
      at: "apply",
      via: ["spend"],
      trigger: { turn: true },
      links: [
        {
          name: "holds a Psionic",
          holds: (g, seat) => psionic(g, seat) > 0,
          /** 2 Psionic from the supply into the Well. */
          grant: (g) => {
            const k = Math.min(2, g.supply.psionic);
            g.supply.psionic -= k;
            g.well += k;
          },
        },
        {
          name: "Empath is declared",
          holds: (g) => declared(g, "empath"),
          /** The top free marker on Empath, as a Witness flip's declaration would. */
          grant: (g) => {
            if (declared(g, "empath")) return;
            const m = g.markers.filter((m) => !m.box).sort((a, b) => b.first - a.first)[0];
            if (m) m.box = "empath";
          },
        },
      ],
      per: psionic,
    },
  ],
} satisfies Sheets;
