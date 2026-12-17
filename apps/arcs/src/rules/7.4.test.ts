import assert from "node:assert/strict";
import { test } from "node:test";
import { isDeepStrictEqual } from "node:util";
import type { Choice } from "../game.ts";
import { blank, s, turn } from "../test.ts";

test("7.4.1 repair: may repair a damaged Loyal ship or building anywhere on the map, but never a Rival's", () => {
  const g = blank(3);
  g.damaged[s("1.1")][0] = 1;
  g.buildings[s("4.2")][0] = { owner: 0, kind: "city", damaged: true };
  g.damaged[s("6.2")][1] = 1;
  g.buildings[s("5.1")][0] = { owner: 1, kind: "starport", damaged: true };
  turn(g, 0, "construction", 1);
  const options = g.actions(0, ["repair"]);
  // "Stand up 1 damaged Loyal ship, or flip over 1 damaged Loyal building. (This can be anywhere on the map!)"
  assert.ok(options.some((c) => isDeepStrictEqual(c, { kind: "repair", system: s("1.1"), piece: "ship" } as Choice)));
  assert.ok(options.some((c) => isDeepStrictEqual(c, { kind: "repair", system: s("4.2"), piece: "city" } as Choice)));
  // "Loyal": Rival's damaged pieces are not offered
  assert.ok(!options.some((c) => c.kind === "repair" && (c.system === s("6.2") || c.system === s("5.1"))));
});

test("7.4.1 repair: a ship repair stands up exactly 1 of several damaged ships", () => {
  const g = blank(3);
  g.damaged[s("1.1")][0] = 3;
  g.fresh[s("1.1")][0] = 0;
  turn(g, 0, "construction", 1);
  g.stack = [{ t: "act", seat: 0 }];
  g.apply({ kind: "repair", system: s("1.1"), piece: "ship" });
  g.decision();
  // "Stand up 1 damaged Loyal ship"
  assert.deepEqual([g.damaged[s("1.1")][0], g.fresh[s("1.1")][0]], [2, 1]);
});

test("7.4.1 repair: a building repair flips over only 1 of several damaged buildings", () => {
  const g = blank(3);
  g.buildings[s("1.1")][0] = { owner: 0, kind: "city", damaged: true };
  g.buildings[s("1.1")][1] = { owner: 0, kind: "starport", damaged: true };
  turn(g, 0, "construction", 1);
  g.stack = [{ t: "act", seat: 0 }];
  g.apply({ kind: "repair", system: s("1.1"), piece: "city" });
  g.decision();
  // "flip over 1 damaged Loyal building"
  assert.deepEqual([g.buildings[s("1.1")][0]!.damaged, g.buildings[s("1.1")][1]!.damaged], [false, true]);
});
