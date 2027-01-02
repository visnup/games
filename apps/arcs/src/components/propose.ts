import type { Campaign, Deal } from "../campaign.ts";
import { dealt } from "../describe.ts";
import type { Choice, Decision } from "../game.ts";

/** The picks that propose `give` for `get` to `to`, past what's `made` of it, and the game once it's proposed. */
export function propose(game: Campaign, decision: Decision, to: number, [give, get]: [Deal[], Deal[]], who: (s: number) => string) {
  const g = game.clone() as Campaign;
  const picks: number[] = [];
  let d: Decision | null = decision;
  const step = (is: (c: Choice) => boolean) => {
    const i = d?.options.findIndex(is) ?? -1;
    if (i < 0) return false;
    picks.push(i);
    g.apply(d!.options[i]);
    d = g.decision();
    return true;
  };
  const same = (from: number, a: Deal | null, b: Deal | null) => (a && b ? dealt(game, from, a, who) === dealt(game, from, b, who) : a === b);
  const me = decision.seat;
  if (decision.options.some((c) => c.kind === "offer")) {
    const first = give[0] ?? null;
    if (!step((c) => c.kind === "offer" && c.to === to && same(me, c.deal, first))) return null;
    give = give.slice(1);
  }
  for (const x of give) if (!step((c) => c.kind === "add" && c.give && same(me, c.deal, x))) return null;
  for (const x of get.slice(0, -1)) if (!step((c) => c.kind === "add" && !c.give && same(to, c.deal, x))) return null;
  const last = get.at(-1) ?? null;
  return step((c) => c.kind === "ask" && same(to, c.deal, last)) ? { picks, game: g, decision: d as Decision | null } : null;
}
