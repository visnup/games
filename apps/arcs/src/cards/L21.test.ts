import assert from "node:assert/strict";
import { test } from "node:test";
import type { Choice, Game } from "../game.ts";
import { blank, fleet, give, learns, prelude } from "../test.ts";
import { isDeepStrictEqual } from "node:util";

const slots = (r: "relic" | "material") => [r, null, null, null, null, null] as const;

/** Whether `thief` can steal seat 0's resource with Silver-Tongues. */
function stealsFrom0(g: Game, thief: number) {
  give(g, thief, "BC20");
  prelude(g, thief);
  const pick = g.decision()!.options.find((c) => c.kind === "prelude" && c.card === "BC20" && !c.empty);
  if (!pick) return false;
  g.apply(pick);
  g.decision();
  return g.players[0].slots.every((r) => r === null);
}

function setup(keeper: boolean, resource: "relic" | "material" = "relic") {
  const g = blank(3);
  fleet(g);
  learns(g, 0, "L21");
  if (keeper) g.markers[0].box = "keeper";
  g.players[0].slots = [...slots(resource)];
  return g;
}

test("L21 While Keeper is declared: a Rival can steal a Relic only if they have no Relic already", () => {
  // "Rivals cannot steal resources from you that are the same as resources they have already"
  const blocked = setup(true);
  blocked.players[1].slots = [...slots("relic")];
  assert.equal(stealsFrom0(blocked, 1), false, "seat 1 has a Relic already");
  const open = setup(true);
  open.players[1].slots = [...slots("material")];
  assert.equal(stealsFrom0(open, 1), true, "seat 1 has no Relic");
});

test("L21 While Keeper is declared: protection only applies while Keeper is declared", () => {
  const g = setup(false);
  g.players[1].slots = [...slots("relic")];
  // "While Keeper is declared": not declared, so no protection
  assert.equal(stealsFrom0(g, 1), true);
});

test("L21 Keeper's Trust: resources on a Cartel count as resources the Rival has", () => {
  const g = setup(true, "material");
  give(g, 1, "BC03");
  // FAQ: "A player has the resources on Cartel cards. This means Keeper's Trust applies to those resources."
  assert.equal(stealsFrom0(g, 1), false, "seat 1 has Material from its Cartel");
});

test("L21 Prelude: may discard this to clear your Relic Outrage", () => {
  const g = blank(3);
  fleet(g);
  learns(g, 0, "L21");
  g.players[0].outrage = ["relic"];
  g.players[0].agents = 9;
  prelude(g, 0);
  const options = g.decision()!.options;
  const clear = options.find((c) => c.kind === "prelude" && c.card === "L21") as Choice;
  // "You may discard this to clear your Relic Outrage": offered, and optional
  assert.ok(clear, "the Prelude is offered");
  assert.ok(
    options.some((c) => isDeepStrictEqual(c, { kind: "done" })),
    "it may be skipped",
  );
  g.apply(clear);
  g.decision();
  assert.deepEqual(g.players[0].outrage, []);
  assert.ok(!g.players[0].lore.includes("L21"), "the card is discarded");
});
