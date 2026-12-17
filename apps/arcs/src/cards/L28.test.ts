import assert from "node:assert/strict";
import { test } from "node:test";
import { isDeepStrictEqual } from "node:util";
import type { Choice, Game } from "../game.ts";
import { blank, fleet, learns, prelude } from "../test.ts";

const declareTycoon = (g: Game) => {
  g.markers.find((m) => m.box === null)!.box = "tycoon";
};
const charms = (g: Game) => (g.decision()?.options ?? []).filter((c): c is Extract<Choice, { kind: "charm" }> => c.kind === "charm");
const clears = (g: Game) => (g.decision()?.options ?? []).filter((c) => c.kind === "prelude" && c.card === "L28" && c.clear);
/** Takes the first arrangement if the engine asks for one after a gain. */
const arranged = (g: Game) => {
  let d = g.decision();
  while (d && d.options.length && d.options.every((c) => c.kind === "arrange")) {
    g.apply(d.options[0]);
    d = g.decision();
  }
  return d;
};
const held = (g: Game) => [...g.players[0].slots, ...g.players[0].extra].filter((r) => r !== null).sort();

test("L28 Charm: only while Tycoon is declared, only Material and Fuel can be discarded, and the gained resource is the player's pick", () => {
  const off = blank();
  fleet(off);
  learns(off, 0, "L28");
  off.players[0].slots = ["material", "fuel", "weapon", null, null, null];
  prelude(off, 0);
  // "While Tycoon is declared": nothing to offer when it isn't
  assert.ok(!(off.decision()?.options ?? []).some((c) => c.kind === "prelude" && c.card === "L28" && !c.clear));

  const g = blank();
  fleet(g);
  learns(g, 0, "L28");
  declareTycoon(g);
  g.players[0].slots = ["material", "fuel", "weapon", null, null, null];
  prelude(g, 0);
  g.apply({ kind: "prelude", card: "L28" });
  const options = charms(g);
  // "discard any number of Material and Fuel to gain 1 resource for each": any of the 5 resources, not Weapon as the discard
  assert.deepEqual([...new Set(options.map((c) => c.give))].sort(), ["fuel", "material"]);
  for (const give of ["material", "fuel"] as const) {
    assert.deepEqual(
      options
        .filter((c) => c.give === give)
        .map((c) => c.gain)
        .sort(),
      ["fuel", "material", "psionic", "relic", "weapon"],
    );
  }
});

test("L28 Charm: discarding two resources gains one resource for each", () => {
  const g = blank();
  fleet(g);
  learns(g, 0, "L28");
  declareTycoon(g);
  g.players[0].slots = ["material", "fuel", null, null, null, null];
  prelude(g, 0);
  g.apply({ kind: "prelude", card: "L28" });
  // "any number ... gain 1 resource for each": two discards, two gains
  assert.ok(charms(g).some((c) => isDeepStrictEqual(c, { kind: "charm", give: "material", gain: "weapon" })));
  g.apply({ kind: "charm", give: "material", gain: "weapon" });
  arranged(g);
  assert.ok(charms(g).some((c) => isDeepStrictEqual(c, { kind: "charm", give: "fuel", gain: "psionic" })));
  g.apply({ kind: "charm", give: "fuel", gain: "psionic" });
  arranged(g);
  assert.deepEqual(held(g), ["psionic", "weapon"]);
});

test("L28 Prelude: may discard this to clear Material and Fuel Outrage, without Tycoon declared", () => {
  const g = blank();
  fleet(g);
  learns(g, 0, "L28");
  g.players[0].outrage = ["material", "psionic", "fuel"];
  prelude(g, 0);
  const options = g.decision()!.options;
  // "You may discard this to clear your Material and Fuel Outrage": offered with no Tycoon, and optional
  const clear = clears(g);
  assert.equal(clear.length, 1);
  assert.ok(options.some((c) => c.kind === "done"));
  g.apply(clear[0]);
  g.decision();
  // clears both Material and Fuel, not Psionic, and the card is discarded
  assert.deepEqual(g.players[0].outrage, ["psionic"]);
  assert.ok(!g.players[0].lore.includes("L28"));
});
