import assert from "node:assert/strict";
import { test } from "node:test";
import type { Choice, Game, Of } from "./game.ts";
import { RAID } from "./game.ts";
import { SLOTS, TYPE } from "./map.ts";
import { wasted } from "./players.ts";
import { expert } from "./search.ts";
import { VAULTS_COURT } from "./vaults.ts";
import { describe } from "./describe.ts";
import { blank, card, court, dice, give, kinds, leads, learns, prelude, s, turn } from "./test.ts";

// Two lore cards, or a lore card and a Guild card, that touch the same action.

const x = s("1.1");
const y = s("2.1");
const act = (g: Game, c: Choice) => {
  g.stack = [{ t: "act", seat: 0 }];
  g.apply(c);
};
const taxes = (g: Game, at: number, slot: number) => kinds(g, 0, "tax").some((c) => c.kind === "tax" && c.system === at && c.slot === slot);
const ships = (g: Game, at: number) => kinds(g, 0, "build").some((c) => c.kind === "build" && c.system === at && c.piece === "ship" && !c.summon);

test("a city that replaced a taxed one can be taxed: L10 Prune twice, L26 Annex", () => {
  // 7.1.2: "You cannot tax a city more than once per turn." 22.3.5: "If you replace a piece, return it and place another piece in its place."
  const g = blank(3);
  learns(g, 0, "L10");
  g.buildings[x][0] = { owner: 0, kind: "city", damaged: false };
  g.players[0].cities--;
  turn(g, 0);
  act(g, { kind: "tax", system: x, slot: 0 });
  assert.ok(!taxes(g, x, 0));
  g.act(0, { kind: "prune", system: x, slot: 0 });
  g.act(0, { kind: "prune", system: x, slot: 0 });
  assert.ok(taxes(g, x, 0));

  const h = blank(3);
  learns(h, 0, "L26", "L10");
  h.markers[0].box = "tyrant";
  h.fresh[x] = [2, 0, 0];
  h.buildings[x][0] = { owner: 1, kind: "city", damaged: false };
  turn(h, 0);
  act(h, { kind: "tax", system: x, slot: 0 });
  h.act(0, { kind: "annex", system: x, slot: 0 });
  assert.ok(taxes(h, x, 0));
  assert.ok(
    kinds(h, 0, "build").some((c) => c.kind === "nurture"),
    "L10 Nurture too",
  );
});

test("a city built where a taxed one was destroyed can be taxed", () => {
  const g = blank(3);
  g.fresh[x] = [2, 0, 0];
  g.buildings[x][0] = { owner: 1, kind: "city", damaged: false };
  turn(g, 0);
  act(g, { kind: "tax", system: x, slot: 0 });
  g.raze(x, 0);
  g.act(0, { kind: "build", system: x, piece: "city" });
  assert.ok(taxes(g, x, 0));
});

test("L08 Gate Ports and L11 Gate Stations: a gate's taxed city stays taxed when its starport is destroyed", () => {
  const g = blank(3);
  const gate = s("1.0");
  learns(g, 1, "L08", "L11");
  g.fresh[gate] = [2, 0, 0];
  g.buildings[gate] = [
    { owner: 1, kind: "starport", damaged: false },
    { owner: 1, kind: "city", damaged: false },
  ];
  turn(g, 0);
  act(g, { kind: "tax", system: gate, slot: 1 });
  g.raze(gate, 0);
  assert.equal(g.buildings[gate][0]?.kind, "city");
  assert.ok(!taxes(g, gate, 0));
});

test("L10 Prune: the starport that built a ship leaves, and the system's other one can still build", () => {
  // 7.2.1: "Each starport can only build one ship per turn."
  const g = blank(3);
  learns(g, 0, "L10");
  g.buildings[y] = [
    { owner: 0, kind: "starport", damaged: false },
    { owner: 0, kind: "starport", damaged: false },
  ];
  g.players[0].starports -= 2;
  turn(g, 0);
  act(g, { kind: "build", system: y, piece: "ship" });
  g.act(0, { kind: "prune", system: y, slot: 0 });
  assert.ok(ships(g, y));
  g.act(0, { kind: "build", system: y, piece: "ship" });
  assert.ok(!ships(g, y));
  g.act(0, { kind: "prune", system: y, slot: 0 });
  assert.ok(ships(g, y), "a starport placed this turn hasn't built");
});

