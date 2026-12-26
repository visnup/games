import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { test } from "node:test";

process.env.KIT = "1";
const { Campaign } = await import("./campaign.ts");
const { COUNCIL } = await import("./fates.ts");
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
  g.rolled.symbol = 1;
  g.stack = [{ t: "envoys" }];
  g.decision();
  assert.ok(!g.court.some((c) => c.card === last));
  assert.equal(g.court.length, 5);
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
  g.count = (_, p) => (p === g.players[0] ? 0 : 3);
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
    g.count = (_, p) => (p === g.players[0] ? 0 : 3);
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
