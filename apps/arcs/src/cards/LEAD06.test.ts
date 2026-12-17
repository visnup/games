import assert from "node:assert/strict";
import { test } from "node:test";
import { blank, fleet, leads, s, turn } from "../test.ts";

test("LEAD06 Tactical: a Pivot to battle by Weapon also offers a move", () => {
  const g = blank(3);
  fleet(g);
  leads(g, 0, "LEAD06");
  const x = s("1.1");
  g.fresh[s("1.0")] = [1, 0, 0];
  g.fresh[x] = [2, 1, 0];
  turn(g, 0, "administration", 1);
  g.turn!.mode = "pivot";
  g.turn!.weapon = true;
  g.stack = [{ t: "act", seat: 0 }];
  const options = g.decision()!.options;
  // "When you Copy or Pivot to battle, you may move before or after you battle. (You may do this even if you spent a Weapon to let you battle.)"
  assert.ok(options.some((c) => c.kind === "battle"));
  // the move is offered as the Tactical "first" action: a ship at 1.0 can move to 1.1 and battle there
  assert.ok(options.some((c) => c.kind === "first" && c.action === "move"));
});

test("LEAD06 Tactical: without the leader, a Weapon Pivot on an Administration card offers no move", () => {
  const g = blank(3);
  fleet(g);
  const x = s("1.1");
  g.fresh[s("1.0")] = [1, 0, 0];
  g.fresh[s("1.0")] = [1, 0, 0];
  g.fresh[x] = [2, 1, 0];
  turn(g, 0, "administration", 1);
  g.turn!.mode = "pivot";
  g.turn!.weapon = true;
  g.stack = [{ t: "act", seat: 0 }];
  const options = g.decision()?.options ?? [];
  // control: only the leader's Tactical adds the move
  assert.ok(!options.some((c) => c.kind === "first"));
});

test("LEAD06 Violent: first place in Empath gains second place Power, with no bonus city Power", () => {
  const g = blank(3);
  fleet(g);
  leads(g, 0, "LEAD06");
  g.players[0].slots = ["psionic", "psionic", null, null, null, null];
  g.players[1].slots = ["psionic", null, null, null, null, null];
  g.players[0].cities = 1;
  g.declare(1, "empath");
  const m = g.markers.find((k) => k.box === "empath")!;
  g.endChapter();
  // "gain Power for second place if you get first place. (Don't get bonus city Power.)": first place scores as second place (Warrior's Just and Violent, game.test.ts: "no second place for the Elder"; Vow of Survival: "only gain Power for second place")
  assert.equal(g.players[0].power, m.second);
});

test("LEAD06 Violent: second place in Empath gains no Power", () => {
  const g = blank(3);
  fleet(g);
  leads(g, 0, "LEAD06");
  g.players[0].slots = ["psionic", null, null, null, null, null];
  g.players[1].slots = ["psionic", "psionic", null, null, null, null];
  g.declare(1, "empath");
  const m = g.markers.find((k) => k.box === "empath")!;
  const first = m.first;
  g.endChapter();
  // "When you're scoring Empath, gain no Power for second place"
  assert.deepEqual([g.players[0].power, g.players[1].power], [0, first]);
});
