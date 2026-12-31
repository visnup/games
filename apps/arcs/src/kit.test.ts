import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { test } from "node:test";

process.env.KIT = "1";
const { Campaign } = await import("./campaign.ts");
const { describe } = await import("./describe.ts");
const { CAMPAIGN_CARDS, CAMPAIGN_COURT, COUNCIL, FATE_CARDS } = await import("./fates.ts");
const { AGENT, face, mulberry32, SHIP } = await import("./game.ts");

test("Campaign Kit One: random campaigns play all three Acts, and every piece stays accounted for", () => {
  const r = spawnSync(process.execPath, ["--test", "--test-name-pattern", "^random campaigns", "src/campaign.test.ts"], { env: { ...process.env, KIT: "1", NODE_TEST_CONTEXT: undefined }, encoding: "utf8" });
  assert.equal(r.status, 0, r.stdout);
  // node skips a nested run, and passes, while NODE_TEST_CONTEXT is set
  assert.match(r.stdout, /pass 1\b/);
});

function start() {
  const g = new Campaign({ players: 3, rng: mulberry32(7), first: 0, fates: ["F2", "F3", "F6"] });
  for (let d = g.decision()!; g.stack.at(-1)!.t !== "lead"; d = g.decision()!) g.apply(d.options[0]);
  return g;
}

test("Campaign Kit One: a Regent who secures the Council takes no Regent Captives and may take the First Regent title before the Summit", () => {
  const g = start();
  g.regent = [true, false, true];
  g.first = 2;
  const i = g.court.findIndex((c) => c.card.kind === "council");
  g.court[i].agents = [1, 0, 2];
  const agents = g.players[2].agents;
  g.take(0, i, "captives");
  assert.equal(g.players[0].captives[2], 0);
  assert.equal(g.players[2].agents, agents + 2);
  g.stack = [{ t: "council", seat: 0 }];
  const d = g.decision()!;
  assert.equal(g.stack.at(-1)!.t, "throne");
  g.apply(d.options.find((c) => c.kind === "enlist")!);
  assert.equal(g.first, 0);
  assert.equal(g.stack.at(-1)!.t, "call");
});

test("Campaign Kit One: an Outlaw who secures the Council steals up to the chapter's number of resources from the Trust", () => {
  const g = start();
  g.regent = [true, false, false];
  g.first = 0;
  g.chapter = 2;
  g.trust = ["fuel", "fuel", "material"];
  g.players[1].slots = g.players[1].slots.map(() => null);
  g.tucked = 1;
  g.court = g.court.filter((c) => c.card !== COUNCIL);
  g.stack = [{ t: "council", seat: 1 }];
  for (let k = 0; k < 2; k++) {
    const d = g.decision()!;
    assert.equal(g.stack.at(-1)!.t, "loot");
    g.apply(d.options.find((c) => c.kind === "loot")!);
  }
  assert.equal(g.trust.length, 1);
  assert.notEqual(g.stack.at(-1)!.t, "loot");
});

test("Campaign Kit One: Guild Envoys Convene buries unagented Guild cards by the event die, then each player with more Guild cards than agents discards one", () => {
  const g = start();
  const guilds = g.court.filter((c) => c.card.kind === "guild");
  assert.ok(guilds.length >= 2);
  g.court.forEach((c) => (c.agents = c.agents.map(() => 0)));
  const last = g.court.findLast((c) => c.card.kind === "guild")!.card;
  const before = g.court.map((c) => c.card);
  g.rolled.symbol = 1;
  g.stack = [{ t: "envoys" }];
  g.decision();
  assert.ok(!g.court.some((c) => c.card === last));
  // the replacement takes the same spot
  assert.deepEqual(
    g.court.flatMap((c, i) => (c.card === before[i] ? [] : [i])),
    [before.indexOf(last)],
  );
});

