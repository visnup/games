import assert from "node:assert/strict";
import { test } from "node:test";
import { ARSENAL, Campaign, LEAGUE, TWISTED, VAULT } from "./campaign.ts";
import { declarable } from "./cards.ts";
import { describe } from "./describe.ts";
import { CAMPAIGN_CARDS, FATE_CARDS, LIAISONS } from "./fates.ts";
import { type Choice, face, mulberry32, type Of, SHIP } from "./game.ts";
import { RESOURCES, SYSTEMS, TYPE } from "./map.ts";
import { campaignCensus as census, court, turn } from "./test.ts";

// The bugs a comparison with open-arcs found on 2026-12-28. Farseers' is in `cards/BC17.test.ts`.

/** A 3-player campaign with these Fates, past setup, in seat 0's turn with 3 pips. */
function start(...fates: string[]) {
  const g = new Campaign({ players: 3, rng: mulberry32(7), first: 0, fates: [...fates, "F2", "F3", "F6"].slice(0, 3) });
  for (let d = g.decision()!; g.stack.at(-1)!.t !== "lead"; d = g.decision()!) g.apply(d.options[0]);
  g.stack = [{ t: "act", seat: 0 }];
  turn(g, 0, "administration");
  return g;
}
/** `start()`, with these Fates set by hand in Act `era`. */
function act(era: number, ...fates: string[]) {
  const g = start();
  g.era = era;
  fates.forEach((f, i) => (g.fate[i] = f));
  return g;
}
/** Returns every ship on the map, and every player's resources, to their supplies. */
function clear(g: Campaign) {
  for (let s = 0; s < g.fresh.length; s++)
    for (let o = 0; o <= g.B; o++) {
      g.restore(o, SHIP, g.ships(s, o));
      g.fresh[s][o] = g.damaged[s][o] = 0;
    }
  for (const p of g.players)
    p.slots = p.slots.map((r) => {
      if (r) g.supply[r]++;
      return null;
    });
}
/** Moves `n` of `owner`'s ships from their supply to `s`. */
function ship(g: Campaign, s: number, owner: number, n = 1, row = g.fresh) {
  g.restore(owner, SHIP, -n);
  row[s][owner] += n;
}
/** Gives `seat` these resources from the supply, in their first slots. */
function hold(g: Campaign, seat: number, ...rs: (typeof RESOURCES)[number][]) {
  rs.forEach((r, i) => {
    g.supply[r]--;
    g.players[seat].slots[i] = r;
  });
}
/** A Flagship for `seat`, where they have a building. */
function embark(g: Campaign, seat: number) {
  const home = g.buildings.findIndex((bs) => bs.some((b) => b?.owner === seat));
  g.stack.push({ t: "flagship", seat });
  g.apply({ kind: "flagship", system: home });
  g.stack = [{ t: "act", seat: 0 }];
  return [g.flagship[seat]!, home] as const;
}
const city = (damaged = false) => ({ kind: "city" as const, damaged });
const port = (damaged = false) => ({ kind: "starport" as const, damaged });
const of = <K extends Choice["kind"]>(options: Choice[] | null | undefined, kind: K) => (options ?? []).filter((c): c is Of<K> => c.kind === kind);
const fight = (g: Campaign, attacker: number, defender: number, system: number) => (g.battle = { attacker, defender, system, roll: face(""), razed: [], fresh: true, assaults: 0, assault: null });

test("F802 Faithful Disciples' extra pip doesn't pay a Liaison again", () => {
  // F802 FAQ: "You can only trigger such effects from the action gained from the Copy itself."
  const g = start("F8");
  g.players[0].guild = [FATE_CARDS.F802, LIAISONS.find((c) => c.suit === "psionic")!];
  turn(g, 0, "administration", 2);
  g.turn!.mode = "copy";
  const influence = () => g.act(0, of(g.actions(0, ["influence"]), "influence")[0], true);
  influence();
  assert.equal(g.stack.at(-1)!.t, "liaison");
  g.apply({ kind: "gain", resource: "psionic" });
  g.stack = [{ t: "act", seat: 0 }];
  influence();
  assert.ok(!g.stack.some((t) => t.t === "liaison"));
});
test("F802 Faithful Disciples' extra pip doesn't pay a Liaison the Copy's pip didn't", () => {
  // Same FAQ. Josh Yearsley, LederCards/cards#118: "only the card's pip should trigger the ability"
  const pays = (declared: "before" | "after") => {
    const g = start("F8");
    g.players[0].guild = [FATE_CARDS.F802, LIAISONS.find((c) => c.suit === "psionic")!];
    turn(g, 0, "administration", 1);
    g.turn!.mode = "copy";
    g.stack = [{ t: "act", seat: 0 }];
    // declared before the Copy's pip is spent, the extra pip can go first
    if (declared === "before") g.turn!.pips++;
    g.apply(g.actions(0, ["repair", "tax"]).find((c) => c.kind === "tax" || c.kind === "repair")!);
    if (declared === "after") g.turn!.pips++;
    g.stack = [{ t: "act", seat: 0 }];
    g.apply(of(g.actions(0, ["influence"]), "influence")[0]);
    return g.stack.some((t) => t.t === "liaison");
  };
  assert.deepEqual([pays("before"), pays("after")], [true, false]);
});

