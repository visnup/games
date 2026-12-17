import assert from "node:assert/strict";
import { test } from "node:test";
import { isDeepStrictEqual } from "node:util";
import type { Choice } from "../game.ts";
import { blank, card, court, fleet, give, ids, prelude } from "../test.ts";

const union = (target: number) => ({ kind: "prelude", card: "BC05", target }) as Choice;

test("BC05 Prelude: may be placed next to any face-up played Construction card, and may be skipped", () => {
  const g = blank();
  fleet(g);
  give(g, 0, "BC05");
  prelude(g, 0, "construction");
  g.played = [
    { seat: 1, card: card("construction", 4), up: true },
    { seat: 2, card: card("construction", 5), up: true },
  ];
  const options = g.decision()!.options;
  // "You may place this card next to a face-up played Construction card": each such card is a target
  assert.ok(options.some((c) => isDeepStrictEqual(c, union(0))) && options.some((c) => isDeepStrictEqual(c, union(1))));
  // "You may": declining stays possible
  assert.ok(options.some((c) => c.kind === "done"));
});

test("BC05 Prelude: not offered next to a face-down Construction card or a face-up card of another suit", () => {
  const g = blank();
  fleet(g);
  give(g, 0, "BC05");
  prelude(g, 0, "construction");
  g.played = [
    { seat: 1, card: card("construction", 4), up: false },
    { seat: 2, card: card("administration", 5), up: true },
    { seat: 0, card: card("aggression", 3), up: true },
  ];
  // "face-up played Construction card": face-down and other suits don't qualify
  const unions = (g.decision()?.options ?? []).filter((c) => c.kind === "prelude" && c.card === "BC05" && !c.empty);
  assert.deepEqual(unions, []);
});

test("BC05 Prelude: when the round ends, the card goes to your hand, even a Rival's, and the Union is discarded", () => {
  const g = blank();
  fleet(g);
  give(g, 0, "BC05");
  prelude(g, 0, "construction");
  const played = card("construction", 4);
  g.played = [{ seat: 1, card: played, up: true }];
  g.decision();
  g.apply(union(0));
  g.decision();
  assert.ok(!ids(g.players[0]).includes("BC05"));
  g.endRound();
  // "When the round ends, draw that card into your hand and discard this card"
  assert.ok(g.players[0].hand.includes(played));
  assert.ok(!g.players[1].hand.includes(played) && !g.discard.includes(played) && !g.faceup.includes(played));
  assert.equal(g.courtDiscard.at(-1)!.id, court("BC05").id);
});
