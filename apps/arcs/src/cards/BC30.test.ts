import assert from "node:assert/strict";
import { test } from "node:test";
import { isDeepStrictEqual } from "node:util";
import { blank, court, fleet, give, secure } from "../test.ts";

test("BC30 When Secured: the steal is optional, so the engine offers more than the steal", () => {
  const g = blank();
  fleet(g);
  give(g, 1, "BC05");
  secure(g, 0, "BC30");
  const options = g.decision()!.options;
  const take = { kind: "take", from: 1, card: 0 };
  assert.ok(options.some((c) => isDeepStrictEqual(c, take)));
  // "You may steal 1 Guild card": declining must be possible
  assert.ok(options.some((c) => !isDeepStrictEqual(c, take)));
});

test("BC30 When Secured: the player picks which Rival's Guild card to steal", () => {
  const g = blank();
  fleet(g);
  give(g, 1, "BC05");
  give(g, 2, "BC04");
  secure(g, 0, "BC30");
  const options = g.decision()!.options;
  // "steal 1 Guild card from a Rival": both Rivals' cards are offered
  assert.ok(options.some((c) => isDeepStrictEqual(c, { kind: "take", from: 1, card: 0 })));
  assert.ok(options.some((c) => isDeepStrictEqual(c, { kind: "take", from: 2, card: 0 })));
});

test("BC30 When Secured: only Guild cards return to the Court deck, and the shuffle happens with nothing to steal", () => {
  const g = blank();
  fleet(g);
  g.courtDeck = g.courtDeck.filter((c) => c.id !== "BC04" && c.id !== "BC27");
  g.courtDiscard = [court("BC04"), court("BC27")];
  secure(g, 0, "BC30");
  g.decision();
  // "Shuffle all Guild cards from the Court discard pile into the Court deck": the Vox stays discarded
  assert.ok([...g.courtDeck, ...g.court.map((c) => c.card)].some((c) => c.id === "BC04"));
  assert.deepEqual(
    g.courtDiscard.map((c) => c.id),
    ["BC27", "BC30"],
  );
  // "Discard Guild Struggle": it is not shuffled in
  assert.ok(![...g.courtDeck, ...g.court.map((c) => c.card)].some((c) => c.id === "BC30"));
});
