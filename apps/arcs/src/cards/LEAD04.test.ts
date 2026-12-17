import assert from "node:assert/strict";
import { test } from "node:test";
import { blank, card, fleet, leads, s, turn } from "../test.ts";

test("LEAD04 Ambitious: declaring offers a gain of any one resource, before any actions", () => {
  const g = blank(3);
  fleet(g);
  leads(g, 0, "LEAD04");
  g.initiative = 0;
  g.players[0].hand = [card("aggression", 3), card("aggression", 4)];
  g.stack = [{ t: "lead" }];
  const lead = g.decision()!.options.find((c) => c.kind === "lead" && c.card === card("aggression", 3) && c.declare !== null)!;
  assert.ok(lead);
  g.apply(lead);
  const gains = (g.decision()?.options ?? []).flatMap((c) => (c.kind === "gain" ? [c.resource] : []));
  // "you may gain any resource": the player picks, all five types are offered
  assert.deepEqual([...gains].sort(), ["fuel", "material", "psionic", "relic", "weapon"]);
});

test("LEAD04 Callow: cannot tax a Loyal city it doesn't control, but can tax controlled Loyal and Rival cities", () => {
  const g = blank(3);
  fleet(g);
  leads(g, 0, "LEAD04");
  // Loyal city, Rival has more fresh ships: not controlled
  g.buildings[s("1.1")][0] = { owner: 0, kind: "city", damaged: false };
  g.fresh[s("1.1")] = [1, 2, 0];
  // Loyal city, controlled
  g.buildings[s("1.2")][0] = { owner: 0, kind: "city", damaged: false };
  g.fresh[s("1.2")] = [1, 0, 0];
  // Rival city, controlled
  g.buildings[s("2.1")][0] = { owner: 1, kind: "city", damaged: false };
  g.fresh[s("2.1")] = [1, 0, 0];
  turn(g, 0, "administration", 1);
  const taxed = g.actions(0, ["tax"]).flatMap((c) => (c.kind === "tax" ? [c.system] : []));
  // "You cannot tax cities that you do not control."
  assert.ok(!taxed.includes(s("1.1")), "uncontrolled Loyal city");
  assert.ok(taxed.includes(s("1.2")), "controlled Loyal city");
  assert.ok(taxed.includes(s("2.1")), "controlled Rival city");
});
