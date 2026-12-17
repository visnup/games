import assert from "node:assert/strict";
import { test } from "node:test";
import type { Ambition } from "../cards.ts";
import { SHIP } from "../game.ts";
import { blank, fleet, give } from "../test.ts";

const FIRST = 5;
const SECOND = 3;
const mark = (g: ReturnType<typeof blank>, a: Ambition, i = 0) => (g.markers[i].box = a);
const slots = (...r: (string | null)[]) => [...r, ...Array(6 - r.length).fill(null)] as ReturnType<typeof blank>["players"][0]["slots"];
const score = (g: ReturnType<typeof blank>) => {
  fleet(g);
  const before = g.players.map((p) => p.power);
  g.endChapter();
  g.decision();
  return g.players.map((p, i) => p.power - before[i]);
};

test("6.2.1 Score ambitions: only declared ambitions are scored", () => {
  const g = blank();
  mark(g, "tycoon");
  g.players[0].slots = slots("material");
  g.players[1].slots = slots(null);
  g.players[1].trophies[2][SHIP] = 3;
  // "Score each ambition that has any number of ambition markers in its ambition box"
  assert.deepEqual(score(g), [FIRST, 0, 0]);
});

test("6.2.1 Score ambitions: Tycoon counts Fuel and Material icons from resources and Guild cards", () => {
  const g = blank();
  mark(g, "tycoon");
  g.players[0].slots = slots("material", "fuel");
  give(g, 1, "BC02");
  g.players[1].slots = slots("material");
  // "most total Fuel and Material icons from resources and Guild cards": 2 vs 2 is a tie, not 2 vs 1
  assert.deepEqual(score(g), [SECOND, SECOND, 0]);
});

test("6.2.1 Score ambitions: Keeper counts Relic icons from Guild cards as well as resources", () => {
  const g = blank();
  mark(g, "keeper");
  give(g, 0, "BC21");
  g.players[1].slots = slots("relic");
  // "Have the most Relic icons from resources and Guild cards": 1 vs 1 ties
  assert.deepEqual(score(g), [SECOND, SECOND, 0]);
});

test("6.2.1.1 Ties: a tie for first gives every tied player second place", () => {
  const g = blank();
  mark(g, "tycoon");
  g.players[0].slots = slots("material", "material");
  g.players[1].slots = slots("fuel", "fuel");
  g.players[2].slots = slots("fuel");
  // "On a tie for first place, all tied players get second place. (Other players do not place and gain no Power.)"
  assert.deepEqual(score(g), [SECOND, SECOND, 0]);
});

test("6.2.1.1 Ties: tied for second place gain no Power", () => {
  const g = blank();
  mark(g, "tycoon");
  g.players[0].slots = slots("material", "material", "fuel");
  g.players[1].slots = slots("fuel");
  g.players[2].slots = slots("material");
  // "On a tie for second place, the tied players do not place and gain no Power."
  assert.deepEqual(score(g), [FIRST, 0, 0]);
});

test("6.2.1.2 Qualifying: with none of the thing counted, nobody gains Power", () => {
  const g = blank();
  mark(g, "warlord");
  // "if Warlord is declared and nobody has Trophies, nobody gains Power"
  assert.deepEqual(score(g), [0, 0, 0]);
});

test("6.2.1.2 Qualifying: a player with none cannot take second place, even as the only runner-up", () => {
  const g = blank();
  mark(g, "warlord");
  g.players[0].trophies[1][SHIP] = 1;
  // "You cannot gain Power from an ambition if you have none of the thing it is counting"
  assert.deepEqual(score(g), [FIRST, 0, 0]);
});

test("6.2.1.3 Bonus City Power: +2 with 4 cities built, +5 with all 5, only for an untied first place", () => {
  const g = blank();
  mark(g, "tycoon");
  mark(g, "keeper", 1);
  g.players[0].cities = 1;
  g.players[1].cities = 0;
  g.players[2].cities = 1;
  g.players[0].slots = slots("material", "material", "material");
  g.players[1].slots = slots("fuel");
  g.players[2].slots = slots("relic");
  // "gain 2 extra Power if the '+2' slot is uncovered, or 5 extra if both are" / second place gets none
  assert.deepEqual(score(g), [FIRST + 2, SECOND, 3 + 2]);
  const h = blank();
  mark(h, "tycoon");
  h.players[0].cities = 0;
  h.players[0].slots = slots("material");
  assert.deepEqual(score(h), [FIRST + 5, 0, 0]);
});

