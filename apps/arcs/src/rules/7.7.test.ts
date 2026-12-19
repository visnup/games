import assert from "node:assert/strict";
import { test } from "node:test";
import { AGENT, CITY, type Of, SHIP } from "../game.ts";
import { TYPE } from "../map.ts";
import { blank, court, dice, give, ids, s, turn } from "../test.ts";

const x = s("1.1");
const start = (g: ReturnType<typeof blank>) => {
  turn(g, 0);
  g.stack = [{ t: "act", seat: 0 }];
};
const battles = (g: ReturnType<typeof blank>) => g.actions(0, ["battle"]).filter((c): c is Of<"battle"> => c.kind === "battle");
const hits = (g: ReturnType<typeof blank>) => {
  for (let d = g.decision(); d && d.options.length && d.options.every((c) => c.kind === "hit"); d = g.decision()) g.apply(d.options[0]);
};
const city = (owner: number, damaged = false) => ({ owner, kind: "city" as const, damaged });

test("7.7.1.2 defender: a Rival with no pieces in the battle system is no legal defender", () => {
  const g = blank();
  g.fresh[x] = [2, 0, 0];
  g.fresh[s("1.2")] = [0, 2, 0];
  start(g);
  // FAQ: "Can I attempt to battle somewhere even without a legal defender? No."
  assert.deepEqual(battles(g), []);
});

test("7.7.1.2 defender: each Rival whose pieces are in the battle system can be chosen", () => {
  const g = blank();
  g.fresh[x] = [2, 1, 1];
  start(g);
  // "Choose 1 Rival whose pieces are in the battle system"
  const defenders = new Set(
    battles(g)
      .filter((c) => c.system === x)
      .map((c) => c.defender),
  );
  assert.deepEqual([...defenders].sort(), [1, 2]);
});

test("7.7.1.3 collect dice: at most 1 die per attacking ship, and fewer may be collected", () => {
  const g = blank();
  g.fresh[x] = [2, 1, 0];
  start(g);
  const totals = battles(g)
    .filter((c) => c.system === x && c.defender === 1)
    .map((c) => c.assault + c.skirmish + c.raid);
  // "For each attacking ship, you may collect 1 assault, skirmish, or raid die"
  assert.equal(Math.max(...totals), 2);
  assert.ok(totals.some((t) => t === 1));
});

test("7.7.1.3.1 raid dice limit: no raid dice when the defender's buildings are all elsewhere", () => {
  const g = blank();
  g.fresh[x] = [2, 1, 0];
  g.buildings[s("2.1")][0] = city(1);
  start(g);
  const opts = battles(g).filter((c) => c.system === x && c.defender === 1);
  // "only collect raid dice if there are defending buildings or if the defender has no Loyal buildings in any systems"
  assert.ok(opts.length > 0);
  assert.ok(opts.every((c) => c.raid === 0));
});

test("7.7.1.3.1 raid dice limit: raid dice are allowed with a defending building, or when the defender has no buildings anywhere", () => {
  const here = blank();
  here.fresh[x] = [2, 1, 0];
  here.buildings[x][0] = city(1);
  start(here);
  // "if there are defending buildings"
  assert.ok(battles(here).some((c) => c.system === x && c.defender === 1 && c.raid > 0));

  const none = blank();
  none.fresh[x] = [2, 1, 0];
  start(none);
  // "or if the defender has no Loyal buildings in any systems on the map"
  assert.ok(battles(none).some((c) => c.system === x && c.defender === 1 && c.raid > 0));
});

test("7.7.1.4.2 intercept: hits once per fresh defending ship, and only once per battle", () => {
  const g = blank();
  g.fresh[x] = [6, 3, 0];
  start(g);
  g.rng = dice(0, 0);
  g.apply({ kind: "battle", system: x, defender: 1, assault: 2, skirmish: 0, raid: 0 });
  hits(g);
  const harm = g.damaged[x][0] + 2 * g.players[1].trophies[0][SHIP];
  // "hit any of your attacking ships once per fresh defending ship. (This can only happen once per battle!)"
  assert.equal(harm, 3);
});

test("7.7.1.4.2 intercept: a damaged defending ship doesn't intercept", () => {
  const g = blank();
  g.fresh[x] = [2, 0, 0];
  g.damaged[x] = [0, 1, 0];
  start(g);
  g.rng = dice(0);
  g.apply({ kind: "battle", system: x, defender: 1, assault: 1, skirmish: 0, raid: 0 });
  hits(g);
  // "once per fresh defending ship"
  assert.deepEqual([g.fresh[x][0], g.damaged[x][0]], [2, 0]);
});

test("7.7.1.4.3 hit: defending ships take hits before buildings", () => {
  const g = blank();
  g.fresh[x] = [2, 1, 0];
  g.buildings[x][0] = city(1);
  start(g);
  g.rng = dice(4);
  g.apply({ kind: "battle", system: x, defender: 1, assault: 1, skirmish: 0, raid: 0 });
  hits(g);
  // "Once no defending ships remain, hit any of their defending buildings instead"
  assert.deepEqual([g.fresh[x][1], g.damaged[x][1]], [0, 0]);
  assert.equal(g.buildings[x][0]!.damaged, false);
});

