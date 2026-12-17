import assert from "node:assert/strict";
import test from "node:test";
import { isDeepStrictEqual } from "node:util";
import type { Choice } from "../game.ts";
import { blank, fleet, learns, prelude } from "../test.ts";

const declare = (ambition: string) => ({ kind: "prelude", card: "L27", ambition }) as Choice;
const offered = (options: Choice[]) => options.filter((c) => c.kind === "prelude" && c.card === "L27");

test("L27 Prelude: only while Tycoon is declared, one option per undeclared ambition, and it may be skipped", () => {
  const off = blank();
  fleet(off);
  learns(off, 0, "L27");
  prelude(off, 0);
  // "While Tycoon is declared": nothing is offered when Tycoon is not declared
  assert.deepEqual(offered(off.decision()?.options ?? []), []);

  const g = blank();
  fleet(g);
  learns(g, 0, "L27");
  g.declare(1, "tycoon");
  prelude(g, 0);
  const options = g.decision()!.options;
  // "declare exactly 1 undeclared ambition": a choice for each undeclared ambition, none for Tycoon
  assert.equal(offered(options).length, 4);
  for (const a of ["tyrant", "warlord", "keeper", "empath"])
    assert.ok(
      options.some((c) => isDeepStrictEqual(c, declare(a))),
      a,
    );
  assert.ok(!options.some((c) => isDeepStrictEqual(c, declare("tycoon"))));
  // "you may": declining is possible
  assert.ok(options.some((c) => c.kind === "done"));
});

test("L27 Prelude: discards all your Material and Fuel, declares the chosen ambition, and places no zero marker", () => {
  const g = blank();
  fleet(g);
  learns(g, 0, "L27");
  g.declare(1, "tycoon");
  g.players[0].slots = ["material", "weapon", "fuel", "material", "relic", null];
  prelude(g, 0);
  g.leadNumber = 3;
  // "discard all of your Material and Fuel to declare exactly 1 undeclared ambition. Do not place the zero marker."
  g.apply(declare("keeper"));
  g.decision();
  const held = [...g.players[0].slots, ...g.players[0].extra];
  assert.ok(!held.includes("material") && !held.includes("fuel"), "all Material and Fuel gone");
  assert.ok(held.includes("weapon") && held.includes("relic"), "other resources stay");
  assert.ok(g.live("keeper"));
  assert.equal(g.leadNumber, 3, "the lead card's number is not zeroed");
});

test("L27 Prelude: usable with no Material or Fuel at all", () => {
  const g = blank();
  fleet(g);
  learns(g, 0, "L27");
  g.declare(1, "tycoon");
  g.players[0].slots = ["weapon", null, null, null, null, null];
  prelude(g, 0);
  // FAQ: "You can use its ability even if you have zero Material and Fuel."
  assert.ok(g.decision()!.options.some((c) => isDeepStrictEqual(c, declare("empath"))));
});
