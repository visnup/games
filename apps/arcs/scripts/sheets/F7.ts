/** The Admiral. */
import type { Campaign } from "../../src/campaign.ts";
import { isGate, SLOTS, SYSTEMS } from "../../src/map.ts";
import { regent, winning, type Link, type Sheets, leads } from "./links.ts";

const ports = (g: Campaign, seat: number) => {
  let k = 0;
  for (let s = 0; s < SYSTEMS; s++) if (g.starports(s, seat) && g.loose(s, seat)) k++;
  return k;
};

const empire = (g: Campaign) => {
  let k = 0;
  for (let s = 0; s < SYSTEMS; s++) if (!isGate(s) && g.fresh[s][g.E]) k++;
  return k;
};
/** Makes `seat` a Regent once. */
const made: Link = { ...regent, grant: (g, seat) => void (g.regent[seat] = true) };

export default {
  "F7|1": [
    {
      name: "Use Imperial Foundries: 1 a Loyal starport with a fresh Loyal ship, at each Edict",
      at: "placed",
      via: ["foundry"],
      trigger: { task: "edicts" },
      links: [
        { name: "Use Imperial Foundries is in play", holds: (g, seat) => g.laws.includes("F703") && g.players[seat].guild.some((c) => c.id === "F702") },
        regent,
        {
          name: "has a Loyal starport with a fresh Loyal ship",
          holds: (g, seat) => ports(g, seat) > 0,
          /** Up to 3 starports, each with a fresh ship, on planets with a free slot and no other ships. */
          grant: (g, seat) => {
            for (let built = 0, s = 0; s < SYSTEMS && built < 3; s++) {
              const free = g.buildings[s].findIndex((b, i) => !b && i < SLOTS[s]);
              const p = g.players[seat];
              if (free < 0 || p.starports <= 0 || p.ships <= 0 || g.fresh[s].some((k, o) => k && o !== seat)) continue;
              g.buildings[s][free] = { owner: seat, kind: "starport", damaged: false };
              p.starports--;
              if (!g.fresh[s][seat]) {
                g.fresh[s][seat]++;
                p.ships--;
              }
              built++;
            }
          },
        },
        leads,
        winning,
        { name: "Imperial ships are in supply", holds: (g) => g.imperial > 0 },
      ],
      per: (g) => Math.min(3, g.imperial),
    },
    {
      name: "Escalation and others' placements: 1 an Imperial ship placed",
      at: "placed",
      via: ["requisition", "prelude"],
      trigger: { offered: "requisition" },
      links: [regent, leads, winning],
      per: (g) => Math.min(4, g.imperial),
    },
    {
      name: "Trophies taken attacking with Imperial ships: 1 each",
      at: "trophy",
      trigger: { offered: "battle", ok: (o, g) => o.kind === "battle" && !!o.imperial && o.defender >= g.n },
      links: [regent],
      per: () => 1,
    },
  ],
  "F7|2": [
    {
      name: "Expand the Navy's Holdings: 1 a planet the Empire controls, at a chapter's end",
      at: "chapterEnd",
      trigger: { task: "endChapter" },
      links: [made, { name: "the Empire controls a planet", holds: (g) => empire(g) > 0 }],
      per: (g) => empire(g),
    },
    {
      name: "Crush the Empire's Foes: 2 an Outlaw piece taken as a Trophy in battle",
      at: "trophy",
      trigger: { offered: "battle", ok: (o, g) => o.kind === "battle" && o.defender < g.n && !g.regent[o.defender] },
      links: [made],
      per: () => 2,
    },
    {
      name: "Dominate Rival Regents: 2 a Regent agent captured securing",
      at: "dominate",
      via: ["secure"],
      trigger: { offered: "secure", ok: (o, g) => o.kind === "secure" && g.court[o.card]?.agents.some((k, s) => k > 0 && g.regent[s] && s !== g.turn?.seat) },
      links: [made],
      per: (g, seat) => 2 * Math.max(0, ...g.court.map((c) => c.agents.reduce((x, k, s) => x + (s !== seat && g.regent[s] ? k : 0), 0))),
    },
    {
      name: "Dominate Rival Regents: 2 a Regent agent captured taxing",
      at: "dominate",
      via: ["tax"],
      trigger: { offered: "tax", ok: (o, g) => o.kind === "tax" && g.buildings[o.system][o.slot]!.owner < g.n && g.regent[g.buildings[o.system][o.slot]!.owner] && g.buildings[o.system][o.slot]!.owner !== g.turn?.seat },
      links: [made],
      per: () => 2,
    },
  ],
} satisfies Sheets;
