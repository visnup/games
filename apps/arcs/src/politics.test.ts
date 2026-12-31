import assert from "node:assert/strict";
import { test } from "node:test";
import { load, save } from "./board.ts";
import { COURT } from "./court.ts";
import { type Choice, AGENT, CRATES, Game, mulberry32 } from "./game.ts";
import { RESOURCES, TYPE } from "./map.ts";
import { POLITICS } from "./politics.ts";
import { blank, city, court, fleet, give, has, held, ids, prelude, s, turn } from "./test.ts";
import { VAULTS_COURT } from "./vaults.ts";

// Each card's expected values come from its ruling (RULINGS.md, "Reach Politics").

/** An empty 3-player position under Politics card `politics`. `row` is the Court, and `deck` the top of its deck. */
function start(politics: string, row: [id: string, ...agents: number[]][], ...deck: string[]) {
  const g = blank();
  g.vaults = true;
  g.politics = politics;
  g.court = row.map(([id, ...agents]) => ({ card: court(id), agents }));
  const used = [...row.map(([id]) => id), ...deck];
  g.courtDeck = [...deck.map(court), ...COURT.filter((c) => c.kind === "guild" && !used.includes(c.id))];
  if (politics === "pragmatic") g.shown = g.courtDeck[0].id;
  g.players.forEach((p, seat) => (p.agents -= row.reduce((x, [, ...agents]) => x + agents[seat], 0)));
  fleet(g);
  return g;
}
const row = (g: Game) => g.court.map((x) => x.card.id);
const options = (g: Game) => g.decision()!.options;
/** Starts `seat`'s turn, past the Prelude, waiting on its action. */
function acts(g: Game, seat: number, suit: Parameters<typeof turn>[2] = "aggression") {
  turn(g, seat, suit);
  g.stack = [{ t: "act", seat }];
}
function pick(g: Game, c: Choice) {
  assert.ok(has(options(g), c), `no ${JSON.stringify(c)}`);
  g.apply(c);
}

for (const vaults of [false, true])
  for (const { id, adds } of POLITICS)
    test(`${id}: setup scraps cards from the ${vaults ? "new" : "original"} Court deck and shuffles in the other's`, () => {
      const g = new Game({ players: 3, rng: mulberry32(3), politics: id, vaults });
      const n = adds === "vox" ? 6 : 5;
      const [base, other] = vaults ? [VAULTS_COURT, COURT] : [COURT, VAULTS_COURT];
      const cards = [...g.court.map((x) => x.card), ...g.courtDeck];
      assert.deepEqual([cards.length, g.dropouts!.length, g.court.length], [31, n, id === "chaotic" ? 3 : 4]);
      assert.deepEqual(new Set(cards.filter((c) => other.includes(c))), new Set(other.filter((c) => (adds === "vox" ? c.kind === "vox" : c.suit === adds))));
      assert.ok(g.dropouts!.every((c) => base.includes(c) && !cards.includes(c)));
      const h = load(new Game({ players: 3, rng: mulberry32(4), politics: id, vaults }), save(g));
      assert.equal(save(h), save(g));
    });

test("a random Politics card is one of the six, and an unknown one is an error", () => {
  const drawn = Array.from({ length: 60 }, (_, i) => new Game({ players: 3, rng: mulberry32(i), politics: "random" }).politics!);
  assert.deepEqual(new Set(drawn), new Set(POLITICS.map((x) => x.id)));
  assert.throws(() => new Game({ players: 3, rng: mulberry32(1), politics: "polite" }));
});

test("Bloody Politics: each player scraps 4 agents", () => {
  const [g, base] = [{ politics: "bloody" }, {}].map((x) => new Game({ players: 3, rng: mulberry32(3), ...x }));
  assert.deepEqual(
    g.players.map((p) => p.agents),
    base.players.map((p) => p.agents - 4),
  );
});

