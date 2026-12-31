import assert from "node:assert/strict";
import { test } from "node:test";
import { Campaign } from "../campaign.ts";
import { FATE_CARDS } from "../fates.ts";
import { mulberry32 } from "../game.ts";

test("F1009 Against Hegemony, Crisis: scrapped with no Banners on the map", () => {
  // "Scrap this if no Banners are on the map." "Crisis: Bury this card."
  const g = new Campaign({ players: 3, rng: mulberry32(7), first: 0, fates: ["F2", "F3", "F6"] });
  for (let d = g.decision()!; g.stack.at(-1)!.t !== "lead"; d = g.decision()!) g.apply(d.options[0]);
  for (const card of [FATE_CARDS.F1009, FATE_CARDS.F1010]) {
    g.court = [{ card, agents: [1, 0, 2] }, ...g.court];
    const agents = g.players.map((p) => p.agents);
    g.banners = [];
    g.crisis(card);
    assert.ok(g.scrapped.includes(card));
    assert.ok(!g.court.some((c) => c.card === card) && !g.courtDeck.includes(card) && !g.courtDiscard.includes(card));
    assert.deepEqual(
      g.players.map((p) => p.agents),
      [agents[0] + 1, agents[1], agents[2] + 2],
    );
  }
});
