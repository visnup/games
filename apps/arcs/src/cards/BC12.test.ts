import assert from "node:assert/strict";
import { test } from "node:test";
import { isDeepStrictEqual } from "node:util";
import type { Choice, Of } from "../game.ts";
import { AGENT } from "../game.ts";
import { blank, fleet, give, ids, prelude, s, turn } from "../test.ts";

const wardens = (c: Choice): c is Of<"prelude"> => c.kind === "prelude" && c.card === "BC12";
const captive = (c: Choice): c is Of<"captive"> => c.kind === "captive";

test("BC12 Prelude: ships can be placed only in systems you control", () => {
  const g = blank();
  fleet(g);
  give(g, 0, "BC12");
  g.fresh[s("1.1")][0] = 1;
  g.fresh[s("1.2")][0] = 1;
  g.fresh[s("1.2")][1] = 1;
  prelude(g, 0);
  const systems = g
    .decision()!
    .options.filter(wardens)
    .filter((c) => !c.empty)
    .map((c) => c.system);
  // "in a system you control": a tie in 1.2 is not control
  assert.ok(systems.includes(s("1.1")) && !systems.includes(s("1.2")));
});

test("BC12 Prelude: discarding places 3 ships in the chosen system and removes the card", () => {
  const g = blank();
  fleet(g);
  give(g, 0, "BC12");
  g.fresh[s("1.1")][0] = 1;
  prelude(g, 0);
  const place = g
    .decision()!
    .options.filter(wardens)
    .find((c) => !c.empty && c.system === s("1.1"))!;
  g.apply(place);
  g.decision();
  // "discard this to place 3 ships": exactly 3, and the card is discarded
  assert.deepEqual([g.fresh[s("1.1")][0], ids(g.players[0]).includes("BC12")], [4, false]);
});

test("BC12 Prelude: may be discarded for nothing even with no system you control", () => {
  const g = blank();
  fleet(g);
  give(g, 0, "BC12");
  prelude(g, 0);
  // "You may discard this": FAQ says any card that can be discarded to do something can simply be discarded
  assert.ok(g.decision()!.options.some((c) => isDeepStrictEqual(c, { kind: "prelude", card: "BC12", empty: true })));
});

test("BC12 Pressgang: the player picks which resource each returned Captive gains, or none", () => {
  const g = blank();
  fleet(g);
  give(g, 0, "BC12");
  g.players[0].captives = [0, 1, 0];
  turn(g, 0, "construction", 1);
  assert.ok(g.actions(0, ["build"]).some((c) => isDeepStrictEqual(c, { kind: "pressgang" })));
  g.act(0, { kind: "pressgang" });
  const options = (g.decision()?.options ?? []).filter(captive);
  const gains = options.filter((c) => c.owner === 1).map((c) => c.resource);
  // "gain any 1 resource for each": every resource is offered, and returning for nothing is allowed
  assert.deepEqual([...gains].sort(), [null, "fuel", "material", "psionic", "relic", "weapon"].sort());
});

test("BC12 Pressgang: each Captive returned gains its own resource, from any holding", () => {
  const g = blank();
  fleet(g);
  give(g, 0, "BC12");
  g.players[0].captives = [0, 1, 1];
  turn(g, 0, "construction", 1);
  g.act(0, { kind: "pressgang" });
  const pick = (owner: number, resource: "relic" | "fuel") => {
    const c = (g.decision()?.options ?? []).filter(captive).find((o) => o.owner === owner && o.resource === resource);
    assert.ok(c, `option for owner ${owner}`);
    g.apply(c);
  };
  pick(1, "relic");
  pick(2, "fuel");
  g.decision();
  const held = [...g.players[0].slots, ...g.players[0].extra];
  // "Return any number of your Captives ... any 1 resource for each": both owners' Captives return
  assert.deepEqual([g.players[0].captives[1], g.players[0].captives[2], held.includes("relic"), held.includes("fuel")], [0, 0, true, true]);
});

test("BC12 Execute: the player chooses which Captives move to Trophies, so one can be moved alone", () => {
  const g = blank();
  fleet(g);
  give(g, 0, "BC12");
  g.players[0].captives = [0, 2, 1];
  turn(g, 0, "mobilization", 1);
  // "Execute (Influence)": offered in place of an influence
  assert.ok(g.actions(0, ["influence"]).some((c) => isDeepStrictEqual(c, { kind: "execute" })));
  g.act(0, { kind: "execute" });
  const options = (g.decision()?.options ?? []).filter(captive);
  assert.ok(options.some((c) => c.owner === 1) && options.some((c) => c.owner === 2));
  g.apply(options.find((c) => c.owner === 1)!);
  g.decision();
  // "Move any number of your Captives to your Trophies": moving one leaves the rest as Captives
  assert.deepEqual([g.players[0].captives[1], g.players[0].trophies[1][AGENT]], [1, 1]);
});
