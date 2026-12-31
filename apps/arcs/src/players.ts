import { type Ambition, AMBITIONS, type Card, declarable } from "./cards.ts";
import { type Choice, type Decision, Game, type Of, type Policy, RAID, randomPolicy, type Target } from "./game.ts";
import { isGate, type Resource, RESOURCES, SLOTS } from "./map.ts";

/** Picks an option by index, or passes the decision on with undefined. */
export type Step = (game: Game, d: Decision) => number | undefined;

/** The option of `kind` with the highest `score`, the first on ties, skipping a null score. */
export function best<K extends Choice["kind"]>(d: Decision, kind: K, score: (c: Of<K>) => number | null): number | undefined {
  let pick: number | undefined;
  let top = -Infinity;
  for (let i = 0; i < d.options.length; i++) {
    const c = d.options[i];
    if (c.kind !== kind) continue;
    const x = score(c as Of<K>);
    if (x !== null && x > top) [pick, top] = [i, x];
  }
  return pick;
}

const AMBITION: Record<Resource, Ambition | null> = { material: "tycoon", fuel: "tycoon", weapon: null, relic: "keeper", psionic: "empath" };

/** Ambitions with a marker on them this chapter. */
const declared = (g: Game) => g.markers.flatMap((m) => (m.box && AMBITIONS.includes(m.box as Ambition) ? [m.box as Ambition] : []));

/** Whether `seat` alone has the most of `a`, the 2-player neutral count included. */
export function ahead(g: Game, seat: number, a: Ambition) {
  const mine = g.count(a, seat);
  return mine > 0 && mine > (g.neutral?.[a] ?? 0) && g.players.every((q) => q.seat === seat || g.count(a, q.seat) < mine);
}

/** How much `seat` wants one more `r`: twice as much when its ambition is declared. */
export function want(g: Game, r: Resource) {
  const a = AMBITION[r];
  return a === null ? 0.5 : g.markers.some((m) => m.box === a) ? 2 : 1;
}

/** The ambitions a raid can take from. */
const STOCK: Ambition[] = ["tycoon", "keeper", "empath"];

/**
 * Warrior scores Empath, Elder Tyrant and Archivist Tycoon at second place's Power when first. So none declares it.
 * For holding the leader against the table at 4, 3 and 2 players (200,000 games each): Warrior
 * +0.6, +1.1 and +2.9 points, Elder +0.2, +1.8 and +2.0.
 */
export const inverted = (g: Game, seat: number, a: Ambition) => (a === "empath" && g.is(seat, "LEAD06")) || (a === "tyrant" && g.is(seat, "LEAD01")) || (a === "tycoon" && g.is(seat, "LEAD09"));

/** Rigid: whether `c` is a Pivot of the Brainbox's, who discards for it and gets a second action for a Copy. */
export const rigid = (g: Game, seat: number, c: Choice) => c.kind === "play" && c.mode === "pivot" && g.is(seat, "LEAD21");

/** Creative: the Poet's Pivot with the most pips, where the card outranks the lead card and has 2 or more. */
export const creative = (g: Game, d: Decision) => (g.is(d.seat, "LEAD18") ? best(d, "play", (c) => (c.mode === "pivot" && c.card.number > g.leadNumber && c.card.pips > 1 ? c.card.pips : null)) : undefined);

/** Expansionist: a starport the Imperator can build, at `system` if it can. Its starports uncover its building slots. */
export const expansionist = (g: Game, d: Decision, system?: number) => (g.is(d.seat, "LEAD17") ? best(d, "build", (c) => (c.piece !== "starport" ? null : +(c.system === system))) : undefined);

/** The Rival with the most Power. */
const leader = (g: Game, seat: number) => g.players.filter((q) => q.seat !== seat).sort((a, b) => b.power - a.power)[0].seat;

/** The order to spend action cards in when copying, the first soonest. */
const KEEP = ["mobilization", "construction", "administration", "aggression"];

/** The Court card `c` secures and the agents it takes: none with Pragmatic Politics' other card. */
export function prize(g: Game, c: Pick<Of<"secure">, "card" | "instead">) {
  const at = c.instead ?? c.card;
  return at === c.card && at >= 0 ? g.court[at] : g.seated(at < 0 ? g.courtDeck[0] : g.court[at].card);
}

/** What `seat` gains by taking the Court card `c` takes: its Rivals' agents, and its suit where an ambition wants it. */
const catches = (g: Game, seat: number, c: Pick<Of<"secure">, "card" | "instead">) => {
  const { card, agents } = prize(g, c);
  const rivals = agents.reduce((x, k, o) => x + (o === seat ? 0 : k), 0);
  return rivals + (card.kind === "guild" && card.suit ? 5 * (want(g, card.suit) - 1) : 0);
};

/** The artifacts worth stealing, the best first. */
const LOOT = ["KA10", "KA09", "KA01", "KA04", "KA07", "KA05", "KA06"];

/** `seat`'s Power over the best Rival's if the chapter ended now, with `more` added to its counts. */
export function margin(g: Game, seat: number, more: Partial<Record<Ambition, number>> = {}) {
  const power = g.players.map((p) => p.power);
  for (const a of AMBITIONS) {
    let [first, second] = [0, 0];
    for (const m of g.markers) if (m.box === a) [first, second] = [first + m.first, second + m.second];
    if (!first) continue;
    const counts = g.players.map((p) => g.count(a, p.seat) + (p.seat === seat ? (more[a] ?? 0) : 0));
    if (g.neutral) counts.push(g.neutral[a]);
    const most = Math.max(...counts);
    if (!most) continue;
    const next = Math.max(0, ...counts.filter((x) => x < most));
    const tied = counts.filter((x) => x === most).length > 1;
    const alone = next > 0 && counts.filter((x) => x === next).length === 1;
    power.forEach((_, s) => (power[s] += counts[s] === most ? (tied ? second : first) : !tied && alone && counts[s] === next ? second : 0));
  }
  return power[seat] - Math.max(...power.filter((_, s) => s !== seat));
}

const captives = (g: Game, seat: number) => g.players[seat].captives.reduce((x, k) => x + k, 0);

/** Prison Wardens' Execute: the fewest Captives to make Trophies for the best `margin`. */
function executes(g: Game, seat: number) {
  let [k, top] = [0, margin(g, seat)];
  for (let j = 1; j <= captives(g, seat); j++) {
    const m = margin(g, seat, { warlord: j, tyrant: -j });
    if (m > top) [k, top] = [j, m];
  }
  return k;
}

/** Prison Wardens' Pressgang: the Captives we have room to trade for resources without losing `margin`. */
function ransoms(g: Game, seat: number) {
  const now = margin(g, seat);
  const most = Math.min(captives(g, seat), g.empty(g.players[seat]));
  let k = 0;
  while (k < most && margin(g, seat, { tyrant: -k - 1 }) >= now) k++;
  return k;
}

