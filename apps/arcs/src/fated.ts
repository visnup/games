import { ACTIONS, AMBITIONS, type Ambition, type Card } from "./cards.ts";
import { type Campaign, type Deal, proposal } from "./campaign.ts";
import { type Choice, type Decision, type Game, mulberry32, type Of, type Policy } from "./game.ts";
import { cluster, isGate, RESOURCES, type Resource, SYSTEMS, TYPE } from "./map.ts";
import { dealtIn } from "./fates.ts";
import { HERALDS } from "./halls.ts";
import { best, heuristic, NAMES, picking, type Step, STEPS, want } from "./players.ts";

/** The first option of kind `kind` that `ok` accepts. */
function first<K extends Choice["kind"]>(d: Decision, kind: K, ok: (c: Of<K>) => boolean = () => true): number | undefined {
  const i = d.options.findIndex((c) => c.kind === kind && ok(c as Of<K>));
  return i < 0 ? undefined : i;
}

const AMBITION: Record<Resource, Ambition> = { material: "tycoon", fuel: "tycoon", weapon: "warlord", relic: "keeper", psionic: "empath" };
/** Whether `s` is a planet with no Clue that every Clue on the map still allows. */
const clueFits = (c: Campaign, s: number) => !!TYPE[s] && s < SYSTEMS && !c.clues.some((x) => x.system === s) && c.clues.every((x) => x.check === (cluster(s) === cluster(x.system) || s % 4 === x.system % 4));
/** Whether `seat` could hold a Banner on planet `s`. */
const bannerable = (c: Campaign, seat: number, s: number) =>
  !!TYPE[s] && !c.banners.includes(s) && !c.fresh[s].some((k, o) => o !== seat && o !== c.B && k + c.damaged[s][o] > 0) && !c.buildings[s].some((b) => b && b.owner !== seat);
/** A step that takes the first option of `kind`. */
const take = (kind: Choice["kind"]): Step => picking([kind], (_g, d) => first(d, kind));

/**
 * Steps for the campaign and its Fates, tried before Medium's, in order. Each one's worth is how much
 * worse `fated` does without it, in one seat against Medium (`scripts/campaign.ts`, 40,000
 * campaigns each, ±0.015 a side). `fated` wins 1.787× a fair share there (2026-12-08, with WORTH remeasured after the Banner fix and
 * the Caretaker, Pathfinder and Pacifist steps; 1.733× before). Medium wins
 * 0.990×. I
 * measured the C Fate steps' worths before `fate`, when `fated` won 1.053×. I measured `fate` and
 * the dropped steps below before `settle`, when `fated` won 1.379×.
 *
 * Tied, and dropped: Edenguard or Blightkin when we alone lead its planets. The Gate Wraith moving
 * every fresh ship into the Twisted Passage. The Naturalist repairing Blight, drifting fresh Blight
 * into its systems and never battling Blight. The Conspirator naming whoever leads the ambition.
 * The Pacifist never battling (1.365×). Building a starport whenever Medium would otherwise pick at
 * random. Demanding the resource we want most. The Blight Speaker stationing ships where the most
 * Blight is. The Judge anointing the strongest or the weakest Rival. Taking any of these whenever
 * offered, at 1.718×: the Judge setting the agenda, declaring, purging, exiling, parading, placing
 * agents, swapping with Farseers, uprooting, hushing, or leaving the Empire. At 1.730×, securing
 * the Imperial Council, a vox card or a lore card first. The Conspirator plotting on its own color,
 * or on a color nobody plays. `conspire` (the leader) moved a forced Conspirator's wins from 78.9% to
 * 80.4% (20,000 campaigns), within the noise, and a good player plots that way. Ending a turn whenever no step picks anything. Placing the Flagship, or
 * Escalation's Imperial ship, with our most fresh ships. With each Fate forced in our seat (20,000
 * campaigns each, ±0.022), taking these whenever offered: the Caretaker's Golem Beacon and Golem
 * spends (1.601× to 1.614×), the Believer's Teach (1.780× to 1.765×), the Hegemon's Banners (1.662× to
 * 1.653×), the Pathfinder's Clues (1.685× to 1.701×) and the Planet Breaker's Fragments (1.672× to
 * 1.682×). The Magnate calling Summits never came up (1.783×).
 *
 * Lost: the Founder leaving the Empire whenever offered (1.347×). The Magnate calling a Summit
 * whenever it could and exporting in every one (1.358×). The Blight Speaker spawning Blight whenever
 * it could, before `settle` (1.346×). The Partisan seizing whenever it could, with Outrage for the resource it held
 * least (about 1.33×). At 1.588× or 1.718×, taking any of these whenever offered: the Arbiter's
 * bestow (1.433×), alt (1.478×), foiling (1.679×) and liberating (1.675×). Spending a resource
 * whenever no step picks anything (1.456× to 1.522×). With each Fate forced, against its baseline:
 * the Founder parading and leaving the Empire (1.436× to 1.717×, though it completed 13.8% instead of
 * 0%), the Magnate exporting in every Summit (1.743× to 1.783×), the Advocate's Recover (1.644× to
 * 1.708×), the Admiral attacking with Imperial ships (1.568× to 1.641×), and the Caretaker hushing
 * (1.672× to 1.777×) or raiding Golems (1.749×, 2026-12-10). The Caretaker smiting with the Warrior tied (1.782×).
 *
 * Tied or lost on 2026-12-08, 6,000 campaigns each (±0.04) with the Fate forced, chasing the
 * objectives nobody completed: the Magnate calling every Summit and exporting in each (1.775× to
 * 1.783×, 10.0 spaces left to 8.1; with Hard, 2.608× to 2.567× and 7.7 left on 240 campaigns), the
 * Admiral's Imperial attacks (1.590× to 1.681×, 12.6 left to 12.0), the Planet Breaker taking Fragments,
 * moving onto them and breaking worlds (1.690× to 1.698×, 11.7 left to 10.1). Each of those alone, or
 * moving onto Fragments with taking them, lost too (1.631× to 1.655×, against 1.685×). The Admiral
 * with a starport and the Foundries whenever it was winning (1.583×, 12.2 left, against 1.678×).
 * The Magnate,
 * against `fated` in every other seat, offering each Rival its least wanted resource for a Favor or
 * the resource it wants most (1.117× to 1.096×, 0% complete to 3.1%, 10.0 spaces left to 7.6). Every seat's second placement a starport, where `settle` places two cities: 1.657× against 1.736×
 * (40,000 campaigns). Without a starport the Admiral never gets the Foundries.
 * On 2026-12-09, against `fated` in every other seat, the Founder leaving the Empire whenever Parade
 * Fleets let it: 1.013× to 0.886×, 0% complete to 15%, 16.0 spaces left to 6.9. Leaving only from
 * chapter 2 (0.892×) or 3 (0.887×), or only when not First Regent (0.913×), lost as much. Hard agrees:
 * staying won 2.633×, and racing the choice left, completed 63% and won 2.350× (240 campaigns).
 * The Naturalist steering fresh ships toward fresh Blight it doesn't hold: 0.936× to 0.897×, 13.6
 * spaces left to 12.0 (20,000 campaigns). The Judge's Arbiter giving the piece that adds a tie for
 * first: 0.941× to 0.942×, but the Judge's own wins fell from 24.0% to 22.1% (20,000 campaigns). Giving
 * pieces that also close the gap to first, with `agenda`: 5.1% complete instead of 0.2%, and 21.4% wins.
 * Rivals foil with `unmask`. With every seat guessing only right, the Conspirator
 * wins 45.8% instead of `unmask`'s 60.7% (40,000 campaigns each).
 * Calling every Summit and proposing a trade (`summon` and `propose` in `TRY`), against `fated` in
 * every other seat: 1.015× to 1.003× (6,000 campaigns each, ±0.037). The Magnate ended Act I with 8.3
 * spaces left instead of 10.0 and won 39.0% instead of 39.5%. It took 455 s against 11 s. With every
 * seat proposing, 3,000 campaigns called 13,578 Summits, and Rivals accepted all 11,433 proposals.
 * `plan` keeps only trades that both seats' playouts favor, so every proposal is accepted.
 */
