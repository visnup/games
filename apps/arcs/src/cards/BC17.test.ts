import assert from "node:assert/strict";
import { test } from "node:test";
import { isDeepStrictEqual } from "node:util";
import { asks } from "../describe.ts";
import { blank, card, fleet, give, ids, prelude } from "../test.ts";

test("BC17 Prelude: discarding with no other cards draws 1 from the bottom of the action discard pile", () => {
  const g = blank();
  fleet(g);
  give(g, 0, "BC17");
  g.discard = [card("aggression", 2), card("construction", 3), card("mobilization", 4)];
  const bottom = g.discard[0];
  g.players[0].hand = [card("administration", 5)];
  prelude(g, 0);
  g.apply({ kind: "prelude", card: "BC17" });
  // FAQ: "Can I discard zero cards beyond this one? Yes! In this case, just draw 1 card."
  g.apply({ kind: "stop" });
  assert.deepEqual([g.players[0].hand.length, g.players[0].hand.includes(bottom), ids(g.players[0]).includes("BC17")], [2, true, false]);
});

test("BC17 Prelude: you may discard any number of cards, so each card in hand can be discarded", () => {
  const g = blank();
  fleet(g);
  give(g, 0, "BC17");
  g.discard = [card("aggression", 2), card("construction", 3), card("mobilization", 4), card("administration", 6)];
  const [a, b] = [card("administration", 5), card("construction", 5)];
  g.players[0].hand = [a, b];
  prelude(g, 0);
  g.apply({ kind: "prelude", card: "BC17" });
  // "discard this and any number of cards from your hand": each card is offered, and stopping is too
  const options = g.decision()!.options;
  assert.ok(options.some((c) => c.kind === "stop"));
  for (const card of [a, b]) assert.ok(options.some((c) => isDeepStrictEqual(c, { kind: "toss", card })));
  g.apply({ kind: "toss", card: a });
  g.apply({ kind: "toss", card: b });
  g.apply({ kind: "stop" });
  // FAQ: "discarded 2 cards plus Farseers ... You would draw 3 cards"
  assert.equal(g.players[0].hand.length, 3);
});

test("BC17 declare: look at one Rival's hand, then swap 1 card with them or decline", () => {
  const g = blank();
  fleet(g);
  give(g, 0, "BC17");
  g.initiative = 0;
  const mine = card("aggression", 3);
  const theirs = card("construction", 4);
  const led = card("administration", 2);
  g.players[0].hand = [mine, led];
  g.players[1].hand = [theirs];
  g.players[2].hand = [card("mobilization", 5)];
  g.stack = [{ t: "lead" }];
  const lead = g.decision()!.options.find((c) => c.kind === "lead" && c.card === led && c.declare !== null)!;
  g.apply(lead);
  // "look at a Rival's hand": one Rival's, picked before any hand shows
  assert.deepEqual(g.decision()!.options, [
    { kind: "look", of: 1 },
    { kind: "look", of: 2 },
  ]);
  g.apply({ kind: "look", of: 1 });
  const options = g.decision()!.options;
  assert.ok(options.every((c) => c.kind !== "swap" || c.seat === 1));
  // "You may swap 1 card with them": a swap with the Rival is offered ...
  assert.ok(options.some((c) => isDeepStrictEqual(c, { kind: "swap", seat: 1, give: mine, take: theirs })));
  // ... and "may" means declining is possible too
  assert.ok(options.some((c) => c.kind !== "swap"));
});

test("BC17 declare: with no cards left in your own hand, you still look at a Rival's", () => {
  const g = blank();
  fleet(g);
  give(g, 0, "BC17");
  g.initiative = 0;
  const led = card("administration", 2);
  g.players[0].hand = [led];
  g.players[1].hand = [card("construction", 4)];
  g.players[2].hand = [card("mobilization", 5)];
  g.stack = [{ t: "lead" }];
  g.apply(g.decision()!.options.find((c) => c.kind === "lead" && c.card === led && c.declare !== null)!);
  // "look at a Rival's hand. You may swap 1 card with them": the look has no condition
  assert.deepEqual(g.decision()!.options, [
    { kind: "look", of: 1 },
    { kind: "look", of: 2 },
  ]);
  g.apply({ kind: "look", of: 2 });
  // nothing to swap, but the player sees the hand
  assert.deepEqual(g.decision(), { seat: 0, options: [{ kind: "stop" }] });
  assert.match(
    asks(g, (x) => `seat ${x + 1}`)!,
    /^Farseers: seat 3 has 5 mobilization/,
  );
  g.apply({ kind: "stop" });
  assert.ok(!g.stack.some((t) => t.t === "farseers"));
});
