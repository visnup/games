import assert from "node:assert/strict";
import { test } from "node:test";
import { isDeepStrictEqual } from "node:util";
import type { Choice } from "../game.ts";
import { blank, fleet, give, ids, prelude } from "../test.ts";

const spies = { kind: "prelude", card: "BC16" } as Choice;
const empty = { kind: "prelude", card: "BC16", empty: true } as Choice;
const has = (options: Choice[], c: Choice) => options.some((o) => isDeepStrictEqual(o, c));

test("BC16 Prelude: you may discard this to seize the initiative, or decline", () => {
  const g = blank();
  fleet(g);
  g.initiative = 0;
  give(g, 1, "BC16");
  prelude(g, 1);
  const options = g.decision()!.options;
  // "you may discard this to seize the initiative": offered, and not forced
  assert.ok(has(options, spies) && options.some((c) => c.kind === "done"));
  g.apply(spies);
  g.decision();
  // "discard this to seize the initiative": seizes it and the card leaves the Guild cards
  assert.deepEqual([g.seized, ids(g.players[1]).includes("BC16")], [1, false]);
});

test("BC16 Prelude: the holder of the initiative cannot seize, but may still discard it", () => {
  const g = blank();
  fleet(g);
  g.initiative = 1;
  give(g, 1, "BC16");
  prelude(g, 1);
  const options = g.decision()!.options;
  // "can't seize the initiative if you have it" / FAQ: can discard even if I cannot seize
  assert.deepEqual([has(options, spies), has(options, empty)], [false, true]);
});

test("BC16 Prelude: when it's already seized this round, no seize, but discarding is still allowed", () => {
  const g = blank();
  fleet(g);
  g.initiative = 0;
  g.seized = 2;
  give(g, 1, "BC16");
  prelude(g, 1);
  const options = g.decision()!.options;
  // "can't seize the initiative if it's already seized this round" / FAQ: can discard even if I cannot seize
  assert.deepEqual([has(options, spies), has(options, empty)], [false, true]);
  g.apply(empty);
  g.decision();
  // discarding with no effect leaves the seizer unchanged
  assert.deepEqual([g.seized, ids(g.players[1]).includes("BC16")], [2, false]);
});