test("a Rival's destroyed starport doesn't let ours build twice", () => {
  const g = blank(3);
  g.buildings[y] = [
    { owner: 0, kind: "starport", damaged: false },
    { owner: 1, kind: "starport", damaged: false },
  ];
  turn(g, 0);
  act(g, { kind: "build", system: y, piece: "ship" });
  g.raze(y, 1);
  assert.ok(!ships(g, y));
});

test("L15 Predictive Sensors: the attacker collects dice after the ships move in", () => {
  // "before the attacker collects dice, you may move any number of fresh Loyal ships from systems adjacent to the battle system into it"
  const g = blank(3);
  learns(g, 1, "L15");
  g.fresh[x] = [3, 1, 0];
  g.fresh[g.adj[x][0]] = [0, 2, 0];
  turn(g, 0);
  act(g, { kind: "battle", system: x, defender: 1, assault: 3, skirmish: 0, raid: 0 });
  g.apply(g.decision()!.options.find((c) => c.kind === "move" && c.fresh === 2)!);
  const d = g.decision()!;
  assert.equal(d.seat, 0);
  assert.ok(d.options.every((c) => c.kind === "battle" && c.system === x && c.defender === 1));
  assert.ok(d.options.some((c) => c.kind === "battle" && c.skirmish === 3));
});

test("L09 Cloud Cities and L13 Ancient Holdings: the player picks which slot pays", () => {
  // 9.2.1's FAQ: "Can I rearrange resources when I lose a resource? No, only when gaining."
  const g = blank(3);
  learns(g, 0, "L09", "L13");
  const fuel = s("1.2");
  g.fresh[fuel] = [1, 0, 0];
  g.buildings[fuel][0] = { owner: 1, kind: "city", damaged: false };
  g.players[0].slots = ["fuel", "fuel", null, null, null, null, "fuel"];
  g.supply.fuel = 2;
  turn(g, 0);
  const clouds = kinds(g, 0, "build").filter((c): c is Of<"build"> => c.kind === "build" && !!c.cloud);
  assert.deepEqual(
    clouds.map((c) => c.slot),
    [0, 1, 6],
  );
  act(g, clouds[2]);
  assert.deepEqual(g.players[0].slots, ["fuel", "fuel", null, null, null, null, null]);
  assert.equal(g.supply.fuel, 3);
});

test("L19 Empath's Vision, then Skirmishers: they reroll the dice as Vision left them", () => {
  const g = blank(3);
  learns(g, 0, "L19");
  give(g, 0, "BC13");
  g.players[0].slots[0] = "weapon";
  g.markers[0].box = "empath";
  g.fresh[x] = [2, 3, 0];
  turn(g, 0);
  g.rng = dice(0, 0); // 2 hits
  act(g, { kind: "battle", system: x, defender: 1, assault: 0, skirmish: 2, raid: 0 });
  // the FAQ on 22.1.2 has the player order "Skirmishers and Empath's Vision"
  assert.deepEqual(g.decision()!.options, [
    { kind: "recast", card: "L19" },
    { kind: "recast", card: "BC13" },
  ]);
  g.apply({ kind: "recast", card: "L19" });
  g.decision();
  g.rng = dice(3, 3); // 2 blanks
  g.apply({ kind: "reroll", hits: 2, blanks: 0 });
  assert.deepEqual(
    g.decision()!.options,
    [0, 1, 2].map((blanks) => ({ kind: "reroll", hits: 0, blanks })),
  );
});

test("L10 Nurture taxes only our own cities, even with L20 Empath's Bond", () => {
  // FAQ on 23.1.15: abilities for Loyal buildings "do not apply to buildings you are using 'like they are Loyal.'"
  const g = blank(3);
  learns(g, 0, "L10", "L20");
  g.markers[0].box = "empath";
  g.buildings[x][0] = { owner: 1, kind: "city", damaged: false };
  g.buildings[y][0] = { owner: 0, kind: "city", damaged: false };
  turn(g, 0);
  assert.deepEqual(
    kinds(g, 0, "build").filter((c) => c.kind === "nurture"),
    [{ kind: "nurture", system: y, slot: 0 }],
  );
  assert.ok(taxes(g, x, 0));
});