export const FATED: Record<string, Step> = {
  /**
   * The Pacifist flips Witnesses, declares Empath, spends Psionic while it's declared, and walks Witnesses
   * and ships to the Psionic planets. Together they tied, 1.733× to 1.720× (40,000 campaigns), and took
   * the Pacifist from 0% complete to 14.0% and 8.3 spaces left to 5.0. Without moving, 4.1% and 7.1.
   */
  flip: take("flip"),
  empath(g, d) {
    return first(d, "declare", (o) => o.ambition === "empath");
  },
  /** The Pacifist moves a Witness one step closer to the nearest Psionic planet. */
  escort(g, d) {
    const c = g as Campaign;
    const dist = hops(c, (s) => TYPE[s] === "psionic");
    return best(d, "witness", (o) => (dist[o.to] < dist[o.from] ? -dist[o.to] : null));
  },
  /** The Pacifist moves ships toward a Psionic planet with a Witness that it doesn't control. */
  guard(g, d) {
    const c = g as Campaign;
    if (c.era !== 2) return;
    const goal = (s: number) => TYPE[s] === "psionic" && c.witnesses.includes(s) && !c.controls(s, d.seat);
    if (!c.witnesses.some(goal)) return;
    return toward(c, d, goal, (o) => o.fresh > 0);
  },
  /** The Pacifist spends Psionic while Empath is declared. */
  well(g, d) {
    const c = g as Campaign;
    if (!c.markers.some((m) => m.box === "empath")) return;
    return first(d, "spend", (o) => o.as === "psionic");
  },
  /**
   * The Pathfinder uncovers a Clue whenever it can and heads for planets the Clues allow. Together they
   * tied, 1.713× to 1.685×, and took it from 0.8% complete to 23.5% and 7.9 spaces left to 5.6
   * (6,000 campaigns). Clues alone, 5.2% and 1.696×.
   */
  clue: take("clue"),
  /** The Pathfinder moves its Flagship toward the nearest planet the Clues on the map still allow, with no Clue on it. */
  path(g, d) {
    const c = g as Campaign;
    const f = c.flagship[d.seat];
    if (c.era !== 2 || !f || c.opened) return;
    const fits = (s: number) => clueFits(c, s);
    if (fits(f.system)) return;
    return toward(c, d, fits, (o) => !!o.flagship);
  },
  /**
   * The Caretaker takes Golems with Awaken, spends them and seeks them. Together, 1.647× to 1.704×,
   * 0% complete to 19.6%, and 18.0 spaces left to 7.1 (6,000 campaigns). Seeking alone gave
   * 1.549×, and with Awaken 1.650×.
   */
  awaken: take("awaken"),
  golem: take("golem"),
  /** The Caretaker moves its most fresh ships toward the nearest Golem on the map it doesn't control. */
  seek(g, d) {
    const c = g as Campaign;
    if (c.era !== 1) return;
    const goal = (s: number) => c.golems.some((x) => x.system === s) && !c.controls(s, d.seat);
    if (!c.golems.some((x) => x.system !== null && goal(x.system))) return;
    return toward(c, d, goal, (o) => o.fresh > 0);
  },

  /**
   * The Believer teaches whenever it can, so each ambition it wins advances it by more pips. Medium:
   * 1.034× to 1.024×, 0% complete to 1.9%, 7.5 spaces left to 6.4 (6,000 campaigns). Hard:
   * 2.554× to 2.671×, 2.9% complete to 27.9%, 5.5 left to 3.0 (240 campaigns, ±0.16).
   */
  teach(g, d) {
    const c = g as Campaign;
    return c.era === 1 ? first(d, "teach") : undefined;
  },
  /** The Hegemon plants a Banner whenever it can. With `plant`, 1.683× to 1.809× and 13.9 spaces left to 1.5 (6,000 campaigns). Alone, 1.662×. */
  banner: take("banner"),
  /** The Hegemon moves its Flagship toward the nearest planet where it could plant a Banner. */
  plant(g, d) {
    const c = g as Campaign;
    const f = c.flagship[d.seat];
    if (c.era !== 2 || !f) return;
    const open = (s: number) => bannerable(c, d.seat, s);
    if (open(f.system)) return;
    return toward(c, d, open, (o) => !!o.flagship);
  },
  /**
   * The Gate Wraith breaks a gate whenever it can catapult to one. Medium: 0.937× to 0.944×, 17.9
   * spaces left to 16.9 (20,000 campaigns). Hard: 2.596× to 2.646×, 10.7% complete to 16.1%, 10.9
   * left to 9.3 (56 campaigns). Steering ships into the Twisted Passage too: 0.925×.
   */
  breach(g, d) {
    const c = g as Campaign;
    if (c.era !== 3 || d.seat !== c.wraith()) return;
    return first(d, "move", (o) => o.from < SYSTEMS && !isGate(o.from) && o.to === o.from - (o.from % 4) && !c.blocked[o.to] && c.catapults(d.seat, o.from));
  },
  /**
   * Judge Sets Agenda declares an undeclared ambition whose first place is tied now, with the
   * cheapest marker. 0.953× to 0.969× (±0.011), the Judge's wins 24.6% to 25.6%, and 5.0 spaces left
   * to 4.5 (60,000 campaigns).
   */
  agenda(g, d) {
    const c = g as Campaign;
    const pick = best(d, "agenda", (o) => {
      if (c.markers.some((m) => m.box === o.ambition)) return null;
      const counts = c.players.map((p) => c.count(o.ambition, p)).sort((x, y) => y - x);
      return counts[0] && counts[0] === counts[1] ? -c.markers[o.marker].second : null;
    });
    return pick ?? first(d, "stop");
  },
  /** The Guardian's Green Vault: always freeze. Without it, 1.009×. */
  freeze: take("freeze"),
  /** The Redeemer's Shatter the Relics: scrap every Relic. Without it, 1.024×. */
  relics(g, d) {
    const ks = d.options.flatMap((c) => (c.kind === "relics" ? [c.k] : []));
    return ks.length ? first(d, "relics", (c) => c.k === Math.max(...ks)) : undefined;
  },
  /** The Magnate's Content with Your Riches: scrap the Monopoly of the type we hold least of. Unmeasured. */
  riches(g, d) {
    const c = g as Campaign;
    if (c.stack.at(-1)?.t === "riches") return best(d, "demand", (o) => -c.owned(d.seat, o.resource));
  },
  /** Vow of Survival: keep the Captives of the Rivals with the most Power. Unmeasured. */
  vow(g, d) {
    const c = g as Campaign;
    if (c.stack.at(-1)?.t === "vow") return best(d, "claim", (o) => c.players[o.of].power);
  },
  /** The Survivalist's Building Bunkers: always, capturing a Rival's agent where we can. Without it, 1.033×. */
  bunker(g, d) {
    return first(d, "bunker", (c) => c.rival !== null) ?? first(d, "bunker");
  },
  /**
   * Accept a Summit proposal or consent only when it plays out better: on 16 deals to the end of the
   * next chapter, everyone playing `fated`, by Power margin less twice the objective left. On a tie,
   * accept only a proposal that asks nothing of us. The playouts never propose. Against random proposals it accepted 37% of trades, 2 of
   * 5 gifts and 3 of 19 asks, in 42 ms an answer.
   */
  answer(g, d) {
    const [yes, no] = [true, false].map((k) => first(d, "answer", (o) => o.accept === k));
    if (no === undefined || yes === undefined) return no;
    const c = g as Campaign;
    return agrees(c, swings(c, yes, no, [d.seat], 1).flat()) ? yes : no;
  },
  /**
   * An Act's setup: a city before a starport, on the planet whose resource we want most, in the
   * cluster with the fewest buildings. Before `enforce`, `edicts` and `upgrade`, it took `fated` from
   * 1.379× to 1.481×. Then counting Rivals' buildings across the cluster, and not only in the
   * system, took it from 1.560× to 1.588×. Counting Rivals' buildings twice gave 1.572×. A starport first gave 1.351×. Seeking
   * clusters we've built in gave 1.466×. Ignoring them gave 1.461×.
   */
  settle: (g, d) =>
    best(d, "settle", (c) => {
      let built = 0;
      for (let s = c.system & ~3; s < (c.system & ~3) + 4; s++) built += g.buildings[s].filter((b) => b).length;
      return (c.piece === "city" ? 10 : 0) + want(g, TYPE[c.system]!) - built;
    }),
  /**
   * A Rival foils a Conspiracy that names whom `conspire` named when the Conspirator placed it: the sole
   * leader of its box's ambition then, which the table saw. With every seat doing it the Conspirator wins
   * 66.0% instead of 75.2% (8,000 campaigns each, people 39%). One seat doing it wins 1.038× (±0.020)
   * against `fated` with the old guess, the box's leader at the foil (20,000 campaigns). That guess won
   * 1.027× (±0.014) against never foiling.
   */
  unmask(g, d) {
    const c = g as Campaign;
    const named = (plot: number) => {
      const { places, power } = c.plots[plot].seen!;
      const top = places.some((x, i) => x === 1 && i < c.n) ? 1 : 2;
      const k = places.flatMap((x, i) => (i < c.n && x === top ? [i] : []));
      if (k.length) return k;
      const most = Math.max(...power);
      return power.flatMap((x, i) => (x === most ? [i] : []));
    };
    return first(d, "foil", (o) => o.of < c.n && !!c.plots[o.plot].seen && named(o.plot).length === 1 && named(o.plot)[0] === o.of) ?? first(d, "stop");
  },
  /** Conspire on the player in or tied for first in the box's ambition now. With nobody there, on the player with the most Power. */
  conspire(g, d) {
    const c = g as Campaign;
    const t = c.stack.at(-1) as { t: string; box: Ambition };
    if (t.t !== "plot") return;
    const place = c.places(t.box);
    const top = place.some((x, i) => x === 1 && i < c.n) ? 1 : 2;
    const power = Math.max(...c.players.map((p) => p.power));
    return first(d, "plot", (o) => o.of < c.n && place[o.of] === top) ?? first(d, "plot", (o) => o.of < c.n && c.players[o.of].power === power);
  },
  /**
   * Hide the Portal where the Pathfinder's Flagship has the longest way to go: a hop costs 1, and 1
   * more into a system with Blight or one a Rival controls. A planet in a cluster where the
   * Pathfinder can't pay for a Clue with what it holds counts 3 more.
   */
  hide(g, d) {
    const c = g as Campaign;
    const seat = (d.seat + 1) % c.n;
    const f = c.flagship[seat];
    if (!f) return;
    const dist = reach(c, [f.system], (s) => 1 + +(c.ships(s, c.B) > 0) + +rival(c, s, seat));
    const held = c.players[seat].slots.filter((r) => r !== null);
    const pays = (s: number) => held.some((r) => ![1, 2, 3].some((k) => TYPE[s - (s % 4) + k] === r));
    return best(d, "portal", (o) => dist[o.system] + (pays(o.system) ? 0 : 3));
  },
  /** The Pirate Haven goes on the planet farthest from Rivals' ships, 2 hops more if the Pirate controls it. */
  haven(g, d) {
    const c = g as Campaign;
    const dist = reach(c, ships(c, d.seat), () => 1);
    return best(d, "haven", (o) => dist[o.system] + (c.controller(o.system) === d.seat ? 2 : 0));
  },
  /** Each Rumor adds a cluster and a symbol the others don't show, so the pairs point at as many planets as can be. Then farthest from Rivals' ships. */
  spread(g, d) {
    const c = g as Campaign;
    const dist = reach(c, ships(c, d.seat), () => 1);
    const new_ = (s: number) =>
      +!c.rumors.some((r) => cluster(r.system) === cluster(s)) + +!c.rumors.some((r) => r.system % 4 === s % 4) + (c.haven !== null && s % 4 !== c.haven % 4 && cluster(s) !== cluster(c.haven) ? 1 : 0);
    return best(d, "spread", (o) => 100 * new_(o.system) + Math.min(dist[o.system], 99));
  },
  /**
   * The Imperial Council: enforce the Policy we have. Without it, 1.481×. Always changing to War,
   * Peace or Escalation gave 1.467× to 1.470×.
   */
  enforce: take("enforce"),
  /** Resolve edicts. Without it, 1.495×. Always resolving crises gave 1.473×. */
  edicts(g, d) {
    return first(d, "resolve", (c) => c.what === "edicts");
  },
  /**
   * Upgrade the Flagship whenever we can, with a city. Without it, 1.520×. With a starport first,
   * 1.499×. Upgrades before Armor, or Armor first, tied.
   */
  upgrade(g, d) {
    return first(d, "upgrade", (c) => c.piece === "city") ?? first(d, "upgrade");
  },
  /**
   * The Conspirator: refill the Court with a Guild card of ours to place a Conspiracy whenever we
   * can. Without it, 1.588×.
   */
  refill: take("scheme"),
  /** Take a resource from every Free city we raid. Without it, 1.676×. */
  plunder: take("plunder"),
  /** The Warden: claim a Fief whenever we can. Without it, 1.717×. With the Warden forced, 1.680× to 1.724×. */
  fief: take("fief"),
  /**
   * A Warden in Act II secures the Court card holding Claims of Nobility, or influences it. Under Medium,
   * 13.5% complete to 54.4%, wins 41.0% to 44.3% (2,061 campaigns). Securing without influencing: 12.0%.
   * Against a field without it, 1.030× (±0.014, 40,000 campaigns). People's Warden completes 33%.
   */
  reclaim(g, d) {
    const c = g as Campaign;
    if (c.era !== 2 || c.objective[d.seat] <= 0) return;
    const claims = (k: number) => c.attachments.some((x) => x.card.id === "F1602" && x.under === c.court[k]?.card);
    return first(d, "secure", (o) => claims(o.card)) ?? first(d, "influence", (o) => claims(o.card));
  },
  /**
   * The Blight Speaker: spawn Blight with Spore Ships whenever we can. Without it, 1.724×. With the
   * Blight Speaker forced, 1.690× to 1.725×.
   */
  spawn: take("spawn"),
  /**
   * A Rival of the Hegemon hits its Banners first, battles where a Banner is, and moves fresh ships
   * toward one. Against Medium it tied: 1.804× against 1.807× (40,000 campaigns). With the Hegemon
   * forced in a `fated` seat, Rivals who raze cut its Act II completion from 55.5% to 23.1% and its
   * wins from 41.1% to 35.3% (20,000 campaigns each). Scrapping one Banner at each chapter's end, the
   * upper bound, cut completion to 15.1%.
   */
  raze(g, d) {
    const c = g as Campaign;
    const h = c.fate.indexOf("F10");
    if (h < 0 || h === d.seat || !c.banners.length) return;
    const hit = first(d, "hit", (o) => o.target === "banner");
    if (hit !== undefined) return hit;
    return (
      best(d, "battle", (o) => (o.defender === h && c.banners.includes(o.system) ? o.assault : null)) ??
      toward(
        c,
        d,
        (s) => c.banners.includes(s),
        (o) => o.fresh > 1,
      )
    );
  },
  /**
   * The Magnate in Act I calls every Summit it can and exports in each, the 3 resources it wants least.
   * With the Magnate forced (20,000 campaigns): 10.0 spaces left to 8.3, 0% complete to 0.2%, wins
   * 40.8% to 39.9%. Calling Summits alone changed nothing, since these bots didn't propose in them.
   */
  exports(g, d) {
    const c = g as Campaign;
    if (c.era !== 1 || c.objective[d.seat] <= 0) return;
    const p = c.players[d.seat];
    return first(d, "summit") ?? best(d, "export", (o) => -o.slots.reduce((x, i) => x + want(g, p.slots[i]!), 0));
  },
  /**
   * The Partisan in Act I, when Medium wouldn't declare, leads its lowest card, so a Rival surpasses
   * and it can take the initiative back. Keeping the initiative advances nothing. With the Partisan
   * forced and `retake` on (20,000 campaigns): 7.0% complete to 7.5%, wins 37.9% to 37.8%. Leading
   * low even when Medium would declare: 0.6% complete.
   */
  yield(g, d) {
    const c = g as Campaign;
    if (c.era !== 1 || c.objective[d.seat] <= 0) return;
    if (STEPS.declare(g, d) !== undefined) return;
    return best(d, "lead", (o) => (o.declare ? null : -10 * o.card.number - o.card.pips));
  },
  /**
   * The Partisan in Act I follows with the lowest card that beats the round's best surpass, so it takes
   * the initiative. With the Partisan forced (20,000 campaigns): 6.0% complete to 6.9%, 5.0 spaces left
   * to 4.9, wins 38.2% to 38.5%. Seizing whenever it could lost: 4.8% complete, wins 33.9%.
   */
  retake(g, d) {
    const c = g as Campaign;
    if (c.era !== 1 || c.objective[d.seat] <= 0 || c.initiative === d.seat || c.seized !== null) return;
    return best(d, "play", (o) => (o.mode === "surpass" && (!c.surpass || o.card.number > c.surpass[1]) ? -o.card.number : null));
  },
  /**
   * A kept Caretaker in Act II secures a lore card whenever it can, and influences one when it can't.
   * Securing alone: 10.9% complete to 13.6%, wins flat. Influencing too: 33.4%, wins 36.7% to 44.5%
   * (1,000 campaigns). Against a field without it, 1.012× (40,000 campaigns).
   */
  lore(g, d) {
    const c = g as Campaign;
    if (c.era !== 2 || c.objective[d.seat] <= 0) return;
    return first(d, "secure", (o) => c.court[o.card]?.card.kind === "lore") ?? first(d, "influence", (o) => c.court[o.card]?.card.kind === "lore");
  },
  /**
   * A kept Advocate in Act II secures a Guild card of a suit it lacks, or influences one. Under Medium,
   * 34.7% complete to 48.2%, wins 45.4% to 42.8% (1,000 campaigns). People's Advocate wins 23%. Against
   * a field without it, 0.994× (40,000 campaigns).
   */
  suits(g, d) {
    const c = g as Campaign;
    if (c.era !== 2 || c.objective[d.seat] <= 0) return;
    const mine = new Set(c.players[d.seat].guild.map((x) => x.suit));
    const fresh = (k: number) => c.court[k]?.card.kind === "guild" && !mine.has(c.court[k].card.suit!);
    return first(d, "secure", (o) => fresh(o.card)) ?? first(d, "influence", (o) => fresh(o.card));
  },
  /**
   * Song of Freedom frees the Power leader's city. A Founder in Act II frees any Rival's city, where no
   * fresh Imperial ship is first, and its own in chapters 1 and 2. Medium had always declined. Kept
   * Founder: 36.7% complete to 35.6%, wins 31.2% to 33.3% (1,000 campaigns). Against a field without
   * it, 1.009× (40,000 campaigns).
   */
  song(g, d) {
    const c = g as Campaign;
    if (c.stack.at(-1)?.t !== "song") return;
    const founder = c.fate[d.seat] === "F2" && c.era === 2;
    const lead = Math.max(...c.players.map((p, s) => (s === d.seat ? -1 : p.power)));
    return best(d, "liberate", (o) => {
      const owner = c.buildings[o.system][o.slot]!.owner;
      if (owner === d.seat) return founder && c.chapter <= 2 ? 0 : null;
      const p = c.players[owner].power;
      if (!founder && p < lead) return null;
      return p + (founder && !c.fresh[o.system][c.E] ? 100 : 0);
    });
  },
  /**
   * The Hegemon Calls Spirits whenever it can, for the resource it wants most, and Calls Bodies whenever it
   * can. Medium had taken them at random. Against a field without it, 1.053× (±0.014, 40,000 campaigns).
   * The Hegemon in Act II won 47.3% and completed 29.6%, against 32.8% and 17.4% for the field's.
   */
  call(g, d) {
    const i = best(d, "spirits", (o) => want(g, TYPE[o.system]!));
    return i ?? first(d, "bodies");
  },
  /**
   * Happy Hosts pacifies when it captures 2 or more ships. Medium never had. Against a field without it,
   * 1.005× (±0.014, 40,000 campaigns). A kept Hegemon in Act III won 69.8% against the field's 64.2%.
   */
  pacify(g, d) {
    const c = g as Campaign;
    if (!d.options.some((o) => o.kind === "pacify")) return;
    let k = 0;
    c.damaged.forEach((row, s) => c.controls(s, d.seat) && row.forEach((n, o) => o !== d.seat && o !== c.B && (k += n)));
    return k >= 2 ? first(d, "pacify") : undefined;
  },
  /**
   * Blight Reapers harvests on a tax pip with no tax to take, for the resource it wants most. Blight Society
   * spares the Crisis when the holder controls a system with fresh Blight. Medium had never taken either.
   * Together against a field without them, 0.993× (±0.014, 40,000 campaigns). The Naturalist won 18.7%
   * against the field's 16.0%, and the Blight Speaker in Act III 49.4% against 43.3%.
   */
  harvest(g, d) {
    if (d.options.some((o) => o.kind === "tax")) return;
    return best(d, "harvest", (o) => (g.supply[o.as] ? want(g, o.as) : null));
  },
  society(g, d) {
    const c = g as Campaign;
    if (c.stack.at(-1)?.t !== "society") return;
    return c.fresh.some((row, s) => s < SYSTEMS && row[c.B] && c.controls(s, d.seat)) ? first(d, "society") : undefined;
  },
  /**
   * A kept Admiral in Act II uses every Foundry, damaged ships first. It has a Loyal starport at about 1
   * Edict in 10. Kept Admiral: 9.1% complete either way under the Fate-player, 3.2% under Medium, wins
   * flat (1,000 campaigns).
   */
  foundry(g, d) {
    const c = g as Campaign;
    if (c.era !== 2 || !c.regent[d.seat]) return;
    return first(d, "foundry", (o) => o.piece === "damaged") ?? first(d, "foundry");
  },
  /** Spore Guides returns agents from the cards where the Naturalist's lead is weakest. */
  recall(g, d) {
    const c = g as Campaign;
    return best(d, "recall", (o) => {
      const a = c.court[o.card].agents;
      return -(a[d.seat] - Math.max(...a.filter((_, s) => s !== d.seat)));
    });
  },
  /** A Rival of the Pirate guesses a planet that the Rumors it has seen allow. */
  sleuth(g, d) {
    const c = g as Campaign;
    return first(d, "guess", (o) => c.hideout(o.system, d.seat));
  },
  /**
   * Take what these cards give, which the default's `stop` refused: loot the Imperial Trust, stash the
   * Hoard, Feast Day, Guildmasters, Merchant League's resources. A Fate takes its own: the Advocate's
   * Demand, the Steward's Imperial Sponsor and Council Insiders, the Founder's Armistice. Kept Fates'
   * Act II (1,000 campaigns): the Advocate 18.6% complete to 34.7%, wins 42.9% to 45.4%; the Founder 33.9%
   * to 37.1%, wins flat. Against a field without it, 1.004× (40,000 campaigns).
   */
  boon(g, d) {
    const c = g as Campaign;
    const t = c.stack.at(-1)?.t;
    const fate = c.fate[d.seat];
    if (t === "loot") return best(d, "loot", (o) => want(g, o.resource));
    if (t === "stash") return best(d, "stash", (o) => want(g, o.r));
    if (t === "league") return best(d, "gain", (o) => want(g, o.resource));
    if (t === "feast") return first(d, "feast");
    if (t === "guildmaster") return first(d, "take");
    if (t === "summon" && fate === "F4") return first(d, "summon");
    if (t === "endow" && fate === "F1" && c.first === d.seat) return best(d, "endow", (o) => -want(g, o.resource));
    if (t === "insiders" && fate === "F1") return first(d, "insiders");
    if (t === "armistice" && fate === "F2") return first(d, "armistice");
  },
  /**
   * Take what a card gives for nothing: place the Commonwealth's marker, deliver Pilgrims, take Banners as
   * Trophies, release Captives, scrap others' ships at the Portal, place Sycophants and the Overlord's
   * ships, repair the Flagship, and send Rivals on a Pilgrimage of the suit they hold most of. The
   * default's `stop` took all of these. Against a field without it, 1.007× (40,000 campaigns). The
   * Commonwealth's marker took a kept Founder's Act II from 2.0% complete to 33.9%, wins 30.9% to 30.0%
   * (1,000 campaigns).
   */
  free(g, d) {
    const c = g as Campaign;
    const i = d.options.findIndex((o) => FREE.has(o.kind) || (o.kind === "seek" && o.owner !== d.seat));
    if (i >= 0) return i;
    return best(d, "pilgrimage", (o) => c.players.reduce((k, p, s) => k + (s === d.seat ? 0 : p.guild.filter((x) => x.suit === o.suit).length), 0));
  },
  /** The Blight Speaker's and Hegemon's Act II setups scrap ships from the supply first, keeping the ones on the map. */
  spores(g, d) {
    return first(d, "scrapShip", (o) => o.system < 0);
  },
  /**
   * The Partisan clears Outrage with People's Hero whenever it can. The default's `stop` had taken every
   * chance. A kept Partisan's Act II: 0.4% complete to 3.5%, wins 35.8% to 37.2% (1,000 campaigns).
   */
  hero: take("calm"),
  /**
   * The Steward in Acts I and II secures the Imperial Council whenever it can, and influences it while a Rival
   * has as many agents there. A Regent who secures the Council becomes First Regent, and the Steward
   * advances only for ambitions won as First Regent. With the Steward forced (20,000 campaigns): 6.3%
   * complete to 14.9%, 13.0 spaces left to 8.9, wins 31.2% to 31.5%. A kept Steward's Act II advances
   * for the Empire's clusters only as First Regent: 3.3% complete to 8.8%, wins 37.3% to 36.8% (400).
   */
  throne(g, d) {
    const c = g as Campaign;
    if (c.era > 2 || c.objective[d.seat] <= 0) return;
    const at = c.court.findIndex((x) => x.card.kind === "council");
    if (at < 0) return;
    const i = first(d, "secure", (o) => o.card === at);
    if (i !== undefined) return i;
    const mine = c.court[at].agents[d.seat] ?? 0;
    if (!c.court[at].agents.some((k, s) => s !== d.seat && s < c.n && k >= mine)) return;
    return first(d, "influence", (o) => o.card === at);
  },
  /**
   * The Advocate in Act I: Recover, discard a Guild card with no effect, secure Guild cards and use their
   * Preludes whenever it can. With the Advocate forced (20,000 campaigns), its completion went from
   * 0.1% to 12.0% and its spaces left from 15.0 to 9.1, wins 36.2% to 35.8%. Declaring an ambition
   * it places in, to keep Guild Overseers open, changed nothing (9.5% complete).
   */
  recover(g, d) {
    const c = g as Campaign;
    return c.era === 1 && c.objective[d.seat] > 0 && c.has(c.players[d.seat], "F403") ? first(d, "recover") : undefined;
  },
  /** The Advocate holding Guild Overseers discards a Guild card with no effect whenever it can in Act I. */
  shed: Object.assign(
    (g: Game, d: Decision) => {
      const c = g as Campaign;
      if (c.era !== 1 || c.objective[d.seat] <= 0 || !c.has(c.players[d.seat], "F403")) return;
      return first(d, "prelude", (o) => !!o.empty);
    },
    { empty: true },
  ),
  /** The Advocate secures a Guild card whenever it can in Act I. */
  guilds(g, d) {
    const c = g as Campaign;
    if (c.era !== 1 || c.objective[d.seat] <= 0) return;
    return first(d, "secure", (o) => c.court[o.card]?.card.kind === "guild");
  },
  /** The Advocate holding Guild Overseers uses a Guild card's Prelude whenever it can in Act I. */
  use(g, d) {
    const c = g as Campaign;
    if (!advocating(c, d.seat)) return;
    return first(d, "prelude", (o) => !o.empty);
  },
  /** Pick the Fate with the most edge in `WORTH`. Without a pick list, 1.056×. */
  fate(g, d) {
    if (!d.options.every((c) => c.kind === "fate")) return;
    const fates = d.options.map((c) => (c as { fate: string }).fate);
    const act = Math.max(...fates.map(dealtIn));
    const worth = fates.map((f) => WORTH[`${act}|${f}`] ?? 0);
    return worth.indexOf(Math.max(...worth));
  },
};

