import assert from "node:assert/strict";
import test from "node:test";
import { isDeepStrictEqual } from "node:util";
import type { Choice } from "../game.ts";
import { blank, card, fleet, give } from "../test.ts";

function setup(declared: boolean) {
  const g = blank();
  fleet(g);
  give(g, 1, "BC25");
  g.lead = card("aggression", 3);
  g.leadNumber = 3;
  g.declared = declared;
  g.players[1].hand = [card("construction", 4), card("aggression", 5), card("mobilization", 2)];
  g.stack = [{ t: "follow", seat: 1 }];
  return g;
}

function play(g: ReturnType<typeof setup>, mode: "surpass" | "pivot" | "copy", c: ReturnType<typeof card>) {
  const pick = { kind: "play", card: c, mode } as Choice;
  const options = g.decision()?.options ?? [];
  assert.ok(
    options.some((o) => isDeepStrictEqual(o, pick)),
    `play ${mode} offered`,
  );
  g.apply(pick);
  // the seize choice comes first
  g.apply({ kind: "seize", card: null });
  return g.decision()?.options ?? [];
}

test("BC25 Galactic Bards: a Pivot offers declaring the played card's ambition, and declining stays possible", () => {
  const g = setup(false);
  const options = play(g, "pivot", card("construction", 4));
  // "When you Surpass or Pivot ... you may declare the ambition on your played card"
  assert.ok(options.some((c) => c.kind === "declare"));
  // "you may": declaring is not forced, other choices remain
  assert.ok(options.some((c) => c.kind !== "declare"));
});

test("BC25 Galactic Bards: a Surpass offers declaring the played card's ambition", () => {
  const g = setup(false);
  const options = play(g, "surpass", card("aggression", 5));
  // "When you Surpass or Pivot ... you may declare the ambition on your played card"
  assert.ok(options.some((c) => c.kind === "declare"));
});

test("BC25 Galactic Bards: no declaring once an ambition has been declared this round", () => {
  const g = setup(true);
  const options = play(g, "pivot", card("construction", 4));
  // "if an ambition has not been declared yet this round"
  assert.ok(!options.some((c) => c.kind === "declare"));
});

test("BC25 Galactic Bards: declaring may come before the choice to seize the initiative", () => {
  // FAQ: "In what order do you choose to seize the initiative and declare an ambition? Either order."
  const g = setup(false);
  const c = card("construction", 4);
  g.decision();
  g.apply({ kind: "play", card: c, mode: "pivot" });
  const seize = g.decision()!.options;
  assert.ok(seize.some((o) => o.kind === "seize") && seize.some((o) => o.kind === "declare"));
  g.apply(seize.find((o) => o.kind === "declare")!);
  assert.ok(g.declared);
  assert.ok(g.decision()!.options.every((o) => o.kind === "seize"));
  g.apply({ kind: "seize", card: null });
  assert.ok(!(g.decision()?.options ?? []).some((o) => o.kind === "declare"));
});
