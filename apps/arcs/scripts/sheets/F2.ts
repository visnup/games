/** The Founder. */
import type { Campaign } from "../../src/campaign.ts";
import { SYSTEMS } from "../../src/map.ts";
import { winning, type Link, type Sheets, leads } from "./links.ts";

const controlled = (g: Campaign, seat: number) => {
  let k = 0;
  for (let s = 0; s < SYSTEMS; s++) if (g.controller(s) === seat) k++;
  return k;
};
const common = (g: Campaign) => (g.commonwealth ? g.players.reduce((x, p, s) => x + (g.members[s] ? g.count(g.commonwealth!, p) : 0), 0) : 0);
const rest = (g: Campaign) => (g.commonwealth ? [...g.players.flatMap((p, s) => (g.members[s] ? [] : [g.count(g.commonwealth!, p)])), g.neutral?.[g.commonwealth] ?? 0] : []);
const free = (g: Campaign) => {
  let k = 0;
  for (let s = 0; s < SYSTEMS; s++) if (!g.fresh[s][g.E]) for (const b of g.buildings[s]) if (b?.owner === g.F && b.kind === "city") k++;
  return k;
};
const outlaw: Link = { name: "is an Outlaw", holds: (g, seat) => !g.regent[seat], grant: (g, seat) => g.outlaw(seat) };

export default {
  "F2|1": [
    {
      name: "Ambitions won as an Outlaw: 3 each",
      at: "won",
      trigger: { task: "endChapter" },
      links: [outlaw, { name: "an ambition is declared", holds: (g) => g.markers.some((m) => m.box) }, leads, winning],
      per: (g) => 3 * new Set(g.markers.flatMap((m) => (m.box ? [m.box] : []))).size,
    },
    {
      name: "Systems controlled at a chapter's end as an Outlaw: 1 each",
      at: "chapterEnd",
      trigger: { task: "endChapter" },
      links: [outlaw, { name: "controls a system", holds: (g, seat) => controlled(g, seat) > 0 }],
      per: controlled,
    },
  ],
  "F2|2": [
    {
      name: "Commonwealth wins its ambition: 2 a Member",
      at: "share",
      trigger: { task: "endChapter" },
      links: [
        { name: "the Commonwealth marker is on a declared ambition", holds: (g) => g.commonwealth !== null },
        { name: "the Commonwealth has a Member", holds: (g) => g.members.some(Boolean) },
        { name: "the Commonwealth's Members count more than each non-Member, alone", holds: (g) => common(g) > 0 && rest(g).every((k) => k < common(g)) },
      ],
      per: (g) => 2 * g.members.filter(Boolean).length,
    },
    {
      name: "Free cities at a chapter's end outside Empire-controlled systems: 1 each",
      at: "secondEnd",
      trigger: { task: "endChapter" },
      links: [{ name: "a Free city stands outside Empire-controlled systems", holds: (g) => free(g) > 0 }],
      per: free,
    },
  ],
} satisfies Sheets;
