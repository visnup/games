// Each way a card, resource or piece changes hands sets off the same cards.
import assert from "node:assert/strict";
import { test } from "node:test";
import { Campaign, type Deal, HOARD, TWISTED, WELL } from "./campaign.ts";
import { COURT, type Court } from "./court.ts";
import { describe } from "./describe.ts";
import { CAMPAIGN_CARDS } from "./fates.ts";
import { type Choice, face, Game, mulberry32, type Task } from "./game.ts";
import { HALLS_CARDS } from "./halls.ts";
import { type Resource, SLOTS, SYSTEMS, TYPE } from "./map.ts";
import { VAULTS_COURT } from "./vaults.ts";

const cluster = (s: number) => Math.floor(s / 4);
const card = (id: string): Court => CAMPAIGN_CARDS.get(id) ?? COURT.find((c) => c.id === id) ?? VAULTS_COURT.find((c) => c.id === id)!;
function start(options: { kit?: boolean; halls?: boolean } = {}) {
  const g = new Campaign({ players: 3, rng: mulberry32(7), first: 0, fates: ["F2", "F3", "F6"], ...options });
  for (let d = g.decision()!; g.stack.at(-1)!.t !== "lead"; d = g.decision()!) g.apply(d.options[0]);
  g.stack = [{ t: "act", seat: 0 }];
  g.turn = { seat: 0, suit: "administration", pips: 3, mode: "lead", prelude: false, weapon: false, taxed: [], built: [], spent: [], preludes: 0, secured: [], fenced: 0, summoned: false };
  for (const p of g.players) {
    p.guild = [];
    p.lore = [];
    p.slots = p.slots.map(() => null);
  }
  return g;
}
/** Card `id`'s Crisis, as if it were in the Court. */
function crisis(g: Campaign, id: string) {
  const c = card(id);
  g.court.push({ card: c, agents: g.players.map(() => 0) });
  g.crisis(c);
  if (g.court.at(-1)!.card === c) g.court.pop();
}
/** Runs the engine to its next choice. */
const run = (g: Campaign) => g.decision();
const ids = (g: Campaign, seat: number) => g.players[seat].guild.map((c) => c.id);
const battle = (g: Campaign, attacker: number, defender: number, system: number) =>
  (g.battle = { attacker, defender, system, roll: face(""), razed: [], fresh: true, assaults: 0, assault: null, imperial: false, guard: false });
/** A planet of type `r`, emptied. */
function planet(g: Campaign, r: Resource) {
  const s = TYPE.indexOf(r);
  g.fresh[s].fill(0);
  g.damaged[s].fill(0);
  g.buildings[s] = Array(SLOTS[s]).fill(null);
  return s;
}
const stow = (g: Campaign) => g.stack.flatMap((t) => (t.t === "stow" ? [t.to] : []));

test('"Bury this if you\'re an Outlaw" holds however an Outlaw gets the card', () => {
  const ways: [string, (g: Campaign) => void][] = [
    ["steal", (g) => g.pinch(0, 1, 0)],
    ["Advocate's Demand", (g) => g.comply(1, 0, g.players[1].guild[0], true)],
  ];
  for (const [way, get] of ways)
    for (const outlaw of [true, false]) {
      const g = start();
      g.regent = [!outlaw, true, true];
      g.players[1].guild = [card("F106")];
      get(g);
      run(g);
      assert.deepEqual([ids(g, 0), g.courtDeck.at(-1)?.id === "F106"], outlaw ? [[], true] : [["F106"], false], way);
    }
  const g = start();
  g.regent[0] = false;
  g.players[0].lore = ["F102"];
  run(g);
  assert.deepEqual([g.players[0].lore, g.courtDeck.at(-1)!.id], [[], "F102"]);
});

test("Campaign Kit One's Rogue Admirals stay with an Outlaw", () => {
  for (const kit of [false, true]) {
    const g = start({ kit });
    g.regent[0] = true;
    g.players[0].guild = [card("F706")];
    g.outlaw(0);
    run(g);
    assert.deepEqual(ids(g, 0), kit ? ["F706"] : []);
  }
});

test("Refugees are scrapped when the Planet Hammer's holder steals one", () => {
  const g = start();
  g.players[0].lore = ["F1104"];
  g.players[1].guild = [card("F1105"), card("BC09")];
  g.pinch(0, 1, 0);
  g.pinch(0, 1, 0);
  run(g);
  assert.deepEqual([ids(g, 0), g.scrapped.map((c) => c.id)], [["BC09"], ["F1105"]]);
});

test("Refugees with a Spy are scrapped when their holder has the Planet Hammer, and the Spy goes home", () => {
  // Refugees: "Scrap this if you have the Planet Hammer."
  // Spies: "Cards with a spy have no suit and cannot be discarded." Judge 222: "Spies blocks only discarding and scrapping is a different action."
  const g = start();
  g.players[0].guild = [{ ...card("F1105"), spy: 1, bare: card("F1105") }, card("BC09")];
  g.spies = 1;
  g.players[1].agents--;
  const agents = g.players[1].agents;
  g.players[0].lore = ["F1104"];
  g.recall();
  // 22.3.3: "Pieces that you place and return come from and go to their original supply by default."
  assert.deepEqual([ids(g, 0), g.scrapped.map((c) => [c.id, c.spy]), g.spies, g.players[1].agents], [["BC09"], [["F1105", undefined]], 0, agents + 1]);
});

