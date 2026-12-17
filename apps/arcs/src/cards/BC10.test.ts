import assert from "node:assert/strict";
import { test } from "node:test";
import { isDeepStrictEqual } from "node:util";
import type { Choice } from "../game.ts";
import { blank, card, court, fleet, give, ids, prelude } from "../test.ts";

const union = (target: number) => ({ kind: "prelude", card: "BC10", target }) as Choice;

test("BC10 Prelude: offered next to each face-up played Mobilization card, and may be skipped", () => {
  const g = blank();
  fleet(g);
  give(g, 1, "BC10");
  g.played = [
    { seat: 0, card: card("mobilization", 3), up: true },
    { seat: 2, card: card("mobilization", 5), up: true },
  ];
  prelude(g, 1, "mobilization", 1);
  const options = g.decision()!.options;
  // "You may place this card next to a face-up played Mobilization card": each such card is a separate choice
  assert.ok(options.some((c) => isDeepStrictEqual(c, union(0))));
  assert.ok(options.some((c) => isDeepStrictEqual(c, union(1))));
  // "You may": declining is always possible
  assert.ok(options.some((c) => c.kind === "done"));
});

test("BC10 Prelude: not offered next to a face-down Mobilization card or a face-up non-Mobilization card", () => {
  const g = blank();
  fleet(g);
  give(g, 1, "BC10");
  g.played = [
    { seat: 0, card: card("mobilization", 3), up: false },
    { seat: 2, card: card("aggression", 5), up: true },
  ];
  prelude(g, 1, "mobilization", 1);
  const options = g.decision()?.options ?? [];
  // "face-up played Mobilization card": face-down does not qualify, nor does another suit
  assert.ok(!options.some((c) => c.kind === "prelude" && c.card === "BC10"));
});

test("BC10 Prelude: at round end the holder draws the played card, not before, and the Union is discarded", () => {
  const g = blank();
  fleet(g);
  give(g, 1, "BC10");
  const played = card("mobilization", 3);
  g.played = [{ seat: 0, card: played, up: true }];
  prelude(g, 1, "mobilization", 1);
  g.decision();
  g.apply(union(0));
  g.decision();
  // FAQ: "At the end of the round, after all players have finished their turns"
  assert.ok(!g.players[1].hand.includes(played));
  assert.ok(!ids(g.players[1]).includes("BC10"));
  g.endRound();
  // "When the round ends, draw that card into your hand and discard this card": into the Union holder's hand
  assert.ok(g.players[1].hand.includes(played));
  assert.ok(!g.players[0].hand.includes(played));
  assert.equal(g.courtDiscard.at(-1)!.id, court("BC10").id);
});
