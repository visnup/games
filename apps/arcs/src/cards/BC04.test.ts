import assert from "node:assert/strict";
import { test } from "node:test";
import { isDeepStrictEqual } from "node:util";
import type { Choice } from "../game.ts";
import { blank, card, court, fleet, give, ids, prelude } from "../test.ts";

const union = { kind: "prelude", card: "BC04", target: 0 } as Choice;

test("BC04 Prelude: offered next to a face-up played Administration card, and may be skipped", () => {
  const g = blank();
  fleet(g);
  give(g, 0, "BC04");
  prelude(g, 0, "administration", 1);
  g.played = [{ seat: 0, card: g.lead!, up: true }];
  const options = g.decision()!.options;
  // "You may place this card next to a face-up played Administration card"
  assert.ok(options.some((c) => isDeepStrictEqual(c, union)));
  // "You may": declining is always possible
  assert.ok(options.some((c) => c.kind === "done"));
});

test("BC04 Prelude: not offered next to a face-down Administration card or a face-up card of another suit", () => {
  const down = blank();
  fleet(down);
  give(down, 0, "BC04");
  prelude(down, 0, "administration", 1);
  down.played = [{ seat: 0, card: down.lead!, up: false }];
  // "face-up played Administration card": face-down does not qualify
  assert.ok(!(down.decision()?.options ?? []).some((c) => c.kind === "prelude" && c.card === "BC04"));

  const other = blank();
  fleet(other);
  give(other, 0, "BC04");
  prelude(other, 0, "administration", 1);
  other.played = [{ seat: 0, card: card("construction", 3), up: true }];
  // "face-up played Administration card": a Construction card does not qualify
  assert.ok(!(other.decision()?.options ?? []).some((c) => c.kind === "prelude" && c.card === "BC04"));
});

test("BC04 Prelude: the card is drawn and the Union discarded only when the round ends", () => {
  const g = blank();
  fleet(g);
  give(g, 0, "BC04");
  prelude(g, 0, "administration", 1);
  const played = g.lead!;
  g.played = [{ seat: 0, card: played, up: true }];
  g.decision();
  g.apply(union);
  g.decision();
  // FAQ: "Only cards in the holder's play area can be stolen, so once played this card cannot be stolen"
  assert.deepEqual(g.unions, [{ seat: 0, card: court("BC04"), target: 0 }]);
  assert.ok(!ids(g.players[0]).includes("BC04"));
  // FAQ: "At the end of the round, after all players have finished their turns"
  assert.ok(!g.players[0].hand.includes(played));
  g.endRound();
  // "When the round ends, draw that card into your hand and discard this card"
  assert.ok(g.players[0].hand.includes(played));
  assert.ok(g.courtDiscard.some((c) => c.id === "BC04"));
  assert.deepEqual(g.unions, []);
});