// Rules FAQ on 6: "c. Advance objectives that happen at the end of a chapter. d. Resolve effects that happen after scoring. ... 2. Clean Up"
test("Chapter end: an objective advances before a Rival's Cartel takes what it counts", () => {
  const g = act(3, "F17");
  g.thirdSetup(0);
  clear(g);
  hold(g, 0, "relic");
  g.players[0].outrage = ["relic"];
  g.hire(1, CAMPAIGN_CARDS.get("F311")!);
  g.stack = [];
  const before = g.objective[0];
  g.endChapter();
  // Spread Dread: 1 for each Outraged type the Overlord holds
  assert.deepEqual([before - g.objective[0], g.players[0].slots.includes("relic")], [1, false]);
});
test("Chapter end: the Pacifist's Trophies and Captives still count against them when their ambitions score", () => {
  const g = act(2, "F14");
  [g.objective[0], g.stack] = [20, []];
  g.players[0].captives[1] = 1;
  g.players[1].agents--;
  g.players[0].trophies[1][SHIP] = 1;
  g.players[1].ships--;
  [g.markers[0].box, g.markers[1].box] = ["tyrant", "warlord"];
  g.endChapter();
  assert.deepEqual([g.objective[0], g.jails(0), g.taken(0).length], [20, false, 0]);
});

test("F1102, F1702 Sycophants: each card works once a turn", () => {
  // "you may place 2 fresh ships at a planet of the Outrage type once per turn"
  const g = act(3);
  clear(g);
  g.players[0].guild = [FATE_CARDS.F1102, FATE_CARDS.F1702];
  g.players[1].guild = [{ ...FATE_CARDS.F1102, print: "F1702" }];
  const fuel = TYPE.indexOf("fuel");
  const placed = (seat: number) => {
    const had = g.players[seat].ships;
    g.stack = [{ t: "act", seat: 0 }];
    g.outrage(seat, "fuel", null);
    while (g.stack.at(-1)!.t === "sycophants") {
      if (!g.options(g.stack.at(-1)!)) g.stack.pop();
      else g.apply({ kind: "fawn", system: fuel });
    }
    return had - g.players[seat].ships;
  };
  assert.deepEqual([placed(0), placed(0)], [4, 0]);
  const h = act(3);
  clear(h);
  h.players[0].guild = [FATE_CARDS.F1102];
  h.players[1].guild = [FATE_CARDS.F1702];
  h.stack = [];
  for (const seat of [0, 1]) {
    h.outrage(seat, "fuel", null);
    assert.equal(h.stack.at(-1)!.t, "sycophants");
    h.apply({ kind: "fawn", system: fuel });
  }
  assert.deepEqual([h.players[0].ships, h.players[1].ships], [13, 13]);
});
test("F1904 and BC24 Relic Fence: each card works once a turn", () => {
  const g = act(3);
  clear(g);
  hold(g, 0, "fuel", "fuel", "fuel");
  g.players[0].guild = [FATE_CARDS.F1904, court("BC24")];
  g.turn!.prelude = true;
  const fences = () => of(g.preludes(0), "prelude").filter((c) => c.card === "BC24" && !c.empty);
  assert.equal(new Set(fences().map((c) => c.slot)).size, fences().length);
  for (const left of [true, true, false]) {
    assert.equal(fences().length > 0, left);
    if (!left) break;
    g.stack = [{ t: "act", seat: 0 }];
    g.prelude(0, fences()[0]);
    g.stack = [{ t: "act", seat: 0 }];
  }
});

test("F309 Weapon Cartel: its Weapons count toward Warlord only with War Profiteering", () => {
  // F320: "The Warlord ambition now counts the total of Trophies and Weapons icons from resources and cards."
  const g = act(2);
  clear(g);
  const p = g.players[0];
  p.guild = [CAMPAIGN_CARDS.get("F309")!];
  assert.equal(g.count("warlord", p.seat), 0);
  g.laws.push("F320");
  // the 5 it holds and the card's own icon
  assert.equal(g.count("warlord", p.seat), 6);
});

test("F317 Weapon Monopoly: its Weapons count toward Warlord once, with War Profiteering or without", () => {
  // F317: "Add Weapons on here to Warlord." F320: "the total of Trophies and Weapons icons from resources and cards"
  const g = act(2);
  clear(g);
  g.monopolies = RESOURCES.map((r) => (r === "weapon" ? 0 : null));
  assert.equal(g.count("warlord", 0), 5);
  g.laws.push("F320");
  assert.equal(g.count("warlord", 0), 5);
  // Weapons aren't Trophies, which the Elder (LEAD01) asks about
  assert.equal(g.trophied(g.players[0]), 0);
});

test("an event card declares nothing", () => {
  assert.deepEqual(declarable({ suit: "administration", number: -1, pips: 0, event: true }), []);
});