test("Campaign Kit One: Petition Council is a Summit deal with the First Regent's consent, forced by one of their Favors, and impossible with no First Regent", () => {
  const g = start();
  g.regent = [true, false, false];
  g.first = 0;
  g.session = false;
  g.favors[1][0] = 1;
  assert.ok(g.deals(0, 1).some((d) => d.a === "petition"));
  g.stack = [{ t: "order", seat: 1, left: false, revived: false }];
  let options = g.options(g.stack.at(-1)!)!;
  assert.ok(!options.some((c) => c.kind === "petition"));
  g.apply(options.find((c) => c.kind === "force" && c.deal.a === "petition")!);
  assert.equal(g.session, true);
  assert.equal(g.favors[1][0], 0);
  g.first = null;
  g.regent = [false, false, false];
  g.session = false;
  g.stack = [{ t: "order", seat: 0, left: false, revived: false }];
  options = g.options(g.stack.at(-1)!) ?? [];
  assert.ok(!options.some((c) => c.kind === "petition" || (c.kind === "force" && c.deal.a === "petition")));
});

test("Campaign Kit One: Judge's Chosen takes first place on a tie for first only while ambitions score", () => {
  const g = start();
  g.chosen = 1;
  g.markers.forEach((m, i) => (m.box = i ? null : "tycoon"));
  g.count = (_, seat) => (seat === 0 ? 0 : 3);
  assert.deepEqual(g.places("tycoon").slice(0, 3), [0, 2, 2]);
  assert.equal(g.winning(1), false);
  const before = g.players.map((p) => p.power);
  g.endChapter();
  assert.ok(g.players[1].power - before[1] > g.players[2].power - before[2]);
});

test("Campaign Kit One: F2404 Judge's Chosen tied for first in Tyrant has won it, so the Hegemon's grand ambition fails", () => {
  // Objective F1011B: "No Rival won the Tyrant ambition."
  for (const chosen of [1, null]) {
    const g = start();
    g.era = 3;
    g.fate = ["F10", "F3", "F24"];
    g.chosen = chosen;
    g.markers.forEach((m, i) => (m.box = i ? null : "tyrant"));
    g.count = (_, seat) => (seat === 0 ? 0 : 3);
    const power = g.players[0].power;
    g.endChapter();
    assert.equal(g.players[0].power > power, chosen === null);
  }
});

test("Campaign Kit One: F1403 Well of Empathy returns Trophies taken defending or outside battle, each for a Psionic", () => {
  // "If you take Trophies, return them and gain 1 Psionic for each Trophy returned unless you were attacking."
  for (const defending of [true, false]) {
    const g = start();
    const [p, q] = g.players;
    p.lore = ["F1403"];
    g.battle = defending ? { attacker: 1, defender: 0, system: 0, roll: face(""), razed: [], fresh: true, assaults: 0, assault: null, imperial: false, guard: false } : null;
    const ships = q.ships;
    const supply = g.supply.psionic;
    g.trophy(0, 1, SHIP);
    assert.deepEqual([p.trophies[1][SHIP], q.ships, g.supply.psionic], [0, ships + 1, supply - 1]);
  }
});

test("Campaign Kit One: F1403 an attacking Pacifist keeps their Trophies and gains no Psionic", () => {
  const g = start();
  const [p, q] = g.players;
  p.lore = ["F1403"];
  g.battle = { attacker: 0, defender: 1, system: 0, roll: face(""), razed: [], fresh: true, assaults: 0, assault: null, imperial: false, guard: false };
  const ships = q.ships;
  const supply = g.supply.psionic;
  g.trophy(0, 1, SHIP);
  assert.deepEqual([p.trophies[1][SHIP], q.ships, g.supply.psionic], [1, ships, supply]);
});

test("Campaign Kit One: with an Outlaw title and the Council at a round's end, the initiative holder picks which resolves first", () => {
  for (const now of [true, false]) {
    const g = start();
    g.regent = [true, true, true];
    g.first = 1;
    g.rebels[0] = true;
    g.tucked = 1;
    g.stack = [];
    g.endRound();
    assert.equal(g.stack.at(-1)!.t, "titles");
    g.apply({ kind: "titles", now });
    assert.equal(g.regent[0], !now);
    assert.equal(g.stack.at(-1)!.t, "council");
    g.stack.splice(-1, 1);
    g.decision();
    assert.equal(g.regent[0], false);
  }
});

test("Campaign Kit One: a Rival returns a Favor of the First Regent to force their consent to Becoming a Regent", () => {
  const g = start();
  g.regent = [true, false, false];
  g.first = 0;
  g.favors[1][0] = 1;
  g.stack = [{ t: "order", seat: 1, left: false, revived: false }];
  assert.ok(g.options(g.stack.at(-1)!)!.some((c) => c.kind === "force" && c.from === 0 && c.deal.a === "invite"));
});

