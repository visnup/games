import assert from "node:assert/strict";
import { test } from "node:test";
import { isDeepStrictEqual } from "node:util";
import { blank, kinds, s, turn } from "../test.ts";

const has = (options: unknown[], want: unknown) => options.some((c) => isDeepStrictEqual(c, want));

test("7.2.1 Build: each starport can only build one ship per turn", () => {
  const g = blank();
  const a = s("1.1");
  const b = s("1.2");
  g.buildings[a][0] = { owner: 0, kind: "starport", damaged: false };
  g.buildings[b][0] = { owner: 0, kind: "starport", damaged: false };
  turn(g, 0, "construction", 3);
  // "Each starport can only build one ship per turn"
  assert.ok(has(kinds(g, 0, "build"), { kind: "build", system: a, piece: "ship" }));
  assert.ok(has(kinds(g, 0, "build"), { kind: "build", system: b, piece: "ship" }));
  g.act(0, { kind: "build", system: a, piece: "ship" });
  const after = kinds(g, 0, "build");
  assert.ok(!has(after, { kind: "build", system: a, piece: "ship" }), "the used starport builds no more");
  assert.ok(has(after, { kind: "build", system: b, piece: "ship" }), "the other starport still builds");
});

test("7.2.1 Build: a building needs an empty slot in a system with a Loyal piece", () => {
  const g = blank();
  const withShip = s("1.1");
  const empty = s("1.2");
  const full = s("1.3");
  g.fresh[withShip][0] = 1;
  g.fresh[full][0] = 1;
  g.buildings[full].fill({ owner: 1, kind: "city", damaged: false });
  turn(g, 0, "construction", 3);
  const options = kinds(g, 0, "build");
  // "Place 1 starport or city in an empty building slot in a system with a Loyal piece"
  assert.ok(has(options, { kind: "build", system: withShip, piece: "city" }));
  assert.ok(has(options, { kind: "build", system: withShip, piece: "starport" }));
  assert.ok(!has(options, { kind: "build", system: empty, piece: "city" }), "no Loyal piece there");
  assert.ok(!has(options, { kind: "build", system: empty, piece: "starport" }), "no Loyal piece there");
  assert.ok(!has(options, { kind: "build", system: full, piece: "city" }), "no empty slot");
  assert.ok(!has(options, { kind: "build", system: full, piece: "starport" }), "no empty slot");
});

test("7.2.2 Build: pieces are placed damaged only where someone other than you controls the system", () => {
  const hostile = blank();
  const x = s("1.1");
  hostile.fresh[x] = [1, 2, 0];
  turn(hostile, 0, "construction", 3);
  // "controlled by anyone other than you, place the piece damaged"
  const city = { kind: "build", system: x, piece: "city" } as const;
  assert.ok(has(kinds(hostile, 0, "build"), city));
  hostile.act(0, city);
  assert.equal(hostile.buildings[x].find((b) => b?.owner === 0)?.damaged, true);

  const tie = blank();
  tie.fresh[x] = [1, 1, 0];
  turn(tie, 0, "construction", 3);
  // a tie means no one controls the system, so nobody else controls it
  tie.act(0, city);
  assert.equal(tie.buildings[x].find((b) => b?.owner === 0)?.damaged, false);

  const ship = blank();
  ship.fresh[x] = [1, 2, 0];
  ship.buildings[x][0] = { owner: 0, kind: "starport", damaged: false };
  turn(ship, 0, "construction", 3);
  // the same holds for a ship built at a starport
  ship.act(0, { kind: "build", system: x, piece: "ship" });
  assert.equal(ship.damaged[x][0], 1);
  assert.equal(ship.fresh[x][0], 1);
});