test("L19 Empath's Vision / L14 Seeker Torpedoes order: the attacker picks, and one die can be rerolled by both", () => {
  // 22.1.2: "the player taking their turn chooses their order"
  const start = () => {
    const g = blank(3);
    learns(g, 0, "L19", "L14");
    g.markers[0].box = "empath";
    g.fresh[x] = [2, 3, 0];
    turn(g, 0);
    g.rng = dice(5, 5); // 2 blanks
    act(g, { kind: "battle", system: x, defender: 1, assault: 2, skirmish: 0, raid: 0 });
    assert.deepEqual(g.decision()!.options, [
      { kind: "recast", card: "L19" },
      { kind: "recast", card: "L14" },
    ]);
    for (const c of g.decision()!.options) assert.match(describe(g, 0, c), /^Reroll with /);
    return g;
  };
  const blanks = (n: number): Choice => ({ kind: "torpedo", dice: [0, 0, 0, 0, 0, n] });
  for (const card of ["L14", "L19"]) {
    const g = start();
    g.apply({ kind: "recast", card });
    g.rng = dice(5, 5);
    for (let k = 0; k < 2; k++) {
      assert.deepEqual(g.decision()!.options, [blanks(0), blanks(1), blanks(2)], `${card} first, reroll ${k + 1}`);
      if (k) g.rng = dice(4, 4);
      g.apply(blanks(2));
    }
    assert.ok(!g.decision()?.options.some((c) => c.kind === "torpedo" || c.kind === "recast"));
  }
});

test("L19 Empath's Vision after Skirmishers: it rerolls the dice as they left them", () => {
  const g = blank(3);
  learns(g, 0, "L19");
  give(g, 0, "BC13");
  g.players[0].slots[0] = "weapon";
  g.markers[0].box = "empath";
  g.fresh[x] = [2, 3, 0];
  turn(g, 0);
  g.rng = dice(3, 3); // 2 blanks
  act(g, { kind: "battle", system: x, defender: 1, assault: 0, skirmish: 2, raid: 0 });
  g.apply({ kind: "recast", card: "BC13" });
  g.decision();
  g.rng = dice(0, 0); // 2 hits
  g.apply({ kind: "reroll", hits: 0, blanks: 2 });
  assert.ok(g.decision()!.options.some((c) => c.kind === "reroll" && c.hits === 2 && c.blanks === 0));
});

test("5.1.2 the last player to pass hands the initiative on, and then the chapter ends", () => {
  // "When you pass the initiative, give the initiative marker to the next clockwise player who has any cards in their hand"
  const g = blank(3);
  g.players.forEach((p) => (p.hand = [card("aggression", 2)]));
  g.stack = [{ t: "lead" }];
  for (let k = 0; k < 3; k++) {
    g.decision();
    g.apply({ kind: "pass" });
  }
  assert.deepEqual([g.initiative, g.stack.at(-1)!.t], [0, "endChapter"]);
});

test("BC20 Silver-Tongues: the thief picks which of two Relics, by the keys they cost to raid", () => {
  const g = blank(3);
  g.players[1].slots = ["relic", "relic", "relic", null, null, null];
  const steals = g.options({ t: "rob", seat: 0, what: "relic", n: 1, optional: false })!;
  assert.deepEqual(
    steals.map((c) => c.kind === "steal" && c.slot),
    [0, 1].concat(RAID[1] === RAID[2] ? [] : [2]),
  );
});

test("BC30 Guild Struggle: a card stolen by ransacking it survives the battle's next Outrage", () => {
  // FAQ on 7.7.4: nothing "I take from Ransacking the Court" is discarded
  const g = blank(3);
  give(g, 1, "BC23");
  g.battle = { attacker: 0, defender: 1, system: x, razed: [] } as never;
  g.stack = [{ t: "rob", seat: 0, what: "guild", n: 1, optional: true }];
  g.apply({ kind: "take", from: 1, card: 0 });
  g.outrage(0, court("BC23").suit!, null);
  assert.deepEqual(
    g.players[0].guild.map((c) => c.id),
    ["BC23"],
  );
});

