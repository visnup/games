import assert from "node:assert/strict";
import { test } from "node:test";
import { blank, card } from "../test.ts";

function round(played: { seat: number; card: ReturnType<typeof card>; up: boolean }[], seized?: number) {
  const g = blank(3);
  g.initiative = 0;
  g.lead = played[0].card;
  g.leadNumber = played[0].card.number;
  g.played = played;
  for (const { seat, card: c, up } of played.slice(1)) if (up && c.suit === g.lead.suit && c.number > g.leadNumber && (!g.surpass || c.number > g.surpass[1])) g.surpass = [seat, c.number];
  if (seized !== undefined) g.seized = seized;
  g.players.forEach((p) => (p.hand = [card("aggression", 2)]));
  return g;
}

test("5.3.1 Surpassed: the Surpass with the highest card number takes the initiative, not the first or last Surpasser", () => {
  const lead = { seat: 0, card: card("administration", 3), up: true };
  const a = round([lead, { seat: 1, card: card("administration", 5), up: true }, { seat: 2, card: card("administration", 4), up: true }]);
  a.endRound();
  // "the player who Surpassed with the highest card number"
  assert.equal(a.initiative, 1);
  const b = round([lead, { seat: 1, card: card("administration", 4), up: true }, { seat: 2, card: card("administration", 6), up: true }]);
  b.endRound();
  // "the player who Surpassed with the highest card number"
  assert.equal(b.initiative, 2);
});

test("5.3.1 Surpassed: if no one Surpassed, the initiative stays, even with a higher Pivot or Copy", () => {
  const g = round([
    { seat: 0, card: card("administration", 3), up: true },
    { seat: 1, card: card("construction", 6), up: true },
    { seat: 2, card: card("administration", 6), up: false },
  ]);
  g.endRound();
  // "If no one Surpassed, the initiative stays with its holder"
  assert.equal(g.initiative, 0);
});

test("5.3.2 Seized: the player who seized keeps the initiative over a higher Surpass", () => {
  const g = round(
    [
      { seat: 0, card: card("administration", 3), up: true },
      { seat: 1, card: card("construction", 2), up: true },
      { seat: 2, card: card("administration", 6), up: true },
    ],
    1,
  );
  g.endRound();
  // "If someone seized the initiative this round, that player keeps the initiative"
  assert.equal(g.initiative, 1);
});
