import assert from "node:assert/strict";
import { test } from "node:test";
import { cause } from "./describe.ts";
import { type Game } from "./game.ts";
import { blank, court, fleet, give, leads, s, secure, turn } from "./test.ts";

const named = (g: Game) => g.decision() && cause(g, String)?.name;
const pick = (g: Game, kind: string) => g.apply(g.decision()!.options.find((c) => c.kind === kind)!);

test("a Vox card's boxes name it", () => {
  for (const [id, name] of [
    ["BC27", "Populist Demands"],
    ["BC30", "Guild Struggle"],
  ]) {
    const g = blank();
    fleet(g);
    give(g, 1, "BC05");
    secure(g, 0, id);
    assert.equal(named(g), name);
  }
});

test("Song of Freedom's second box names it too", () => {
  const g = blank();
  fleet(g);
  g.buildings[s("1.1")][0] = { owner: 0, kind: "city", damaged: false };
  g.fresh[s("1.1")][0] = 1;
  g.initiative = 1;
  secure(g, 0, "BC29");
  assert.equal(named(g), "Song of Freedom");
  pick(g, "liberate");
  assert.equal(g.stack.at(-1)!.t, "initiative");
  assert.equal(named(g), "Song of Freedom");
});

test("Mass Uprising's title names it, then its ships' box does", () => {
  const g = blank();
  fleet(g);
  g.players[0].ships = 2;
  secure(g, 0, "BC26");
  assert.equal(named(g), undefined);
  pick(g, "cluster");
  assert.equal(g.stack.at(-1)!.t, "landing");
  assert.equal(named(g), "Mass Uprising");
});

test("another action names the ability that gives it", () => {
  const g = blank();
  fleet(g);
  leads(g, 0, "LEAD12");
  turn(g, 0, "administration", 1);
  g.turn!.mode = "pivot";
  g.court = [{ card: court("BC05"), agents: [0, 0, 0] }];
  g.stack = [{ t: "act", seat: 0 }];
  pick(g, "influence");
  assert.equal(g.stack.at(-1)!.t, "extra");
  assert.equal(named(g), "Influential");
});
