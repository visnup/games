import assert from "node:assert/strict";
import { test } from "node:test";
import { type Artifact, ARTIFACTS, VAULTS_LEADERS } from "./artifacts.ts";
import { load, save } from "./board.ts";
import { type Ambition, MANDATE } from "./cards.ts";
import type { Choice } from "./game.ts";
import { AGENT, face, Game, mulberry32, SHIP } from "./game.ts";
import { LEADERS } from "./leaders.ts";
import { RESOURCES, TYPE } from "./map.ts";
import { blank, card, city, court, dice, fleet, give, held, ids, leads, prelude, s, turn } from "./test.ts";

// Each card's expected values come from its ruling (RULINGS.md, "The new leaders and artifacts").

const port = (owner: number, damaged = false) => ({ owner, kind: "starport" as const, damaged });
const artifact = (id: string, seat: number, more: Partial<Artifact> = {}): Artifact => ({ id, seat, resources: [], tucked: [], secret: null, shown: false, adding: false, used: false, scored: [], ...more });

/** An empty 3-player position with artifacts, and seat 0 with the initiative. */
function start(...artifacts: Artifact[]) {
  const g = blank();
  g.leaders = [];
  g.trove = { artifacts, offers: [], stack: [], peeks: [] };
  fleet(g);
  return g;
}
const options = (g: Game) => g.decision()?.options ?? [];
const uses = (g: Game, id: string) => options(g).filter((c) => c.kind === "use" && c.card === id);
/** Picks the first option that has all of `want`. */
function pick(g: Game, want: Partial<Choice> & Record<string, unknown>) {
  const c = options(g).find((o) => Object.entries(want).every(([k, v]) => (o as Record<string, unknown>)[k] === v));
  assert.ok(c, `no ${JSON.stringify(want)} in ${JSON.stringify(options(g))}`);
  g.apply(c);
}
/** `seat` declares `a` by a card's effect, up to their first choice about it. */
function declare(g: Game, seat: number, a: Ambition) {
  g.stack = [{ t: "endRound" }];
  g.declare(seat, a);
}
const box = (g: Game, a: Ambition) => g.markers.filter((m) => m.box === a).map((m) => m.first);
/** Seat 1 plays `c` on seat 0's `lead`. */
function follow(g: Game, lead: ReturnType<typeof card>, hand: ReturnType<typeof card>[], mode: "copy" | "pivot" | "surpass") {
  g.lead = lead;
  g.leadNumber = lead.number;
  g.played = [{ seat: 0, card: lead, up: true }];
  g.players[1].hand = hand;
  g.buildings[s("4.1")][0] ??= port(1);
  g.stack = [{ t: "follow", seat: 1 }];
  g.decision();
  g.apply({ kind: "play", card: hand[0], mode });
}
/** Seat 0 raids seat 1 with `keys`. */
function raid(g: Game, keys: number) {
  const at = s("1.1");
  g.fresh[at][0] = 3;
  g.buildings[at][0] = city(1);
  turn(g, 0);
  g.battle = { attacker: 0, defender: 1, system: at, roll: face(""), razed: [], fresh: true, assaults: 0, assault: null, ships: 3 };
  g.stack = [{ t: "fought" }, { t: "raid", keys }];
}

test("Gathered card: a 2-player mulligan redraws as many cards as the hand has", () => {
  const g = new Game({ players: 2, rng: mulberry32(3), leaders: true, artifacts: true });
  for (let d = g.decision(); d && !d.options.some((c) => c.kind === "mulligan"); d = g.decision()) g.apply(d.options.find((c) => c.kind === "gather") ?? d.options[0]);
  const seat = g.decision()!.seat;
  const size = g.players[seat].hand.length;
  const cards = g.discard.length;
  pick(g, { kind: "mulligan", redraw: true });
  assert.equal(size, 7);
  assert.equal(g.players[seat].hand.length, 7);
  assert.equal(g.discard.length, cards);
});

test("setup: 2 leaders and an artifact each, then a lore card from a row or a gathered action card", () => {
  const log: string[] = [];
  const g = new Game({ players: 3, rng: mulberry32(4), first: 0, leaders: true, artifacts: true, log: (l) => log.push(l) });
  const offers = g.trove!.offers.map((o) => ({ ...o }));
  assert.equal(new Set(offers.flatMap((o) => o.leaders)).size, 6);
  for (let i = 0; i < 3; i++) {
    const d = g.decision()!;
    assert.deepEqual(
      d.options,
      offers[d.seat].leaders.map((card) => ({ kind: "draft", card })),
    );
    // nobody sees a pick before everyone has made one
    assert.ok(g.players.every((p) => !p.leader));
    assert.deepEqual(
      log.filter((l) => l.includes("takes")),
      [],
    );
    g.apply(d.options[1]);
  }
  // reverse turn order: the last player searches a row of 3
  const d = g.decision()!;
  assert.deepEqual(
    g.players.map((p) => p.leader),
    offers.map((o) => o.leaders[1]),
  );
  assert.deepEqual(
    g.trove!.artifacts.map((a) => a.id),
    offers.map((o) => o.artifact),
  );
  assert.equal(d.seat, 2);
  assert.equal(d.options.length, 4);
  assert.equal(g.trove!.stack.length, 2);
  g.apply({ kind: "gather" });
  assert.equal(g.lore.length, 2);
  const [first] = g.trove!.stack;
  g.decision();
  g.apply({ kind: "slip", card: first });
  assert.deepEqual(g.players[2].hand, [first]);
  assert.equal(g.decision()!.seat, 1);
  g.apply({ kind: "draft", card: g.lore[0] });
  // the last to search has 1 lore card, or the last action card
  assert.deepEqual(
    options(g).map((c) => c.kind),
    ["draft", "gather"],
  );
  g.apply(options(g)[0]);
  while (options(g).every((c) => !["lead", "pass"].includes(c.kind))) g.apply(options(g)[0]);
  assert.deepEqual(
    g.players.map((p) => p.hand.length),
    [6, 6, 7],
  );
  assert.ok(g.players[2].hand.includes(first));
  const all = [...g.discard, ...g.players.flatMap((p) => p.hand)];
  assert.equal(all.length, 20);
  assert.equal(new Set(all.map((c) => `${c.suit} ${c.number}`)).size, 20);
});