test("LEAD10 Overseer: Ruthless repeats with the same starport, and picks between a fresh and a damaged one", () => {
  // "you may hit the building to take that action again with it"
  const g = blank(3);
  leads(g, 0, "LEAD10");
  g.buildings[y] = [
    { owner: 0, kind: "starport", damaged: true },
    { owner: 0, kind: "starport", damaged: false },
  ];
  turn(g, 0, "construction");
  act(g, { kind: "build", system: y, piece: "ship" });
  const yards = g.decision()!.options.flatMap((c) => (c.kind === "build" ? [c.yard] : []));
  assert.deepEqual(yards, [0, 1]);
  g.apply(g.decision()!.options[2]);
  assert.deepEqual([g.buildings[y].map((b) => b?.damaged), g.fresh[y][0] + g.damaged[y][0], ships(g, y)], [[true, true], 2, true]);
});

test("LEAD10 Overseer with L11 Gate Stations: Ruthless may take another of the gate city's types", () => {
  const g = blank(3);
  leads(g, 0, "LEAD10");
  learns(g, 0, "L11");
  const gate = s("1.0");
  g.buildings[gate] = [{ owner: 0, kind: "city", damaged: false }];
  g.gateTypes = () => ["weapon", "fuel"];
  turn(g, 0);
  act(g, { kind: "tax", system: gate, slot: 0, as: "weapon" });
  assert.deepEqual(
    g.decision()!.options.map((c) => c.kind === "tax" && c.as),
    [false, "weapon", "fuel"],
  );
});

test("LEAD12 Noble: a card Connected draws misses the declaration that drew it", () => {
  // the Noble's FAQ on Farseers: it "does not see the timing window to then trigger"
  const g = blank(3);
  g.vaults = true;
  leads(g, 0, "LEAD12");
  give(g, 0, "BC01");
  g.courtDeck = [VAULTS_COURT.find((c) => c.id === "KC21")!, ...g.courtDeck];
  turn(g, 0);
  g.stack = [];
  g.declare(0, "tycoon");
  assert.ok(g.players[0].guild.some((c) => c.id === "KC21"));
  const when = g.stack.find((t) => t.t === "when")!;
  assert.equal(g.options(when), null);
});

test("LEAD07 Feastbringer: Generous's card is gone before it can do anything for the declaration", () => {
  // the Feastbringer's FAQ calls the gift "a mandatory cost"
  const g = blank(3);
  leads(g, 0, "LEAD07");
  give(g, 0, "BC17");
  g.players.forEach((p) => (p.hand = [card("aggression", 2)]));
  g.stack = [];
  g.declare(0, "tycoon");
  g.decision();
  if (g.stack.at(-1)?.t === "give") g.apply(g.decision()!.options[0]);
  assert.equal(g.options({ t: "farseers", seat: 0 }), null);

  const h = blank(3);
  leads(h, 0, "LEAD07");
  give(h, 0, "BC18");
  h.leadNumber = 4;
  h.stack = [{ t: "give", seat: 0, spared: true }];
  h.apply({ kind: "give", card: 0, to: 1 });
  assert.equal(h.leadNumber, 0);
});

test("LEAD06 Warrior with L16 Force Beams: a Guide before a Copy's battle must leave one", () => {
  // the Warrior's FAQ: "You must perform a legal Battle action after moving"
  const g = blank(3);
  leads(g, 0, "LEAD06");
  learns(g, 0, "L16");
  g.buildings[x][0] = { owner: 0, kind: "starport", damaged: false };
  g.fresh[x] = [1, 1, 0];
  turn(g, 0, "aggression", 1);
  g.turn!.mode = "copy";
  g.stack = [{ t: "act", seat: 0 }];
  g.apply({ kind: "first", action: "move" });
  const guide = g.decision()!.options.find((c) => c.kind === "guide")!;
  g.apply(guide);
  for (;;) {
    const d = g.decision()!;
    if (g.stack.at(-1)!.t !== "guide") {
      assert.ok(d.options.every((c) => c.kind === "battle"));
      break;
    }
    // the most ships it offers
    g.apply(d.options.at(-1)!);
  }
});

