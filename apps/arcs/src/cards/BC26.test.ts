import assert from "node:assert/strict";
import { test } from "node:test";
import { isDeepStrictEqual } from "node:util";
import type { Choice } from "../game.ts";
import { blank, fleet, s, secure } from "../test.ts";

test("BC26 When Secured: the player chooses the cluster, every cluster is offered", () => {
  const g = blank();
  fleet(g);
  secure(g, 0, "BC26");
  const options = g.decision()?.options ?? [];
  // "Choose a cluster on the map": the engine must not pick for the player
  // the engine numbers clusters 0 to 5, the map names them 1 to 6
  for (const cluster of [0, 1, 2, 3, 4, 5]) {
    assert.ok(
      options.some((c) => isDeepStrictEqual(c, { kind: "cluster", cluster } as Choice)),
      `cluster ${cluster}`,
    );
  }
  assert.equal(options.length, 6);
});

test("BC26 When Secured: places 1 ship in each of the cluster's 4 systems, gate included, and discards the card", () => {
  const g = blank();
  fleet(g);
  g.fresh[s("3.2")][0] = 1;
  g.fresh[s("3.1")][1] = 1;
  secure(g, 0, "BC26");
  g.decision();
  g.apply({ kind: "cluster", cluster: 2 });
  g.decision();
  // "You place 1 ship in each system of that cluster": 1 more each, not "one ship" or "set to 1"
  assert.deepEqual(
    [0, 1, 2, 3].map((i) => g.fresh[s(`3.${i}`)][0]),
    [1, 1, 2, 1],
  );
  // other players' ships and other clusters are untouched
  assert.equal(g.fresh[s("3.1")][1], 1);
  assert.deepEqual(
    [0, 1, 2, 3].map((i) => g.fresh[s(`4.${i}`)][0]),
    [0, 0, 0, 0],
  );
  // "Discard this card"
  assert.ok(g.courtDiscard.some((c) => c.id === "BC26"));
  assert.ok(!g.players[0].guild.some((c) => c.id === "BC26"));
});

test("BC26 When Secured, short of ships: places all they have, in the systems they pick", () => {
  const g = blank();
  fleet(g);
  g.players[0].ships = 2;
  secure(g, 0, "BC26");
  g.decision();
  g.apply({ kind: "cluster", cluster: 2 });
  // 22.3.4: "do the maximum possible". 22.1.2: "the player taking their turn chooses their order"
  const land = (x: string): Choice => ({ kind: "land", system: s(x) });
  assert.deepEqual(g.decision()!.options, ["3.0", "3.1", "3.2", "3.3"].map(land));
  g.apply(land("3.2"));
  // 1 ship in each system
  assert.deepEqual(g.decision()!.options, ["3.0", "3.1", "3.3"].map(land));
  g.apply(land("3.0"));
  g.decision();
  assert.deepEqual(
    [0, 1, 2, 3].map((i) => g.fresh[s(`3.${i}`)][0]),
    [1, 0, 1, 0],
  );
  assert.equal(g.players[0].ships, 0);
  assert.ok(g.courtDiscard.some((c) => c.id === "BC26"));
});
