import assert from "node:assert/strict";
import test from "node:test";
import type { Choice, Game } from "../game.ts";
import { blank, fleet, give, learns, prelude } from "../test.ts";

/** Silver-Tongues' Prelude by seat 0: the options that steal a Guild card from seat 1. */
function guildSteals(g: Game): Choice[] {
  const first = g.decision()!.options;
  const direct = first.filter((c) => c.kind === "prelude" && c.card === "BC20" && !c.empty && c.target === 1);
  const pick = first.find((c) => c.kind === "prelude" && c.card === "BC20" && !c.empty);
  if (!pick) return direct;
  g.apply(pick);
  const next = g.decision()?.options ?? [];
  return [...direct, ...next.filter((c) => c.kind === "take" && c.from === 1)];
}

function setup(keeper: boolean) {
  const g = blank();
  fleet(g);
  give(g, 0, "BC20");
  learns(g, 1, "L22");
  give(g, 1, "BC02");
  if (keeper) g.markers[0].box = "keeper";
  prelude(g, 0);
  return g;
}

test("L22 Keeper's Solidarity: a Guild card is safe while Keeper is declared and its holder has a resource of its type", () => {
  const g = setup(true);
  g.players[1].slots = ["material", null, null, null, null, null];
  // "While Keeper is declared, Rivals cannot steal Guild cards from you while you have any resources of the same type"
  assert.equal(guildSteals(g).length, 0);
});

test("L22 Keeper's Solidarity: no protection when Keeper is not declared", () => {
  const g = setup(false);
  g.players[1].slots = ["material", null, null, null, null, null];
  // "While Keeper is declared": without the declaration the card can be stolen
  assert.ok(guildSteals(g).length > 0);
});

test("L22 Keeper's Solidarity: a resource of another type doesn't protect the Guild card", () => {
  const g = setup(true);
  g.players[1].slots = ["fuel", "relic", null, null, null, null];
  // "resources of the same type": Fuel and Relic don't cover a Material card
  assert.ok(guildSteals(g).length > 0);
});

test("L22 Keeper's Solidarity: resources held on a card count as resources you have", () => {
  const g = blank();
  fleet(g);
  give(g, 0, "BC20");
  learns(g, 1, "L22");
  give(g, 1, "BC02");
  give(g, 1, "BC03");
  g.markers[0].box = "keeper";
  prelude(g, 0);
  // FAQ: "Everything in your play area, including resources on cards" — the Material Cartel's supply
  assert.ok(g.owned(1, "material") > 0);
  assert.equal(guildSteals(g).length, 0);
});
