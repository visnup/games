import assert from "node:assert/strict";
import test from "node:test";
import type { Choice } from "../game.ts";
import { TYPE } from "../map.ts";
import { blank, s, turn } from "../test.ts";

const taxes = (g: ReturnType<typeof blank>, system: number, slot = 0) => g.actions(0, ["tax"]).filter((c): c is Extract<Choice, { kind: "tax" }> => c.kind === "tax" && c.system === system && c.slot === slot);

test("7.1.1.1 Tax: may choose a Loyal city or a Rival city you control, not one you don't", () => {
  const g = blank();
  g.buildings[s("1.1")][0] = { owner: 0, kind: "city", damaged: false };
  g.buildings[s("1.2")][0] = { owner: 1, kind: "city", damaged: false };
  g.buildings[s("1.3")][0] = { owner: 2, kind: "city", damaged: false };
  g.fresh[s("1.2")][0] = 1;
  turn(g, 0, "administration", 1);
  // "Choose a Loyal city or choose a Rival city you control"
  assert.ok(taxes(g, s("1.1")).length > 0, "Loyal city");
  assert.ok(taxes(g, s("1.2")).length > 0, "Rival city you control");
  assert.equal(taxes(g, s("1.3")).length, 0, "Rival city you don't control");
});

test("7.1.1.3 Tax: taxing a Rival city captures 1 of their agents even with no resource to gain; a Loyal city captures none", () => {
  const g = blank();
  const sys = s("1.2");
  g.buildings[sys][0] = { owner: 1, kind: "city", damaged: false };
  g.fresh[sys][0] = 1;
  g.supply[TYPE[sys]!] = 0;
  turn(g, 0, "administration", 1);
  g.stack = [{ t: "act", seat: 0 }];
  // "you also capture 1 agent of that Rival from their supply, even if you didn't gain the resource"
  g.apply(taxes(g, sys)[0]);
  g.decision();
  assert.deepEqual([g.players[0].captives[1], g.players[1].agents], [1, 9]);
  assert.ok(g.players[0].slots.every((r) => r === null));

  const h = blank();
  const own = s("1.1");
  h.buildings[own][0] = { owner: 0, kind: "city", damaged: false };
  turn(h, 0, "administration", 1);
  h.stack = [{ t: "act", seat: 0 }];
  // "If you tax a Rival city": a Loyal city captures nothing
  h.apply(taxes(h, own)[0]);
  h.decision();
  assert.equal(
    h.players[0].captives.reduce((a, b) => a + b, 0),
    0,
  );
  assert.equal(h.players[0].slots.filter((r) => r === TYPE[own]).length, 1);
});

test("7.1.2 Tax Limit: a city can't be taxed twice in a turn, but another city still can", () => {
  const g = blank();
  g.buildings[s("1.1")][0] = { owner: 0, kind: "city", damaged: false };
  g.buildings[s("2.1")][0] = { owner: 0, kind: "city", damaged: false };
  turn(g, 0, "administration", 3);
  g.stack = [{ t: "act", seat: 0 }];
  g.apply(taxes(g, s("1.1"))[0]);
  g.decision();
  // "You cannot tax a city more than once per turn"
  assert.equal(taxes(g, s("1.1")).length, 0);
  assert.ok(taxes(g, s("2.1")).length > 0);
});
