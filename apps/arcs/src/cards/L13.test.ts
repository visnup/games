import assert from "node:assert/strict";
import { test } from "node:test";
import { isDeepStrictEqual } from "node:util";
import { RAID } from "../game.ts";
import { blank, fleet, learns, prelude, s } from "../test.ts";

test("L13 Ancient Holdings: a resource held in its slot adds to ambitions", () => {
  const g = blank();
  learns(g, 0, "L13");
  g.players[0].slots = [null, null, null, null, null, null, "material"];
  g.players[1].slots = ["relic", null, null, null, null, null];
  // "It adds to your ambitions."
  assert.equal(g.count("tycoon", g.players[0]), 1);
  assert.equal(g.count("keeper", g.players[1]), 1);
});

test("L13 Ancient Holdings: a resource held in its slot can be spent in the Prelude", () => {
  const g = blank();
  fleet(g);
  learns(g, 0, "L13");
  g.fresh[s("1.1")][0] = 1;
  g.players[0].slots = [null, null, null, null, null, null, "fuel"];
  prelude(g, 0, "mobilization", 1);
  // "You can spend it."
  const options = g.decision()!.options;
  assert.ok(options.some((c) => isDeepStrictEqual(c, { kind: "spend", slot: 6, as: "fuel" })));
});

test("L13 Ancient Holdings: its slot has a raid cost of 4 keys", () => {
  // "raid cost of 4 keys" for the seventh slot
  assert.equal(RAID[6], 4);
});