/** What provoking `r` Outrage would cost `seat`: the resources and Guild cards it discards. */
const provoked = (g: Game, seat: number, r: Resource) => {
  const p = g.players[seat];
  return p.slots.filter((x) => x === r).length + p.guild.filter((x) => x.suit === r && !x.name.startsWith("Loyal")).length;
};
/** The most `r` Outrage would cost a Rival, less twice what it would cost `seat`. */
const outrageous = (g: Game, seat: number, r: Resource) => Math.max(...g.players.filter((q) => q.seat !== seat).map((q) => provoked(g, q.seat, r))) - 2 * provoked(g, seat, r);

const top = (g: Game) => g.stack[g.stack.length - 1];

/**
 * Each leader's and lore card's win rate less the average, in points, at 5, 4, 3 and 2 players: Hard in
 * every seat, drafting at random from the base game's and the pack's cards (`scripts/lore.ts`, 100,000
 * games each, 2026-12-24). LEAD17 to LEAD22 are from 12,000 to 35,000 games with artifacts
 * (`--artifacts`, 2026-12-26), and LEAD23 to LEAD26 from 40,000. With 2 lore cards each the values are about the same.
 */
export const WORTH: Record<string, [number, number, number, number]> = {
  LEAD01: [2.8, 4.2, 4.8, 3.7],
  LEAD02: [3.8, 2.7, 2.0, 1.8],
  LEAD03: [-1.6, -1.7, -0.9, 0.6],
  LEAD04: [2.8, 4.5, 3.9, 3.2],
  LEAD05: [-7.0, -5.9, -5.9, -14.7],
  LEAD06: [-4.3, -5.0, -3.4, -1.2],
  LEAD07: [-7.4, -11.3, -16.2, -19.1],
  LEAD08: [-2.1, -2.8, -3.6, -5.1],
  LEAD09: [-0.9, -3.8, -7.7, -2.5],
  LEAD10: [8.7, 7.1, 7.6, 8.2],
  LEAD11: [-1.9, 0.1, 2.7, 1.3],
  LEAD12: [-4.3, -0.4, -1.2, 0.8],
  LEAD13: [9.4, 10.8, 12.1, 8.3],
  LEAD14: [0.8, 0.1, -0.1, 5.5],
  LEAD15: [2.7, 2.0, 3.7, 7.0],
  LEAD16: [-1.4, -0.6, 2.3, 2.3],
  LEAD17: [-0.9, 2.6, 2.7, 3.6],
  LEAD18: [-0.4, -1.9, -3.5, -4.9],
  LEAD19: [5.9, 7.9, 6.6, 9.0],
  LEAD20: [-1.1, -1.4, 1.2, 7.4],
  LEAD21: [1.6, 6.0, 5.5, 6.7],
  LEAD22: [-9.8, -9.4, -9.6, -6.8],
  LEAD23: [1.4, 0.6, 1.7, 3.2],
  LEAD24: [-1.9, -3.7, -3.6, 0.4],
  LEAD25: [1.4, 2.5, 2.6, -1.6],
  LEAD26: [-3.2, -5.6, -4.8, -2.4],
  L01: [2.2, 2.5, 2.1, 1.0],
  L02: [-1.1, -1.7, -1.7, -1.1],
  L03: [-1.4, -1.7, -2.1, -2.9],
  L04: [-1.2, -1.2, -1.6, -1.4],
  L05: [-0.1, 0.7, 0.7, 1.5],
  L06: [-0.7, -1.3, -2.2, -1.5],
  L07: [1.6, 1.5, 1.5, 2.8],
  L08: [-1.0, -1.1, -1.5, 0.3],
  L09: [-0.9, -0.6, -1.9, -2.6],
  L10: [4.6, 4.1, 4.0, 3.4],
  L11: [-0.5, -1.0, -0.9, -2.1],
  L12: [3.0, 4.1, 4.2, 6.9],
  L13: [1.5, 2.0, 1.3, 3.1],
  L14: [-0.9, -1.6, -2.3, -1.4],
  L15: [-0.6, -0.7, -0.8, -0.3],
  L16: [-1.4, -1.4, -2.5, -1.9],
  L17: [-0.9, -2.3, -1.9, 0.1],
  L18: [-0.5, -1.3, -1.0, -0.3],
  L19: [1.3, 0.5, 1.4, 3.5],
  L20: [0.8, 0.0, -1.4, -0.8],
  L21: [2.6, 2.6, 3.4, 5.0],
  L22: [0.4, 0.2, -0.7, -0.9],
  L23: [1.9, 1.6, 2.2, 3.4],
  L24: [-1.5, -1.7, -2.8, -2.3],
  L25: [0.8, 0.7, 0.7, 1.8],
  L26: [-0.8, -0.8, -2.3, -1.5],
  L27: [-1.5, -1.9, -2.2, -1.4],
  L28: [0.8, 0.3, 1.1, 1.7],
};

