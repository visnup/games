import assert from "node:assert/strict";
import { test } from "node:test";
import type { Choice, Of } from "../game.ts";
import { blank, kinds, learns, s, turn } from "../test.ts";

/** Starts a battle at `at` by `seat` against `defender`, and returns what the engine asks next. */
function battle(g: ReturnType<typeof blank>, seat: number, at: number, defender: number) {
  turn(g, seat);
  g.stack = [{ t: "act", seat }];
  const c = kinds(g, seat, "battle").find((x): x is Of<"battle"> => x.kind === "battle" && x.system === at && x.defender === defender)!;
  assert.ok(c, "the battle is legal");
  g.apply(c);
  return g.decision();
}
const into = (options: Choice[], at: number) => options.filter((c): c is Of<"move"> => c.kind === "move" && c.to === at);

test("L15 Predictive Sensors: the defender may move any number of fresh ships from each adjacent system, or decline", () => {
  const g = blank(3);
  learns(g, 1, "L15");
  const at = s("1.1");
  g.fresh[at] = [2, 1, 0];
  g.fresh[s("1.0")][1] = 2;
  g.fresh[s("1.2")][1] = 1;
  const d = battle(g, 0, at, 1);
  const options = d?.options ?? [];
  const moves = into(options, at);
  // "you may move any number of fresh Loyal ships from systems adjacent to the battle system into it"
  assert.equal(d?.seat, 1);
  assert.ok(
    moves.some((c) => c.from === s("1.0") && c.fresh === 2),
    "all the ships of one system, not just one",
  );
  assert.ok(
    moves.some((c) => c.from === s("1.2")),
    "each adjacent system is offered",
  );
  // "you may": declining is always possible
  assert.ok(options.some((c) => c.kind === "done" || c.kind === "stop"));
});

test("L15 Predictive Sensors: only fresh ships from adjacent systems can move in", () => {
  const g = blank(3);
  learns(g, 1, "L15");
  const at = s("1.1");
  g.fresh[at] = [2, 1, 0];
  g.fresh[s("1.0")][1] = 1;
  g.damaged[s("1.2")][1] = 1;
  g.fresh[s("1.3")][1] = 1;
  const d = battle(g, 0, at, 1);
  const moves = into(d?.options ?? [], at);
  // "fresh Loyal ships from systems adjacent to the battle system"
  assert.ok(moves.length > 0);
  assert.ok(
    moves.every((c) => c.from === s("1.0") && c.damaged === 0),
    "no damaged ship, no system two steps away",
  );
});

test("L15 Predictive Sensors: only when defending, not when attacking", () => {
  const g = blank(3);
  learns(g, 1, "L15");
  const at = s("1.1");
  g.fresh[at] = [1, 1, 0];
  g.fresh[s("1.0")][1] = 2;
  const d = battle(g, 1, at, 0);
  // "When defending in battle": the holder attacking gets no move into the battle system
  assert.ok(d);
  assert.ok(!g.stack.some((t) => t.t === "sensors"), "no Sensors prompt for the attacker");
});
