import assert from "node:assert/strict";
import { test } from "node:test";
import { Campaign } from "./campaign.ts";
import { mulberry32 } from "./game.ts";

test("hidden state doesn't change Hard's picks: Rivals' hands and the Court deck in another order", async () => {
  const { campaignSearch } = await import("./campaign-search.ts");
  const { fated, SLOW } = await import("./fated.ts");
  const hard = campaignSearch(fated(), 4, undefined, false, fated(SLOW));
  const bot = fated();
  let checked = 0;
  for (let seed = 1; checked < 6 && seed < 40; seed++) {
    const g = new Campaign({ players: 3, rng: mulberry32(seed) });
    let d = g.decision();
    for (let n = 0; d && n < 150 + 37 * seed; n++, d = g.decision()) g.apply(d.options[bot.choose(g, d)]);
    for (; d && !d.options.some((o) => o.kind === "lead"); d = g.decision()) g.apply(d.options[bot.choose(g, d)]);
    if (!d) continue;
    const [a, b] = [g.clone() as Campaign, g.clone() as Campaign];
    const [r1, r2] = a.players.filter((p) => p.seat !== d!.seat && p.hand.length);
    if (!r2) continue;
    [b.players[r1.seat].hand[0], b.players[r2.seat].hand[0]] = [b.players[r2.seat].hand[0], b.players[r1.seat].hand[0]];
    b.courtDeck.reverse();
    a.rng = mulberry32(7);
    b.rng = mulberry32(7);
    assert.equal(hard.choose(a, d), hard.choose(b, d), `seed ${seed}`);
    checked++;
  }
  assert.ok(checked >= 3);
});