test("setup: more than 1 lore card each drafts the rest from the same row", () => {
  const g = new Game({ players: 3, rng: mulberry32(5), first: 0, leaders: true, artifacts: true, lores: 3 });
  assert.equal(g.lore.length, 9);
  let gathered = false;
  while (options(g).every((c) => !["lead", "pass"].includes(c.kind))) {
    const gather = options(g).find((c) => c.kind === "gather");
    g.apply(!gathered && gather ? gather : options(g)[0]);
    gathered ||= !!gather;
  }
  assert.deepEqual(g.players.map((p) => p.lore.length).toSorted(), g.players.some((p) => p.leader === "LEAD09") ? g.players.map((p) => p.lore.length).toSorted() : [2, 3, 3]);
  assert.equal(g.lore.length, 0);
});

test("a raid takes an artifact for 3 keys", () => {
  const g = start(artifact("KA02", 1));
  raid(g, 2);
  assert.ok(!options(g).some((c) => c.kind === "pilfer"));
  raid(g, 3);
  pick(g, { kind: "pilfer", artifact: "KA02" });
  assert.equal(g.artifact("KA02")!.seat, 0);
  assert.ok(!options(g).some((c) => c.kind === "take" || c.kind === "steal"));
});

test("Sworn Guardians don't guard an artifact, and Silver-Tongues can't steal one", () => {
  const g = start(artifact("KA02", 1));
  give(g, 1, "BC22");
  raid(g, 3);
  assert.ok(options(g).some((c) => c.kind === "pilfer"));
  const h = start(artifact("KA02", 1));
  h.stack = [{ t: "rob", seat: 0, what: "any", n: 1, optional: true }];
  assert.equal(h.options(h.stack[0]), null);
});

test("Jade Box: declaring must add a resource, which counts for ambitions and can't be spent or stolen", () => {
  const g = start(artifact("KA01", 1));
  g.supply.fuel = 0;
  declare(g, 1, "keeper");
  assert.deepEqual(
    options(g).map((c) => c.kind === "use" && c.resource),
    ["material", "weapon", "relic", "psionic"],
  );
  pick(g, { kind: "use", card: "KA01", resource: "relic" });
  assert.equal(g.supply.relic, 4);
  assert.equal(g.count("keeper", 1), 1);
  prelude(g, 1);
  assert.ok(!options(g).some((c) => c.kind === "spend"));
  assert.ok(!g.stealable(1, "relic"));
  g.outrage(1, "relic", null);
  assert.equal(g.count("keeper", 1), 1);
});

test("Jade Box: a thief keeps one of its resources and scraps the rest", () => {
  const g = start(artifact("KA01", 1, { resources: ["relic", "relic", "fuel"] }));
  raid(g, 3);
  pick(g, { kind: "pilfer" });
  assert.deepEqual(options(g), [
    { kind: "keep", resource: "relic" },
    { kind: "keep", resource: "fuel" },
  ]);
  pick(g, { resource: "relic" });
  assert.deepEqual(g.artifact("KA01")!.resources, ["relic"]);
  assert.deepEqual([g.supply.relic, g.supply.fuel], [5, 5]);
  assert.equal(g.count("keeper", 0), 1);
});

test("Hegemon's Scepter: clears all Outrage, then influences up to the chapter's number, on any cards", () => {
  const g = start(artifact("KA02", 1));
  g.chapter = 3;
  g.players[1].outrage = ["fuel", "relic"];
  g.players[1].agents = 8;
  declare(g, 1, "tycoon");
  pick(g, { kind: "use", card: "KA02" });
  assert.deepEqual([g.players[1].outrage, g.players[1].agents], [[], 10]);
  pick(g, { kind: "influence", card: 0 });
  pick(g, { kind: "influence", card: 0 });
  pick(g, { kind: "influence", card: 2 });
  g.decision();
  assert.deepEqual(
    g.court.map((c) => c.agents[1]),
    [2, 0, 1, 0],
  );
  assert.equal(g.artifact("KA02"), undefined);
});

test("Void Key: damages every ship, destroying damaged ones, whichever way its player seizes", () => {
  const g = start(artifact("KA03", 1));
  const at = s("2.2");
  g.fresh[at] = [1, 2, 0];
  g.damaged[at] = [2, 1, 1];
  g.players[1].ships = 11;
  g.stack = [{ t: "endRound" }, { t: "initiative", seat: 1 }];
  pick(g, { kind: "initiative" });
  pick(g, { kind: "use", card: "KA03" });
  assert.deepEqual(
    [g.fresh[at], g.damaged[at]],
    [
      [0, 0, 0],
      [1, 2, 0],
    ],
  );
  assert.deepEqual(
    g.players[1].trophies.map((t) => t[SHIP]),
    [2, 0, 1],
  );
  assert.equal(g.players[1].ships, 12);
  assert.deepEqual(g.damaged[s("6.0")], [1, 1, 1]);
});