test("Hard's search never weighs a spend with no effect", () => {
  const g = blank(3);
  g.players[0].slots = ["fuel", "relic", null, null, null, null];
  prelude(g, 0);
  const d = g.decision()!;
  const empty = d.options.filter((c) => wasted(g, c));
  assert.ok(empty.length > 0);
  assert.ok(!wasted(g, d.options[expert.choose(g, d)]));
});

test("L23 Warlord's Cruelty: KC28 Tax Riots may tax a city again", () => {
  // "you may tax cities that you already taxed this turn"
  const g = blank(3);
  learns(g, 0, "L23");
  g.buildings[x][0] = { owner: 0, kind: "city", damaged: false };
  turn(g, 0);
  g.turn!.taxed = [`${x}.0`];
  assert.equal(g.dues(0).length, 0);
  g.markers[0].box = "warlord";
  assert.equal(g.dues(0).length, 1);
});

test("9.1 a resource can be spent with no effect, and its action is optional", () => {
  // FAQ on 9.1: "Can I spend resources in my Prelude without effect? Yes, even if you have Outrage of the resource types."
  const g = blank(3);
  g.fresh[x] = [1, 0, 0];
  g.players[0].slots = ["psionic", "fuel", null, null, null, null];
  g.players[0].outrage = ["psionic"];
  prelude(g, 0);
  const spends = g.decision()!.options.filter((c) => c.kind === "spend");
  assert.deepEqual(spends, [
    { kind: "spend", slot: 0, as: "psionic", empty: true },
    { kind: "spend", slot: 1, as: "fuel" },
  ]);
  g.apply(spends[0]);
  assert.deepEqual([g.players[0].slots[0], g.turn!.spent], [null, ["psionic"]]);
  g.decision();
  g.apply(spends[1]);
  assert.equal(g.decision()!.options[0].kind, "stop");
});

test("L21 Keeper's Trust: an Interest steals everything in one steal, gained resources aside", () => {
  // the designer on GitHub (LederCards/cards#186): "The intention is you can mass-steal before Keeper's Trust kicks in."
  const g = blank(3);
  g.markers[0].box = "keeper";
  g.players[1].lore = ["L21"];
  g.players[1].slots = ["material", "material", "material", null, null, null];
  g.supply.material = 1;
  g.stack = [];
  g.interest(0, "material", 4);
  for (let d = g.decision(); d && g.stack.at(-1)!.t !== "lead"; d = g.decision()) {
    if (d.options[0].kind !== "steal") break;
    g.apply(d.options[0]);
  }
  assert.equal(g.players[1].slots.filter(Boolean).length, 0);
  // with one already in hand, Keeper's Trust holds
  const h = blank(3);
  h.markers[0].box = "keeper";
  h.players[1].lore = ["L21"];
  h.players[0].slots[0] = "material";
  h.players[1].slots[0] = "material";
  h.supply.material = 0;
  h.stack = [];
  h.interest(0, "material", 1);
  assert.equal(h.options(h.stack.at(-1)!), null);
});

test("L09 Cloud Cities: Loyal Pilots pays for a Fuel planet's with any resource", () => {
  // BC07: "You may spend any resources as Fuel."
  const g = blank(3);
  const s = TYPE.findIndex((r, i) => r === "fuel" && SLOTS[i]);
  g.buildings[s] = Array.from({ length: SLOTS[s] }, () => ({ owner: 1, kind: "city", damaged: false }));
  g.fresh[s][0] = 1;
  g.players[0].lore = ["L09"];
  g.players[0].slots[0] = "relic";
  const clouds = () => g.actions(0, ["build"]).filter((c) => c.kind === "build" && c.cloud);
  g.stack = [{ t: "turn", seat: 0, card: { suit: "construction", number: 2, pips: 4 }, suit: "construction", pips: 4, mode: "surpass" }];
  g.decision();
  assert.equal(clouds().length, 0);
  give(g, 0, "BC07");
  assert.deepEqual(clouds(), [{ kind: "build", system: s, piece: "city", cloud: true, slot: 0 }]);
  const relics = g.supply.relic;
  g.act(0, clouds()[0], false);
  // the FAQ calls the cost spending. 8.1.2: a resource spent in the Prelude returns at its end (ruling, 2026-12-28)
  assert.deepEqual([g.supply.relic, g.turn!.spent, g.players[0].slots[0]], [relics, ["relic"], null]);
});
