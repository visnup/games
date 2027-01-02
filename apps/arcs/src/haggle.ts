import type { Campaign, Deal } from "./campaign.ts";
import { dealt } from "./describe.ts";
import { agrees, outlook } from "./fated.ts";
import type { Decision } from "./game.ts";
import { propose } from "./propose.ts";

/** A trade on the table: what the person gives, and what the bot does. */
export type Trade = { give: Deal[]; get: Deal[] };
/** What changed from one trade to the next: dropped from a side, added to it, or both. */
export type Change = { side: "give" | "get"; less?: Deal; more?: Deal };
/** A bot's answer. A counter with no `change` is a trade of its own. */
export type Reply = { says: "deal" } | { says: "counter"; trade: Trade; change?: Change; last: boolean } | { says: "no" };

/** How many times a bot answers a trade with another before it walks away. */
export const PATIENCE = 3;
/** How much the person's gain counts beside the bot's own in what it asks for, by round: it gives ground. */
const GIVES = [0.25, 1, 4];
const who = (s: number) => `seat ${s}`;

/** One thing said over a trade between seats `from` and `to`, before pick `n`: an offer, a question with a side empty, yes, or no. `trade.give` is what `from` gives. */
export type Line = { seat: number; n: number; says: "offer" | "ask" | "deal" | "no"; trade: Trade; change?: Change; last?: boolean };
export type Talk = { from: number; to: number; lines: Line[] };

/** Every trade one change away: something more or less on a side, or one thing for another. With a side empty, only what could fill it. */
function near(g: Campaign, me: number, to: number, { give, get }: Trade): { trade: Trade; change?: Change }[] {
  const out: { trade: Trade; change?: Change }[] = [];
  const name = (side: "give" | "get", d: Deal) => dealt(g, side === "give" ? me : to, d, who);
  const sides = { give, get };
  const more = (side: "give" | "get", trade: Trade) => {
    const parts = [...trade.give.map((d) => ({ by: me, d })), ...trade.get.map((d) => ({ by: to, d }))];
    return side === "give" ? g.beside(me, to, parts) : g.beside(to, me, parts);
  };
  for (const side of ["give", "get"] as const) {
    if (!sides[side === "give" ? "get" : "give"].length) continue;
    for (const d of more(side, sides)) out.push({ trade: { ...sides, [side]: [...sides[side], d] }, change: { side, more: d } });
    sides[side].forEach((less, i) => {
      const trade = { ...sides, [side]: sides[side].toSpliced(i, 1) };
      if (trade[side].length) out.push({ trade, change: { side, less } });
      for (const d of more(side, trade)) if (name(side, d) !== name(side, less)) out.push({ trade: { ...trade, [side]: [...trade[side], d] }, change: { side, less, more: d } });
    });
  }
  return out;
}

/** Every trade of one thing for one thing. */
const singles = (g: Campaign, me: number, to: number) => g.deals(me, to).flatMap((give) => g.deals(to, me).map((get) => ({ trade: { give: [give], get: [get] } })));

/** What bot `to` says to the trade `decision`'s seat puts to it, in its `round`th answer from 0. `open` asks it to fill the empty side. */
export function haggle(g: Campaign, decision: Decision, to: number, trade: Trade, round: number, open = false): Reply {
  const me = decision.seat;
  const base: number[][] = [];
  const weigh = (trade: Trade) => {
    const put = propose(g, decision, to, [trade.give, trade.get], who);
    if (put?.decision?.seat !== to) return null;
    const { game, decision: answer } = put;
    const [yes, no] = [true, false].map((k) => answer.options.findIndex((c) => c.kind === "answer" && c.accept === k));
    const gains: number[][] = [];
    const upTo = (n: number) => {
      for (let i = gains.length; i < n; i++) {
        base[i] ??= outlook(game, no, i + 1, [to, me]);
        gains.push(outlook(game, yes, i + 1, [to, me]).map((x, k) => x - base[i][k]));
      }
      return [0, 1].map((k) => gains.reduce((x, y) => x + y[k], 0) / n);
    };
    // the bot's own `answer` weighs 16 deals
    const takes = () => (
      upTo(16),
      agrees(
        game,
        gains.map((x) => x[0]),
      )
    );
    return { upTo, takes };
  };
  if (!open && weigh(trade)?.takes()) return { says: "deal" };
  if (round >= PATIENCE) return { says: "no" };
  // it opens greedy, then offers only what it thinks is good for both
  const fair = (gain: number[]) => round === 0 || gain[1] > 0;
  const worth = ([bot, person]: number[]) => bot + GIVES[round] * person;
  const choose = (trades: { trade: Trade; change?: Change }[], deals: number) => {
    const ranked = trades
      .flatMap((x) => {
        const w = weigh(x.trade);
        return w ? [{ ...x, ...w, gain: w.upTo(deals) }] : [];
      })
      .filter((x) => x.gain[0] > 0 && fair(x.gain))
      .sort((a, b) => worth(b.gain) - worth(a.gain));
    const found = ranked.slice(0, 8).filter((x) => x.takes() && fair(x.upTo(16)));
    return found.sort((a, b) => worth(b.upTo(16)) - worth(a.upTo(16)))[0];
  };
  const best = choose(near(g, me, to, trade), 4) ?? choose(singles(g, me, to), 2);
  return best ? { says: "counter", trade: best.trade, change: best.change, last: round === PATIENCE - 1 } : { says: "no" };
}