test("Void Key: declaring doesn't trigger it, nor does a seize by someone else", () => {
  const g = start(artifact("KA03", 1));
  declare(g, 1, "tycoon");
  assert.equal(uses(g, "KA03").length, 0);
  g.stack = [{ t: "endRound" }];
  g.seizes(2);
  assert.equal(uses(g, "KA03").length, 0);
});

test("The Monolith: declaring must tuck the Court deck's bottom Guild card, or scrap it for the tucked ones", () => {
  const g = start(artifact("KA04", 1));
  g.courtDeck = [court("BC21"), court("BC01"), court("BC26")];
  declare(g, 1, "keeper");
  assert.deepEqual(options(g), [
    { kind: "use", card: "KA04" },
    { kind: "use", card: "KA04", scrap: true },
  ]);
  g.apply(options(g)[0]);
  assert.deepEqual(
    g.artifact("KA04")!.tucked.map((c) => c.id),
    ["BC01"],
  );
  // its suit counts, and its ability does nothing
  assert.equal(g.count("tycoon", 1), 1);
  assert.ok(!g.has(1, "BC01"));
  declare(g, 1, "keeper");
  g.apply(options(g)[1]);
  assert.deepEqual(ids(g.players[1]), ["BC01"]);
  assert.equal(g.artifact("KA04"), undefined);
});

test("The Monolith: with no Guild card in the Court deck, declaring scraps it", () => {
  const g = start(artifact("KA04", 1, { tucked: [court("BC01")] }));
  g.courtDeck = [court("BC26")];
  declare(g, 1, "keeper");
  g.decision();
  assert.deepEqual(ids(g.players[1]), ["BC01"]);
});

test("The Monolith: a thief scraps a random tucked card, and a raid can't take one on its own", () => {
  const g = start(artifact("KA04", 1, { tucked: [court("BC01"), court("BC21")] }));
  raid(g, 3);
  assert.ok(!options(g).some((c) => c.kind === "take"));
  pick(g, { kind: "pilfer" });
  g.decision();
  assert.equal(g.artifact("KA04")!.tucked.length, 1);
  assert.equal(g.artifact("KA04")!.seat, 0);
});

for (const [id, r, a] of [
  ["KA05", "relic", "keeper"],
  ["KA06", "psionic", "empath"],
] as const) {
  test(`${id}: a Rival who declares ${a} uses the lowest marker, and its player the highest`, () => {
    const g = start(artifact(id, 1));
    declare(g, 0, a);
    assert.deepEqual(box(g, a), [2]);
    declare(g, 0, "tycoon");
    assert.deepEqual(box(g, "tycoon"), [5]);
    const h = start(artifact(id, 1));
    declare(h, 1, a);
    assert.deepEqual(box(h, a), [5]);
  });
  test(`${id}: gains and steals up to the chapter's number of ${r}, from any Rivals`, () => {
    const g = start(artifact(id, 1));
    g.chapter = 3;
    g.players[1].cities = 2;
    g.players[0].slots[0] = r;
    g.players[2].slots[0] = r;
    g.supply[r] = 3;
    declare(g, 1, "tycoon");
    pick(g, { kind: "use", card: id });
    pick(g, { kind: "steal", from: 0 });
    pick(g, { kind: "gain", resource: r });
    pick(g, { kind: "steal", from: 2 });
    g.decision();
    assert.equal(held(g.players[1], r), 3);
    assert.equal(g.supply[r], 2);
    assert.equal(g.artifact(id), undefined);
  });
}

test("Emperor's Crown: only its player can place the highest marker, or they may place the next", () => {
  const g = start(artifact("KA07", 1));
  declare(g, 0, "tycoon");
  assert.deepEqual(box(g, "tycoon"), [3]);
  declare(g, 1, "keeper");
  assert.deepEqual(options(g), [{ kind: "stop" }, { kind: "use", card: "KA07" }]);
  const h = g.clone();
  g.apply({ kind: "use", card: "KA07" });
  assert.deepEqual(box(g, "keeper"), [5]);
  h.apply({ kind: "stop" });
  assert.deepEqual(box(h, "keeper"), [2]);
  // only the Crown's is left, which a Rival can't place
  assert.ok(!h.placeable(0));
  assert.ok(h.placeable(1));
  // placed, it holds nothing: the next highest is Available
  assert.ok(g.placeable(0));
});

test("Emperor's Crown: after a flip it holds whichever marker is now the highest", () => {
  const g = start(artifact("KA07", 1));
  Object.assign(g.markers[1], { first: 6, second: 3, flipped: true });
  declare(g, 0, "tycoon");
  assert.deepEqual(box(g, "tycoon"), [5]);
});

test("Emperor's Crown, stolen: it's discarded, and the thief may declare any ambition with its marker", () => {
  const g = start(artifact("KA07", 1));
  raid(g, 3);
  pick(g, { kind: "pilfer" });
  assert.equal(options(g).length, 6);
  pick(g, { kind: "declare", ambition: "empath" });
  assert.deepEqual(box(g, "empath"), [5]);
  assert.equal(g.artifact("KA07"), undefined);
  // with its marker placed, nothing to declare with
  const h = start(artifact("KA07", 1));
  h.markers[0].box = "tyrant";
  raid(h, 3);
  pick(h, { kind: "pilfer" });
  assert.ok(!options(h).some((c) => c.kind === "declare"));
});