export const STEPS = {
  /**
   * The Court cards' effects from here to `freedom`, each measured by one player with the step against a
   * table without it, on the same 40,000 deals at 4, 3 and 2 players. Prison Wardens: Execute when
   * more Trophies than Captives would gain Power at the chapter's end, +0.1 at each. Pressgang when 2
   * or more Captives aren't needed for Tyrant: +0.1, 0.0 and 0.0. Gatekeepers' Prelude and the
   * Cartels' lost up to 0.4 and 0.5, so no step plays those.
   */
  wardens(g, d) {
    return (
      best(d, "execute", () => (executes(g, d.seat) ? 0 : null)) ??
      best(d, "pressgang", () => (ransoms(g, d.seat) >= 2 ? 0 : null)) ??
      best(d, "captive", (c) => {
        if ((top(g) as { as: string }).as === "execute") return executes(g, d.seat) ? 0 : null;
        return c.resource && ransoms(g, d.seat) ? want(g, c.resource) : null;
      })
    );
  },
  /** Court Enforcers' Abduct, for 2 Captives or for Power at the chapter's end: a tie. */
  abduct(g, d) {
    return best(d, "abduct", (c) => {
      const k = g.court[c.card].agents.reduce((x, n, o) => x + (o === d.seat ? 0 : n), 0);
      const gain = margin(g, d.seat, { tyrant: k }) - margin(g, d.seat);
      return gain > 0 || k > 1 ? 10 * gain + k : null;
    });
  },
  /** Elder Broker's Trade, for a resource we want more: a tie. */
  trade(g, d) {
    return best(d, "trade", (c) => {
      const gain = want(g, c.as ?? g.planet(c.system)!) - want(g, c.give);
      return gain > 0 ? gain : null;
    });
  },
  /** Elder Broker's Prelude, with room for all 3 resources: 0.0, +0.2 and 0.0. */
  broker(g, d) {
    return best(d, "prelude", (c) => (c.card === "BC23" && !c.empty && !c.clear && g.empty(g.players[d.seat]) >= 3 ? 1 : null));
  },
  /** Farseers' swap: our lowest card for the highest in the hand of the Rival with the most Power. +0.2, +0.4 and +0.3. */
  farseers(g, d) {
    return best(d, "look", (c) => g.players[c.of].power) ?? best(d, "swap", (c) => (c.take.number - c.give.number >= 2 ? c.take.number - c.give.number : null));
  },
  /** Farseers' Prelude, to draw again for 2 or more cards numbered 1 or 2: +0.4, +0.3 and +0.2. */
  toss(g, d) {
    return (
      best(d, "prelude", (c) => (c.card === "BC17" && !c.empty && !c.clear && g.players[d.seat].hand.filter((x) => x.number <= 2).length > 1 ? 1 : null)) ??
      best(d, "toss", (c) => (c.card.number <= 2 ? -c.card.number : null))
    );
  },
  /** Lattice Spies' Prelude, seizing to declare an ambition we alone lead: 0.0, +0.1 and +0.2. */
  spies(g, d) {
    return best(d, "prelude", (c) => (c.card === "BC16" && !c.empty && !c.clear && g.markers.some((m) => !m.box) && g.players[d.seat].hand.some((x) => declarable(x).some((a) => ahead(g, d.seat, a))) ? 1 : null));
  },
  /** Outrage Spreads, on the type that costs a Rival the most and us little: +0.4, +0.5 and +0.7. */
  spreads(g, d) {
    if (top(g)?.t === "seize") return undefined;
    return best(d, "outrage", (c) => {
      const gain = outrageous(g, d.seat, c.resource);
      return gain > 1 ? gain : null;
    });
  },
  /** Song of Freedom, on a city of the Rival with the most Power, then seizing: 0.0, +0.1 and +0.1. */
  freedom(g, d) {
    return (
      best(d, "liberate", (c) => {
        const { owner } = g.buildings[c.system][c.slot]!;
        return owner === d.seat ? null : (g.players[owner]?.power ?? null);
      }) ?? best(d, "initiative", () => 0)
    );
  },
  /**
   * The new leaders' and artifacts' choices. In games with them, one player against a table of the
   * default, at 4, 3 and 2 players (20,000 to 40,000 games each, ±0.6). An extra action card over a
   * lore card: +4.6, +6.7 and +6.9 points. Oracle's Prescient: +0.6, +1.9 and +4.3. Holding Herald's
   * Trumpet, using it when we win at once or gain 8 Power on every Rival: -4.0 to +4.4 at 4.
   * Ancient Prophecy for Keeper over Tyrant: +0.6 to +5.5 at 4. Emperor's Writ and Glass Diadem
   * lost points at every threshold tried, and Crafty gained none.
   * A raid steals only an artifact in `LOOT`: +0.8, +1.3 and +1.5 (7,000 to 25,000 games each).
   *
   * The Fated Leaders' choices, on paired deals with that leader in play, at 4, 3 and 2 players (1,500 to
   * 4,900 games each). Seizing with the Seizing card when that Outrage costs nothing: +2.9, +4.2 and +3.9
   * points over never. Every Material and Fuel into Captives on a declaration: +1.5, +0.8 and +1.4 over
   * only for Tyrant, and never lost 3.8 at 4. Starting the Doctrine on Zeal: +2.5, +3.2 and +1.4 over
   * Wisdom. Which Seizing card comes next made no difference, and neither did Calculating.
   */
  trove(g, d) {
    if (!g.trove) return undefined;
    const { seat } = d;
    const t = top(g);
    const low = (c: Card) => -(10 * KEEP.indexOf(c.suit) + c.number);
    return (
      best(d, "gather", () => 0) ??
      best(d, "creed", (c) => (c.side === "zeal" ? 1 : 0)) ??
      best(d, "stoke", (c) => outrageous(g, seat, c.resource)) ??
      (t.t === "seize" ? best(d, "outrage", (c) => (provoked(g, seat, c.resource) ? null : 1)) : undefined) ??
      best(d, "slip", (c) => (t.t === "gathering" ? 3 * c.card.pips + c.card.number : low(c.card))) ??
      best(d, "prophesy", (c) => (c.ambition === "keeper" ? 1 : 0)) ??
      best(d, "inquire", (c) => (g.players[c.of].hand.length > 1 && c.suit === "aggression" ? g.players[c.of].hand.length : null)) ??
      best(d, "pilfer", (c) => (LOOT.includes(c.artifact) ? -LOOT.indexOf(c.artifact) : null)) ??
      best(d, "keep", (c) => want(g, c.resource)) ??
      best(d, "repatriate", (c) => (c.owner === seat ? 1 : 0) + (declared(g).includes(c.piece === undefined ? "tyrant" : "warlord") ? 2 : 0)) ??
      best(d, "prelude", (c) => {
        if (c.card !== "KA09") return null;
        const after = g.clone();
        after.log = undefined;
        after.apply(c);
        after.decision();
        if (after.over) return after.winner === seat ? 100 : null;
        const gains = after.players.map((q) => q.power - g.players[q.seat].power);
        const net = gains[seat] - Math.max(...gains.filter((_, o) => o !== seat));
        return net >= 8 ? net : null;
      }) ??
      best(d, "use", (c) => {
        switch (c.card) {
          case "KA01":
            return want(g, c.resource!);
          case "KA02":
            return g.chapter >= 3 ? 1 : null;
          case "KA03":
            return g.damaged.reduce((x, row) => x + row.reduce((y, k, o) => y + (o < g.n ? (o === seat ? -k : k) : 0), 0), 0) >= 2 ? 1 : null;
          case "KA04":
            return c.scrap ? 0 : 1;
          case "KA05":
          case "KA06":
            return want(g, c.card === "KA05" ? "relic" : "psionic") > 1 ? 1 : null;
          case "KA07":
          case "KA10":
            return 1;
          case "FL14":
            return c.count! + c.fuel!;
          default:
            return null; // KA08, KA11, LEAD26
        }
      })
    );
  },
  /**
   * Politics cards' choices, one player with the rule against a table without it, at 4, 3 and 2 players
   * (10,000 to 40,000 games each). Bloody: agents are Trophies only while Warlord is declared and
   * Tyrant isn't: +2.4, +3.1 and +3.2 points over a random split. Corrupt: a resource secures a
   * card, but not a Relic or Psionic whose ambition is declared: +0.7 and +1.5 at 4 and 2. Shifting to
   * take the lead on a card gained 0.8 at 4 and lost 0.7 and 0.9. Giving a resource to keep agents in
   * the Court gained nothing.
   */
  politics(g, d) {
    if (!g.politics) return undefined;
    const warlord = declared(g).includes("warlord") && !declared(g).includes("tyrant");
    return best(d, "hear", () => 0) ?? best(d, "trophies", (c) => (warlord ? c.count : -c.count));
  },
  /**
   * Draft the leader or lore card worth the most at this player count. Against the league with
   * Leaders & Lore, +10.2, +8.6 and +9.8 points at 4, 3 and 2 players for Medium, and +11.0, +7.6
   * and +6.5 for Hard (40,000 games each).
   */
  draft(g, d) {
    return best(d, "draft", (c) => WORTH[c.card][5 - g.n]);
  },
  /**
   * Lead a card that declares an ambition we alone lead, the one with the most pips. With 5 or 6
   * cards in hand, one we're tied for the lead in too, since early ambitions take the bigger markers.
   * With the secure and battle rules from the same strategy guides, +1.6, +2.7 and +1.8 points
   * against the league at 4, 3 and 2 players (80,000 games each).
   */
  declare(g, d) {
    return best(d, "lead", (c) => {
      if (!c.declare || inverted(g, d.seat, c.declare)) return null;
      const mine = g.count(c.declare, d.seat);
      const tied = mine > 0 && mine >= (g.neutral?.[c.declare] ?? 0) && g.players.every((q) => g.count(c.declare!, q.seat) <= mine);
      return ahead(g, d.seat, c.declare) || (tied && g.players[d.seat].hand.length >= 5) ? c.card.pips : null;
    });
  },
  /**
   * Lead the card with the most pips, without declaring. At 2 and 3 players, lead the highest card
   * instead: +1.6 and +1.8 points against the league (80,000 games). Hard leads higher cards than
   * Medium (`distill.ts`). At 4 players a higher card lost 0.8.
   */
  lead(g, d) {
    return best(d, "lead", (c) => (c.declare ? null : g.n < 4 ? 10 * c.card.number + c.card.pips : c.card.pips + c.card.number / 10));
  },
  /** Surpass with the card with the most pips. */
  surpass(g, d) {
    return best(d, "play", (c) => (c.mode === "surpass" ? c.card.pips + c.card.number / 10 : null));
  },
  /**
   * The Poet's Pivots with every pip, one player with this rule and the Poet against a table without it,
   * at 4, 3 and 2 players: +4.5, +3.3 and +3.2 points for Medium, and +6.9, +4.9 and +2.7 for Hard.
   * The Brainbox never Pivots: +4.3, +6.2 and +5.0, and +2.9, +5.6 and +1.5 (5,000 to 7,000 games
   * each for Medium, 1,700 to 2,900 for Hard).
   */
  creative,
  /**
   * Otherwise pivot with a 1 or 2, the lowest first: +1.2 points over copying with it (40,000 games
   * of 4). Not on an Administration or Aggression lead, where copying gives the better action.
   */
  pivot(g, d) {
    if (g.lead?.suit === "administration" || g.lead?.suit === "aggression" || g.is(d.seat, "LEAD21")) return undefined;
    return best(d, "play", (c) => (c.mode === "pivot" && c.card.number <= 2 ? -c.card.number : null));
  },
  /**
   * Otherwise pivot with an Aggression card, the lowest first, for its battle, move or secure.
   * Playouts kept preferring it to copying with the same card: +2.5, +1.6 and +0.4 points at 4, 3
   * and 2 players against the league (80,000 games each). On a Mobilization or Construction lead,
   * pivot with an Administration card too. Hard does both there (`distill.ts`). With the change
   * to `pivot`, that's +2.0, +0.7 and +0.9 points (80,000 games each). Not on an Administration
   * lead, where Hard copies with a Mobilization card instead.
   */
  aggression(g, d) {
    if (g.lead?.suit === "administration" || g.is(d.seat, "LEAD21")) return undefined;
    const admin = g.lead?.suit === "mobilization" || g.lead?.suit === "construction";
    return (
      best(d, "play", (c) => (c.mode === "pivot" && c.card.suit === "aggression" ? -c.card.number : null)) ??
      (admin ? best(d, "play", (c) => (c.mode === "pivot" && c.card.suit === "administration" ? -c.card.number : null)) : undefined)
    );
  },
  /**
   * Otherwise copy with the lowest card, keeping high cards to surpass with later: +5.2 points
   * over copying with the fewest pips (10,000 games of 4). Spend Mobilization cards first, then
   * Construction, Administration and Aggression, as Hard does. With `aggression` holding off on an
   * Administration lead: +0.9, +0.9 and +0.7 points against the league (80,000 games each).
   * Pivot with a Mandate rather than copy with it, before copying with anything. Its pivot takes the lead card's suit and
   * all of its pips: 23.0% against 19.9% for copying, at 5 players (40,000 games each).
   */
  copy(g, d) {
    return best(d, "play", (c) => ((c.mode === "copy" && !c.card.mandate) || (c.mode === "pivot" && c.card.mandate) ? -(10 * KEEP.indexOf(c.card.suit) + c.card.number) : null));
  },
  /**
   * Never seize, and never mulligan. Seizing at 4 players to declare next round gained 4.0 points
   * against v5's league. By v12's it lost 1.6 (80,000 games).
   */
  hold(g, d) {
    const i = d.options.findIndex((c) => (c.kind === "seize" && !c.card) || (c.kind === "mulligan" && !c.redraw));
    return i < 0 ? undefined : i;
  },
  /**
   * Relic Auditor's Prelude, stealing while Keeper is declared or a Rival holds another Relic card.
   * Holding the card: +1.4, +1.7 and +2.8 points at 4, 3 and 2 players (17,000 to 23,000 games each).
   * The same rule for the Psionic Auditor tied.
   */
  auditor(g, d) {
    return best(d, "prelude", (c) =>
      c.card === "KC25" && !c.empty && (declared(g).includes("keeper") || g.players.some((q) => q.seat !== d.seat && q.guild.some((x) => x.suit === "relic" && x.id !== "KC23"))) ? 1 : null,
    );
  },
  /**
   * Place a Union by the face-up played card of its suit with the most pips, to draw it back at the
   * end of the round. From a strategy guide ("if a card says Union on it, you need it"): +1.6, +4.3
   * and +1.9 points against the league at 4, 3 and 2 players (80,000 games each).
   */
  union(g, d) {
    return best(d, "prelude", (c) => (c.target !== undefined && c.card.startsWith("BC") ? g.played[c.target].card.pips : null));
  },
  /**
   * Discard a Guild card to place 3 ships in a system we control, where the most Rival ships are.
   * Playouts (`decisions.ts`) kept preferring the Guild Preludes the default never played. This
   * step, the next two, `take` and moving rather than ending the turn gained 5.1, 7.3 and 3.4 points together, at 4, 3 and
   * 2 players against the league (80,000 games each). This one alone gained 2.1, 2.3 and 1.0.
   */
  muster(g, d) {
    return best(d, "prelude", (c) => (c.system !== undefined ? 1 + g.players.reduce((x, q) => x + (q.seat === d.seat ? 0 : g.ships(c.system!, q.seat)), 0) : null));
  },
  /** Mining and Shipping Interest's Prelude, gaining all it can: +1.7, +0.9 and +0.3 alone (40,000 games). */
  interests(g, d) {
    return best(d, "prelude", (c) => (c.count === undefined ? null : c.count + (c.fuel ?? 0)));
  },
  /** Silver-Tongues' Prelude, stealing: +0.4, +0.6 and +0.2 on top of the rest. */
  silver(g, d) {
    return best(d, "prelude", (c) => (c.card === "BC20" && !c.empty ? 1 : null));
  },
  /**
   * Relic Fence's Prelude, trading a resource whose ambition isn't declared for a Relic: +1.2, +1.0
   * and +0.7 points at 4, 3 and 2 players (40,000 games). Elder Broker's Prelude gained nothing.
   */
  fence(g, d) {
    return best(d, "prelude", (c) => {
      if (c.card !== "BC24" || wasted(g, c)) return null;
      const a = AMBITION[g.loot(d.seat, c.slot!)!];
      return a && declared(g).includes(a) ? null : 1;
    });
  },
  /**
   * Tycoon's Charm, while Tycoon is declared: trade each Material or Fuel for a resource we want more.
   * Holding it, against the table at 4, 3 and 2 players: -0.9, -0.7 and +0.2 points to +0.1, -0.9 and
   * +0.0 (100,000 games each). The five card steps here measured the same way.
   */
  charm(g, d) {
    const p = g.players[d.seat];
    const gains = (give: Resource) => Math.max(...RESOURCES.filter((r) => g.supply[r]).map((r) => want(g, r))) > want(g, give);
    if (top(g)?.t === "charm") return best(d, "charm", (c) => (want(g, c.gain) > want(g, c.give) ? want(g, c.gain) - want(g, c.give) : null));
    return best(d, "prelude", (c) => (c.card === "L28" && !c.clear && p.slots.some((r) => (r === "material" || r === "fuel") && gains(r)) ? 1 : null));
  },
  /** Corrupt Politics: spend a resource to secure a card, before spending one on anything else. */
  corrupt(g, d) {
    return best(d, "spend", (c) => {
      if (c.card === undefined) return null;
      const r = g.players[d.seat].slots[c.slot]!;
      if ((r === "relic" || r === "psionic") && want(g, r) > 1) return null;
      return want(g, g.court[c.card].card.suit!) - want(g, r);
    });
  },
  /**
   * In the Prelude, spend a resource whose ambition isn't declared for a secure, a city, a battle or
   * a move these steps would take: +2.3 points (40,000 games of 4). Spending one whose ambition is
   * declared lost 3.9 points, and spending only for a secure or a city gained 1.0 point less.
   */
  spend(g: Game, d: Decision): number | undefined {
    return best(d, "spend", (c): number | null => {
      const r = g.players[d.seat].slots[c.slot]!;
      const a = AMBITION[r];
      if (c.as !== r || c.card !== undefined || (a && declared(g).includes(a))) return null;
      const options = g.actions(d.seat, r === "weapon" ? ["battle"] : g.grants(r));
      return (["secure", "city", "battle", "move"] as const).some((s): boolean => STEPS[s](g, { seat: d.seat, options }) !== undefined) ? 1 : null;
    });
  },
  /** Secure a Court card: a Guild card of a suit a declared ambition counts first, then the one with the most Rival agents. */
  secure(g, d) {
    return best(d, "secure", (c) => catches(g, d.seat, c));
  },
  /** Ransack the card we'd secure. */
  ransack(g, d) {
    return best(d, "ransack", (c) => catches(g, d.seat, c));
  },
  /**
   * Tyrant's Authority's Annex: replace a Rival's city we control with ours, a starport only when no
   * city is offered. -1.1, -1.2 and -1.2 points to -1.6, -1.9 and +0.6.
   */
  annex(g, d) {
    return best(d, "annex", (c) => (g.buildings[c.system][c.slot]!.owner === d.seat ? null : g.buildings[c.system][c.slot]!.kind === "city" ? 2 : 1));
  },
  /**
   * Lost Vaults' Unearth, for its artifact, even at the risk of Outrage. With this step and no
   * battles against the Vaults alone, a player gains 7.6, 6.2 and 8.8 points at 4, 3 and 2 players.
   */
  unearth(g, d) {
    return best(d, "unearth", () => 0);
  },
  /**
   * Build a city, on the planet whose resource we want most. The Imperator's starports uncover its
   * building slots, so it builds one first: holding it went from -13.0, -16.6 and -23.1 points
   * against the table to +5.0, +7.3 and +6.8 at 4, 3 and 2 players (12,000 to 22,000 games each).
   */
  city(g, d) {
    return expansionist(g, d) ?? best(d, "build", (c) => (c.piece === "city" ? want(g, g.planet(c.system)!) : null));
  },
  /**
   * Survival Overrides' Martyr: trade a fresh ship for a Rival's fresh one, as a Trophy, while Warlord
   * is declared. -1.6 and -2.5 points at 4 and 3 players to -1.5 and -1.7. Also where we kept a fresh
   * ship: -4.2 and -5.4.
   */
  martyr(g, d) {
    const warlord = declared(g).includes("warlord");
    return best(d, "martyr", (c) => (c.owner !== undefined && c.owner < g.n && !c.damaged && warlord ? g.fresh[c.system][c.owner] : null));
  },
  /**
   * Battle a Rival with fewer ships, a Rival who alone leads a declared resource ambition first, then
   * the most Power. Raid that Rival with all raid dice where we can. Use all skirmish dice against
   * other ships, and all raid dice against buildings alone. Skirmish dice beat assault dice by 2.2
   * points, and half of each by 1.1 (20,000 games of 4). Rebel battles whatever the ships: holding
   * Rebel went from -7.5, -7.8 and -17.6 points against the table to -3.9, -3.1 and -8.3 at 4, 3
   * and 2 players (100,000 games each). Counting its extra dice as ships gained less than half that.
   */
  battle(g, d) {
    // Committed's 2 extra dice
    const rebel = g.is(d.seat, "LEAD05");
    // the battle is on, and only its dice are left to pick (Railgun Arrays, Predictive Sensors)
    const on = g.stack.at(-1)?.t === "railgun";
    let rich: boolean[] | undefined;
    let raids: Set<number> | undefined;
    return best(d, "battle", (c) => {
      if (c.assault || g.ownerless(c.defender)) return null;
      const theirs = g.ships(c.system, c.defender);
      if (!rebel && !on && g.fresh[c.system][d.seat] <= theirs) return null;
      if (!rich) {
        const stock = declared(g).filter((a) => STOCK.includes(a));
        rich = g.players.map((q) => stock.some((a) => ahead(g, q.seat, a)));
        raids = new Set();
        if (rich.includes(true)) for (const o of d.options) if (o.kind === "battle" && o.raid) raids.add(100 * o.system + 10 * o.defender + o.raid);
      }
      const ships = g.ships(c.system, d.seat);
      const dice = Math.min(6, on && !ships ? g.extraDice(d.seat, c.system) : ships + (rebel ? 2 : 0));
      const r = !ships ? 0 : !theirs || (rich[c.defender] && raids!.has(100 * c.system + 10 * c.defender + dice)) ? dice : 0;
      return c.assault === 0 && c.skirmish === dice - r && c.raid === r ? (g.players[c.defender]?.power ?? 0) + (rich[c.defender] ? 5 : 0) : null;
    });
  },
  /** Tax for a resource we want and can hold, or a Captive. */
  tax(g, d) {
    const p = g.players[d.seat];
    return best(d, "tax", (c) => {
      const r = c.as ?? g.planet(c.system)!;
      const b = g.buildings[c.system][c.slot];
      const rival = !!b && b.owner !== d.seat && !g.ownerless(b.owner) && !c.loyal;
      const gain = g.supply[r] && g.empty(p) ? want(g, r) : 0;
      return gain + (rival ? 1 : 0) || null;
    });
  },
  /**
   * Living Structures' Nurture, taxing a Loyal city for a resource we want and can hold. Holding
   * Living Structures went from -0.4 to +2.3 points against the table (100,000 games of 4).
   * Firing Galactic Rifles from the most fresh ships lost: -0.3 to -3.0.
   */
  nurture(g, d) {
    const p = g.players[d.seat];
    return best(d, "nurture", (c) => {
      const r = c.as ?? g.planet(c.system)!;
      return g.supply[r] && g.empty(p) ? want(g, r) : null;
    });
  },
  /**
   * The second Court deck's powers and actions, where they plainly pay: +2.9, +2.9 and +3.8 points at
   * 4, 3 and 2 players in games with that deck, one player with the step against a table without it
   * (57,000, 76,000 and 109,000 games).
   */
  vaults(g, d) {
    const p = g.players[d.seat];
    const t = top(g);
    const second = (a: Ambition) => g.markers.reduce((x, m) => x + (m.box === a ? m.second : 0), 0);
    return (
      best(d, "fetch", () => 0) ??
      best(d, "use", (c) => {
        const r = c.card === "KC02" || c.card === "KC01" ? "material" : "fuel";
        switch (c.card) {
          case "KC02":
          case "KC07":
            return g.players.reduce((x, q) => x + (q === p ? 0 : q.slots.filter((y) => y === r).length), 0) >= 2 ? 1 : null;
          case "KC01":
          case "KC06":
            return c.system === undefined && g.empty(p) ? want(g, r) : null;
          case "KC04":
            return t.t === "when" && g.damaged[t.system!][d.seat] >= 3 ? 1 : null;
          case "KC09":
            return t.t === "when" && p.ships && g.berths(d.seat).length > 1 ? 1 : null;
          case "KC11":
            return g.empty(p) && c.target === undefined && p.guild.length < 3 ? 1 : null;
          case "KC12": {
            const { agents } = g.court[c.target!];
            const rivals = agents.reduce((x, k, o) => x + (o === d.seat ? 0 : k), 0);
            return agents[d.seat] ? rivals : null;
          }
          case "KC13":
          case "KC14":
            return (c.card === "KC14" ? g.lead!.pips : g.played.at(-1)!.card.pips) >= 3 ? 1 : null;
          case "KC15":
            return t.t === "when" && g.buildings[t.system!][t.slot!]!.owner !== d.seat ? 1 : null;
          case "KC17":
          case "KC25":
            return g.empty(p) ? 1 : null;
          case "KC18":
            return want(g, g.planet(c.system!) ?? "weapon");
          case "KC20":
            return ahead(g, d.seat, c.ambition!) && (g.sitting("scores")?.(c.ambition!) ?? 1) > 0 ? 1 : null;
          case "KC22":
            return t.t === "scoring" && second(t.a) > 0 && (g.sitting("scores")?.(t.a) ?? 1) > 0 ? 1 : null;
          case "KC23":
            return null;
          default:
            return c.card.startsWith("KA") ? null : 1; // KC16, KC19, KC21, KC24, KC28
        }
      })
    );
  },
  /**
   * Shaper's Mythic: from a Cartel, make the taxed planet a type we want more than its own. +3.1 and
   * +1.2 points at 4 and 3 players to +2.6 and +1.2. From our own resources too: -4.3 and -4.7.
   */
  mythic(g, d) {
    const t = top(g) as { system: number };
    const own = want(g, g.planet(t.system)!);
    return best(d, "mythic", (c) => (c.cartel && want(g, c.resource) > own ? want(g, c.resource) : null));
  },
  /**
   * Demagogue's Bold influences every card it can. Holding Demagogue went from -2.2, -4.1 and -2.2
   * points against the table to -0.9, -1.1 and +2.2 at 4, 3 and 2 players (200,000 games each).
   * Influencing none lost 2.5 to 4.7.
   */
  bold(g, d) {
    return g.stack.at(-1)?.t === "bold" ? best(d, "influence", () => 0) : undefined;
  },
  /**
   * Influence a card we don't already outnumber the Rivals on, where one more agent outnumbers them
   * or ties them, outnumbering first. Against the league, that's +11.4, +15.1 and +15.5 points at 4,
   * 3 and 2 players over piling agents onto a card we already lead (20,000 games each). Ties add
   * 0.8 to 1.6 of those points. A Guild card whose suit a declared ambition counts comes first:
   * +1.8, +2.5 and +1.3 (80,000 games).
   */
  influence(g, d) {
    if (g.players[d.seat].agents < 2) return undefined;
    return best(d, "influence", (c) => {
      const { agents } = g.court[c.card];
      const most = Math.max(...agents.filter((_, o) => o !== d.seat));
      const mine = agents[d.seat];
      const suit = g.court[c.card].card.suit;
      return mine <= most && mine + 1 >= most ? most + (mine + 1 > most ? 10 : 0) + (suit ? 12 * (want(g, suit) - 1) : 0) : null;
    });
  },
  /** Build ships where Rivals are. */
  ship(g, d) {
    if (!g.players[d.seat].ships) return;
    return best(d, "build", (c) => (c.piece === "ship" ? g.players.reduce((x, q) => x + (q.seat !== d.seat ? g.ships(c.system, q.seat) : 0), 0) : null));
  },
  /**
   * Turn down Sprinter Drives' extra move. The move steps took it after every move, carrying ships
   * past where they meant to stop. Holding Sprinter Drives went from -11.3 to -1.0 points against
   * the table for Medium, and from -8.6 to -1.2 for Hard (100,000 games of 4).
   */
  sprint(g, d) {
    return g.stack.at(-1)?.t === "sprint" ? best(d, "stop", () => 0) : undefined;
  },
  /**
   * Force Beams' Guide: push every Rival ship out of a system with our fresh starport, where they'd
   * take control from us. -1.6, -1.8 and -1.1 points to -1.3, -1.5 and -1.1.
   */
  guide(g, d) {
    if (top(g)?.t === "guide") return best(d, "guide", (c) => (c.owner === d.seat ? (c.fresh || c.damaged ? null : 0) : c.fresh! + c.damaged!));
    return best(d, "guide", (c) => {
      if (!g.port(d.seat, c.from)) return null;
      const rivals = g.players.reduce((x, q) => x + (q.seat === d.seat ? 0 : g.ships(c.from, q.seat)), 0);
      return rivals && g.controller(c.from) !== d.seat ? rivals : null;
    });
  },
  /**
   * Move every fresh ship to take control of a planet with a Rival city to tax or room to build.
   * Leaving one behind our buildings lost 1.7, 3.0 and 4.3 points at 4, 3 and 2 players (80,000 games against the league).
   */
  move(g, d) {
    const p = g.players[d.seat];
    return best(d, "move", (c) => {
      if (c.damaged || !c.fresh || c.fresh !== g.fresh[c.from][d.seat]) return null;
      const rival = Math.max(...g.players.map((q) => (q.seat === d.seat ? 0 : g.fresh[c.to][q.seat])));
      if (g.fresh[c.to][d.seat] + c.fresh <= rival || g.controller(c.to) === d.seat) return null;
      const cities = g.buildings[c.to].filter((b) => b?.kind === "city" && b.owner !== d.seat).length;
      const room = SLOTS[c.to] && p.cities && g.buildings[c.to].includes(null) ? 1 : 0;
      return 2 * cities + room || null;
    });
  },
  /**
   * Otherwise move every fresh ship into a neighboring gate no Rival holds, the most ships first.
   * From playouts: +0.1, +0.4 and +3.6 points at 4, 3 and 2 players against the league (80,000 games
   * at 2 and 3, 40,000 at 4). Moving into gates before the move step lost 30 to 41 points.
   * Rebel moves 2 ships at a time, so it only splits its fleet: holding Rebel, staying gained 3.5,
   * 1.6 and 2.9 points (50,000 games each).
   */
  gate(g, d) {
    if (g.is(d.seat, "LEAD05")) return undefined;
    return best(d, "move", (c) => {
      if (c.damaged || !c.fresh || c.fresh !== g.fresh[c.from][d.seat] || !isGate(c.to)) return null;
      return g.players.some((q) => q.seat !== d.seat && g.fresh[c.to][q.seat]) ? null : c.fresh;
    });
  },
  /**
   * Living Structures' Prune, turning a Loyal starport into a city on the planet whose resource we
   * want most. Holding Living Structures went from +3.6, +2.9 and +3.7 points against the table to
   * +6.7, +5.0 and +5.4 at 4, 3 and 2 players (200,000 games each). Tried before `city` instead, it
   * gained a little less.
   */
  prune(g, d) {
    return best(d, "prune", (c) => {
      const r = g.planet(c.system);
      return g.buildings[c.system][c.slot]?.kind === "starport" && r ? want(g, r) : null;
    });
  },
  /** Repair, cities first. */
  repair(g, d) {
    return best(d, "repair", (c) => (c.piece === "city" ? 2 : 1));
  },
  /** Hits on our own ships damage fresh ones first. Hits on a Rival destroy damaged pieces first. */
  hit(g, d) {
    const t = top(g);
    if (t.t !== "hits") return undefined;
    const order: Target[] = t.on === "attacker" ? ["fresh", "damaged"] : ["damaged", "damaged city", "damaged starport", "fresh", "city", "starport"];
    return best(d, "hit", (c) => -order.indexOf(c.target));
  },
  /** Take a Guild card rather than steal a resource: +0.4, +1.7 and +0.5 alone (40,000 games). */
  take(g, d) {
    return best(d, "take", () => 0);
  },
  /** Steal the resource we want most, from the leader. */
  steal(g, d) {
    return best(d, "steal", (c) => want(g, g.loot(c.from, c.slot)!) + (c.from === leader(g, d.seat) ? 0.5 : 0)) ?? best(d, "take", () => 0);
  },
  /** Discard the resource we want least. */
  discard(g, d) {
    return best(d, "discard", (c) => -want(g, c.resource));
  },
  /** Put the resources we want most where a raid costs the most keys. */
  arrange(g, d) {
    return best(d, "arrange", (c) => c.slots.reduce((s, r, i) => s + (r ? RAID[i] * want(g, r) : 0), 0));
  },
  /** Declare an ambition we alone lead when a card offers one. */
  ambition(g, d) {
    return best(d, "declare", (c) => (ahead(g, d.seat, c.ambition) && !inverted(g, d.seat, c.ambition) ? 1 : null));
  },
  /** Ambitious: gain the resource we want most. */
  gain(g, d) {
    return best(d, "gain", (c) => want(g, c.resource));
  },
  /** Seeker Torpedoes: reroll every blank assault die. */
  torpedo(g, d) {
    return best(d, "torpedo", (c) => (c.dice.every((k, f) => f === 5 || !k) ? c.dice[5] : null));
  },
  /** Empath's Vision before a card that rerolls fewer dice. */
  recast(g, d) {
    return best(d, "recast", (c) => +(c.card === "L19"));
  },
  /** Stop whatever else a card offers. */
  stop(g, d) {
    return best(d, "stop", () => 0);
  },
  /**
   * Otherwise never Prune: a random choice of the rest. Holding Living Structures went from +2.1,
   * +2.0 and +1.3 points against the table to +3.8, +3.2 and +3.1 at 4, 3 and 2 players (100,000
   * games each), over pruning at random.
   */
  rest(g, d) {
    const keep = d.options.flatMap((c, i) => (c.kind === "prune" ? [] : [i]));
    return keep.length ? keep[Math.floor(g.rng() * keep.length)] : undefined;
  },
} satisfies Record<string, Step>;