test("Campaign Kit One: an Outlaw's Ransack may secure the Council in Session, taking its agents as Trophies, and a Regent's may not", () => {
  const g = start();
  g.regent = [false, true, true];
  g.session = true;
  const i = g.court.findIndex((c) => c.card.kind === "council");
  g.court[i].agents = [0, 2, 0];
  const ransack = (seat: number) => g.options({ t: "ransack", seat, victim: 1 })?.some((c) => c.kind === "ransack" && c.card === i) ?? false;
  assert.equal(ransack(2), false);
  assert.equal(ransack(0), true);
  g.stack = [{ t: "ransack", seat: 0, victim: 1 }];
  g.apply({ kind: "ransack", card: i });
  assert.equal(g.players[0].trophies[1][AGENT], 2);
  assert.equal(g.tucked, 0);
});

test("Campaign Kit One: options and prompts use the cards' own words", async () => {
  const { asks, describe } = await import("./describe.ts");
  const g = start();
  const who = (s: number) => `P${s}`;
  g.stack.push({ t: "rebel", seat: 0 });
  assert.equal(asks(g, who), "Becoming an Outlaw");
  assert.equal(describe(g, 0, { kind: "leave" }), "Place an Outlaw title on my played card");
  g.stack.push({ t: "garrison", seat: 0, regents: [1] });
  assert.match(describe(g, 0, { kind: "requisition", system: 1 }), /^Place a fresh Imperial ship at /);
  assert.equal(asks(g, who), "Policy of Escalation: a starport of P1");
  g.stack.push({ t: "requisition", seat: 0 });
  assert.match(describe(g, 0, { kind: "requisition", system: 1 }), /^Requisition an Imperial ship at /);
  assert.equal(describe(g, 0, { kind: "loot", resource: "weapon" }), "Steal weapon from the Imperial Trust");
  g.stack.push({ t: "fiasco", seat: 0, once: true });
  assert.equal(asks(g, who), "Envoys Protest");
});

test("Edicts resolve by their printed numbers, and each checks its condition when it comes up", async () => {
  const { EDICTS } = await import("./campaign.ts");
  assert.deepEqual(
    EDICTS,
    EDICTS.toSorted((a, b) => a - b),
  );
  // Requisition Ships, 55: "If you're winning a declared ambition"
  const g = start();
  g.laws.push("F703");
  g.has = (seat, id) => id === "F702" && seat === 0;
  let wins = false;
  g.winning = () => wins;
  const from = EDICTS.indexOf(45);
  for (const now of [true, false]) {
    wins = !now;
    g.stack = [{ t: "edicts", rolled: true, at: from }];
    g.auto(g.stack.at(-1)!);
    wins = now;
    g.auto(g.stack.at(-1)!);
    assert.equal(
      g.stack.some((t) => t.t === "ships"),
      now,
    );
  }
});

test("Imperial Quorum: a Regent the Demand makes an Outlaw can't take the Imperial Action", () => {
  const g = start();
  g.regent = [true, true, true];
  g.first = 0;
  g.laws.push("F113");
  g.built = (seat) => (seat === 1 ? 3 : seat === 2 ? 1 : 0);
  g.stack = g.edict(2).filter((t) => t.t === "tops" && t.step === "action");
  g.outlaw(1);
  g.auto(g.stack.at(-1)!);
  assert.deepEqual(g.stack, [{ t: "quorum", seat: 2, step: "action" }]);
});

test("Campaign Kit One: Rogue Admirals' defenders add no Imperial ships that attack", () => {
  for (const imperial of [true, false]) {
    const g = start();
    g.regent = [true, true, true];
    const s = g.fresh.findIndex((row) => row[1] > 0);
    [g.fresh[s][0], g.fresh[s][g.E]] = [3, 2];
    g.stack = [{ t: "lead" }];
    g.act(0, { kind: "battle", system: s, defender: 1, assault: 0, skirmish: 1, raid: 0, ...(imperial && { imperial }) }, false);
    assert.equal(g.battle!.guard, !imperial);
  }
});

