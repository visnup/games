import assert from "node:assert/strict";
import { test } from "node:test";
import { CREED } from "./artifacts.ts";
import { Campaign } from "./campaign.ts";
import { Game, mulberry32 } from "./game.ts";
import { redeal } from "./search.ts";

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

test("a redeal keeps the cards a seat has seen, and hides a Rival's written prophecy", () => {
  const g = new Game({ players: 3, rng: mulberry32(4), leaders: true, artifacts: true });
  for (let d = g.decision(); d && !d.options.some((o) => o.kind === "lead"); d = g.decision()) g.apply(d.options[0]);
  const [a, b] = g.players[1].hand;
  g.trove!.peeks = [{ by: 0, of: 1, cards: [a, b] }];
  g.trove!.artifacts = [{ id: "KA10", seat: 1, resources: [], tucked: [], secret: "keeper", shown: false, adding: false, used: false, scored: [] }];
  const size = g.players[1].hand.length;
  const [mine, theirs] = [0, 2].map((seat) => Array.from({ length: 40 }, (_, i) => redeal(g, seat, i)));
  for (const c of mine) {
    assert.equal(c.players[1].hand.length, size);
    assert.ok([a, b].every((x) => c.players[1].hand.includes(x)));
    const cards = [...c.players.flatMap((p) => p.hand), ...c.discard].map((x) => `${x.number} ${x.suit}`);
    assert.equal(new Set(cards).size, cards.length);
  }
  assert.ok(theirs.some((c) => !c.players[1].hand.includes(a)));
  assert.ok(new Set(mine.map((c) => c.artifact("KA10")!.secret)).size > 1);
  assert.ok(Array.from({ length: 9 }, (_, i) => redeal(g, 1, i)).every((c) => c.artifact("KA10")!.secret === "keeper"));
});

test("a redeal hides what Reach Politics scrapped, and keeps the card Pragmatic Politics reveals", () => {
  for (const politics of ["pragmatic", "corrupt"]) {
    const g = new Game({ players: 3, rng: mulberry32(4), politics });
    const d = g.decision()!;
    const pool = (c: Game) => new Set([...c.courtDeck, ...c.dropouts!]);
    const dealt = Array.from({ length: 20 }, (_, i) => redeal(g, d.seat, i));
    for (const c of dealt) assert.deepEqual([pool(c), c.dropouts!.length], [pool(g), 5]);
    assert.ok(dealt.some((c) => c.dropouts!.some((x) => !g.dropouts!.includes(x))));
    assert.equal(new Set(dealt.map((c) => c.courtDeck[0])).size === 1, politics === "pragmatic");
  }
});

test("a redeal keeps the hand Farseers is looking at", () => {
  const g = new Game({ players: 3, rng: mulberry32(4) });
  g.stack.push({ t: "farseers", seat: 0, of: 1 });
  for (let i = 0; i < 9; i++) assert.deepEqual(new Set(redeal(g, 0, i).players[1].hand), new Set(g.players[1].hand));
});

test("a redeal hides which action cards the Lightbringer scrapped", () => {
  const g = new Game({ players: 3, rng: mulberry32(4) });
  g.decision();
  const out = g.players.flatMap((p) => p.hand).slice(0, 6);
  const faithful = [...CREED];
  for (const p of g.players) p.hand = p.hand.map((x) => (out.includes(x) ? faithful.pop()! : x));
  g.trove = { offers: [], artifacts: [], peeks: [], stack: [], creed: { side: "zeal", ideals: ["zeal", "zeal", "wisdom", "wisdom", "zeal"], out } } as unknown as Game["trove"];
  const own = g.players[0].hand;
  const dealt = Array.from({ length: 20 }, (_, i) => redeal(g, 0, i));
  for (const c of dealt) {
    assert.deepEqual(c.players[0].hand, own);
    assert.equal(c.trove!.creed!.out.length, 6);
    assert.ok(c.trove!.creed!.out.every((x) => !x.faithful && !own.includes(x)));
    const cards = [...c.players.flatMap((p) => p.hand), ...c.discard, ...c.trove!.creed!.out].map((x) => `${x.number} ${x.faithful ?? x.suit}`);
    assert.equal(new Set(cards).size, cards.length);
  }
  assert.ok(dealt.some((c) => c.trove!.creed!.out.some((x) => !out.includes(x))));
});