test("F1508 Ceasefires: a Weapon spent in a Prelude returns to the supply when the Prelude ends", () => {
  // 8.1.2: "Resources spent in Prelude return to the supply at the end of your Prelude, so you cannot regain them until then."
  for (const slots of [["weapon"], ["weapon", null, null, null, "weapon"]] as const) {
    const g = act(3);
    clear(g);
    g.regent.fill(false);
    g.players[0].slots = [...slots, ...Array(6 - slots.length).fill(null)];
    g.supply.weapon = 0;
    g.peace[1] = true;
    turn(g, 0);
    g.turn!.prelude = true;
    g.ceasefire(0, 5, [1]);
    while (g.stack.at(-1)!.t === "extort") g.apply(g.options(g.stack.at(-1)!)![0]);
    assert.deepEqual([g.supply.weapon, g.turn!.spent], [0, ["weapon"]]);
    g.endPrelude();
    assert.equal(g.supply.weapon, 1);
  }
});

test("the Empire's Laws are records that a card can ignore", () => {
  const g = act(2);
  clear(g);
  g.regent = g.regent.map((_, seat) => seat < 2);
  ship(g, 5, g.E);
  ship(g, 5, 0);
  ship(g, 5, 1);
  g.buildings[9] = g.buildings[9].map(() => null);
  ship(g, 9, g.E);
  // 14.3.1: "Regents cannot harm Imperial ships", or "Rival Regents in systems with Imperial ships"
  assert.deepEqual([g.spares(0, g.E, 5), g.spares(0, 1, 5), g.spares(0, 1, 6), g.spares(0, 2, 5), g.spares(2, 0, 5)], [true, true, false, false, false]);
  // 14.1.2: "In systems with Loyal pieces". 14.2.1: "1 Imperial ship for each Loyal ship"
  assert.deepEqual([g.commands(0, 5), g.commands(0, 9), g.convoy(0, 2)], [true, false, 2]);
  // F702: "You ignore the Empire's Presence and Movement Laws." F706 adds the Truce Law
  g.players[0].guild = [CAMPAIGN_CARDS.get("F702")!];
  assert.deepEqual([g.commands(0, 9), g.convoy(0, 2), g.spares(0, 1, 5)], [true, Infinity, true]);
  g.players[0].guild = [CAMPAIGN_CARDS.get("F706")!];
  assert.deepEqual([g.commands(0, 9), g.convoy(0, 2), g.spares(0, 1, 5), g.spares(0, g.E, 5)], [true, Infinity, false, false]);
});

test("BC19 Loyal Empaths and BC15 Loyal Marines pay for Blight Society, Anger and Ceasefires with any resource", () => {
  // BC19: "You may spend any resources as Psionic." BC15 says it of Weapons
  const g = act(3);
  clear(g);
  hold(g, 0, "fuel", "fuel");
  const p = g.players[0];
  p.guild = [court("BC19")];
  g.issued++;
  p.lore = ["F2102"];
  assert.deepEqual(g.options({ t: "society", seat: 0 }), [{ kind: "stop" }, { kind: "society", slot: 1 }, { kind: "society", slot: 0 }]);
  p.slots[1] = "relic";
  assert.deepEqual(
    [0, 1].map((slot) => describe(g, 0, { kind: "society", slot })),
    ["Spend fuel to spare my ships", "Spend relic to spare my ships"],
  );
  p.slots[1] = "fuel";
  p.lore = ["F1304"];
  assert.deepEqual(
    of(g.options({ t: "anger", seat: 0, rolled: 0 }), "angered").map((c) => c.cluster),
    [0, 1, 2, 4, 5],
  );
  const fuel = g.supply.fuel;
  g.stack = [{ t: "anger", seat: 0, rolled: 0 }];
  g.apply({ kind: "angered", cluster: 1 });
  while (g.stack.at(-1)!.t === "extort") g.apply(g.options(g.stack.at(-1)!)![0]);
  assert.equal(g.supply.fuel, fuel + 1);
  census(g);
  p.lore = [];
  p.guild = [court("BC15")];
  g.regent.fill(false);
  ship(g, 5, 0, 2);
  ship(g, 5, 1);
  g.peace[1] = true;
  g.stack = [{ t: "act", seat: 0 }];
  assert.ok(of(g.actions(0, ["battle"]), "battle").some((c) => c.system === 5));
});

