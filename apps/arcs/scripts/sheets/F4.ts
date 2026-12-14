/** The Advocate. */
import type { Campaign } from "../../src/campaign.ts";
import { placing, type Link, type Sheets } from "./links.ts";

const overseers: Link = { name: "has Guild Overseers", holds: (g, seat) => g.players[seat].guild.some((c) => c.id === "F403") };
const discarding = (g: Campaign, seat: number) => g.players[seat].guild.filter((c) => /Prelude:\**\s*You may discard this/.test(c.text)).length;

export default {
  "F4|1": [
    {
      name: "Guild Preludes that discard their card: 3 each",
      at: "prelude",
      trigger: { turn: true },
      links: [
        overseers,
        {
          name: "has a Guild card whose Prelude discards it",
          holds: (g, seat) => discarding(g, seat) > 0,
          grant: (g, seat) => {
            for (let i = g.courtDeck.length - 1; i >= 0 && discarding(g, seat) < 2; i--) {
              const c = g.courtDeck[i];
              if (c.kind === "guild" && /Prelude:\**\s*You may discard this/.test(c.text)) g.players[seat].guild.push(g.courtDeck.splice(i, 1)[0] as never);
            }
          },
        },
        placing,
      ],
      per: (g, seat) => 3 * Math.max(1, discarding(g, seat)),
    },
    {
      name: "Guild Investigators' Recover: 2 each",
      at: "act",
      via: ["recover"],
      trigger: { turn: true },
      links: [
        overseers,
        { name: "has Guild Investigators", holds: (g, seat) => g.players[seat].guild.some((c) => c.id === "F402") },
        { name: "a Guild card is in the Court discard pile", holds: (g) => g.courtDiscard.some((c) => c.kind === "guild") },
        { name: "a Court card has no agents", holds: (g) => g.court.some((c) => !c.agents.some(Boolean)) },
        placing,
      ],
      per: () => 2,
    },
  ],
} satisfies Sheets;
