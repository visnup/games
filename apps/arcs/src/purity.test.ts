import assert from "node:assert/strict";
import { test } from "node:test";
import { Campaign } from "./campaign.ts";
import { mulberry32 } from "./game.ts";

test("a bot's choice leaves the game it chose in unchanged, at every kind of decision", async () => {
  const { campaignSearch } = await import("./campaign-search.ts");
  const { fated, SLOW } = await import("./fated.ts");
  const bots = [fated(), campaignSearch(fated(), 2, undefined, false, fated(SLOW))];
  const fields = (g: Campaign) => Object.entries(g).flatMap(([k, v]) => (typeof v === "function" || k === "policies" ? [] : [[k, JSON.stringify(v)]]));
  const seen = new Set<string>();
  let offers = 0;
  for (let seed = 1; seed <= 3; seed++) {
    const g = new Campaign({ players: 2 + (seed % 3), rng: mulberry32(seed) });
    for (let d = g.decision(); d; d = g.decision()) {
      const t = g.stack.at(-1)!.t;
      if (d.options.length < 2 || (seen.has(t) && t !== "talks")) {
        g.apply(d.options[bots[0].choose(g, d)]);
        continue;
      }
      // every Summit's talks: `fated` proposes only when it finds a trade
      const which = seen.has(t) ? bots.slice(0, 1) : bots;
      seen.add(t);
      const before = fields(g);
      let pick = 0;
      for (const bot of which) {
        pick = bot.choose(g, d);
        for (const [[k, a], [, b]] of before.map((x, i) => [x, fields(g)[i]])) assert.equal(b, a, `seed ${seed}, ${t}: ${k}`);
      }
      if (d.options[pick].kind === "offer") offers++;
      g.apply(d.options[pick]);
    }
  }
  assert.ok(seen.has("talks") && seen.has("answer") && offers, `${[...seen].join(" ")}, ${offers} offers`);
});