test("Scrapping a ship asks which, fresh or damaged, where there are both", () => {
  // the Hegemon's and the Blight Speaker's setup, and Seek the Portal's Crisis (F909)
  const g = start();
  clear(g);
  ship(g, 5, 0);
  ship(g, 5, 0, 1, g.damaged);
  ship(g, 6, 0);
  g.stack = [{ t: "scrapShip", seat: 0 }];
  const options = of(g.options(g.stack[0]), "scrapShip");
  assert.deepEqual(options, [
    { kind: "scrapShip", system: 5, damaged: true },
    { kind: "scrapShip", system: 5, damaged: false },
    { kind: "scrapShip", system: 6 },
  ]);
  assert.equal(new Set(options.map((c) => describe(g, 0, c))).size, 3);
  g.apply(options[1]);
  assert.deepEqual([g.fresh[5][0], g.damaged[5][0]], [0, 1]);
  census(g);
});
test("F909 Seek the Portal's Crisis scraps a fresh ship or a damaged one", () => {
  const g = start();
  clear(g);
  ship(g, 5, 0);
  ship(g, 5, 0, 1, g.damaged);
  g.stack = [];
  g.court[0].card = FATE_CARDS.F909;
  g.crisis(FATE_CARDS.F909);
  const task = g.stack.find((t) => t.t === "scrapShip" && t.seat === 0)!;
  assert.deepEqual(
    of(g.options(task), "scrapShip").map((c) => c.damaged),
    [true, false],
  );
});

test("L07 Repair Drones: the attacker's Flagship board, or a ship", () => {
  // "After you battle as the attacker, repair 1 Loyal attacking ship." 20.3.2: "When you repair your Flagship, repair an Upgrade or Armor."
  const g = act(2, "F9");
  const [f, home] = embark(g, 0);
  f.upgrades[5] = port(true);
  g.players[0].starports--;
  fight(g, 0, 1, home);
  g.stack = [{ t: "act", seat: 0 }, { t: "drones" }];
  g.decision();
  assert.deepEqual([f.upgrades[5], g.stack.length], [port(), 1]);
  f.upgrades[5]!.damaged = true;
  ship(g, home, 0, 1, g.damaged);
  g.stack = [{ t: "act", seat: 0 }, { t: "drones" }];
  const d = g.decision()!;
  assert.deepEqual(d, {
    seat: 0,
    options: [
      { kind: "salve", owner: 0, system: home },
      { kind: "refit", slot: 5, armor: false },
    ],
  });
  g.apply(d.options[0]);
  assert.deepEqual([g.damaged[home][0], f.upgrades[5]!.damaged, g.stack.length], [0, true, 1]);
});

test("F1004 Song of the Banner: Slipstream Drive and Imperial Officers' ships move between planets with Banners", () => {
  // "You may move between planets with Banners as if they were adjacent."
  const g = act(2, "F10");
  g.grant(0, "F1004");
  const [f, home] = embark(g, 0);
  f.upgrades[1] = port();
  f.upgrades[2] = port();
  f.upgrades[3] = port();
  f.upgrades[4] = port();
  const far = TYPE.findIndex((r, s) => r && s !== home && !g.adj[home].includes(s));
  g.banners = [home, far];
  g.turn!.prelude = true;
  assert.ok(of(g.preludes(0), "slipstream").some((c) => c.to === far));
  assert.ok(!g.adj[home].includes(far));
  g.hire(0, FATE_CARDS.F702);
  g.regent[0] = true;
  ship(g, home, g.E, 2);
  g.stack = [{ t: "act", seat: 0 }];
  assert.ok(of(g.actions(0, ["move"]), "move").some((c) => c.from === home && c.to === far && !c.fresh && !c.damaged && c.imperial));
});

test("F506 Protector: every Flagship, 1 Upgrade or Armor on each, along with any ships", () => {
  // "Repair any ships of your choice. (Also 1 Upgrade or Armor with a Flagship.)"
  const g = act(2, "F5", "F9");
  const [[a], [b]] = [embark(g, 0), embark(g, 1)];
  a.upgrades[5] = city(true);
  a.upgrades[4] = city(true);
  b.upgrades[5] = city(true);
  g.damaged = g.damaged.map((r) => r.map(() => 0));
  ship(g, 1, 0, 1, g.damaged);
  g.golems[0] = { kind: 1, awake: true, system: null, seat: 0, slot: null };
  g.stack = [
    { t: "act", seat: 0 },
    { t: "golemAct", seat: 0, golem: 0 },
  ];
  const options = () => g.options(g.stack.at(-1)!);
  assert.deepEqual(of(options(), "refit"), [
    { kind: "refit", slot: 4, armor: false },
    { kind: "refit", slot: 5, armor: false },
    { kind: "refit", slot: 5, armor: false, owner: 1 },
  ]);
  assert.equal(new Set(of(options(), "refit").map((c) => describe(g, 0, c))).size, 3);
  g.apply({ kind: "refit", slot: 5, armor: false });
  assert.deepEqual(of(options(), "refit"), [{ kind: "refit", slot: 5, armor: false, owner: 1 }]);
  g.apply({ kind: "refit", slot: 5, armor: false, owner: 1 });
  g.apply({ kind: "salve", owner: 0, system: 1 });
  assert.deepEqual([a.upgrades[5]!.damaged, a.upgrades[4]!.damaged, b.upgrades[5]!.damaged, g.damaged[1][0]], [false, true, false, 0]);
});

