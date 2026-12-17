import assert from "node:assert/strict";
import { test } from "node:test";
import { isDeepStrictEqual } from "node:util";
import type { Choice, Player } from "../game.ts";
import { blank, fleet, give, ids, prelude } from "../test.ts";

const held = (p: Player) => [...p.slots, ...p.extra].filter((r) => r !== null).length;
const steals = (options: Choice[]) => options.filter((c) => c.kind === "prelude" && c.card === "BC20" && !c.empty);

/** Applies the first real steal, then answers any follow-up steal or take choice. */
function steal(g: ReturnType<typeof blank>) {
  const options = steals(g.decision()!.options);
  assert.ok(options.length > 0);
  g.apply(options[0]);
  for (let d = g.decision(); d; d = g.decision()) {
    const pick = d.options.find((c) => c.kind === "steal" || c.kind === "take");
    if (!pick) break;
    g.apply(pick);
  }
}

test("BC20 Prelude: may discard this even when there is nothing to steal, and may decline", () => {
  const g = blank();
  fleet(g);
  give(g, 0, "BC20");
  prelude(g, 0);
  const options = g.decision()!.options;
  // "Can I discard this even if I cannot steal anything? Yes."
  assert.ok(options.some((c) => isDeepStrictEqual(c, { kind: "prelude", card: "BC20", empty: true })));
  // "You may": declining is always possible
  assert.ok(options.some((c) => c.kind === "done"));
});

test("BC20 Prelude: discarding steals a resource from a Rival who has no Guild cards", () => {
  const g = blank();
  fleet(g);
  give(g, 0, "BC20");
  g.players[1].slots = ["relic", null, null, null, null, null];
  prelude(g, 0);
  steal(g);
  // "steal a Guild card or resource": exactly 1 resource moves, and the card is discarded
  assert.deepEqual([held(g.players[0]), held(g.players[1]), ids(g.players[0]).includes("BC20"), g.courtDiscard.some((c) => c.id === "BC20")], [1, 0, false, true]);
});

test("BC20 Prelude: discarding steals a Guild card from a Rival who has no resources", () => {
  const g = blank();
  fleet(g);
  give(g, 0, "BC20");
  give(g, 1, "BC05");
  prelude(g, 0);
  steal(g);
  // "steal a Guild card or resource": the Guild card is a legal target on its own
  assert.deepEqual([ids(g.players[0]), ids(g.players[1])], [["BC05"], []]);
});