test("Campaign Kit One: Well of Empathy returns a Trophy the War Demand takes, and Blight Panic's, but not an attacker's", () => {
  const g = start();
  g.players[0].lore.push("F1403");
  g.regent = [true, true, false];
  g.govern = ["war", ...g.govern.filter((x) => x !== "war")];
  g.players[1].trophies[2][SHIP] = 1;
  let [ships, psionic] = [g.players[2].ships, g.supply.psionic];
  g.stack = [{ t: "demand", seat: 0, from: 1 }];
  g.apply({ kind: "claim", what: "trophy", of: 2, k: SHIP });
  assert.deepEqual([g.players[0].trophies[2][SHIP], g.players[2].ships, g.supply.psionic], [0, ships + 1, psionic - 1]);
  const s = 4 * [0, 1, 2, 3, 4, 5].find((c) => !g.blocked[4 * c])!;
  for (const attacking of [false, true]) {
    for (let x = s; x < s + 4; x++) g.damaged[x][g.B] = 0;
    g.damaged[s][g.B] = 1;
    [ships, psionic] = [g.blight, g.supply.psionic];
    if (attacking) g.battle = { attacker: 0, defender: 1, system: s, roll: face(""), razed: [], fresh: true, assaults: 0, assault: null, imperial: false, guard: false };
    g.stack = [{ t: "looms", seat: 0, keep: true }];
    g.apply({ kind: "purge", cluster: s >> 2 });
    assert.deepEqual([g.players[0].trophies[g.B][SHIP], g.blight, g.supply.psionic], attacking ? [1, ships, psionic] : [0, ships + 1, psionic - 1]);
  }
});

test("Campaign Kit One: Judge's Chosen takes first place in a tied Edenguard, and still ties for the Judge", () => {
  const g = start();
  g.era = 3;
  g.chosen = 1;
  g.markers.forEach((m, i) => (m.box = i ? null : "edenguard"));
  const [{ first, second }] = g.markers;
  g.edenguard = (seat) => (seat ? 3 : 1);
  const before = g.players.map((p) => p.power);
  g.endChapter();
  assert.deepEqual(
    g.players.map((p, i) => p.power - before[i]),
    [0, first + g.bonus(g.players[1]), second],
  );
  assert.equal(g.eden[1], 1);
  assert.equal(g.ties, 1);
});

test("the Pirate chooses which of their two statements to declare, and an agent on any Rumor is a piece in its system", () => {
  const g = start();
  g.era = 3;
  g.fate[0] = "F12";
  g.haven = 1;
  g.hoard = ["fuel", "relic"];
  for (const x of [g.fresh, g.damaged]) x[1].fill(0);
  g.buildings[1] = g.buildings[1].map(() => null);
  g.fresh[1][0] = 1;
  assert.deepEqual(g.grand(0), [true, true]);
  g.stack = [{ t: "endChapter" }];
  g.auto(g.stack.at(-1)!);
  assert.equal(g.stack.at(-1)!.t, "laugh");
  assert.equal(g.options(g.stack.at(-1)!)!.length, 4);
  g.apply({ kind: "laugh", says: [false, true] });
  assert.deepEqual(g.laughs, [false, true]);
  g.rumors = [{ system: 1, says: "false", up: false, agents: [0, 1, 0] }];
  assert.deepEqual(g.grand(0), [false, true]);
  assert.ok(g.present(1, 1));
});

test("a Rival's log hides where the Pirate Haven and the Portal are, and which Rumors are True", async () => {
  const { faceDown } = await import("./describe.ts");
  const g = start();
  const who = (s: number) => `P${s}`;
  assert.equal(faceDown(g, { kind: "haven", system: 5 }, 1, who), "Hide the Pirate Haven");
  assert.equal(faceDown(g, { kind: "portal", system: 5 }, 1, who), "Hide the Portal");
  const spread = (says: "cluster" | "false") => faceDown(g, { kind: "spread", system: 5, says }, 1, who);
  assert.match(spread("cluster")!, /^Place a Rumor at /);
  assert.equal(spread("cluster"), spread("false"));
});

test("Campaign Kit One: the Peacekeeper picks the gates when Peace Dividends runs short of ships", () => {
  const g = start();
  g.fate[0] = "F15";
  g.peace = Array.from({ length: 6 }, (_, c) => !g.blocked[4 * c]);
  g.players[0].ships = 1;
  g.stack = [{ t: "edict", id: "F1510" }];
  g.auto(g.stack.at(-1)!);
  const options = g.options(g.stack.at(-1)!)!;
  assert.equal(options.length, g.peace.filter(Boolean).length);
  assert.ok(options.every((c) => c.kind === "parade"));
  g.apply(options.at(-1)!);
  assert.equal(g.players[0].ships, 0);
  assert.equal(g.options(g.stack.at(-1)!), null);
});

