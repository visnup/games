import assert from "node:assert/strict";
import { test } from "node:test";
import { say } from "../describe.ts";
import { blank, fleet, leads, s, turn } from "../test.ts";
import { dice } from "../test.ts";

test("LEAD16 Greedy: starts with an agent on the Material Outrage slot", () => {
  const g = blank(3);
  leads(g, 0, "LEAD16");
  g.deploy();
  // "In setup, place an agent on your Material Outrage slot."
  assert.deepEqual(g.players[0].outrage, ["material"]);
  assert.equal(g.players[0].agents, 9);
});

test("LEAD16 Resilient: attacking repairs 1 ship per controlled starport, Rival ones too, not uncontrolled ones", () => {
  const g = blank(3);
  fleet(g);
  leads(g, 0, "LEAD16");
  const x = s("1.1");
  g.fresh[x] = [2, 1, 0];
  g.damaged[x] = [2, 0, 0];
  g.buildings[x][0] = { owner: 0, kind: "starport", damaged: false };
  // a Rival's starport that seat 0 controls
  g.buildings[s("4.1")][0] = { owner: 2, kind: "starport", damaged: false };
  g.fresh[s("4.1")][0] = 1;
  // a Rival's starport nobody controls
  g.buildings[s("5.1")][0] = { owner: 2, kind: "starport", damaged: false };
  turn(g, 0);
  g.stack = [{ t: "act", seat: 0 }];
  g.rng = dice(3);
  g.apply({ kind: "battle", system: x, defender: 1, assault: 0, skirmish: 1, raid: 0 });
  g.decision();
  // "repair 1 Loyal ship in the battle system per starport on the map you control. (Even Rival ones!)"
  assert.deepEqual([g.damaged[x][0], g.fresh[x][0]], [0, 4]);
});

test("LEAD16 Resilient: also repairs after a battle where the Quartermaster defends", () => {
  const g = blank(3);
  fleet(g);
  leads(g, 0, "LEAD16");
  const x = s("1.1");
  g.fresh[x] = [2, 1, 0];
  g.damaged[x] = [1, 0, 0];
  g.buildings[x][0] = { owner: 0, kind: "starport", damaged: false };
  turn(g, 1);
  g.stack = [{ t: "act", seat: 1 }];
  g.rng = dice(3);
  g.apply({ kind: "battle", system: x, defender: 0, assault: 0, skirmish: 1, raid: 0 });
  g.decision();
  // "After any battle with you"
  assert.deepEqual([g.damaged[x][0], g.fresh[x][0]], [0, 3]);
});

test("LEAD16 Resilient: the log says when no starport lets it repair", () => {
  for (const [rivals, ships, said] of [
    [2, 1, ["Teal repairs nothing: controls no starport"]], // tied at 2 fresh
    [1, 1, ["Teal repairs a ship at 1 weapon"]],
    [2, 0, []], // nothing to repair
  ] as const) {
    const g = blank(3);
    leads(g, 1, "LEAD16");
    const x = s("1.1");
    g.fresh[x] = [rivals, 2, 0];
    g.damaged[x] = [0, ships, 0];
    g.buildings[x][0] = { owner: 1, kind: "starport", damaged: false };
    turn(g, 1);
    g.stack = [{ t: "act", seat: 1 }];
    g.rng = dice(3);
    const lines: string[] = [];
    g.log = (line) => lines.push(line);
    g.apply({ kind: "battle", system: x, defender: 0, assault: 0, skirmish: 1, raid: 0 });
    g.decision();
    assert.deepEqual(
      lines.map((l) => say(l, (k) => ["Red", "Teal", "Gold"][k])).filter((l) => l?.includes("repairs")),
      said,
    );
  }
});

// 22.1.2: "If multiple things happen at the same time but must be resolved in order, the player taking their turn chooses their order."
// Its FAQ: "After a battle: Repair Drones and the Quartermaster’s Resilient ability"
const tactical = () => {
  const g = blank(3);
  fleet(g);
  leads(g, 0, "LEAD06");
  leads(g, 1, "LEAD16");
  const [x, y] = [s("1.1"), s("1.2")];
  g.fresh[x][0] = 3;
  g.damaged[x][1] = 2;
  g.fresh[y][1] = 1;
  g.buildings[y][0] = { owner: 1, kind: "starport", damaged: false };
  turn(g, 0, "aggression", 1);
  g.turn!.mode = "copy";
  g.stack = [{ t: "act", seat: 0 }];
  g.rng = dice(5);
  g.apply({ kind: "battle", system: x, defender: 1, assault: 0, skirmish: 1, raid: 0 });
  return { g, x, y };
};

test("LEAD16 Resilient: the Warrior's Tactical move comes first when the Warrior says so, and Resilient counts starports after it", () => {
  const { g, x, y } = tactical();
  const d = g.decision()!;
  assert.equal(d.seat, 0);
  assert.deepEqual(d.options, [{ kind: "use", card: "LEAD16" }, { kind: "stop" }]);
  g.apply({ kind: "stop" });
  // "When you Copy or Pivot to battle, you may move before or after you battle."
  g.apply(g.decision()!.options.find((c) => c.kind === "move" && c.from === x && c.to === y && c.fresh === 2)!);
  g.decision();
  // LEAD16's FAQ: "Resilient checks the number of starports after battle."
  assert.equal(g.controls(y, 1), false);
  assert.deepEqual([g.damaged[x][1], g.fresh[x][1]], [2, 0]);
});

test("LEAD16 Resilient: the Warrior may let it repair before the Tactical move", () => {
  const { g, x, y } = tactical();
  g.decision();
  g.apply({ kind: "use", card: "LEAD16" });
  assert.deepEqual([g.damaged[x][1], g.fresh[x][1]], [1, 1]);
  assert.ok(g.decision()!.options.some((c) => c.kind === "move" && c.from === x && c.to === y));
});

test("LEAD16 Resilient: nobody orders it when the attacker has nothing else after the battle", () => {
  const { g, x } = tactical();
  g.turn!.mode = "lead";
  g.stack = g.stack.filter((t) => t.t !== "extra");
  assert.ok(!g.decision()?.options.some((c) => c.kind === "use"));
  assert.deepEqual([g.damaged[x][1], g.fresh[x][1]], [1, 1]);
});