/**
 * What picking each Fate is worth, in points of campaign wins against the other Fate offered
 * (`scripts/picks.ts`, 80,000 campaigns on 2026-12-10 with `raze` and the Advocate's and the Steward's steps, ±0.8 a Fate). Each pick is cloned once per
 * Fate offered and played out with `fated` in every seat. Keys are the Act the pick is for and the
 * Fate. In Acts II and III a completed Fate may be kept. Rows with under 400 picks are left out, but the
 * Founder's: `gate.ts --kind fate` forked each completed Fate's keep or switch on the same dice (2026-12-13).
 */
const WORTH: Record<string, number> = {
  "1|F3": 2.3, // Magnate
  "1|F6": 1.5, // Partisan
  "1|F8": -0.0, // Believer
  "1|F5": -0.4, // Caretaker
  "1|F2": -0.4, // Founder
  "1|F4": -0.7, // Advocate
  "1|F7": -1.1, // Admiral
  "1|F1": -1.2, // Steward
  "2|F16": 3.1, // Warden
  "2|F10": 2.6, // Hegemon
  "2|F4": 2.5, // keep Advocate
  "2|F13": 2.5, // Blight Speaker
  "2|F5": 2.0, // keep Caretaker
  "2|F14": 1.9, // Pacifist
  "2|F6": 0.4, // keep Partisan
  "2|F15": 0.2, // Peacekeeper
  "2|F1": -2.1, // keep Steward
  "2|F9": -3.1, // Pathfinder
  "2|F11": -3.1, // Planet Breaker
  "2|F12": -4.1, // Pirate
  "2|F2": -4.5, // keep Founder, from `gate.ts --kind fate`: keeping lost to every B Fate but the Pathfinder
  "3|F10": 11.4, // keep Hegemon
  "3|F23": 11.4, // Conspirator
  "3|F16": 6.6, // keep Warden
  "3|F13": 5.7, // keep Blight Speaker
  "3|F14": 1.5, // keep Pacifist
  "3|F24": 0.3, // Judge
  "3|F20": -0.6, // Guardian
  "3|F22": -1.5, // Gate Wraith
  "3|F21": -1.6, // Naturalist
  "3|F17": -2.6, // Overlord
  "3|F19": -4.5, // Redeemer
  "3|F18": -6.5, // Survivalist
};

