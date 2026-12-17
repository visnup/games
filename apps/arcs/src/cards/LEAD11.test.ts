import assert from "node:assert/strict";
import { test } from "node:test";
import type { Choice } from "../game.ts";
import { blank, fleet, kinds, leads, s, turn, dice } from "../test.ts";

type Battle = Extract<Choice, { kind: "battle" }>;

const raidOnce = (resources: (string | null)[]) => {
  const g = blank(3);
  fleet(g);
  leads(g, 0, "LEAD11");
  const x = s("1.1");
  g.fresh[x] = [1, 0, 0];
  g.buildings[x][0] = { owner: 1, kind: "city", damaged: false };
  g.players[0].slots = [...resources, ...Array(6 - resources.length).fill(null)] as never;
  turn(g, 0);
  g.stack = [{ t: "act", seat: 0 }];
  g.rng = dice(4);
  const raid = kinds(g, 0, "battle").find((c): c is Battle => c.kind === "battle" && c.defender === 1 && c.raid === 1 && c.assault === 0 && c.skirmish === 0)!;
  assert.ok(raid, "a raid-only battle is offered");
  g.apply(raid);
  return g;
};

test("LEAD11 Wary: no battle option collects more assault dice than skirmish dice", () => {
  const g = blank(3);
  fleet(g);
  leads(g, 0, "LEAD11");
  const x = s("1.1");
  g.fresh[x] = [3, 0, 0];
  g.buildings[x][0] = { owner: 1, kind: "city", damaged: false };
  turn(g, 0);
  const battles = kinds(g, 0, "battle").filter((c): c is Battle => c.kind === "battle");
  // "you cannot collect more assault dice than skirmish dice"
  assert.ok(battles.length > 0);
  assert.ok(battles.every((c) => c.assault <= c.skirmish));
  // assault is still allowed when matched by skirmish dice
  assert.ok(battles.some((c) => c.assault >= 1));
});

test("LEAD11 Tricky: after raid dice are rolled, a reroll is offered when you have resources", () => {
  const g = raidOnce(["material", "fuel"]);
  const options = g.decision()?.options ?? [];
  // "you may reroll raid dice up to the number of different resources you have"
  assert.ok(options.some((c) => c.kind === "torpedo" && c.raid));
});

test("LEAD11 Tricky: no reroll is offered with no resources", () => {
  const g = raidOnce([]);
  const options = g.decision()?.options ?? [];
  // "up to the number of different resources you have": zero different resources, zero rerolls
  assert.ok(!options.some((c) => c.kind === "torpedo" && c.raid));
});