test("Bloody Politics split capture: a secure may take some agents as Trophies and the rest as Captives", () => {
  const g = start("bloody", [["BC02", 4, 3, 0]]);
  acts(g, 0);
  pick(g, { kind: "secure", card: 0 });
  assert.equal(options(g).length, 4);
  pick(g, { kind: "trophies", owner: 1, count: 2 });
  g.decision();
  const [a] = g.players;
  assert.deepEqual([a.trophies[1][AGENT], a.captives[1], a.agents, ids(a)], [2, 1, 10, ["BC02"]]);
});

test("Bloody Politics split capture: a tax's agent may be a Trophy, and a Ransack asks nothing", () => {
  const g = start("bloody", [["BC02", 0, 3, 0]]);
  const at = TYPE.indexOf("fuel");
  g.buildings[at][0] = city(1);
  g.fresh[at][0] = 1;
  acts(g, 0, "administration");
  pick(
    g,
    options(g).find((c) => c.kind === "tax" && c.system === at)!,
  );
  pick(g, { kind: "trophies", owner: 1, count: 1 });
  assert.deepEqual([g.players[0].trophies[1][AGENT], g.players[0].captives[1]], [1, 0]);

  g.stack = [{ t: "ransack", seat: 0, victim: 1 }];
  assert.equal(g.decision(), null);
  assert.deepEqual([g.players[0].trophies[1][AGENT], g.players[0].captives[1], ids(g.players[0])], [4, 0, ["BC02"]]);
});

test("Chaotic Politics, bury after secure: the other cards go under the deck and their agents stay", () => {
  // Song of Freedom, with no city to free, shuffles itself into the deck
  const vox = COURT.find((c) => c.name === "Song of Freedom")!.id;
  const g = start(
    "chaotic",
    [
      [vox, 1, 0, 0],
      ["BC01", 0, 1, 0],
      ["BC05", 0, 0, 0],
    ],
    "BC08",
  );
  acts(g, 0);
  g.apply({ kind: "secure", card: 0 });
  g.decision();
  assert.equal(g.court.length, 3);
  assert.deepEqual(
    g.court.map((x) => x.agents),
    [
      [0, 0, 0],
      [0, 1, 0],
      [0, 0, 0],
    ],
  );
  const buried = g.courtDeck.slice(-3).map((c) => c.id);
  assert.deepEqual(buried.slice(1), ["BC01", "BC05"]);
  assert.ok(!row(g).includes(buried[0]));
});

test("Chaotic Politics: securing a Guild card buries nothing", () => {
  const g = start(
    "chaotic",
    [
      ["BC02", 1, 0, 0],
      ["BC01", 0, 1, 0],
      ["BC05", 0, 0, 0],
    ],
    "BC08",
  );
  acts(g, 0);
  g.apply({ kind: "secure", card: 0 });
  g.decision();
  assert.deepEqual(row(g), ["BC08", "BC01", "BC05"]);
});

test("Chaotic Politics When Revealed: a card the bury draws is revealed", () => {
  const vox = COURT.find((c) => c.name === "Song of Freedom")!.id;
  const g = start("chaotic", [
    [vox, 1, 0, 0],
    ["BC01", 0, 0, 0],
    ["BC05", 0, 0, 0],
  ]);
  g.buildings[s("4.1")][0] = city(0);
  acts(g, 0);
  g.stack.push({ t: "upheaval" });
  g.court[0].card = court("BC08");
  g.courtDeck = [court("KC28"), court("BC09"), court("BC10")];
  g.decision();
  assert.equal(g.buildings[s("4.1")][0]!.damaged, true);
  assert.deepEqual([g.players[0].trophies.flat().some(Boolean), g.players[0].outrage], [false, []]);
});

