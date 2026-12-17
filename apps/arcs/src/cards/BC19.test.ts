import assert from "node:assert/strict";
import { test } from "node:test";
import { isDeepStrictEqual } from "node:util";
import { blank, fleet, give, ids, prelude } from "../test.ts";

const spendAsPsionic = { kind: "spend", slot: 0, as: "psionic" };

test("BC19 Provoke Outrage: keeps this card while other Psionic Guild cards are discarded", () => {
  const g = blank();
  give(g, 0, "BC19");
  give(g, 0, "BC20");
  g.outrage(0, "psionic", null);
  // "If you Provoke Outrage, keep this card" (rule 7.7.4.1 otherwise discards Guild cards of that type)
  assert.deepEqual(ids(g.players[0]), ["BC19"]);
});

test("BC19 Spend: may spend any resource as Psionic, and may also decline", () => {
  const g = blank();
  fleet(g);
  give(g, 0, "BC19");
  g.players[0].slots = ["material", null, null, null, null, null];
  prelude(g, 0, "administration", 1);
  const options = g.decision()!.options;
  // "You may spend any resources as Psionic"
  assert.ok(options.some((c) => isDeepStrictEqual(c, spendAsPsionic)));
  // "may": spending stays optional
  assert.ok(options.some((c) => c.kind === "done"));
});

test("BC19 Outrage: still spends a resource as Psionic while Psionic Outraged", () => {
  const g = blank();
  fleet(g);
  give(g, 0, "BC19");
  g.players[0].slots = ["material", null, null, null, null, null];
  g.players[0].outrage = ["psionic"];
  prelude(g, 0, "administration", 1);
  // "You ignore Outrage when spending Psionic for its Prelude action"
  assert.ok(g.decision()!.options.some((c) => isDeepStrictEqual(c, spendAsPsionic)));
});