test("Emperor's Writ: undeclared ambitions score at the lowest marker's Power without city Power, and it's then discarded", () => {
  const g = start(artifact("KA08", 1));
  g.players[1].slots[0] = "relic";
  g.players[1].cities = 1;
  g.players[0].slots = ["relic", "relic", "psionic", null, null, null];
  g.players[2].captives[0] = 1;
  g.players[0].agents--;
  declare(g, 1, "keeper");
  pick(g, { kind: "use", card: "KA08" });
  assert.deepEqual(box(g, "keeper"), []);
  assert.ok(!g.markers.some((m) => m.first === 5 && g.canPlace(m, 0)));
  g.stack = [{ t: "endChapter" }];
  g.players[1].power = 0;
  Object.assign(g.markers[2], { first: 4, second: 2, flipped: true });
  // Keeper: 0 first, 1 second. Empath: 0. Tyrant: 2. Lowest is now 3 and 2.
  while (g.stack.length && !g.stack.some((t) => t.t === "lead")) if (g.decision()) break;
  assert.deepEqual(
    g.players.map((p) => p.power),
    [6, 2, 3],
  );
  // Tyrant was scored, so its Captives go home
  assert.equal(g.players[2].captives[0], 0);
  assert.equal(g.artifact("KA08"), undefined);
  assert.equal(g.markers.filter((m) => g.canPlace(m, 0)).length, 3);
});

test("Emperor's Writ, unused, stays past cleanup", () => {
  const g = start(artifact("KA08", 1), artifact("KA09", 2));
  g.stack = [{ t: "endChapter" }];
  g.decision();
  assert.deepEqual(
    g.trove!.artifacts.map((a) => a.id),
    ["KA08", "KA09"],
  );
});

test("Herald's Trumpet: declares any ambition, scores every declared one, and keeps their markers until cleanup", () => {
  const g = start(artifact("KA09", 1));
  g.markers[0].box = "tycoon";
  g.players[1].slots[0] = "fuel";
  g.players[1].cities = 1;
  g.players[0].slots[0] = "relic";
  prelude(g, 1);
  pick(g, { kind: "prelude", card: "KA09", ambition: "keeper" });
  g.decision();
  assert.deepEqual(
    g.players.map((p) => p.power),
    [3, 7, 0],
  );
  assert.ok(!g.live("tycoon") && !g.live("keeper"));
  assert.deepEqual(
    g.markers.map((m) => g.canPlace(m, 1)),
    [false, false, true],
  );
  assert.ok(!options(g).some((c) => c.kind === "prelude"));
  g.turn = null;
  g.stack = [{ t: "endChapter" }];
  g.decision();
  assert.equal(g.artifact("KA09"), undefined);
  assert.equal(g.markers.filter((m) => g.canPlace(m, 0)).length, 3);
  assert.deepEqual(
    g.players.map((p) => p.power),
    [3, 7, 0],
  );
});

test("Herald's Trumpet: its scoring is a scoring, so a Cartel and Lavish act after it, and Lavish not again for it at the chapter's end", () => {
  // judge 214: "Each Trumpet scoring is a scoring (6.2.1), so \"After scoring\" triggers right after it. The end-of-chapter scoring is a second scoring, so it triggers again."
  const g = start(artifact("KA09", 0));
  g.chapter = 2;
  g.markers[0].box = "tycoon";
  leads(g, 1, "LEAD03");
  give(g, 2, "KC32");
  g.players[0].slots = ["weapon", "weapon", null, null, null, null];
  g.players[1].slots = ["fuel", "fuel", "fuel", null, null, null];
  g.players[1].cities = 2;
  prelude(g, 0);
  pick(g, { kind: "prelude", card: "KA09", ambition: undefined });
  g.decision();
  // LEAD03: "After scoring, you must discard all of your Fuel if the Tycoon ambition was scored."
  // The Weapon Cartel: "After scoring, Rivals discard all Weapons."
  assert.deepEqual([held(g.players[1], "fuel"), held(g.players[0], "weapon"), g.markers[0].on], [0, 0, "KA09"]);
  g.players[1].slots = ["fuel", "fuel", null, null, null, null];
  g.players[0].slots = ["weapon", null, null, null, null, null];
  g.turn = null;
  g.stack = [{ t: "endChapter" }];
  g.decision();
  // "Lavish acts after each one only if Tycoon scored in that particular scoring." The Cartel's FAQ: "Do rivals discard even if Tycoon wasn't scored? Yes."
  assert.deepEqual([held(g.players[1], "fuel"), held(g.players[0], "weapon")], [2, 0]);
});

test("Herald's Trumpet: wins at once with the most Power in Chapter 4 or 5, a tie going to the earlier in turn order", () => {
  const play = (chapter: number, power: number[]) => {
    const g = start(artifact("KA09", 1));
    g.chapter = chapter;
    g.players.forEach((p, i) => (p.power = power[i]));
    g.markers[0].box = "tycoon";
    prelude(g, 1);
    pick(g, { kind: "prelude", card: "KA09", ambition: undefined });
    g.decision();
    return g.over && g.winner === 1;
  };
  assert.ok(play(4, [3, 4, 0]));
  assert.ok(play(5, [3, 4, 4]));
  assert.ok(!play(4, [4, 4, 0]));
  assert.ok(!play(3, [3, 4, 0]));
});