test("Chaotic Politics: cleanup shuffles Court cards with no agents into the deck and refills the Court", () => {
  const g = start("chaotic", [
    ["BC02", 0, 0, 0],
    ["BC01", 0, 1, 0],
    ["BC05", 0, 0, 0],
  ]);
  const size = g.courtDeck.length;
  g.wrap();
  assert.deepEqual([g.court.length, g.court[0].card.id, g.court[0].agents, g.courtDeck.length], [3, "BC01", [0, 1, 0], size]);
});

test("Chaotic Politics: cleanup refills a short Court to its size, one fewer than the game's, as far as the deck goes", () => {
  const short = (...deck: string[]) => {
    const g = start("chaotic", [
      ["BC02", 0, 0, 0],
      ["BC01", 0, 1, 0],
    ]);
    g.courtDeck = deck.map(court);
    g.wrap();
    return g;
  };
  // "This game, the Court has one fewer card."
  // "In cleanup, place all Court cards with no agents back in the Court deck, shuffle the Court deck, and refill the Court."
  // judge 220: "\"Refill the Court\" is addressed to the Court as a whole, not to each removed slot, so it fills to the Court's size."
  const g = short("BC05", "BC09", "BC10");
  assert.deepEqual([g.court.length, g.court[0].card.id, g.court[0].agents, g.courtDeck.length], [3, "BC01", [0, 1, 0], 2]);
  // the deck holds only the card that went back
  assert.equal(short().court.length, 2);
});

test("Conniving Politics Shift, adjacency: from a card to the one beside it, with every Loyal agent", () => {
  const g = start("conniving", [
    ["BC01", 2, 1, 0],
    ["BC02", 1, 0, 0],
    ["BC05", 0, 0, 0],
    ["BC09", 1, 0, 0],
  ]);
  acts(g, 0, "mobilization");
  const shifts = options(g).filter((c) => c.kind === "shift");
  assert.deepEqual(
    shifts.map((c) => [c.from, c.to]),
    [
      [0, 1],
      [1, 0],
      [1, 2],
      [3, 2],
    ],
  );
  pick(g, { kind: "shift", from: 0, to: 1 });
  assert.deepEqual([g.court[0].agents, g.court[1].agents, g.players[0].agents, g.turn!.pips], [[0, 1, 0], [3, 0, 0], 6, 2]);
});

test("Conniving Politics Shift, cost: Fuel pays for it, and other actions don't", () => {
  const g = start("conniving", [
    ["BC01", 2, 0, 0],
    ["BC02", 0, 0, 0],
  ]);
  g.players[0].slots[0] = "fuel";
  prelude(g, 0, "construction");
  assert.ok(!options(g).some((c) => c.kind === "shift"));
  pick(g, { kind: "spend", slot: 0, as: "fuel" });
  pick(g, { kind: "shift", from: 0, to: 1 });
  assert.deepEqual([g.court[1].agents[0], g.turn!.pips], [2, 3]);
});

const cordial = (slots: (typeof RESOURCES)[number][] = ["fuel"]) => {
  const g = start("cordial", [["BC09", 3, 2, 1]], "BC02");
  slots.forEach((r, i) => (g.players[1].slots[i] = r));
  acts(g, 0);
  return g;
};
test("Cordial Politics matching resource: a Guild card isn't one", () => {
  const g = cordial([]);
  give(g, 1, "BC10");
  g.apply({ kind: "secure", card: 0 });
  g.decision();
  assert.deepEqual(g.players[0].captives, [0, 2, 1]);
});

test("Cordial Politics: a Rival gives the resource and keeps its agents on the card that refills", () => {
  const g = cordial();
  g.apply({ kind: "secure", card: 0 });
  assert.equal(g.decision()!.seat, 1);
  pick(g, { kind: "bribe", slot: 0 });
  g.decision();
  assert.deepEqual([row(g)[0], g.court[0].agents, g.players[0].captives, held(g.players[0], "fuel"), held(g.players[1])], ["BC02", [0, 2, 0], [0, 0, 1], 1, 0]);
});

