/** The Believer. */
import type { Campaign } from "../../src/campaign.ts";
import { AMBITIONS, FAITHFUL } from "../../src/cards.ts";
import { FAITH } from "../../src/fates.ts";
import { winning, type Sheets, leads } from "./links.ts";

const pips = (g: Campaign) => (g.faith.length ? FAITHFUL[g.faith.at(-1)! - 1].pips : 10);
const declared = (g: Campaign) => AMBITIONS.filter((a) => g.markers.some((m) => m.box === a)).length;

export default {
  "F8|1": [
    {
      name: "Ambitions won: 1 per pip on the top Faithful card, or 10 with the stack empty",
      at: "won",
      trigger: { task: "endChapter" },
      links: [
        { name: "has a Loyal city", holds: (g, seat) => g.buildings.some((bs) => bs.some((b) => b?.owner === seat && b.kind === "city")) },
        { name: "has Taught once: the top Faithful card has 1+ pips", holds: (g) => g.faith.length <= 8 },
        {
          name: "has Taught 4: the top Faithful card has 3+ pips",
          holds: (g) => pips(g) >= 3,
          /** Teach 4 times, onto unattached Court cards, Guild cards first. */
          grant: (g) => {
            const free = g.court.filter(({ card }) => !g.attachments.some((x) => x.under === card)).sort((a, b) => +(b.card.kind === "guild") - +(a.card.kind === "guild"));
            for (let i = 0; i < 4 && g.faith.length; i++) {
              const k = g.faith.pop()!;
              if (free[i]) g.attachments.push({ under: free[i].card, card: FAITH(k) });
              g.issued++;
            }
          },
        },
        { name: "an ambition is declared", holds: (g) => declared(g) > 0 },
        leads,
        winning,
      ],
      per: (g) => declared(g) * Math.max(3, pips(g)),
    },
  ],
} satisfies Sheets;
