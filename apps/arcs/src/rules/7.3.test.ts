import assert from "node:assert/strict";
import { test } from "node:test";
import type { Choice } from "../game.ts";
import { blank, kinds, s, turn } from "../test.ts";

const moves = (c: Choice[], from: number, to: number) => c.filter((x): x is Extract<Choice, { kind: "move" }> => x.kind === "move" && x.from === from && x.to === to);
const catapult = (g: ReturnType<typeof blank>) => g.stack.some((t) => t.t === "catapult");

test("7.3 Move: any number of Loyal ships may move, and only Loyal ones", () => {
  const g = blank(3);
  g.fresh[s("1.1")] = [3, 0, 0];
  g.fresh[s("1.2")] = [0, 2, 0];
  turn(g, 0, "mobilization", 1);
  g.stack = [{ t: "act", seat: 0 }];
  const options = kinds(g, 0, "move");
  const counts = moves(options, s("1.1"), s("1.0")).map((c) => c.fresh);
  // "Move any number of Loyal ships from one system to an adjacent system"
  assert.ok(
    [1, 2, 3].every((n) => counts.includes(n)),
    "1, 2 or 3 ships",
  );
  // "Loyal ships": a Rival's ships can't be moved
  assert.ok(!options.some((c) => c.kind === "move" && c.from === s("1.2")));
});

test("7.3.2 Catapult: a move from a Loyal starport may keep moving, a move from elsewhere may not", () => {
  const g = blank(3);
  g.buildings[s("1.1")][0] = { owner: 0, kind: "starport", damaged: false };
  g.fresh[s("1.1")] = [2, 0, 0];
  turn(g, 0, "mobilization", 1);
  g.stack = [{ t: "act", seat: 0 }];
  g.apply({ kind: "move", from: s("1.1"), to: s("1.0"), fresh: 2, damaged: 0 });
  // "If you move from a system with a Loyal starport, you may take Catapult moves"
  assert.ok(catapult(g));
  const further = moves(g.decision()?.options ?? [], s("1.0"), s("1.2"));
  assert.ok(
    further.some((c) => c.fresh === 2),
    "keep moving the ships on from the gate",
  );

  const h = blank(3);
  h.fresh[s("1.1")] = [2, 0, 0];
  turn(h, 0, "mobilization", 1);
  h.stack = [{ t: "act", seat: 0 }];
  h.apply({ kind: "move", from: s("1.1"), to: s("1.0"), fresh: 2, damaged: 0 });
  // no Loyal starport, so no Catapult moves
  assert.ok(!catapult(h));
});

test("7.3.2 Catapult: it ends at any planet or at a gate controlled by anyone else", () => {
  const g = blank(3);
  g.buildings[s("1.1")][0] = { owner: 0, kind: "starport", damaged: false };
  g.fresh[s("1.1")] = [2, 0, 0];
  turn(g, 0, "mobilization", 1);
  g.stack = [{ t: "act", seat: 0 }];
  g.apply({ kind: "move", from: s("1.1"), to: s("1.2"), fresh: 2, damaged: 0 });
  // "until they move to ... any planet"
  assert.ok(!catapult(g));

  const h = blank(3);
  h.buildings[s("1.1")][0] = { owner: 0, kind: "starport", damaged: false };
  h.fresh[s("1.1")] = [2, 0, 0];
  h.fresh[s("1.0")] = [0, 1, 0];
  turn(h, 0, "mobilization", 1);
  h.stack = [{ t: "act", seat: 0 }];
  h.apply({ kind: "move", from: s("1.1"), to: s("1.0"), fresh: 2, damaged: 0 });
  // "until they move to a gate controlled by anyone else"
  assert.ok(!catapult(h));
});
