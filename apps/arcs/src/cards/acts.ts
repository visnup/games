// Each Fate's setup and Resolution cards, a numbered step at a time.
import { shuffle } from "kit/rng.ts";
import type { Campaign } from "../campaign.ts";
import type { Court } from "../court.ts";
import { AMBITIONS, type Ambition, FAITHFUL } from "../cards.ts";
import { DEFENSE, FAITH, FATE_CARDS, HULL, LIAISONS, lores, RESOLUTION, RESOLUTION2, SLIPSTREAM, SYCOPHANTS, TRACTOR, UNSTABLE } from "../fates.ts";
import { HALLS_CARDS, HALLS_RESOLUTION, HALLS_RESOLUTION2, HERALD_EDICTS, HERALDS } from "../halls.ts";
import { AGENT, type Choice, type Of, PIECE, type Player } from "../game.ts";
import { cluster, isGate, type Resource, RESOURCES, SYSTEMS, TYPE } from "../map.ts";
import { box, BOXES, HOARD, type Tasks } from "./rule.ts";

/** A step of a Fate's card, for the Fate's player `seat`. A step with no `does` has nothing to do here, like scrapping cards that never entered the game. */
export type Step = {
  says: string | string[];
  /** It waits until the player has placed the Flagship that the card's first step gives them. */
  aboard?: true;
  does?(g: Campaign, seat: number): unknown;
  /** The tasks it opens, where no other card opens them. A task's `says` is the step's unless it has its own. */
  tasks?: Tasks;
};
/** A card of a Fate: its heading in `rules/corpus.md`, and its steps in the order the engine takes them. */
type Card = { card: string; steps: Step[] };
/** What an objective card says about winning ambition `a` for `power` Power: how far its player advances. */
type Won = { says: string | string[]; advance(g: Campaign, seat: number, a: Ambition, power: number): number };
/** A grand ambition of an A or B Fate's Act III objective card, and whether `seat` fulfills it. */
type Grand = { says: string | string[]; met(g: Campaign, seat: number): boolean };
/** A line of an objective card that advances its player by a count of something. */
type Earn = {
  says: string | string[];
  /** The line's name in `scripts/funnel.ts`, where a card has two. */
  part?: string;
  advance(g: Campaign, seat: number): number;
};
/** An objective card. */
type Objective = {
  card: string;
  won?: Won;
  /** "At the end of a chapter": after its scoring, before the cleanup. */
  ends?: Earn[];
  /** When ambition `a` scores, whoever wins it: `place` is each seat's place, and `before` each seat's Power before it scored. */
  scored?: { says: string; advance(g: Campaign, seat: number, a: Ambition, place: number[], before: number[]): number };
  grand?: [Grand, Grand];
  /** The tasks it opens, where no other card opens them. */
  tasks?: Tasks;
};
/** One Act of a Fate. */
export type Stage = {
  /** The setup card, and Campaign Kit One's where it replaces the card. */
  setup?: Card & { kit?: Card };
  /** The objective card, and Campaign Kit One's where it replaces the card. */
  objective?: Objective & { kit?: Objective };
  /** The ability cards its player plays by during the Act. Their rules are in `FATE_RULES`. */
  abilities?: string[];
  /** The Resolution card: its steps for a completed objective, and for a failed one. */
  resolution?: { card: string; done: Step[]; failed: Step[] };
};

const gains = (says: string, lore: string[], guild: string[]): Step => ({
  says,
  does(g, seat) {
    for (const id of lore) g.grant(seat, id);
    for (const id of guild) g.hire(seat, FATE_CARDS[id] ?? HALLS_CARDS[id]);
  },
});
/** Adds new cards to the Court deck. */
const adds = (says: string | string[], ...cards: Court[]): Step => ({ says, does: (g) => g.issue(...cards) });
const fate = (...ids: string[]) => ids.map((id) => FATE_CARDS[id]);
/** Adds cards to the rules booklet. */
const law = (says: string, ...ids: string[]): Step => ({ says, does: (g) => g.laws.push(...ids) });
const repeal = (says: string, id: string): Step => ({ says, does: (g) => (g.laws = g.laws.filter((x) => x !== id)) });
const FLAGSHIP: Step = { says: "You gain a Flagship—take a Flagship board and set it up as described on the board back." };
/** Places a fresh starport on each of the Flagship's `upgrades`. */
const ports = (says: string, ...upgrades: number[]): Step => ({
  says,
  aboard: true,
  does(g, seat) {
    for (const i of upgrades) g.flagship[seat]!.upgrades[i] = { kind: "starport", damaged: false };
    g.players[seat].starports -= upgrades.length;
  },
});
// `next` asks where each ship goes
const REPLENISH: Step = { says: "Replenish your fleet—if you have fewer than 8 Loyal ships on the map, place 1 ship each in any systems until you have 8 Loyal ships on the map." };
const CALM: Step = { says: "Clear all your Outrage.", does: (g, seat) => g.calm(seat) };
const MONOPOLIES: Step[] = [
  { says: "Place the 5 Monopoly cards (13–17) in the general supply.", does: (g) => (g.monopolies = RESOURCES.map(() => null)) },
  law("Add the Gain Monopolies edict (18) to the rules booklet.", "F318"),
  { says: "Place the War Profiteer marker on the Warlord ambition box." },
];
const HEGEMON: Step[] = [
  FLAGSHIP,
  ports("Place 1 fresh starport each on your Defense Array and Slipstream Drive Upgrades.", SLIPSTREAM, DEFENSE),
  {
    says: "Replenish your fleet—if you have fewer than 6 Loyal ships on the map other than your Flagship, place ships at your Flagship until you have 6.",
    aboard: true,
    does(g, seat) {
      let loyal = -1;
      for (let s = 0; s < SYSTEMS; s++) loyal += g.ships(s, seat);
      g.place(seat, g.flagship[seat]!.system, Math.max(0, Math.min(6 - loyal, g.players[seat].ships)));
    },
  },
  {
    says: "Scrap any 4 Loyal ships.",
    aboard: true,
    does(g, seat) {
      for (let k = 0; k < 4; k++) g.stack.push({ t: "scrapShip", seat, supply: true });
    },
  },
  gains("Gain the Planting Banners card (02).", ["F1002"], []),
  law("Add the Banners of Hegemony card (03) to the rules booklet.", "F1003"),
  gains("Gain Song of the Banner (04).", ["F1004"], []),
];
const HELD: Earn["advance"] = (g, seat) => g.monopolies.filter((x) => x === seat).length;
const BANNERS: Earn["advance"] = (g, seat) => g.banners.length * (g.triumphed(seat) ? 2 : 1);
const WITNESSES: Step = { says: "Scrap your Witnesses card (02).", does: (g) => g.forget("F1402") };
// `next` asks
const RESETTLE: Step = { says: "If you have a Flagship, you may Resettle—as described on the back of the Flagship board." };
const RUMORS: Step[] = [
  adds("Shuffle the 2 Rumors Spread cards (09–10) into the Court deck.", ...fate("F1209", "F1210")),
  law("Add Rumors of the Haven (11) and Sharing Rumors (12) to the rules booklet.", "F1211", "F1212"),
];
/** The Pirate picks the Haven, then a planet for each Rumor: the two True ones first. */
const PLACES: Tasks["rumors"] = {
  options(g) {
    const planets = Array.from({ length: SYSTEMS }, (_, s) => s).filter((s) => TYPE[s] && !g.blocked[s]);
    const haven = g.haven;
    if (haven === null) return planets.map((system): Choice => ({ kind: "haven", system }));
    const says = (["cluster", "symbol", "false", "false", "false"] as const)[g.rumors.length];
    const on = (s: number) => !g.rumors.some((r) => r.system === s) && (says === "cluster" ? cluster(s) === cluster(haven) : says === "symbol" ? s % 4 === haven % 4 : true);
    return planets.filter(on).map((system): Choice => ({ kind: "spread", system, says }));
  },
  apply: {
    haven: (g, t, c) => (g.haven = c.system),
    spread(g, t, c) {
      g.rumors.push({ system: c.system, says: c.says, up: false, agents: Array<number>(g.n).fill(0) });
      if (g.rumors.length === (g.kit ? 5 : 4)) g.stack.pop();
    },
  },
};
/** The Pirate places the Rumors once `next` asks where. */
const haven = (says: string): Step => ({
  says,
  does(g) {
    g.haven = null;
    g.rumors = [];
  },
  tasks: { rumors: PLACES },
});
const SENIOR: Step = { says: "Replace your Imperial Regent title with a Senior Regent title.", does: (g, seat) => (g.senior[seat] = true) };
const BEACON: Step = { says: "Scrap your Golem Beacon (02).", does: (g) => g.forget("F502") };
const STACK: Step = {
  says: "Add all Faithful action cards left in their stack to the Court deck.",
  does(g) {
    g.issue(...g.faith.map(FAITH));
    g.faith = [];
  },
};

/** Whether no Rival of `seat` won ambition `a`. */
const unbeaten = (g: Campaign, seat: number, a: Ambition) => {
  const won = g.markers.some((m) => m.box === a) ? g.places(a).indexOf(1) : -1;
  return won < 0 || won === seat || won >= g.n;
};
/** The Free cities that neither the Empire nor a player outside the Commonwealth controls, or none unless the Commonwealth won its ambition. */
const commonwealth = (g: Campaign) => {
  const a = g.commonwealth;
  if (!a) return 0;
  const tally = (member: boolean) => g.players.filter((_, s) => g.members[s] === member).map((q) => g.count(a, q.seat));
  const common = tally(true).reduce((x, k) => x + k, 0);
  if (!common || [...tally(false), g.neutral?.[a] ?? 0].some((k) => k >= common)) return 0;
  let free = 0;
  g.buildings.forEach((bs, s) => {
    const c = g.controller(s);
    if (!g.fresh[s][g.E] && (c === null || g.members[c])) free += bs.filter((b) => b?.owner === g.F && b.kind === "city").length;
  });
  return free;
};
/** The Pirate Haven's system, if the Pirate Hoard has the 2 resources both of the Pirate's grand ambitions need. */
const lair = (g: Campaign) => (g.hoard.length < 2 ? null : g.haven);
const LAUGH: [Grand, Grand] = [
  {
    says: ["Your Pirate Hoard card has at least 2 resources and...", "You choose to declare truthfully that no Rival pieces are in the Pirate Haven's system."],
    met: (g, seat) => lair(g) !== null && !g.players.some((_, o) => o !== seat && g.present(lair(g)!, o)),
  },
  {
    says: ["Your Pirate Hoard card has at least 2 resources and...", "You choose to declare truthfully that a Loyal piece is in the Pirate Haven's system."],
    met: (g, seat) => lair(g) !== null && g.present(lair(g)!, seat),
  },
];
/** Whether `seat` won ambition `a` this chapter, or nobody declared it. */
const free = (g: Campaign, seat: number, a: Ambition) => !g.called[AMBITIONS.indexOf(a)] || g.champions[AMBITIONS.indexOf(a)] === seat;
const CLUSTERS = [0, 4, 8, 12, 16, 20];
const suits = (g: Campaign, seat: number) => new Set(g.players[seat].guild.flatMap((c) => c.suit ?? [])).size;
/** Whether `seat` has more of something than each Rival. */
const most = (g: Campaign, seat: number, of: (seat: number) => number) => g.players.every((_, s) => s === seat || of(seat) > of(s));