export type StepName = keyof typeof STEPS;

/** The kinds of option each step can pick, so `heuristic` skips a step a decision has none of. */
const PICKS: Record<StepName, Choice["kind"][]> = {
  wardens: ["execute", "pressgang", "captive"],
  abduct: ["abduct"],
  trade: ["trade"],
  broker: ["prelude"],
  farseers: ["look", "swap"],
  toss: ["prelude", "toss"],
  spies: ["prelude"],
  spreads: ["outrage"],
  freedom: ["liberate", "initiative"],
  trove: ["gather", "slip", "prophesy", "inquire", "pilfer", "keep", "repatriate", "prelude", "use", "creed", "stoke", "outrage"],
  politics: ["hear", "trophies"],
  draft: ["draft"],
  declare: ["lead"],
  lead: ["lead"],
  surpass: ["play"],
  creative: ["play"],
  pivot: ["play"],
  aggression: ["play"],
  copy: ["play"],
  hold: ["seize", "mulligan"],
  auditor: ["prelude"],
  union: ["prelude"],
  muster: ["prelude"],
  interests: ["prelude"],
  silver: ["prelude"],
  fence: ["prelude"],
  charm: ["prelude", "charm"],
  corrupt: ["spend"],
  spend: ["spend"],
  secure: ["secure"],
  ransack: ["ransack"],
  annex: ["annex"],
  unearth: ["unearth"],
  city: ["build"],
  martyr: ["martyr"],
  battle: ["battle"],
  tax: ["tax"],
  nurture: ["nurture"],
  vaults: ["use", "fetch"],
  mythic: ["mythic"],
  bold: ["influence"],
  influence: ["influence"],
  ship: ["build"],
  sprint: ["stop"],
  guide: ["guide"],
  move: ["move"],
  gate: ["move"],
  prune: ["prune"],
  repair: ["repair"],
  hit: ["hit"],
  take: ["take"],
  steal: ["steal", "take"],
  discard: ["discard"],
  arrange: ["arrange"],
  ambition: ["declare"],
  gain: ["gain"],
  torpedo: ["torpedo"],
  recast: ["recast"],
  stop: ["stop"],
  rest: ["prune"],
};
/** Each kind a step picks, numbered. */
const BIT: Partial<Record<Choice["kind"], number>> = {};
const bit = (k: Choice["kind"]) => (BIT[k] ??= Object.keys(BIT).length);