test("20.3.1 The Pathfinder's free Upgrade is damaged where someone else controls", () => {
  // rules FAQ: "Do I build Upgrades and Armor damaged if someone else controls my Flagship's system? Yes!"
  for (const rivals of [0, 4]) {
    const g = act(2, "F9");
    clear(g);
    g.flagship[0] = { system: 5, upgrades: Array(6).fill(null), armor: Array(6).fill(null) };
    g.fresh[5][0] = 1;
    if (rivals) ship(g, 5, 1, rivals);
    g.stack = [{ t: "outfit", seat: 0 }];
    g.apply(of(g.decision()!.options, "outfit")[0]);
    assert.equal(g.flagship[0].upgrades.find(Boolean)!.damaged, rivals > 0);
  }
});

test("F1104 Break World advances only the Planet Breaker's objective", () => {
  // the lore can change hands with Knowledge Set Free (F514)
  const hit = (fate: string) => {
    const g = act(2, fate);
    [g.objective[0], g.hammer, g.stack] = [20, TYPE.indexOf("fuel"), []];
    g.shatter(0);
    return 20 - g.objective[0];
  };
  assert.deepEqual([hit("F1"), hit("F11")], [0, 6]);
});

test("F115 Navy Reprisal: a Regent can't hit Imperial ships, and its Crisis gives nobody Trophies", () => {
  // 14.3.1: "Regents cannot harm Imperial ships except for hits they take as attacking ships in battle"
  const g = act(3);
  clear(g);
  g.peace = [];
  ship(g, 5, g.E);
  const task = { t: "reprisal", seat: 0, card: FATE_CARDS.F115 } as const;
  const imperial = () => of(g.options(task), "reprisal").some((c) => c.imperial);
  [g.regent, g.first] = [[true, false, false], 0];
  assert.equal(imperial(), false);
  g.regent[0] = false;
  assert.equal(imperial(), true);
  // 14.4.1.1 gives the First Regent Trophies "if the Empire is defending". Nobody defends here
  g.regent[0] = true;
  ship(g, 5, 1, 1, g.damaged);
  const had = g.players[1].ships;
  g.reprisal(0, SYSTEMS);
  assert.deepEqual([g.taken(0).length, g.players[1].ships], [0, had + 1]);
  census(g);
});

test("F2205 Placing a Passage takes a gate's Pilgrims, Banners and Bunkers to the Twisted Passage", () => {
  // "Place all ships and tokens from the gate onto the Twisted Passage"
  const g = act(3, "F22");
  g.thirdSetup(0);
  const gate = [0, 4, 8, 12, 16, 20].find((s) => !g.blocked[s] && !g.passages.includes(s))!;
  g.pilgrims = [gate, 9];
  [g.banners, g.tattered, g.bunkers, g.worn] = [[gate], [gate], [gate], [2]];
  g.breach(gate);
  assert.deepEqual([g.pilgrims, g.banners, g.tattered, g.bunkers, g.worn], [[TWISTED, 9], [TWISTED], [TWISTED], [TWISTED], [2]]);
});

test("F503 The Caretaker scraps the Pirate Hoard or the Well of Empathy, and its resources return to the supply", () => {
  // 9.3.1: "If it is buried, discarded, or scrapped, the resources on it return to the supply."
  for (const [id, r] of [
    ["F1202", "fuel"],
    ["F1403", "psionic"],
  ] as const) {
    const g = act(3, "F5");
    const p = g.players[0];
    p.lore = ["F503", id];
    const had = g.supply[r];
    g.supply[r] -= 1;
    if (id === "F1202") g.hoard = [r];
    else g.well = 1;
    g.stack = [{ t: "feed", seat: 0, lore: true }];
    g.apply({ kind: "feed", lore: id });
    assert.deepEqual([g.supply[r], g.hoard, g.well], [had, [], 0]);
  }
});

test("The Pirate's Resolution can't spend a resource they have Outrage of", () => {
  // 7.7.4.1.1: "You cannot spend Outraged resources for their normal Prelude action"
  const g = act(2, "F12");
  g.players[0].lore = ["F1202"];
  g.players[0].outrage = ["fuel"];
  g.hoard = ["fuel", "relic"];
  assert.deepEqual(
    of(g.options({ t: "stash", seat: 0 }), "spend").map((c) => c.as),
    ["relic"],
  );
});

test("F831 Breaking the Faith: Break World and a hit on a Flagship destroy the Believer's cities too", () => {
  // "When a Rival of the Believer destroys a Loyal city of the Believer, the destroying player may remove 1 Ideal token"
  const believer = () => {
    const g = act(3, "F11", "F8");
    g.laws.push("F831");
    g.ideals = ["zeal", null, null, null, null];
    g.stack = [];
    return g;
  };
  const g = believer();
  const s = TYPE.findIndex((r, i) => r && g.buildings[i].length > 1);
  g.buildings[s] = [
    { owner: 1, kind: "city", damaged: false },
    { owner: 1, kind: "starport", damaged: false },
  ];
  g.hammer = s;
  g.shatter(0);
  assert.equal(g.stack.filter((t) => t.t === "apostasy").length, 1);
  assert.ok(g.stack.every((t) => t.t !== "apostasy" || t.seat === 0));
  const h = believer();
  const [f, home] = embark(h, 1);
  f.upgrades[0] = city(true);
  h.stack = [];
  h.hit(home, 1, "flagship 0", 0);
  assert.deepEqual([f.upgrades[0], h.stack], [null, [{ t: "apostasy", seat: 0 }]]);
});