test("Cordial Politics: a Rival may give a matching Material or Fuel from their Captives under Evergreen Vaults", () => {
  const g = cordial([]);
  g.trove = { artifacts: [], offers: [], stack: [], peeks: [], crates: [[], ["fuel", "material"], []] };
  g.apply({ kind: "secure", card: 0 });
  // "that Rival may give you a matching resource to prevent you from taking their agents as Captives"
  // Evergreen Vaults: "Material and Fuel in Captives cannot be spent and are not discarded when provoking Outrage."
  assert.equal(g.decision()!.seat, 1);
  assert.deepEqual(options(g), [{ kind: "stop" }, { kind: "bribe", slot: CRATES }]);
  g.apply({ kind: "bribe", slot: CRATES });
  g.decision();
  // judge 219: "Once given, the resource is no longer a Captive. It goes to the securing player's resource slots"
  assert.deepEqual([g.court[0].agents, g.players[0].captives, held(g.players[0], "fuel"), g.trove.crates], [[0, 2, 0], [0, 0, 1], 1, [[], ["material"], []]]);
});

test("Cordial Politics: a Rival may decline, and the securer orders several", () => {
  const g = cordial();
  g.players[2].slots[0] = "fuel";
  g.apply({ kind: "secure", card: 0 });
  assert.equal(g.decision()!.seat, 0);
  pick(g, { kind: "hear", of: 2 });
  assert.equal(g.decision()!.seat, 2);
  pick(g, { kind: "stop" });
  assert.equal(g.decision()!.seat, 1);
  pick(g, { kind: "bribe", slot: 0 });
  g.decision();
  assert.deepEqual(
    [g.court[0].agents, g.players[0].captives],
    [
      [0, 2, 0],
      [0, 0, 1],
    ],
  );
});

test("Cordial Politics full slots: the securer discards one, and the agents stay", () => {
  const g = cordial();
  g.players[0].slots = ["material", "weapon", null, null, null, null];
  g.apply({ kind: "secure", card: 0 });
  pick(g, { kind: "bribe", slot: 0 });
  assert.equal(g.decision()!.seat, 0);
  while (g.stack.some((t) => t.t === "overflow" || t.t === "refill")) g.apply(options(g)[0]);
  assert.deepEqual([held(g.players[0]), g.court[0].agents], [2, [0, 2, 0]]);
});

test("Corrupt Politics secure: needs the most Loyal agents on the card", () => {
  const psionic = COURT.filter((c) => c.suit === "psionic").map((c) => c.id);
  const g = start("corrupt", [
    [psionic[0], 0, 2, 0],
    [psionic[1], 0, 0, 0],
  ]);
  g.players[0].slots[0] = "psionic";
  prelude(g, 0);
  const paid = () => options(g).filter((c) => c.kind === "spend" && c.card !== undefined);
  assert.deepEqual(paid(), []);
  g.court[1].agents[0] = 1;
  g.players[0].outrage = ["psionic"];
  assert.deepEqual(paid(), [{ kind: "spend", slot: 0, as: "psionic", card: 1 }]);
});

test("Corrupt Politics Prelude secure: an Outraged Relic secures a Relic card, whose Prelude waits", () => {
  const g = start("corrupt", [
    ["BC23", 2, 1, 0],
    ["BC02", 1, 0, 0],
  ]);
  Object.assign(g.players[0], { outrage: ["relic"] });
  g.players[0].slots[0] = "relic";
  prelude(g, 0);
  assert.deepEqual(
    options(g).filter((c) => c.kind === "spend"),
    // FAQ on 9.1: "Can I spend resources in my Prelude without effect? Yes"
    [
      { kind: "spend", slot: 0, as: "relic", card: 0 },
      { kind: "spend", slot: 0, as: "relic", empty: true },
    ],
  );
  pick(g, { kind: "spend", slot: 0, as: "relic", card: 0 });
  const next = options(g);
  assert.deepEqual([ids(g.players[0]), g.players[0].captives, g.players[0].outrage, g.court.length, g.turn!.pips], [["BC23"], [0, 1, 0], ["relic"], 2, 3]);
  assert.ok(!next.some((c) => c.kind === "prelude" && c.card === "BC23"));
});