/** A step that runs only when the decision has an option of one of `kinds`. */
export const picking = (kinds: Choice["kind"][], step: Step): Step => Object.assign(step, { picks: kinds });

/** A player from steps tried in order, then a random choice. A step runs only when the decision has an option it can pick, if it says which. */
export function heuristic(...steps: (StepName | Step)[]): Policy {
  const fs = steps.map((s) => (typeof s === "string" ? STEPS[s] : s));
  // each kind's steps, and the steps for any kind, in step order
  const any: number[] = [];
  const by: number[][] = [];
  steps.forEach((s, j) => {
    const kinds = typeof s === "string" ? PICKS[s] : ((s as { picks?: Choice["kind"][] }).picks ?? []);
    if (!kinds.length) any.push(j);
    for (const k of kinds) {
      const l = (by[bit(k)] ??= []);
      if (l.at(-1) !== j) l.push(j);
    }
  });
  const raw = fs.filter((f) => (f as { empty?: boolean }).empty);
  return {
    choose(g, d) {
      const lists = [any];
      for (const c of d.options) {
        // only `empty` steps take an empty Guild discard
        if (wasted(g, c)) {
          for (const f of raw) {
            const i = f(g, d);
            if (i !== undefined) return i;
          }
          const keep = d.options.flatMap((c, i) => (wasted(g, c) ? [] : [i]));
          if (keep.length === 1) return keep[0];
          return keep[this.choose(g, { ...d, options: keep.map((i) => d.options[i]) })];
        }
        const b = BIT[c.kind];
        const l = b === undefined ? undefined : by[b];
        if (l && !lists.includes(l)) lists.push(l);
      }
      const at = lists.map(() => 0);
      for (;;) {
        let j = Infinity;
        for (let k = 0; k < lists.length; k++) if (at[k] < lists[k].length && lists[k][at[k]] < j) j = lists[k][at[k]];
        if (j === Infinity) break;
        for (let k = 0; k < lists.length; k++) if (lists[k][at[k]] === j) at[k]++;
        const i = fs[j](g, d);
        if (i !== undefined) {
          if (ledger.on && (fs[j] === STEPS.stop || fs[j] === STEPS.rest)) ledger.on(g, d, i, fs[j] === STEPS.stop ? "stop" : "rest");
          return i;
        }
      }
      const i = randomPolicy.choose(g, d);
      ledger.on?.(g, d, i, "random");
      return i;
    },
  };
}

