import assert from "node:assert/strict";
import { test } from "node:test";
import { SHIP } from "../game.ts";
import { blank, s } from "../test.ts";

test("4.6.3 control: only fresh ships count, and a player needs more than each Rival", () => {
  const g = blank(3);
  const x = s("1.1");
  // "more fresh ships there than each Rival"
  g.fresh[x] = [3, 1, 2];
  assert.equal(g.controller(x), 0);
  assert.ok(g.controls(x, 0));
  // "more fresh ships than each Rival": tying with one Rival is not enough
  g.fresh[x] = [2, 1, 2];
  assert.equal(g.controller(x), null);
  // damaged ships don't count toward control
  g.fresh[x] = [1, 0, 0];
  g.damaged[x] = [0, 3, 3];
  assert.equal(g.controller(x), 0);
});

test("4.6.3 control: on a tie, no one controls the system", () => {
  const g = blank(3);
  const x = s("1.1");
  g.fresh[x] = [2, 2, 0];
  // "On a tie, no one controls the system."
  assert.equal(g.controller(x), null);
  assert.ok(!g.controls(x, 0) && !g.controls(x, 1));
});

test("4.6.3.1 control: a Rival's control makes you build damaged, a tie does not", () => {
  const g = blank(3);
  const x = s("1.1");
  g.fresh[x] = [0, 2, 0];
  // "damages pieces they build": someone else controls the system
  assert.ok(g.hostile(x, 0));
  assert.ok(!g.hostile(x, 1));
  // on a tie no one controls, so nobody builds damaged
  g.fresh[x] = [1, 1, 0];
  assert.ok(!g.hostile(x, 0));
});

test("4.6.2 damage: a fresh piece is damaged by a hit, a damaged ship is destroyed and taken as a Trophy", () => {
  const g = blank(3);
  const x = s("1.1");
  g.fresh[x] = [0, 1, 0];
  // "fresh pieces can become damaged"
  g.hit(x, 1, "fresh", 0);
  assert.deepEqual([g.fresh[x][1], g.damaged[x][1]], [0, 1]);
  // "If a damaged piece is damaged again, it is destroyed"
  g.hit(x, 1, "damaged", 0);
  assert.deepEqual([g.fresh[x][1], g.damaged[x][1]], [0, 0]);
  assert.equal(g.players[0].trophies[1][SHIP], 1);
});

test("4.6.2 damage: a fresh building is damaged, not destroyed, by one hit", () => {
  const g = blank(3);
  const x = s("1.1");
  g.buildings[x][0] = { owner: 1, kind: "city", damaged: false };
  // "buildings are fresh on their fully colored side"; one hit flips it
  g.hit(x, 1, "city", 0);
  assert.deepEqual(g.buildings[x][0], { owner: 1, kind: "city", damaged: true });
});