test("Oath of Peace is scrapped once its holder isn't the Peacekeeper", () => {
  for (const fate of ["F15", "F17"]) {
    const g = start();
    g.fate[0] = fate;
    g.players[0].lore = ["F1502"];
    run(g);
    assert.deepEqual(g.players[0].lore, fate === "F15" ? ["F1502"] : []);
  }
});

test("Sycophants a Weapon Outrage doesn't discard takes no other card back with it", () => {
  const g = start();
  g.courtDiscard = [card("BC13"), card("BC09")];
  g.players[0].guild = [card("F1102")];
  battle(g, 0, 1, 1);
  g.battle!.kept = ["F1102"];
  g.outrage(0, "weapon", null);
  assert.deepEqual([ids(g, 0), g.courtDiscard.map((c) => c.id)], [["F1102"], ["BC13", "BC09"]]);
});

test("a Guild card secured under another card triggers what any secured Guild card does", () => {
  const g = start();
  g.players[0].guild = [card("F116")];
  g.court[0] = { card: card("BC26"), agents: [1, 0, 0] };
  g.attachments = [{ under: g.court[0].card, card: card("F403") }];
  g.take(0, 0, "captives");
  // BC26 is a Vox card. 13.2.2: "If both have When Secured actions, resolve them in either order." So Guild Overseers' search waits for the pick
  assert.ok(g.stack.some((t) => t.t === "whens") && g.stack.some((t) => t.t === "insiders"));
  g.apply({ kind: "resolve", what: "secured", card: "F403" });
  assert.ok(g.stack.some((t) => t.t === "search"));
  // "Nope!" (FAQ on 7.7.4): Outrage doesn't discard what the same battle ransacked
  const h = start();
  h.court[0] = { card: card("BC26"), agents: [0, 1, 0] };
  h.attachments = [{ under: h.court[0].card, card: card("BC13") }];
  battle(h, 0, 1, 1);
  h.take(0, 0, "trophies");
  h.outrage(0, "weapon", null);
  assert.deepEqual(ids(h, 0), ["BC13"]);
});

test("Outrage discards Psionic held on Well of Empathy and Council Sympathizer", () => {
  const g = start({ kit: true, halls: true });
  g.players[0].lore = ["F1403"];
  g.well = 2;
  const { psionic } = g.supply;
  g.outrage(0, "psionic", null);
  assert.deepEqual([g.well, g.supply.psionic], [0, psionic + 2]);
});

test("the Pirate may put what they steal from the Trust and from a Free city on the Hoard", () => {
  const pirate = () => {
    const g = start();
    g.players[0].lore = ["F1202"];
    return g;
  };
  let g = pirate();
  g.first = 1;
  g.trust = ["fuel"];
  g.stack = [{ t: "loot", seat: 0 }];
  g.apply({ kind: "loot", resource: "fuel" });
  assert.deepEqual([stow(g), g.trust], [["hoard"], []]);
  g = pirate();
  const s = planet(g, "relic");
  battle(g, 0, g.F, s);
  const { relic } = g.supply;
  g.stack = [{ t: "plunder" } as never];
  g.apply({ kind: "plunder" } as never);
  assert.deepEqual([stow(g), g.supply.relic], [["hoard"], relic - 1]);
  // Growing Discontent: the last Relic comes from the card once
  g = pirate();
  battle(g, 0, g.F, planet(g, "relic"));
  g.discontent = ["relic"];
  g.supply.relic = 0;
  g.stack = [{ t: "plunder" } as never];
  g.apply({ kind: "plunder" } as never);
  assert.deepEqual([stow(g), g.supply.relic, g.discontent], [["hoard"], 0, []]);
});

test("Nectar Dealer's swap and Highborn's gains offer Arsenal Keepers a Weapon", () => {
  const g = start({ halls: true });
  g.players[0].guild = [card("F1503")];
  g.players[0].slots[0] = "fuel";
  g.players[1].slots[0] = "weapon";
  g.stack = [{ t: "barter", seat: 0 } as never];
  g.apply({ kind: "barter", give: "fuel", take: "weapon", from: 1 } as never);
  assert.deepEqual([stow(g), g.players[0].slots[0]], [["arsenal"], null]);
  g.stack = [{ t: "hoard", seat: 0 }];
  const { weapon } = g.supply;
  g.apply({ kind: "gain", resource: "weapon" });
  assert.deepEqual([stow(g), g.supply.weapon, g.players[0].extra], [["arsenal"], weapon - 1, []]);
});

test("Growing Discontent takes Tycoon's Charm's discards", () => {
  const g = start({ kit: true, halls: true });
  g.discontent = [];
  g.players[0].slots[0] = "fuel";
  g.supply.fuel = 0;
  g.stack = [{ t: "charm", seat: 0, n: 1 } as never];
  assert.ok(!g.options(g.stack[0])!.some((c) => c.kind === "charm" && c.gain === "fuel"));
  g.apply({ kind: "charm", give: "fuel", gain: "relic" });
  assert.deepEqual([g.discontent, g.supply.fuel], [["fuel"], 0]);
});

