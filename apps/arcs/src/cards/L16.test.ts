import assert from "node:assert/strict";
import { test } from "node:test";
import type { Choice } from "../game.ts";
import { blank, learns, s, turn } from "../test.ts";

const guides = (cs: Choice[]) => cs.filter((c): c is Extract<Choice, { kind: "guide" }> => c.kind === "guide");

test("L16 Guide: moves Rival ships out of a fresh Loyal starport's system, or into it", () => {
  const g = blank();
  learns(g, 0, "L16");
  g.buildings[s("1.1")][0] = { owner: 0, kind: "starport", damaged: false };
  g.fresh[s("1.1")][1] = 2;
  g.fresh[s("1.2")][1] = 1;
  turn(g, 0, "mobilization", 1);
  const options = guides(g.actions(0, ["move"]));
  // "Move any number of any ships (even if not Loyal) from a system with a fresh Loyal starport to an adjacent system"
  assert.ok(
    options.some((c) => c.from === s("1.1") && c.to === s("1.2")),
    "Rival ships out of the starport's system",
  );
  // "or vice versa"
  assert.ok(
    options.some((c) => c.from === s("1.2") && c.to === s("1.1")),
    "Rival ships into the starport's system",
  );
});

test("L16 Guide: needs a fresh Loyal starport and only reaches adjacent systems, no Catapult", () => {
  const g = blank();
  learns(g, 0, "L16");
  g.buildings[s("1.1")][0] = { owner: 0, kind: "starport", damaged: false };
  g.fresh[s("1.1")][1] = 2;
  g.fresh[s("1.3")][1] = 1;
  turn(g, 0, "mobilization", 1);
  // FAQ: "Force Beams is strictly to an adjacent system. It cannot start a Catapult move."
  for (const c of guides(g.actions(0, ["move"]))) {
    assert.ok(g.adj[c.from].includes(c.to), "adjacent only");
    assert.ok(c.from === s("1.1") || c.to === s("1.1"), "one end is the starport's system");
  }

  const h = blank();
  learns(h, 0, "L16");
  h.buildings[s("1.1")][0] = { owner: 0, kind: "starport", damaged: true };
  h.fresh[s("1.1")][1] = 2;
  h.fresh[s("1.2")][1] = 1;
  turn(h, 0, "mobilization", 1);
  // "a system with a fresh Loyal starport": a damaged one doesn't qualify
  assert.deepEqual(guides(h.actions(0, ["move"])), []);
});
