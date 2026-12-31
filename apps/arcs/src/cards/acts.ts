// Each Fate's setup and Resolution cards, a numbered step at a time.
import { shuffle } from "kit/rng.ts";
import type { Campaign } from "../campaign.ts";
import { AMBITIONS, type Ambition, FAITHFUL } from "../cards.ts";
import { DEFENSE, FAITH, FATE_CARDS, LIAISONS, RESOLUTION, RESOLUTION2, TRACTOR, UNSTABLE } from "../fates.ts";
import { HALLS_CARDS, HALLS_RESOLUTION } from "../halls.ts";
import { RESOURCES, SYSTEMS } from "../map.ts";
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
/** Adds a Resolution's cards to the Court deck. */
const adds = (says: string, fate: string, which: "done" | "failed"): Step => ({ says, does: (g) => g.issue(...(RESOLUTION[fate] ?? HALLS_RESOLUTION[fate])[which]) });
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
          adds("Add Council Intrigue (05), Tax Collectors (06), and Hunter Squads (07) to the Court deck.", "F1", "done"),
          { says: "Add Imperial Protectors (08) to the rules booklet.", does: (g) => g.laws.push("F108") },
          { says: "Scrap Empire Falls (09) and 2 Lesser Regents (10–11)." },
        ],
        failed: [
          { says: "Scrap Council Intrigue (05), Tax Collectors (06), Hunter Squads (07), and Imperial Protectors (08)." },
          adds("Add Empire Falls (09) and 2 Lesser Regents (10–11) to the Court deck.", "F1", "failed"),
          { says: "Add your Dealmakers (03) to the Court deck.", does: (g, seat) => g.reclaim(seat, "F103") },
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
          adds("Add the 3 Political Intrigue cards (05–07) to the Court deck.", "F2", "done"),
          { says: "Place the 2 Construction Union (08–09) and 2 Admin Union cards (10–11) behind the Founder's next Resolution card (23)." },
        ],
        failed: [{ says: "Scrap the Book of Liberation (04) and 3 Political Intrigue cards (05–07)." }, adds("Add the 2 Construction Union (08–09) and 2 Admin Union cards (10–11) to the Court deck.", "F2", "failed")],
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
          adds("Add the Elder Broker (04), Relic Fence (05), and Prison Wardens (06) to the Court deck.", "F3", "done"),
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
        failed: [{ says: "Scrap the Elder Broker (04), Relic Fence (05), and Prison Wardens (06)." }, adds("Add the 5 Cartel cards (07–11) to the Court deck.", "F3", "failed")],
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
          adds("Add Guild Struggle (11) to the Court deck.", "F4", "failed"),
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
          adds("Add the 5 Loyal cards (05–09) to the Court deck.", "F6", "done"),
          { says: "Gain Galactic Bards (10).", does: (g, seat) => g.hire(seat, RESOLUTION.F6.failed[0]) },
          { says: "Scrap the Spacing Union (11), Arms Union (12), and 2 Outrage Spreads (13–14)." },
        ],
        failed: [
          { says: "Scrap the 5 Loyal cards (05–09)." },
          adds("Add Galactic Bards (10), Spacing Union (11), Arms Union (12), and 2 Outrage Spreads (13–14) to the Court deck.", "F6", "failed"),
          { says: "Scrap your Partisan Seizing card (03) and clear all your Outrage.", does: (g, seat) => g.forsake(seat) },
        ],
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
          { says: "Add the Use Imperial Foundries edict (03) to the rules booklet.", does: (g) => g.laws.push("F703") },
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
            { says: "Add the Requisition Ships edict (03) to the rules booklet.", does: (g) => g.laws.push("F703") },
          ],
        },
      },
      resolution: {
        card: "Admiral Act I Resolution (F704)",
        done: [gains("Gain Honor Guard (05).", [], ["F705"]), adds("Add the 2 Rogue Admirals (06–07) and 2 Court Enforcers (08–09) to the Court deck.", "F7", "done"), { says: "Scrap the 2 Imperial Defectors (10–11)." }],
        failed: [
          { says: "Scrap the Use Imperial Foundries edict (03) from the rules booklet.", does: (g) => (g.laws = g.laws.filter((x) => x !== "F703")) },
          { says: "Scrap Honor Guard (05) and the 2 Rogue Admirals (06–07)." },
          adds("Add the 2 Court Enforcers (08–09) and 2 Imperial Defectors (10–11) to the Court deck.", "F7", "failed"),
        ],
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
          adds("Add Plot to Kidnap (17) to the Court deck.", "F8", "done"),
          { says: "Scrap your Spreading the Faith (03), The Prodigal One (18), and Secret Order (19).", does: (g) => g.forget("F803") },
          STACK,
        ],
        failed: [
          { says: "Scrap your Spreading the Faith (03), The Young Light (16), and Plot to Kidnap (17).", does: (g) => g.forget("F803") },
          adds("Add The Prodigal One (18) and Secret Order (19) to the Court deck.", "F8", "failed"),
          STACK,
        ],
      },
    },
    2: {
      objective: {
        card: "Believer Act II Objective (F820B)",
        won: { says: "Each time you win an ambition that has an Ideal marker, advance `symbol:clock`1 for each Power you gain from it.", advance: (g, seat, a, power) => (g.ideals[AMBITIONS.indexOf(a)] ? power : 0) },
      },
    },
  },
  // Pathfinder
  F9: {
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
  // Pirate
  F12: {
    2: {
      setup: {
        card: "Pirate Act II Setup (F1201A)",
        steps: [
          // `next` asks where it goes
          { says: "You gain a Flagship—take a Flagship board and set it up as described on the board back." },
          {
            says: "Place 1 fresh starport each on your Tractor Beam and Defense Array Upgrades.",
            aboard: true,
            does(g, seat) {
              const f = g.flagship[seat]!;
              f.upgrades[TRACTOR] = { kind: "starport", damaged: false };
              f.upgrades[DEFENSE] = { kind: "starport", damaged: false };
              g.players[seat].starports -= 2;
            },
          },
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
          { says: "Add the Bunkers (04) and Captive Release cards (05) to the rules booklet.", does: (g) => g.laws.push("F1804", "F1805") },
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
        done: [adds("Add the Psionic Auditor and Relic Auditor cards to the Court deck.", "F25", "done")],
        failed: [
          adds("Add the Psionic Auditor and Relic Auditor cards to the Court deck.", "F25", "failed"),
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
  },
  // Radical
  F26: {
    1: {
      setup: {
        card: "Radical - Act I (RA Setup 01)",
        steps: [
          gains("Gain Freedom Fighters.", [], ["RA03"]),
          { says: "Add Free Cadres to the rules booklet.", does: (g) => g.laws.push("RA02") },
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
          adds("Add Material Smugglers and Fuel Smugglers to the Court deck.", "F26", "done"),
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
          adds("Add Material Smugglers and Fuel Smugglers to the Court deck.", "F26", "failed"),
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
  },
  // Spymaster
  F29: {
    2: {
      objective: {
        card: "Spymaster - Act II objective (SP Objective 01)",
        won: { says: "Each time you win an ambition, advance [objective] 1 for each Loyal Spy.", advance: (g, seat) => g.moles(seat) },
      },
    },
  },
};