test("Ancient Prophecy: revealed when its ambition scores, it adds the chapter's number, even to 0", () => {
  // the user ruled on 2026-12-26 that 0 becomes 3: "act like you have +3 Captives"
  const g = start(artifact("KA10", 1, { secret: "tyrant" }));
  g.chapter = 3;
  g.markers[0].box = "tyrant";
  g.players[0].captives[2] = 2;
  g.players[2].agents -= 2;
  g.stack = [{ t: "endChapter" }];
  const d = g.decision()!;
  assert.equal(d.seat, 1);
  const h = g.clone();
  g.apply({ kind: "use", card: "KA10" });
  g.decision();
  assert.deepEqual(
    g.players.map((p) => p.power),
    [3, 5, 0],
  );
  assert.ok(g.artifact("KA10")!.shown && !g.artifact("KA10")!.adding);
  h.apply({ kind: "stop" });
  h.decision();
  assert.deepEqual(
    h.players.map((p) => p.power),
    [5, 0, 0],
  );
  assert.ok(!h.artifact("KA10")!.shown);
});

test("Ancient Prophecy: an undeclared ambition doesn't score, so nothing is asked", () => {
  const g = start(artifact("KA10", 1, { secret: "tyrant" }));
  g.markers[0].box = "keeper";
  g.stack = [{ t: "endChapter" }];
  assert.ok(!options(g).some((c) => c.kind === "use"));
});

test("Glass Diadem: returns the chapter's number of one Rival's Trophies and Captives to their owners", () => {
  const g = start(artifact("KA11", 1));
  g.chapter = 3;
  g.players[0].trophies[1][SHIP] = 2;
  g.players[1].ships -= 2;
  g.players[0].captives[2] = 2;
  g.players[2].agents -= 2;
  declare(g, 0, "warlord");
  assert.deepEqual(box(g, "warlord"), [2]);
  declare(g, 1, "tyrant");
  assert.deepEqual(box(g, "tyrant"), [5]);
  assert.deepEqual(uses(g, "KA11"), [{ kind: "use", card: "KA11", target: 0 }]);
  pick(g, { kind: "use", card: "KA11" });
  const ships = g.players[1].ships;
  pick(g, { kind: "repatriate", piece: SHIP });
  assert.ok(!options(g).some((c) => c.kind === "stop"));
  pick(g, { kind: "repatriate", piece: undefined });
  pick(g, { kind: "repatriate", piece: SHIP });
  assert.equal(g.players[1].ships, ships + 2);
  assert.equal(g.players[2].agents, 9);
  assert.equal(g.players[0].captives[2], 1);
  assert.equal(g.players[0].trophies[1][SHIP], 0);
});

test("Imperator: starports open resource slots and Power bonuses, and cities don't", () => {
  const g = start();
  leads(g, 1, "LEAD17");
  const p = g.players[1];
  p.cities = 1;
  assert.equal(g.open(p), 2);
  p.starports = 2;
  assert.equal(g.open(p), 6);
  p.starports = 1;
  assert.equal(g.bonus(p), 2);
  p.slots = ["fuel", "fuel", "relic", "weapon", "weapon", "psionic"];
  g.restore(1, 2, 3);
  assert.equal(g.open(p), 3);
  assert.equal(options(g)[0].kind, "discard");
});

test("Imperator: a starport that returns and covers a slot lets them rearrange their resources", () => {
  const g = start();
  leads(g, 1, "LEAD17");
  const p = g.players[1];
  p.starports = 3;
  p.slots = ["fuel", null, "relic", "psionic", null, null];
  g.stack = [{ t: "act", seat: 1 }];
  g.restore(1, 2);
  // "Starports leave and return to your board exactly like cities."
  // 9.2.1.1: "If a city returns to your player board and covers a resource slot, rearrange and discard resources"
  assert.equal(g.open(p), 3);
  const d = g.decision()!;
  assert.deepEqual([d.seat, d.options[0].kind], [1, "arrange"]);
});

test("Imperator: building a city taxes every Loyal city not taxed this turn, the new one included", () => {
  const g = start();
  leads(g, 1, "LEAD17");
  g.players[1].starports = 0;
  const [a, b, c] = [TYPE.indexOf("material"), TYPE.indexOf("fuel"), TYPE.indexOf("relic")];
  g.buildings[a][0] = city(1);
  g.buildings[b][0] = city(1);
  g.fresh[c][1] = 1;
  turn(g, 1, "construction", 2);
  g.turn!.taxed = [`${a}.0`];
  g.stack = [{ t: "act", seat: 1 }];
  pick(g, { kind: "build", system: c, piece: "city" });
  g.decision();
  while (options(g).some((x) => x.kind === "arrange")) g.apply(options(g)[0]);
  assert.deepEqual(g.players[1].slots.filter(Boolean).toSorted(), ["fuel", "relic"]);
  assert.equal(g.turn!.pips, 1);
});

test("Poet: a Pivot above the lead card's number has all its pips, and one below has 1", () => {
  for (const [number, mode, pips] of [
    [2, "pivot", 4],
    [6, "pivot", 1],
  ] as const) {
    const g = start();
    leads(g, 1, "LEAD18");
    follow(g, card("aggression", 5), [card("construction", number === 2 ? 6 : 2), card("mobilization", 3)], mode);
    pick(g, { kind: "seize", card: null });
    g.decision();
    assert.equal(g.turn!.pips, number === 2 ? card("construction", 6).pips : pips === 1 ? 1 : pips);
  }
  // a declared ambition makes the lead card 0
  const g = start();
  leads(g, 1, "LEAD18");
  assert.equal(g.pivots(g.players[1], card("construction", 2)), card("construction", 2).pips);
});

