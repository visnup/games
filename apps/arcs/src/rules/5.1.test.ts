import assert from "node:assert/strict";
import test from "node:test";
import { isDeepStrictEqual } from "node:util";
import type { Choice } from "../game.ts";
import { blank, card, s, turn } from "../test.ts";

const lead = (g: ReturnType<typeof blank>, n: number, suit: string) => {
  g.players[0].hand = [card(suit, n)];
  g.initiative = 0;
  g.stack = [{ t: "lead" }];
  return (g.decision()?.options ?? []) as Choice[];
};

test("5.1.3 declare: may declare the card's ambition before actions, or lead without declaring, or pass", () => {
  const g = blank(3);
  const options = lead(g, 3, "administration");
  const leads = options.filter((c) => c.kind === "lead") as Extract<Choice, { kind: "lead" }>[];
  // "you may declare the ambition shown on your lead card": both declaring and not declaring are offered
  assert.ok(leads.some((c) => c.declare === null));
  // "the ambition shown on your lead card": exactly one ambition on a "3"
  assert.equal(leads.filter((c) => c.declare !== null).length, 1);
  // "or just choose to skip your turn, you must pass the initiative"
  assert.ok(options.some((c) => isDeepStrictEqual(c, { kind: "pass" })));
});

test("5.1.3.2 ambitions by card: a 7 declares any ambition, a 1 has none", () => {
  const g = blank(4);
  const sevens = (lead(g, 7, "administration") as Extract<Choice, { kind: "lead" }>[]).filter((c) => c.kind === "lead" && c.declare !== null);
  // "The “7” cards let you declare any ambition"
  assert.ok(new Set(sevens.map((c) => c.declare)).size > 1);
  const h = blank(4);
  const ones = (lead(h, 1, "administration") as Extract<Choice, { kind: "lead" }>[]).filter((c) => c.kind === "lead");
  // "The “1” cards have no ambition"
  assert.ok(ones.length > 0 && ones.every((c) => c.declare === null));
});

test("5.1.3.3 ambitions are limited: no declaring once all ambition markers are placed", () => {
  const g = blank(3);
  g.markers[0].box = "tycoon";
  g.markers[1].box = "tyrant";
  g.markers[2].box = "warlord";
  const leads = lead(g, 3, "administration").filter((c) => c.kind === "lead") as Extract<Choice, { kind: "lead" }>[];
  // "You cannot declare an ambition if all ambitions markers are already placed"
  assert.ok(leads.length > 0 && leads.every((c) => c.declare === null));
});

test("5.1.1 lead card: each suit's pips allow only its listed actions", () => {
  const expected: Record<string, string[]> = {
    administration: ["influence", "repair", "tax"],
    aggression: ["battle", "move", "secure"],
    construction: ["build", "repair"],
    mobilization: ["influence", "move"],
  };
  for (const [suit, kinds] of Object.entries(expected)) {
    const g = blank(3);
    g.fresh[s("1.1")] = [2, 1, 0];
    g.damaged[s("1.1")] = [1, 0, 0];
    g.buildings[s("1.1")][0] = { owner: 0, kind: "city", damaged: false };
    g.buildings[s("1.2")][0] = { owner: 0, kind: "starport", damaged: false };
    g.court[0].agents = [1, 0, 0];
    turn(g, 0, suit as never, 1);
    g.stack = [{ t: "act", seat: 0 }];
    const all = ["tax", "build", "repair", "move", "battle", "influence", "secure"];
    const got = [...new Set((g.decision()?.options ?? []).map((c) => c.kind).filter((k) => all.includes(k)))].sort();
    // "Administration pips can tax, repair, or influence. Aggression ... battle, move, or secure. Construction ... build or repair. Mobilization ... move or influence."
    assert.deepEqual(got, kinds, suit);
  }
});

test("5.1.1 lead card: one action for each action pip", () => {
  const g = blank(3);
  g.fresh[s("1.1")] = [1, 0, 0];
  g.court[0].agents = [0, 0, 0];
  turn(g, 0, "mobilization", 2);
  g.stack = [{ t: "act", seat: 0 }];
  const influence = { kind: "influence", card: 0 } as Choice;
  assert.ok(g.decision()!.options.some((c) => isDeepStrictEqual(c, influence)));
  g.apply(influence);
  // "You may take one action for each action pip": a second pip still allows an action
  assert.ok((g.decision()?.options ?? []).some((c) => c.kind === "influence"));
});

test("5.1.2 passing initiative: goes to the next clockwise player who has cards in hand", () => {
  const g = blank(3);
  g.initiative = 0;
  g.players[0].hand = [card("administration", 3)];
  g.players[1].hand = [];
  g.players[2].hand = [card("administration", 4)];
  g.passInitiative(true);
  // "give the initiative marker to the next clockwise player who has any cards in their hand"
  assert.equal(g.initiative, 2);
});
