/**
 * Source sheets for `funnel.ts`: each way a Fate's objective advances in an Act, from its card text.
 * A source names the `Campaign` method that calls `advance` (`at`), optionally only under a choice
 * kind or task (`via`), the event that gives it a chance (`trigger`), and the chain of links that
 * must hold at the trigger for it to pay. `per` is the most spaces one trigger could give if every
 * link held, read off the card. A link's `grant` makes it true for the whole Act, for `--grant`.
 */
import type { Campaign } from "../src/campaign.ts";
import type { Choice } from "../src/game.ts";
import { SLOTS, SYSTEMS } from "../src/map.ts";

export type Link = { name: string; holds: (g: Campaign, seat: number) => boolean; grant?: (g: Campaign, seat: number) => void };
/** `turn` fires at the start of each of the seat's turns. */
export type Trigger = { task: string } | { turn: true } | { offered: Choice["kind"]; ok?: (o: Choice, g: Campaign) => boolean } | { chapter: true };
export type Source = { name: string; at: string; via?: string[]; trigger: Trigger; links: Link[]; per: (g: Campaign, seat: number) => number };

const ports = (g: Campaign, seat: number) => {
  let k = 0;
  for (let s = 0; s < SYSTEMS; s++) if (g.starports(s, seat) && g.loose(s, seat)) k++;
  return k;
};
const regent: Link = { name: "is a Regent", holds: (g, seat) => g.regent[seat] };
/** Makes `placing` true for `seat` in this campaign only. */
const placing: Link = {
  name: "is in first or second place for a declared ambition",
  holds: (g, seat) => g.placing(seat),
  grant: (g, seat) => {
    const was = g.placing.bind(g);
    g.placing = (s: number) => s === seat || was(s);
  },
};
const overseers: Link = { name: "has Guild Overseers", holds: (g, seat) => g.players[seat].guild.some((c) => c.id === "F403") };
const discarding = (g: Campaign, seat: number) => g.players[seat].guild.filter((c) => /Prelude:\**\s*You may discard this/.test(c.text)).length;

/** Makes `winning` true for `seat` in this campaign only. */
const winning: Link = {
  name: "is winning a declared ambition",
  holds: (g, seat) => g.winning(seat),
  grant: (g, seat) => {
    const was = g.winning.bind(g);
    g.winning = (s: number) => s === seat || was(s);
  },
};

const COUNTS: Record<string, readonly string[]> = { tycoon: ["material", "fuel"], tyrant: [], warlord: ["weapon"], keeper: ["relic"], empath: ["psionic"] };
/** Declared ambitions `seat` is winning without Outrage for what they count. */
const clean = (g: Campaign, seat: number) => g.markers.filter((m) => m.box && g.places(m.box)[seat] === 1 && !COUNTS[m.box].some((r) => g.players[seat].outrage.includes(r as never))).length;

export const SHEETS: Record<string, Source[]> = {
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
      links: [regent, winning],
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
};