test("the player with initiative orders the Regents when War's Weapons run short", () => {
  const g = start();
  g.regent = [true, true, true];
  g.govern = ["war", ...g.govern.filter((x) => x !== "war")];
  g.supply.weapon = 1;
  g.trust = [];
  g.initiative = 1;
  g.stack = [{ t: "imperial", seat: 0 }];
  g.auto(g.stack.at(-1)!);
  assert.deepEqual([g.stack.at(-1)!.t, (g.stack.at(-1) as { seat: number }).seat], ["arms", 1]);
  g.apply({ kind: "anoint", seat: 2 });
  assert.equal(g.supply.weapon, 0);
  assert.ok(!g.stack.some((t) => t.t === "arms" && g.options(t)));
});

test("Campaign Kit One: Govern with Authority plays as printed, with no Probate", () => {
  const g = start();
  g.regent = [true, true, true];
  g.laws.push("F124");
  g.govern = ["peace", ...g.govern.filter((x) => x !== "peace")];
  g.players[1].slots = g.players[1].slots.map((_, i) => (i ? null : "weapon"));
  g.players[1].agents = 0;
  g.stack = [{ t: "demand", seat: 0, from: 1 }];
  assert.deepEqual(g.options(g.stack.at(-1)!), [{ kind: "stop" }, { kind: "exile" }]);
  g.apply({ kind: "exile" });
  assert.equal(g.regent[1], false);
});

test("Campaign Kit One: a Monopoly's holder may consent to a forced Transfer Resource, and a Favor returns only then", () => {
  for (const accept of [true, false]) {
    const g = start();
    g.monopolies = Array(5).fill(null);
    g.monopolies[1] = 2;
    g.players[1].slots = g.players[1].slots.map(() => null);
    g.players[1].slots[0] = "fuel";
    g.favors[0][1] = 3;
    g.stack = [
      { t: "talks", seat: 0, passes: 0, made: [0, 0, 0], caller: 0, had: [0, 3, 0] },
      { t: "order", seat: 0, left: false, revived: false },
    ];
    const force = () => g.options(g.stack.at(-1)!)!.find((c) => c.kind === "force" && c.deal.a === "resource");
    g.apply(force()!);
    assert.deepEqual([g.stack.at(-1)!.t, g.favors[0][1]], ["consent", 3]);
    g.apply({ kind: "answer", accept });
    assert.equal(g.favors[0][1] < 3, accept);
    assert.equal(g.players[1].slots[0], accept ? null : "fuel");
    assert.equal(force(), undefined);
  }
});

test("Campaign Kit One: the caller forces a pieceless Summit action any time, never with a Favor gained in this Summit", () => {
  const g = start();
  g.regent = [false, true, false];
  g.first = 1;
  g.session = false;
  g.favors[0][1] = 1;
  const forced = (had: number, seat = 0) => {
    g.stack = [{ t: "talks", seat, passes: 0, made: [0, 0, 0], caller: 0, had: [0, had, 0] }];
    return g.options(g.stack[0])!.flatMap((c) => (c.kind === "force" ? [c.deal.a] : []));
  };
  assert.deepEqual(forced(0), []);
  assert.deepEqual(forced(1).toSorted(), ["invite", "petition"]);
  // the First Regent needs nobody else's consent to Petition
  assert.deepEqual(forced(1, 1), []);
  assert.ok(g.options(g.stack[0])!.some((c) => c.kind === "petition"));
  g.stack.push({ t: "order", seat: 0, left: false, revived: false });
  assert.ok(!g.options(g.stack.at(-1)!)!.some((c) => c.kind === "force" && (c.deal.a === "favor" || c.deal.a === "owed")));
});

