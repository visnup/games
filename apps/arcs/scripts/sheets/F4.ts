/** The Advocate. */
import type { Campaign } from "../../src/campaign.ts";
import { ACTIONS } from "../../src/cards.ts";
import { placing, type Link, type Sheets, leads } from "./links.ts";

const overseers: Link = { name: "has Guild Overseers", holds: (g, seat) => g.players[seat].guild.some((c) => c.id === "F403") };
const DISCARDS = /Prelude:\**\s*You may discard this/;
const discarding = (g: Campaign, seat: number) => g.players[seat].guild.filter((c) => DISCARDS.test(c.text)).length;
/** Court cards Recover can attach to: no agents and nothing attached. */
const open = (g: Campaign) => g.court.filter(({ card, agents }) => !agents.some(Boolean) && !g.attachments.some((x) => x.under === card)).length;
const guilds = (g: Campaign) => g.courtDiscard.filter((c) => c.kind === "guild").length;
const suits = (g: Campaign, seat: number) => new Set(g.players[seat].guild.map((c) => c.suit)).size;
const fewer = (g: Campaign, seat: number) => g.players.filter((p) => p.guild.length < g.players[seat].guild.length).length;
/** Move actions the turn's card and Fuel could pay for. */
const moves = (g: Campaign, seat: number) => {
  const t = g.turn;
  const p = g.players[seat];
  return (t?.seat === seat && t.suit && ACTIONS[t.suit].includes("move") ? t.pips : 0) + g.holding(p.seat, "fuel");
};

/** A Court card with one attached, by its index in the row. */
const waiting = (g: Campaign) => g.court.flatMap(({ card }, i) => (g.attachments.some((x) => x.under === card && x.card.kind === "guild" && DISCARDS.test(x.card.text)) ? [i] : []));

export default {
  "F4|1": [
    {
      name: "Where a recovered card waits (no spaces of its own)",
      at: "-",
      trigger: { turn: true },
      links: [
        overseers,
        { name: "one is attached under a Court card", holds: (g) => waiting(g).length > 0 },
        { name: "we have an agent on that card", holds: (g, seat) => waiting(g).some((i) => g.court[i].agents[seat] > 0) },
        { name: "we have the most agents there", holds: (g, seat) => waiting(g).some((i) => g.court[i].agents.every((k, s) => s === seat || k < g.court[i].agents[seat])) },
      ],
      per: () => 0,
    },
    {
      name: "Influence offered on a card where a recovered card waits (no spaces of its own)",
      at: "-",
      trigger: { offered: "influence", ok: (o, g) => o.kind === "influence" && waiting(g).includes(o.card) },
      links: [],
      per: () => 0,
    },
    {
      name: "Guild Preludes that discard their card: 3 each",
      at: "prelude",
      trigger: { turn: true },
      links: [
        overseers,
        {
          name: "one is in reach: the Court discard pile's top Guild card, or one in the Court row or attached there",
          holds: (g) =>
            DISCARDS.test(g.courtDiscard.findLast((c) => c.kind === "guild")?.text ?? "") ||
            g.court.some((c) => c.card.kind === "guild" && DISCARDS.test(c.card.text)) ||
            g.attachments.some((x) => x.card.kind === "guild" && DISCARDS.test(x.card.text)),
        },
        {
          name: "has a Guild card whose Prelude discards it",
          holds: (g, seat) => discarding(g, seat) > 0,
          grant: (g, seat) => {
            for (let i = g.courtDeck.length - 1; i >= 0 && discarding(g, seat) < 2; i--) {
              const c = g.courtDeck[i];
              if (c.kind === "guild" && DISCARDS.test(c.text)) g.players[seat].guild.push(g.courtDeck.splice(i, 1)[0] as never);
            }
          },
        },
        leads,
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
        {
          name: "a Guild card is in the Court discard pile",
          holds: (g) => guilds(g) > 0,
          /** 3 Guild cards from the Court deck to its discard pile. */
          grant: (g) => {
            for (let i = g.courtDeck.length - 1, k = 0; i >= 0 && k < 3; i--) if (g.courtDeck[i].kind === "guild" && g.courtDeck[i].id !== "F403") (g.courtDiscard.push(...g.courtDeck.splice(i, 1)), k++);
          },
        },
        { name: "a Court card has no agents and nothing attached", holds: (g) => open(g) > 0 },
        leads,
        placing,
        { name: "has a Move action this turn", holds: (g, seat) => moves(g, seat) > 0 },
      ],
      per: (g, seat) => 2 * Math.max(1, Math.min(moves(g, seat), guilds(g), open(g))),
    },
  ],
  /** Both advance in `secondEnd` in one call, so the funnel puts all their spaces on the first. */
  "F4|2": [
    {
      name: "Connect with the Guilds, at a chapter's end: 1 a suit of Guild card held (spaces of both sources)",
      at: "chapterEnd",
      trigger: { task: "endChapter" },
      links: [
        { name: "has a Guild card", holds: (g, seat) => suits(g, seat) > 0 },
        {
          name: "has Guild cards of 3 suits",
          holds: (g, seat) => suits(g, seat) >= 3,
          /** A Guild card of each missing suit from the Court deck, once. */
          grant: (g, seat) => {
            const p = g.players[seat];
            for (let i = g.courtDeck.length - 1; i >= 0; i--) {
              const c = g.courtDeck[i];
              if (c.kind === "guild" && !p.guild.some((x) => x.suit === c.suit)) p.guild.push(g.courtDeck.splice(i, 1)[0] as never);
            }
          },
        },
      ],
      per: suits,
    },
    {
      name: "Improve Your Standing, at a chapter's end: 1 a Rival with fewer Guild cards (counted above)",
      at: "chapterEnd",
      trigger: { task: "endChapter" },
      links: [{ name: "has more Guild cards than a Rival", holds: (g, seat) => fewer(g, seat) > 0 }],
      per: fewer,
    },
  ],
} satisfies Sheets;
