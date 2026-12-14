/** The Partisan. */
import type { Campaign } from "../../src/campaign.ts";
import { COUNTS, type Sheets } from "./links.ts";

/** Declared ambitions `seat` is winning without Outrage for what they count. */
const clean = (g: Campaign, seat: number) => g.markers.filter((m) => m.box && g.places(m.box)[seat] === 1 && !COUNTS[m.box].some((r) => g.players[seat].outrage.includes(r as never))).length;

export default {
  "F6|1": [
    {
      name: "Getting the initiative: 1 each",
      at: "handed",
      trigger: { turn: true },
      links: [{ name: "doesn't hold the initiative", holds: (g, seat) => g.initiative !== seat }],
      per: () => 1,
    },
    {
      name: "Ambitions won without Outrage for them: 2 each",
      at: "won",
      trigger: { task: "endChapter" },
      links: [
        { name: "an ambition is declared", holds: (g) => g.markers.some((m) => m.box) },
        { name: "is winning a declared ambition", holds: (g, seat) => g.winning(seat) },
        { name: "is winning one without Outrage for it", holds: (g, seat) => clean(g, seat) > 0 },
      ],
      per: (g) => 2 * g.markers.filter((m) => m.box).length,
    },
  ],
} satisfies Sheets;