const FREE = new Set<Choice["kind"]>(["commonwealth", "deliver", "colors", "release", "fawn", "dread", "refit"]);
const KINDS: Record<string, Choice["kind"][]> = {
  salve: ["salve"],
  empath: ["declare"],
  well: ["spend"],
  escort: ["witness"],
  guard: ["move"],
  path: ["move"],
  seek: ["move"],
  teach: ["teach"],
  plant: ["move"],
  breach: ["move"],
  agenda: ["agenda"],
  relics: ["relics"],
  riches: ["demand"],
  vow: ["claim"],
  bunker: ["bunker"],
  answer: ["answer"],
  settle: ["settle"],
  hide: ["portal"],
  unmask: ["foil"],
  conspire: ["plot"],
  haven: ["haven"],
  spread: ["spread"],
  edicts: ["resolve"],
  upgrade: ["upgrade"],
  reclaim: ["secure", "influence"],
  raze: ["hit", "battle", "move"],
  exports: ["summit", "export"],
  yield: ["lead"],
  retake: ["play"],
  throne: ["secure", "influence"],
  lore: ["secure", "influence"],
  spores: ["scrapShip"],
  sleuth: ["guess"],
  recall: ["recall"],
  foundry: ["foundry"],
  harvest: ["harvest"],
  society: ["society"],
  pacify: ["pacify"],
  call: ["spirits", "bodies"],
  song: ["liberate"],
  suits: ["secure", "influence"],
  boon: ["loot", "stash", "gain", "feast", "take", "summon", "endow", "insiders", "armistice"],
  free: ["commonwealth", "deliver", "colors", "release", "fawn", "dread", "refit", "seek", "pilgrimage"],
  recover: ["recover"],
  shed: ["prelude"],
  guilds: ["secure"],
  use: ["prelude"],
  fate: ["fate"],
};
/** Moves the Pathfinder's Flagship toward the nearest planet the Clues allow where a resource it holds can pay for a Clue. */
const route: Step = (g, d) => {
  const c = g as Campaign;
  const f = c.flagship[d.seat];
  if (c.era !== 2 || !f || c.opened) return;
  const held = c.players[d.seat].slots.filter((r) => r !== null);
  const pays = (s: number) => {
    const gate = s - (s % 4);
    return held.some((r) => r !== TYPE[gate + 1] && r !== TYPE[gate + 2] && r !== TYPE[gate + 3]);
  };
  const fits = (s: number) => !!TYPE[s] && s < SYSTEMS && pays(s) && !c.clues.some((x) => x.system === s) && c.clues.every((x) => x.check === (cluster(s) === cluster(x.system) || s % 4 === x.system % 4));
  if (fits(f.system)) return;
  return toward(c, d, fits, (o) => !!o.flagship);
};
/** Steps `fated` takes only when named. `PLAYER` names most of them. */
export const TRY: Record<string, Step> = {
  /** `route`, taking along the fewest fresh ships, so the rest hold what they control. */
  lean(g, d) {
    const k = route(g, d);
    if (k === undefined) return;
    const o = d.options[k] as Of<"move">;
    let best = k;
    d.options.forEach((x, i) => {
      if (x.kind === "move" && x.flagship && x.from === o.from && x.to === o.to && x.fresh < (d.options[best] as Of<"move">).fresh) best = i;
    });
    return best;
  },
  /** Return Favors: force the deal whose playouts to the chapter's end beat stopping, on 4 seeds. */
  force(g, d) {
    const stop = d.options.findIndex((o) => o.kind === "stop");
    if (stop < 0 || !d.options.some((o) => o.kind === "force")) return;
    const c = g as Campaign;
    const worth = (i: number) => [1, 2, 3, 4].reduce((x, seed) => x + outlook(c, i, seed, [d.seat], 0)[0], 0);
    let [pick, top] = [stop, worth(stop)];
    d.options.forEach((o, i) => {
      if (o.kind !== "force") return;
      const w = worth(i);
      if (w > top) [pick, top] = [i, w];
    });
    return pick;
  },
  /** The Planet Breaker takes every Fragment it can. */
  shards: take("fragment"),
  /** With the Hammer, it prepares on the planet where its fresh ships most outnumber everyone else's, an unbroken one if it can. */
  forge(g, d) {
    const c = g as Campaign;
    if (c.hammer !== null) return;
    const edge = (s: number) => 2 * c.fresh[s][d.seat] - c.fresh[s].reduce((x, k) => x + k, 0) - (c.broken.includes(s) ? 1000 : 0);
    return best(d, "prepare", (o) => edge(o.system));
  },
  /** It breaks the world as soon as it can. */
  smash: take("breakWorld"),
  /** It battles at a Fragment planet it doesn't control. */
  siege(g, d) {
    const c = g as Campaign;
    if (c.era !== 2) return;
    return first(d, "battle", (o) => c.fragments.includes(o.system) && !c.controls(o.system, d.seat) && o.defender < c.n && o.assault + o.skirmish + o.raid > 0);
  },
  /** It plays the suit its plan needs next: Construction on a Fragment it controls or to Prepare, Aggression to Break, Mobilization otherwise. */
  suit(g, d) {
    const c = g as Campaign;
    if (c.era !== 2) return;
    const ours = (s: number) => c.controller(s) === d.seat || (c.fresh[s][c.E] > 0 && c.commands(d.seat, s));
    const want = c.hammer !== null ? "aggression" : c.hammers >= 6 || c.fragments.some(ours) ? "construction" : "mobilization";
    const acts = (o: Choice) => (o.kind === "lead" ? o.card.suit : o.kind === "play" ? (o.mode === "copy" ? c.lead?.suit : o.card.suit) : undefined);
    let best: number | undefined;
    d.options.forEach((o, i) => {
      if ((o.kind !== "lead" || o.declare) && o.kind !== "play") return;
      if (acts(o) !== want) return;
      const b = best === undefined ? undefined : d.options[best];
      const pips = (x: Choice) => (x.kind === "play" ? (x.mode === "surpass" ? x.card.pips : 1) : x.kind === "lead" ? x.card.pips : 0);
      if (!b || pips(o) > pips(b)) best = i;
    });
    return best;
  },
  /** Raiding parties: it moves the fewest fresh ships that would control the nearest Fragment planet it doesn't, toward it. */
  raid(g, d) {
    const c = g as Campaign;
    if (c.era !== 2 || c.hammers >= 6) return;
    const goal = (s: number) => c.fragments.includes(s) && !c.controls(s, d.seat);
    if (!c.fragments.some(goal)) return;
    const dist = hops(c, goal);
    const need = (s: number) => 1 + Math.max(0, ...c.fresh[s].map((k, o) => (o === d.seat || o === c.B ? 0 : k)));
    const targets = c.fragments.filter(goal);
    const from = targets.map((s) => hops(c, (t) => t === s));
    let best: number | undefined;
    d.options.forEach((o, i) => {
      if (o.kind !== "move" || o.flagship || o.damaged || !(dist[o.to] < dist[o.from])) return;
      const target = targets[targets.reduce((x, _, k) => (from[k][o.to] < from[x][o.to] ? k : x), 0)];
      if (o.fresh < need(target)) return;
      const b = best === undefined ? undefined : (d.options[best] as Of<"move">);
      if (!b || dist[o.to] < dist[b.to] || (dist[o.to] === dist[b.to] && o.fresh < b.fresh)) best = i;
    });
    return best;
  },
  /** It spends Material for Repair Hammer when it controls a Fragment. */
  ore(g, d) {
    const c = g as Campaign;
    if (c.era !== 2 || !c.fragments.some((s) => c.controls(s, d.seat))) return;
    return first(d, "spend", (o) => o.as === "material");
  },
  /** It moves toward the nearest Fragment planet it doesn't control, Flagship first. */
  hunt(g, d) {
    const c = g as Campaign;
    if (c.era !== 2 || c.hammers >= 6) return;
    const goal = (s: number) => c.fragments.includes(s) && !c.controls(s, d.seat);
    if (!c.fragments.some(goal)) return;
    return toward(c, d, goal, (o) => !!o.flagship) ?? toward(c, d, goal, (o) => o.fresh > 0);
  },
  /** Call a Summit whenever we can. */
  summon: take("summit"),
  /** Propose the trade `plan` finds, then ask for its other half. */
  propose(g, d) {
    const c = g as Campaign;
    if (d.options.some((o) => o.kind === "offer")) return plan(c, d);
    const t = c.stack.at(-1) as { t: string; to: number; give: Deal | null };
    if (t.t !== "ask") return;
    const key = planKey(c, d.seat, t.to, t.give, made(c));
    if (!plans.has(key)) return;
    const get = JSON.stringify(plans.get(key));
    return first(d, "ask", (o) => JSON.stringify(o.deal) === get);
  },
  /**
   * The Magnate offers a Rival a Favor for a resource of the type it holds most of without its
   * Monopoly. A Rival's resource advances it 2 in Act I, and the type nears a Monopoly in Act II.
   */
  monopoly(g, d) {
    const c = g as Campaign;
    const me = d.seat;
    const types = RESOURCES.filter((r, i) => c.monopolies[i] !== me && !c.retired.includes(i));
    const r = types.reduce<Resource | undefined>((a, b) => (a === undefined || c.owned(me, b) > c.owned(me, a) ? b : a), undefined);
    if (!r) return;
    const t = c.stack.at(-1) as { t: string; to: number; give: Deal | null };
    if (t.t === "ask") return t.give?.a === "favor" ? first(d, "ask", (o) => o.deal?.a === "resource" && c.loot(t.to, o.deal.slot) === r) : undefined;
    const refused = (c.stack.findLast((x) => x.t === "talks") as { refused?: string[] }).refused ?? [];
    return first(d, "offer", (o) => {
      if (o.deal?.a !== "favor") return false;
      const slot = c.players[o.to].slots.indexOf(r);
      return slot >= 0 && !refused.includes(proposal(me, o.to, o.deal, { a: "resource", slot }));
    });
  },
  nest(g, d) {
    const c = g as Campaign;
    const me = d.seat;
    if (c.era !== 2 || c.fate[me] !== "F13" || c.objective[me] <= 0) return;
    const blight = (s: number) => c.ships(s, c.B);
    const mine = (s: number) => c.ships(s, me);
    return toward(
      c,
      d,
      (s) => blight(s) > 0 && !mine(s),
      (o) => !blight(o.from) || mine(o.from) > o.fresh + (o.damaged ?? 0),
    );
  },
  /** The Partisan seizes in Act I by Provoking Outrage of a resource it holds none of and has no place in its ambition for. */
  sedition(g, d) {
    const c = g as Campaign;
    if (c.era !== 1 || c.objective[d.seat] <= 0 || c.stack.at(-1)?.t !== "seize") return;
    const p = c.players[d.seat];
    return first(d, "outrage", (o) => !p.slots.includes(o.resource) && !c.places(AMBITION[o.resource])[d.seat]);
  },
  /** The Advocate in Act I secures a Court card with a Guild card attached, or else influences one where a Rival has as many agents. */
  investigate(g, d) {
    const c = g as Campaign;
    if (c.era !== 1 || c.objective[d.seat] <= 0) return;
    const held = (k: number) => !!c.court[k] && c.attachments.some((x) => x.under === c.court[k].card && x.card.kind === "guild");
    return first(d, "secure", (o) => held(o.card)) ?? first(d, "influence", (o) => held(o.card) && Math.max(...c.court[o.card].agents.filter((_, s) => s !== d.seat)) >= c.court[o.card].agents[d.seat]);
  },
  /** A kept Founder in Act II battles Imperial ships in a system with a Free city, at the most assault dice. */
  liberty(g, d) {
    const c = g as Campaign;
    if (c.era !== 2 || c.objective[d.seat] <= 0) return;
    return best(d, "battle", (o) => (o.defender === c.E && c.fresh[o.system][c.E] > 0 && c.buildings[o.system].some((b) => b?.owner === c.F && b.kind === "city") ? 10 * o.assault + o.skirmish : null));
  },
  /** A kept Believer in Act II leads a Faithful card to declare an ambition with no Ideal that it leads alone, highest pips first. */
  ideal(g, d) {
    const c = g as Campaign;
    if (c.era !== 2 || c.objective[d.seat] <= 0) return;
    return best(d, "lead", (o) => (o.card.faithful && o.declare && !c.ideals[AMBITIONS.indexOf(o.declare)] && c.places(o.declare)[d.seat] === 1 ? o.card.pips : null));
  },
  /** A kept Magnate in Act II taxes and gains the type with no Monopoly yet that it has the most of, short of more than half. */
  corner(g, d) {
    const c = g as Campaign;
    if (c.era !== 2 || c.objective[d.seat] <= 0) return;
    const short = (r: Resource | null) => (!r || c.monopolies[RESOURCES.indexOf(r)] !== null || 2 * c.owned(d.seat, r) > 5 ? null : 1 + c.owned(d.seat, r));
    return best(d, "tax", (o) => short(o.as ?? (TYPE[o.system] as Resource))) ?? best(d, "gain", (o) => short(o.resource));
  },
  /**
   * The Conspirator in Act III leads declaring whenever it has a Conspiracy left: each one scores 1
   * every chapter until someone declares its ambition. The lowest card first. `differ.ts` found the
   * search declaring there (1.7% of decisions). Forced, against `fated` (3,000 campaigns each): 59.9%
   * complete to 79.7%, 1.840× a fair share to 2.397× (±0.12). Among bots: they guess Conspiracies only
   * by the ambition's leader.
   */
  scheme(g, d) {
    const c = g as Campaign;
    if (c.era !== 3 || c.fate[d.seat] !== "F23") return;
    const open = c.boxes(d.seat);
    return best(d, "lead", (o) => (o.declare && open.includes(o.declare) ? -10 * o.card.number - o.card.pips : null));
  },
  /**
   * The Hegemon slipstreams its Flagship toward the nearest planet where it could plant a Banner, the
   * most fresh ships along. `differ.ts` found the search slipstreaming in place of moves, Spirits and
   * upgrades (6% of decisions). Forced, against `fated` (3,000 campaigns each): 37.2% complete to
   * 88.0%, 1.195× a fair share to 1.569× (±0.12). People complete 31%.
   */
  sail(g, d) {
    const c = g as Campaign;
    const f = c.flagship[d.seat];
    if (c.era !== 2 || c.fate[d.seat] !== "F10" || !f) return;
    const open = (s: number) => bannerable(c, d.seat, s);
    if (open(f.system)) return;
    const dist = hops(c, open);
    return best(d, "slipstream", (o) => (o.by === undefined && dist[o.to] < dist[f.system] ? 100 - 10 * dist[o.to] + o.fresh : null));
  },
  /**
   * A kept Magnate in Act II declares at every lead for Merchant League's 2 resources, and takes them of the type without its Monopoly that it has most of. It secures the Council when it holds more than half of such a type, so the Edict gives it the Monopoly.
   * The Void Chroniclers' plan, Fable's step 2 (3,000 campaigns against `fated`, about 600 kept): 3.0%
   * complete to 7.3%, 7.45 spaces left to 6.92, 1.022× a fair share to 1.073× (±0.12). The declares and
   * gains alone: 6.1%, 7.00 left.
   */
  merchant(g, d) {
    const c = g as Campaign;
    if (c.era !== 2 || c.fate[d.seat] !== "F3" || c.objective[d.seat] <= 0 || !c.has(c.players[d.seat], "F302")) return;
    if (c.stack.at(-1)?.t === "league") return best(d, "gain", (o) => (c.monopolies[RESOURCES.indexOf(o.resource)] === d.seat ? null : c.owned(d.seat, o.resource)));
    const ready = RESOURCES.some((r, i) => c.monopolies[i] !== d.seat && !c.retired.includes(i) && 2 * c.owned(d.seat, r) > 5 - c.boxed.filter((x) => x === r).length);
    if (ready) {
      const i = first(d, "secure", (o) => c.court[o.card]?.card.kind === "council");
      if (i !== undefined) return i;
    }
    return best(d, "lead", (o) => (o.declare ? 10 * +(c.places(o.declare)[d.seat] === 1) + o.card.pips : null));
  },
  /**
   * A kept Founder in Act II declares once a chapter, for the Commonwealth ambition, where the Members
   * lead the non-Members most. Against `fated` (12,000 campaigns, about 640 kept): 58.7% complete to
   * 73.3%, 2.48 spaces left to 1.28, 0.710× a fair share to 0.594× (±0.10). Declaring only where the
   * Members lead: 73.6%, 0.606×.
   */
  charter(g, d) {
    const c = g as Campaign;
    if (c.era !== 2 || c.fate[d.seat] !== "F2" || !c.laws.includes("F214") || c.commonwealth) return;
    return best(d, "lead", (o) => {
      if (!o.declare) return null;
      const a = o.declare;
      const k = (member: boolean) => c.players.filter((_, s) => c.members[s] === member).map((q) => c.count(a, q));
      const lead = k(true).reduce((x, y) => x + y, 0) - Math.max(0, c.neutral?.[a] ?? 0, ...k(false));
      return 10 * lead + o.card.pips;
    });
  },
  /** An Outlaw Founder in Act I moves to control another system, keeping the one it leaves if it held that. */
  expand(g, d) {
    const c = g as Campaign;
    if (c.era !== 1 || c.objective[d.seat] <= 0 || c.regent[d.seat]) return;
    const most = (s: number) => {
      let k = 0;
      for (let p = 0; p < c.n; p++) if (p !== d.seat) k = Math.max(k, c.fresh[s][p]);
      return k;
    };
    return first(d, "move", (o) => {
      if (c.fresh[o.to][c.E] || c.holds(o.to, d.seat) || c.fresh[o.to][d.seat] + o.fresh <= most(o.to)) return false;
      return !c.holds(o.from, d.seat) || c.fresh[o.from][d.seat] - o.fresh > most(o.from);
    });
  },
  /** An Outlaw Founder in Act I battles Imperial ships where it would control the system without them, at the most dice. */
  evict(g, d) {
    const c = g as Campaign;
    if (c.era !== 1 || c.objective[d.seat] <= 0 || c.regent[d.seat]) return;
    return best(d, "battle", (o) => (o.defender === c.E && c.fresh[o.system][c.E] > 0 && c.controller(o.system) === d.seat ? 10 * (o.assault + o.skirmish) + o.skirmish - 20 * c.fresh[o.system][c.E] : null));
  },
  /** The Partisan in Act I passes its first leads of a chapter, with 5 cards or more and nobody passed yet, so it can retake the initiative. */
  waive(g, d) {
    const c = g as Campaign;
    if (c.era !== 1 || c.objective[d.seat] <= 0 || c.passes > 0 || c.players[d.seat].hand.length < 5) return;
    return first(d, "pass");
  },
  /** The Advocate in Act I influences a Guild card in place of a tax, where its agents are closest to a Rival's most. */
  lobby(g, d) {
    const c = g as Campaign;
    if (c.era !== 1 || c.objective[d.seat] <= 0 || !d.options.some((o) => o.kind === "tax")) return;
    return best(d, "influence", (o) => {
      const k = c.court[o.card];
      if (!k || k.card.kind !== "guild") return null;
      const rival = Math.max(...k.agents.filter((_, s) => s !== d.seat));
      return 10 - Math.abs(rival - k.agents[d.seat]);
    });
  },
  /** The Planet Breaker in Act II moves its Flagship by Slipstream toward the nearest Fragment it doesn't control, which `hunt`'s moves never do. */
  drift(g, d) {
    const c = g as Campaign;
    const f = c.flagship[d.seat];
    if (c.era !== 2 || c.hammers >= 6 || !f) return;
    const dist = hops(c, (s) => c.fragments.includes(s) && !c.controls(s, d.seat));
    return best(d, "slipstream", (o) => (o.by === undefined && dist[o.to] < dist[f.system] ? 100 - 10 * dist[o.to] + o.fresh : null));
  },
  /**
   * Campaign Kit One's Founder, who becomes an Outlaw only by declaring, also leaves in Act I's second chapter. With
   * `KIT=1` against `fated` (8,000 campaigns a side): 20.7% complete to 35.7%, wins 35.9% to 34.9%.
   */
  leave2(g, d) {
    const c = g as Campaign;
    if (c.kit && c.era === 1 && c.chapter === 2) return first(d, "leave");
  },
  /** Campaign Kit One's Pathfinder, whose Uncover is an Influence action: with its Flagship where it can uncover, it leads or follows for an Influence pip. */
  survey(g, d) {
    const c = g as Campaign;
    if (!c.kit || c.era !== 2 || c.opened) return;
    const can: Choice[] = [];
    c.uncoverable(d.seat, can);
    if (!can.length) return;
    const influences = (suit: string) => (ACTIONS as Record<string, readonly string[]>)[suit]?.includes("influence");
    const i = d.options.findIndex((o) => {
      if (o.kind === "lead") return !o.declare && influences(o.card.suit);
      if (o.kind !== "play") return false;
      if (o.mode === "copy") return influences(c.lead!.suit);
      return influences(o.card.mandate ? c.lead!.suit : o.card.suit);
    });
    return i < 0 ? undefined : i;
  },
  /** The Pirate in Act II raids the Free States with every raid die it can: a raid there plunders the planet's resource onto the Hoard. */
  maraud(g, d) {
    const c = g as Campaign;
    if (c.era !== 2 || c.objective[d.seat] <= 0) return;
    return best(d, "battle", (o) => (o.defender === c.F && TYPE[o.system] && c.supply[TYPE[o.system]!] > 0 ? 10 * o.raid + o.skirmish + o.assault : null));
  },
  /** The Pirate in Act II moves its fresh ships toward the nearest Free building on a planet whose resource the supply still has. */
  prowl(g, d) {
    const c = g as Campaign;
    if (c.era !== 2 || c.objective[d.seat] <= 0) return;
    const goal = (s: number) => !!TYPE[s] && c.supply[TYPE[s]!] > 0 && c.buildings[s].some((b) => b?.owner === c.F) && c.fresh[s][d.seat] === 0;
    return toward(c, d, goal, (o) => o.fresh > 0);
  },
  /** The Peacekeeper in Act II moves fresh ships toward the nearest Weapons planet without Imperial ships that it doesn't hold, leaving a fresh ship on each it does. */
  arms(g, d) {
    const c = g as Campaign;
    if (c.era !== 2 || c.objective[d.seat] <= 0) return;
    const goal = (s: number) => TYPE[s] === "weapon" && !c.fresh[s][c.E] && !c.holds(s, d.seat);
    return toward(c, d, goal, (o) => o.fresh > 0 && !(TYPE[o.from] === "weapon" && c.holds(o.from, d.seat) && c.fresh[o.from][d.seat] - o.fresh < 1));
  },
  armory(g, d) {
    const c = g as Campaign;
    if (c.era !== 2 || c.objective[d.seat] <= 0) return;
    for (let i = 0; i < d.options.length; i++) {
      const o = d.options[i] as { kind: string; system?: number; resource?: Resource };
      if (o.kind === "tax" && TYPE[o.system!] === "weapon") return i;
      if ((o.kind === "gain" || o.kind === "loot" || o.kind === "endow") && o.resource === "weapon") return i;
    }
    if (d.options.some((o) => o.kind === "discard")) return best(d, "discard", (o) => (o.resource === "weapon" ? null : 1));
  },
  /**
   * The Founder leaves the Empire in Act I's first chapter at 3 or more players, and in Act II whenever
   * it can. Paired forks (4,437) found leaving completes Act I only from chapter 1,
   * and costs about 10 points of wins at 2 players. Against `fated` (2,000 campaigns each, ±0.06):
   * this 0.988× a fair share and 15% complete, leaving whenever it can 0.929× and 31%, never 1.022×
   * and 0%. Against Medium: 1.615×, 1.405× and 1.834×. Every Fate leaving lost wins for 12 of the
   * 16 A and B Fates (2,000 to 4,000 campaigns each), so only the Founder leaves.
   */
  leave: picking(["leave"], (g, d) => {
    const c = g as Campaign;
    if (c.era > 1 || (c.chapter === 1 && c.n >= 3)) return first(d, "leave");
  }),
  /** The Admiral in Act I attacks with Imperial ships whenever it can, at the most assault dice. */
  navy(g, d) {
    const c = g as Campaign;
    if (c.era !== 1 || !c.objective[d.seat] || !c.regent[d.seat]) return;
    return best(d, "battle", (o) => (o.imperial ? 10 * o.assault + o.skirmish : null));
  },
  /** The Admiral in Act I moves Imperial ships toward the nearest Blight or Free building. */
  patrol(g, d) {
    const c = g as Campaign;
    if (c.era !== 1 || !c.objective[d.seat] || !c.regent[d.seat]) return;
    const prey = (s: number) => c.ships(s, c.B) > 0 || c.buildings[s].some((b) => b?.owner === c.F);
    return toward(c, d, prey, (o) => !!o.imperial?.[0]);
  },

  /**
   * A kept Admiral in Act II taxes a Rival Regent's city, capturing their agent for 2. Under the
   * Fate-player: 9.1% complete to 12.7%, wins 30.5% to 29.4% (1,000 campaigns). Attacking Outlaws with
   * Imperial ships changed no pick. Repairing damaged Imperial ships first: 11.9% (noise).
   */
  levy(g, d) {
    const c = g as Campaign;
    if (c.era !== 2 || c.objective[d.seat] <= 0 || !c.regent[d.seat]) return;
    return first(d, "tax", (o) => {
      const b = c.buildings[o.system][o.slot];
      return !!b && b.owner !== d.seat && b.owner < c.n && c.regent[b.owner] && c.players[b.owner].agents > 0;
    });
  },
  /**
   * A kept Admiral in Act II places Requisition's ships beside the most planets with no fresh Imperial
   * ship. With `crown`, under the Fate-player: 17.9% complete to 20.2%, wins 28.9% to 31.0% (1,000 campaigns).
   */
  staging(g, d) {
    const c = g as Campaign;
    if (c.era !== 2 || c.objective[d.seat] <= 0) return;
    return best(d, "requisition", (o) => c.adj[o.system].filter((s) => s < SYSTEMS && !isGate(s) && !c.fresh[s][c.E]).length);
  },
  /**
   * A kept Admiral in Act II, outside Escalation and not First Regent, secures the Council, or else
   * influences it. Under the Fate-player with `levy`: 12.7% complete to 17.9%, wins 29.4% to 28.9% (1,000 campaigns).
   */
  crown(g, d) {
    const c = g as Campaign;
    if (c.era !== 2 || c.objective[d.seat] <= 0 || !c.regent[d.seat] || c.first === d.seat || c.govern[0] === "escalation") return;
    const council = (o: { card: number }) => c.court[o.card]?.card.kind === "council";
    return first(d, "secure", council) ?? first(d, "influence", council);
  },
  /**
   * A kept Admiral in Act II moves fresh Imperial ships toward the nearest planet without them, leaving
   * one behind on a planet. With `escalate` in Act II too, under Medium: 4.3% complete to 8.0%, wins
   * 37.5% to 33.3% (400 campaigns). The Fate-player: 12% to 16%, wins 25.0% to 26.6% (100).
   */
  occupy(g, d) {
    const c = g as Campaign;
    if (c.era !== 2 || c.objective[d.seat] <= 0 || !c.regent[d.seat]) return;
    return toward(
      c,
      d,
      (s) => !isGate(s) && !c.fresh[s][c.E],
      (o) => !!o.imperial?.[0] && (isGate(o.from) || c.fresh[o.from][c.E] > o.imperial[0]),
    );
  },
  /**
   * `recover` under a Guild card whose Prelude discards it first, then any Guild card, so one secure takes two. Found by
   * the funnel (`scripts/sheets/F4.ts`). The Advocate forced against Medium, 4,000 campaigns a side: 23.1% complete to
   * 29.6%, 6.5 spaces left to 6.0, wins 67.5% to 67.8%.
   */
  recover2(g, d) {
    const c = g as Campaign;
    if (c.era !== 1 || c.objective[d.seat] <= 0 || !c.has(c.players[d.seat], "F403")) return;
    return best(d, "recover", (o) => {
      const card = c.court[o.card]?.card;
      return card?.kind !== "guild" ? 0 : /Prelude:\**\s*You may discard this/.test(card.text) ? 2 : 1;
    });
  },
  /** The Pacifist holding Psionic leads a card that declares Empath while it's undeclared, the fewest pips first. */
  pledge(g, d) {
    const c = g as Campaign;
    if (c.era !== 2 || c.objective[d.seat] <= 0 || c.markers.some((m) => m.box === "empath")) return;
    if (!c.well && !c.players[d.seat].slots.includes("psionic")) return;
    return best(d, "lead", (o) => (o.declare === "empath" ? -o.card.pips : null));
  },
  /** The Pacifist taxes and gains Psionic first. */
  psi(g, d) {
    const c = g as Campaign;
    if (c.era !== 2 || c.objective[d.seat] <= 0) return;
    return best(d, "tax", (o) => ((o.as ?? TYPE[o.system]) === "psionic" ? 1 : null)) ?? first(d, "gain", (o) => o.resource === "psionic");
  },
  /**
   * The Partisan with People's Hero in Act II seizes with Outrage of a type it holds no resource or Guild card of, where
   * Rivals hold the fewest Guild cards, so seizing costs it nothing and People's Hero can pay later. A kept Partisan's
   * Act II (`act.ts --kept`, 3,000 campaigns a side): 5.5% complete to 19.4%, wins 35.6% to 36.4%.
   */
  riot(g, d) {
    const c = g as Campaign;
    if (c.era !== 2 || c.objective[d.seat] <= 0 || !c.knows(d.seat, "F617") || c.stack.at(-1)?.t !== "seize") return;
    const p = c.players[d.seat];
    const count = (seat: number, r: Resource) => c.players[seat].guild.filter((x) => x.suit === r).length;
    return best(d, "outrage", (o) => {
      if (p.slots.includes(o.resource) || count(d.seat, o.resource)) return null;
      return -Math.max(...c.players.map((_, s) => (s === d.seat ? 0 : count(s, o.resource))));
    });
  },
  /** The Partisan with People's Hero secures, then influences, Guild cards of its Outrage suits. */
  rally(g, d) {
    const c = g as Campaign;
    if (c.era !== 2 || c.objective[d.seat] <= 0 || !c.knows(d.seat, "F617")) return;
    const suits = c.players[d.seat].outrage;
    const fits = (i: number) => c.court[i]?.card.kind === "guild" && suits.includes(c.court[i].card.suit as Resource);
    return first(d, "secure", (o) => fits(o.card)) ?? first(d, "influence", (o) => fits(o.card));
  },
  /** The Steward in Act I bargains with the Rival with the most agents on a card, when that's at least 2, so its influences can reach the Council. */
  bargain(g, d) {
    const c = g as Campaign;
    if (c.era !== 1 || c.fate[d.seat] !== "F1" || c.objective[d.seat] <= 0) return;
    return best(d, "bargain", (o) => {
      const k = c.court[o.card]?.agents[o.rival] ?? 0;
      return k >= 2 && c.court[o.card].card.kind !== "council" ? k : null;
    });
  },
  /** The Founder takes Parade Fleets' 2 ships, at a Free city where it doesn't control the system first. */
  parade(g, d) {
    const c = g as Campaign;
    if (c.era !== 1 || c.objective[d.seat] <= 0) return;
    return best(d, "parade", (o) => (c.controls(o.system, d.seat) ? 0 : 1));
  },
  /** The Redeemer taxes and gains Relics first. */
  relic(g, d) {
    const c = g as Campaign;
    if (c.era !== 3 || c.fate[d.seat] !== "F19" || c.objective[d.seat] <= 0) return;
    return best(d, "tax", (o) => ((o.as ?? TYPE[o.system]) === "relic" ? 1 : null)) ?? first(d, "gain", (o) => o.resource === "relic");
  },
  /** The Judge with The Arbiter gives the piece that ties the most declared ambitions for first, tried on a copy, or nothing. */
  balance(g, d) {
    const c = g as Campaign;
    if (c.era !== 3 || c.objective[d.seat] <= 0 || !d.options.some((o) => o.kind === "bestow")) return;
    const ties = (x: Campaign) =>
      x.markers.filter((m) => {
        if (!m.box) return false;
        const k = x.players.map((p) => x.count(m.box!, p));
        const top = Math.max(...k);
        return top > 0 && k.filter((v) => v === top).length > 1;
      }).length;
    const now = ties(c);
    let pick: number | undefined;
    let most = now;
    d.options.forEach((o, i) => {
      if (o.kind !== "bestow") return;
      const x = c.clone() as Campaign;
      x.apply(o);
      const t = ties(x);
      if (t > most) [most, pick] = [t, i];
    });
    return pick ?? first(d, "stop");
  },
  /** The Admiral in Acts I and II sets the Escalation policy, whose Imperial ships it advances for. */
  escalate(g, d) {
    const c = g as Campaign;
    if (c.era > 2 || !c.objective[d.seat]) return;
    return c.govern[0] === "escalation" ? first(d, "enforce") : first(d, "policy", (o) => o.policy === "escalation");
  },
  /** The Steward in Act II sets the Escalation policy, whose Demand fills the Imperial Trust with three types. */
  tribute(g, d) {
    const c = g as Campaign;
    if (c.era !== 2 || !c.objective[d.seat]) return;
    return c.govern[0] === "escalation" ? first(d, "enforce") : first(d, "policy", (o) => o.policy === "escalation");
  },
};
const TRY_KINDS: Record<string, Choice["kind"][]> = {
  pledge: ["lead"],
  tribute: ["enforce", "policy"],
  rally: ["secure", "influence"],
  relic: ["tax", "gain"],
  psi: ["tax", "gain"],
  lean: ["move"],
  arms: ["move"],
  armory: ["tax", "gain", "loot", "endow", "discard"],
  nest: ["move"],
  drift: ["slipstream"],
  survey: ["lead", "play"],
  riot: ["outrage"],
  leave2: ["leave"],
  maraud: ["battle"],
  prowl: ["move"],
  lobby: ["influence"],
  waive: ["pass"],
  expand: ["move"],
  evict: ["battle"],
  scheme: ["lead"],
  sail: ["slipstream"],
  merchant: ["gain", "lead", "secure"],
  charter: ["lead"],
  corner: ["tax", "gain"],
  ideal: ["lead"],
  liberty: ["battle"],
  investigate: ["secure", "influence"],
  sedition: ["outrage"],
  propose: ["offer", "ask"],
  monopoly: ["offer", "ask"],
  escalate: ["enforce", "policy"],
  recover2: ["recover"],
  balance: ["bestow", "stop"],
  navy: ["battle"],
  patrol: ["move"],
  occupy: ["move"],
  levy: ["tax"],
  crown: ["secure", "influence"],
  staging: ["requisition"],
  forge: ["prepare"],
  smash: ["breakWorld"],
  siege: ["battle"],
  hunt: ["move"],
  ore: ["spend"],
  suit: ["lead", "play"],
  raid: ["move"],
};

