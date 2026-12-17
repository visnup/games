import assert from "node:assert/strict";
import { test } from "node:test";
import type { Choice } from "../game.ts";
import { blank, court, fleet, ids, learns, prelude } from "../test.ts";

type Rite = Extract<Choice, { kind: "prelude" }>;
const rites = (options: Choice[]) => options.filter((c): c is Rite => c.kind === "prelude" && c.card === "L25");
const spends = (options: Choice[]) => rites(options).filter((c) => !c.clear && !c.empty);

function setup() {
  const g = blank(3);
  fleet(g);
  learns(g, 0, "L25");
  g.courtDeck = g.courtDeck.filter((c) => c.id !== "BC24");
  g.court[0] = { card: court("BC24"), agents: [1, 0, 0] };
  g.players[0].captives = [0, 1, 0];
  return g;
}

test("L25 Prelude: may discard this to clear your Weapon Outrage, and may decline", () => {
  const g = setup();
  g.players[0].outrage = ["weapon", "material"];
  prelude(g, 0);
  const options = g.decision()!.options;
  // "You may discard this to clear your Weapon Outrage"
  const clear = rites(options).filter((c) => c.clear);
  assert.equal(clear.length, 1);
  assert.ok(
    options.some((c) => c.kind === "done"),
    "may be declined",
  );
  g.apply(clear[0]);
  g.decision();
  assert.deepEqual(g.players[0].outrage, ["material"], "only the Weapon Outrage clears");
  assert.deepEqual(g.players[0].lore, []);
});

test("L25 Captives: spending them to secure is offered only while Tyrant is declared", () => {
  const g = setup();
  prelude(g, 0);
  // "While Tyrant is declared, you may spend Captives in your Prelude"
  assert.equal(spends(g.decision()!.options).length, 0, "Tyrant not declared");

  const h = setup();
  h.declare(1, "tyrant");
  prelude(h, 0);
  const options = h.decision()!.options;
  assert.ok(spends(options).length > 0, "Tyrant declared");
  assert.ok(
    options.some((c) => c.kind === "done"),
    "may be declined",
  );
});

test("L25 Captives: a spent Captive is returned and secures a card", () => {
  const g = setup();
  g.declare(1, "tyrant");
  prelude(g, 0);
  const spend = spends(g.decision()!.options)[0];
  g.apply(spend);
  g.decision();
  // "spend Captives in your Prelude, returning them, to secure once for each"
  assert.equal(g.players[0].captives[1], 0, "the Captive is returned");
  assert.deepEqual(ids(g.players[0]), ["BC24"], "the card is secured");
});

test("L25 Captives: with no Captives there is nothing to spend", () => {
  const g = setup();
  g.players[0].captives = [0, 0, 0];
  g.declare(1, "tyrant");
  prelude(g, 0);
  // "spend Captives ... to secure once for each": no Captive, no secure
  assert.equal(spends(g.decision()!.options).length, 0);
});