/** What seat 0 can force seat 1 to replace, with seat 1's only pieces in system 1, and 20 Favors. */
function forcing(setup: (g: ReturnType<typeof start>) => void) {
  const g = start();
  for (const x of [g.fresh, g.damaged]) for (const row of x) row[1] = 0;
  g.buildings = g.buildings.map((bs) => bs.map((b) => (b?.owner === 1 ? null : b)));
  g.court.forEach((c) => (c.agents[1] = 0));
  g.favors[0][1] = 20;
  setup(g);
  g.stack = [
    { t: "talks", seat: 0, passes: 0, made: [0, 0, 0], caller: 0, had: [0, 20, 0] },
    { t: "order", seat: 0, left: false, revived: false },
  ];
  const forced = g.options(g.stack.at(-1)!)!.filter((c) => c.kind === "force" && (c.deal.a === "cede" || c.deal.a === "delegate"));
  return { g, forced };
}

// The user ruled on 2026-12-28: "must replace all" does the maximum possible (22.3.4), since "You cannot replace your last ship on the map" is absolute (22.4.2).
test("Campaign Kit One: a forced Cede System spares only the last ship, wherever the others are", () => {
  const alone = forcing((g) => (g.fresh[1][1] = 1));
  assert.deepEqual(alone.forced, []);
  const { g, forced } = forcing((g) => {
    g.fresh[1][1] = 3;
    g.buildings[1] = [{ owner: 1, kind: "city", damaged: false }];
  });
  assert.equal(forced.length, 1);
  assert.match(describe(g, 0, forced[0]), /^Return 3 Favors .*all their pieces at .* except a ship$/);
  const mine = g.fresh[1][0];
  g.apply(forced[0]);
  assert.deepEqual([g.fresh[1][1], g.fresh[1][0], g.buildings[1][0]!.owner, g.favors[0][1]], [1, mine + 2, 0, 17]);
  const elsewhere = forcing((g) => ([g.fresh[1][1], g.fresh[2][1]] = [3, 1]));
  elsewhere.g.apply(elsewhere.forced.find((c) => c.kind === "force" && c.deal.a === "cede" && c.deal.system === 1)!);
  assert.deepEqual([elsewhere.g.fresh[1][1], elsewhere.g.favors[0][1]], [0, 17]);
});

test("Campaign Kit One: the caller picks which ship a forced Cede System spares", () => {
  const both = () => forcing((g) => ([g.fresh[1][1], g.damaged[1][1]] = [1, 1]));
  const left = both().forced.map((_, i) => {
    const { g, forced } = both();
    g.apply(forced[i]);
    return [g.fresh[1][1], g.damaged[1][1]];
  });
  assert.deepEqual(left, [
    [0, 1],
    [1, 0],
  ]);
});

test("Campaign Kit One: a force short of the caller's pieces replaces as many as it can", () => {
  const { g, forced } = forcing((g) => {
    [g.fresh[1][1], g.fresh[2][1]] = [2, 1];
    g.buildings[1] = [{ owner: 1, kind: "city", damaged: false }];
    [g.players[0].ships, g.players[0].cities] = [1, 0];
  });
  g.apply(forced.find((c) => c.kind === "force" && c.deal.a === "cede" && c.deal.system === 1)!);
  assert.deepEqual([g.fresh[1][1], g.buildings[1][0]!.owner, g.players[0].ships, g.favors[0][1]], [1, 1, 0, 19]);
  const court = forcing((g) => {
    g.court[0].agents[1] = 3;
    g.players[0].agents = 2;
  });
  assert.match(describe(court.g, 0, court.forced[0]), /^Return 2 Favors .* except 1$/);
  const mine = court.g.court[0].agents[0];
  court.g.apply(court.forced[0]);
  assert.deepEqual([court.g.court[0].agents[1], court.g.court[0].agents[0], court.g.players[0].agents, court.g.favors[0][1]], [1, mine + 2, 0, 18]);
});

test("an Outlaw's gate ends a Regent's Catapult, Imperial ships along or not", () => {
  const g = start();
  g.regent = [true, false, true];
  const gate = [0, 4, 8, 12, 16, 20].find((s) => !g.blocked[s])!;
  const from = gate + 1;
  for (const x of [g.fresh, g.damaged]) for (const s of [gate, from]) x[s].fill(0);
  [g.fresh[from][0], g.fresh[from][g.E], g.fresh[gate][1]] = [1, 1, 2];
  g.stack = [];
  g.hop(0, { kind: "move", from, to: gate, fresh: 1, damaged: 0, imperial: [1, 0] }, true, 0);
  assert.ok(!g.stack.some((t) => t.t === "catapult"));
  assert.deepEqual([g.fresh[gate][0], g.fresh[gate][g.E]], [1, 1]);
});

