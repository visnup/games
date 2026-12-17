import assert from "node:assert/strict";
import { test } from "node:test";
import type { Choice, Of } from "../game.ts";
import { blank, fleet, learns, s, turn } from "../test.ts";

const moves = (options: Choice[]) => options.filter((c): c is Of<"move"> => c.kind === "move");

function start(fresh: number, damaged: number) {
  const g = blank(3);
  fleet(g);
  learns(g, 0, "L03");
  g.fresh[s("1.1")][0] = fresh;
  g.damaged[s("1.1")][0] = damaged;
  turn(g, 0, "mobilization", 1);
  g.stack = [{ t: "act", seat: 0 }];
  return g;
}

test("L03 Sprinter Drives: may move fresh ships one more time, and may decline", () => {
  const g = start(2, 0);
  g.apply({ kind: "move", from: s("1.1"), to: s("1.2"), fresh: 2, damaged: 0 });
  const options = g.decision()?.options ?? [];
  // "you may move any of them one more time": the ships that just moved can move on from where they are
  assert.ok(moves(options).some((c) => c.from === s("1.2") && c.fresh === 2 && c.damaged === 0));
  // "you may": the bonus move can be declined
  assert.ok(options.some((c) => c.kind === "done" || c.kind === "stop"));
});

test("L03 Sprinter Drives: damaged ships move with them once but never one more time", () => {
  const g = start(1, 1);
  g.apply({ kind: "move", from: s("1.1"), to: s("1.2"), fresh: 1, damaged: 1 });
  const bonus = moves(g.decision()?.options ?? []);
  // "Damaged ships can move with them once, but won't move one more time"
  assert.ok(bonus.length > 0);
  assert.ok(bonus.every((c) => c.damaged === 0 && c.fresh <= 1));

  const h = start(0, 1);
  h.apply({ kind: "move", from: s("1.1"), to: s("1.2"), fresh: 0, damaged: 1 });
  // "When you move fresh Loyal ships": a move of only damaged ships gives no bonus move
  assert.deepEqual(moves(h.decision()?.options ?? []), []);
});

test("L03 Sprinter Drives: the bonus move doesn't trigger another bonus move", () => {
  const g = start(2, 0);
  g.apply({ kind: "move", from: s("1.1"), to: s("1.2"), fresh: 2, damaged: 0 });
  const next = moves(g.decision()?.options ?? []).find((c) => c.from === s("1.2") && c.to === s("1.3") && c.fresh === 2 && c.damaged === 0)!;
  assert.ok(next);
  g.apply(next);
  // "but not with Sprinter Drives" / FAQ: it is not recursive; the single pip is spent, so nothing more to move
  assert.deepEqual(moves(g.decision()?.options ?? []), []);
});