/**
 * Each of `seats`' Power margin less twice its objective left, after taking option `i` (if any) on a
 * copy of `c0` and playing on with `fated` to the end of the chapter `ahead` chapters on.
 */
function outlook(c0: Campaign, i: number | null, seed: number, seats: number[], ahead = 1): number[] {
  const c = c0.clone() as Campaign;
  c.rng = mulberry32(seed);
  const me = (bot ??= fated(PLAYER));
  c.policies = c.policies.map(() => me);
  c.tradeless = true;
  try {
    const d = c.decision();
    if (i !== null) c.apply(d!.options[i]);
    for (let e = c.decision(); e && c.chapter <= c0.chapter + ahead && c.era === c0.era; e = c.decision()) c.apply(e.options[me.choose(c, e)]);
  } catch {
    return seats.map(() => -30);
  }
  return seats.map((s) => c.margin(s) - 2 * c.objective[s]);
}

/** The Negotiation actions a bot trades: resources by type, Favors, Captives, Trophies, the Empire and lore. */
function tradable(c: Campaign, from: number, to: number): (Deal | null)[] {
  const seen = new Set<string>();
  const out: (Deal | null)[] = [null];
  for (const d of c.deals(from, to)) {
    if (!["resource", "favor", "owed", "captive", "trophy", "invite", "petition", "forgive", "lore", "shape", "audit", "pardon", "honor"].includes(d.a) || (d.a === "shape" && d.policy === c.govern[0])) continue;
    const key = d.a === "resource" ? `resource ${c.loot(from, d.slot)}` : d.a === "trophy" ? `trophy ${d.of}` : JSON.stringify(d);
    if (!seen.has(key)) out.push(d);
    seen.add(key);
  }
  return out;
}

