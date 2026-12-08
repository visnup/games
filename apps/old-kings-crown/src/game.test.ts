import assert from "node:assert/strict";
import { test } from "node:test";
import { CARDS, DECK, KC, KINGDOM } from "./cards.ts";
import { Game, mulberry32, SUPPORTERS } from "./game.ts";
import { redeal } from "./search.ts";

/** Every Faction Card, Kingdom Card and Supporter is in exactly one place. */
function check(g: Game) {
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

test("playing a clone out leaves the game as it was", () => {
  for (let seed = 1; seed <= 60; seed++) {
    const g = new Game({ players: 2 + (seed % 3), rng: mulberry32(seed) });
    for (let d = g.decision(); d; d = g.decision()) {
      const before = JSON.stringify({ ...g, rng: 0, policies: 0 });
      const c = g.clone();
      c.rng = mulberry32(seed);
      c.run();
      assert.equal(JSON.stringify({ ...g, rng: 0, policies: 0 }), before);
      g.apply(d.options[Math.floor(g.rng() * d.options.length)]);
    }
  }
});

test("a redeal keeps every piece and the decider's options", () => {
  for (let seed = 1; seed <= 40; seed++) {
    const g = new Game({ players: 2 + (seed % 3), rng: mulberry32(seed) });
    for (let d = g.decision(); d; d = g.decision()) {
      const c = redeal(g, d.seat, seed);
      check(c);
      const e = c.decision()!;
      assert.equal(e.seat, d.seat);
      assert.deepEqual(
        e.options.map((o) => o.kind),
        d.options.map((o) => o.kind),
      );
      g.apply(d.options[Math.floor(g.rng() * d.options.length)]);
    }
  }
});

/** A 2-player game, Clans (seat 0) against Uprising (seat 1), with nothing next to the Regions. */
function fresh() {
  const g = new Game({ players: 2, rng: mulberry32(1), factions: [0, 1] });
  g.stack = [];
  return g;
}
const card = (f: number, n: number) => DECK[f][n].id;
/** Puts a card face-up next to a Region, out of wherever it was. */
function up(g: Game, c: number, region: number) {
  g.lift(c);
  const s = g.slot(c, g.owner(c), true);
  g.regions[region].push(s);
  return s;
}
function clash(g: Game, region: number) {
  g.clash = { region, players: [0, 1], bonus: [0, 0], n: 0 };
}

test("Deadly Eliminates opponents' cards but not Invulnerable ones; Resilient ones go to the Discard Pile", () => {
  const g = fresh();
  up(g, card(0, 7), 0); // Clans Agent, Deadly
  up(g, card(1, 14), 0); // Uprising Heir, Resilient
  up(g, card(1, 3), 0); // Uprising Follower, Invulnerable
  clash(g, 0);
  g.night();
  assert.ok(g.players[1].discard.includes(card(1, 14)));
  assert.ok(g.regions[0].some((s) => s.card === card(1, 3)));
  // the Follower Eliminates the Agent
  assert.ok(g.lost.includes(card(0, 7)));
});

test("two Deadly cards Eliminate each other", () => {
  const g = fresh();
  up(g, card(0, 7), 1);
  up(g, card(1, 7), 1);
  clash(g, 1);
  g.night();
  assert.equal(g.regions[1].length, 0);
  assert.equal(g.lost.length, 2);
});

test("a Clash totals cards and Supporters, and Ruined Citadel halves opponents rounding up", () => {
  const g = fresh();
  up(g, card(0, 13), 2); // 9
  up(g, card(1, 12), 2); // 8
  g.mapSupporters[2][1] = 1;
  clash(g, 2);
  assert.equal(g.total(0), 9);
  assert.equal(g.total(1), 9);
  g.placed.push({ k: KC[43], seat: 1, region: 2, loc: -1 });
  g.kdeck.splice(g.kdeck.indexOf(KC[43]), 1);
  assert.equal(g.total(0), 5);
});

test("a tie lets the tied players start a new Clash; spent cards and Supporters don't count in it", () => {
  const g = fresh();
  up(g, card(0, 10), 0); // 6
  up(g, card(1, 10), 0); // 6
  g.mapSupporters[0][0] = 1;
  g.mapSupporters[0][1] = 1;
  g.clash = { region: 0, players: [0, 1], bonus: [0, 0], n: 0 };
  g.clashOrder = [0, 1, 2];
  g.tally();
  assert.deepEqual(
    g.stack.map((t) => t.t),
    ["tie", "tie", "retie"].reverse(),
  );
  g.decision();
  g.apply({ kind: "tie", a: g.players[0].hand[0] });
  g.apply({ kind: "pass" });
  const played = g.regions[0].find((s) => s.fresh)!;
  g.decision();
  assert.equal(g.clash!.n, 1);
  assert.ok(played.up);
  assert.equal(g.total(1), 0);
  assert.equal(g.total(0), g.strength(played));
});

test("a steal needs a higher Bid than the Occupying card; a Champion treats it as 0", () => {
  const g = fresh();
  const occ = card(1, 13); // 9
  g.lift(occ);
  g.players[1].kingdom[0] = { k: KC[20], occ };
  g.kdeck.splice(g.kdeck.indexOf(KC[20]), 1);
  g.players[0].bid = card(0, 12); // 8
  assert.ok(!g.resolveOptions(0, 8).some((c) => c.kind === "steal"));
  assert.ok(g.resolveOptions(0, 10).some((c) => c.kind === "steal"));
  g.players[0].bid = card(0, 15); // The Storyteller, a Champion
  assert.ok(g.resolveOptions(0, 1).some((c) => c.kind === "steal"));
});

test("Attrition reshuffles the Discard Pile and lowers the Hand Size, not below 3", () => {
  const g = fresh();
  const p = g.players[0];
  p.discard.push(...p.deck.splice(0));
  p.hand = [];
  g.drawUp(0);
  assert.equal(p.handSize, 5);
  assert.equal(p.hand.length, 5);
  p.handSize = 3;
  p.discard.push(...p.deck.splice(0), ...p.hand.splice(0));
  g.drawUp(0);
  assert.equal(p.handSize, 3);
});

test("the Order Track sorts by Influence, reversing ties", () => {
  const g = new Game({ players: 4, rng: mulberry32(2) });
  g.stack = [];
  g.order = [0, 1, 2, 3];
  g.players.forEach((p, i) => (p.inf = [5, 4, 5, 4][i]));
  g.push({ t: "year" });
  g.decision();
  assert.deepEqual(g.order, [2, 0, 3, 1]);
});

test("a Herald on the claimed Location gains 1 and steals 1 from each opponent's Herald there", () => {
  const g = fresh();
  g.players[0].herald = 3;
  g.players[1].herald = 3;
  g.players[1].inf = 2;
  g.push({ t: "claim", seat: 0, region: 1 });
  g.apply({ kind: "loc", a: 3 });
  g.decision();
  assert.equal(g.players[0].inf, 1 + 1 + 2);
  assert.equal(g.players[1].inf, 1);
});

test("the Castle Governs and discards every other card at that Council", () => {
  const g = fresh();
  g.govern(card(1, 10), 2);
  g.govern(card(0, 11), 2);
  g.push({ t: "castle", seat: 0 });
  g.apply({ kind: "castle", a: card(0, 12), b: 2 });
  assert.deepEqual(
    g.councils[2].map((e) => e.card),
    [card(0, 12)],
  );
  assert.ok(g.players[1].discard.includes(card(1, 10)));
});

test("an empty Site of Power turns 2 Lore into 1 Influence, and ties go to the Kingdom's Favour", () => {
  const g = fresh();
  g.players[0].site = [];
  g.players[0].lore = 5;
  g.players[1].inf = 2;
  g.favour = 0;
  g.end();
  assert.equal(g.players[0].inf, 2);
  assert.deepEqual(g.winners, [0]);
});
