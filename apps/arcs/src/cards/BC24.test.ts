import assert from "node:assert/strict";
import { test } from "node:test";
import type { Choice, Player } from "../game.ts";
import { blank, fleet, give, prelude } from "../test.ts";

const fence = (c: Choice) => c.kind === "prelude" && c.card === "BC24";
const relics = (p: Player) => [...p.slots, ...p.extra].filter((r) => r === "relic").length;
const held = (p: Player) => [...p.slots, ...p.extra].filter((r) => r !== null).length;

test("BC24 Prelude: may be taken or skipped, offered while holding a resource", () => {
  const g = blank();
  fleet(g);
  give(g, 0, "BC24");
  g.players[0].slots = ["material", null, null, null, null, null];
  prelude(g, 0);
  const options = g.decision()!.options;
  // "you may discard 1 resource to gain 1 Relic": offered, and declining stays possible
  assert.ok(options.some(fence));
  assert.ok(options.some((c) => c.kind === "done"));
});

test("BC24 Prelude: discards 1 resource and gains 1 Relic", () => {
  const g = blank();
  fleet(g);
  give(g, 0, "BC24");
  g.players[0].slots = ["material", null, null, null, null, null];
  prelude(g, 0);
  const use = g.decision()!.options.find(fence)!;
  g.apply(use);
  g.decision();
  // "discard 1 resource to gain 1 Relic": the Material is gone, exactly 1 Relic gained
  assert.deepEqual([relics(g.players[0]), held(g.players[0]), g.players[0].slots.includes("material")], [1, 1, false]);
});

test("BC24 Prelude: only once per turn", () => {
  const g = blank();
  fleet(g);
  give(g, 0, "BC24");
  g.players[0].slots = ["material", "fuel", null, null, null, null];
  prelude(g, 0);
  g.apply(g.decision()!.options.find(fence)!);
  let d = g.decision();
  while (d?.options.some((c) => c.kind === "arrange")) {
    g.apply(d.options.find((c) => c.kind === "arrange")!);
    d = g.decision();
  }
  // "Once per turn": no second use although a resource remains
  assert.ok(!(d?.options ?? []).some(fence));
});