/** The proposals `plan` settled on, by Summit, seat, Rival and what it gives, for the `ask` that follows. */
const plans = new Map<string, Deal | null>();
const planKey = (c: Campaign, seat: number, to: number, give: Deal | null, made: number) => `${c.era}.${c.chapter}.${made}.${seat}.${to}.${JSON.stringify(give)}`;
/** Proposals made so far in this Summit. */
const made = (c: Campaign) => (c.stack.findLast((t) => t.t === "talks") as { made: number[] } | undefined)?.made.reduce((x, k) => x + k, 0) ?? 0;

/**
 * A Summit proposal: every trade of `tradable` actions with each Rival, played out to the chapter's end
 * on 2 deals for both sides. 4 deals took 1.46× as long and moved no scorecard number past the noise
 * (2,000 campaigns). Playing to the next chapter's end, as `answer` does, took 3.1× as long
 * and moved no scorecard number past the noise but the Magnate's Act I, 80% complete to 95% (600
 * campaigns). The 3 that gain us most among those that gain the Rival too play out again: the Rival's
 * `answer` cut short at the chapter's end, and our gain on 16 deals. The full `answer` took 13% longer
 * and moved nothing past the noise. The best one the Rival would accept wins.
 */
function plan(c0: Campaign, d: Decision): number | undefined {
  const me = d.seat;
  const offers = new Map<string, number>();
  d.options.forEach((o, i) => o.kind === "offer" && offers.set(`${o.to} ${JSON.stringify(o.deal)}`, i));
  const refused = (c0.stack.findLast((t) => t.t === "talks") as { refused?: string[] } | undefined)?.refused ?? [];
  const base = new Map<number, number[][]>();
  const scored: { to: number; give: Deal | null; get: Deal | null; mine: number; theirs: number }[] = [];
  for (let to = 0; to < c0.n; to++) {
    if (to === me) continue;
    const at = (seed: number) => outlook(c0, null, seed, [me, to], 0);
    base.set(to, [1, 2].map(at));
    const wanted = tradable(c0, to, me);
    for (const give of tradable(c0, me, to)) {
      if (!offers.has(`${to} ${JSON.stringify(give)}`)) continue;
      for (const get of wanted) {
        // online, people accepted 1 of 10 bots' proposals that asked for something for nothing, and bots repeated refused ones
        if (!give || refused.includes(proposal(me, to, give, get)) || c0.consents(me, to, give, get).length) continue;
        const c = c0.clone() as Campaign;
        c.talking = true;
        try {
          c.credits([{ by: me, on: to, d: give }, ...(get ? [{ by: to, on: me, d: get }] : [])]);
          c.deal(me, to, give, true);
          if (get) c.deal(to, me, get, true);
        } catch {
          continue;
        }
        c.talking = false;
        let [mine, theirs] = [0, 0];
        for (let seed = 1; seed <= 2; seed++) {
          const [a, b] = outlook(c, null, seed, [me, to], 0);
          mine += a - base.get(to)![seed - 1][0];
          theirs += b - base.get(to)![seed - 1][1];
        }
        if (mine > 0 && theirs > 0) scored.push({ to, give, get, mine, theirs });
      }
    }
  }
  scored.sort((a, b) => b.mine - a.mine);
  let pick: { i: number; gain: number; to: number; give: Deal | null; get: Deal | null } | undefined;
  for (const s of scored.slice(0, 3)) {
    const i = offers.get(`${s.to} ${JSON.stringify(s.give)}`)!;
    const c = c0.clone() as Campaign;
    c.apply(d.options[i]);
    const ask = c.decision();
    const j = ask?.options.findIndex((o) => o.kind === "ask" && JSON.stringify(o.deal) === JSON.stringify(s.get)) ?? -1;
    if (!ask || j < 0) continue;
    c.apply(ask.options[j]);
    const e = c.decision();
    if (!e || e.seat !== s.to) continue;
    const yes = first(e, "answer", (o) => o.accept)!;
    const no = first(e, "answer", (o) => !o.accept)!;
    const gains = swings(c, yes, no, [s.to, me], 0);
    if (
      !agrees(
        c,
        gains.map((x) => x[0]),
      )
    )
      continue;
    const gain = gains.reduce((x, y) => x + y[1], 0);
    if (gain > 0 && (!pick || gain > pick.gain)) pick = { i, gain, ...s };
  }
  if (!pick) return;
  if (plans.size > 1000) plans.clear();
  plans.set(planKey(c0, me, pick.to, pick.give, made(c0) + 1), pick.get);
  return pick.i;
}

/** The Advocate holding Guild Overseers in Act I, its objective not done. */
const advocating = (c: Campaign, seat: number) => c.era === 1 && c.fate[seat] === "F4" && c.objective[seat] > 0 && c.has(c.players[seat], "F403");

