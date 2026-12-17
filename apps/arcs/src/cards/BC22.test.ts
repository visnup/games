import assert from "node:assert/strict";
import { test } from "node:test";
import type { Choice } from "../game.ts";
import { blank, fleet, give, ids, prelude } from "../test.ts";

test("BC22 Sworn Guardians: Rivals cannot steal your resources", () => {
  const g = blank();
  g.players[1].slots = ["fuel", null, null, null, null, null];
  assert.equal(g.guarded(1), false);
  give(g, 1, "BC22");
  // "Rivals cannot steal your resources and other Guild cards": stealable() only checks the board, guarded() is the card's effect
  assert.equal(g.guarded(1), true);
});

test("BC22 Sworn Guardians: a Cartel's Prelude offers no steal from the holder's resources", () => {
  const g = blank();
  fleet(g);
  give(g, 0, "BC06");
  give(g, 1, "BC22");
  g.players[1].slots = ["fuel", null, null, null, null, null];
  prelude(g, 0);
  const steals = g.decision()!.options.filter((c): c is Extract<Choice, { kind: "prelude" }> => c.kind === "prelude" && c.card === "BC06" && !c.empty);
  // "Rivals cannot steal your resources": no steal option, only the empty discard remains
  assert.deepEqual(steals, []);
});

test("BC22 Sworn Guardians: when stolen it is buried at the bottom of the Court deck", () => {
  const g = blank();
  give(g, 1, "BC22");
  g.pinch(0, 1, 0);
  // "If this card is stolen, bury it" (bottom of the Court deck)
  assert.deepEqual([ids(g.players[0]), ids(g.players[1]), g.courtDeck.at(-1)!.id], [[], [], "BC22"]);
});
