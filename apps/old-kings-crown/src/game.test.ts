import assert from "node:assert/strict";
import { test } from "node:test";
import { CARDS, DECK, KINGDOM } from "./cards.ts";
import { Game, mulberry32, SUPPORTERS } from "./game.ts";

/** Every Faction Card, Kingdom Card and Supporter is in exactly one place. */
export function check(g: Game) {
  const where = new Map<number, string>();
  const put = (card: number, at: string) => {
    assert.ok(!where.has(card), `${CARDS[card].key} in ${where.get(card)} and ${at}`);
    where.set(card, at);
  };
  for (const p of g.players) {
    p.deck.forEach((c) => put(c, `deck ${p.seat}`));
    p.hand.forEach((c) => put(c, `hand ${p.seat}`));
    p.discard.forEach((c) => put(c, `discard ${p.seat}`));
    p.site.forEach((c) => put(c, `site ${p.seat}`));
    p.hq.forEach((c) => put(c, `hq ${p.seat}`));
    p.kingdom.forEach((o) => o && put(o.occ, `occupying ${p.seat}`));
    if (p.bid >= 0) put(p.bid, `bid ${p.seat}`);
    assert.ok(p.hand.length <= p.handSize || g.stack.some((t) => t.t === "overflow" && t.seat === p.seat), `hand ${p.seat} over ${p.handSize}`);
    assert.ok(p.handSize >= 3 && p.handSize <= 8);
    assert.ok(p.inf >= 0 && p.lore >= 0);
    let supporters = p.supporters + p.lostSupporters;
    for (const r of g.mapSupporters) supporters += r[p.seat];
    assert.equal(supporters, SUPPORTERS, `supporters ${p.seat}`);
  }
  g.lost.forEach((c) => put(c, "lost"));
  g.burned.forEach((c) => put(c, "burned"));
  g.regions.forEach((r, i) => r.forEach((s) => put(s.card, `region ${i}`)));
  g.councils.forEach((c, i) => c.forEach((e) => put(e.card, `council ${i}`)));
  for (const x of g.tourney) put(x.card, "tourney");
  for (const t of g.stack) if (t.t === "slot") put(t.occ, "acquiring");
  for (const p of g.players) for (const c of DECK[p.faction].slice(1)) assert.ok(where.has(c.id), `${c.key} missing`);
  assert.equal(where.size, g.players.length * 19);

  const kwhere = new Map<number, string>();
  const kput = (k: number, at: string) => {
    assert.ok(!kwhere.has(k), `${KINGDOM[k].name} in ${kwhere.get(k)} and ${at}`);
    kwhere.set(k, at);
  };
  g.road.forEach((k) => k >= 0 && kput(k, "road"));
  g.kdeck.forEach((k) => kput(k, "kdeck"));
  g.kdiscard.forEach((k) => kput(k, "kdiscard"));
  g.kburned.forEach((k) => kput(k, "kburned"));
  g.placed.forEach((m) => kput(m.k, "placed"));
  for (const t of g.stack) if (t.t === "slot" || t.t === "where") kput(t.k, "acquiring");
  for (const p of g.players) {
    p.kingdom.forEach((o) => o && kput(o.k, `kingdom ${p.seat}`));
    p.supply.forEach((k) => kput(k, `supply ${p.seat}`));
  }
  assert.equal(kwhere.size, KINGDOM.length, "kingdom cards");
}

test("random games keep every piece somewhere", () => {
  for (let seed = 1; seed <= 300; seed++) {
    const g = new Game({ players: 2 + (seed % 3), rng: mulberry32(seed) });
    try {
      check(g);
      for (let d = g.decision(); d; d = g.decision()) {
        g.apply(d.options[Math.floor(g.rng() * d.options.length)]);
        check(g);
      }
    } catch (e) {
      (e as Error).message = `seed ${seed} round ${g.round}: ${(e as Error).message}`;
      throw e;
    }
    assert.ok(g.over);
  }
});

test("clones play the same game", () => {
  for (let seed = 1; seed <= 20; seed++) {
    const g = new Game({ players: 4, rng: mulberry32(seed) });
    for (let i = 0; i < 100; i++) {
      const d = g.decision();
      if (!d) break;
      g.apply(d.options[Math.floor(g.rng() * d.options.length)]);
    }
    const h = g.clone();
    h.rng = mulberry32(seed + 1000);
    g.rng = mulberry32(seed + 1000);
    g.run();
    h.run();
    assert.deepEqual(
      h.players.map((p) => p.inf),
      g.players.map((p) => p.inf),
    );
  }
});
