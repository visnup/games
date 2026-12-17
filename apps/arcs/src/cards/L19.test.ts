import assert from "node:assert/strict";
import { test } from "node:test";
import { blank, fleet, learns, prelude } from "../test.ts";

test("L19 Prelude: may discard this to clear only your Psionic Outrage, and may decline", () => {
  const g = blank();
  fleet(g);
  learns(g, 0, "L19");
  g.players[0].outrage = ["psionic", "fuel"];
  prelude(g, 0);
  const options = g.decision()!.options;
  const clear = options.find((c) => c.kind === "prelude" && c.card === "L19" && !c.empty);
  // "Prelude: You may discard this to clear your Psionic Outrage"
  assert.ok(clear, "the Prelude is offered");
  // "You may": declining is always possible
  assert.ok(options.some((c) => c.kind === "done"));
  g.apply(clear);
  g.decision();
  // "clear your Psionic Outrage": other Outrage stays, the card is discarded
  assert.deepEqual(g.players[0].outrage, ["fuel"]);
  assert.deepEqual(g.players[0].lore, []);
});

test("L19 Empath's Vision: rerolls only while Empath is declared, even when a Rival declared it", () => {
  const g = blank();
  fleet(g);
  learns(g, 0, "L19");
  // "While Empath is declared": not before it is declared
  assert.equal(g.visionary(0), false);
  g.declare(1, "empath");
  g.decision();
  // "While Empath is declared": anyone's declaration counts, and the holder may reroll
  assert.equal(g.live("empath"), true);
  assert.equal(g.visionary(0), true);
  // only the holder of the card gets the reroll
  assert.equal(g.visionary(2), false);
});
