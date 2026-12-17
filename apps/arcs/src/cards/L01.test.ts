import assert from "node:assert/strict";
import { test } from "node:test";
import { isDeepStrictEqual } from "node:util";
import type { Choice } from "../game.ts";
import { blank, fleet, kinds, learns, s, turn } from "../test.ts";

const summons = (c: Choice[]) => c.filter((x) => x.kind === "build" && x.summon);

test("L01 Summon: offered at a Rival city you control, not at one nobody controls", () => {
  const g = blank(3);
  fleet(g);
  learns(g, 0, "L01");
  const x = s("1.1");
  const y = s("1.2");
  g.fresh[x] = [2, 1, 0];
  g.buildings[x][0] = { owner: 1, kind: "city", damaged: false };
  g.buildings[y][0] = { owner: 1, kind: "city", damaged: false };
  turn(g, 0, "construction", 1);
  g.stack = [{ t: "act", seat: 0 }];
  const options = kinds(g, 0, "build");
  // "Yes, even Rival cities you control!"
  assert.ok(options.some((c) => isDeepStrictEqual(c, { kind: "build", system: x, piece: "ship", summon: true })));
  // "any city you control": a Rival city nobody controls doesn't qualify
  assert.ok(!summons(options).some((c) => c.kind === "build" && c.system === y));
});

test("L01 Summon: builds at a city with no starport of yours, once per turn", () => {
  const g = blank(3);
  fleet(g);
  learns(g, 0, "L01");
  const x = s("1.1");
  g.fresh[x] = [1, 0, 0];
  g.buildings[x][0] = { owner: 0, kind: "city", damaged: false };
  turn(g, 0, "construction", 2);
  g.stack = [{ t: "act", seat: 0 }];
  const summon = { kind: "build", system: x, piece: "ship", summon: true } as const;
  // "build 1 ship at any city you control": no starport needed
  assert.ok(kinds(g, 0, "build").some((c) => isDeepStrictEqual(c, summon)));
  g.apply(summon);
  g.decision();
  assert.equal(g.fresh[x][0], 2);
  // "Once per turn": no second Summon even with a pip left
  assert.equal(summons(g.actions(0, ["build"])).length, 0);
});
