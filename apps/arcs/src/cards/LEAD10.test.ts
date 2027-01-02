import assert from "node:assert/strict";
import test from "node:test";
import { isDeepStrictEqual } from "node:util";
import { COURT } from "../court.ts";
import { describe } from "../describe.ts";
import { blank, fleet, leads, learns, s, turn } from "../test.ts";

const weapons = (g: ReturnType<typeof blank>) => [...g.players[0].slots, ...g.players[0].extra].filter((r) => r === "weapon").length;

function setup(damaged: boolean) {
  const g = blank(3);
  fleet(g);
  leads(g, 0, "LEAD10");
  g.buildings[s("1.1")][0] = { owner: 0, kind: "city", damaged };
  g.players[0].cities = 4;
  turn(g, 0, "administration", 1);
  g.stack = [{ t: "act", seat: 0 }];
  return g;
}

test("LEAD10 Hated: setup scraps 2 Loyal ships and 3 Loyal agents", () => {
  const g = blank(3);
  leads(g, 0, "LEAD10");
  g.deploy();
  const p = g.players[0];
  const map = g.fresh.reduce((x, r) => x + r[0], 0) + g.damaged.reduce((x, r) => x + r[0], 0);
  // "scrap 2 Loyal ships and 3 Loyal agents"
  assert.deepEqual([p.ships + map, p.agents], [13, 7]);
});

test("LEAD10 Ruthless: after a tax you may hit the city to tax it again, without another pip, and only once per turn", () => {
  const g = setup(false);
  const tax = { kind: "tax", system: s("1.1"), slot: 0 } as const;
  g.apply(tax);
  const d = g.decision()!;
  // "you may hit the building to take that action again with it": offered, and declinable
  assert.ok(d.options.some((c) => isDeepStrictEqual(c, tax)));
  assert.ok(d.options.length >= 2);
  g.apply(tax);
  const after = g.decision()?.options ?? [];
  assert.equal(g.buildings[s("1.1")][0]!.damaged, true);
  assert.equal(weapons(g), 2);
  // "Once per turn": no second Ruthless offer for the same city
  assert.ok(!after.some((c) => isDeepStrictEqual(c, tax)));
});

test("LEAD10 Ruthless: the discard a full board forces comes before the offer", () => {
  const g = setup(false);
  const tax = { kind: "tax", system: s("1.1"), slot: 0 } as const;
  g.players[0].slots = ["relic", "fuel", null, null, null, null];
  g.apply(tax);
  // 9.2.1: "At this time, you may rearrange ... but you must discard resources you cannot hold"
  assert.deepEqual([g.decision()!.options.some((c) => c.kind === "tax"), g.stack.at(-1)!.t], [false, "arrange"]);
  g.apply(g.decision()!.options[0]);
  assert.ok(g.decision()!.options.some((c) => isDeepStrictEqual(c, tax)));
  assert.deepEqual(g.players[0].extra, []);
});

test("LEAD10 Ruthless: destroying your own city Provokes Outrage first, then you gain the resource", () => {
  const g = setup(true);
  const tax = { kind: "tax", system: s("1.1"), slot: 0 } as const;
  g.apply(tax);
  g.decision();
  g.apply(tax);
  g.decision();
  // FAQ: "you first provoke outrage, then gain the resource from taxing"
  assert.ok(g.players[0].outrage.includes("weapon"));
  assert.equal(weapons(g), 1);
  assert.equal(g.buildings[s("1.1")][0], null);
});

