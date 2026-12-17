import assert from "node:assert/strict";
import { test } from "node:test";
import { isDeepStrictEqual } from "node:util";
import type { Choice } from "../game.ts";
import { blank, fleet, kinds, learns, s, turn } from "../test.ts";

const annex = (system: number, slot = 0) => ({ kind: "annex", system, slot }) as Choice;
const offered = (g: ReturnType<typeof blank>, c: Choice) => kinds(g, 0, "build").some((o) => isDeepStrictEqual(o, c));

test("L26 Annex: only while Tyrant is declared, and only on a Rival building you control", () => {
  const g = blank();
  fleet(g);
  learns(g, 0, "L26");
  g.buildings[s("1.1")][0] = { owner: 1, kind: "city", damaged: false };
  g.fresh[s("1.1")] = [1, 0, 0];
  g.buildings[s("1.3")][0] = { owner: 1, kind: "city", damaged: false };
  g.fresh[s("1.3")] = [1, 2, 0];
  turn(g, 0, "construction", 1);
  // "While Tyrant is declared": nothing without the declaration
  assert.ok(!offered(g, annex(s("1.1"))));
  g.markers[0].box = "tyrant";
  // "replace any city or starport you control": a controlled Rival city qualifies
  assert.ok(offered(g, annex(s("1.1"))));
  // "you control": a Rival who has more fresh ships controls it, so no
  assert.ok(!offered(g, annex(s("1.3"))));
});

test("L26 Annex: the Rival's city goes back to their board and a Loyal city comes off yours", () => {
  const g = blank();
  fleet(g);
  learns(g, 0, "L26");
  g.markers[0].box = "tyrant";
  g.buildings[s("1.1")][0] = { owner: 1, kind: "city", damaged: false };
  g.fresh[s("1.1")] = [1, 0, 0];
  g.players[1].cities = 4;
  g.players[0].cities = 5;
  turn(g, 0, "construction", 1);
  g.stack = [{ t: "act", seat: 0 }];
  g.apply(annex(s("1.1")));
  g.decision();
  // "replace ... with a Loyal city ... (Cities return to player boards.)"
  assert.deepEqual([g.buildings[s("1.1")][0]?.owner, g.buildings[s("1.1")][0]?.kind, g.players[1].cities, g.players[0].cities], [0, "city", 5, 4]);
});

test("L26 Annex: a city can't be annexed with no Loyal city left, but a starport still can", () => {
  const g = blank();
  fleet(g);
  learns(g, 0, "L26");
  g.markers[0].box = "tyrant";
  g.buildings[s("1.1")][0] = { owner: 1, kind: "city", damaged: false };
  g.fresh[s("1.1")] = [1, 0, 0];
  g.buildings[s("1.2")][0] = { owner: 1, kind: "starport", damaged: false };
  g.fresh[s("1.2")] = [1, 0, 0];
  g.players[0].cities = 0;
  turn(g, 0, "construction", 1);
  // FAQ: "You cannot Annex a building if the corresponding Loyal building supply is empty."
  assert.ok(!offered(g, annex(s("1.1"))));
  assert.ok(offered(g, annex(s("1.2"))));
});