test('"All" resources reaches the Hoard and the Well', () => {
  // Unstable Harvester: "discards all of their resources"
  const g = start();
  g.players[0].lore = ["F1202", "F1403", "L27"];
  g.hoard = ["fuel", "relic"];
  g.well = 1;
  g.players[0].slots[0] = "weapon";
  g.golems = [{ kind: 3, system: null, awake: true, seat: 0, slot: 1 } as never];
  crisis(g, "F508");
  assert.deepEqual([g.hoard, g.well, g.players[0].slots[0]], [[], 0, null]);
});

test("Ceasefires and Anger spend what the Hoard and the Well hold", () => {
  const g = start();
  g.players[0].lore = ["F1202", "F1403"];
  g.hoard = ["weapon"];
  g.well = 2;
  const s = planet(g, "relic");
  g.peace = Array(6).fill(true);
  assert.ok(g.mayHarm(0, s, [1]));
  g.ceasefire(0, s, [1]);
  assert.deepEqual([g.hoard, g.peace[cluster(s)]], [[], false]);
  const anger = { t: "anger", seat: 0, rolled: 0 } as const;
  assert.equal(g.options(anger as never)!.length, 5);
  g.stack = [anger as never];
  g.apply({ kind: "angered", cluster: 2 });
  assert.equal(g.well, 0);
});

test("the Magnate exports in Act I only", () => {
  const g = start();
  g.players[1].slots.fill("fuel", 0, 3);
  const talks = { t: "talks", seat: 1, passes: 0, made: [0, 0, 0] } as const;
  const exports = () => g.options(talks as never)!.some((c) => c.kind === "export");
  assert.ok(exports());
  g.era = 2;
  assert.ok(!exports());
});

test("a replaced city returns its Seat, and is a new city to tax", () => {
  // "the city is removed, therefore the Seat is returned" (FAQ on F1609)
  const seated = () => {
    const g = start();
    const s = planet(g, "relic");
    g.buildings[s][0] = { owner: 1, kind: "city", damaged: false };
    g.players[1].cities--;
    g.seats[cluster(s)] = [s, 0];
    g.turn!.taxed = [`${s}.0`];
    return { g, s };
  };
  let { g, s } = seated();
  g.deal(1, 0, { a: "cede", system: s, piece: "fresh city" } as never);
  assert.deepEqual([g.buildings[s][0]!.owner, g.seats[cluster(s)], g.turn!.taxed], [0, null, []]);
  ({ g, s } = seated());
  g.stack = [{ t: "freeing", seat: 0 } as never];
  g.apply({ kind: "liberate", system: s, slot: 0 });
  assert.deepEqual([g.buildings[s][0]!.owner, g.seats[cluster(s)], g.turn!.taxed], [g.F, null, []]);
  // Feast Day: "keeping its Seat"
  ({ g, s } = seated());
  g.stack = [{ t: "feast", seat: 0 } as never];
  g.apply({ kind: "feast", cluster: cluster(s) });
  assert.deepEqual([g.buildings[s][0]!.owner, g.seats[cluster(s)], g.turn!.taxed], [0, [s, 0], []]);
});

test("Song of Freedom takes a Cloud City's slot away with it", () => {
  const g = new Game({ players: 3, rng: mulberry32(1) });
  const s = TYPE.indexOf("relic");
  g.buildings[s] = Array(SLOTS[s]).fill(null);
  g.buildings[s].push({ owner: 1, kind: "city", damaged: false });
  g.stack = [{ t: "song", seat: 0 } as never];
  g.apply({ kind: "liberate", system: s, slot: SLOTS[s] });
  assert.equal(g.buildings[s].length, SLOTS[s]);
});

test("destroyed ships go to The Dead Live, on the Twisted Passage too", () => {
  const g = start();
  for (const row of [g.fresh, g.damaged]) row.push(Array(g.fresh[0].length).fill(0));
  for (let s = 0; s < SYSTEMS; s++) g.damaged[s][0] = 0;
  g.damaged[TWISTED][0] = 2;
  const { ships } = g.players[0];
  g.golems = [{ kind: 0, system: null, awake: true, seat: 0, slot: 1 } as never];
  crisis(g, "F511");
  assert.deepEqual([g.damaged[TWISTED][0], g.dead[0], g.players[0].ships], [0, 2, ships]);
});

test("Martyr harms only whom a battle could, at the same price", () => {
  const g = start();
  const s = planet(g, "fuel");
  g.players[0].lore = ["L18"];
  g.fresh[s][0] = g.fresh[s][1] = 1;
  const owners = () => g.actions(0, ["move"]).flatMap((c) => (c.kind === "martyr" && c.system === s ? [c.owner] : []));
  g.regent = [false, true, true];
  assert.deepEqual(owners(), [undefined, 1]);
  g.peace = Array(6).fill(true);
  assert.deepEqual(owners(), [undefined]);
  g.players[0].slots[0] = "weapon";
  g.act(0, { kind: "martyr", system: s, owner: 1 });
  assert.deepEqual([g.peace[cluster(s)], g.players[0].slots[0]], [false, null]);
  // the Truce Law
  g.regent[0] = true;
  g.fresh[s][0] = g.fresh[s][1] = 1;
  g.fresh[s][g.E] = 1;
  assert.deepEqual(owners(), [undefined]);
});