test("6.2.1.3 Bonus City Power: a tie for first gets no bonus", () => {
  const g = blank();
  mark(g, "tycoon");
  g.players[0].cities = 0;
  g.players[1].cities = 0;
  g.players[0].slots = slots("material");
  g.players[1].slots = slots("fuel");
  // "Each time you get first place in an ambition (not tied)"
  assert.deepEqual(score(g), [SECOND, SECOND, 0]);
});

test("6.2.1.4 Two-Player Scoring: the ambition box's resources count as a third player", () => {
  const g = blank(2);
  g.neutral = { tyrant: 0, warlord: 0, keeper: 0, empath: 0, tycoon: 3 };
  mark(g, "tycoon");
  g.players[0].slots = slots("material", "material");
  // "count these resources as if a third player had them": 3 beats 2, so the player is second
  assert.deepEqual(score(g), [SECOND, 0]);
});

test("6.2.1.4 Two-Player Scoring: Weapons on the Warlord box count as Trophies", () => {
  const g = blank(2);
  g.neutral = { tyrant: 0, warlord: 2, keeper: 0, empath: 0, tycoon: 0 };
  mark(g, "warlord");
  g.players[0].trophies[1][SHIP] = 1;
  // "Weapons on the Warlord box count as Trophies"
  assert.deepEqual(score(g), [SECOND, 0]);
});

test("6.2.2.1 Clean Up: Trophies return only if Warlord was scored, Captives only if Tyrant was", () => {
  const g = blank();
  mark(g, "warlord");
  g.players[0].trophies[1][SHIP] = 2;
  g.players[1].captives[0] = 1;
  score(g);
  // "If Warlord was scored, return all Trophies. If Tyrant was scored, return all Captives."
  assert.equal(g.players[0].trophies[1][SHIP], 0);
  assert.equal(g.players[1].captives[0], 1);
  const h = blank();
  mark(h, "tyrant");
  h.players[0].trophies[1][SHIP] = 2;
  h.players[1].captives[0] = 1;
  score(h);
  assert.equal(h.players[0].trophies[1][SHIP], 2);
  assert.equal(h.players[1].captives[0], 0);
});

test("6.2.2.2 Clean Up: ambition markers return to Available", () => {
  const g = blank();
  mark(g, "tycoon");
  mark(g, "keeper", 1);
  score(g);
  // "Return all ambition markers to the Available Markers spaces"
  assert.ok(g.markers.every((m) => m.box === null));
});

test("6.2.2.3 Flip Ambition: only the lowest-Power marker not yet flipped flips", () => {
  const g = blank();
  g.markers[2].flipped = true;
  score(g);
  // "Flip over the ambition marker with the lowest Power that hasn't been flipped yet"
  assert.deepEqual(
    g.markers.map((m) => m.flipped),
    [false, true, true],
  );
});

test("6.2.3 End Game: reaching the Power target ends the game", () => {
  const g = blank(3);
  g.players[1].power = 30;
  fleet(g);
  g.endChapter();
  // "The game ends if any player has at least 30 Power (3 players)"
  assert.equal(g.decision(), null);
});

test("6.2.3 End Game: chapter 5 ends the game even below the target", () => {
  const g = blank(3);
  g.chapter = 5;
  fleet(g);
  g.endChapter();
  // "or if the chapter marker is currently on Chapter 5"
  assert.equal(g.decision(), null);
});

test("6.2.3.2 / 6.2.4 Next chapter: the chapter advances and each player draws 6 cards", () => {
  const g = blank(3);
  g.players[1].power = 29;
  score(g);
  // "advance the chapter marker" / "Each player draws a hand of 6 action cards"
  assert.equal(g.chapter, 2);
  assert.deepEqual(
    g.players.map((p) => p.hand.length),
    [6, 6, 6],
  );
});

test("6.2.4.1 Two-Player Mulligans: the player without initiative may discard or keep their hand", () => {
  const g = blank(2);
  fleet(g);
  g.initiative = 0;
  g.endChapter();
  const d = g.decision()!;
  // "the player without initiative may discard their hand of 6 action cards to draw a new hand"
  assert.equal(d.seat, 1);
  assert.ok(d.options.some((c) => c.kind === "mulligan" && c.redraw));
  assert.ok(d.options.some((c) => c.kind === "mulligan" && !c.redraw));
});
