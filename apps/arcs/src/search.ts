import { scoreFast } from "kit/trees.ts";
import { type Decision, Game, mulberry32, type Policy, shuffle } from "./game.ts";
import { actionForest as actions, forest, hard } from "./hard.ts";
import { ACTION, actionRows, candidates, isAction, isCards, OPTION, rows } from "./learned.ts";
import type { Campaign } from "./campaign.ts";
import { AMBITIONS, byHand, type Card } from "./cards.ts";
import type { Court } from "./court.ts";
import { chance } from "./chance.ts";
import { defaultPolicy, wasted } from "./players.ts";
import { cluster, isGate, SYSTEMS } from "./map.ts";

const byCard = (a: Card, b: Card) => byHand(a, b) || a.pips - b.pips || +!!a.event - +!!b.event;
const byId = (a: Court, b: Court) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

/** Every order of `xs`, sorted first so the result doesn't depend on their order. */
const permutations = <T>(xs: T[]): T[][] => {
  const sorted = xs.toSorted();
  return sorted.length <= 1 ? [sorted] : sorted.flatMap((x, i) => permutations([...sorted.slice(0, i), ...sorted.slice(i + 1)]).map((rest) => [x, ...rest]));
};

/**
 * A copy of `g` as `seat` sees it: the other hands, the unseen discards and the other seats'
 * face-down cards played this round dealt again, the Court deck shuffled, and its own dice.
 */
export function redeal(g: Game, seat: number, seed: number) {
  const c = g.clone();
  c.exact = false;
  c.rng = mulberry32(seed);
  const seen = new Set(c.seen);
  // a Mandate's back names its owner, so everyone knows who still holds one
  const known = new Set(((c as Partial<Campaign>).glimpsed ?? c.trove?.peeks ?? []).filter((x) => x.by === seat || x.by < 0).flatMap((x) => x.cards));
  const t = c.stack.at(-1);
  if (t?.t === "farseers" && t.seat === seat && t.of !== undefined) for (const x of c.players[t.of].hand) known.add(x);
  const kept = (x: Card) => !!x.mandate || known.has(x);
  const down = c.played.filter((x) => !x.up && x.seat !== seat && !x.card.mandate);
  // sorted first, so a redeal depends on what's hidden, not where
  const pool = shuffle(
    [...c.players.flatMap((p) => (p.seat === seat ? [] : p.hand.filter((x) => !kept(x)))), ...c.discard.filter((x) => !seen.has(x)), ...down.map((x) => x.card), ...(c.trove?.creed?.out ?? [])].sort(byCard),
    c.rng,
  );
  // nobody saw what the Lightbringer scrapped, only that it wasn't Faithful
  if (c.trove?.creed) {
    c.trove.creed.out = pool.filter((x) => !x.faithful).slice(0, 6);
    for (const x of c.trove.creed.out) pool.splice(pool.indexOf(x), 1);
  }
  for (const p of c.players) if (p.seat !== seat) p.hand = [...pool.splice(0, p.hand.filter((x) => !kept(x)).length), ...p.hand.filter(kept)];
  c.discard = c.discard.map((x) => (seen.has(x) ? x : pool.shift()!));
  for (const x of down) x.card = pool.shift()!;
  // Pragmatic Politics shows the top card, and nobody knows what Reach Politics scrapped
  const top = c.politics === "pragmatic" ? c.courtDeck.splice(0, 1) : [];
  const deck = shuffle([...c.courtDeck, ...(c.dropouts ?? [])].sort(byId), c.rng);
  if (c.dropouts) c.dropouts = deck.splice(0, c.dropouts.length);
  c.courtDeck = [...top, ...deck];
  const prophecy = c.artifact("KA10");
  if (prophecy?.secret && !prophecy.shown && prophecy.seat !== seat) prophecy.secret = AMBITIONS[Math.floor(c.rng() * AMBITIONS.length)];
  const k = c as Partial<Campaign>;
  if (k.loreDeck) k.loreDeck = shuffle(k.loreDeck.toSorted(byId), c.rng);
  // nobody knows the Pathfinder's Portal, only what the Clues say
  if (k.portal != null && !k.opened) {
    const clues = k.clues!;
    const fits = (s: number) => !isGate(s) && !c.blocked[s] && !clues.some((x) => x.system === s) && clues.every((x) => x.check === (cluster(s) === cluster(x.system) || s % 4 === x.system % 4));
    const planets = Array.from({ length: SYSTEMS }, (_, s) => s).filter(fits);
    if (planets.length) k.portal = planets[Math.floor(c.rng() * planets.length)];
  }
  // only the Conspirator sees its Conspiracies: any of 4 colors, each at most twice
  if (k.plots?.length && k.fate![seat] !== "F23") {
    const colors = shuffle([0, 0, 1, 1, 2, 2, 3, 3], c.rng);
    k.plots = k.plots.map((x, i) => ({ ...x, of: colors[i] }));
  }
  // nobody knows a Sleeping Golem's kind on the map
  const sleeping = k.golems?.filter((x) => !x.awake && x.system !== null) ?? [];
  if (sleeping.length > 1) {
    const kinds = shuffle(sleeping.map((x) => x.kind).sort(), c.rng);
    sleeping.forEach((x, i) => (x.kind = kinds[i]));
  }
  // only the Pirate knows its Haven, and the Rumors a seat has seen narrow it. The unseen Rumors' truth is drawn with it.
  if (k.haven != null && k.fate![seat] !== "F12") {
    const unseen = k.rumors!.filter((r) => !r.up && !r.agents[seat]);
    const orders = permutations(unseen.map((r) => r.says));
    const fits = (h: number, says: string[]) => unseen.every((r, i) => (says[i] === "cluster" ? cluster(r.system) === cluster(h) : says[i] === "symbol" ? r.system % 4 === h % 4 : true));
    const deals = Array.from({ length: SYSTEMS }, (_, s) => s)
      .filter((s) => (c as Campaign).hideout(s, seat))
      .flatMap((h) => orders.filter((says) => fits(h, says)).map((says) => ({ h, says })));
    if (deals.length) {
      const { h, says } = deals[Math.floor(c.rng() * deals.length)];
      k.haven = h;
      unseen.forEach((r, i) => (r.says = says[i] as typeof r.says));
    }
  }
  return c;
}

