/** The Partisan. */
import type { Campaign } from "../../src/campaign.ts";
import { AMBITIONS } from "../../src/cards.ts";
import { COUNTS, winning, type Sheets, leads } from "./links.ts";

const boxes = (g: Campaign) => AMBITIONS.filter((a) => g.markers.some((m) => m.box === a));
/** Declared ambitions `seat` is winning without Outrage for what they count. */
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
} satisfies Sheets;
