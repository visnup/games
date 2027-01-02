import assert from "node:assert/strict";
import { test } from "node:test";
import { Campaign, type Deal, sides } from "../campaign.ts";
import { dealt } from "../describe.ts";
import { mulberry32, randomPolicy } from "../game.ts";
import { propose } from "./propose.ts";

test("a proposal's picks put it to the Rival as it was built", () => {
  const who = (s: number) => `seat ${s}`;
  const rng = mulberry32(1);
  let built = 0;
  for (let seed = 1; built < 200; seed++) {
    const g = new Campaign({ players: 2 + (seed % 3), rng: mulberry32(seed), kit: seed % 2 > 0 });
    for (let d = g.decision(); d && built < 200; d = g.decision()) {
      const offer = d.options.find((c) => c.kind === "offer");
      if (offer) {
        const me = d.seat;
        const both: [Deal[], Deal[]] = [[], []];
        for (let k = 0; k < 6; k++) {
          const mine = rng() < 0.5;
          const parts = [...both[0].map((d) => ({ by: me, d })), ...both[1].map((d) => ({ by: offer.to, d }))];
          const more = mine ? g.beside(me, offer.to, parts) : g.beside(offer.to, me, parts);
          if (more.length) both[mine ? 0 : 1].push(more[Math.floor(rng() * more.length)]);
        }
        if (both[0].length + both[1].length) {
          const sent = propose(g, d, offer.to, both, who);
          const top = sent?.game.stack.at(-1);
          assert.ok(top?.t === "answer");
          const { give, get } = sides(top);
          const names = (from: number, deals: Deal[]) => deals.map((x) => dealt(g, from, x, who)).sort();
          assert.deepEqual([names(me, give), names(offer.to, get)], [names(me, both[0]), names(offer.to, both[1])]);
          built++;
        }
      }
      g.apply(d.options[randomPolicy.choose(g, d)]);
    }
  }
});
