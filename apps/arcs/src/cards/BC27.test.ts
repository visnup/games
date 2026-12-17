import assert from "node:assert/strict";
import { test } from "node:test";
import { AMBITIONS } from "../cards.ts";
import { blank, card, fleet, secure } from "../test.ts";

test("BC27 When Secured: any ambition may be declared, and the player may decline", () => {
  const g = blank();
  fleet(g);
  secure(g, 0, "BC27");
  const options = g.decision()?.options ?? [];
  // "You may declare any ambition": every ambition is offered
  for (const ambition of AMBITIONS)
    assert.ok(
      options.some((c) => c.kind === "declare" && c.ambition === ambition),
      ambition,
    );
  // "You may": an option besides declaring is offered
  assert.ok(options.some((c) => c.kind !== "declare"));
});

test("BC27 When Secured: declaring places the marker without the zero marker and discards the card", () => {
  const g = blank();
  fleet(g);
  g.lead = card("aggression", 3);
  g.leadNumber = 3;
  secure(g, 0, "BC27");
  g.decision();
  g.apply({ kind: "declare", ambition: "tycoon" });
  g.decision();
  assert.ok(g.markers.some((m) => m.box === "tycoon"));
  // "Don't place the zero marker": the lead card's number stays
  assert.equal(g.leadNumber, 3);
  // "Discard this card"
  assert.ok(g.courtDiscard.some((c) => c.id === "BC27"));
});

test("BC27 When Secured: no declare is offered when no ambition marker is Available", () => {
  const g = blank();
  fleet(g);
  g.markers.forEach((m, i) => (m.box = AMBITIONS[i]));
  secure(g, 0, "BC27");
  // "An ambition marker must be Available"
  const options = g.decision()?.options ?? [];
  assert.ok(!options.some((c) => c.kind === "declare"));
});