test("Empathy for All: harming Blight, a battle with no hits, and a second Outrage", () => {
  const set = () => {
    const g = start();
    g.laws.push("F1409");
    const s = planet(g, "material");
    g.players[0].slots[0] = "material";
    return { g, s };
  };
  let { g, s } = set();
  g.damaged[s][g.B] = 1;
  g.stack = [{ t: "looms", seat: 0 } as never];
  g.apply({ kind: "purge", cluster: cluster(s) });
  assert.deepEqual([g.players[0].outrage, g.players[0].slots[0]], [["material"], null]);
  for (const outrage of [[], ["material"]] as Resource[][]) {
    ({ g, s } = set());
    g.players[0].outrage = outrage;
    battle(g, 0, 1, s);
    g.stack = [{ t: "outrage" }];
    g.auto(g.stack[0]);
    assert.deepEqual([g.players[0].outrage, g.players[0].slots[0]], [["material"], null]);
  }
});

test('Terror Strike destroys "all damaged pieces", Bunkers, Banners and Cadres too', () => {
  const g = start({ halls: true });
  const s = planet(g, "material");
  g.players[1].outrage = ["material"];
  g.bunkers = [s];
  g.worn = [2];
  g.herald = 2;
  g.banners = [s];
  g.tattered = [s];
  g.cadres = [{ at: s, worn: 2, by: null }];
  g.terror(null);
  assert.deepEqual([g.bunkers, g.worn, g.banners, g.tattered, g.cadres[0].at], [[], [], [], [], null]);
});

test("Pirate Smugglers spares the agent under Tax Collectors, for that tax alone", () => {
  const g = start();
  const s = planet(g, "relic");
  const p = g.players[0];
  g.regent = [true, false, true];
  p.guild = [card("F1205"), card("F106")];
  g.buildings[s][0] = { owner: 1, kind: "city", damaged: false };
  g.players[1].slots[0] = "relic";
  const tax = () => g.act(0, { kind: "tax", system: s, slot: 0 } as never);
  g.fresh[s][1] = 2;
  tax();
  assert.equal(p.captives[1], 0);
  g.fresh[s][1] = 0;
  g.fresh[s][0] = 2;
  tax();
  assert.equal(p.captives[1], 1);
});

test("a Liaison answers a Copy that builds an Upgrade or Free building, or moves Blight", () => {
  const g = start();
  g.turn!.mode = "copy";
  g.players[0].guild = [card("F405")];
  g.act(0, { kind: "raise", system: planet(g, "relic"), piece: "city" });
  assert.ok(g.stack.some((t) => t.t === "liaison"));
});

test("Closed Economy closes Nurture and Tax Riots along with the tax", () => {
  const g = start();
  g.laws.push("F327");
  g.regent = [true, true, true];
  const s = planet(g, "relic");
  g.buildings[s][0] = { owner: 0, kind: "city", damaged: false };
  g.fresh[s][g.E] = 1;
  assert.ok(!g.dues(0).some(([x]) => x === s));
  g.regent[1] = false;
  assert.ok(g.dues(0).some(([x]) => x === s));
  g.turn!.taxed = [`${s}.0`];
  assert.ok(g.dues(0).some(([x]) => x === s));
  assert.deepEqual(g.turn!.taxed, [`${s}.0`]);
});

test("declaring Blightkin isn't declaring Empath: Highborn stays, and Galactic Bards spares no zero marker", () => {
  for (const blightkin of [false, true]) {
    const g = start({ halls: true });
    g.vaults = true as never;
    g.laws.push("F2104");
    g.players[0].guild = [card("KC24"), card("BC18")];
    g.leadNumber = 6;
    g.stack = [{ t: "turn", seat: 0, card: { suit: "aggression", number: 6, pips: 2 }, suit: "aggression", pips: 2, mode: "lead" }];
    g.declare(0, "empath");
    while (g.stack.at(-1)!.t !== "alt") g.stack.pop();
    assert.ok(ids(g, 0).includes("KC24"));
    g.apply(blightkin ? { kind: "alt" } : { kind: "stop" });
    assert.deepEqual([ids(g, 0).includes("KC24"), g.leadNumber], blightkin ? [true, 0] : [false, 6]);
  }
});

test("Warden's Levy returns the ships past its limit", () => {
  const g = start();
  g.fate[0] = "F16";
  g.levy = [0, 1, 0];
  g.scarred = [0, 1, 0];
  g.players[1].ships--;
  const { ships } = g.players[1];
  run(g);
  assert.deepEqual([g.levy[1], g.scarred[1], g.players[1].ships], [0, 0, ships + 1]);
});

test("Forgive takes a Partisan's agent off a Sower of Division slot, as their Favor", () => {
  const g = start();
  g.sown = [{ seat: 2, on: 1, r: "fuel" }];
  g.players[1].outrage = ["fuel"];
  g.deal(1, 0, { a: "forgive", r: "fuel" });
  assert.deepEqual([g.players[1].outrage, g.sown, g.favors[0]], [[], [], [0, 0, 1]]);
});

test("a city that turns Free as its owner gains a Flagship returns its Seat", () => {
  const g = start();
  const s = planet(g, "relic");
  g.buildings[s][0] = { owner: 0, kind: "city", damaged: false };
  g.players[0].cities--;
  g.seats[cluster(s)] = [s, 0];
  g.convert(s, 0, g.F);
  assert.deepEqual([g.buildings[s][0]!.owner, g.seats[cluster(s)]], [g.F, null]);
});

test("discarding every Material reaches a thawed Green Vault", () => {
  const g = start();
  [g.keeper, g.vault] = [0, ["material", "fuel"]];
  assert.equal(g.strip(0, "material"), 1);
  assert.deepEqual(g.vault, ["fuel"]);
});

