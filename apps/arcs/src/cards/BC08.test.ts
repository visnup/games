import assert from "node:assert/strict";
import { test } from "node:test";
import { isDeepStrictEqual } from "node:util";
import type { Choice } from "../game.ts";
import { isGate } from "../map.ts";
import { blank, give, ids, prelude, s, turn } from "../test.ts";

const totals = (options: Choice[]) => options.flatMap((c) => (c.kind === "battle" ? [c.assault + c.skirmish + c.raid] : []));

test("BC08 Prelude: may discard this for no effect, so the empty discard is offered", () => {
  const g = blank();
  g.fresh[s("1.1")][0] = 1;
  g.fresh[s("1.1")][1] = 1;
  g.fresh[s("1.1")][2] = 1;
  give(g, 0, "BC08");
  prelude(g, 0);
  // "You may discard this": discarding is optional and also available as a bare discard
  const options = g.decision()!.options;
  assert.ok(options.some((c) => isDeepStrictEqual(c, { kind: "prelude", card: "BC08", empty: true })));
  assert.ok(options.some((c) => c.kind === "done"));
});

test("BC08 Prelude: places 1 ship in each gate that is in play, not just one", () => {
  const g = blank();
  g.fresh[s("1.1")][0] = 1;
  g.fresh[s("1.1")][1] = 1;
  g.fresh[s("1.1")][2] = 1;
  g.blocked[s("3.0")] = true;
  give(g, 0, "BC08");
  prelude(g, 0);
  const place = g.decision()!.options.filter((c): c is Extract<Choice, { kind: "prelude" }> => c.kind === "prelude" && c.card === "BC08" && !c.empty);
  assert.ok(place.length > 0);
  g.apply(place[0]);
  g.decision();
  // "place 1 ship in each gate (unless out of play)"
  const gates = g.fresh.map((row, sys) => [sys, row[0]] as const).filter(([sys]) => isGate(sys));
  assert.ok(gates.length > 1);
  assert.deepEqual(
    gates.map(([sys, n]) => (g.blocked[sys] ? 0 : 1) - n),
    gates.map(() => 0),
  );
  assert.ok(!ids(g.players[0]).includes("BC08"));
});

test("BC08 battle: in a gate you may collect 2 more dice, but not on a planet, and fewer is allowed", () => {
  const gate = blank();
  give(gate, 0, "BC08");
  gate.fresh[s("1.0")][0] = 1;
  gate.fresh[s("1.0")][1] = 1;
  gate.fresh[s("1.1")][2] = 1;
  turn(gate, 0, "aggression", 3);
  const inGate = totals(gate.actions(0, ["battle"]));
  // "When you battle in a gate, you may collect 2 more dice": 1 ship gives up to 3 dice, and "may" allows fewer
  assert.equal(Math.max(...inGate), 3);
  assert.ok(inGate.some((n) => n < 3));

  const planet = blank();
  give(planet, 0, "BC08");
  planet.fresh[s("1.1")][0] = 1;
  planet.fresh[s("1.1")][1] = 1;
  planet.fresh[s("1.0")][2] = 1;
  turn(planet, 0, "aggression", 3);
  // only "in a gate": a planet battle stays at 1 die per ship
  assert.equal(Math.max(...totals(planet.actions(0, ["battle"]))), 1);
});

test("BC08 Prelude, short of ships: places all they have, in the gates they pick", () => {
  const g = blank();
  g.fresh[s("1.1")] = [1, 1, 1];
  g.players[0].ships = 2;
  give(g, 0, "BC08");
  prelude(g, 0);
  g.apply(g.decision()!.options.find((c) => c.kind === "prelude" && c.card === "BC08" && !c.empty)!);
  // 22.3.4: "do the maximum possible". 22.1.2: "the player taking their turn chooses their order"
  const gates = ["1.0", "2.0", "3.0", "4.0", "5.0", "6.0"];
  assert.deepEqual(
    g.decision()!.options,
    gates.map((x) => ({ kind: "land", system: s(x) })),
  );
  g.apply({ kind: "land", system: s("5.0") });
  g.apply(g.decision()!.options.find((c) => c.kind === "land" && c.system === s("2.0"))!);
  g.decision();
  assert.deepEqual(
    gates.map((x) => g.fresh[s(x)][0]),
    [0, 1, 0, 0, 1, 0],
  );
  assert.equal(g.players[0].ships, 0);
});