/** Each system's cheapest way from any of `from`, paying `cost(t)` to enter `t`. */
function reach(c: Campaign, from: number[], cost: (s: number) => number): number[] {
  const dist: number[] = Array(c.adj.length).fill(Infinity);
  const done: boolean[] = Array(c.adj.length).fill(false);
  for (const s of from) dist[s] = 0;
  for (;;) {
    let u = -1;
    for (let s = 0; s < dist.length; s++) if (!done[s] && dist[s] < Infinity && (u < 0 || dist[s] < dist[u])) u = s;
    if (u < 0) return dist;
    done[u] = true;
    for (const t of c.adj[u]) dist[t] = Math.min(dist[t], dist[u] + cost(t));
  }
}

function rival(c: Campaign, s: number, seat: number) {
  const k = c.controller(s);
  return k !== null && k !== seat && k < c.n;
}

/** The systems with a Rival's fresh or damaged ships. */
function ships(c: Campaign, seat: number): number[] {
  const out: number[] = [];
  for (let s = 0; s < c.fresh.length; s++) for (let p = 0; p < c.n; p++) if (p !== seat && c.ships(s, p) > 0) (out.push(s), (p = c.n));
  return out;
}

/** Each system's distance to the nearest one `goal` accepts. */
function hops(c: Campaign, goal: (s: number) => boolean): number[] {
  const dist = Array(c.adj.length).fill(Infinity);
  const queue: number[] = [];
  for (let s = 0; s < c.adj.length; s++) if (goal(s)) ((dist[s] = 0), queue.push(s));
  for (let i = 0; i < queue.length; i++) for (const t of c.adj[queue[i]]) if (dist[t] === Infinity) ((dist[t] = dist[queue[i]] + 1), queue.push(t));
  return dist;
}

/** The move that brings the most fresh ships closer to the nearest system `goal` accepts. */
function toward(c: Campaign, d: Decision, goal: (s: number) => boolean, ok: (o: Of<"move">) => boolean): number | undefined {
  const dist = hops(c, goal);
  let best: number | undefined;
  d.options.forEach((o, i) => {
    if (o.kind !== "move" || !ok(o) || !(dist[o.to] < dist[o.from])) return;
    const b = best === undefined ? undefined : (d.options[best] as Of<"move">);
    if (!b || dist[o.to] < dist[b.to] || (dist[o.to] === dist[b.to] && o.fresh > b.fresh)) best = i;
  });
  return best;
}

/** Campaign Kit One's new choices, for every Fate. Only the Founder's `leave` goes Outlaw on a declare. */
const kit: Step = (g, d) => {
  const c = g as Campaign;
  if (!c.kit) return;
  const t = c.stack.at(-1)!;
  const power = (seat: number) => c.players[seat].power;
  switch (t.t) {
    case "rebel":
    case "demand":
      return first(d, "stop");
    case "revolt":
      return c.empty(c.players[d.seat]) ? first(d, "gain") : first(d, "stop");
    case "throne":
      // the Founder advances as an Outlaw
      return c.fate[d.seat] === "F2" ? first(d, "stop") : first(d, "enlist");
    case "poach":
      return first(d, "anoint") ?? 0;
    case "tiebreak":
      return first(d, "anoint", (o) => o.seat === d.seat) ?? best(d, "anoint", (o) => -power(o.seat));
    case "arms":
      return first(d, "anoint", (o) => o.seat === d.seat) ?? best(d, "anoint", (o) => -power(o.seat));
    case "leaving":
      // the last Regent to go pays for the Trust
      return first(d, "anoint", (o) => o.seat === d.seat) ?? best(d, "anoint", (o) => -power(o.seat));
    case "manage": {
      const [mine, theirs] = [c.players[d.seat].hand, c.players[t.rival].hand];
      return best(d, "manipulate", (o) => (o.give! < mine.length ? value(theirs[o.take!]) - value(mine[o.give!]) : 0));
    }
    case "short":
      return first(d, "anoint", (o) => o.seat !== d.seat);
    case "ditch":
    case "laugh":
      return 0;
    case "dividends":
      return best(d, "parade", (o) => (c.present(o.system, d.seat) ? 1 : 0));
    case "titles":
      return first(d, "titles", (o) => o.now);
    case "unmonopoly":
      return best(d, "gain", (o) => (c.monopolies[RESOURCES.indexOf(o.resource)] === d.seat ? -100 : power(c.monopolies[RESOURCES.indexOf(o.resource)] ?? d.seat)));
    case "looms":
      return best(d, "parade", (o) => {
        const blight = [0, 1, 2, 3].reduce((x, k) => x + c.ships(cluster(o.system) * 4 + k, c.B), 0);
        return Math.min(10 * blight, 10 * c.players[d.seat].ships) - 30 * c.fresh[o.system][c.B] - 10 * c.damaged[o.system][c.B] + (c.controls(o.system, d.seat) ? 5 : 0) + (c.present(o.system, d.seat) ? 2 : 0);
      });
    case "ships":
      return t.regents[0] === d.seat ? (first(d, "foundry", (o) => o.piece === "damaged") ?? first(d, "foundry")) : (first(d, "foundry", (o) => o.piece === "fresh") ?? first(d, "foundry"));
    case "rogue":
      return best(d, "drop", (o) => -(c.players[d.seat].guild[o.card].keys ?? 0));
  }
};
/** What an action card is worth in a hand: its pips, and a 7's seize. */
const value = (x: Card) => (x.event ? 0 : x.pips + 2 * +(x.number === 7));
/** What only the new Fates' cards offer. */
const RARE: Choice["kind"][] = [
  "broker",
  "infiltrate",
  "expose",
  "entrust",
  "proclaim",
  "heed",
  "ready",
  "dance",
  "waltz",
  "beckon",
  "barter",
  "couple",
  "present",
  "endorse",
  "tribute",
  "regime",
  "shape",
  "pardon",
  "honor",
  "expand",
  "fee",
  "forge",
  "heist",
  "ambush",
  "mug",
  "surrender",
  "clash",
  "rise",
  "tap",
  "reserve",
  "foremost",
  "unpledge",
  "canvass",
  "liberate",
  "mutiny",
  "rally",
];
const RARE_SET = new Set(RARE);
/** The Councilor, the Radical, the Socialite, the Boss, the Spymaster, the Herald, and the Machine, for every Fate their cards reach. The Boss Clashes in Act II where the hits it expects take at least an agent. */
const halls: Step = (g, d) => {
  const c = g as Campaign;
  const fate = c.fate[d.seat];
  // most picks are of kinds every campaign has
  if (fate !== "F25" && fate !== "F26" && c.stack.at(-1)?.t !== "heed" && !(d.options[0].kind === "lead" && d.options[0].declare) && !d.options.some((o) => RARE_SET.has(o.kind))) return;
  const threat = (seat: number) => c.players[seat].power;
  const clash = c.fate[d.seat] === "F28" && c.era === 2 && c.objective[d.seat] > 0;
  // a Spy each Prelude while the objective wants them, keeping an agent in the supply
  const mine = c.fate[d.seat] === "F29" && c.era === 2 && c.objective[d.seat] > 0;
  return (
    (mine && c.players[d.seat].agents > 1 ? best(d, "infiltrate", (o) => threat(o.from) - (c.players[o.from].guild[o.card].keys ?? 0)) : undefined) ??
    best(d, "expose", (o) => threat(o.of)) ??
    // the Herald gives a card that lists an ambition its new holder leads in
    best(d, "entrust", (o) => (c.places(HERALDS[o.card])[o.to] === 1 ? 10 : 0) + c.count(HERALDS[o.card], c.players[o.to]) + (o.to === d.seat ? 0.5 : 0)) ??
    best(d, "proclaim", (o) => ["HE02", "HE03", "HE06", "HE04", "HE05"].indexOf(o.edict)) ??
    first(d, "heed") ??
    first(d, "ready") ??
    // Dance Caller: a Rival who hasn't passed, since the chapter waits on them, and the one with the least Power
    best(d, "dance", (o) => -threat(o.to) - 1000 * +c.passers.includes(o.to)) ??
    // a swap that gains pips, or a 7
    best(d, "waltz", (o) => (value(o.take) > value(o.give) ? value(o.take) - value(o.give) : null)) ??
    best(d, "beckon", (o) => o.card.number) ??
    best(d, "barter", (o) => (c.live(AMBITION[o.take]) && !c.live(AMBITION[o.give]) ? 1 : null)) ??
    // the likelier leader as Current Partner
    best(d, "couple", (o) => +(o.current === c.initiative)) ??
    best(d, "present", (o) => -value(o.card)) ??
    best(d, "endorse", (o) => -threat(o.to)) ??
    best(d, "tribute", (o) => threat(o.from)) ??
    first(d, "regime") ??
    first(d, "pardon") ??
    first(d, "honor") ??
    // the Councilor changes the Policy when a Favor can force it, or to one that advances more
    (c.fate[d.seat] === "F25" && c.era === 1 && c.objective[d.seat] > 0 ? first(d, "force", (o) => o.deal.a === "shape" && o.deal.policy !== c.govern[0]) : undefined) ??
    (c.fate[d.seat] === "F25" && c.era === 2 ? best(d, "shape", (o) => (c.guidance(o.policy) > c.guidance(c.govern[0]) ? c.guidance(o.policy) : null)) : undefined) ??
    // the Peacekeeper brokers peace whenever it needs nobody's consent
    (c.fate[d.seat] === "F15" ? first(d, "broker", (o) => !o.favors.length) : undefined) ??
    // the Machine tucks its card of fewest pips whenever it can, pays with what no declared ambition counts, and draws Introspection first
    (c.objective[d.seat] > 0 ? best(d, "expand", (o) => -o.card.pips) : undefined) ??
    best(d, "fee", (o) => -+(o.what === "resource" ? c.live(AMBITION[c.loot(d.seat, o.k)!]) : o.what === "captive" ? c.live("tyrant") : c.live("warlord"))) ??
    best(d, "forge", (o) => o.card.pips) ??
    // every lead declares: the ambition it's furthest ahead in
    (d.options.every((o) => o.kind === "lead" && o.declare)
      ? best(d, "lead", (o) => {
          const [mine, ...theirs] = [d.seat, ...c.players.map((p) => p.seat).filter((s) => s !== d.seat)].map((s) => c.count(o.declare!, c.players[s]));
          return mine - Math.max(...theirs) + o.card.pips / 10;
        })
      : undefined) ??
    (c.stack.at(-1)?.t === "heed" ? (best(d, "influence", () => 0) ?? best(d, "build", () => 0)) : undefined) ??
    best(d, "heist", (o) => +(c.players[o.from].guild.some((x) => x.spy === d.seat) === o.first)) ??
    first(d, "ambush") ??
    best(d, "mug", (o) => threat(o.of)) ??
    best(d, "surrender", (o) => -threat(o.to)) ??
    (clash
      ? best(d, "clash", (o) => {
          const { agents } = c.court[o.card];
          const hits = Math.min(
            (1 + agents[d.seat]) / 2,
            agents.reduce((x, k) => x + k, -agents[d.seat]),
          );
          return hits >= 1 ? hits : null;
        })
      : undefined) ??
    radical(c, d)
  );
};
/** The Radical's cards, for whoever has them. The Radical Strikes, Rallies, and Arms for its objective in Acts I and II. */
const radical = (c: Campaign, d: Decision): number | undefined => {
  const { seat } = d;
  const t = c.stack.at(-1)!;
  const power = (o: number) => c.players[o].power;
  const mine = c.fate[seat] === "F26" && c.objective[seat] > 0;
  // what a Cadre at `s` is worth: Rivals' ships to hit in Act I, and Free buildings where the Empire doesn't control in Act II
  const worth = (s: number) =>
    c.era === 1 ? c.players.reduce((x, _, o) => x + (o === seat ? 0 : c.fresh[s][o] + 2 * c.damaged[s][o]), 0) : c.era === 2 && !c.fresh[s][c.E] ? 1 + c.buildings[s].filter((b) => b?.owner === c.F).length : 0;
  return (
    first(d, "rise") ??
    first(d, "tap", (o) => o.discontent !== (c.fate[seat] === "F26")) ??
    first(d, "reserve") ??
    // a city freed first counts for Stoke Discontent
    first(d, "foremost", (o) => (o.first === "discontent") === (c.fate[seat] === "F26")) ??
    first(d, "unpledge") ??
    // gain it, or put it where a Rival leads
    best(d, "canvass", (o) => (o.box === null ? 10 : c.places(o.box)[seat] === 1 ? 0 : 1)) ??
    (t.t === "freeing" ? (best(d, "liberate", (o) => (c.buildings[o.system][o.slot]!.owner === seat ? null : power(c.buildings[o.system][o.slot]!.owner))) ?? first(d, "mutiny")) : undefined) ??
    (t.t === "unrest" ? best(d, "liberate", (o) => (c.buildings[o.system][o.slot]!.owner === seat ? null : power(c.buildings[o.system][o.slot]!.owner) + 100 * +!!c.cadre(o.system))) : undefined) ??
    (t.t === "song" && mine && c.era === 1 ? best(d, "liberate", (o) => +(c.buildings[o.system][o.slot]!.owner !== seat)) : undefined) ??
    (mine && c.era === 1 ? best(d, "battle", (o) => (o.cadre && o.defender < c.n ? Math.min(o.skirmish / 2, c.damaged[o.system][o.defender]) + (o.skirmish >= 2 ? 1 : 0) || null : null)) : undefined) ??
    (mine
      ? best(d, "rally", (o) => {
          const cadre = c.cadres[RESOURCES.indexOf(TYPE[o.system]!)];
          const gain = worth(o.system) - (cadre.at === null ? 0 : worth(cadre.at) + 1);
          return gain > 0 ? gain : null;
        })
      : undefined) ??
    (mine && c.era === 1 ? best(d, "repair", (o) => (o.piece === "cadre" && worth(o.system) ? worth(o.system) : null)) : undefined)
  );
};
Object.assign(FATED, {
  /** The Hoard, the Well and Arsenal Keepers take what they can hold. */
  stow: picking(["stow"], (_g, d) => first(d, "stow", (o) => o.card)),
  /** Extortion's discard comes off the board first. */
  extort: take("extort"),
  /** The Protector repairs the spender's own ships. */
  salve: (_g: Game, d: Decision) => first(d, "salve", (o) => o.owner === d.seat) ?? first(d, "stop"),
  /** The Caretaker scraps their newest lore card but the Golem Hearth, then a Golem. */
  feed: take("feed"),
  /** A Favor of the giver's own agent keeps the Favors they hold. */
  boon: picking(["boon"], (g, d) => first(d, "boon", (o) => o.of === (g.stack.at(-1) as { from: number }).from) ?? first(d, "boon")),
  /** Empath's Vision rerolls every blank in a Clash or an expose, and no hit. */
  reroll: (g: Game, d: Decision) => (["clashed", "exposed", "maul"].includes(g.stack.at(-1)!.t) ? best(d, "reroll", (o) => (o.hits ? null : o.blanks)) : undefined),
  /** Imperial Defectors: an Outlaw short of ships replaces the first Imperial ships. */
  defect: take("defect"),
  /** The oldest Clue comes off. */
  unclue: take("unclue"),
  /** A Bunker's destroyer scraps another Rival's Captive before the Survivalist's own. */
  rebuke: picking(["rebuke"], (g, d) => first(d, "rebuke", (o) => o.to === d.seat) ?? best(d, "rebuke", (o) => -g.players[o.to].power)),
  eat: picking(["eat"], (g, d) => first(d, "eat", (o) => o.of !== (g as Campaign).fate.indexOf("F18")) ?? first(d, "eat")),
});
FATED.halls = picking([...RARE, "force", "lead", "battle", "repair"], halls);
FATED.kit = picking(["stop", "enlist", "anoint", "gain", "parade", "foundry", "drop"], kit);
for (const [name, kinds] of Object.entries(KINDS)) picking(kinds, FATED[name]);
for (const name of Object.keys(TRY)) picking(TRY_KINDS[name] ?? (TRY[name] as { picks?: Choice["kind"][] }).picks ?? [name as Choice["kind"]], TRY[name]);

