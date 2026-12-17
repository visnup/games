import assert from "node:assert/strict";
import test from "node:test";
import type { Choice } from "../game.ts";
import { blank, card, fleet, give, ids, leads } from "../test.ts";

test("22.1.1 Tiebreakers: a tie for least Power, with no tiebreaker given, goes to the Rival earliest in turn order", () => {
  const g = blank(3);
  fleet(g);
  leads(g, 1, "LEAD07");
  give(g, 1, "BC05");
  g.initiative = 1;
  g.players.forEach((p, i) => {
    p.hand = [card("administration", 3), card("construction", 3)];
    p.power = i === 1 ? 10 : 3;
  });
  g.stack = [{ t: "lead" }];
  const lead = g.decision()!.options.find((c): c is Extract<Choice, { kind: "lead" }> => c.kind === "lead" && c.declare !== null)!;
  g.apply(lead);
  const d = g.decision();
  // "Rival with the least Power" tied between seats 2 and 0; "break the tie in turn order" from the initiative (seat 1): seat 2 comes first
  assert.ok(!(d?.options ?? []).some((c) => c.kind === "give" && c.to === 0));
  assert.deepEqual(ids(g.players[0]), []);
  assert.deepEqual(ids(g.players[2]), ["BC05"]);
});