for (const [leader, name, mode, hand] of [
  ["LEAD18", "Poet", "copy", card("construction", 2)],
  ["LEAD21", "Brainbox", "pivot", card("construction", 2)],
  ["LEAD22", "Schemer", "surpass", card("aggression", 5)],
] as const)
  test(`${name}: a ${mode} discards a resource before the Prelude, or none without one`, () => {
    const g = start();
    leads(g, 1, leader);
    g.players[1].slots = ["fuel", "relic", null, null, null, null];
    follow(g, card("aggression", 3), [hand, card("mobilization", 3)], mode);
    assert.deepEqual(options(g), [
      { kind: "discard", resource: "fuel" },
      { kind: "discard", resource: "relic" },
    ]);
    pick(g, { resource: "fuel" });
    assert.equal(held(g.players[1]), 1);
    assert.equal(options(g)[0].kind, "seize");
    const h = start();
    leads(h, 1, leader);
    follow(h, card("aggression", 3), [hand, card("mobilization", 3)], mode);
    assert.equal(options(h)[0].kind, "seize");
  });

test("Scavenger: gains Material or Fuel after attacking if anyone took a hit", () => {
  const fight = (...faces: number[]) => {
    const g = start();
    leads(g, 0, "LEAD19");
    const at = s("1.1");
    g.fresh[at] = [2, 2, 0];
    turn(g, 0);
    g.stack = [{ t: "act", seat: 0 }];
    g.rng = dice(...faces);
    pick(g, { kind: "battle", system: at, defender: 1, assault: 0, skirmish: 1, raid: 0 });
    return options(g);
  };
  assert.deepEqual(fight(0), [
    { kind: "gain", resource: "material" },
    { kind: "gain", resource: "fuel" },
  ]);
  assert.ok(!fight(3).some((c) => c.kind === "gain"));
});

test("Scavenger: Construction pips can't repair, and Administration's and Material can", () => {
  const g = start();
  leads(g, 1, "LEAD19");
  g.damaged[s("1.1")][1] = 1;
  turn(g, 1, "construction", 2);
  g.stack = [{ t: "act", seat: 1 }];
  assert.ok(!options(g).some((c) => c.kind === "repair"));
  turn(g, 1, "administration", 2);
  assert.ok(options(g).some((c) => c.kind === "repair"));
  g.players[1].slots[0] = "material";
  prelude(g, 1, "construction");
  pick(g, { kind: "spend", as: "material" });
  pick(g, { kind: "repair" });
  assert.equal(g.fresh[s("1.1")][1], 1);
});

test("Scavenger: a Mandate that Pivots on a Construction lead repairs, since its pip is no Construction pip", () => {
  const g = blank(5);
  g.leaders = [];
  g.trove = { artifacts: [], offers: [], stack: [], peeks: [] };
  fleet(g);
  leads(g, 1, "LEAD19");
  g.damaged[s("1.1")][1] = 1;
  // the Mandate: "If Pivoting, you take actions like the lead card."
  follow(g, card("construction", 3), [MANDATE, card("aggression", 2)], "pivot");
  while (options(g).some((c) => c.kind === "seize")) pick(g, { kind: "seize", card: null });
  // Messy: "You cannot repair by spending Construction pips."
  pick(g, { kind: "repair" });
  assert.equal(g.fresh[s("1.1")][1], 1);
  // a Construction card that Pivots still can't
  const h = start();
  leads(h, 1, "LEAD19");
  h.damaged[s("1.1")][1] = 1;
  follow(h, card("aggression", 3), [card("construction", 2), card("aggression", 2)], "pivot");
  while (options(h).some((c) => c.kind === "seize")) pick(h, { kind: "seize", card: null });
  assert.ok(options(h).some((c) => c.kind === "build") && !options(h).some((c) => c.kind === "repair"));
});

test("Oracle: asks a Rival for a suit or number, gets a matching card of their choice, and gives any back", () => {
  const g = start();
  leads(g, 1, "LEAD20");
  const [a, b, c] = [card("aggression", 2), card("aggression", 5), card("mobilization", 3)];
  g.players[0].hand = [a, b, c];
  g.players[1].hand = [];
  declare(g, 1, "tycoon");
  assert.equal(options(g).length, 1 + 2 * 11);
  pick(g, { kind: "inquire", of: 0, suit: "aggression" });
  assert.equal(g.decision()!.seat, 0);
  assert.deepEqual(options(g), [
    { kind: "slip", card: a },
    { kind: "slip", card: b },
  ]);
  g.apply({ kind: "slip", card: b });
  g.decision();
  // declaring with the last card, the Oracle gives the same one back
  assert.deepEqual([g.players[0].hand.length, g.players[1].hand.length], [3, 0]);
  assert.ok(g.trove!.peeks.some((x) => x.by === 1 && x.of === 0 && x.cards[0] === b));
});

