import assert from "node:assert/strict";
import { test } from "node:test";
import type { Ambition } from "../cards.ts";
import type { Choice, Game } from "../game.ts";
import { blank, card, fleet, give } from "../test.ts";

/** Seat 0 leads the card that declares `a`, and returns that card's number. */
function declare(g: Game, a: Ambition) {
  g.players[0].hand = [2, 3, 4, 5, 6].map((n) => card("aggression", n));
  g.stack = [{ t: "lead" }];
  const options = g.decision()!.options;
  const pick = options.find((c): c is Extract<Choice, { kind: "lead" }> => c.kind === "lead" && c.declare === a);
  assert.ok(pick, `a lead card declares ${a}`);
  g.apply(pick);
  g.decision();
  return pick.card.number;
}

test("BC18 Secret Order: declaring Keeper leaves the lead card's number, while without the card it becomes 0", () => {
  const without = blank();
  fleet(without);
  declare(without, "keeper");
  assert.equal(without.leadNumber, 0, "control: the zero marker is placed without the card");

  const g = blank();
  fleet(g);
  give(g, 0, "BC18");
  const n = declare(g, "keeper");
  // "When you declare Keeper or Empath, do not place the zero marker."
  assert.equal(g.leadNumber, n);
  assert.ok(g.declared);
});

test("BC18 Secret Order: declaring Empath leaves the lead card's number", () => {
  const g = blank();
  fleet(g);
  give(g, 0, "BC18");
  const n = declare(g, "empath");
  // "When you declare Keeper or Empath, do not place the zero marker."
  assert.equal(g.leadNumber, n);
  assert.ok(g.declared);
});

test("BC18 Secret Order: declaring any other ambition still places the zero marker", () => {
  for (const a of ["tycoon", "tyrant", "warlord"] as const) {
    const g = blank();
    fleet(g);
    give(g, 0, "BC18");
    declare(g, a);
    // only "Keeper or Empath" skip the zero marker
    assert.equal(g.leadNumber, 0, a);
  }
});
