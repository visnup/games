import assert from "node:assert/strict";
import { test } from "node:test";
import { isDeepStrictEqual } from "node:util";
import type { Choice } from "../game.ts";
import { blank, fleet, secure, s } from "../test.ts";

const city = (owner: number) => ({ owner, kind: "city" as const, damaged: false });
const free = (system: string, slot = 0): Choice => ({ kind: "liberate", system: s(system), slot });

test("BC29 When Secured: may return any one city you control, Rival's too, but not one you don't control", () => {
  const g = blank();
  fleet(g);
  g.players[1].cities = 4;
  // own city, Rival city I control, Rival city nobody controls
  g.fresh[s("1.1")][0] = 1;
  g.buildings[s("1.1")][0] = city(0);
  g.fresh[s("3.1")][0] = 1;
  g.buildings[s("3.1")][0] = city(1);
  g.buildings[s("5.1")][0] = city(1);
  secure(g, 0, "BC29");
  const options = g.decision()!.options;
  // "any one city you control": Loyal or Rival, but it must be controlled
  assert.ok(
    options.some((c) => isDeepStrictEqual(c, free("1.1"))),
    "own city",
  );
  assert.ok(
    options.some((c) => isDeepStrictEqual(c, free("3.1"))),
    "controlled Rival city",
  );
  assert.ok(!options.some((c) => isDeepStrictEqual(c, free("5.1"))), "uncontrolled Rival city");
  g.apply(free("3.1"));
  g.decision();
  // "return ... to its player board"
  assert.deepEqual([g.buildings[s("3.1")][0], g.players[1].cities], [null, 5]);
});

test("BC29 When Secured: if you return a city you may seize the initiative, and the card is shuffled into the Court deck", () => {
  const g = blank();
  fleet(g);
  g.fresh[s("1.1")][1] = 1;
  g.buildings[s("1.1")][0] = city(1);
  g.players[1].cities = 4;
  secure(g, 1, "BC29");
  g.decision();
  g.apply(free("1.1"));
  const options = g.decision()!.options;
  // "If you do, you may seize the initiative": offered, and optional
  assert.ok(options.some((c) => c.kind === "initiative"));
  assert.ok(options.some((c) => c.kind !== "initiative"));
  g.apply({ kind: "initiative" });
  g.decision();
  assert.equal(g.seized, 1);
  // "Shuffle this card into the Court deck", not the Court discard pile
  assert.ok([...g.courtDeck, ...g.court.map((c) => c.card)].some((c) => c.id === "BC29"));
  assert.ok(!g.courtDiscard.some((c) => c.id === "BC29"));
});

test("BC29 When Secured: securing while leading still lets you return a city but offers no seize", () => {
  const g = blank();
  fleet(g);
  g.fresh[s("1.1")][0] = 1;
  g.buildings[s("1.1")][0] = city(0);
  g.players[0].cities = 4;
  secure(g, 0, "BC29");
  g.decision();
  g.apply(free("1.1"));
  // FAQ: "you may return a city you control, but you don't seize the initiative"
  assert.equal(g.players[0].cities, 5);
  assert.ok(!(g.decision()?.options ?? []).some((c) => c.kind === "initiative"));
  assert.equal(g.seized, null);
});