/**
 * Online Hard: at each decision it races options on up to `deals` redeals to the end of the
 * chapter, everyone playing the default after, scored by `chance`. At action decisions it races
 * the action model's top `k`, at card decisions Hard's top `cards`, and at any other of up to `rest` options
 * every one. It keeps the first, the models' or the default's own pick, unless the race drops it.
 */
export function search(k: number, deals: number, cards: number, rest: number): Policy {
  const options = (g: Game, d: Decision, pick: number) => {
    if (isCards(d)) {
      const xs = rows(g, d, pick);
      const s = scoreFast(forest, xs, xs[0].length - OPTION);
      const first = hard.choose(g, d);
      const others = [...d.options.keys()].filter((i) => i !== first).sort((a, b) => s[b] - s[a]);
      return [first, ...others].slice(0, cards);
    }
    if (!isAction(d)) return ["draft", "slip"].includes(d.options[0].kind) || d.options.length > rest ? [pick] : [pick, ...[...d.options.keys()].filter((i) => i !== pick && !wasted(g, d.options[i]))];
    const which = candidates(g, d, pick);
    const xs = actionRows(g, d, pick, which);
    const s = scoreFast(actions, xs, xs[0].length - ACTION);
    return which
      .map((i, j) => [i, s[j]])
      .sort((a, b) => b[1] - a[1])
      .slice(0, k)
      .map(([i]) => i);
  };
  return {
    choose(g: Game, d: Decision) {
      if (d.options.length < 2) return 0;
      const top = options(g, d, defaultPolicy.choose(g, d));
      if (top.length < 2) return top[0];
      const seed = Math.floor(g.rng() * 2 ** 31);
      const playout = (i: number, j: number) => {
        const c = redeal(g, d.seat, seed + j);
        c.policies = c.policies.map(() => defaultPolicy);
        try {
          c.decision();
          c.apply(d.options[i]);
          for (let e = c.decision(); e && c.chapter <= g.chapter; e = c.decision()) c.apply(e.options[defaultPolicy.choose(c, e)]);
        } catch {
          swallowed.n++;
          return 0;
        }
        return chance(c, d.seat);
      };
      let live = top.map((i) => ({ i, v: [] as number[] }));
      for (let j = 0; j < deals && live.length > 1; j += 8) {
        for (const o of live) for (let t = j; t < Math.min(j + 8, deals); t++) o.v.push(playout(o.i, t));
        if (live[0].v.length >= 16) live = drop(live);
      }
      return live.some((o) => o.i === top[0]) ? top[0] : best(live);
    },
  };
}

export const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

export const mean = (xs: number[]) => sum(xs) / xs.length;

/** The mean of `xs` and its standard error. */
export function spread(xs: number[]) {
  const m = mean(xs);
  return { mean: m, se: Math.sqrt(sum(xs.map((x) => (x - m) ** 2)) / (xs.length - 1) / xs.length) };
}

/**
 * Options race on shared redeals, 8 at a time. This drops each one 2 standard errors behind the
 * leader on their paired playouts, but the leader and those `keep` spares.
 */
export function drop<T extends { v: number[] }>(live: T[], keep: (o: T) => boolean = () => false) {
  const lead = live.reduce((a, b) => (sum(b.v) > sum(a.v) ? b : a));
  return live.filter((o) => {
    if (o === lead || keep(o)) return true;
    const { mean, se } = spread(o.v.map((x, t) => lead.v[t] - x));
    return mean < 2 * se;
  });
}

/** The option with the best mean playout. */
export const best = (live: { i: number; v: number[] }[]) => live.reduce((a, b) => (mean(b.v) > mean(a.v) ? b : a)).i;

/** Playouts that threw, which the searches score as lost. */
export const swallowed = { n: 0 };

export const expert = search(8, 64, 4, 12);