test("Corrupt Politics: a resource of each type is gone, and a player short of one may gain any other", () => {
  let short = 0;
  for (let seed = 0; seed < 400; seed++) {
    const g = new Game({ players: 4, rng: mulberry32(seed), politics: "corrupt", leaders: true });
    for (let d = g.decision()!; g.stack.some((t) => t.t === "setup"); d = g.decision()!) g.apply(d.options[0]);
    const gains = g.stack.filter((t) => t.t === "gain").length;
    for (const r of RESOURCES) assert.equal(g.supply[r] + g.players.reduce((x, p) => x + held(p, r), 0), 4);
    if (g.stack.at(-1)!.t !== "gain") continue;
    short += gains;
    assert.deepEqual(
      options(g).flatMap((c) => (c.kind === "gain" ? [c.resource] : [])),
      RESOURCES.filter((r) => g.supply[r]),
    );
  }
  assert.ok(short > 0);
});

const pragmatic = () =>
  start(
    "pragmatic",
    [
      ["BC01", 2, 1, 0],
      ["BC20", 0, 0, 0],
      ["BC05", 0, 0, 1],
    ],
    "BC08",
    "BC09",
  );
test("Pragmatic Politics secure instead: a Court card with no agents, leaving Rivals on the first", () => {
  const g = pragmatic();
  acts(g, 0);
  assert.deepEqual(
    options(g).flatMap((c) => (c.kind === "secure" ? [c.instead] : [])),
    [undefined, -1, 1],
  );
  pick(g, { kind: "secure", card: 0, instead: 1 });
  g.decision();
  const [p] = g.players;
  assert.deepEqual([ids(p), p.agents, p.captives, row(g), g.court[0].agents], [["BC20"], 10, [0, 0, 0], ["BC01", "BC08", "BC05"], [0, 1, 0]]);
  assert.equal(g.shown, "BC09");
});

test("Pragmatic Politics secure instead: the top card of the deck, with no space to refill", () => {
  const g = pragmatic();
  acts(g, 0);
  pick(g, { kind: "secure", card: 0, instead: -1 });
  g.decision();
  assert.deepEqual([ids(g.players[0]), row(g), g.court[0].agents, g.shown], [["BC08"], ["BC01", "BC20", "BC05"], [0, 1, 0], "BC09"]);
});

test("Pragmatic Politics, secure replacement: a Ransack may take the other card", () => {
  const g = pragmatic();
  acts(g, 0);
  g.stack.push({ t: "ransack", seat: 0, victim: 1 });
  pick(g, { kind: "ransack", card: 0, instead: 1 });
  g.decision();
  assert.deepEqual([ids(g.players[0]), g.court[0].agents, g.players[0].trophies[1][AGENT], g.players[0].captives[1]], [["BC20"], [0, 1, 0], 0, 0]);
});

test("Pragmatic Politics / Tax Riots: revealed once on top of the deck, and in the Court only from the refill", () => {
  const g = start(
    "pragmatic",
    [
      ["BC01", 1, 0, 0],
      ["BC02", 1, 0, 0],
    ],
    "BC08",
    "KC28",
    "BC09",
  );
  const at = s("4.1");
  g.buildings[at][0] = city(1);
  acts(g, 0);
  g.apply({ kind: "secure", card: 0 });
  g.decision();
  assert.deepEqual([g.shown, g.buildings[at][0]!.damaged, g.court.some((c) => c.card.id === "KC28")], ["KC28", true, false]);
  g.apply({ kind: "secure", card: 1 });
  g.decision();
  assert.deepEqual([g.buildings[at][0], g.court.some((c) => c.card.id === "KC28")], [city(1, true), true]);
});