test("a player who loses slots in the Intermission discards before anyone picks a Fate", () => {
  const g = start();
  const p = g.players[0];
  p.slots = ["fuel", "fuel", "relic", "relic", "weapon", "weapon"];
  g.buildings.forEach((bs, s) => bs.forEach((b, i) => b?.owner === 0 && g.raze(s, i)));
  p.cities = 0;
  const s = planet(g, "relic");
  g.fresh[s][0] = 1;
  g.buildings[s][0] = { owner: 0, kind: "city", damaged: true };
  p.cities = 4;
  p.slots = ["fuel", "fuel", "relic", null, null, null];
  g.stack = [];
  g.intermission();
  const d = run(g)!;
  assert.deepEqual([d.seat, g.stack.at(-1)!.t], [0, "overflow"]);
});

test("a city built as a Flagship Upgrade opens its slots at once", () => {
  const g = start();
  const p = g.players[0];
  p.cities = 5;
  p.slots = ["fuel", "fuel", null, null, null, null];
  p.extra = ["relic"];
  g.flagship[0] = { system: 1, upgrades: Array(6).fill(null), armor: Array(6).fill(null) };
  g.act(0, { kind: "upgrade", slot: 0, armor: false, piece: "city" });
  assert.deepEqual([p.cities, p.slots[2], p.extra], [4, "relic", []]);
});

test("AID04 Collect Demand: Psionic on the Well and resources on the Hoard pay, from any slot", () => {
  const g = start();
  g.first = 0;
  g.govern = ["peace", "war", "escalation"] as typeof g.govern;
  g.players[1].lore = ["F1403"];
  g.well = 1;
  g.stack = [{ t: "demand", seat: 0, from: 1 }];
  let d = g.options(g.stack[0])!;
  assert.deepEqual(d, [{ kind: "demand", resource: "psionic", slot: 7 }]);
  g.apply(d[0]);
  assert.deepEqual([g.well, g.trust], [0, ["psionic"]]);
  g.players[2].lore = ["F1202"];
  g.players[2].slots[0] = "psionic";
  g.hoard = ["fuel", "relic"];
  g.stack = [{ t: "demand", seat: 0, from: 2 }];
  d = g.options(g.stack[0])!;
  assert.equal(d.length, 2);
  g.apply(d.find((c) => c.kind === "demand" && c.resource === "relic")!);
  assert.deepEqual([g.hoard, g.trust], [["fuel"], ["psionic", "relic"]]);
});

test("F1204 Pirate Act II Resolution: spent resources go to Growing Discontent, and the rest return to the supply", () => {
  const g = start({ kit: true, halls: true });
  g.players[0].lore = ["F1202"];
  g.discontent = [];
  g.hoard = ["fuel", "relic"];
  const { fuel, relic } = g.supply;
  g.stack = [{ t: "stash", seat: 0 }];
  g.apply(g.options(g.stack[0])!.find((c) => c.kind === "spend")!);
  while (g.stack.at(-1)!.t !== "stash") g.apply(run(g)!.options.find((c) => c.kind === "stop") ?? run(g)!.options[0]);
  g.apply({ kind: "stop" });
  assert.deepEqual([g.discontent, g.supply.fuel, g.supply.relic], [["fuel"], fuel, relic + 1]);
});

test("F1502 Oath of Peace: its First Regent can't put War on top at the Steward's Act III setup, unless it's there", () => {
  const g = start();
  g.first = 0;
  g.players[0].lore = ["F1502"];
  const policies = () => g.options({ t: "decree", seat: 0 })!.flatMap((c) => (c.kind === "policy" ? [c.policy] : []));
  g.govern = ["peace", "war", "escalation"] as typeof g.govern;
  assert.deepEqual(policies(), ["peace", "escalation"]);
  g.govern = ["war", "peace", "escalation"] as typeof g.govern;
  assert.equal(policies().length, 3);
});

test("F405 and F408 Liaisons: a Copied Resettle is a build, and a Copied Bargain one secure", () => {
  const g = start();
  g.turn!.mode = "copy";
  g.turn!.suit = "construction";
  g.players[0].guild = [card("F405"), card("F408"), card("F103"), card("F1105")];
  const s = planet(g, "material");
  g.fresh[s][0] = 2;
  g.apply(run(g)!.options.find((c) => c.kind === "resettle")!);
  assert.equal(g.stack.filter((t) => t.t === "liaison").length, 1);
  g.stack = [{ t: "act", seat: 0 }];
  g.turn = { ...g.turn!, suit: "aggression", pips: 3 };
  g.court.forEach((c) => c.agents.fill(0));
  const i = g.court.findIndex((c) => c.card.kind === "guild");
  g.court[i].agents[1] = 1;
  g.apply(run(g)!.options.find((c) => c.kind === "bargain")!);
  assert.deepEqual(
    g.stack.flatMap((t) => (t.t === "liaison" ? [t.resource] : [])),
    ["relic"],
  );
});

test("SP08 Finder: a card it secures in the Prelude waits for a later Prelude", () => {
  const g = start({ kit: true, halls: true });
  g.turn!.prelude = true;
  g.players[0].guild = [card("SP08") ?? HALLS_CARDS.SP08];
  g.power({ t: "when", seat: 0, on: "declare", done: [] } as never, { kind: "use", card: "SP08" });
  assert.deepEqual(g.turn!.secured, [g.players[0].guild.at(-1)!.id]);
});

