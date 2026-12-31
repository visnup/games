import assert from "node:assert/strict";
import test from "node:test";
import { Game, mulberry32 } from "./game.ts";
import { hard } from "./hard.ts";
import { defaultPolicy, heuristic, idle, picking, sensible } from "./players.ts";
import { blank, court, learns, s, turn } from "./test.ts";
import type { Choice, Decision } from "./game.ts";

test("a step runs only on decisions with a kind it picks, past 64 kinds", () => {
  const kinds = Array.from({ length: 100 }, (_, i) => `test${i}` as Choice["kind"]);
  heuristic(...kinds.map((k) => picking([k], () => undefined)));
  let ran = 0;
  const last = picking([kinds[99]], () => (ran++, 0));
  const p = heuristic(last);
  const d = (kind: Choice["kind"]): Decision => ({ seat: 0, options: [{ kind } as Choice, { kind } as Choice] });
  const g = new Game({ players: 2, rng: mulberry32(1) });
  p.choose(g, d(kinds[35]));
  p.choose(g, d("pass"));
  assert.equal(ran, 0);
  p.choose(g, d(kinds[99]));
  assert.equal(ran, 1);
});

test("default players finish every game, at 2 to 4 players", () => {
  for (const players of [2, 3, 4])
    for (let i = 0; i < 50; i++) {
      const g = new Game({ players, rng: mulberry32(i), policies: defaultPolicy }).run();
      assert.ok(g.over && g.winner !== null);
    }
});

test("learned players finish every game, at 2 to 4 players", () => {
  for (const players of [2, 3, 4])
    for (let i = 0; i < 20; i++) {
      const g = new Game({ players, rng: mulberry32(i), policies: hard }).run();
      assert.ok(g.over && g.winner !== null);
    }
});

test("the default ransacks the card with the most Rival agents, or of a suit a declared ambition wants", () => {
  const g = blank();
  g.court[0] = { card: court("BC05"), agents: [2, 1, 0] };
  g.court[1] = { card: court("BC26"), agents: [0, 1, 1] };
  const d: Decision = { seat: 0, options: [0, 1].map((card) => ({ kind: "ransack", card })) };
  assert.equal(defaultPolicy.choose(g, d), 1);
  g.markers[0].box = "tycoon";
  assert.equal(defaultPolicy.choose(g, d), 0);
});

test("the site's bots skip a move straight back, but not after another action", () => {
  const g = blank();
  const [a, b] = [s("1.0"), s("1.1")];
  g.fresh[a][0] = 2;
  turn(g, 0, "mobilization", 4);
  g.stack = [{ t: "act", seat: 0 }];
  const back: Choice = { kind: "move", from: b, to: a, fresh: 1, damaged: 0 };
  g.apply({ kind: "move", from: a, to: b, fresh: 1, damaged: 0 });
  assert.ok(idle(g, 0, back));
  const only = sensible({ choose: (_, d) => d.options.findIndex((c) => c.kind === "move" && c.from === b && c.to === a) });
  const d = g.decision()!;
  assert.ok(d.options.some((c) => c.kind === "move" && c.to === a));
  assert.equal(only.choose(g, d), undefined);
  g.apply({ kind: "move", from: a, to: s("2.0"), fresh: 1, damaged: 0 });
  assert.ok(!idle(g, 0, back));
});

test("the site's bots don't Catapult back to a gate they could have reached sooner", () => {
  const g = blank();
  const at = (x: number): Choice => ({ kind: "move", from: s("1.1"), to: s(`${x}.0`), fresh: 1, damaged: 0 });
  g.buildings[s("1.1")][0] = { owner: 0, kind: "starport", damaged: false };
  g.fresh[s("1.1")][0] = 1;
  turn(g, 0, "mobilization", 4);
  g.stack = [{ t: "act", seat: 0 }];
  const open = () => {
    const d = g.decision()!;
    return d.options.flatMap((c) => (c.kind === "move" && c.to % 4 === 0 && !idle(g, 0, c) ? [`${c.to / 4 + 1}.0`] : []));
  };
  g.apply(at(1));
  const [next] = open();
  g.apply({ kind: "move", from: s("1.0"), to: s(next), fresh: 1, damaged: 0 });
  assert.ok(!open().includes("1.0"));
  let hops = 0;
  for (; open().length; hops++) g.apply({ kind: "move", from: (g.stack.at(-1) as { at: number }).at, to: s(open()[0]), fresh: 1, damaged: 0 });
  assert.ok(hops < 3, `${hops} more hops`);
});

test("the site's bots skip taxing their own city for nothing, and clearing Outrage they don't have", () => {
  const g = blank();
  const x = s("1.1");
  g.buildings[x][0] = { owner: 0, kind: "city", damaged: false };
  turn(g, 0, "administration");
  const tax: Choice = { kind: "tax", system: x, slot: 0 };
  assert.ok(!idle(g, 0, tax));
  g.supply.weapon = 0;
  assert.ok(idle(g, 0, tax));
  // the Prelude's end puts the spent weapon back first
  Object.assign(g.turn!, { prelude: true, spent: ["weapon"] });
  assert.ok(!idle(g, 0, tax));
  learns(g, 0, "L19");
  const clear: Choice = { kind: "prelude", card: "L19", clear: true };
  assert.ok(idle(g, 0, clear));
  g.players[0].outrage = ["psionic"];
  assert.ok(!idle(g, 0, clear));
});

test("Medium doesn't build a ship with none in supply", () => {
  // Only an Overseer who can still use Ruthless is offered it
  const g = blank();
  const x = s("1.1");
  g.players[0].leader = "LEAD10";
  g.buildings[x][0] = { owner: 0, kind: "starport", damaged: false };
  const build = (ships: number) => {
    g.players[0].ships = ships;
    turn(g, 0, "construction", 1);
    g.stack = [{ t: "act", seat: 0 }];
    const options = g.decision()!.options.filter((c) => c.kind === "done" || (c.kind === "build" && c.piece === "ship"));
    assert.equal(options.length, 2);
    const c = options[defaultPolicy.choose(g, { seat: 0, options })];
    return c.kind === "build" && c.piece === "ship";
  };
  assert.deepEqual([build(1), build(0)], [true, false]);
});

test("a site bot takes the one option left once the idle ones are gone", () => {
  // aspen-nfv, 2026-12-28: a Psionic spent to tax with the supply out left only "Take no action"
  const g = blank();
  const x = s("1.1");
  g.buildings[x][0] = { owner: 0, kind: "city", damaged: false };
  turn(g, 0, "administration");
  g.supply[g.planet(x)!] = 0;
  g.stack = [{ t: "free", seat: 0, allowed: ["tax"], may: true }];
  const d = g.decision()!;
  assert.deepEqual(
    d.options.map((c) => c.kind),
    ["stop", "tax"],
  );
  assert.equal(sensible({ choose: () => undefined as never }).choose(g, d), 0);
});