export const ACTS: Record<string, { 1?: Stage; 2?: Stage; 3?: Stage }> = {
  // Steward
  F1: {
    1: {
      setup: {
        card: "Steward Act I Setup (F101A)",
        steps: [gains("Gain Imperial Authority (02) and Dealmakers (03).", ["F102"], ["F103"]), { says: "Gain the First Regent tile.", does: (g, seat) => (g.first = seat) }],
        kit: {
          card: "Steward - Act I (F7 Setup 01)",
          steps: [
            gains("Gain Imperial Authority (02) and Dealmakers (03).", ["F102"], ["F103"]),
            SENIOR,
            {
              says: "Take the First Regent tile and the initiative marker.",
              does(g, seat) {
                g.first = seat;
                g.opens(seat);
              },
            },
          ],
        },
      },
      objective: {
        card: "Steward Act I Objective (F101B)",
        won: { says: "Each time you win an ambition while you're the First Regent, advance 1 `symbol:clock` for each Power you gain from it.", advance: (g, seat, a, power) => (g.first === seat ? power : 0) },
        kit: {
          card: "Steward - Act I objective (F1 Objective 01)",
          scored: {
            says: "Advance [objective] X equal to the Power you gain from scoring ambitions while you're the First Regent.",
            advance: (g, seat, a, place, before) => (g.first === seat ? g.players[seat].power - before[seat] : 0),
          },
        },
      },
      resolution: {
        card: "Steward Act I Resolution (F104)",
        done: [
          adds("Add Council Intrigue (05), Tax Collectors (06), and Hunter Squads (07) to the Court deck.", ...RESOLUTION.F1.done),
          law("Add Imperial Protectors (08) to the rules booklet.", "F108"),
          { says: "Scrap Empire Falls (09) and 2 Lesser Regents (10–11)." },
        ],
        failed: [
          { says: "Scrap Council Intrigue (05), Tax Collectors (06), Hunter Squads (07), and Imperial Protectors (08)." },
          adds("Add Empire Falls (09) and 2 Lesser Regents (10–11) to the Court deck.", ...RESOLUTION.F1.failed),
          { says: "Add your Dealmakers (03) to the Court deck.", does: (g, seat) => g.reclaim(seat, "F103") },
        ],
      },
    },
    2: {
      objective: {
        card: "Steward Act II Objective (F112B)",
        ends: [
          {
            says: "At the end of each chapter, if you're the First Regent, advance 1 `symbol:clock` for each cluster where the Empire controls any systems.",
            advance: (g, seat) => (g.first === seat ? CLUSTERS.filter((c) => [0, 1, 2, 3].some((k) => g.fresh[c + k][g.E])).length : 0),
          },
          { says: "At the end of each chapter, advance 1 `symbol:clock` for each resource in the First Regent's Imperial Trust.", advance: (g) => g.trust.length },
        ],
      },
      setup: { card: "Steward Act II Setup (F112A)", steps: [law("Add Imperial Quorum (13) to the Edicts.", "F113")] },
      resolution: {
        card: "Steward Act II Resolution (F114)",
        done: [adds("Add Navy Reprisal (15), Council Insiders (16), and Galactic Bards (17) to the Court deck.", ...RESOLUTION2.F1.done), { says: "Scrap the 2 Imperial Defectors (18–19) and 2 Lesser Regents (20–21)." }],
        failed: [
          { says: "Scrap Navy Reprisal (15), Council Insiders (16), and Galactic Bards (17)." },
          adds("Add the 2 Imperial Defectors (18–19) and 2 Lesser Regents (20–21) to the Court deck.", ...RESOLUTION2.F1.failed),
        ],
      },
    },
    3: {
      objective: {
        card: "Steward Act III Objective (F122B)",
        grand: [
          {
            says: "You're a Regent and the Empire controls all Outlaw cities on the map or there are no Outlaws.",
            met: (g, seat) => g.regent[seat] && g.buildings.every((bs, s) => bs.every((b) => b?.kind !== "city" || b.owner >= g.n || g.regent[b.owner] || g.fresh[s][g.E])),
          },
          { says: "You're the First Regent and the Imperial Trust has more resources than the current Chapter.", met: (g, seat) => g.first === seat && g.trust.length > g.chapter },
        ],
      },
      setup: {
        card: "Steward Act III Setup (F122A)",
        steps: [
          law("Add Imperial Sponsor (23) to the rules booklet.", "F123"),
          { says: "Place the Sponsored token on the First Regent tile." },
          law("Scrap the 3 Govern the Imperial Reach cards (♦03–05) from the rules booklet and add the 3 Govern with Authority cards (24–26) to it.", "F124"),
          // `next` asks
          { says: "The First Regent chooses which Govern with Authority card to place on top of the stack." },
        ],
      },
    },
  },
  // Founder
  F2: {
    1: {
      setup: { card: "Founder Act I Setup (F201A)", steps: [gains("Gain Parade Fleets (02).", [], ["F202"])] },
      objective: {
        card: "Founder Act I Objective (F201B)",
        won: { says: "While you're an Outlaw, advance `symbol:clock`3 for each ambition you win.", advance: (g, seat) => (g.regent[seat] ? 0 : 3) },
        ends: [
          {
            says: "At the end of a chapter, if you're an Outlaw, advance `symbol:clock`1 for each system you control.",
            advance: (g, seat) => (g.regent[seat] ? 0 : g.fresh.filter((_, s) => g.holds(s, seat)).length),
          },
        ],
      },
      resolution: {
        card: "Founder Act I Resolution (F203)",
        done: [
          gains("Gain Book of Liberation (04).", ["F204"], []),
          adds("Add the 3 Political Intrigue cards (05–07) to the Court deck.", ...RESOLUTION.F2.done),
          { says: "Place the 2 Construction Union (08–09) and 2 Admin Union cards (10–11) behind the Founder's next Resolution card (23)." },
        ],
        failed: [
          { says: "Scrap the Book of Liberation (04) and 3 Political Intrigue cards (05–07)." },
          adds("Add the 2 Construction Union (08–09) and 2 Admin Union cards (10–11) to the Court deck.", ...RESOLUTION.F2.failed),
        ],
      },
    },
    2: {
      objective: {
        card: "Founder Act II Objective (F212B)",
        ends: [
          {
            says: "At the end of a chapter, advance `symbol:clock`1 for each Free city on the map not controlled by the Empire.",
            advance(g) {
              let cities = 0;
              for (let s = 0; s < SYSTEMS; s++) if (!g.fresh[s][g.E]) for (const b of g.buildings[s]) if (b?.owner === g.F && b.kind === "city") cities++;
              return cities;
            },
          },
        ],
      },
      setup: {
        card: "Founder Act II Setup' (F212A)",
        steps: [
          { says: "Gain the Founder of the Commonwealth card (13)." },
          { says: "Place the Commonwealth Ambition marker on your Fate card." },
          law("Place the Commonwealth Ambition law (14) and Call for Armistice edict (15) to the rules booklet.", "F214", "F215"),
          { says: "Tuck the 2 Armistices (16–17) under Call for Armistice (15).", does: (g) => (g.armistices = 2) },
          { says: "Give a Member of the Commonwealth title card (18–21) to each player, including you.", does: (g) => (g.members = g.players.map(() => true)) },
          law("Add Commonwealth Membership (22) to the rules booklet.", "F222"),
        ],
      },
      resolution: {
        card: "Founder Act II Resolution (F223)",
        done: [gains("Gain Spirit of Freedom (24).", ["F224"], []), { says: "Scrap the 2 Construction Union (08–09) and 2 Admin Union cards (10–11)." }],
        failed: [
          { says: "Scrap Spirit of Freedom (24)." },
          repeal("Scrap your Founder of the Commonwealth card (13) and the Commonwealth Ambition marker.", "F214"),
          adds("Add the 2 Construction Union (08–09) and 2 Admin Union cards (10–11) to the Court deck.", ...RESOLUTION2.F2.failed),
        ],
      },
    },
    3: {
      objective: {
        card: "Founder Act III Objective (F225B)",
        grand: [
          {
            says: ["The Commonwealth won the Commonwealth ambition and...", "3 Free cities are neither controlled by the Empire nor a player who is not a Commonwealth Member."],
            met: (g) => commonwealth(g) >= 3,
          },
          {
            says: ["The Commonwealth won the Commonwealth ambition and...", "7 Free cities are neither controlled by the Empire nor a player who is not a Commonwealth Member."],
            met: (g) => commonwealth(g) >= 7,
          },
        ],
      },
      setup: {
        card: "Founder Act III Setup (F225A)",
        steps: [law("Scrap the Call for Armistice edict (15) and add the Mass Call for Armistice edict (26) to the rules booklet.", "F226"), gains("Gain Freedom Fighters (27).", [], ["F227"])],
      },
    },
  },
  // Magnate
  F3: {
    1: {
      setup: { card: "Magnate Act I Setup (F301A)", steps: [gains("Gain Merchant League (02).", [], ["F302"])] },
      resolution: {
        card: "Magnate Act I Resolution (F303)",
        done: [
          adds("Add the Elder Broker (04), Relic Fence (05), and Prison Wardens (06) to the Court deck.", ...RESOLUTION.F3.done),
          { says: "Place the 5 Cartel cards (07–11) behind the Magnate's next Resolution card (21)." },
          {
            says: "If Mining Interest (CC01) or Shipping Interest (CC04) are in the Court discard pile, add them to the Court deck.",
            does(g) {
              for (const id of ["BC02", "BC09"]) {
                const i = g.courtDiscard.findIndex((c) => c.id === id);
                if (i >= 0) g.bury(...g.courtDiscard.splice(i, 1));
              }
            },
          },
        ],
        failed: [{ says: "Scrap the Elder Broker (04), Relic Fence (05), and Prison Wardens (06)." }, adds("Add the 5 Cartel cards (07–11) to the Court deck.", ...RESOLUTION.F3.failed)],
      },
    },
    2: {
      objective: {
        card: "Magnate Act II Objective (F312B)",
        ends: [{ says: "At the end of a chapter, advance `symbol:clock`1 for each Monopoly card you have.", advance: HELD }],
        kit: {
          card: "Magnate - Act II objective (F3 Objective 12)",
          ends: [{ says: "At the end of a chapter, advance [objective] 1 for each Monopoly card you have.", advance: HELD }],
        },
      },
      setup: {
        card: "Magnate Act II Setup (F312A)",
        steps: [...MONOPOLIES, law("Add the Monopoly Consent card (19) and War Profiteering card (20) to the rules booklet.", "F319", "F320")],
        kit: {
          card: "Magnate - Act II (F3 Setup 12)",
          steps: [...MONOPOLIES, law("Place the Monopolies card (19) beside the Monopoly cards in the supply.", "F319"), law("Place the War Profiteering card (20) to the rules booklet.", "F320")],
        },
      },
      resolution: {
        card: "Magnate Act II Resolution (F321)",
        done: [
          gains("Gain Prospectors (22).", [], ["F322"]),
          { says: "Scrap the 5 Cartel cards (07–11) and the 2 Extortion cards (23–24)." },
          {
            says: "If Mining Interest (CC01) or Shipping Interest (CC04) are in the Court discard pile, add them to the Court deck.",
            does: (g) => g.bury(...g.dredge((c) => c.name === "Mining Interest" || c.name === "Shipping Interest")),
          },
        ],
        failed: [
          {
            says: "Scrap Prospectors (22) and any Monopoly cards (13–17) that players do not have.",
            does(g) {
              g.monopolies.forEach((holder, i) => {
                if (holder === null) g.retired.push(i);
              });
            },
          },
          // the card's step 3 comes first here
          adds("Add the 2 Extortion cards (23–24) to the Court deck.", ...fate("F323", "F324")),
          {
            says: ["Add the Cartel cards (07–11) matching the scrapped Monopolies to the Court deck.", "Scrap the rest of the Cartel cards (07–11)."],
            does: (g) => g.issue(...RESOURCES.flatMap((r, i) => (g.monopolies[i] === null ? [RESOLUTION.F3.failed.find((c) => c.suit === r)!] : []))),
          },
        ],
      },
    },
    3: {
      objective: {
        card: "Magnate Act III Objective (F325B)",
        grand: [
          { says: "Have any Monopolies", met: (g, seat) => g.monopolies.includes(seat) },
          { says: "Have at least 2 Monopolies", met: (g, seat) => g.monopolies.filter((s) => s === seat).length >= 2 },
        ],
      },
      setup: {
        card: "Magnate Act III Setup (F325A)",
        steps: [
          { says: ["If you're a Regent, tuck the Economy law card (26) on its Closed Economy side under the card play area near the map.", "If you're an Outlaw, tuck it on its Open Economy side."] },
          law("Add Closed & Open Economy (27) to the rules booklet.", "F327"),
          { says: "Remember to place the War Profiteer marker on the Warlord ambition box." },
        ],
      },
    },
  },
  // Advocate
  F4: {
    1: {
      setup: { card: "Advocate Act I Setup (F401A)", steps: [gains("Gain Guild Investigators (02) and Guild Overseers (03).", [], ["F402", "F403"])] },
      resolution: {
        card: "Advocate Act I Resolution (F404)",
        done: [
          {
            says: "Add your Guild Overseers (03), the 5 Liaison cards (05–09), and Diplomatic Fiasco (10) to the Court deck.",
            does(g, seat) {
              g.issue(...RESOLUTION.F4.done);
              g.reclaim(seat, "F403");
            },
          },
          { says: "Scrap Guild Struggle (11)." },
        ],
        // the card's step 4 comes first here
        failed: [
          adds("Add Guild Struggle (11) to the Court deck.", ...RESOLUTION.F4.failed),
          { says: "Add your Guild Overseers (03) to the Court deck.", does: (g, seat) => g.reclaim(seat, "F403") },
          {
            says: ["For each Guild card suit that you have more of than each Rival, add the matching Liaison card (05–09) to the Court deck.", "Scrap the remaining Liaison cards."],
            does(g, seat) {
              const suits = (s: number, r?: string) => g.players[s].guild.filter((c) => c.suit === r).length;
              g.issue(...LIAISONS.filter((c) => g.players.every((_, s) => s === seat || suits(seat, c.suit) > suits(s, c.suit))));
            },
          },
          { says: "Scrap Diplomatic Fiasco (10)." },
        ],
      },
    },
    2: {
      objective: {
        card: "Advocate Act II Objective (F412B)",
        ends: [
          {
            says: [
              "At the end of a chapter, advance `symbol:clock`1 for each different suit of Guild card you have.",
              'At the end of a chapter, advance `symbol"clock`1 for each Rival that you have more Guild cards than.',
            ],
            advance: (g, seat) => suits(g, seat) + g.players.filter((p) => p.guild.length < g.players[seat].guild.length).length,
          },
        ],
      },
      setup: {
        card: "Advocate Act II Setup (F412A)",
        steps: [law("Add the Advocate's Demand edict (13) to the rules booklet.", "F413"), law("Add Guild Negotiations (14) to the rules booklet.", "F414")],
      },
      resolution: {
        card: "Advocate Act II Resolution (F415)",
        done: [adds("Add Guild Fair (16) and the 5 Guildmaster cards (17–21) to the Court deck.", ...fate("F416", "F417", "F418", "F419", "F420", "F421")), { says: "Scrap Guilds Withdraw (22)." }],
        failed: [
          { says: "Scrap Guild Fair (16) and the 5 Guildmaster cards (17–21)." },
          adds("Add Guilds Withdraw (22) to the Court deck.", ...fate("F422")),
          repeal("Scrap Advocate's Demand (13) from the rules booklet.", "F413"),
        ],
      },
    },
    3: {
      objective: {
        card: "Advocate Act III Objective (F423B)",
        grand: [
          { says: "Have more different suits of Guild cards than the current Chapter.", met: (g, seat) => suits(g, seat) > g.chapter },
          {
            says: "Guild cards make up more than half of the Court.",
            met(g) {
              const cards = [...g.court.map((c) => c.card), ...g.attachments.map((x) => x.card)];
              return 2 * cards.filter((c) => c.kind === "guild").length > cards.length;
            },
          },
        ],
      },
      setup: {
        card: "Advocate Act III Setup (F423A)",
        steps: [
          gains("Gain Guild Loyalty (24).", ["F424"], []),
          law("Add Guild Supremacy to the rules booklet (25).", "F425"),
          { says: "As a reminder, place the second copy of Guild Supremacy (26) near the ambition boxes." },
        ],
      },
    },
  },
  // Caretaker
  F5: {
    1: {
      setup: {
        card: "Caretaker Act I Setup (F501A)",
        steps: [
          gains("Gain Golem Beacon (02), Golem Hearth (03), and Stone-Speakers (04).", ["F502", "F503"], ["F504"]),
          {
            says: ["Shuffle the 4 Sleeping Golem tokens.", "Place one on its Sleeping side at each gate in the clusters without Imperial ships."],
            does(g) {
              const gates = [0, 1, 2, 3, 4, 5].filter((c) => !g.clusters.includes(c)).map((c) => c * 4);
              const kinds = shuffle([0, 1, 2, 3], g.rng);
              g.golems = gates.map((system, i) => ({ kind: kinds[i], awake: false, system, seat: null, slot: null }));
            },
          },
          { says: "Add Golems (05) and Golem Actions (06) to the rules booklet." },
        ],
      },
      objective: {
        card: "Caretaker Act I Objective (F501B)",
        won: { says: "Each time you win an ambition, advance `symbol:clock`2 for each Golem you have.", advance: (g, seat) => 2 * g.golems.filter((x) => x.seat === seat).length },
      },
      resolution: {
        card: "Caretaker Act I Resolution (F507)",
        done: [
          BEACON,
          {
            says: "Place all Golem tokens from the map onto your Golem Hearth (03).",
            does(g, seat) {
              for (const x of g.golems) if (x.system !== null) [x.system, x.seat, x.slot] = [null, seat, null];
            },
          },
          {
            says: ["Add 1 lore card per player at random from the lore deck to the Court deck.", "Add the 4 Unstable cards (08–11) to the Court deck."],
            does: (g) => g.issue(...g.loreDeck.splice(-g.n), ...UNSTABLE),
          },
        ],
        failed: [
          BEACON,
          { says: "Add your Stone-Speakers (04) to the Court deck", does: (g, seat) => g.reclaim(seat, "F504") },
          {
            // a scrapped Golem is nowhere
            says: "Scrap all Golem tokens on the map.",
            does(g) {
              for (const x of g.golems) x.system = null;
            },
          },
          {
            says: ["Add the Unstable cards (08–11) matching the Golems still in play to the Court deck.", "Scrap the rest of the Unstable cards (08–11)."],
            does: (g) => g.issue(...UNSTABLE.filter((_, k) => g.golems.some((x) => x.kind === k && x.seat !== null))),
          },
        ],
      },
    },
    2: {
      objective: {
        card: "Caretaker Act II Objective (F512B)",
        ends: [
          {
            says: "At the end of a chapter, advance `symbol:clock`1 for each Rival that you have more lore cards than.",
            advance: (g, seat) => g.players.filter((p) => lores(p.lore) < lores(g.players[seat].lore)).length,
          },
        ],
      },
      setup: {
        card: "Caretaker Act II Setup (F512A)",
        steps: [
          gains("Gain Librarians (13).", [], ["F513"]),
          law("Add Knowledge Set Free (14) to the rules booklet.", "F514"),
          law("Shuffle the extra Event card (15)into the action deck.", "F515"),
          // `next` wakes them
          { says: "Flip all Sleeping Golems to Awake." },
        ],
      },
      resolution: {
        card: "Caretaker Act II Resolution (F516)",
        done: [adds("Add the 3 Golem Worship cards (17–19) to the Court deck.", ...fate("F517", "F518", "F519"))],
        failed: [
          { says: "Scrap the 3 Golem Worship cards (17–19)." },
          {
            says: "Add all Unstable cards (08–11) from the Court discard pile to the Court deck.",
            does: (g) => g.bury(...g.dredge((c) => UNSTABLE.some((u) => u.id === c.id))),
          },
        ],
      },
    },
    3: {
      objective: {
        card: "Caretaker Act III Objective (F520B)",
        // `fed` remembers which it did this chapter
        tasks: {
          // a lore card first, then a Golem
          feed: {
            says: ["At the end of a chapter, you have a Golem and choose to scrap 1 lore card you have except the Golem Hearth.", "At the end of a chapter, you choose to scrap 1 Golem you have."],
            options(g, t) {
              const lore = t.lore ? g.players[t.seat].lore.filter((x) => x !== "F503").toReversed() : [];
              if (lore.length) return [...lore.map((x): Choice => ({ kind: "feed", lore: x })), { kind: "stop" }];
              const golems = g.golems.flatMap((x, i): Choice[] => (x.seat === t.seat ? [{ kind: "feed", golem: i }] : []));
              return golems.length ? [...golems, { kind: "stop" }] : null;
            },
            apply: {
              feed(g, t, c) {
                const p = g.players[t.seat];
                if (c.golem !== undefined) {
                  g.stack.pop();
                  [g.golems[c.golem].seat, g.golems[c.golem].slot] = [null, null];
                  g.fed |= 2;
                  return;
                }
                t.lore = false;
                g.fed |= 1;
                p.lore = p.lore.filter((x) => x !== c.lore);
                g.issued--;
                // resources on a scrapped card return to the supply (9.3.1)
                if (c.lore === "F1202") for (const r of g.hoard.splice(0)) g.restock(r);
                if (c.lore === "F1403") {
                  g.restock("psionic", g.well);
                  g.well = 0;
                }
                // Ancient Holdings' resource returns to the supply, and a Golem in its slot leaves play
                if (c.lore === "L13") {
                  if (p.slots[6]) g.restock(p.slots[6]);
                  p.slots = p.slots.slice(0, 6);
                  for (const x of g.golems) if (x.seat === t.seat && x.slot === 6) [x.seat, x.slot] = [null, null];
                }
              },
              stop: (g, t) => (t.lore ? (t.lore = false) : g.stack.pop()),
            },
          },
        },
        grand: [
          { says: "At the end of a chapter, you have a Golem and choose to scrap 1 lore card you have except the Golem Hearth.", met: (g) => !!(g.fed & 1) },
          { says: "At the end of a chapter, you choose to scrap 1 Golem you have.", met: (g) => !!(g.fed & 2) },
        ],
      },
      setup: {
        card: "Caretaker Act III Setup (F520A)",
        // `next` wakes them
        steps: [law("Add the Golems Sate Their Appetite edict (21) to the rules booklet.", "F521"), { says: "Flip all Sleeping Golems to Awake." }],
      },
    },
  },
  // Partisan
  F6: {
    1: {
      setup: { card: "Partisan Act I Setup (F601A)", steps: [gains("Gain Informants (02) and Partisan Seizing (03).", ["F603"], ["F602"])] },
      objective: {
        card: "Partisan Act I Objective (F601B)",
        won: {
          says: ["Advance `symbol:clock`2 each time you win an ambition where you don't have Outrage for the resource it counts.", "Weapon Outrage stops you from advancing by winning Warlord."],
          advance: (g, seat, a) => (g.players[seat].outrage.some((r) => box(r) === a) ? 0 : 2),
        },
      },
      resolution: {
        card: "Partisan Act 1 Resolution (F604)",
        done: [
          adds("Add the 5 Loyal cards (05–09) to the Court deck.", ...RESOLUTION.F6.done),
          { says: "Gain Galactic Bards (10).", does: (g, seat) => g.hire(seat, RESOLUTION.F6.failed[0]) },
          { says: "Scrap the Spacing Union (11), Arms Union (12), and 2 Outrage Spreads (13–14)." },
        ],
        failed: [
          { says: "Scrap the 5 Loyal cards (05–09)." },
          adds("Add Galactic Bards (10), Spacing Union (11), Arms Union (12), and 2 Outrage Spreads (13–14) to the Court deck.", ...RESOLUTION.F6.failed),
          { says: "Scrap your Partisan Seizing card (03) and clear all your Outrage.", does: (g, seat) => g.forsake(seat) },
        ],
      },
    },
    2: {
      setup: {
        card: "Partisan Act II Setup (F615A)",
        steps: [
          law("Add Partisan Seizing (16) to the rules booklet.", "F616"),
          {
            says: "As a reminder, tuck your copy of Partisan Seizing (03) under the map near the card play area, so only its title shows.",
            does: (g) => g.forget("F603"),
          },
          gains("Gain People's Hero (17).", ["F617"], []),
        ],
      },
      resolution: {
        card: "Partisan Act II Resolution (F618)",
        done: [
          law("Add Guilds Decry Terror (19) to the rules booklet.", "F619"),
          adds("Add 2 Terror Strikes (20–21) to the Court deck.", ...fate("F620", "F621")),
          { says: "Scrap the Spacing Union (22) and Arms Union (23)." },
        ],
        failed: [{ says: "Scrap Guilds Decry Terror (19) and the 2 Terror Strikes (20–21)." }, adds("Add Spacing Union (22) and Arms Union (23) to the Court deck.", ...RESOLUTION2.F6.failed)],
      },
    },
    3: {
      objective: {
        card: "Partisan Act III Objective (F624B)",
        grand: [
          { says: "Have more Guild cards than each Rival.", met: (g, seat) => most(g, seat, (s) => g.players[s].guild.length) },
          { says: "Have the initiative marker.", met: (g, seat) => g.initiative === seat },
        ],
      },
      setup: { card: "Partisan Act III Setup (F624A)", steps: [gains("Gain Sower of Division (25).", ["F625"], [])] },
    },
  },
  // Admiral
  F7: {
    1: {
      setup: {
        card: "Admiral Act 1 Setup (F701A)",
        steps: [
          gains("Gain Imperial Officers (02).", [], ["F702"]),
          law("Add the Use Imperial Foundries edict (03) to the rules booklet.", "F703"),
          { says: "Gain the First Regent tile unless the Steward is in play.", does: (g, seat) => g.fated("F1") < 0 && (g.first = seat) },
        ],
        kit: {
          card: "Admiral - Act I (F7 Setup 01)",
          steps: [
            SENIOR,
            {
              says: "If the Steward is not in play, take the First Regent tile and the initiative marker.",
              does(g, seat) {
                if (g.fated("F1") >= 0) return;
                g.first = seat;
                g.opens(seat);
              },
            },
            gains("Gain Imperial Officers (02).", [], ["F702"]),
            law("Add the Requisition Ships edict (03) to the rules booklet.", "F703"),
          ],
        },
      },
      objective: {
        card: "Admiral Act I Objective (F701B)",
        kit: {
          card: "Admiral - Act I objective (F7 Objective 01)",
          scored: {
            says: "Each time you win an ambition as a Regent, advance [objective] 1 per cluster with an Empire-controlled system.",
            advance: (g, seat, a, place) => (g.regent[seat] && place[seat] === 1 ? CLUSTERS.filter((c) => [0, 1, 2, 3].some((k) => g.fresh[c + k][g.E])).length : 0),
          },
        },
      },
      resolution: {
        card: "Admiral Act I Resolution (F704)",
        done: [
          gains("Gain Honor Guard (05).", [], ["F705"]),
          adds("Add the 2 Rogue Admirals (06–07) and 2 Court Enforcers (08–09) to the Court deck.", ...RESOLUTION.F7.done),
          { says: "Scrap the 2 Imperial Defectors (10–11)." },
        ],
        failed: [
          repeal("Scrap the Use Imperial Foundries edict (03) from the rules booklet.", "F703"),
          { says: "Scrap Honor Guard (05) and the 2 Rogue Admirals (06–07)." },
          adds("Add the 2 Court Enforcers (08–09) and 2 Imperial Defectors (10–11) to the Court deck.", ...RESOLUTION.F7.failed),
        ],
      },
    },
    2: {
      objective: {
        card: "Admiral Act II Objective (F712B)",
        ends: [
          {
            says: "At the end of a chapter, if you're a Regent, advance `symbol:clock`1 for each planet controlled by the Empire.",
            advance: (g, seat) => (g.regent[seat] ? Array.from({ length: SYSTEMS }, (_, s) => s).filter((s) => !isGate(s) && g.fresh[s][g.E]).length : 0),
          },
        ],
      },
      setup: { card: "Admiral Act II Setup (F712A)", steps: [adds("Shuffle Command Chaos (13) into the Court deck.", ...fate("F713"))] },
      resolution: {
        card: "Admiral Act II Resolution (F714)",
        done: [{ says: "Scrap the 2 Imperial Defectors (15–16)." }, adds("Add the 2 Mass Uprisings (17–18) to the Court deck.", ...RESOLUTION2.F7.done)],
        failed: [adds("Add the 2 Imperial Defectors (15–16) to the Court deck.", ...RESOLUTION2.F7.failed), { says: "Scrap the 2 Mass Uprisings (17–18)." }],
      },
    },
    3: {
      objective: {
        card: "Admiral Act III Objective (F719B)",
        grand: [
          {
            says: ["You're a Regent and...", "You control at least 9 planets."],
            met: (g, seat) => g.regent[seat] && Array.from({ length: SYSTEMS }, (_, s) => s).filter((s) => TYPE[s] && g.holds(s, seat)).length >= 9,
          },
          {
            says: ["You're a Regent and...", "You have more Loyal ships on the map than each Rival."],
            met: (g, seat) => g.regent[seat] && most(g, seat, (s) => g.fresh.reduce((x, r, i) => x + r[s] + g.damaged[i][s], 0)),
          },
        ],
      },
      setup: {
        card: "Admiral Act III Setup (F719A)",
        steps: [law("Add Martial Law (20) to the rules booklet.", "F720"), { says: "As a reminder, tuck the second copy of Martial Law (21) partially under the card play area of the map." }],
      },
    },
  },
  // Believer
  F8: {
    1: {
      setup: {
        card: "Believer Act I Setup (F801A)",
        steps: [
          gains("Gain Faithful Disciples (02) and Spreading the Faith (03).", ["F803"], ["F802"]),
          {
            says: "Stack the 9 Faithful action cards (04–12) in number order so the “1” card is on the bottom and the “9” card is on the top.",
            does: (g) => (g.faith = [1, 2, 3, 4, 5, 6, 7, 8, 9]),
          },
          { says: "Add Faithful Cards (13) and Pluralistic Faith (14) to the rules booklet." },
        ],
      },
      objective: {
        card: "Believer Act I Objective (F801B)",
        won: {
          says: ["Each time you win an ambition, advance `symbol:clock`1 for each action pip on the top card of the Faithful action card stack.", "If the stack is empty, advance `symbol:clock`10 instead."],
          advance: (g) => (g.faith.length ? FAITHFUL[g.faith.at(-1)! - 1].pips : 10),
        },
      },
      resolution: {
        card: "Believer Act I Resolution (F815)",
        done: [
          gains("Gain The Young Light (16).", [], ["F816"]),
          adds("Add Plot to Kidnap (17) to the Court deck.", ...RESOLUTION.F8.done),
          { says: "Scrap your Spreading the Faith (03), The Prodigal One (18), and Secret Order (19).", does: (g) => g.forget("F803") },
          STACK,
        ],
        failed: [
          { says: "Scrap your Spreading the Faith (03), The Young Light (16), and Plot to Kidnap (17).", does: (g) => g.forget("F803") },
          adds("Add The Prodigal One (18) and Secret Order (19) to the Court deck.", ...RESOLUTION.F8.failed),
          STACK,
        ],
      },
    },
    2: {
      setup: {
        card: "Believer Act II Setup (F820A)",
        steps: [
          { says: "Collect the 5 Ideal markers.", does: (g) => (g.ideals = AMBITIONS.map(() => null)) },
          { says: "Add the Set Doctrine edict (21) to rules booklet." },
          {
            says: ["If you have the initiative, place it to show its Zeal side.", "If not, place it to show its Wisdom side."],
            does: (g, seat) => (g.doctrine = g.initiative === seat ? "zeal" : "wisdom"),
          },
          { says: "Add Doctrinal Faith (23) to the rules booklet." },
        ],
      },
      resolution: {
        card: "Believer Act II Resolution (F824)",
        done: [
          {
            says: ["If you have The Young Light (16), scrap it and gain The Prophet (25).", "Otherwise, scrap The Prophet (25)."],
            does(g, seat) {
              const { guild } = g.players[seat];
              const light = guild.findIndex((c) => c.id === "F816");
              if (light < 0) return;
              g.scrapped.push(...guild.splice(light, 1));
              g.hire(seat, FATE_CARDS.F825);
            },
          },
          { says: "Scrap Secret Order (26), Set Lay Doctrine (27), and Repressed Faith (28)." },
        ],
        failed: [
          { says: "Scrap all Ideal markers not on ambitions." },
          { says: "Scrap The Prophet (25)." },
          adds("Add Secret Order (26) to the Court deck.", ...RESOLUTION2.F8.failed),
          law("Scrap Set Doctrine (21) and Doctrinal Faith (23) from the rules booklet, and add Set Lay Doctrine (27) and Repressed Faith (28) to it.", "F827", "F828"),
        ],
      },
      objective: {
        card: "Believer Act II Objective (F820B)",
        won: { says: "Each time you win an ambition that has an Ideal marker, advance `symbol:clock`1 for each Power you gain from it.", advance: (g, seat, a, power) => (g.ideals[AMBITIONS.indexOf(a)] ? power : 0) },
      },
    },
    3: {
      objective: {
        card: "Believer Act III Objective (F829B)",
        grand: [
          { says: "Two ambition markers are on ambitions with Ideals.", met: (g) => g.markers.filter((m) => m.box && g.ideal(m.box)).length >= 2 },
          { says: "All three ambition markers are on ambitions with Ideals.", met: (g) => g.markers.filter((m) => m.box && g.ideal(m.box)).length >= 3 },
        ],
      },
      setup: {
        card: "Believer Act III Setup (F829A)",
        steps: [
          law("Tuck Dominant Faith (30) in front of Doctrinal Faith (23) in the rules booklet.", "F830"),
          law("Add Breaking the Faith (31) to the rules booklet.", "F831"),
          // `thirdSetup` flips it, whoever's Fate the Believer was
          { says: ["Flip the Doctrine card (22) to match the Ideal with more markers on ambition boxes.", "On a tie, flip it to its Wisdom side."] },
          {
            // the Edenguard and Blightkin boxes join them
            says: "Place the Ideal markers back on the ambition boxes as recorded at the end of Act II.",
            does(g) {
              while (g.ideals.length < BOXES.length) g.ideals.push(null);
            },
          },
        ],
      },
    },
  },
  // Pathfinder
  F9: {
    2: {
      setup: {
        card: "Pathfinder Act II Setup (F901A)",
        steps: [
          // `next` asks where it goes
          FLAGSHIP,
          {
            says: ["Place 1 starport on your Slipstream Drive Upgrade.", "Place 1 city on your Hull Upgrade."],
            aboard: true,
            does(g, seat) {
              const f = g.flagship[seat]!;
              const p = g.players[seat];
              f.upgrades[SLIPSTREAM] = { kind: "starport", damaged: false };
              f.upgrades[HULL] = { kind: "city", damaged: false };
              p.starports--;
              p.cities--;
              g.fit(seat);
            },
          },
          gains("Gain the Uncovering Clues card (02).", ["F902"], []),
          {
            says: "The player to your right secretly writes down the cluster number and planet ID symbol (`symbol:arrow`/`symbol:hex`/`symbol:moon`) of any one planet on the map.",
            aboard: true,
            does: (g, seat) => g.stack.push({ t: "hide", seat: (seat + g.n - 1) % g.n }),
            tasks: {
              hide: {
                options(g) {
                  const out: Choice[] = [];
                  for (let s = 0; s < SYSTEMS; s++) if (!isGate(s) && !g.blocked[s]) out.push({ kind: "portal", system: s });
                  return out;
                },
                apply: {
                  portal(g, t, c) {
                    g.stack.pop();
                    g.portal = c.system;
                  },
                },
              },
            },
          },
          { says: "Give the Clues to the Portal card (03), 6 Clue tokens, and the Portal token to the player to your right." },
        ],
      },
      resolution: {
        card: "Pathfinder Act II Resolution (F904)",
        done: [
          adds("Add Call to Pilgrimage (05) to the Court deck.", ...fate("F905")),
          { says: "Scrap Portal Seekers (06)." },
          {
            says: "Build 1 Upgrade or Armor on your Flagship board, ignoring the need to be at a specific planet.",
            does: (g, seat) => g.flagship[seat] && g.stack.push({ t: "outfit", seat }),
            tasks: {
              outfit: {
                options(g, t) {
                  const p = g.players[t.seat];
                  const f = g.flagship[t.seat];
                  const out: Choice[] = [];
                  for (let slot = 0; f && slot < 6; slot++) {
                    const up = f.upgrades[slot];
                    if (up && (up.damaged || f.armor[slot])) continue;
                    if (p.cities) out.push({ kind: "outfit", slot, armor: !!up, piece: "city" });
                    if (p.starports) out.push({ kind: "outfit", slot, armor: !!up, piece: "starport" });
                  }
                  return out.length ? out : null;
                },
                apply: {
                  outfit(g, t, c) {
                    g.stack.pop();
                    const f = g.flagship[t.seat]!;
                    (c.armor ? f.armor : f.upgrades)[c.slot] = { kind: c.piece, damaged: g.hostile(f.system, t.seat) };
                    g.restore(t.seat, PIECE[c.piece], -1);
                  },
                },
              },
            },
          },
        ],
        failed: [
          { says: "Scrap Call to Pilgrimage (05)." },
          adds("Add Portal Seekers (06) to the Court deck.", ...fate("F906")),
          { says: "Place the Portal token on the system that was recorded during setup.", does: (g) => (g.opened = true) },
          {
            says: "Scrap all Clue tokens, your Uncovering Clues card (02), and the Clues to the Portal card (03).",
            does(g) {
              g.clues = [];
              g.forget("F902");
            },
          },
        ],
      },
    },
    3: {
      abilities: ["F908"],
      objective: {
        card: "Pathfinder Act III Objective (F907B)",
        grand: [
          { says: "Control the Portal token.", met: (g, seat) => g.opened && g.holds(g.portal!, seat) },
          { says: "Have more Pilgrims on this card than the current Chapter.", met: (g) => g.delivered > g.chapter },
        ],
      },
      setup: {
        card: "Pathfinder Act III Setup (F907A)",
        steps: [
          { says: "Gain the Pilgrims card (08)." },
          {
            // `next` places the first once the Court is dealt
            says: ["Place 1 Seek the Portal card (09) on top of the Court deck.", "Tuck the other 2 Seek the Portal cards (10–11) under the Pilgrims card (08)."],
            does: (g) => (g.seeks = 3),
          },
          {
            says: ["Collect the 6 Pilgrim tokens.", "Roll the event die and place 1 Pilgrim token at each planet of the rolled symbol."],
            does(g) {
              g.dice();
              g.pilgrims = [0, 1, 2, 3, 4, 5].map((c) => 4 * c + g.rolled.symbol);
              g.walked = [];
              g.delivered = 0;
            },
          },
        ],
      },
    },
  },
  // Hegemon
  F10: {
    2: {
      objective: {
        card: "Hegemon Act II Objective (F1001B)",
        ends: [
          {
            says: ["At the end of a chapter, advance `symbol:clock`1 for each Banner on the map.", "If you won any number of ambitions, advance `symbol:clock`1 for each Banner on the map again."],
            advance: BANNERS,
          },
        ],
        kit: {
          card: "Hegemon - Act II objective (F10 Objective 01)",
          ends: [
            {
              says: ["At the end of a chapter, advance [objective] 1 for each Banner on the map.", "If you won any number of ambitions, advance [objective] 1 for each Banner on the map again."],
              advance: BANNERS,
            },
          ],
        },
      },
      setup: { card: "Hegemon Act II Setup (F1001A)", steps: HEGEMON, kit: { card: "Hegemon - Act II (F10 Setup 01)", steps: HEGEMON } },
      resolution: {
        card: "Hegemon Act II Resolution (F1005)",
        done: [gains("Gain Mind Managers (06).", [], ["F1006"]), adds("Add 2 Prison Wardens (07–08) to the Court deck.", ...RESOLUTION2.F10.done), { says: "Scrap the 2 Against Hegemony cards (09–10)." }],
        failed: [
          { says: "Scrap Mind Managers (06)." },
          adds("Add 2 Prison Wardens (07–08) and 2 Against Hegemony (09–10) to the Court deck.", ...RESOLUTION2.F10.failed, ...fate("F1009", "F1010")),
          { says: "Scrap all Banner tokens that are not on the map.", does: (g) => (g.flags = g.banners.length) },
        ],
      },
    },
    3: {
      objective: {
        card: "Hegemon Act III Objective (F1011B)",
        grand: [
          { says: "No Rival won the Tyrant ambition.", met: (g, seat) => unbeaten(g, seat, "tyrant") },
          { says: "More Banners are on the map than the current Chapter.", met: (g) => g.banners.length > g.chapter },
        ],
      },
      setup: { card: "Hegemon Act III Setup (F1011A)", steps: [gains("Gain the Happy Hosts card (12).", [], ["F1012"])] },
    },
  },
  // Planet Breaker
  F11: {
    2: {
      setup: {
        card: "Planet Breaker Act II Setup (F1101A)",
        steps: [
          FLAGSHIP,
          ports("Place 1 fresh starport on your Slipstream Drive Upgrade.", SLIPSTREAM),
          gains("Gain Sycophants (02).", [], ["F1102"]),
          gains("Gain the Hammer Fragments card (03).", ["F1103"], []),
          { says: "Tuck the Planet Hammer (04) and the 5 Refugees cards (05–09) under the Hammer Fragments card." },
          {
            says: ["Collect the 6 Hammer Fragment tokens.", "Roll the event die.", "Place 1 Hammer Fragment token on each planet of the rolled symbol."],
            does(g) {
              g.dice();
              for (let s = g.rolled.symbol; s < SYSTEMS; s += 4) g.fragments.push(s);
            },
          },
        ],
      },
      resolution: {
        card: "Planet Breaker Act III Resolution (F1110)",
        done: [{ says: "Scrap Planet-Eater Loose (11)." }, { says: "Use your log sheet to record all pieces on your Breaking Worlds card (03)." }],
        failed: [
          adds("Add Planet-Eater Loose (11) to the Court deck.", ...fate("F1111")),
          // steps 3 and 4 take away all it would give
          { says: "Resolve the text under ”If you have all 6 Hammer Fragments” on the Hammer Fragments card (03) if you haven't already." },
          {
            says: "Place the Breaking Worlds card (03) and 6 Hammer tokens in the supply.",
            does(g) {
              g.forget("F1103");
              g.fragments = [];
            },
          },
          {
            says: "Scrap your Planet Hammer (04).",
            does(g) {
              g.forget("F1104");
              g.hammer = null;
            },
          },
        ],
      },
    },
    3: {
      objective: {
        card: "Planet Breaker Act III Objective (F1112B)",
        grand: [
          { says: ["No Rival wins the Warlord ambition and...", "Every player has Outrage."], met: (g, seat) => unbeaten(g, seat, "warlord") && g.players.every((q) => q.outrage.length > 0) },
          {
            says: ["No Rival wins the Warlord ambition and...", "More buildings are on the Breaking Worlds card than the current Chapter, or there are no buildings on the map."],
            met: (g, seat) => unbeaten(g, seat, "warlord") && (g.rubble.length > g.chapter || g.buildings.every((bs) => !bs.some(Boolean))),
          },
        ],
      },
      setup: {
        card: "Planet Breaker Act III Setup (F1112A)",
        steps: [{ says: "Place pieces that were on your Breaking Worlds card (03) in Act II back on it." }],
      },
    },
  },
  // Pirate
  F12: {
    2: {
      objective: {
        card: "Pirate Act II Objective (F1201B)",
        ends: [
          {
            says: [
              "At the end of a chapter, advance `symbol:clock`1 for each resource in your Pirate Hoard.",
              "At the end of a chapter, advance `symbol:clock` for each type of resource that your Pirate Hoard has more of than each Rival.",
              "With 2 players, count resources on ambition boxes as a Rival.",
            ],
            advance(g, seat) {
              const mine = (r: Resource) => g.hoard.filter((x) => x === r).length;
              const rivals = g.players.flatMap((_, s) => (s === seat ? [] : [s]));
              const boxed = (r: Resource) => (g.n === 2 ? [g.boxed.filter((x) => x === r).length] : []);
              return g.hoard.length + 2 * RESOURCES.filter((r) => [...rivals.map((s) => g.owned(s, r)), ...boxed(r)].every((k) => k < mine(r))).length;
            },
          },
        ],
      },
      setup: {
        card: "Pirate Act II Setup (F1201A)",
        steps: [
          FLAGSHIP,
          ports("Place 1 fresh starport each on your Tractor Beam and Defense Array Upgrades.", TRACTOR, DEFENSE),
          gains("Gain the Pirate Hoard (02) and Pirate Fleet (03).", ["F1202"], ["F1203"]),
          {
            says: "Replenish your fleet—in each cluster where you have no Loyal ships, place 1 ship on the gate.",
            aboard: true,
            does(g, seat) {
              for (let gate = 0; gate < SYSTEMS; gate += 4) if (![0, 1, 2, 3].some((k) => g.ships(gate + k, seat))) g.place(seat, gate, 1);
            },
          },
        ],
      },
      resolution: {
        card: "Pirate Act II Resolution (F1204)",
        done: [
          gains("Gain Pirate Smugglers (05).", [], ["F1205"]),
          { says: "Scrap Call to Action (06) and Silver-Tongues (07)." },
          {
            says: [
              "You may spend Fuel, Material, and Relics on your Pirate Hoard for their Prelude actions, ignoring ship build limits for Material.",
              "You may place any resources from it onto your player board.",
              "Return all resources remaining on it to the supply.",
            ],
            does: (g, seat) => g.stack.push({ t: "stash", seat }),
            tasks: {
              stash: {
                options: (g, t) => [
                  { kind: "stop" },
                  ...(g.empty(g.players[t.seat]) ? [...new Set(g.hoard)].map((r): Choice => ({ kind: "stash", r })) : []),
                  ...g.hoard.flatMap((r, i): Choice[] =>
                    (r === "fuel" || r === "material" || r === "relic") && g.hoard.indexOf(r) === i && (!g.players[t.seat].outrage.includes(r) || g.loyal(t.seat, r)) ? [{ kind: "spend", slot: HOARD + i, as: r }] : [],
                  ),
                ],
                apply: {
                  stash: (g, t, c) => g.hold(t.seat, g.vacate(t.seat, HOARD + g.hoard.indexOf(c.r))),
                  // between Acts, each spend is its own Prelude, so ships build past a turn's limits
                  spend(g, t, c) {
                    g.turn = {
                      seat: t.seat,
                      suit: "construction",
                      pips: 0,
                      mode: "pivot",
                      prelude: true,
                      weapon: false,
                      taxed: [],
                      built: [],
                      spent: g.turn?.spent ?? [],
                      preludes: 0,
                      secured: [],
                      fenced: 0,
                      summoned: false,
                    };
                    g.spend(c);
                  },
                  stop(g) {
                    g.stack.pop();
                    for (const r of g.hoard.splice(0)) g.restock(r);
                    for (const r of g.turn?.spent ?? []) g.expend(r);
                    g.turn = null;
                  },
                },
              },
            },
          },
        ],
        failed: [
          {
            says: "Add your Pirate Fleet (03), Pirate Smugglers (05), Call to Action (06), and Silver-Tongues (07) to the Court deck.",
            does(g, seat) {
              g.reclaim(seat, "F1203");
              g.issue(...RESOLUTION2.F12.failed, FATE_CARDS.F1205);
            },
          },
          {
            says: "Return all resources from your Pirate Hoard to the supply.",
            does(g) {
              for (const r of g.hoard.splice(0)) g.restock(r);
            },
          },
        ],
      },
    },
    3: {
      objective: {
        card: "Pirate Act III Objective (F1208B)",
        grand: LAUGH,
        kit: { card: "Pirate - Act III objective (F12 Objective 08)", grand: LAUGH },
      },
      setup: {
        card: "Pirate Act III Setup (F1208A)",
        steps: [...RUMORS, haven("Place the 2 True Rumor and 2 False Rumor tokens each face down on a different planet.")],
        kit: { card: "Pirate - Act III (F12 Setup 08)", steps: [...RUMORS, haven("Place the 2 True Rumor and 3 False Rumor tokens each face down on a different planet.")] },
      },
    },
  },
  // Blight Speaker
  F13: {
    2: {
      setup: {
        card: "Blight Speaker Act II Setup (F1301A)",
        // `next` asks which ships go
        steps: [gains("Gain Spore Ships ( 02 ).", [], ["F1302"]), { says: "Scrap 2 Loyal ships rom your supply or the map." }, REPLENISH],
      },
      resolution: {
        card: "Blight Speaker Act II Resolution (F1303)",
        done: [
          gains("Gain Blight Fury (04).", ["F1304"], []),
          adds("Add Blight Hunters (05), Blight Reapers (06), and the 3 Blight Purge cards (07–09) to the Court deck.", ...fate("F1305", "F1306", "F1307", "F1308", "F1309")),
          { says: "Scrap Blight Panic (10) and Blight Looms (11)." },
        ],
        failed: [
          { says: "Scrap Blight Fury (04), Blight Hunters (05), Blight Reapers (06), and 2 Blight Purge cards (07–08)." },
          adds("Add 1 Blight Purge card (09), Blight Panic (10), and Blight Looms (11) to the Court deck.", ...fate("F1309", "F1310", "F1311")),
        ],
      },
      objective: {
        card: "Blight Speaker Act II Objective (F1301B)",
        won: {
          says: "Each time you win an ambition, advance `symbol:clock` 1 for each Blight in systems with Loyal ships.",
          advance(g, seat) {
            let blight = 0;
            for (let s = 0; s < SYSTEMS; s++) if (g.ships(s, seat)) blight += g.ships(s, g.B);
            return blight;
          },
        },
      },
    },
    3: {
      objective: {
        card: "Blight Speaker Act III Objective (F1312B)",
        grand: [
          { says: "No Rival wins the Warlord ambition.", met: (g, seat) => unbeaten(g, seat, "warlord") },
          { says: "Blight Hunger has more pieces than the current Chapter.", met: (g) => g.hunger.reduce((x, t) => x + (t?.reduce((y, k) => y + k, 0) ?? 0), 0) > g.chapter },
        ],
      },
      setup: { card: "Blight Speaker Act III Setup (F1312A)", steps: [gains("Gain Blight Hunger (13).", ["F1313"], [])] },
    },
  },
  // Pacifist
  F14: {
    2: {
      objective: {
        card: "Pacifist Act II Objective (F1401B)",
        ends: [
          {
            says: "At the end of a chapter, advance `symbol:clock` 2 if you have no Trophies, and advance `symbol:clock` 1 if you have no Captives.",
            advance: (g, seat) => (g.taken(seat).length ? 0 : 2) + (g.jails(seat) ? 0 : 1),
          },
        ],
      },
      setup: {
        card: "Pacifist Act II Setup (F1401A)",
        steps: [
          { says: "Clear all of your Outrage.", does: (g, seat) => g.calm(seat) },
          gains("Gain the Witnesses (02) and Well of Empathy (03) cards.", ["F1402", "F1403"], []),
          {
            says: ["Collect the 4 Witness tokens.", "Place 1 Witness on their spyglass side (shown to the right) at each Weapon planet."],
            does(g) {
              for (let s = 0; s < SYSTEMS; s++) if (TYPE[s] === "weapon") g.witnesses.push(s);
            },
          },
          REPLENISH,
        ],
      },
      resolution: {
        card: "Pacifist Act II Resolution (F1404)",
        done: [
          WITNESSES,
          { says: "Scrap the Psionic Liaisons (05) and 2 Itinerant Empaths (06–07)." },
          {
            says: "Flip any Witnesses on the map to Psionic and add them to the resource supply.",
            does(g) {
              g.restock("psionic", g.witnesses.length);
              g.minted += g.witnesses.length;
              g.witnesses = [];
            },
          },
        ],
        failed: [
          WITNESSES,
          adds("Add the Psionic Liaisons (05) and 2 Itinerant Empaths (06–07) to the Court deck.", ...RESOLUTION2.F14.failed),
          { says: "Scrap all Witness tokens on the map.", does: (g) => (g.witnesses = []) },
        ],
      },
    },
    3: {
      objective: {
        card: "Pacifist Act III Objective (F1408B)",
        grand: [
          { says: "You have no Trophies or Captives.", met: (g, seat) => !g.jails(seat) && !g.taken(seat).length },
          {
            says: "In total, your Rivals have more Psionic resources than you.",
            met: (g, seat) => g.players.reduce((x, q) => x + (q.seat === seat ? 0 : g.owned(q.seat, "psionic")), 0) > g.owned(seat, "psionic"),
          },
        ],
      },
      setup: {
        card: "Pacifist Act III Setup (F1408A)",
        steps: [
          law("Add Empathy for All to the rules booklet (09).", "F1409"),
          { says: "As a reminder, tuck the second copy of Empathy for All (10) into the card play area of the map." },
          law("Add Reconcile with the Outraged (11) and Rebuke of the Empaths (12) to the rules booklet.", "F1411", "F1412"),
        ],
      },
    },
  },
  // Peacekeeper
  F15: {
    2: {
      objective: {
        card: "Peacekeeper Act II Objective (F1501B)",
        ends: [
          { says: "At the end of a chapter, advance `symbol:clock`1 for each Weapon you have.", part: "held", advance: (g, seat) => g.owned(seat, "weapon") },
          {
            says: "At the end of a chapter, advance `symbol:clock`1 for each Weapons planet you control.",
            part: "controlled",
            advance: (g, seat) => Array.from({ length: SYSTEMS }, (_, s) => s).filter((s) => TYPE[s] === "weapon" && g.holds(s, seat)).length,
          },
        ],
      },
      setup: {
        card: "Peacekeeper Act II Setup (F1501A)",
        steps: [
          // `next` leaves them in the supply
          { says: "With 2 players, return all Weapons from the Warlord ambition box to the supply." },
          CALM,
          { says: "Provoke Outrage with Weapons.", does: (g, seat) => g.outrage(seat, "weapon", null) },
          gains("Gain Oath of Peace (02) and Arsenal Keepers (03).", ["F1502"], ["F1503"]),
          REPLENISH,
        ],
      },
      resolution: {
        card: "Peacekeeper Act II Resolution (F1504)",
        done: [adds("Add 2 Arms Interests (05–06) to the Court deck.", ...fate("F1505", "F1506"))],
        failed: [
          { says: "Scrap your Oath of Peace (02).", does: (g) => g.forget("F1502") },
          {
            says: "Add your Arsenal Keepers (03), if you have it, to the Court deck.",
            does(g, seat) {
              if (!g.reclaim(seat, "F1503")) return;
              g.restock("weapon", g.arsenal);
              g.arsenal = 0;
            },
          },
        ],
      },
    },
    3: {
      objective: {
        card: "Peacekeeper Act III Objective (F1507B)",
        grand: [
          { says: "2 clusters or more are at Peace.", met: (g) => g.peace.filter(Boolean).length >= 2 },
          { says: "5 clusters or more are at Peace.", met: (g) => g.peace.filter(Boolean).length >= 5 },
        ],
      },
      setup: {
        card: "Peacekeeper Act III Setup (F1507A)",
        steps: [
          {
            says: ["Place 1 Ceasefire token near each cluster—we recommend in its gate.", "Place it on its Peace side (shown right) if you control any systems in that cluster, or on its War side if not."],
            does: (g, seat) => (g.peace = [0, 1, 2, 3, 4, 5].map((c) => [0, 1, 2, 3].some((k) => g.holds(4 * c + k, seat)))),
          },
          // `next` leaves them in the supply
          { says: "With 2 players, return all Weapons from the Warlord ambition box." },
          law("Add Ceasefires (08), Empire Balks at Peace (09), Peace Dividends (10), and Peace Accords (11) to the rules booklet.", "F1508", "F1509", "F1510", "F1511"),
        ],
      },
    },
  },
  // Warden
  F16: {
    2: {
      objective: {
        card: "Warden Act II Objective (F1601B)",
        ends: [
          {
            says: "At the end of a chapter, advance `symbol:clock`2 for each Seat you control.",
            part: "seats",
            advance: (g, seat) => 2 * g.seats.filter((x) => x && g.holds(x[0], seat)).length,
          },
          {
            says: "At the end of a chapter, advance `symbol:clock`1 for each city in all Fiefs you are Lord of.",
            part: "cities",
            advance(g, seat) {
              let cities = 0;
              g.seats.forEach((x, c) => {
                if (x && g.lord(c) === seat) for (let s = 4 * c; s < 4 * c + 4; s++) cities += g.buildings[s].filter((b) => b?.kind === "city").length;
              });
              return cities;
            },
          },
        ],
      },
      setup: {
        card: "Warden Act II Setup (F1601A)",
        steps: [
          { says: "Collect the 6 Seat tokens." },
          gains("Gain Claims of Nobility (02).", ["F1602"], []),
          { says: "Add the 6 Lord title cards (03–08) to the supply." },
          { says: "Add the Seats & Fiefs card (09) and Feudal Law card (10) to the rules booklet." },
          REPLENISH,
        ],
      },
      resolution: {
        card: "Warden Act II Resolution (F1611)",
        done: [gains("Gain Warden's Levy (12).", ["F1612"], []), adds("Add the 2 Feast Days (13–14) to the Court deck.", ...fate("F1613", "F1614")), { says: "Scrap Skirmishers (15) and Sworn Guardians (16)." }],
        failed: [
          {
            says: "Scrap Claims of Nobility (02) and all Seat tokens that are not on the map.",
            does(g) {
              g.forget("F1602");
              if (g.attachments.some((x) => x.card.id === "F1602")) g.issued--;
              g.attachments = g.attachments.filter((x) => x.card.id !== "F1602");
            },
          },
          { says: "Scrap all Lord title cards (03–08) matching the scrapped Seat tokens." },
          { says: "Scrap Warden's Levy (12) and the 2 Feast Days (13–14)." },
          adds("Add Skirmishers (15) and Sworn Guardians (16) to the Court deck.", ...RESOLUTION2.F16.failed),
        ],
      },
    },
    3: {
      objective: {
        card: "Warden Act III Objective (F1617B)",
        grand: [
          { says: "You are Lord of more Fiefs than each Rival.", met: (g, seat) => most(g, seat, (s) => g.seats.filter((_, c) => g.lord(c) === s).length) },
          { says: "You control more Seats than the current Chapter.", met: (g, seat) => g.seats.filter((x) => x && g.holds(x[0], seat)).length > g.chapter },
        ],
      },
      setup: {
        card: "Warden Act III Setup (F1617A)",
        steps: [{ says: "Collect the 6 Court tokens in the general supply near the Court." }, law("Add Feudal Courts (18) and Lords Gain Power (19) to the rules booklet.", "F1618", "F1619")],
      },
    },
  },
  // Overlord
  F17: {
    3: {
      objective: {
        card: "Overlord Act III Objective (F1701B)",
        ends: [
          {
            says: "At the end of a chapter, advance `symbol:clock`1 for each resource type you have that matches your Outrage.",
            part: "held",
            advance: (g, seat) => g.players[seat].outrage.filter((r) => g.owned(seat, r) > 0).length,
          },
          {
            says: "At the end of a chapter, advance `symbol:clock`2 for each planet type you control that matches your Outrage.",
            part: "controlled",
            advance: (g, seat) => 2 * g.players[seat].outrage.filter((r) => TYPE.some((t, s) => t === r && g.holds(s, seat))).length,
          },
        ],
      },
      setup: {
        card: "Overlord Act III Setup (F1701A)",
        steps: [
          RESETTLE,
          gains("Gain Sycophants (02).", [], ["F1702"]),
          law("Add Reach Rejects Overlord (03) to the rules booklet.", "F1703"),
          // `next` asks
          {
            says: "If you have no Outrage, you may Provoke Outrage once to place 2 ships at a planet of that Outrage type.",
            tasks: {
              dread: {
                options(g) {
                  const out: Choice[] = [{ kind: "stop" }];
                  for (let s = 0; s < SYSTEMS; s++) if (TYPE[s] && !g.blocked[s]) out.push({ kind: "dread", resource: TYPE[s]!, system: s });
                  return out;
                },
                apply: {
                  dread(g, t, c) {
                    g.stack.pop();
                    // Sycophants gets no answer to it
                    const fawned = g.fawned;
                    g.fawned = SYCOPHANTS;
                    g.outrage(t.seat, c.resource, null);
                    g.fawned = fawned;
                    g.place(t.seat, c.system, 2);
                  },
                },
              },
            },
          },
        ],
      },
    },
  },
  // Survivalist
  F18: {
    3: {
      abilities: ["F1803"],
      objective: {
        card: "Survivalist Act III Objective (F1801B)",
        won: {
          says: "Each time you win an ambition, advance `symbol:clock`1 for each Captive you have or for each Bunker on the map, whichever is lower.",
          advance: (g, seat) =>
            Math.min(
              g.jailed(seat).reduce((x, { n }) => x + n, 0),
              g.bunkers.length,
            ),
        },
      },
      setup: {
        card: "Survivalist Act III Setup (F1801A)",
        steps: [
          RESETTLE,
          gains("Gain Vow of Survival (02).", ["F1802"], []),
          {
            says: "Gain the Building Bunkers card (03) and collect the 9 Bunker tokens on it.",
            does(g) {
              g.bunkers = [];
              g.worn = [];
            },
          },
          law("Add the Bunkers (04) and Captive Release cards (05) to the rules booklet.", "F1804", "F1805"),
        ],
      },
    },
  },
  // Redeemer
  F19: {
    3: {
      objective: {
        card: "Redeemer Act III Objective (F1901B)",
        tasks: {
          // `finale` asks, and after Relic Cartel when the player with initiative puts that first
          relics: {
            says: ["After scoring, if you won any ambitions, you may scrap any number of Relics you have.", "For each you scrap, advance `symbol:clock`2."],
            options(g, t) {
              const held = g.reliquaries(t.seat);
              const k = held.reduce((x, y) => x + y, 0);
              /** `c`, once for each mix of `n` Relics from the board. */
              const each = (c: Of<"relics">, n: number) => {
                const mixes = g.mixes(t.seat, "relic", n);
                return mixes.length > 1 ? mixes.map((slots): Choice => ({ ...c, slots })) : [c];
              };
              if (held.filter(Boolean).length < 2) return Array.from({ length: k + 1 }, (_, k) => each({ kind: "relics", k }, held[4] && k)).flat();
              const ways = held.reduce<number[][]>((out, n) => out.flatMap((x) => Array.from({ length: n + 1 }, (_, i) => [...x, i])), [[]]);
              return ways.flatMap((from) => each({ kind: "relics", k: from.reduce((x, y) => x + y, 0), from }, from[4]));
            },
            apply: {
              relics(g, { seat }, c) {
                g.stack.pop();
                const from = c.from ?? g.reliquaries(seat).map((n) => n && c.k);
                [g.trust, g.league, g.hoard].forEach((pile, i) => {
                  for (let k = from[i]; k > 0; k--) pile.splice(pile.lastIndexOf("relic"), 1);
                });
                g.supply.relic -= from[3];
                for (const slot of c.slots ?? g.mixes(seat, "relic", from[4])[0]) g.vacate(seat, slot);
                g.removed[RESOURCES.indexOf("relic")] += c.k;
                g.advance(seat, 2 * c.k, 3);
              },
            },
          },
        },
        ends: [{ says: "After scoring, if you won Keeper or it was not declared, advance `symbol:clock`3.", advance: (g, seat) => (free(g, seat, "keeper") ? 3 : 0) }],
      },
      setup: {
        card: "Redeemer Act III Setup (F1901A)",
        steps: [
          RESETTLE,
          { says: "Provoke Relic Outrage.", does: (g, seat) => g.outrage(seat, "relic", null) },
          gains("Gain Ire of the Keepers (02).", ["F1902"], []),
          law("Add Rebuke of the Keepers (03) to the rules booklet.", "F1903"),
          // `next` does both, once the Court is dealt
          { says: ["Place Relic Fence (04) on top of the Court deck.", "With 2 players, return all Relics from the Keeper ambition box to the supply."] },
        ],
      },
    },
  },
  // Guardian
  F20: {
    3: {
      objective: {
        card: "Guardian Act III Objective (F2001B)",
        ends: [
          {
            says: "At the end of a chapter, if you win Tyrant or it's not declared, advance `symbol:clock`1 for each Material or Fuel in your Captives.",
            advance: (g, seat) => (free(g, seat, "tyrant") ? (g.keeper === seat ? g.vault.length : 0) + (g.cells[seat]?.length ?? 0) : 0),
          },
          {
            says: "At the end of a chapter, if you win Edenguard or it's not declared, advance `symbol:clock`1 for each Material and Fuel planet you control.",
            advance: (g, seat) => (!g.eden[0] || g.eden[1] === seat ? g.edenguard(seat) : 0),
          },
        ],
      },
      setup: {
        card: "Guardian Act III Setup (F2001A)",
        steps: [
          RESETTLE,
          {
            says: "You Provoke Outrage for Fuel and Material.",
            does(g, seat) {
              g.outrage(seat, "fuel", null);
              g.outrage(seat, "material", null);
            },
          },
          // `next` leaves them in the supply
          { says: "With 2 players, return all Material and Fuel on ambition boxes to the supply." },
          { says: "Place the Edenguard Ambition tile by the Tycoon ambition box." },
          gains("Gain Green Vault (02) and Ire of the Tycoons (03).", ["F2002", "F2003"], []),
          law("Add Edenguard Ambition (04) to the rules booklet.", "F2004"),
        ],
      },
    },
  },
  // Naturalist
  F21: {
    3: {
      objective: {
        card: "Naturalist Act III Objective (F2101B)",
        ends: [
          {
            says: "At the end of a chapter, if you win Blightkin or it is not declared, advance `symbol:clock`1 for each system you control that has any fresh Blight.",
            advance: (g, seat) => (!g.kin[0] || g.kin[1] === seat ? g.blightkin(seat) : 0),
          },
        ],
      },
      setup: {
        card: "Naturalist Act III Setup (F2101A)",
        steps: [
          RESETTLE,
          gains("Gain Blight Society (02) and Spore Guides (03).", ["F2102"], ["F2103"]),
          { says: "Place the Blightkin Ambition tile by the Empath ambition box." },
          law("Add Blightkin Ambition (04) to the rules booklet.", "F2104"),
        ],
      },
    },
  },
  // Gate Wraith
  F22: {
    3: {
      setup: {
        card: "Gate Wraith Act III Setup (F2201A)",
        steps: [
          RESETTLE,
          gains("Gain Catapult Overdrive (02) and Breaking Gates & Placing Passages (03).", ["F2202"], []),
          // `next` asks which gate
          {
            says: ["Collect the 6 Passage tokens.", "Place one on any gate.", "Resolve step 3 of Breaking Gates & Placing Passages (03)."],
            tasks: {
              passage: {
                options(g) {
                  const out: Choice[] = [];
                  for (let s = 0; s < SYSTEMS; s += 4) if (!g.blocked[s]) out.push({ kind: "passage", system: s });
                  return out.length ? out : null;
                },
                apply: {
                  passage(g, t, c) {
                    g.stack.pop();
                    g.breach(c.system);
                  },
                },
              },
            },
          },
          { says: "Roll the event die and place it in the central map area.", does: (g) => g.twirl() },
          { says: "Place The Dead Live (04) near the map by the chapter track." },
          {
            says: "Add Passages & The Twisted Passage (05) to the rules booklet.",
            does(g) {
              const row = () => g.fresh[0].map(() => 0);
              g.fresh.push(row());
              g.damaged.push(row());
              g.buildings.push([]);
              g.laws.push("F2205");
            },
          },
          // `next` does, once the Court is dealt
          { says: "Place Passage Storms (06) on top of the Court deck." },
        ],
      },
      objective: {
        card: "Gate Wraith Act III Objective (F2201B)",
        won: { says: "Each time you win an ambition, advance `symbol:clock`1 for each Passage token on the map.", advance: (g) => g.passages.length },
      },
    },
  },
  // Conspirator
  F23: {
    3: {
      setup: {
        card: "Conspirator Act III Setup (F2301A)",
        steps: [
          RESETTLE,
          gains("Gain Farseers (02).", [], ["F2302"]),
          { says: "Collect the 8 Conspiracy tokens—2 per player color.", does: (g) => (g.plots = []) },
          { says: "Gain the Conspiracies card (03)." },
          law("Add Scoring Conspiracies (04) and Foiling Conspiracies (05) to the rules booklet.", "F2304", "F2305"),
        ],
      },
    },
  },
  // Judge
  F24: {
    3: {
      objective: {
        card: "Judge Act III Objective (F2401B)",
        ends: [{ says: "At the end of a chapter, advance `symbol:clock`1 for each ambition where any players are tied for first place.", advance: (g) => g.ties }],
      },
      setup: {
        card: "Judge Act III Setup (F2401A)",
        steps: [RESETTLE, gains("Gain Vow of Fairness (02), The Arbiter (03), and Judge's Chosen (04).", ["F2402"], ["F2403"]), law("Add Judge Sets Agenda (05) to the rules booklet.", "F2405")],
      },
    },
  },
  // Councilor
  F25: {
    1: {
      setup: {
        card: "Councilor - Act I (CO Setup 01)",
        steps: [
          SENIOR,
          {
            says: "If there is no Steward or Admiral in play, choose a Rival Regent—they gain the First Regent tile and the initiative marker.",
            does: (g, seat) => g.fated("F1") < 0 && g.fated("F7") < 0 && g.stack.push({ t: "endorse", seat }),
            tasks: {
              endorse: {
                options: (g, t) => g.players.flatMap((_, to): Choice[] => (to !== t.seat && g.regent[to] ? [{ kind: "endorse", to }] : [])),
                apply: {
                  endorse(g, t, c) {
                    g.stack.pop();
                    [g.first, g.initiative] = [c.to, c.to];
                  },
                },
              },
            },
          },
          gains("Take Council Inquisitor.", [], ["CO03"]),
          { says: "Take Council Seat on its Council Seat side.", does: (g, seat) => g.seatCouncilor(seat, "CO02") },
        ],
      },
      resolution: {
        card: "Wait to resolve this until the Intermission (CO Resolution 04)",
        done: [adds("Add the Psionic Auditor and Relic Auditor cards to the Court deck.", ...HALLS_RESOLUTION.F25.done)],
        failed: [
          adds("Add the Psionic Auditor and Relic Auditor cards to the Court deck.", ...HALLS_RESOLUTION.F25.failed),
          {
            says: "Scrap Council Seat.",
            does(g) {
              g.forget("CO02");
              g.agreed = false;
            },
          },
        ],
      },
    },
    2: {
      setup: {
        card: "Councilor - Act II (CO Setup 07)",
        steps: [
          // the card's step 2 comes first here
          { says: "Replace your Council Seat with the High Council Seat.", does: (g, seat) => g.seatCouncilor(seat, "CO08") },
          gains("Gain Council Privilege.", ["CO09"], []),
          law("Add the Institute Policy Regime edict to the booklet and tuck the three Policy Regime cards behind it.", "CO10"),
        ],
      },
      resolution: {
        card: "Wait to resolve this until the Intermission (CO Resolution 14)",
        done: [adds("Add the Whisperers and Supplicants to the Court deck.", ...HALLS_RESOLUTION2.F25.done)],
        failed: [adds("Add the Whisperers and Supplicants to the Court deck.", ...HALLS_RESOLUTION2.F25.failed), { says: "Scrap Council Privilege.", does: (g) => g.forget("CO09") }],
      },
    },
    3: {
      objective: {
        card: "Councilor - Act III objective (CO Objective 17)",
        grand: [
          { says: "No Rival wins Tyrant.", met: (g, seat) => unbeaten(g, seat, "tyrant") },
          {
            says: "The First Regent changed players this Chapter, or you are the only Regent",
            met: (g, seat) => g.turned || (g.regent[seat] && g.regent.filter(Boolean).length === 1),
          },
        ],
      },
      setup: {
        card: "Councilor - Act III (CO Setup 17)",
        steps: [
          { says: "Replace the Imperial Council with the Prime Council.", does: (g) => (g.turned = false) },
          { says: "Replace your High Council Seat with the Prime Council Seat.", does: (g, seat) => g.seatCouncilor(seat, "CO19") },
        ],
      },
    },
  },
  // Radical
  F26: {
    1: {
      setup: {
        card: "Radical - Act I (RA Setup 01)",
        steps: [
          gains("Gain Freedom Fighters.", [], ["RA03"]),
          law("Add Free Cadres to the rules booklet.", "RA02"),
          { says: "Collect your 5 Cadre tokens of the five suits.", does: (g) => (g.cadres = RESOURCES.map(() => ({ at: null, worn: 0, by: null }))) },
          gains("Take Solidarity and tuck your version of Free Cities Revolt under it.", ["RA04"], []),
          {
            says: "Scrap the Free Cities Revolt vox card from the Court deck.",
            does(g) {
              const revolt = g.courtDeck.findIndex((c) => c.id === "CC14");
              if (revolt >= 0) g.scrapped.push(...g.courtDeck.splice(revolt, 1));
              const dealt = g.court.findIndex((c) => c.card.id === "CC14");
              if (dealt >= 0) g.scrapped.push(g.remove(dealt));
            },
          },
        ],
      },
      resolution: {
        card: "Wait to resolve this until the Intermission (RA Resolution 06)",
        done: [
          adds("Add Material Smugglers and Fuel Smugglers to the Court deck.", ...HALLS_RESOLUTION.F26.done),
          // `intermission` asks, before anyone picks a Fate
          {
            says: "Add either Tax Riots or Starport Strikes to the Court deck, and place the other behind the next Resolution card.",
            tasks: {
              reserve: {
                options: () => [
                  { kind: "reserve", card: "RA07" },
                  { kind: "reserve", card: "RA08" },
                ],
                apply: {
                  reserve(g, t, c) {
                    g.stack.pop();
                    g.issue(HALLS_CARDS[c.card]);
                    g.reserved = HALLS_CARDS[c.card === "RA07" ? "RA08" : "RA07"];
                  },
                },
              },
            },
          },
          {
            says: "Repair all damaged Cadres.",
            does(g) {
              for (const c of g.cadres) c.worn = 0;
            },
          },
        ],
        failed: [
          adds("Add Material Smugglers and Fuel Smugglers to the Court deck.", ...HALLS_RESOLUTION.F26.failed),
          { says: "Scrap Tax Riots and Starport Strikes." },
          {
            says: "Destroy all damaged Cadres.",
            does(g) {
              for (const c of g.cadres) if (c.worn >= 2) [c.at, c.worn] = [null, 0];
            },
          },
        ],
      },
    },
    2: {
      setup: {
        card: "Radical - Act II (RA Setup 11)",
        steps: [
          {
            says: "Place the Growing Discontent near the resource supplies.",
            does(g) {
              g.laws.push("RA13");
              g.discontent = [];
            },
          },
          law("Add Guild Revanchism to the rules booklet.", "RA14"),
          gains("Gain Council Sympathizer.", [], ["RA12"]),
        ],
      },
      resolution: {
        card: "Wait to resolve this until the Intermission (RA Resolution 15)",
        done: [
          // the card's step 2 comes first here
          {
            says: "Add the card reserved from Act II—Starport Strikes or Tax Riots—in the Court deck.",
            does(g) {
              if (g.reserved) g.issue(g.reserved);
              g.reserved = null;
            },
          },
          adds("Add Repair Crew and Ace Pilots to the Court deck.", ...HALLS_RESOLUTION2.F26.done),
        ],
        failed: [
          { says: "Scrap the card reserved from Act II—Starport Strikes or Tax Riots.", does: (g) => (g.reserved = null) },
          adds("Add Repair Crew and Ace Pilots to the Court deck.", ...HALLS_RESOLUTION2.F26.failed),
        ],
      },
    },
    3: {
      objective: {
        card: "Radical - Act III objective (RA Setup 18, back)",
        grand: [
          {
            says: "No Rivals win ambitions.",
            met: (g, seat) => AMBITIONS.every((a) => unbeaten(g, seat, a)) && (["edenguard", "blightkin"] as const).every((a) => [undefined, seat].includes(g.victor(a))),
          },
          { says: "Resource supplies are empty equal to or greater than the Chapter number.", met: (g) => RESOURCES.filter((r) => !g.supply[r]).length >= g.chapter },
        ],
      },
      setup: {
        card: "Radical - Act III (RA Setup 18)",
        steps: [
          {
            says: "Add Ambitions of the Free States to the rules booklet.",
            does(g) {
              g.laws.push("RA22");
              g.pledges = AMBITIONS.map(() => []);
              g.neutral ??= { tycoon: 0, tyrant: 0, warlord: 0, keeper: 0, empath: 0 };
            },
          },
          law("Add Call the Congress to the Edicts and tuck Freestate Congress behind it.", "RA19"),
          gains("Gain Reach Congress.", ["RA21"], []),
        ],
      },
    },
  },
  // Socialite
  F27: {
    2: {
      setup: {
        card: "Socialite - Act II (SO Setup 01)",
        steps: [
          gains("Gain Dance Caller.", [], ["SO02"]),
          { says: "Gain Grand Ball.", does: (g) => (g.ball = []) },
          {
            says: "Add the event card into the action card deck.",
            does(g) {
              g.laws.push("SO03");
              g.discard.push(g.cards().findLast((c) => c.event)!);
            },
          },
        ],
      },
      resolution: {
        card: "Wait to resolve this until the Intermission (SO Resolution 05)",
        done: [adds("Add An Invitation, Nectar Dealer, and Highborn to the Court deck.", ...HALLS_RESOLUTION2.F27.done), { says: "Scrap Psionic Auditor and Relic Auditor." }],
        failed: [adds("Add An Invitation, Relic Auditor, and Psionic Auditor to the Court deck.", ...HALLS_RESOLUTION2.F27.failed), { says: "Scrap Nectar Dealer and Highborn." }, { says: "Set aside the Grand Ball." }],
      },
    },
    3: {
      objective: {
        card: "Socialite - Act III objective (SO Objective 11)",
        grand: [
          { says: "You and your Current Partner have 3 or more Spotlight tokens.", met: (g, seat) => !!g.partners && g.spotlights[seat] + g.spotlights[g.partners[0]] >= 3 },
          { says: "You and your Current Partner have 5 or more Spotlight tokens.", met: (g, seat) => !!g.partners && g.spotlights[seat] + g.spotlights[g.partners[0]] >= 5 },
        ],
      },
      setup: {
        card: "Socialite - Act III (SO Setup 11)",
        steps: [
          law("Gain the Dance Partners card.", "SO12"),
          {
            says: "Collect the Spotlight Tokens card and the 6 Spotlight tokens near the Lead action card space on the board.",
            does(g) {
              g.laws.push("SO13");
              g.spotlights = Array(g.n).fill(0);
            },
          },
          // `next` asks which Rivals
          {
            says: ["Collect the two Partner tokens.", 'Give one on the "Current" side to one Rival and one on the "Future" side to a different Rival.'],
            tasks: {
              couple: {
                options(g, t) {
                  const rivals = g.order().filter((s) => s !== t.seat);
                  return rivals.flatMap((current) => rivals.filter((s) => s !== current).map((future): Choice => ({ kind: "couple", current, future })));
                },
                apply: {
                  couple(g, t, c) {
                    g.stack.pop();
                    g.partners = [c.current, c.future];
                    g.log?.(`${t.seat} takes ${c.current} as Current Partner and ${c.future} as Future Partner`);
                  },
                },
              },
            },
          },
        ],
      },
    },
  },
  // Boss
  F28: {
    2: {
      setup: { card: "Boss - Act II (F2 Setup 01)", steps: [law("Add the Clashes card to the rules booklet.", "BO03"), gains("Take Mob Captain.", [], ["BO02"])] },
      resolution: {
        card: "Wait to resolve this until the Intermission (F2 Resolution 04)",
        done: [adds(["Add Violent Rhetoric to the Court deck.", "Add Underworld Goons, Mercenary Outfit, and Data Eater to the Court deck."], ...HALLS_RESOLUTION2.F28.done)],
        failed: [adds("Add Underworld Goons, Mercenary Outfit, and Data Eater to the Court deck.", ...HALLS_RESOLUTION2.F28.failed), { says: "Scrap Violent Rhetoric." }],
      },
    },
    3: {
      objective: {
        card: "Boss - Act III objective (F2 Objective 09)",
        grand: [
          { says: "You have more agents as Trophies than each Rival.", met: (g, seat) => most(g, seat, (s) => g.players[s].trophies.reduce((x, t) => x + t[AGENT], 0)) },
          { says: "You have more Weapon icons than each Rival.", met: (g, seat) => most(g, seat, (s) => g.weapons(g.players[s])) },
        ],
      },
      setup: { card: "Boss - Act III (F2 Setup 09)", steps: [law("Add the Mighty Do What They Will near the Tyrant ambition.", "BO10")] },
    },
  },
  // Spymaster
  F29: {
    2: {
      setup: { card: "Spymaster - Act II (SP Setup 01)", steps: [law("Add the Spies card to the rules booklet.", "SP03"), gains("Gain Comms Jamming.", ["SP02"], [])] },
      resolution: {
        card: "Wait to resolve this until the Intermission (SP Resolution 04)",
        done: [
          // the card's step 2 comes first here
          { says: "Steal all cards that you have spies on.", does: (g, seat) => g.heist(seat) },
          adds("Add the Whisperers, Finder, and 2 Secret Wars cards to the Court deck.", ...HALLS_RESOLUTION2.F29.done),
        ],
        failed: [adds("Add Whisperers and Finder to the Court deck.", ...HALLS_RESOLUTION2.F29.failed), { says: "Scrap the 2 Secret War." }],
      },
      objective: {
        card: "Spymaster - Act II objective (SP Objective 01)",
        won: { says: "Each time you win an ambition, advance [objective] 1 for each Loyal Spy.", advance: (g, seat) => g.moles(seat) },
        ends: [
          {
            says: "At the end of a chapter, advance [objective] 2 for each different suit of Guild card you have that no Rivals have.",
            advance(g, seat) {
              const suits = (q: Player) => new Set(q.guild.flatMap((c) => c.suit ?? []));
              const theirs = g.players.filter((q) => q.seat !== seat).map(suits);
              return 2 * [...suits(g.players[seat])].filter((r) => !theirs.some((x) => x.has(r))).length;
            },
          },
        ],
      },
    },
    3: {
      objective: {
        card: "Spymaster - Act III objective (SP Objective 09 on the back sheet, SP Objective 10 on the front sheet)",
        grand: [
          { says: "No Rival won the Tyrant ambition.", met: (g, seat) => unbeaten(g, seat, "tyrant") },
          { says: "You have more suits of Guild cards than each Rival.", met: (g, seat) => most(g, seat, (s) => suits(g, s)) },
        ],
      },
      setup: { card: "Spymaster - Act III (SP Setup 09)", steps: [gains("Gain Info Dealer.", [], ["SP11"])] },
    },
  },
  // Machine
  F30: {
    3: {
      setup: {
        card: "MACHINE - Act III (MA Setup 01)",
        steps: [
          gains("Take Machine Age and Machine Laws.", ["MA02", "MA03"], []),
          { says: "Place the 6 Machine Action cards in a stack to the side of the Machine Age card.", does: (g) => (g.mind = []) },
          { says: "Take the 3 Machine Ambition tokens." },
        ],
      },
    },
  },
  // Herald
  F31: {
    3: {
      setup: {
        card: "Herald - Act III (HE Setup 01)",
        steps: [
          {
            says: "Take the Herald's Duty card and tuck the Builder, Explorer, Monarch, Warrior, Priest, and Ancestor cards under it.",
            does(g, seat) {
              g.grant(seat, "HE07");
              g.duty = Object.keys(HERALDS).map((id) => HALLS_CARDS[id]);
              g.issued += g.duty.length;
            },
          },
          { says: "Add the five Herald edicts to the rules booklet.", does: (g) => (g.crier = [...HERALD_EDICTS]) },
          // `next` asks, and each cleanup after it
          {
            says: "Choose one to put on top, and tuck the others under it.",
            tasks: {
              proclaim: {
                options: (g) => g.crier.map((edict): Choice => ({ kind: "proclaim", edict })),
                apply: {
                  proclaim(g, t, c) {
                    g.stack.pop();
                    g.log?.(`${t.seat} proclaims ${c.edict}`);
                    g.crier = g.crier.filter((id) => id !== c.edict);
                    g.laws.push(c.edict);
                  },
                },
              },
            },
          },
        ],
      },
    },
  },
};
