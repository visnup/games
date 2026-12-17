import assert from "node:assert/strict";
import { test } from "node:test";
import { isDeepStrictEqual } from "node:util";
import type { Choice } from "../game.ts";
import { blank, court, kinds, leads, turn } from "../test.ts";

const has = (options: Choice[], c: Choice) => options.some((o) => isDeepStrictEqual(o, c));

test("LEAD08 Bold: on declaring, may influence each Court card once, one agent per card, and may stop", () => {
  const g = blank(3);
  leads(g, 0, "LEAD08");
  turn(g, 0);
  g.declares(0, "tyrant");
  const first = g.decision()!.options;
  // "you may influence any number of cards in the Court once": every card is offered
  assert.ok(g.court.every((_, i) => has(first, { kind: "influence", card: i })));
  // "you may": declining is possible
  assert.ok(first.some((c) => c.kind === "stop"));
  g.apply({ kind: "influence", card: 0 });
  const next = g.decision()?.options ?? [];
  // FAQ: "up to one agent on each card in the Court"
  assert.ok(!has(next, { kind: "influence", card: 0 }));
  assert.ok(has(next, { kind: "influence", card: 1 }));
  assert.equal(g.court[0].agents[0], 1);
});

test("LEAD08 Paranoid: cannot secure a Guild card with only 1 Loyal agent, but can with 2", () => {
  const g = blank(3);
  leads(g, 0, "LEAD08");
  g.court[0] = { card: court("BC24"), agents: [1, 0, 0] };
  turn(g, 0);
  // "You cannot secure Guild cards with only 1 Loyal agent on them"
  assert.ok(!has(kinds(g, 0, "secure"), { kind: "secure", card: 0 }));
  g.court[0].agents = [2, 0, 0];
  assert.ok(has(kinds(g, 0, "secure"), { kind: "secure", card: 0 }));
});

test("LEAD08 Paranoid: a Vox card with 1 Loyal agent can still be secured", () => {
  const g = blank(3);
  leads(g, 0, "LEAD08");
  g.court[0] = { card: court("BC31"), agents: [1, 0, 0] };
  turn(g, 0);
  // "(You can secure Vox cards as normal.)"
  assert.ok(has(kinds(g, 0, "secure"), { kind: "secure", card: 0 }));
});
