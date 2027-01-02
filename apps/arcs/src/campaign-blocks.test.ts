import assert from "node:assert/strict";
import { test } from "node:test";
import { blocked } from "./blocks.ts";
import { Campaign } from "./campaign.ts";
import type { Campaign as C } from "./campaign.ts";
import { CAMPAIGN_CARDS } from "./fates.ts";
import { card, s, turn } from "./test.ts";
import { mulberry32 } from "kit/rng.ts";

const x = s("1.1");

/** A 3-player campaign past setup, in seat 0's turn with 3 pips, with only a ship each for seats 0 and 1 at 1.1 and everyone an Outlaw. */
function start(): C {
  const g = new Campaign({ players: 3, rng: mulberry32(7), first: 0, fates: ["F2", "F3", "F6"] });
  for (let d = g.decision()!; g.stack.at(-1)!.t !== "lead"; d = g.decision()!) g.apply(d.options[0]);
  g.regent.fill(false);
  g.fresh.forEach((row, sys) => row.forEach((_, o) => (g.fresh[sys][o] = g.damaged[sys][o] = 0)));
  for (const p of g.players) p.slots.fill(null);
  g.fresh[x][0] = g.fresh[x][1] = 1;
  turn(g, 0, "aggression");
  g.stack = [{ t: "act", seat: 0 }];
  return g;
}
const notes = (g: C) => blocked(g, 0, g.stack.at(-1)!).map((n) => n.text);

test("the Truce Law names the systems it keeps Regents from battling in", () => {
  const g = start();
  assert.deepEqual(notes(g), []);
  g.regent[0] = g.regent[1] = true;
  g.fresh[x][g.E] = 1;
  assert.deepEqual(notes(g), ["Truce Law: Regents can't battle or tax each other at 1 weapon."]);
  // "You ignore the Empire's Presence, Movement, and Truce Laws."
  g.players[0].guild = [CAMPAIGN_CARDS.get("F706")!];
  assert.deepEqual(notes(g), []);
});

test("the Armistice, Feast Day, and Ceasefires each say why there's no battle", () => {
  const armistice = start();
  armistice.members = [true, true, false];
  armistice.armistice = () => true;
  assert.deepEqual(notes(armistice), ["Armistice: Members of the Commonwealth can't harm each other or Free buildings."]);
  const feast = start();
  feast.feasting = () => true;
  assert.deepEqual(notes(feast), ["Feast Day: players can't harm each other in Fiefs."]);
  const peace = start();
  peace.peace[0] = true;
  assert.deepEqual(notes(peace), ["Ceasefires: you need a Weapon to harm anything in a cluster at Peace."]);
  peace.players[0].slots[0] = "weapon";
  assert.deepEqual(notes(peace), []);
});

test("a card's own words say what it stops", () => {
  const g = start();
  g.abilities = (seat) => (seat ? [] : ["F1802"]);
  g.markers.forEach((m) => (m.box = null));
  g.stack = [{ t: "lead" }];
  g.players[0].hand = [card("aggression", 3)];
  g.turn = null;
  const declares = (g.options(g.stack[0]) ?? []).map((c) => JSON.stringify(c));
  assert.ok(!declares.some((c) => c.includes("tyrant")));
  assert.deepEqual(notes(g), ["Vow of Survival: you cannot declare the Tyrant ambition."]);
});
