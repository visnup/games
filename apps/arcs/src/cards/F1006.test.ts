import assert from "node:assert/strict";
import { test } from "node:test";
import { Campaign } from "../campaign.ts";
import { FATE_CARDS } from "../fates.ts";
import { mulberry32 } from "../game.ts";
import { turn } from "../test.ts";

test("F1006 Manipulate: a player's own agent in their Captives doesn't make them a Rival", () => {
  // "Choose a Rival that you have a Captive of." Tax Riots puts a Loyal agent in your own Captives.
  const g = new Campaign({ players: 3, rng: mulberry32(7), first: 0, fates: ["F2", "F3", "F6"] });
  turn(g, 0);
  g.players[0].guild = [FATE_CARDS.F1006];
  g.players[0].captives = [1, 1, 0];
  g.players.forEach((p) => (p.hand = [{ suit: "aggression", number: 2, pips: 4 }]));
  assert.deepEqual(
    g.actions(0, ["influence"]).filter((c) => c.kind === "manipulate"),
    [{ kind: "manipulate", rival: 1 }],
  );
});
