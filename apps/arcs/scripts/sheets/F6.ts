/** The Partisan. */
import type { Campaign } from "../../src/campaign.ts";
import { AMBITIONS } from "../../src/cards.ts";
import { COUNTS, winning, type Sheets, leads } from "./links.ts";

const boxes = (g: Campaign) => AMBITIONS.filter((a) => g.markers.some((m) => m.box === a));
/** Declared ambitions `seat` is winning without Outrage for what they count. */
const hero = (g: Campaign, seat: number) => {
  const cards = (s: number, r: string) => g.players[s].guild.filter((c) => c.suit === r).length;
  return g.players[seat].outrage.some((r) => g.players.every((_, s) => s === seat || cards(seat, r) > cards(s, r)));
};
const clean = (g: Campaign, seat: number) => boxes(g).filter((a) => g.places(a)[seat] === 1 && !COUNTS[a].some((r) => g.players[seat].outrage.includes(r as never))).length;

export default {
  "F6|1": [
    {
      name: "Getting the initiative: 1 each, at a round's end",
      at: "handed",
      trigger: { task: "endRound" },
      links: [
        { name: "doesn't hold the initiative", holds: (g, seat) => g.initiative !== seat },
        { name: "seized it or is surpassing this round", holds: (g, seat) => g.seized === seat || (g.seized === null && g.surpass?.[0] === seat) },
      ],
      per: () => 1,
    },
    {
      name: "Ambitions won without Outrage for them: 2 each",
      at: "won",
      trigger: { task: "endChapter" },
      links: [{ name: "an ambition is declared", holds: (g) => boxes(g).length > 0 }, leads, winning, { name: "is winning one without Outrage for it", holds: (g, seat) => clean(g, seat) > 0 }],
      per: (g) => 2 * boxes(g).length,
    },
  ],
  "F6|2": [
    {
      name: "Show Your Leadership: 1 a card led",
      at: "apply",
      via: ["lead"],
      trigger: { task: "endRound" },
      links: [
        {
          name: "leads next round",
          holds: (g, seat) => (g.seized !== null ? g.seized : (g.surpass?.[0] ?? g.initiative)) === seat,
          /** The initiative, once. */
          grant: (g, seat) => void (g.initiative = seat),
        },
      ],
      per: () => 1,
    },
    {
      name: "Burnish Your Image: 1 a Guild card, as People's Hero clears Outrage",
      at: "apply",
      via: ["calm"],
      trigger: { offered: "lead", ok: (o) => o.kind === "lead" && o.declare !== null },
      links: [
        { name: "has People's Hero", holds: (g, seat) => g.knows(seat, "F617") },
        { name: "has Outrage", holds: (g, seat) => g.players[seat].outrage.length > 0 },
        {
          name: "has more Guild cards of an Outrage type than each Rival",
          holds: (g, seat) => hero(g, seat),
          /** Guild cards of each Outrage type from the Court deck, until it has more than each Rival. */
          grant: (g, seat) => {
            const p = g.players[seat];
            const cards = (q: typeof p, r: string) => q.guild.filter((c) => c.suit === r).length;
            for (const r of p.outrage)
              for (
                let i = g.courtDeck.findIndex((c) => c.kind === "guild" && c.suit === r);
                i >= 0 && g.players.some((q) => q !== p && cards(q, r) >= cards(p, r));
                i = g.courtDeck.findIndex((c) => c.kind === "guild" && c.suit === r)
              )
                p.guild.push(g.courtDeck.splice(i, 1)[0]);
          },
        },
      ],
      per: (g, seat) => g.players[seat].guild.length,
    },
  ],
} satisfies Sheets;