test("Oracle: its player orders Prescient among their other powers on a declaration", () => {
  // 22.1.2: "If multiple things happen at the same time but must be resolved in order, the player taking their turn chooses their order."
  for (const first of ["LEAD20", "KC17"]) {
    const g = start();
    g.vaults = true;
    leads(g, 1, "LEAD20");
    give(g, 1, "KC17");
    g.players[0].hand = [card("aggression", 2), card("aggression", 5)];
    g.players[1].hand = [card("mobilization", 3)];
    declare(g, 1, "tycoon");
    // KC17: "When you declare an ambition, you may gain 1 Psionic."
    assert.equal(uses(g, "KC17").length, 1);
    assert.ok(options(g).some((c) => c.kind === "inquire"));
    if (first === "KC17") {
      pick(g, { kind: "use", card: "KC17" });
      assert.equal(held(g.players[1], "psionic"), 1);
      assert.equal(uses(g, "KC17").length, 0);
      pick(g, { kind: "inquire", of: 0, suit: "aggression" });
      assert.equal(g.decision()!.seat, 0);
    } else {
      pick(g, { kind: "inquire", of: 0, suit: "aggression" });
      while (g.decision() && g.stack.at(-1)!.t !== "when") g.apply(options(g)[0]);
      assert.ok(!options(g).some((c) => c.kind === "inquire"));
      pick(g, { kind: "use", card: "KC17" });
      assert.equal(held(g.players[1], "psionic"), 1);
    }
  }
});

test("Oracle: with no such card, discards a resource and peeks at the hand", () => {
  const g = start();
  leads(g, 1, "LEAD20");
  g.players[0].hand = [card("mobilization", 3)];
  g.players[1].slots = ["fuel", "relic", null, null, null, null];
  declare(g, 1, "tycoon");
  pick(g, { kind: "inquire", of: 0, number: 5 });
  pick(g, { kind: "discard", resource: "fuel" });
  g.decision();
  assert.deepEqual(g.trove!.peeks, [{ by: 1, of: 0, cards: [card("mobilization", 3)] }]);
});

test("Brainbox: a Copy may take its action again, with other details, once", () => {
  const g = start();
  leads(g, 1, "LEAD21");
  g.buildings[TYPE.indexOf("material")][0] = city(1);
  g.buildings[TYPE.indexOf("fuel")][0] = city(1);
  follow(g, card("administration", 3), [card("aggression", 2), card("mobilization", 3)], "copy");
  pick(g, { kind: "seize", card: null });
  pick(g, { kind: "tax", system: TYPE.indexOf("material") });
  // the other city only (rule 7.1.2)
  assert.deepEqual(options(g), [{ kind: "stop" }, { kind: "tax", system: TYPE.indexOf("fuel"), slot: 0 }]);
  g.apply(options(g)[1]);
  assert.ok(options(g).every((c) => c.kind !== "tax"));
});

test("Brainbox: Hijack's gain and its steal are one action, so either repeats the other", () => {
  const g = start();
  g.vaults = true;
  leads(g, 1, "LEAD21");
  give(g, 1, "KC11");
  g.players[2].slots[0] = "weapon";
  follow(g, card("aggression", 3), [card("aggression", 2), card("mobilization", 4)], "copy");
  pick(g, { kind: "seize", card: null });
  // KC11: "Hijack (Battle): Gain or steal 1 Weapon."
  pick(g, { kind: "use", card: "KC11", target: undefined });
  while (options(g)[0]?.kind === "arrange") g.apply(options(g)[0]);
  // Efficient: "When you Copy, you may take a second action that is the same as the first."
  assert.deepEqual(options(g), [{ kind: "stop" }, { kind: "use", card: "KC11" }, { kind: "use", card: "KC11", target: 2, slot: 0 }]);
});

test("Brainbox: a card's action repeats as itself: Smuggle, then only Smuggle", () => {
  const g = start();
  g.vaults = true;
  leads(g, 1, "LEAD21");
  give(g, 1, "KC01");
  follow(g, card("mobilization", 3), [card("aggression", 2), card("mobilization", 4)], "copy");
  pick(g, { kind: "seize", card: null });
  pick(g, { kind: "use", card: "KC01" });
  assert.deepEqual(options(g), [{ kind: "stop" }, { kind: "use", card: "KC01" }]);
});

test("Schemer: after a Mandate lead, Crafty reveals any card but a Mandate", () => {
  const g = blank(5);
  g.leaders = [];
  g.trove = { artifacts: [], offers: [], stack: [], peeks: [] };
  fleet(g);
  leads(g, 1, "LEAD22");
  const high = card("aggression", 5);
  // the Mandate: "If you lead with this card, any card may Surpass it."
  follow(g, MANDATE, [card("mobilization", 2), high, MANDATE], "copy");
  // Crafty: "reveal a card from your hand that you could have played to Surpass"
  assert.deepEqual(
    options(g).filter((c) => c.kind === "seize" && c.reveal),
    [{ kind: "seize", card: high, reveal: true }],
  );
});

test("Schemer: on a Copy or Pivot, seizes by revealing a card that could have Surpassed, and keeps it", () => {
  const g = start();
  leads(g, 1, "LEAD22");
  const high = card("aggression", 6);
  follow(g, card("aggression", 4), [card("construction", 2), high, card("aggression", 2), card("mobilization", 6)], "pivot");
  assert.deepEqual(
    options(g).filter((c) => c.kind === "seize" && c.reveal),
    [{ kind: "seize", card: high, reveal: true }],
  );
  pick(g, { kind: "seize", reveal: true });
  assert.equal(g.seized, 1);
  assert.ok(g.players[1].hand.includes(high));
  assert.equal(g.played.length, 2);
  // not once someone has seized
  const h = start();
  leads(h, 1, "LEAD22");
  h.seized = 2;
  follow(h, card("aggression", 4), [card("construction", 2), high], "pivot");
  assert.ok(!options(h).some((c) => c.kind === "seize"));
});