/** Set `on` to hear each decision a catch-all answers: `stop`, `rest` or the random fallback. `scripts/ledger.ts` tallies them. */
export const ledger: { on: ((g: Game, d: Decision, i: number, by: string) => void) | null } = { on: null };

/** Whether `c` discards a Guild card or spends a resource with no effect, or turns down the action a resource was spent for. */
export const wasted = (g: Game, c: Choice) =>
  ((c.kind === "prelude" || c.kind === "spend") && !!c.empty) ||
  (c.kind === "stop" && g.stack.at(-1)?.t === "free") ||
  // Relic Fence for a Relic, or with none to gain
  (c.kind === "prelude" && c.card === "BC24" && (!g.supply.relic || g.loot(g.turn!.seat, c.slot!) === "relic"));

/** The steps in the order the default tries them. */
export const NAMES = Object.keys(STEPS) as StepName[];

export const defaultPolicy = heuristic(...NAMES);

/** Each system's distance to the nearest one `goal` accepts. */
export function hops(c: Game, goal: (s: number) => boolean): number[] {
  const dist = Array(c.adj.length).fill(Infinity);
  const queue: number[] = [];
  for (let s = 0; s < c.adj.length; s++) if (goal(s)) ((dist[s] = 0), queue.push(s));
  for (let i = 0; i < queue.length; i++) for (const t of c.adj[queue[i]]) if (dist[t] === Infinity) ((dist[t] = dist[queue[i]] + 1), queue.push(t));
  return dist;
}

