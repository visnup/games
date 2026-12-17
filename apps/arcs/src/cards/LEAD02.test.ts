import assert from "node:assert/strict";
import { test } from "node:test";
import { TYPE } from "../map.ts";
import { blank, leads, s, turn } from "../test.ts";

const sys = s("1.1");

function taxing(mode: "lead" | "copy" | "pivot", supply?: number) {
  const g = blank(3);
  leads(g, 0, "LEAD02");
  g.buildings[sys][0] = { owner: 0, kind: "city", damaged: false };
  if (supply !== undefined) g.supply[TYPE[sys]!] = supply;
  turn(g, 0, "administration", 1);
  g.turn!.mode = mode;
  g.stack = [{ t: "act", seat: 0 }];
  return g;
}

test("LEAD02 Attuned: a Copy or a Pivot to tax gains 1 Psionic along with the taxed resource", () => {
  for (const mode of ["copy", "pivot"] as const) {
    const g = taxing(mode);
    g.apply({ kind: "tax", system: sys, slot: 0 });
    g.decision();
    // "When you Copy or Pivot in order to tax, you gain 1 Psionic along with the taxed resource"
    assert.deepEqual(g.players[0].slots.slice(0, 2).sort(), [TYPE[sys], "psionic"].sort(), mode);
  }
});

test("LEAD02 Attuned: a tax on a lead card gains no Psionic", () => {
  const g = taxing("lead");
  g.apply({ kind: "tax", system: sys, slot: 0 });
  g.decision();
  // "When you Copy or Pivot": leading is neither
  assert.deepEqual(g.players[0].slots, [TYPE[sys], null, null, null, null, null]);
});

test("LEAD02 Attuned: with the resource stack empty, the tax is still offered and still gains the Psionic", () => {
  const g = taxing("copy", 0);
  // FAQ: "You can tax a city even if its resource stack is empty"
  assert.ok(g.actions(0, ["tax"]).some((c) => c.kind === "tax" && c.system === sys));
  g.apply({ kind: "tax", system: sys, slot: 0 });
  g.decision();
  // FAQ: "You do not gain the first resource into your area" but still gain the Psionic
  assert.deepEqual(
    g.players[0].slots.filter((r) => r !== null),
    ["psionic"],
  );
});
