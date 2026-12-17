import assert from "node:assert/strict";
import test from "node:test";
import type { Choice } from "../game.ts";
import { blank, card, court, fleet, ids, leads, turn } from "../test.ts";

type Lead = Extract<Choice, { kind: "lead" }>;

/** Noble leads a declaring card with BC22 on top of the Court deck. Returns the game and the declaring option. */
function declaring(already: boolean) {
  const g = blank(3);
  fleet(g);
  leads(g, 0, "LEAD12");
  g.initiative = 0;
  g.players[0].hand = [card("aggression", 4)];
  g.courtDeck = [court("BC22"), ...g.courtDeck.filter((c) => c.id !== "BC22")];
  g.court = g.court.filter((c) => c.card.id !== "BC22");
  g.stack = [{ t: "lead" }];
  const option = g.decision()!.options.find((c): c is Lead => c.kind === "lead" && c.declare !== null)!;
  if (already) g.markers[0].box = option.declare;
  return { g, option };
}

test("LEAD12 Connected: secures the top Court card only when declaring an ambition that's not declared", () => {
  const fresh = declaring(false);
  fresh.g.apply(fresh.option);
  fresh.g.decision();
  // "declare an ambition that's not declared, draw and secure the top card of the Court deck"
  assert.ok(ids(fresh.g.players[0]).includes("BC22"));

  const declared = declaring(true);
  declared.g.apply(declared.option);
  declared.g.decision();
  // "that's not declared": an ambition already declared draws nothing
  assert.ok(!ids(declared.g.players[0]).includes("BC22"));
  assert.equal(declared.g.courtDeck[0].id, "BC22");
});

test("LEAD12 Influential: Copy or Pivot to influence may influence twice, but not a lead", () => {
  const g = blank(3);
  fleet(g);
  leads(g, 0, "LEAD12");
  turn(g, 0, "mobilization", 1);
  g.turn!.mode = "pivot";
  g.stack = [{ t: "act", seat: 0 }];
  g.apply({ kind: "influence", card: 0 });
  const options = g.decision()?.options ?? [];
  // "When you Copy or Pivot to influence, you may influence twice": a second influence is offered, and "may" lets them stop
  assert.ok(options.some((c) => c.kind === "influence"));
  assert.ok(options.some((c) => c.kind === "stop"));

  const h = blank(3);
  fleet(h);
  leads(h, 0, "LEAD12");
  turn(h, 0, "mobilization", 1);
  h.stack = [{ t: "act", seat: 0 }];
  h.apply({ kind: "influence", card: 0 });
  // only "Copy or Pivot": leading with one pip gives one influence
  assert.ok(!(h.decision()?.options ?? []).some((c) => c.kind === "influence"));
});

test("LEAD12 Proud: gains no Power for second place or for a tie for first", () => {
  const g = blank(3);
  fleet(g);
  leads(g, 0, "LEAD12");
  g.markers[0].box = "tycoon";
  g.players[0].slots = ["material", null, null, null, null, null];
  g.players[1].slots = ["fuel", "fuel", null, null, null, null];
  g.endChapter();
  g.decision();
  // "you only gain Power if you get first place": second place gains nothing
  assert.equal(g.players[0].power, 0);
  assert.ok(g.players[1].power > 0);

  const h = blank(3);
  fleet(h);
  leads(h, 0, "LEAD12");
  h.markers[0].box = "tycoon";
  h.players[0].slots = ["fuel", null, null, null, null, null];
  h.players[1].slots = ["fuel", null, null, null, null, null];
  h.endChapter();
  h.decision();
  // "(not tied)": a tie for first gains nothing, while the tied Rival still gets second place
  assert.equal(h.players[0].power, 0);
  assert.ok(h.players[1].power > 0);
});
