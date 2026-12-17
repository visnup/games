import assert from "node:assert/strict";
import test from "node:test";
import { blank, card, court, secure } from "../test.ts";

test("BC31 Call to Action: draws the bottom card of the action discard pile and discards itself", () => {
  const g = blank();
  const bottom = card("aggression", 2);
  const middle = card("administration", 4);
  const top = card("construction", 5);
  g.players[0].hand = [];
  g.discard = [bottom, middle, top];
  secure(g, 0, "BC31");
  g.decision();
  // "Draw 1 action card from the bottom of the action discard pile": the bottom card, not the top
  assert.deepEqual(g.players[0].hand, [bottom]);
  assert.deepEqual(g.discard, [middle, top]);
  // "Discard Call to Action": it goes to the Court discard pile
  assert.ok(g.courtDiscard.includes(court("BC31")));
});