test("7.7.1.4.4 building hit: hits a defending building even while defending ships remain", () => {
  const g = blank();
  g.fresh[x] = [2, 1, 0];
  g.buildings[x][0] = city(1);
  start(g);
  g.rng = dice(2);
  g.apply({ kind: "battle", system: x, defender: 1, assault: 0, skirmish: 0, raid: 1 });
  hits(g);
  // "Hit any of their defending buildings once per building hit"
  assert.equal(g.buildings[x][0]!.damaged, true);
  assert.deepEqual([g.fresh[x][1], g.damaged[x][1]], [1, 0]);
});

test("7.7.3 destroying: the defender takes destroyed attacking ships as Trophies", () => {
  const g = blank();
  g.damaged[x] = [1, 0, 0];
  g.fresh[x] = [0, 1, 0];
  start(g);
  g.rng = dice(1);
  g.apply({ kind: "battle", system: x, defender: 1, assault: 1, skirmish: 0, raid: 0 });
  hits(g);
  // "The defender takes destroyed attacking pieces as Trophies"
  assert.equal(g.players[1].trophies[0][SHIP], 1);
});

test("7.7.3 destroying: the attacker takes destroyed defending ships as Trophies", () => {
  const g = blank();
  g.fresh[x] = [1, 0, 0];
  g.damaged[x] = [0, 1, 0];
  start(g);
  g.rng = dice(0);
  g.apply({ kind: "battle", system: x, defender: 1, assault: 0, skirmish: 1, raid: 0 });
  hits(g);
  // "The attacker takes destroyed defending pieces as Trophies"
  assert.equal(g.players[0].trophies[1][SHIP], 1);
});

test("7.7.4.1 Provoke Outrage: a destroyed city discards all resources and Guild cards of its type, and only that type", () => {
  const g = blank();
  const mat = TYPE.findIndex((t) => t === "material");
  g.fresh[mat] = [1, 0, 0];
  g.buildings[mat][0] = city(1, true);
  g.players[0].slots = ["material", "fuel", null, null, null, null];
  give(g, 0, "BC02");
  give(g, 0, "BC09");
  start(g);
  g.rng = dice(0);
  g.apply({ kind: "battle", system: mat, defender: 1, assault: 0, skirmish: 1, raid: 0 });
  hits(g);
  g.decision();
  // "If you destroy a city": the attacker provokes Outrage. "Discard all resources and Guild cards you have of that city's planet type"
  assert.equal(g.players[0].trophies[1][CITY], 1);
  assert.ok(!g.players[0].slots.includes("material"));
  assert.ok(g.players[0].slots.includes("fuel"));
  assert.deepEqual(ids(g.players[0]), ["BC09"]);
  assert.ok(g.courtDiscard.some((c) => c.id === "BC02"));
  assert.ok(g.players[0].outrage.includes("material"));
});

test("7.7.4.2 Ransack the Court: agents of the defender on the secured card become Trophies, not Captives", () => {
  const g = blank();
  g.courtDeck = g.courtDeck.filter((c) => c.id !== "BC24");
  g.court[0] = { card: court("BC24"), agents: [0, 1, 0] };
  g.fresh[x] = [1, 0, 0];
  g.buildings[x][0] = city(1, true);
  start(g);
  g.rng = dice(0);
  g.apply({ kind: "battle", system: x, defender: 1, assault: 0, skirmish: 1, raid: 0 });
  hits(g);
  g.decision();
  // "Secure any card that has any number of the defender's agents. Take all Rival agents on the card as Trophies, not Captives."
  assert.equal(g.players[0].trophies[1][AGENT], 1);
  assert.equal(g.players[0].captives[1], 0);
  assert.ok(ids(g.players[0]).includes("BC24"));
});

test("7.7.5 raiding: keys steal only what their raid cost allows, and stealing is optional", () => {
  const g = blank();
  g.fresh[x] = [1, 0, 0];
  g.buildings[x][0] = city(1);
  g.players[1].slots = ["material", "fuel", null, null, null, null];
  start(g);
  g.rng = dice(0);
  g.apply({ kind: "battle", system: x, defender: 1, assault: 0, skirmish: 0, raid: 1 });
  const d = g.decision()!;
  const stolen = d.options.flatMap((c) => (c.kind === "steal" ? [g.loot(1, c.slot)] : []));
  // "spend the number of keys in its raid cost": 2 keys reach the 1-key slot, not the 3-key slot
  assert.ok(stolen.includes("fuel"));
  assert.ok(!stolen.includes("material"));
  // "you may spend"
  assert.ok(d.options.some((c) => c.kind === "stop" || c.kind === "done"));
});
