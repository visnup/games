import assert from "node:assert/strict";
import { test } from "node:test";
import { isDeepStrictEqual } from "node:util";
import type { Choice } from "../game.ts";
import { RESOURCES } from "../map.ts";
import { blank, fleet, secure } from "../test.ts";

test("BC28 Outrage Spreads: the securer picks the type and may decline", () => {
  const g = blank();
  fleet(g);
  secure(g, 0, "BC28");
  const d = g.decision()!;
  assert.equal(d.seat, 0);
  // "You may choose an Outrage type": every type is offered, and so is not choosing
  for (const resource of RESOURCES)
    assert.ok(
      d.options.some((c) => isDeepStrictEqual(c, { kind: "outrage", resource })),
      resource,
    );
  assert.ok(d.options.some((c) => c.kind !== "outrage"));
});

test("BC28 Outrage Spreads: each player, even the securer, provokes Outrage of the type", () => {
  const g = blank();
  fleet(g);
  secure(g, 0, "BC28");
  const pick = { kind: "outrage", resource: "fuel" } as Choice;
  assert.ok(g.decision()!.options.some((c) => isDeepStrictEqual(c, pick)));
  g.apply(pick);
  g.decision();
  // "Each player (even you) must Provoke Outrage of that type"
  assert.deepEqual(
    g.players.map((p) => p.outrage.includes("fuel")),
    [true, true, true],
  );
  // "Discard this card"
  assert.ok(g.courtDiscard.some((c) => c.id === "BC28"));
});

test("BC28 Outrage Spreads: Rivals and the securer discard their resources of the type", () => {
  const g = blank();
  fleet(g);
  g.players[0].slots = ["fuel", "material", null, null, null, null];
  g.players[1].slots = ["fuel", null, null, null, null, null];
  g.players[2].slots = ["weapon", null, null, null, null, null];
  secure(g, 0, "BC28");
  const pick = { kind: "outrage", resource: "fuel" } as Choice;
  assert.ok(g.decision()!.options.some((c) => isDeepStrictEqual(c, pick)));
  g.apply(pick);
  g.decision();
  // "Each player (even you) must Provoke Outrage": Provoke Outrage discards all resources of that type
  assert.deepEqual(
    g.players.map((p) => [...p.slots, ...p.extra].filter((r) => r === "fuel").length),
    [0, 0, 0],
  );
  assert.ok(g.players[0].slots.includes("material"));
  assert.ok(g.players[2].slots.includes("weapon"));
});
