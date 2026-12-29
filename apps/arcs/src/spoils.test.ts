import { test } from "node:test";
import assert from "node:assert/strict";
import { load, save } from "./board.ts";
import { BANNER, BUNKER, Campaign } from "./campaign.ts";
import { describe } from "./describe.ts";
import { CAMPAIGN_CARDS } from "./fates.ts";
import { AGENT, mulberry32, SHIP } from "./game.ts";

/** Seat 0 has a Captive ship of seat 1's and of the Empire's, an agent of seat 1's, and a Banner and a Bunker as Trophies. */
function spoiled() {
  const g = new Campaign({ players: 4, rng: mulberry32(7) });
  g.fate[2] = "F10";
  g.herald = 2;
  g.fate[3] = "F18";
  g.impound(0, 1);
  g.impound(0, g.E);
  g.players[1].ships--;
  g.imperial--;
  g.players[0].captives[1] = 1;
  g.players[1].agents--;
  [g.spoils[0], g.wrecks[0]] = [1, 1];
  g.stack = [];
  return g;
}

test("F1012 Pacify: captured ships stay with their captor when Happy Hosts leaves", () => {
  const g = spoiled();
  g.players[1].guild = [CAMPAIGN_CARDS.get("F1012")!];
  assert.deepEqual([g.count("tyrant", g.players[0]), g.count("tyrant", g.players[1])], [3, 0]);
  const { ships } = g.players[1];
  g.markers[0].box = "tyrant";
  g.chapter = 1;
  g.endChapter();
  assert.deepEqual([g.jailed(0), g.jailed(1), g.players[1].ships], [[], [], ships + 1]);
});

test("BC12 Prison Wardens: Pressgang returns a Captive ship and Execute makes it a Trophy", () => {
  const g = spoiled();
  const { ships } = g.players[1];
  g.stack = [{ t: "captives", seat: 0, as: "pressgang" }];
  const ship = g.options(g.stack[0])!.find((c) => c.kind === "captive" && c.ship && c.owner === 1 && c.resource === "fuel")!;
  assert.equal(describe(g, 0, ship), "Return a Captive ship of seat 2 for fuel");
  g.apply(ship);
  assert.equal(g.players[1].ships, ships + 1);
  g.stack = [{ t: "captives", seat: 0, as: "execute" }];
  g.apply(g.options(g.stack[0])!.find((c) => c.kind === "captive" && c.ship && c.owner === g.E)!);
  assert.deepEqual([g.players[0].trophies[g.E][SHIP], g.hosts[0][g.E]], [1, 0]);
});

test("AID03 Collect Demand: War takes an Outlaw's captured ship, Banner and Bunker, never an Imperial or Regent piece", () => {
  const g = spoiled();
  g.govern = ["war", "peace", "escalation"] as never;
  g.regent = [true, false, true, false];
  g.first = 2;
  const task = { t: "demand", seat: 2, from: 0 } as never;
  const claims = () => (g.options(task) ?? []).flatMap((c) => (c.kind === "claim" ? [[c.what, c.of, c.k]] : []));
  assert.deepEqual(claims(), [
    ["captive", 1, AGENT],
    ["captive", 1, SHIP],
    ["trophy", 3, BUNKER],
  ]);
  g.stack = [task];
  g.apply({ kind: "claim", what: "trophy", of: 3, k: BUNKER });
  g.stack = [task];
  g.apply({ kind: "claim", what: "captive", of: 1, k: SHIP });
  assert.deepEqual([g.wrecks[0], g.wrecks[2], g.hosts[2][1], g.hosts[0][1]], [0, 1, 1, 0]);
});

test("17.2.1.4 Transfer Asset gives a Captive ship and a Banner, and each goes home to its own player", () => {
  const g = spoiled();
  const { ships } = g.players[1];
  g.hand(0, 3, "trophy", 2, BANNER);
  assert.deepEqual([g.spoils[0], g.spoils[3]], [0, 1]);
  g.hand(3, 2, "trophy", 2, BANNER);
  assert.deepEqual([g.spoils[3], g.spoils[2] ?? 0], [0, 0]);
  g.hand(0, 1, "captive", 1, SHIP);
  assert.deepEqual([g.players[1].ships, g.hosts[0][1]], [ships + 1, 0]);
});

test("MA03 Expand: each item spent is a different one", () => {
  const g = spoiled();
  const p = g.players[0];
  p.slots = p.slots.map((_, i) => (i === 1 ? "relic" : i < 3 ? "fuel" : null));
  const rows = g.items(0).map((group) => group.map((c) => (c.kind === "fee" ? `${c.what} ${c.what === "resource" ? p.slots[c.k] : `${c.owner} ${c.k}`}` : "")));
  // each Fuel is offered, since they cost a raid 3 keys and 1 (the user ruled 2026-12-28)
  assert.deepEqual(rows, [["resource fuel", "resource fuel"], ["resource relic"], [`captive 1 ${AGENT}`, `captive 1 ${SHIP}`], [`captive ${g.E} ${SHIP}`], [`trophy 2 ${BANNER}`], [`trophy 3 ${BUNKER}`]]);
  g.stack = [{ t: "fee", seat: 0, left: 3, from: 0 }];
  g.turn = null;
  const spend = (what: string) => {
    const c = g.options(g.stack.at(-1)!)!.find((x) => x.kind === "fee" && x.what === what)!;
    g.turn ??= { seat: 0, prelude: false } as never;
    g.apply(c);
  };
  spend("resource");
  assert.ok(!g.options(g.stack.at(-1)!)!.some((c) => c.kind === "fee" && c.what === "resource" && p.slots[c.k] === "fuel"));
  spend("captive");
  assert.ok(!g.options(g.stack.at(-1)!)!.some((c) => c.kind === "fee" && c.what === "captive" && c.owner === 1));
});

test("a board from before 2026-12-28 gives Happy Hosts' ships to whoever has the card", () => {
  const g = spoiled();
  g.players[3].guild = [CAMPAIGN_CARDS.get("F1012")!];
  (g as unknown as { hosts: number[] }).hosts = [0, 2];
  const h = load(new Campaign({ players: 4, rng: mulberry32(7) }), save(g));
  assert.deepEqual(h.jailed(3), [{ owner: 1, k: SHIP, n: 2 }]);
});
