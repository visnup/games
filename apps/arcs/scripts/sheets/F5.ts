/** The Caretaker. */
import type { Campaign } from "../../src/campaign.ts";
import { lores as count } from "../../src/fates.ts";
import { winning, type Link, type Sheets, leads } from "./links.ts";

const golems = (g: Campaign, seat: number) => g.golems.filter((x) => x.seat === seat);
const lores = (g: Campaign) => g.court.filter((c) => c.card.kind === "lore" || g.attachments.some((x) => x.under === c.card && x.card.kind === "lore"));
const lore = (p: Campaign["players"][number]) => count(p.lore);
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
  "F5|2": [
    {
      name: "Collect the Galaxy's Knowledge: 2 a lore card secured",
      at: "learn",
      trigger: { turn: true },
      links: [
        { name: "a lore card is in the Court", holds: (g) => lores(g).length > 0 },
        { name: "has an agent on a lore card", holds: (g, seat) => lores(g).some((c) => c.agents[seat] > 0) },
        {
          name: "has the most agents on a lore card",
          holds: (g, seat) => lores(g).some((c) => c.agents[seat] > 0 && c.agents.every((k, o) => o === seat || k < c.agents[seat])),
          /** Agents from supply onto each lore card, 1 more than any Rival's. */
          grant: (g, seat) => {
            for (const c of lores(g)) {
              const k = Math.max(0, ...c.agents.filter((_, o) => o !== seat)) + 1 - c.agents[seat];
              if (k <= 0 || g.players[seat].agents < k) continue;
              g.players[seat].agents -= k;
              c.agents[seat] += k;
            }
          },
        },
      ],
      per: (g) => 2 * lores(g).length,
    },
    {
      name: "Transfer Lore in a Summit: 1 a lore card a Rival gives",
      at: "deal",
      trigger: { offered: "ask", ok: (o) => o.kind === "ask" && o.deal?.a === "lore" },
      links: [],
      per: () => 1,
    },
    {
      name: "Build the Largest Collection: 1 a Rival with fewer lore cards, at a chapter's end",
      at: "secondEnd",
      trigger: { task: "endChapter" },
      links: [
        { name: "has a lore card", holds: (g, seat) => lore(g.players[seat]) > 0 },
        { name: "has more lore cards than a Rival", holds: (g, seat) => g.players.some((p) => lore(p) < lore(g.players[seat])) },
      ],
      per: (g) => g.n - 1,
    },
  ],
} satisfies Sheets;
