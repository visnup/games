/** Types and links that more than one Fate's sheet uses. */
import type { Campaign } from "../../src/campaign.ts";
import { AMBITIONS, declarable } from "../../src/cards.ts";
import type { Choice } from "../../src/game.ts";

export type Link = { name: string; holds: (g: Campaign, seat: number) => boolean; grant?: (g: Campaign, seat: number) => void };
/** `turn` fires at the start of each of the seat's turns. `chapter` fires at each chapter's end, after scoring. */
export type Trigger = { task: string } | { turn: true } | { offered: Choice["kind"]; ok?: (o: Choice, g: Campaign) => boolean } | { chapter: true };
/** `part` matches the line an `advance` call names, where one method advances two lines. */
export type Source = { name: string; at: string; via?: string[]; part?: string; trigger: Trigger; links: Link[]; per: (g: Campaign, seat: number) => number };
export type Sheets = Record<string, Source[]>;

export const declared: Link = { name: "an ambition is declared", holds: (g) => g.markers.some((m) => m.box) };
/** First alone in an ambition, declared or not: whether being ahead is the gap, or declaring it. */
export const leads: Link = { name: "leads an ambition alone, declared or not", holds: (g, seat) => AMBITIONS.some((a) => g.places(a)[seat] === 1) };
const alone = (g: Campaign, seat: number) => AMBITIONS.filter((a) => g.places(a)[seat] === 1);
/** Why a led ambition isn't a won one, at each lead: whether the seat could have declared it. */
export const declaring: Source = {
  name: "Where declaring waits, at each lead offered (no spaces of its own)",
  at: "-",
  trigger: { offered: "lead" },
  links: [
    { name: "leads an ambition alone", holds: (g, seat) => alone(g, seat).length > 0 },
    { name: "none it leads alone is declared", holds: (g, seat) => alone(g, seat).every((a) => !g.markers.some((m) => m.box === a)) },
    { name: "a marker is free", holds: (g) => g.markers.some((m) => !m.box) },
    { name: "holds a card that declares one", holds: (g, seat) => g.players[seat].hand.some((c) => !c.event && declarable(c).some((a) => alone(g, seat).includes(a))) },
  ],
  per: () => 0,
};
export const regent: Link = { name: "is a Regent", holds: (g, seat) => g.regent[seat] };
/** Makes `placing` true for `seat` in this campaign only. */
export const placing: Link = {
  name: "is in first or second place for a declared ambition",
  holds: (g, seat) => g.placing(seat),
  grant: (g, seat) => {
    const was = g.placing.bind(g);
    g.placing = (s: number) => s === seat || was(s);
  },
};
/** Makes `winning` true for `seat` in this campaign only. */
export const winning: Link = {
  name: "is winning a declared ambition",
  holds: (g, seat) => g.winning(seat),
  grant: (g, seat) => {
    const was = g.winning.bind(g);
    g.winning = (s: number) => s === seat || was(s);
  },
};
export const COUNTS: Record<string, readonly string[]> = { tycoon: ["material", "fuel"], tyrant: [], warlord: ["weapon"], keeper: ["relic"], empath: ["psionic"] };