test("F831 Breaking the Faith: a Rival's Strike with a Cadre destroys the Believer's city", () => {
  // the player who takes the Strike destroys it (judged 2026-12-29)
  const g = act(3, "F26", "F8");
  g.laws.push("F831");
  g.ideals = ["zeal", null, null, null, null];
  const s = TYPE.indexOf("weapon");
  g.buildings[s] = [{ owner: 1, kind: "city", damaged: true }];
  g.battle = { attacker: 0, defender: 1, system: s, cadre: true } as never;
  g.stack = [];
  g.hit(s, 1, "damaged city", 0);
  assert.deepEqual([g.buildings[s][0] ?? null, g.stack], [null, [{ t: "apostasy", seat: 0 }]]);
});

test("F2001B Give Back to the Land: the Guardian counts only their own Captives", () => {
  // "advance 1 for each Material or Fuel in your Captives"
  const advances = (keeper: number, cells: number) => {
    const g = act(3, "F20");
    g.objective[0] = 20;
    [g.keeper, g.vault, g.cells] = [keeper, ["fuel", "material", "fuel"], [Array(cells).fill("fuel")]];
    g.eden = [true, 2];
    [g.called, g.champions] = [[], []];
    g.chapterEnd();
    return 20 - g.objective[0];
  };
  assert.deepEqual([advances(0, 0), advances(1, 0), advances(1, 1), advances(0, 1)], [3, 0, 1, 4]);
});

test("F2201 The Gate Wraith may move from a planet with a starport into its own gate without a Catapult", () => {
  // 7.3.2: "you may take Catapult moves". F2203: "When you Catapult move from a planet into the gate"
  const g = act(3, "F22");
  g.thirdSetup(0);
  clear(g);
  const gate = [0, 4, 8, 12, 16, 20].find((s) => !g.blocked[s] && !g.blocked[s + 1] && !g.passages.includes(s))!;
  const s = gate + 1;
  ship(g, s, 0, 2);
  g.buildings[s] = [{ owner: 0, kind: "starport", damaged: false }];
  const moves = of(g.actions(0, ["move"]), "move").filter((c) => c.from === s && c.to === gate && c.fresh === 1);
  assert.deepEqual(
    moves.map((c) => !!c.plain),
    [false, true],
  );
  assert.notEqual(describe(g, 0, moves[0]), describe(g, 0, moves[1]));
  g.act(0, moves[1]);
  assert.deepEqual([g.fresh[gate][0], g.passages.includes(gate), g.buildings[s].length, g.stack.at(-1)!.t], [1, false, 1, "act"]);
});

test("17.1.1 A Favor forces a Rival to Forgive the caller's Outrage", () => {
  // "force them to take Negotiation actions you choose, targeting you". F1411: "Take a Rival's Outrage as a Favor."
  const g = act(3);
  g.laws.push("F1411");
  g.players[0].outrage = ["fuel"];
  g.players[0].agents--;
  g.players[1].outrage = ["relic"];
  g.players[1].agents--;
  g.favors[0][1] = 1;
  g.players[1].agents--;
  g.stack = [{ t: "order", seat: 0, left: false, revived: false }];
  const forgive = of(g.options(g.stack[0]), "force").filter((c) => c.deal.a === "forgive");
  assert.deepEqual(forgive, [{ kind: "force", from: 1, deal: { a: "forgive", r: "fuel" } }]);
  assert.match(describe(g, 0, forgive[0]), /forgive my fuel/i);
  g.apply(forgive[0]);
  // seat 1 holds seat 0's agent as a Favor
  assert.deepEqual([g.players[0].outrage, g.players[1].outrage, g.favors[0], g.favors[1][0]], [[], ["relic"], [0, 0, 0], 1]);
  census(g);
});

test("F1111 Planet-Eater Loose: Empath's Vision rerolls the dice of its secure", () => {
  // L19: "you may reroll any dice you roll". The securing player rolls these
  const g = act(3);
  g.players[0].lore = ["L19"];
  g.markers[0].box = "empath";
  g.court[1] = { card: FATE_CARDS.F1111, agents: [4, 0, 0] };
  g.players[0].agents -= 4;
  g.discard = g.players[0].hand.splice(0, 1);
  const power = g.players[0].power;
  g.rng = () => 0.99;
  g.stack = [{ t: "act", seat: 0 }];
  g.take(0, 1, "captives");
  const rolled = g.stack.at(-1) as { t: string; hits: number; blanks: number };
  assert.deepEqual([rolled.t, rolled.hits + rolled.blanks, g.court[1].card.id], ["maul", 4, "F1111"]);
  // the dice show all of one face, so the other face turns them all
  g.rng = () => (rolled.hits ? 0.99 : 0.01);
  g.apply({ kind: "reroll", hits: rolled.hits, blanks: rolled.blanks });
  g.decision();
  assert.deepEqual([g.players[0].power - power, g.court.some((x) => x.card.id === "F1111")], [3, false]);
});

