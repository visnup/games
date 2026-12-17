import assert from "node:assert/strict";
import test from "node:test";
import { isDeepStrictEqual } from "node:util";
import type { Choice } from "../game.ts";
import { SHIP } from "../game.ts";
import { blank, kinds, learns, s, turn } from "../test.ts";

test("L18 Martyr: destroys 1 fresh Loyal ship to destroy a chosen non-Loyal ship, taken as a Trophy", () => {
  const g = blank(3);
  learns(g, 0, "L18");
  const x = s("1.1");
  g.fresh[x] = [2, 1, 0];
  g.damaged[x] = [0, 1, 0];
  turn(g, 0);
  g.stack = [{ t: "act", seat: 0 }];
  const fresh = { kind: "martyr", system: x, owner: 1 } as Choice;
  const damaged = { kind: "martyr", system: x, owner: 1, damaged: true } as Choice;
  const options = kinds(g, 0, "move");
  // "destroy 1 ship that is not Loyal": the player picks which one, fresh or damaged
  assert.ok(options.some((c) => isDeepStrictEqual(c, fresh)));
  assert.ok(options.some((c) => isDeepStrictEqual(c, damaged)));
  g.apply(damaged);
  g.decision();
  // "taking it as a Trophy. (Your Loyal ship does not become a Trophy.)"
  assert.deepEqual([g.players[0].trophies[1][SHIP], g.players[1].trophies[0][SHIP], g.players[0].trophies[0][SHIP]], [1, 0, 0]);
  // "Destroy 1 fresh Loyal ship": exactly one of yours, and the chosen damaged ship, not the fresh one
  assert.deepEqual([g.fresh[x][0], g.fresh[x][1], g.damaged[x][1]], [1, 1, 0]);
});

test("L18 Martyr: may destroy your own fresh ship with no non-Loyal ship to destroy, but needs a fresh one", () => {
  const g = blank(3);
  learns(g, 0, "L18");
  const x = s("1.1");
  const y = s("2.1");
  g.fresh[x] = [1, 0, 0];
  g.damaged[y] = [1, 0, 0];
  turn(g, 0);
  g.stack = [{ t: "act", seat: 0 }];
  const options = kinds(g, 0, "move");
  // FAQ: "Can I use this to simply destroy one of my own ships...? Sure, if you want."
  assert.ok(options.some((c) => isDeepStrictEqual(c, { kind: "martyr", system: x })));
  // "Destroy 1 fresh Loyal ship": a damaged Loyal ship can't be martyred
  assert.ok(!options.some((c) => c.kind === "martyr" && c.system === y));
  g.apply({ kind: "martyr", system: x });
  g.decision();
  assert.equal(g.fresh[x][0], 0);
  assert.equal(g.players[0].trophies[0][SHIP], 0);
});