test("F508 Unstable Harvester leaves the Court as soon as the Harvester is out of play", () => {
  const g = start();
  g.golems = [{ kind: 3, system: 4, seat: null, slot: null, awake: true }] as typeof g.golems;
  const i = g.court.findIndex((c) => c.card.kind === "guild");
  g.court[i] = { card: card("F508"), agents: [0, 1, 0] };
  g.players[1].agents--;
  const { agents } = g.players[1];
  g.shun();
  assert.equal(g.court[i].card.id, "F508");
  g.golems[0].system = null;
  g.shun();
  assert.equal(g.court[i].agents[1], 0);
  assert.notEqual(g.court[i].card.id, "F508");
  assert.deepEqual([g.scrapped.at(-1)!.id, g.players[1].agents], ["F508", agents + 1]);
});

test("An Unstable card takes its Golem off the map, and its Crisis does nothing with the Golem there", () => {
  // F511: "Flip the Warrior to Awake and take it. Discard this card." Its Crisis names "the player with the Warrior".
  const g = start();
  g.golems = [{ kind: 0, system: 4, seat: null, slot: null, awake: false }] as typeof g.golems;
  g.damaged[4][1] = 2;
  g.court[1] = { card: card("F511"), agents: [0, 0, 0] };
  g.crisis(card("F511"));
  assert.equal(g.damaged[4][1], 2);
  g.secured(1, card("F511"), 1);
  assert.deepEqual([g.golems[0].seat, g.golems[0].system, g.golems[0].awake, g.courtDiscard.at(-1)!.id], [1, null, true, "F511"]);
});

test("F508 Unstable Harvester discards a resource waiting for a slot", () => {
  // "The player with the Harvester discards all of their resources."
  const g = start();
  g.golems = [{ kind: 3, system: null, awake: true, seat: 0, slot: 1 }] as typeof g.golems;
  g.players[0].extra = ["fuel"];
  const { fuel } = g.supply;
  crisis(g, "F508");
  assert.deepEqual([g.players[0].extra, g.supply.fuel], [[], fuel + 1]);
});

test("F2204 The Dead Live: ships on Blight Hunger go fresh to the Twisted Passage after scoring", () => {
  const g = start();
  g.era = 3;
  g.fate[0] = "F22";
  g.thirdSetup(0);
  g.hunger = [];
  g.hunger[2] = [0, 0, 0, 0];
  g.hunger[2][0] = 3;
  const [ships, there] = [g.players[2].ships, g.fresh[TWISTED][2]];
  g.players.forEach((p) => p.trophies.forEach((t) => t.fill(0)));
  g.dead = [];
  g.endChapter();
  assert.deepEqual([g.players[2].ships, g.fresh[TWISTED][2] - there, g.hunger], [ships, 3, []]);
});

test("F109 Empire Falls: every Regent leaves at once, and only the First Regent pays for the Trust", () => {
  const g = start();
  g.first = 0;
  g.players.forEach((p) => (p.power = 10));
  g.trust = ["fuel", "relic"];
  const { fuel, relic } = g.supply;
  g.court[0].card = card("F109");
  g.rolled = { ...g.rolled, symbol: 1 };
  g.crisis(g.court[0].card);
  assert.deepEqual([g.regent, g.first, g.trust], [[false, false, false], null, []]);
  assert.deepEqual(
    g.players.map((p) => p.power),
    [8, 10, 10],
  );
  assert.deepEqual([g.supply.fuel, g.supply.relic], [fuel + 1, relic + 1]);
});

const board = (g: Campaign, seat: number) => [...g.players[seat].slots, ...g.players[seat].extra].filter((r) => r !== null);
/** Seat 0 with a Psionic on the Well of Empathy, a Fuel on the Pirate Hoard and a bare board. */
function stocked(options: { kit?: boolean; halls?: boolean } = {}) {
  const g = start(options);
  g.players[0].lore = ["F1403", "F1202"];
  g.well = 1;
  g.hoard = ["fuel"];
  g.supply.psionic--;
  g.supply.fuel--;
  return g;
}

test("F1202 Pirate Hoard: Relic Fence discards a resource held on a card, and the player picks which", () => {
  const g = stocked();
  const p = g.players[0];
  p.guild = [card("BC24")];
  p.slots[0] = "material";
  g.supply.material--;
  g.lead = { suit: "administration", number: 2 } as Game["lead"];
  const fence = () => g.preludes(0).filter((c) => c.kind === "prelude" && c.card === "BC24" && !c.empty);
  assert.deepEqual(
    fence().map((c) => c.kind === "prelude" && g.loot(0, c.slot!)),
    ["material", "psionic", "fuel"],
  );
  const { fuel, relic } = g.supply;
  g.prelude(0, { kind: "prelude", card: "BC24", slot: HOARD });
  assert.deepEqual([g.hoard, g.well, p.slots[0], g.supply.fuel, g.supply.relic], [[], 1, "material", fuel + 1, relic - 1]);
});