test("Galactic Rifles need 2 hits to damage a Blight", () => {
  for (const [hit, damaged] of [
    [1, 0],
    [3, 1],
  ]) {
    const g = start();
    const s = g.blocked.findIndex((x) => !x);
    [g.fresh[s][g.B], g.damaged[s][g.B]] = [1, 0];
    g.battle = { attacker: 0, defender: g.B, system: s, roll: { ...face(""), hit }, razed: [], fresh: true, assaults: 0, assault: null, imperial: false, guard: false };
    g.stack = [{ t: "volley" }];
    g.auto(g.stack[0]);
    for (let t = g.stack.at(-1); t?.t === "hits"; t = g.stack.at(-1)) {
      const o = g.options(t);
      if (o) g.apply(o[0]);
      else g.auto(t);
    }
    assert.deepEqual([g.fresh[s][g.B], g.damaged[s][g.B]], [1 - damaged, damaged]);
  }
});

test("Campaign Kit One: Regents take no Regent agents from the Council, by Abduct or for the Admiral's objective", () => {
  const g = start();
  g.regent = [true, true, false];
  g.era = 2;
  g.fate[0] = "F7";
  g.objective[0] = 10;
  const i = g.court.findIndex((c) => c.card.kind === "council");
  g.court[i].agents = [0, 1, 1];
  g.stack = [{ t: "lead" }];
  g.act(0, { kind: "abduct", card: i }, false);
  assert.deepEqual(
    [g.court[i].agents, g.players[0].captives.slice(0, 3)],
    [
      [0, 1, 0],
      [0, 0, 1],
    ],
  );
  const before = g.objective[0];
  g.take(0, i, "captives");
  assert.equal(g.objective[0], before);
});

test("Sworn Guardians keep an Outlaw from stealing from the Imperial Trust", () => {
  const g = start();
  g.regent = [false, true, true];
  g.first = 1;
  g.trust = ["relic"];
  const task = { t: "loot", seat: 0, n: 1 } as const;
  assert.ok(g.options(task));
  g.guarded = (seat) => seat === 1;
  assert.equal(g.options(task), null);
});

test("an attached Diplomatic Fiasco resolves its Crisis and leaves the Council", async () => {
  const g = start();
  const council = g.court.find((c) => c.card.kind === "council")!.card;
  const k = [...g.courtDeck, ...g.court.map((c) => c.card)].find((c) => c.id === "CC13");
  const card = k ?? { ...COUNCIL, id: "CC13", kind: "vox" as const };
  g.courtDeck = g.courtDeck.filter((c) => c !== card);
  g.court = g.court.filter((c) => c.card !== card);
  g.attachments = [{ under: council, card }];
  g.favors[0][1] = 1;
  g.stack = [];
  g.crisis(card);
  assert.deepEqual(g.stack, [{ t: "forfeit", seat: 0 }]);
  assert.ok(g.court.some((c) => c.card === council));
});

test("Campaign Kit One: a power can't discard an Event card", () => {
  const g = start();
  g.players[0].hand = g.players[0].hand.map((c, i) => ({ suit: c.suit, number: c.number, pips: c.pips, ...(!i && { event: true as const }) }));
  const tosses = () => g.options({ t: "toss", seat: 0, k: 0, tossed: 0 } as never)!.filter((c) => c.kind === "toss" && c.card.event).length;
  assert.equal(tosses(), 0);
  g.kit = false;
  assert.equal(tosses(), 1);
});

test("Campaign Kit One: with two Outlaw titles, the initiative holder picks who leaves first, and the last Regent to go pays for the Trust", () => {
  // 22.1.2: "If no one is taking a turn, the player with initiative chooses"
  for (const [last, paid] of [
    [0, 1],
    [1, 0],
  ]) {
    const g = start();
    g.regent = [true, true, false];
    g.first = 0;
    g.trust = ["fuel", "fuel"];
    g.supply.fuel -= 2;
    g.rebels[0] = g.rebels[1] = true;
    g.players[0].power = g.players[1].power = 10;
    g.initiative = 2;
    g.stack = [];
    g.endRound();
    const d = g.decision()!;
    assert.deepEqual([d.seat, d.options], [2, [0, 1].map((seat) => ({ kind: "anoint", seat }))]);
    assert.equal(
      describe(g, 2, d.options[0], (s) => `P${s}`),
      "P0",
    );
    g.apply({ kind: "anoint", seat: 1 - last });
    assert.deepEqual([g.regent.slice(0, 2), g.first], [[false, false], null]);
    assert.deepEqual([g.players[last].power, g.players[paid].power], [8, 10]);
  }
});

