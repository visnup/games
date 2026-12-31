// Each Fate's setup and Resolution cards, a numbered step at a time.
import { shuffle } from "kit/rng.ts";
import type { Campaign } from "../campaign.ts";
import type { Court } from "../court.ts";
import { AMBITIONS, type Ambition, FAITHFUL } from "../cards.ts";
import { DEFENSE, FAITH, FATE_CARDS, HULL, LIAISONS, RESOLUTION, RESOLUTION2, SLIPSTREAM, TRACTOR, UNSTABLE } from "../fates.ts";
import { HALLS_CARDS, HALLS_RESOLUTION, HALLS_RESOLUTION2 } from "../halls.ts";
import { RESOURCES, SYSTEMS, TYPE } from "../map.ts";
import { box } from "./rule.ts";

/** A step of a Fate's card, for the Fate's player `seat`. A step with no `does` has nothing to do here, like scrapping cards that never entered the game. */
export type Step = {
  says: string | string[];
  /** It waits until the player has placed the Flagship that the card's first step gives them. */
  aboard?: true;
  does?(g: Campaign, seat: number): unknown;
};
/** A card of a Fate: its heading in `rules/corpus.md`, and its steps in the order the engine takes them. */
type Card = { card: string; steps: Step[] };
/** What an objective card says about winning ambition `a` for `power` Power: how far its player advances. */
type Won = { says: string | string[]; advance(g: Campaign, seat: number, a: Ambition, power: number): number };
/** One Act of a Fate. */
export type Stage = {
  /** The setup card, and Campaign Kit One's where it replaces the card. */
  setup?: Card & { kit?: Card };
  /** The objective card, and Campaign Kit One's where it replaces the card. */
  objective?: { card: string; won?: Won; kit?: { card: string; won?: Won } };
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
const WITNESSES: Step = { says: "Scrap your Witnesses card (02).", does: (g) => g.forget("F1402") };
const SENIOR: Step = { says: "Replace your Imperial Regent title with a Senior Regent title.", does: (g, seat) => (g.senior[seat] = true) };
const BEACON: Step = { says: "Scrap your Golem Beacon (02).", does: (g) => g.forget("F502") };
const STACK: Step = {
  says: "Add all Faithful action cards left in their stack to the Court deck.",
  does(g) {
    g.issue(...g.faith.map(FAITH));
    g.faith = [];
  },
};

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
        kit: { card: "Steward - Act I objective (F1 Objective 01)" },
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
  },
  // Founder
  F2: {
    1: {
      setup: { card: "Founder Act I Setup (F201A)", steps: [gains("Gain Parade Fleets (02).", [], ["F202"])] },
      objective: { card: "Founder Act I Objective (F201B)", won: { says: "While you're an Outlaw, advance `symbol:clock`3 for each ambition you win.", advance: (g, seat) => (g.regent[seat] ? 0 : 3) } },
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
      setup: { card: "Admiral Act II Setup (F712A)", steps: [adds("Shuffle Command Chaos (13) into the Court deck.", ...fate("F713"))] },
      resolution: {
        card: "Admiral Act II Resolution (F714)",
        done: [{ says: "Scrap the 2 Imperial Defectors (15–16)." }, adds("Add the 2 Mass Uprisings (17–18) to the Court deck.", ...RESOLUTION2.F7.done)],
        failed: [adds("Add the 2 Imperial Defectors (15–16) to the Court deck.", ...RESOLUTION2.F7.failed), { says: "Scrap the 2 Mass Uprisings (17–18)." }],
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
  },
  // Pirate
  F12: {
    2: {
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
  },
  // Pacifist
  F14: {
    2: {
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
  },
  // Peacekeeper
  F15: {
    2: {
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
  },
  // Warden
  F16: {
    2: {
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
          // `next` asks
          { says: "If you have a Flagship, you may Resettle—as described on the back of the Flagship board." },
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
  // Gate Wraith
  F22: {
    3: {
      objective: {
        card: "Gate Wraith Act III Objective (F2201B)",
        won: { says: "Each time you win an ambition, advance `symbol:clock`1 for each Passage token on the map.", advance: (g) => g.passages.length },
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
          // the "reserve" task asked which, before the Intermission
          { says: "Add either Tax Riots or Starport Strikes to the Court deck, and place the other behind the next Resolution card." },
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
      },
    },
  },
};
