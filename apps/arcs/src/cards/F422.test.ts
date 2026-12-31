import assert from "node:assert/strict";
import { test } from "node:test";
import { Campaign } from "../campaign.ts";
import { COURT } from "../court.ts";
import { FATE_CARDS } from "../fates.ts";
import { mulberry32 } from "../game.ts";

const guild = COURT.filter((c) => c.kind === "guild" && c.keys !== 0);

function start() {
  const g = new Campaign({ players: 3, rng: mulberry32(7), first: 0, fates: ["F2", "F3", "F6"] });
  for (let d = g.decision()!; g.stack.at(-1)!.t !== "lead"; d = g.decision()!) g.apply(d.options[0]);
  g.players.forEach((p, seat) => (p.guild = [guild[2 * seat], guild[2 * seat + 1]]));
  g.stack = [];
  return g;
}
/** Takes each waiting choice's first option, and says who chose. */
function resolve(g: Campaign) {
  const chose: number[] = [];
  for (let d = g.decision(); d && g.stack.length; d = g.decision()) {
    chose.push(d.seat);
    g.apply(d.options[0]);
  }
  return chose;
}
const buried = (g: Campaign) => g.courtDeck.slice(g.courtDeck.indexOf(FATE_CARDS.F422)).map((c) => c.id);

test("F422 Guilds Withdraw, When Secured: each Rival buries a Guild card, and so is this card", () => {
  // "When Secured: Each Rival must bury 1 Guild card. Bury this card."
  const g = start();
  g.secured(0, FATE_CARDS.F422, 0);
  assert.deepEqual(resolve(g).sort(), [1, 2]);
  assert.deepEqual(
    g.players.map((p) => p.guild.length),
    [2, 1, 1],
  );
  assert.deepEqual(buried(g).sort(), ["F422", guild[2].id, guild[4].id].sort());
});

test("F422 Guilds Withdraw, Crisis: on a hex or an arrow each player buries a Guild card, and the card is buried on any roll", () => {
  // "Crisis: If a hex or arrow was rolled, each player in turn order must bury 1 Guild card. Bury this card."
  for (const symbol of [1, 2, 3]) {
    const g = start();
    g.court = [{ card: FATE_CARDS.F422, agents: [0, 0, 0] }, ...g.court];
    g.rolled = { ...g.rolled, symbol };
    const order = g.order();
    g.crisis(FATE_CARDS.F422);
    const moon = symbol === 2;
    assert.deepEqual(resolve(g), moon ? [] : order, `symbol ${symbol}`);
    assert.deepEqual(
      g.players.map((p) => p.guild.length),
      moon ? [2, 2, 2] : [1, 1, 1],
    );
    assert.ok(!g.court.some((c) => c.card === FATE_CARDS.F422));
    assert.deepEqual(buried(g).sort(), ["F422", ...(moon ? [] : [guild[0].id, guild[2].id, guild[4].id])].sort());
  }
});