/** The Fate a step plays for. `fated()` runs it only for a seat holding that Fate. */
const OWN: Record<string, string> = {
  flip: "F14",
  empath: "F14",
  escort: "F14",
  guard: "F14",
  well: "F14",
  clue: "F9",
  path: "F9",
  awaken: "F5",
  golem: "F5",
  seek: "F5",
  lore: "F5",
  teach: "F8",
  plant: "F10",
  reclaim: "F16",
  exports: "F3",
  yield: "F6",
  retake: "F6",
  suits: "F4",
  recover: "F4",
  shed: "F4",
  guilds: "F4",
  foundry: "F7",
  throne: "F1",
};
const TRY_OWN: Record<string, string> = {
  monopoly: "F3",
  pledge: "F14",
  tribute: "F1",
  rally: "F6",
  relic: "F19",
  bargain: "F1",
  parade: "F2",
  psi: "F14",
  lean: "F9",
  leave: "F2",
  arms: "F15",
  armory: "F15",
  drift: "F11",
  survey: "F9",
  riot: "F6",
  leave2: "F2",
  maraud: "F12",
  prowl: "F12",
  lobby: "F4",
  waive: "F6",
  expand: "F2",
  evict: "F2",
  scheme: "F23",
  sail: "F10",
  corner: "F3",
  ideal: "F8",
  liberty: "F2",
  investigate: "F4",
  sedition: "F6",
  shards: "F11",
  forge: "F11",
  smash: "F11",
  siege: "F11",
  suit: "F11",
  raid: "F11",
  ore: "F11",
  hunt: "F11",
  navy: "F7",
  patrol: "F7",
  levy: "F7",
  staging: "F7",
  crown: "F7",
  occupy: "F7",
  escalate: "F7",
  recover2: "F4",
  balance: "F24",
};
for (const [name, fate] of Object.entries(OWN)) Object.assign(FATED[name], { fate });
for (const [name, fate] of Object.entries(TRY_OWN)) Object.assign(TRY[name], { fate });

/**
 * The Fate-player's steps, which `fated` plays first. `fated(PLAYER)` is the bot without them, which
 * `outlook`'s playouts play. In one seat against that bot (4,000 campaigns each way, 2026-12-12), they
 * tied on wins: 0.982× a fair share (±0.045), and the bot without them 1.025× against them. Wins above
 * people's are fine when the bot plays better. Wins from uncontested Rivals are a gap in the Rivals'
 * play. With each Fate forced against the bot without them: the Pathfinder's
 * `route`, 20.2% complete to 42.4%, wins 26.5% to 23.9% (people 48% and 24%, 60,000 campaigns). The
 * Founder's `leave`, 0% to 7.4%, wins 36.3% to 31.5% (people 37% and 33%, 20,000). The Admiral's
 * `escalate`, `navy` and `patrol`, 12.4 spaces left to 8.1, wins 33.8% to 28.8% (people 28%). Summits
 * with every seat calling and proposing: the Magnate 0.3% complete to 78% (people 40%, 200
 * campaigns of Act I). Rivals answer on their own merits: helping each other finish is part of the fun. The Planet Breaker's planner joined too.
 * The Peacekeeper's `armory`, in Act II under the Fate-player: 1.7% complete to 8.8%, wins 25.0% to
 * 23.9% (people 14% and 14%, 1,855 campaigns). The Blight Speaker's `nest`, moving ships to Blight
 * where it has none: 12.7% complete to 33.7%, wins 36.6% to 37.4% (people 26% and 24%, 1,915). The Advocate's
 * `investigate`, securing or else influencing Court cards with a Guild card attached, in Act I: 10.7%
 * complete to 15.1%, wins 32.2% to 36.0% (people 62% and 23%, 6,000 campaigns). Under Medium it tied, 1.872×
 * against 1.880× (±0.015). The Partisan's `sedition`, seizing by Outrage of a resource it holds none of
 * and has no place in its ambition for, in Act I: 7.7% complete to 11.6%, wins 36.8% to 36.1% (people 48% and 28%, 6,000
 * campaigns). Medium tied, 1.870×. A kept Founder's `liberty`, battling Imperial ships where a Free
 * city is: 38.8% complete to 43.2%, wins 25.1% to 23.7% (people 100% and 33%, 3,000 campaigns). A kept
 * Believer's `ideal`: 15.4% complete to 24.8%, wins 38.0% to 38.5% (people 82% and 30%, 3,000 campaigns). A kept
 * Magnate's `corner`: 6.2% complete to 9.2%, wins 36.9% to 36.6% (people 48% and 27%, 3,000 campaigns). The
 * Founder's `expand`, found where `spaces16` parted from the Fate-player: 11.9% complete to 28.9%, wins 32.6% to 30.6%
 * (people 37% and 33%, 4,000 campaigns). The Partisan's `waive`, from the same tally: 11.6% complete to
 * 20.5%, wins 36.1% to 35.1% (people 48% and 28%, 6,000 campaigns). The Advocate's `lobby`, from the same tally: 15.1%
 * complete to 24.0%, wins 36.4% to 38.8% (people 62% and 23%, 4,000 campaigns). The Planet Breaker's
 * `drift`: 7.6% complete to 21.4%, wins 17.4% to 21.5% (people 28% and 7%, 1,630 campaigns). The Advocate's
 * `recover2`, from the funnel: 23.1% complete to 29.6%, wins 67.5% to 67.8% (people 62% and 23%, 4,000 campaigns). The
 * Judge's `balance`, from the funnel: 1.0% complete to 3.6%, wins 54.4% to 53.3% (12,000 campaigns a side). The
 * Pacifist's `pledge`, from the funnel: 12.6% complete to 17.1%, wins 66.7% to 66.2% (8,000 campaigns a side). Its
 * `psi` after: 15.6% to 24.1%, wins 63.3% to 62.5% (8,000 more). The Steward's `tribute`, from its Act II sheet: a kept
 * Steward's Act II 5.4% complete to 10.1%, wins 71.7% to 71.2% (8,000 campaigns a side, about 600 kept). The
 * Partisan's `rally`, from its Act II sheet: a kept Partisan's Act II 10.3% to 15.2%, wins 59.9% to 58.6% (about 780 kept).
 * The Redeemer's `relic`, from the funnel: 20.0% complete to 25.2%, wins 47.3% to 48.3% (8,000 campaigns a side).
 * The Steward's `bargain`, from `--picks`: Act I 20.6% complete to 25.0%, wins 62.6% to 63.5% (8,000 campaigns a side).
 * The Founder's `parade`, from `--picks`: Act I 9.5% complete to 20.2%, wins 59.5% to 60.0% (8,000 campaigns a side).
 * The Pathfinder's `lean` in place of `route`, from the funnel: Act II 31.5% complete to 35.9%, wins 25.6% to 24.3%
 * (`act.ts --force`, 4,000 campaigns a side).
 * The Founder's `evict`, battling Imperial ships that keep it from control, with `expand` counting by the card again: Act I
 * 3.8% complete to 9.8%, wins 55.5% to 58.0% (4,000 campaigns a side).
 * The Pirate's `maraud` and `prowl`, raiding Free buildings for the Hoard: Act II 2.6% complete to 29.9%, wins 24.9% to
 * 29.5% (`act.ts --force`, 4,000 campaigns a side).
 * The Pathfinder's `survey`, which plays for an Influence pip where the kit's Uncover works: with `KIT=1`, Act II 27.3%
 * complete to 29.8%, wins 23.6% to 23.3% (`act.ts --force`, 4,000 campaigns a side). Without the kit it never plays.
 * `force`, forcing a Summit deal for a Favor when playouts beat stopping: 0.993× a fair share to 1.068× (±0.029), in
 * every seat, 10,000 paired campaigns, about 7% slower. Council Intrigue's `place` (1.004×) and Feudal Courts' `court` (0.988×) didn't help.
 */
export const PLAYER = [
  "lean",
  "leave",
  "escalate",
  "navy",
  "patrol",
  "occupy",
  "levy",
  "crown",
  "staging",
  "summon",
  "propose",
  "raid",
  "suit",
  "shards",
  "forge",
  "smash",
  "siege",
  "ore",
  "hunt",
  "armory",
  "nest",
  "investigate",
  "sedition",
  "liberty",
  "ideal",
  "corner",
  "expand",
  "evict",
  "sail",
  "scheme",
  "merchant",
  "charter",
  "waive",
  "lobby",
  "drift",
  "recover2",
  "balance",
  "pledge",
  "psi",
  "tribute",
  "rally",
  "relic",
  "bargain",
  "parade",
  "maraud",
  "prowl",
  "survey",
  "leave2",
  "riot",
  "force",
];

let bot: Policy | undefined;

/** Summit steps too slow for a search's playouts, which play without them. */
export const SLOW = ["summon", "propose"];

/** Medium, with `PLAYER`'s, `add`'s and `FATED`'s steps first. `drop` leaves steps out, of any of those or Medium's. */
export const fated = (drop: string | string[] = [], add: string[] = []): Policy => {
  const drops = [drop].flat();
  const names = [...new Set([...PLAYER, ...add])].filter((name) => !drops.includes(name));
  const steps = [...names.map((name) => TRY[name]), ...Object.entries(FATED).flatMap(([name, step]) => (drops.includes(name) ? [] : [step]))];
  const rest = NAMES.filter((name) => !drops.includes(name));
  const by = new Map<string | null, Policy>();
  const of = (fate: string | null) => {
    let p = by.get(fate);
    if (!p)
      by.set(
        fate,
        (p = heuristic(
          ...steps.filter((s) => {
            const f = (s as { fate?: string }).fate;
            return !f || f === fate;
          }),
          ...rest,
        )),
      );
    return p;
  };
  return { choose: (g, d) => of((g as Campaign).fate[d.seat] ?? null).choose(g, d) };
};

/** What each of `seats` gains on 16 deals by option `yes` over option `no`, as `outlook` counts it. */
const swings = (c: Campaign, yes: number, no: number, seats: number[], ahead: number) =>
  Array.from({ length: 16 }, (_, i) => {
    const [a, b] = [yes, no].map((o) => outlook(c, o, i + 1, seats, ahead));
    return a.map((x, k) => x - b[k]);
  });

/**
 * Whether a seat takes the proposal on the stack, by its gains on 16 deals: only past 2 standard errors.
 * Accepting any gain above 0 took about half the deals worth nothing.
 */
function agrees(c: Campaign, gains: number[]): boolean {
  const mean = gains.reduce((a, b) => a + b) / 16;
  const se = Math.sqrt(gains.reduce((a, b) => a + (b - mean) ** 2, 0) / 15 / 16);
  const asked = (c.stack.at(-1) as { get?: unknown }).get;
  return mean > 2 * se || (mean === 0 && se === 0 && !asked);
}
