import assert from "node:assert/strict";
import { test } from "node:test";
import { blank, kinds, leads, s, turn } from "../test.ts";

test("LEAD05 Committed: the 2 extra dice are mandatory, so a battle never collects fewer than 2", () => {
  const g = blank(3);
  leads(g, 0, "LEAD05");
  const x = s("1.1");
  g.fresh[x] = [1, 1, 0];
  turn(g, 0);
  const totals = kinds(g, 0, "battle").map((c) => (c.kind === "battle" ? c.assault + c.skirmish + c.raid : -1));
  assert.ok(totals.length > 0);
  // FAQ: "collecting these two dice is mandatory"; 1 ship may collect 1 die, plus 2 extra
  assert.ok(
    totals.every((n) => n >= 2 && n <= 3),
    `totals ${totals}`,
  );
  // "In battle, you collect 2 extra dice": 1 ship collects up to 3
  assert.equal(Math.max(...totals), 3);
});

test("LEAD05 Disorganized: a move carries at most 2 ships, fresh and damaged together, and 2 is offered", () => {
  const g = blank(3);
  leads(g, 0, "LEAD05");
  const x = s("1.1");
  g.fresh[x] = [3, 0, 0];
  g.damaged[x] = [2, 0, 0];
  turn(g, 0);
  const sizes = kinds(g, 0, "move").map((c) => (c.kind === "move" ? c.fresh + c.damaged : -1));
  assert.ok(sizes.length > 0);
  // "You cannot move more than 2 ships at a time"
  assert.ok(
    sizes.every((n) => n <= 2),
    `sizes ${sizes}`,
  );
  assert.equal(Math.max(...sizes), 2);
});
