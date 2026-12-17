import assert from "node:assert/strict";
import { test } from "node:test";
import { blank, kinds, learns, s, turn } from "../test.ts";

const raids = (g: ReturnType<typeof blank>) => kinds(g, 0, "battle").map((c) => (c.kind === "battle" ? c.raid : 0));

test("L05 Hidden Harbors: ships are built fresh even in a system a Rival controls", () => {
  const x = s("1.1");
  const setup = (harbors: boolean) => {
    const g = blank(3);
    if (harbors) learns(g, 0, "L05");
    g.buildings[x][0] = { owner: 0, kind: "starport", damaged: false };
    g.fresh[x] = [1, 2, 0];
    turn(g, 0, "construction", 1);
    g.stack = [{ t: "act", seat: 0 }];
    g.apply({ kind: "build", system: x, piece: "ship" });
    g.decision();
    return g;
  };
  // "You always build ships fresh": even where a Rival controls the system
  const g = setup(true);
  assert.deepEqual([g.fresh[x][0], g.damaged[x][0]], [2, 0]);
  // rule 7.2.2: without the card, a ship built in a Rival-controlled system is damaged
  const h = setup(false);
  assert.deepEqual([h.fresh[x][0], h.damaged[x][0]], [1, 1]);
});

test("L05 Hidden Harbors: the attacker can't collect raid dice against its holder's fresh defending starport", () => {
  const x = s("1.1");
  const setup = (harbors: boolean) => {
    const g = blank(3);
    if (harbors) learns(g, 1, "L05");
    g.fresh[x] = [2, 0, 0];
    g.buildings[x][0] = { owner: 1, kind: "starport", damaged: false };
    g.fresh[x][1] = 1;
    turn(g, 0);
    g.stack = [{ t: "act", seat: 0 }];
    return g;
  };
  // without the card, defending buildings allow raid dice
  assert.ok(raids(setup(false)).some((r) => r > 0));
  // "the attacker cannot collect raid dice if you have a fresh defending starport"
  const options = raids(setup(true));
  assert.ok(options.length > 0 && options.every((r) => r === 0));
});

test("L05 Hidden Harbors: raid dice stay open against a damaged starport, or when the attacker holds the card", () => {
  const x = s("1.1");
  const setup = (holder: number, damaged: boolean) => {
    const g = blank(3);
    learns(g, holder, "L05");
    g.fresh[x] = [2, 1, 0];
    g.buildings[x][0] = { owner: 1, kind: "starport", damaged };
    turn(g, 0);
    g.stack = [{ t: "act", seat: 0 }];
    return g;
  };
  // "if you have a fresh defending starport": a damaged one doesn't block raids
  assert.ok(raids(setup(1, true)).some((r) => r > 0));
  // "When defending": the attacker holding the card gets no protection from it
  assert.ok(raids(setup(0, false)).some((r) => r > 0));
});
