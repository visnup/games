import assert from "node:assert/strict";
import { test } from "node:test";
import { isDeepStrictEqual } from "node:util";
import type { Choice } from "../game.ts";
import { blank, card, court, fleet, give, ids, prelude } from "../test.ts";

const union = { kind: "prelude", card: "BC11", target: 0 } as Choice;

test("BC11 Arms Union: Prelude is offered next to a face-up played Aggression card, and may be skipped", () => {
  const g = blank();
  fleet(g);
  give(g, 0, "BC11");
  prelude(g, 0, "aggression");
  g.played = [{ seat: 0, card: g.lead!, up: true }];
  const options = g.decision()!.options;
  // "You may place this card next to a face-up played Aggression card"
  assert.ok(options.some((c) => isDeepStrictEqual(c, union)));
  // "You may": declining is always possible
  assert.ok(options.some((c) => c.kind === "done"));
});

test("BC11 Arms Union: Prelude is not offered next to a face-down Aggression card or a face-up non-Aggression card", () => {
  const down = blank();
  fleet(down);
  give(down, 0, "BC11");
  prelude(down, 0, "aggression");
  down.played = [{ seat: 0, card: down.lead!, up: false }];
  // "face-up played Aggression card": face-down does not qualify
  assert.ok(!(down.decision()?.options ?? []).some((c) => isDeepStrictEqual(c, union)));

  const other = blank();
  fleet(other);
  give(other, 0, "BC11");
  prelude(other, 0, "construction");
  other.played = [{ seat: 0, card: card("construction", 3), up: true }];
  // "face-up played Aggression card": a Construction card does not qualify
  assert.ok(!(other.decision()?.options ?? []).some((c) => isDeepStrictEqual(c, union)));
});

test("BC11 Arms Union: when the round ends, the played card is drawn into hand and the Union is discarded", () => {
  const g = blank();
  fleet(g);
  give(g, 0, "BC11");
  prelude(g, 0, "aggression");
  const played = g.lead!;
  g.played = [{ seat: 0, card: played, up: true }];
  g.decision();
  g.apply(union);
  g.decision();
  // Placed next to the played card, so it has left its owner's Guild cards
  assert.deepEqual(g.unions, [{ seat: 0, card: court("BC11"), target: 0 }]);
  assert.ok(!ids(g.players[0]).includes("BC11"));
  g.endRound();
  // "When the round ends, draw that card into your hand and discard this card"
  assert.ok(g.players[0].hand.includes(played));
  assert.ok(!g.discard.includes(played) && !g.faceup.includes(played));
  assert.ok(g.courtDiscard.some((c) => c.id === "BC11"));
  assert.deepEqual(g.unions, []);
});