test("LEAD10 Ruthless: a destroyed Rival city ransacks the Court before the tax again", () => {
  // 7.7.4: "If you destroy a city—even outside battle", Provoke Outrage, then Ransack the Court. Card FAQ: "you first provoke outrage, then gain the resource from taxing"
  const g = blank(3);
  leads(g, 0, "LEAD10");
  const at = s("1.2");
  g.fresh[at][0] = 2;
  g.buildings[at][0] = { owner: 1, kind: "city", damaged: true };
  g.court[0].card = COURT.find((c) => c.id === "BC28")!;
  g.court[0].agents[1] = 1;
  turn(g, 0, "administration", 2);
  g.stack = [{ t: "act", seat: 0 }];
  g.apply({ kind: "tax", system: at, slot: 0 });
  const r = g.planet(at)!;
  const held = () => g.players[0].slots.filter((x) => x === r).length;
  assert.equal(held(), 1);
  g.apply(g.decision()!.options.find((c) => c.kind === "tax")!);
  // the ransack is next, with the first tax's resource already lost and the second's Captive still to come
  assert.equal(g.players[0].captives[1], 1);
  assert.ok(g.decision()!.options.every((c) => c.kind === "ransack" || c.kind === "outrage" || c.kind === "stop"));
  assert.equal(held(), 0);
  while (g.stack.some((t) => t.t === "retake")) g.apply(g.decision()!.options.find((c) => c.kind === "outrage" && c.resource === r) ?? g.decision()!.options[0]);
  assert.equal(held(), 1);
  assert.equal(g.players[0].captives[1], 2);
});

test("LEAD10 Ruthless: may build with no ships in supply to hit the starport", () => {
  // Card FAQ: "Yes, you may hit a building to tax or build even if the action yields nothing."
  const at = s("1.1");
  const ship = { kind: "build", system: at, piece: "ship" } as const;
  const g = setup(false);
  g.buildings[at][0] = { owner: 0, kind: "starport", damaged: false };
  g.players[0].ships = 0;
  turn(g, 0, "construction", 2);
  g.stack = [{ t: "act", seat: 0 }];
  const offered = () => g.decision()!.options.find((c) => isDeepStrictEqual(c, ship));
  assert.equal(describe(g, 0, offered()!), "Build a ship at 1 weapon (supply empty)");
  g.apply(ship);
  assert.equal(g.stack.at(-1)!.t, "ruthless");
  g.apply(ship);
  assert.equal(g.buildings[at][0]!.damaged, true);
  assert.deepEqual([g.fresh[at][0], g.players[0].ships, g.turn!.built], [0, 0, []]);
  // Ruthless is used up, so building for nothing isn't worth offering
  assert.equal(offered(), undefined);
});

test("LEAD10 Ruthless: says what the hit does to the building", () => {
  const says = (g: ReturnType<typeof blank>) => describe(g, 0, g.decision()!.options.at(-1)!);
  for (const damaged of [false, true]) {
    const g = setup(damaged);
    g.apply({ kind: "tax", system: s("1.1"), slot: 0 });
    assert.equal(says(g), `Tax my city at 1 weapon, ${damaged ? "destroying" : "damaging"} it`);
    const h = setup(false);
    h.buildings[s("1.1")][0] = { owner: 0, kind: "starport", damaged };
    turn(h, 0, "construction");
    h.stack = [{ t: "act", seat: 0 }];
    h.apply({ kind: "build", system: s("1.1"), piece: "ship" });
    assert.equal(says(h), `Build a ship at 1 weapon, ${damaged ? "destroying" : "damaging"} the starport`);
  }
});

test("LEAD10 Ruthless: builds again even when the hit destroys the starport, and a new one there may build", () => {
  // "you may hit the building to take that action again with it". The user ruled on 2026-12-31 that the ship still comes, as the FAQ has a destroyed city's tax
  const at = s("1.1");
  for (const owner of [0, 1]) {
    const g = blank(3);
    leads(g, 0, "LEAD10");
    // Empath's Bond builds at a Rival's
    if (owner) learns(g, 0, "L20");
    g.markers[0].box = "empath";
    g.buildings[at][0] = { owner, kind: "starport", damaged: true };
    turn(g, 0, "construction", 3);
    g.stack = [{ t: "act", seat: 0 }];
    const ship = { kind: "build", system: at, piece: "ship" } as const;
    g.apply(ship);
    g.decision();
    g.apply(ship);
    g.decision();
    assert.deepEqual([g.buildings[at][0], g.fresh[at][0] + g.damaged[at][0], g.turn!.built], [null, 2, []]);
    if (owner) continue;
    g.apply({ kind: "build", system: at, piece: "starport" });
    assert.ok(g.decision()!.options.some((c) => isDeepStrictEqual(c, ship)));
  }
});
