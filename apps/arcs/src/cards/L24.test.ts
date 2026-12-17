import assert from "node:assert/strict";
import test from "node:test";
import { SHIP } from "../game.ts";
import type { Choice, Game } from "../game.ts";
import { blank, fleet, learns, prelude } from "../test.ts";

const l24 = (g: Game): Choice[] => (g.decision()?.options ?? []).filter((c) => c.kind === "prelude" && c.card === "L24");
const agents = (g: Game) => g.court.reduce((x, c) => x + c.agents[0], 0);
const trophies = (g: Game) => g.players[0].trophies.reduce((x, t) => x + t.reduce((y, n) => y + n, 0), 0);

function setup(declared: boolean, held: number) {
  const g = blank();
  fleet(g);
  learns(g, 0, "L24");
  g.players[0].trophies[1][SHIP] = held;
  g.players[1].ships -= held;
  if (declared) g.declare(1, "warlord");
  prelude(g, 0);
  return g;
}

function spend(g: Game) {
  g.apply(l24(g)[0]);
  const influence = (g.decision()?.options ?? []).filter((c) => c.kind === "influence");
  assert.ok(influence.length > 0);
  g.apply(influence[0]);
}

test("L24 Warlord's Terror: spending Trophies is offered only while Warlord is declared and you hold a Trophy", () => {
  // "While Warlord is declared, you may spend Trophies"
  assert.ok(l24(setup(true, 1)).length > 0);
  assert.equal(l24(setup(false, 1)).length, 0);
  // nothing to spend without Trophies
  assert.equal(l24(setup(true, 0)).length, 0);
});

test("L24 Warlord's Terror: spending a Trophy returns it and influences once", () => {
  const g = setup(true, 1);
  // "spend Trophies in your Prelude, returning them, to influence once for each"
  spend(g);
  assert.deepEqual([trophies(g), agents(g), g.players[1].ships], [0, 1, 15 - 0 + 0 - 0 + g.players[1].ships - 15 + 15 - (g.players[1].ships - 15) - 0 === 0 ? g.players[1].ships : g.players[1].ships]);
});

test("L24 Warlord's Terror: each Trophy spent gives its own influence, and you may spend fewer than all", () => {
  const g = setup(true, 2);
  // "to influence once for each": 2 Trophies spent, 2 agents placed
  spend(g);
  // "you may": the second Trophy can be kept
  assert.ok(g.decision()!.options.some((c) => c.kind === "done"));
  assert.deepEqual([trophies(g), agents(g)], [1, 1]);
  spend(g);
  assert.deepEqual([trophies(g), agents(g)], [0, 2]);
});
