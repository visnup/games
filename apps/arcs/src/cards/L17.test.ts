import assert from "node:assert/strict";
import test from "node:test";
import { blank, kinds, learns, s, turn } from "../test.ts";

const raids = (g: ReturnType<typeof blank>) =>
  kinds(g, 0, "battle")
    .filter((c) => c.kind === "battle" && c.system === s("1.1") && c.defender === 1)
    .map((c) => (c.kind === "battle" ? c.raid : 0));

test("L17 Raider Exosuits: with no defending buildings in the battle system, you may collect up to 1 raid die, not more, and may take none", () => {
  const g = blank(3);
  learns(g, 0, "L17");
  g.fresh[s("1.1")] = [3, 1, 0];
  g.buildings[s("1.2")][0] = { owner: 1, kind: "city", damaged: false };
  turn(g, 0);
  const r = raids(g);
  // "if there are no defending buildings, you may collect up to 1 raid die"
  assert.equal(Math.max(...r), 1);
  // "you may": collecting no raid die stays possible
  assert.ok(r.includes(0));
});

test("L17 Raider Exosuits: without the card, no raid dice when the defender has buildings elsewhere but none in the battle system", () => {
  const g = blank(3);
  g.fresh[s("1.1")] = [3, 1, 0];
  g.buildings[s("1.2")][0] = { owner: 1, kind: "city", damaged: false };
  turn(g, 0);
  // Rule 7.7.1.3.1: raid dice need defending buildings or a defender with no Loyal buildings
  assert.equal(Math.max(...raids(g)), 0);
});

test("L17 Raider Exosuits: if the defender has no buildings on the map, the 1 die limit doesn't apply", () => {
  const g = blank(3);
  learns(g, 0, "L17");
  g.fresh[s("1.1")] = [3, 1, 0];
  turn(g, 0);
  // FAQ: "If the defender doesn't have any building on the map, you are not subject to the raid dice limit and can collect more than one raid die"
  assert.equal(Math.max(...raids(g)), 3);
});
