import assert from "node:assert/strict";
import test from "node:test";
import { isDeepStrictEqual } from "node:util";
import { blank, card, court, fleet, give, ids, leads, turn } from "../test.ts";

function secureSetup(mode: "copy" | "pivot" | "lead") {
  const g = blank(3);
  fleet(g);
  leads(g, 0, "LEAD07");
  g.courtDeck = g.courtDeck.filter((c) => c.id !== "BC24");
  g.court[0] = { card: court("BC24"), agents: [1, 0, 0] };
  g.lead = card("aggression", 3);
  turn(g, 0, "aggression", 1);
  g.turn!.mode = mode;
  g.stack = [{ t: "act", seat: 0 }];
  return g;
}

test("LEAD07 Charismatic: after a Copy to secure, may influence a different card, and may decline", () => {
  const g = secureSetup("copy");
  g.apply({ kind: "secure", card: 0 });
  const options = g.decision()?.options ?? [];
  // "you may influence before or after you secure" / FAQ: you can influence and secure different cards
  assert.ok(options.some((c) => isDeepStrictEqual(c, { kind: "influence", card: 1 })));
  // "you may": declining is possible
  assert.ok(options.some((c) => c.kind === "stop"));
});

test("LEAD07 Charismatic: also applies when you Pivot in order to secure", () => {
  const g = secureSetup("pivot");
  g.apply({ kind: "secure", card: 0 });
  const options = g.decision()?.options ?? [];
  // "When you Copy or Pivot in order to secure a card, you may influence"
  assert.ok(options.some((c) => isDeepStrictEqual(c, { kind: "influence", card: 1 })));
});

test("LEAD07 Charismatic: no extra influence when leading with the secure", () => {
  const g = secureSetup("lead");
  g.apply({ kind: "secure", card: 0 });
  // "When you Copy or Pivot": a lead card gives no free influence
  assert.ok((g.decision()?.options ?? []).every((c) => c.kind !== "influence"));
});

test("LEAD07 Generous: declaring needs a Guild card to give", () => {
  const g = blank(3);
  leads(g, 0, "LEAD07");
  // FAQ: giving a Guild card is a mandatory cost for all declares
  assert.equal(g.canDeclare(0), false);
  give(g, 0, "BC05");
  assert.equal(g.canDeclare(0), true);
});

test("LEAD07 Generous: the Guild card goes to the Rival with the least Power, not a Rival the engine or player picks", () => {
  const g = blank(3);
  fleet(g);
  leads(g, 0, "LEAD07");
  give(g, 0, "BC05");
  g.players[1].power = 5;
  g.players[2].power = 2;
  const lead = card("construction", 3);
  g.players[0].hand = [lead, card("construction", 4)];
  g.initiative = 0;
  g.stack = [{ t: "lead" }];
  g.apply({ kind: "lead", card: lead, declare: "tyrant" });
  // "you must give 1 Guild card to your Rival with the least Power": one legal recipient, so the give resolves itself
  g.decision();
  assert.deepEqual(ids(g.players[2]), ["BC05"]);
  assert.deepEqual(ids(g.players[0]), []);
});
