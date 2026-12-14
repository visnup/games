/** The Believer. */
import type { Campaign } from "../../src/campaign.ts";
import { AMBITIONS, FAITHFUL } from "../../src/cards.ts";
import { FAITH } from "../../src/fates.ts";
import { TYPE } from "../../src/map.ts";
import { winning, type Sheets, leads } from "./links.ts";

const pips = (g: Campaign) => (g.faith.length ? FAITHFUL[g.faith.at(-1)! - 1].pips : 10);
const declared = (g: Campaign) => AMBITIONS.filter((a) => g.markers.some((m) => m.box === a)).length;
const ideal = (g: Campaign) => AMBITIONS.filter((a, i) => g.ideals[i] && g.markers.some((m) => m.box === a));

const cityTypes = (g: Campaign, seat: number) => new Set(g.buildings.flatMap((bs, s) => (bs.some((b) => b?.owner === seat && b.kind === "city") ? [TYPE[s]] : [])));
const unattached = (g: Campaign) => g.court.filter(({ card }) => card.kind === "guild" && !g.attachments.some((x) => x.under === card));

export default {
  "F8|1": [
    {
      name: "Where Teach waits, at each influence offered (no spaces of its own)",
      at: "-",
      trigger: { offered: "influence" },
      links: [
        { name: "the Faithful stack has a card", holds: (g) => g.faith.length > 0 },
        { name: "the Court has an unattached Guild card", holds: (g) => unattached(g).length > 0 },
        { name: "one's suit matches a planet with its Loyal city", holds: (g, seat) => unattached(g).some(({ card }) => cityTypes(g, seat).has(card.suit!)) },
      ],
      per: () => 0,
    },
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
  "F8|2": [
    {
      name: "Develop the Ideals of your Faith: 1 a Power from an Ideal ambition won",
      at: "won",
      trigger: { task: "endChapter" },
      links: [
        { name: "an ambition is declared", holds: (g) => declared(g) > 0 },
        {
          name: "a declared ambition has an Ideal",
          holds: (g) => ideal(g).length > 0,
          /** An Ideal on every ambition, as a Faithful card played each declare would. */
          grant: (g) => void (g.ideals = AMBITIONS.map((_, i) => g.ideals[i] ?? g.doctrine ?? "zeal")),
        },
        { name: "is first alone in an Ideal ambition", holds: (g, seat) => ideal(g).some((a) => g.places(a)[seat] === 1) },
      ],
      per: (g, seat) => ideal(g).reduce((x, a) => x + g.markers.filter((m) => m.box === a).reduce((y, m) => y + m.first, 0) + g.bonus(g.players[seat]), 0),
    },
  ],
} satisfies Sheets;