test("Campaign Kit One: with too few Imperial ships for Requisition Ships, the initiative holder picks whose go", () => {
  // 22.1.2: "If no one is taking a turn, the player with initiative chooses"
  const g = start();
  g.laws.push("F703");
  g.players[0].guild.push(FATE_CARDS.F702);
  g.winning = () => true;
  g.regent = [true, true, true];
  g.buildings.forEach((row, s) => row.forEach((b) => b && b.owner < 3 && ((b.kind = "starport"), g.fresh[s][b.owner]++)));
  g.imperial = 1;
  g.initiative = 1;
  g.stack = [{ t: "lead" }, ...g.edict(55).reverse()];
  const d = g.decision()!;
  assert.deepEqual([d.seat, d.options.length], [1, 3]);
  g.apply({ kind: "anoint", seat: 2 });
  assert.deepEqual(g.stack.at(-1), { t: "ships", seat: 0, regents: [2] });
  g.imperial = 5;
  assert.equal(g.edict(55).length, 1);
});

test("Campaign Kit One: Rogue Admirals' Crisis has its holder bury a Guild card they hold", () => {
  // F706, Campaign Kit One: "Crisis: Bury any Guild card you hold."
  const g = start();
  const rogue = CAMPAIGN_CARDS.get("F706")!;
  const other = g.courtDeck.find((c) => c.kind === "guild" && c.keys !== 0)!;
  g.courtDeck = g.courtDeck.filter((c) => c !== other);
  const before = [...g.players[1].guild, rogue];
  g.players[1].guild.push(rogue, other);
  g.stack = [{ t: "lead" }, ...g.fateCrises().toReversed()];
  const d = g.decision()!;
  assert.equal(d.seat, 1);
  g.apply(d.options.find((c) => c.kind === "drop" && g.players[1].guild[c.card] === other)!);
  assert.deepEqual([g.players[1].guild, g.courtDeck.at(-1)], [before, other]);
});

test("Campaign Kit One: Blight Panic and the Blight Speaker's Blight Looms keep their printed When Secured", () => {
  const set = () => {
    const g = start();
    const s = 4 * [0, 1, 2, 3, 4, 5].find((c) => !g.blocked[4 * c])! + 1;
    g.fresh[s][0]++;
    g.players[0].ships--;
    g.damaged[s][g.B]++;
    g.blight--;
    g.stack = [{ t: "lead" }];
    return [g, s] as const;
  };
  const looms = CAMPAIGN_COURT.find((c) => c.id === "CC15")!;
  const kinds = (g: ReturnType<typeof start>) => [...new Set(g.options(g.stack.at(-1)!)!.map((c) => c.kind))];
  // F1310: "When Secured: Destroy all damaged Blight in a cluster with Loyal pieces, taking them as Trophies. Bury this card." The kit has no Blight Panic
  {
    const [g, s] = set();
    const trophies = g.players[0].trophies[g.B][SHIP] + [0, 1, 2, 3].reduce((x, k) => x + g.damaged[(s & ~3) + k][g.B], 0) - 1;
    g.secured(0, FATE_CARDS.F1310, 1);
    assert.deepEqual(kinds(g), ["purge"]);
    g.apply({ kind: "purge", cluster: s >> 2 });
    assert.deepEqual([g.damaged[s][g.B], g.players[0].trophies[g.B][SHIP]], [0, trophies + 1]);
  }
  // judge 203: "They resolve the words printed on F1311: destroy all damaged Blight in a cluster with Loyal pieces, then bury it. The kit's Blight Looms replaces only the starting Vox (CC15)"
  {
    const [g] = set();
    g.secured(0, { ...looms, print: "F1311" }, 1);
    assert.deepEqual(kinds(g), ["stop", "purge"]);
  }
  // CC Vox 05: "Choose a system. Place 1 fresh ship there for each Blight in its cluster."
  {
    const [g] = set();
    g.secured(0, looms, 1);
    assert.deepEqual(kinds(g), ["parade"]);
  }
});