test("F1503 Arsenal Keepers: its frozen Weapons can't pay for a Cloud City, and the Hoard's can", () => {
  const g = stocked();
  const s = planet(g, "weapon");
  const p = g.players[0];
  p.lore = ["L09", "F1202"];
  p.guild = [card("F1503")];
  p.slots = p.slots.map(() => null);
  g.arsenal = 1;
  g.fresh[s][0] = 1;
  g.buildings[s] = Array.from({ length: SLOTS[s] }, () => ({ owner: 1, kind: "city", damaged: false }));
  const clouds = () => g.actions(0, ["build"], true).filter((c) => c.kind === "build" && c.cloud && c.system === s);
  assert.deepEqual(clouds(), []);
  g.hoard = ["weapon"];
  assert.deepEqual(clouds(), [{ kind: "build", system: s, piece: "city", cloud: true, slot: HOARD }]);
  assert.match(describe(g, 0, clouds()[0]), /paying weapon on the Pirate Hoard/);
  g.act(0, clouds()[0]);
  assert.deepEqual([g.hoard, g.arsenal], [[], 1]);
});

test("BC23 Trade takes from the Rival's Well of Empathy and gives from the Pirate Hoard", () => {
  const g = start();
  const s = planet(g, "psionic");
  g.players[0].guild = [card("BC23")];
  g.players[0].lore = ["F1202"];
  g.players[1].lore = ["F1403"];
  [g.hoard, g.well] = [["fuel"], 1];
  g.fresh[s][0] = 3;
  g.buildings[s][0] = { owner: 1, kind: "city", damaged: false };
  const trades = g.actions(0, ["tax"], true).filter((c) => c.kind === "trade");
  assert.deepEqual(trades, [{ kind: "trade", system: s, slot: 0, give: "fuel", from: WELL, pay: HOARD }]);
  assert.equal(describe(g, 0, trades[0]).includes("fuel on the Pirate Hoard"), true);
  g.act(0, trades[0]);
  assert.deepEqual([g.hoard, g.well, board(g, 0), board(g, 1)], [[], 0, ["psionic"], ["fuel"]]);
});

test("A Summit deal gives a resource held on a card, and forcing it costs its keys in Favors", () => {
  const g = stocked();
  const given = g.deals(0, 1).filter((d) => d.a === "resource");
  assert.deepEqual(given, [
    { a: "resource", slot: WELL },
    { a: "resource", slot: HOARD },
  ]);
  assert.deepEqual(
    given.map((d) => g.price(0, d)),
    [2, 2],
  );
  g.deal(0, 1, given[1]);
  assert.deepEqual([g.hoard, board(g, 1)], [[], ["fuel"]]);
});

test("Tycoon's Charm discards each Material and Fuel on the Pirate Hoard", () => {
  const g = stocked();
  g.players[0].lore = ["L28", "F1202"];
  g.hoard = ["fuel", "fuel"];
  g.live = (a) => a === "tycoon";
  assert.ok(g.preludes(0).some((c) => c.kind === "prelude" && c.card === "L28" && !c.clear));
  g.prelude(0, { kind: "prelude", card: "L28" });
  assert.equal((g.stack.at(-1) as { n?: number }).n, 2);
  g.apply(g.decision()!.options.find((c) => c.kind === "charm" && c.gain === "relic")!);
  assert.deepEqual([g.hoard, board(g, 0)], [["fuel"], ["relic"]]);
});

test("Uncover, Endow and the Machine's Expand spend resources held on cards", () => {
  const g = stocked();
  g.players[0].lore.push("F902");
  const s = planet(g, "material");
  const gate = s - (s % 4);
  const types = [TYPE[gate + 1], TYPE[gate + 2], TYPE[gate + 3]];
  g.flagship[0] = { system: s, upgrades: Array(6).fill(null), armor: Array(6).fill(null) } as never;
  const out: Choice[] = [];
  g.uncoverable(0, out);
  assert.deepEqual(
    out.map((c) => c.kind === "clue" && g.loot(0, c.slot)),
    (["psionic", "fuel"] as const).filter((r) => !types.includes(r)),
  );
  assert.deepEqual(
    g.items(0).map(([c]) => g.loot(0, c.k)),
    ["fuel", "psionic"],
  );
  g.stack = [{ t: "endow", seat: 0 }];
  g.trust = [];
  g.apply({ kind: "endow", resource: "fuel", slot: HOARD });
  assert.deepEqual([g.trust, g.hoard], [["fuel"], []]);
});

// The user ruled on 2026-12-28: the player picks which copy a payment takes, when the copies cost a raid different keys
test("a payment offers each copy whose raid cost differs", () => {
  // slots 0 to 3 cost 3 keys, 1, 1 and 2
  const paying = (r: Resource) => {
    const g = start();
    g.players[0].slots = [r, r, r, r, null, null];
    return g;
  };
  let g = paying("fuel");
  g.stack = [{ t: "endow", seat: 0 }];
  const endow = g.decision()!.options.filter((c) => c.kind === "endow");
  assert.deepEqual(
    endow.map((c) => describe(g, 0, c)),
    ["Endow fuel ⚷", "Endow fuel ⚷⚷", "Endow fuel ⚷⚷⚷"],
  );
  g.apply(endow[1]);
  assert.deepEqual(g.players[0].slots, ["fuel", "fuel", "fuel", null, null, null]);
  g = paying("psionic");
  assert.deepEqual(
    g.givable(0).map(([k]) => k),
    [1, 3, 0],
  );
  assert.deepEqual(
    g.items(0).map((group) => group.map((c) => c.k)),
    [[1, 3, 0]],
  );
  g.laws.push("F1411");
  g.players[1].outrage = ["fuel"];
  const slots = (t: Task) => g.options(t)!.flatMap((c) => (c.kind === "absolve" || c.kind === "pledge" ? [c.slot] : []));
  assert.deepEqual(slots({ t: "order", seat: 0, left: false, revived: false }), [1, 3, 0]);
  assert.deepEqual(slots({ t: "pledge", seat: 0, a: "empath" }), [1, 3, 0]);
});