/** Whether `c` wastes itself: moves ships straight back, Catapults to a gate it could have reached sooner, clears Outrage `seat` doesn't have, or taxes their own city when the supply is out. */
export function idle(g: Game, seat: number, c: Choice) {
  const p = g.players[seat];
  const { turn } = g;
  if (c.kind === "move") {
    const w = turn?.went;
    const task = top(g);
    // the first gate of a Catapult is its first hop
    if (task.t === "catapult" && task.hops > 1 && isGate(c.to)) return !w || hops(g, (s) => s === w.to)[c.to] < task.hops;
    return !!w && c.from === w.to && c.to === w.from && c.damaged === w.damaged && !c.imperial && !c.judged && !c.flagship;
  }
  if (c.kind === "prelude") return !!c.clear && !g.print(c.card)!.clears!.outrage.some((r) => p.outrage.includes(r));
  // a leader, the second Court deck or a Liaison can make an empty tax pay
  if (c.kind !== "tax" || p.leader || g.vaults || ("fate" in g && turn?.mode === "copy") || g.buildings[c.system][c.slot]?.owner !== seat) return false;
  const r = c.as ?? g.planet(c.system);
  return !!r && !g.supply[r] && !(turn?.prelude && turn.spent.includes(r));
}

/** `policy` without its `idle` options, unless nothing else is left. For the picks people see: the searches' playouts don't pay for it. */
export const sensible = (policy: Policy): Policy => ({
  choose(g, d) {
    const keep = d.options.flatMap((c, i) => (idle(g, d.seat, c) ? [] : [i]));
    if (!keep.length || keep.length === d.options.length) return policy.choose(g, d);
    // a policy may have no answer for a lone option, which `decision` never asks
    if (keep.length === 1) return keep[0];
    return keep[policy.choose(g, { ...d, options: keep.map((i) => d.options[i]) })];
  },
});

/** The default without `drop`. */
export const without = (drop: StepName) => heuristic(...NAMES.filter((s) => s !== drop));
