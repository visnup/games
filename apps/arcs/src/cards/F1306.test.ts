import assert from "node:assert/strict";
import { test } from "node:test";
import { Campaign } from "../campaign.ts";
import { FATE_CARDS } from "../fates.ts";
import { mulberry32 } from "../game.ts";
import { prelude } from "../test.ts";

test("F1306 Harvest: at a gate, gains a resource the same Prelude spent", () => {
  // "gain any 1 resource if it is a gate." The first pip ends the Prelude, which returns what it spent (8.1).
  const g = new Campaign({ players: 3, rng: mulberry32(7), first: 0, fates: ["F2", "F3", "F6"] });
  prelude(g, 0, "administration");
  g.stack = [{ t: "act", seat: 0 }];
  g.players[0].guild = [FATE_CARDS.F1306];
  for (const row of [g.fresh[4], g.damaged[4]]) row.fill(0);
  [g.fresh[4][0], g.damaged[4][g.B]] = [1, 1];
  g.supply.relic = 0;
  const gains = () => g.actions(0, ["tax"]).flatMap((c) => (c.kind === "harvest" && c.system === 4 ? [c.as] : []));
  assert.ok(!gains().includes("relic"));
  g.turn!.spent = ["relic"];
  assert.ok(gains().includes("relic"));
});