test("Ceasefires and Blight Fury ask which copy pays before anything else happens", () => {
  const war = (slots: (Resource | null)[], hoard: Resource[] = []) => {
    const g = start();
    const s = planet(g, "fuel");
    g.fresh[s][0] = 4;
    g.fresh[s][1] = 2;
    g.players[0].slots = slots;
    g.players[0].guild = [card("BC13")];
    if (hoard.length) g.players[0].lore = ["F1202"];
    g.hoard = hoard;
    g.peace = Array(6).fill(true);
    g.turn = { ...g.turn!, seat: 0, suit: "aggression", pips: 2, prelude: false };
    g.stack = [{ t: "act", seat: 0 }];
    const rng = g.rng;
    g.rng = () => assert.fail("no dice before the payment");
    g.apply({ kind: "battle", system: s, defender: 1, assault: 0, skirmish: 4, raid: 0 });
    const d = g.decision()!;
    g.rng = rng;
    return { g, d, labels: d.options.map((c) => describe(g, 0, c)) };
  };
  const { g: w, d: which, labels } = war(["weapon", "weapon", null, null, null, null]);
  assert.deepEqual(labels, ["Spend the weapon in my slots ⚷", "Spend the weapon in my slots ⚷⚷⚷"]);
  assert.deepEqual([w.battle, w.turn!.pips], [null, 2]);
  w.apply(which.options[0]);
  assert.deepEqual([w.players[0].slots.slice(0, 2), w.turn!.pips, w.peace.filter((x) => !x).length], [["weapon", null], 1, 1]);
  assert.equal(w.stack.find((t) => t.t === "reroll")?.max ?? 0, 2, "Skirmishers counts the Weapon left");
  // a copy on a card is a choice too. Arsenal Keepers' is frozen, so its holder "cannot remove" it (13.3.1)
  const { g: k, d: kept, labels: both } = war(["weapon", null, null, null, null, null], ["weapon"]);
  assert.deepEqual(both, ["Spend the weapon in my slots", "Spend the weapon on the Pirate Hoard"]);
  k.apply(kept.options[1]);
  assert.deepEqual([k.hoard, k.players[0].slots[0]], [[], "weapon"]);
  const g = start();
  let d;
  g.players[0].slots = ["psionic", "psionic", null, "psionic", null, null];
  g.stack = [
    { t: "act", seat: 0 },
    { t: "anger", seat: 0, rolled: 0 },
  ];
  g.apply({ kind: "angered", cluster: 2 });
  for (const slot of [1, 3]) {
    d = g.decision()!;
    g.apply(d.options.find((c) => c.kind === "extort" && c.slot === slot)!);
  }
  assert.deepEqual([g.players[0].slots, g.stack.at(-1)!.t], [["psionic", null, null, null, null, null], "fury"]);
});

test("a raid's steal from a card leaves the rest of its keys to spend", () => {
  for (const card of ["F1403", "F1202", "F1503"]) {
    const g = start();
    if (card === "F1503") g.players[1].guild = [CAMPAIGN_CARDS.get(card)!];
    else g.players[1].lore = [card];
    [g.well, g.hoard, g.arsenal] = [2, ["relic", "relic"], 2];
    const s = planet(g, "fuel");
    g.fresh[s][0] = 1;
    battle(g, 0, 1, s);
    g.stack = [{ t: "raid", keys: 4 }];
    const steal = () => run(g)?.options.find((c) => c.kind === "steal");
    g.apply(steal()!);
    assert.deepEqual(
      g.stack.find((t) => t.t === "raid"),
      { t: "raid", keys: 2 },
      card,
    );
  }
});

test("A steal and a Summit offer one copy of a resource for each raid cost", () => {
  const g = start();
  const q = g.players[1];
  q.guild = [];
  // raid costs 3, 1, 1, 2, 1, 3
  q.slots = ["relic", "relic", "relic", null, null, null];
  const wanted = [0, 1];
  const slots = (cs: Choice[]) => cs.flatMap((c) => (c.kind === "steal" && c.from === 1 ? [c.slot] : []));
  const rob: Task = { t: "rob", seat: 0, what: "relic", n: 1, optional: false };
  g.stack = [rob];
  assert.deepEqual(slots(g.options(rob)!), wanted);
  assert.deepEqual(
    wanted.map((slot) => describe(g, 0, { kind: "steal", from: 1, slot })),
    ["Steal relic from seat 2 ⚷⚷⚷", "Steal relic from seat 2 ⚷"],
  );
  const resources = (parts: { by: number; d: Deal }[]) => g.beside(1, 0, parts).flatMap((d) => (d.a === "resource" ? [d.slot] : []));
  assert.deepEqual(resources([]), wanted);
  // the copy in the proposal leaves the next one at its cost
  assert.deepEqual(resources([{ by: 1, d: { a: "resource", slot: 1 } }]), [0, 2]);
  assert.deepEqual(resources([1, 2].map((slot) => ({ by: 1, d: { a: "resource", slot } }))), [0]);
});