test("the new leaders and artifacts have ids of their own", () => {
  assert.equal(ARTIFACTS.length, 11);
  assert.equal(new Set([...LEADERS, ...VAULTS_LEADERS].map((l) => l.id)).size, 22);
});

test("random games with artifacts keep every piece, resource and card, and a board hands them to another engine", () => {
  const seen = new Set<string>();
  for (let seed = 1; seed <= 120; seed++) {
    const players = 2 + (seed % 4);
    const rng = mulberry32(seed);
    const made = { players, leaders: true, artifacts: true, lores: 1 + (seed % 3), vaults: seed % 2 === 0, split: seed % 3 === 0 };
    const scrapped = Object.fromEntries(RESOURCES.map((r) => [r, 0]));
    const log = (l: string) => {
      if (l.endsWith("scrapped from KA01")) for (const r of l.split(/,? /)) if (r in scrapped) scrapped[r]++;
    };
    let g = new Game({ ...made, rng, log });
    const cards = g.cards().length;
    let first: number[] | undefined;
    for (let d = g.decision(), n = 0; d; d = g.decision(), n++) {
      const c = d.options[Math.floor(rng() * d.options.length)];
      if ("card" in c && typeof c.card === "string") seen.add(c.card);
      seen.add(c.kind);
      if (n % 61 === 0) {
        const h = load(new Game({ ...made, rng: mulberry32(1), log }), save(g));
        h.rng = rng;
        g = h;
        assert.deepEqual(g.decision(), d);
      }
      g.apply(c);
      if (n % 7 || !g.round || g.stack.some((t) => ["heir", "reveal", "archives", "gathering", "draft", "setup", "learned", "prophesy"].includes(t.t))) continue;
      const pieces = g.players.flatMap((p) => {
        const trophies = (k: number) => g.players.reduce((x, q) => x + q.trophies[p.seat][k], 0);
        const map = (kind: string) => g.buildings.flat().filter((b) => b?.owner === p.seat && b.kind === kind).length;
        return [
          p.ships + g.fresh.reduce((x, f, i) => x + f[p.seat] + g.damaged[i][p.seat], 0) + trophies(0),
          p.cities + map("city") + trophies(1),
          p.starports + map("starport") + trophies(2),
          p.agents + trophies(AGENT) + g.players.reduce((x, q) => x + q.captives[p.seat], 0) + g.court.reduce((x, y) => x + y.agents[p.seat], 0) + p.outrage.length - p.owed,
        ];
      });
      first ??= pieces;
      assert.deepEqual(pieces, first, `seed ${seed}, ${JSON.stringify(c)}`);
      if (!g.neutral)
        for (const r of RESOURCES) {
          const box = g.artifact("KA01")?.resources.filter((x) => x === r).length ?? 0;
          const loose = (g.turn?.spent.filter((x) => x === r).length ?? 0) + (g.mythic?.filter((x) => x === r).length ?? 0);
          assert.equal(g.supply[r] + box + loose + scrapped[r] + g.players.reduce((x, p) => x + held(p, r) + g.crated(p.seat, r), 0), 5, `seed ${seed}, ${r}`);
        }
      const hands = [...g.discard, ...g.faceup, ...g.played.map((x) => x.card), ...g.players.flatMap((p) => p.hand)].filter((x) => !x.mandate);
      assert.equal(hands.length, cards, `seed ${seed}, action cards after ${JSON.stringify(c)}`);
      const placed = g.markers.filter((m) => m.box || m.on).length;
      assert.ok(placed <= 3);
    }
    assert.ok(g.over);
  }
  for (const id of [...ARTIFACTS.map((a) => a.id), "pilfer", "repatriate", "inquire", "slip", "gather"]) assert.ok(seen.has(id), `no game used ${id}`);
});

test("KA01: the Shaper's Mythic can't place Jade Box's resources, or take one from the supply for them", () => {
  // "These resources cannot be removed."
  const g = start(artifact("KA01", 0, { resources: ["relic"] }));
  g.players[0].slots = ["fuel", null, null, null, null, null];
  g.stack.push({ t: "mythic", seat: 0, system: 1 });
  assert.deepEqual(g.decision()!.options, [{ kind: "stop" }, { kind: "mythic", resource: "fuel" }]);
});

test("playing on from a clone leaves the game it came from alone", () => {
  for (let seed = 1; seed <= 30; seed++) {
    const rng = mulberry32(seed);
    const g = new Game({ players: 2 + (seed % 4), rng, leaders: true, artifacts: true, vaults: seed % 2 === 0, lores: 1 + (seed % 3) });
    for (let d = g.decision(), n = 0; d; d = g.decision(), n++) {
      if (n < 20 || n % 25 === 0) {
        const before = save(g);
        const c = g.clone();
        c.rng = mulberry32(n);
        for (let e = c.decision(), k = 0; e && k < 150; e = c.decision(), k++) c.apply(e.options[Math.floor(c.rng() * e.options.length)]);
        assert.equal(save(g), before, `seed ${seed}, decision ${n}`);
      }
      g.apply(d.options[Math.floor(rng() * d.options.length)]);
    }
  }
});