// the user's ruling, 2026-12-28 (RULINGS.md)
test("Frozen resources: a steal reaches Merchant League, Arsenal Keepers and the Green Vault", () => {
  const g = act(3);
  clear(g);
  const p = g.players[0];
  p.guild = [FATE_CARDS.F302, FATE_CARDS.F1503];
  p.lore = ["F2002"];
  g.issued += 3 - 1;
  [g.league, g.arsenal, g.keeper, g.vault] = [["relic", "psionic"], 1, 0, ["fuel"]];
  for (const r of ["relic", "psionic", "weapon", "fuel"] as const) g.supply[r]--;
  const rob = { t: "rob", seat: 1, what: "any", n: 1, optional: false } as const;
  const steals = of(g.options({ ...rob }), "steal").filter((c) => c.from === 0);
  assert.deepEqual(
    steals.map((c) => c.slot).sort((a, b) => a - b),
    [ARSENAL, VAULT, LEAGUE, LEAGUE + 1],
  );
  assert.equal(new Set(steals.map((c) => describe(g, 1, c))).size, 4);
  for (const r of ["relic", "psionic", "weapon", "fuel"] as const) assert.ok(g.stealable(0, r));
  // the holder still can't spend them
  g.turn!.prelude = true;
  assert.deepEqual(of(g.preludes(0), "spend"), []);
  g.stack = [{ ...rob }];
  g.apply(steals.find((c) => c.slot === LEAGUE)!);
  assert.deepEqual([g.league, g.players[1].slots.includes("relic") || g.players[1].extra.includes("relic")], [["psionic"], true]);
  census(g);
  // 9.3.1: resources on cards "cannot be stolen in battle unless explicitly allowed", and Merchant League prints no raid cost
  const s = g.fresh.findIndex((_, i) => !g.blocked[i]);
  ship(g, s, 1, 2);
  fight(g, 1, 0, s);
  assert.deepEqual(
    of(g.options({ t: "raid", keys: 6 }), "steal").map((c) => c.slot),
    [ARSENAL],
  );
});
test("Frozen resources: the Imperial Demand takes them, but not the First Regent's own", () => {
  const g = act(3);
  clear(g);
  const q = g.players[1];
  q.guild = [FATE_CARDS.F302, FATE_CARDS.F1503];
  q.lore = ["F2002"];
  g.issued += 3 - 1;
  [g.league, g.arsenal, g.keeper, g.vault, g.trust] = [["relic", "material"], 1, 1, ["fuel"], []];
  for (const r of ["relic", "material", "weapon", "fuel"] as const) g.supply[r]--;
  [g.regent, g.first] = [[true, true, true], 0];
  const policy = (x: "peace" | "escalation" | "war") => (g.govern = [x, ...g.govern.filter((y) => y !== x)]);
  const demand = (from: number) => of(g.options({ t: "demand", seat: 0, from }), "demand");
  policy("peace");
  assert.deepEqual(demand(1), [{ kind: "demand", resource: "relic", slot: LEAGUE }]);
  policy("escalation");
  assert.deepEqual(new Set(demand(1).map((c) => c.slot)), new Set([LEAGUE + 1, VAULT, ARSENAL]));
  // the holder can't take them off the card themself (13.3.1)
  g.first = 1;
  assert.deepEqual(of(g.options({ t: "demand", seat: 1, from: 1 }), "demand"), []);
  g.first = 0;
  // RULINGS.md: War's Demand takes the Vault's as Captives, into the First Regent's box, not frozen there
  policy("war");
  assert.deepEqual(demand(1), [{ kind: "demand", resource: "fuel", slot: VAULT }]);
  g.stack = [{ t: "demand", seat: 0, from: 1 }];
  g.apply(demand(1)[0]);
  assert.deepEqual([g.vault, g.trust, g.count("tyrant", 0), g.owned(0, "fuel")], [[], [], 1, 1]);
  census(g);
  g.stack = [{ t: "act", seat: 0 }];
  g.turn!.prelude = true;
  assert.ok(of(g.preludes(0), "spend").some((c) => c.as === "fuel"));
  assert.ok(of(g.options({ t: "rob", seat: 2, what: "fuel", n: 1, optional: false }), "steal").some((c) => c.from === 0));
  // 6.2.2.1: "If Tyrant was scored, return all Captives"
  const fuel = g.supply.fuel;
  g.markers[0].box = "tyrant";
  g.stack = [];
  g.endChapter();
  assert.deepEqual([g.supply.fuel, g.owned(0, "fuel")], [fuel + 1, 0]);
});
test("F2002 Green Vault: when War's Demand takes from it, the rest stays with the Rival, thawed", () => {
  // F2002 FAQ: "Your resources in your Captives box are still Captives, but they are no longer frozen."
  const g = act(3);
  clear(g);
  [g.keeper, g.vault] = [1, ["fuel", "material"]];
  g.supply.fuel--;
  g.supply.material--;
  // the First Regent learned it with Knowledge Set Free (F514)
  g.players[0].lore = ["F2002"];
  [g.regent, g.first] = [[true, true, true], 0];
  g.govern = ["war", ...g.govern.filter((x) => x !== "war")];
  g.stack = [{ t: "demand", seat: 0, from: 1 }];
  g.apply(of(g.options(g.stack[0]), "demand").find((c) => c.resource === "fuel")!);
  assert.deepEqual([g.owned(0, "fuel"), g.owned(0, "material"), g.owned(1, "fuel"), g.owned(1, "material")], [1, 0, 0, 1]);
});
test("F1503 Arsenal Keepers' Weapons can't pay for Ceasefires", () => {
  // 13.3.1: "The player holding the frozen resources cannot remove them from the freezing piece"
  const g = act(3);
  clear(g);
  g.regent.fill(false);
  g.players[0].guild = [FATE_CARDS.F1503];
  g.arsenal = 1;
  ship(g, 5, 0, 2);
  ship(g, 5, 1);
  g.peace[1] = true;
  assert.ok(!of(g.actions(0, ["battle"]), "battle").some((c) => c.system === 5));
  assert.equal(g.mayHarm(0, 5, [1]), false);
});

test("F1412 Rebuke of the Empaths discards from the Pirate Hoard", () => {
  // "each player discards all resources matching their Outrage types ... Don't discard Guild cards or frozen resources"
  const g = act(3);
  clear(g);
  const p = g.players[0];
  p.lore = ["F1202"];
  p.guild = [FATE_CARDS.F1503];
  p.outrage = ["fuel", "weapon", "psionic"];
  [g.hoard, g.arsenal] = [["fuel", "relic"], 1];
  for (const r of ["fuel", "relic", "weapon"] as const) g.supply[r]--;
  g.markers[0].box = "empath";
  g.stack = [{ t: "edict", id: "F1412" }];
  g.decision();
  assert.deepEqual([g.hoard, g.arsenal], [["relic"], 1]);
});

test("F710 Imperial Defectors: when the Outlaw runs short, a player picks which ships they replace", () => {
  // 22.1.2: the player taking their turn decides, or the player with initiative
  const g = act(2, "F7");
  clear(g);
  g.regent = [true, false, true];
  ship(g, 4, g.E);
  ship(g, 5, g.E, 1, g.damaged);
  const spare = g.players[1].ships - 1;
  ship(g, 9, 1, spare);
  g.initiative = 2;
  g.stack = [{ t: "act", seat: 0 }];
  g.defect(1);
  const d = g.decision()!;
  assert.deepEqual(d, {
    seat: 0,
    options: [
      { kind: "defect", system: 4, damaged: false },
      { kind: "defect", system: 5, damaged: true },
    ],
  });
  assert.equal(new Set(d.options.map((c) => describe(g, 0, c))).size, 2);
  // damaged replaces damaged
  g.apply(d.options[1]);
  assert.deepEqual([g.damaged[5][1], g.damaged[5][g.E], g.fresh[4][g.E], g.players[1].ships], [1, 0, 1, 0]);
  g.decision();
  assert.equal(g.stack.at(-1)!.t, "act");
  census(g);
});

test("F2102, F1304: Blight moves along with Loyal ships in one move, but never Catapults", () => {
  // "You can repair and move Blight you control. They can't Catapult." F1304 FAQ: "Blight cannot Catapult move, period."
  for (const id of ["F2102", "F1304"]) {
    const g = act(3);
    clear(g);
    g.regent.fill(false);
    g.players[0].lore = [id];
    const [gate, s] = [4, 5];
    ship(g, s, 0, 2);
    ship(g, s, g.B, 1);
    g.buildings[s] = [{ owner: 0, kind: "starport", damaged: false }];
    g.act(0, { kind: "move", from: s, to: gate, fresh: 2, damaged: 0 });
    const d = g.decision()!;
    assert.deepEqual(d.options, [{ kind: "stop" }, { kind: "drift", from: s, to: gate, fresh: 1, damaged: 0 }]);
    const h = g.clone();
    g.apply(d.options[1]);
    assert.deepEqual([g.fresh[gate][0], g.fresh[gate][g.B], g.fresh[s][g.B], g.stack.at(-1)!.t], [2, 1, 0, "act"]);
    // Witnesses choose after the Blight, and the Catapult still ends
    const w = h.clone();
    w.stack.splice(-1, 0, { t: "tag", seat: 0, from: s, to: gate, n: 1 });
    w.apply(d.options[1]);
    assert.deepEqual([w.stack.at(-1)!.t, w.stack.some((t) => t.t === "catapult")], ["tag", false]);
    // without Blight, the Catapult goes on
    h.apply({ kind: "stop" });
    assert.equal(h.stack.at(-1)!.t, "catapult");
  }
});
