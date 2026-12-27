import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { test } from "node:test";

process.env.KIT = "1";
process.env.HALLS = "1";
const { Campaign } = await import("./campaign.ts");
const { VAULTS_COURT } = await import("./vaults.ts");
const { CAMPAIGN_CARDS } = await import("./fates.ts");
const { NEW_FATES } = await import("./halls.ts");
const { AGENT, mulberry32 } = await import("./game.ts");

const { DICE } = await import("./game.ts");
const HIT = DICE.skirmish.findIndex((f) => f.hit);
const MISS = DICE.skirmish.findIndex((f) => !f.hit);

type Kind<K> = Extract<import("./game.ts").Choice, { kind: K }>;

function start(fate: string, era: 2 | 3, seat = 0) {
  const g = new Campaign({ players: 3, rng: mulberry32(7), first: 0, fates: ["F2", "F3", "F6"] });
  for (let d = g.decision()!; g.stack.at(-1)!.t !== "lead"; d = g.decision()!) g.apply(d.options[0]);
  g.era = era;
  g.fate[seat] = fate;
  if (era === 2) g.secondSetup(seat);
  else g.thirdSetup(seat);
  return g;
}
type G = ReturnType<typeof start>;

const rigged = (g: G, ...faces: number[]) => (g.die = () => faces.shift()!);
/** Gives `seat` an Aggression turn of `pips`. */
function turn(g: G, seat: number, pips = 2) {
  g.stack = [{ t: "turn", seat, card: { suit: "aggression", number: 2, pips }, suit: "aggression", pips, mode: "surpass" }];
  g.played = [{ seat: 0, card: { suit: "aggression", number: 2, pips }, up: true }];
  g.decision();
}
const kinds = (g: G) => g.decision()!.options.map((c) => c.kind);
const pick = <K extends string>(g: G, kind: K, test: (c: Kind<K>) => boolean = () => true) => {
  const c = g.decision()!.options.find((c) => c.kind === kind && test(c as Kind<K>));
  assert.ok(c, `no ${kind} in ${[...new Set(kinds(g))]}`);
  g.apply(c);
};
const card = (id: string) => VAULTS_COURT.find((c) => c.id === id) ?? CAMPAIGN_CARDS.get(id)!;

test("the new Fates: a table that asks for them is dealt them first, and no other table meets them", () => {
  const act = (halls: boolean) => {
    const g = new Campaign({ players: 3, rng: mulberry32(3), first: 0, halls });
    g.stack = [];
    g.objective.fill(1);
    g.fate = ["F1", "F2", "F3"];
    g.intermission();
    return g.offered.flat();
  };
  const news = NEW_FATES.filter((f) => f.act === 2).map((f) => f.id);
  assert.deepEqual(act(true).slice(0, news.length).toSorted(), news.toSorted());
  assert.ok(!act(false).some((f) => news.includes(f)));
});

test("BO03 Clashes: each hit takes a Rival agent the Clasher picks, and each Rival's hit takes one of the Clasher's", () => {
  const g = start("F28", 2);
  g.court[1].agents = [2, 3, 1];
  const before = g.players.map((p) => p.trophies.map((t) => t[AGENT]));
  turn(g, 0);
  // the Boss rolls 3, seat 1 rolls 3, seat 2 rolls 1
  rigged(g, HIT, HIT, MISS, HIT, MISS, MISS, HIT);
  pick(g, "clash", (c) => (c as { card: number }).card === 1);
  assert.deepEqual([...new Set(kinds(g))], ["mug"]);
  pick(g, "mug", (c) => (c as { of: number }).of === 1);
  pick(g, "mug", (c) => (c as { of: number }).of === 2);
  g.decision();
  assert.deepEqual(g.court[1].agents, [0, 2, 0]);
  assert.equal(g.players[0].trophies[1][AGENT], before[0][1] + 1);
  assert.equal(g.players[0].trophies[2][AGENT], before[0][2] + 1);
  assert.equal(g.players[1].trophies[0][AGENT], before[1][0] + 1);
  assert.equal(g.players[2].trophies[0][AGENT], before[2][0] + 1);
});

test("BO03 Clashes: any player may Clash with a Loyal agent on the card, the Council included, and a Regent takes Regent Trophies there", () => {
  const g = start("F28", 2);
  const council = g.court.findIndex((c) => c.card.kind === "council");
  for (const c of g.court) c.agents = [0, 0, 0];
  g.court[council].agents = [1, 2, 0];
  g.regent = [true, true, true];
  turn(g, 1);
  rigged(g, HIT, MISS, MISS, MISS);
  assert.deepEqual(
    g.decision()!.options.flatMap((c) => (c.kind === "clash" ? [c.card] : [])),
    [council],
  );
  pick(g, "clash");
  g.decision();
  assert.equal(g.players[1].trophies[0][AGENT], 1);
  assert.equal(g.players[1].captives[0], 0);
});

test("BO03 Clashes: a card with no Rival agents has nothing to Clash with", () => {
  const g = start("F28", 2);
  for (const c of g.court) c.agents = [0, 0, 0];
  g.court[1].agents = [2, 0, 0];
  turn(g, 0);
  assert.ok(!kinds(g).includes("clash"));
});

test("BO02 Mob Captain: only the securing Rival fights, and without the most agents they lose the pip and don't secure", () => {
  const g = start("F28", 2);
  g.court[1].agents = [2, 3, 1];
  const secured = g.court[1].card;
  turn(g, 1);
  pick(g, "secure", (c) => (c as { card: number }).card === 1);
  assert.equal(g.decision()!.seat, 0);
  // 3 dice each, and none for seat 2
  rigged(g, HIT, HIT, MISS, MISS, MISS, MISS);
  pick(g, "ambush");
  g.decision();
  assert.equal(g.court[1].card, secured);
  assert.deepEqual(g.court[1].agents, [2, 1, 1]);
  assert.equal(g.players[0].trophies[1][AGENT], 2);
  assert.equal(g.decision()!.seat, 1);
  assert.equal(g.turn!.pips, 1);
});

test("BO02 Mob Captain: a Rival who still has the most agents secures the card, and the Boss may decline", () => {
  for (const fight of [true, false]) {
    const g = start("F28", 2);
    g.court[1].agents = [1, 3, 0];
    const secured = g.court[1].card;
    turn(g, 1);
    pick(g, "secure", (c) => (c as { card: number }).card === 1);
    rigged(g, MISS, MISS, MISS, MISS, MISS);
    pick(g, fight ? "ambush" : "stop");
    g.decision();
    assert.ok(!g.court.some((c) => c.card === secured));
    assert.equal(g.players[1].captives[0], 1);
  }
});

test("BO01 the Boss's Act II objective counts agent Trophies for Warlord and Weapon icons for Tyrant, doubled for a win", () => {
  const g = start("F28", 2);
  assert.equal(g.objective[0], 20);
  const p = g.players[0];
  p.trophies[1][AGENT] = 2;
  p.guild = [card("BO02")];
  p.slots = p.slots.map((_, i) => (i < 2 ? "weapon" : null));
  p.extra = [];
  const place = (a: number) => [a, 0, 0];
  const before = g.players.map((q) => q.power);
  g.scored("warlord", place(2), before);
  assert.equal(g.objective[0], 18);
  g.scored("warlord", place(1), before);
  assert.equal(g.objective[0], 14);
  const icons = 2 + g.players[0].guild.filter((c) => c.suit === "weapon").length;
  g.scored("tyrant", place(2), before);
  assert.equal(g.objective[0], 14 - icons);
});

test("BO05 Violent Rhetoric: in the Court it lets any lead card declare Warlord or Tyrant, and its Crisis makes the initiative holder declare one", () => {
  const g = start("F28", 2);
  g.court[1] = { card: card("BO05"), agents: [0, 0, 0] };
  g.players[0].hand = [{ suit: "aggression", number: 2, pips: 3 }];
  g.stack = [{ t: "lead" }];
  assert.deepEqual(
    g
      .decision()!
      .options.flatMap((c) => (c.kind === "lead" && c.declare ? [c.declare] : []))
      .toSorted(),
    ["tycoon", "tyrant", "warlord"],
  );
  g.stack = [];
  g.crisis(card("BO05"));
  const d = g.decision()!;
  assert.equal(d.seat, g.initiative);
  assert.deepEqual(d.options.map((c) => (c.kind === "declare" ? c.ambition : c.kind)).toSorted(), ["tyrant", "warlord"]);
  // with every marker placed, nobody can declare
  for (const m of g.markers) m.box = "keeper";
  g.stack = [{ t: "chapter" }];
  g.crisis(card("BO05"));
  assert.equal(g.stack.length === 1 || g.options(g.stack.at(-1)!) === null, true);
});

test("BO05 Violent Rhetoric: securing it steals a Weapon card, takes one from the discard pile or searches the deck, and it goes back in the deck", () => {
  const g = start("F28", 2);
  const [stolen, dropped, buried] = [card("KC13"), card("KC14"), card("KC11")];
  g.players[1].guild = [stolen];
  g.courtDiscard = [dropped];
  g.courtDeck = [...g.courtDeck.filter((c) => c.suit !== "weapon"), buried];
  g.court[1] = { card: card("BO05"), agents: [1, 0, 0] };
  g.stack = [{ t: "chapter" }];
  g.take(0, 1, "captives");
  const d = g.decision()!;
  assert.deepEqual(d.options.map((c) => (c.kind === "take" ? stolen.id : c.kind === "fetch" ? c.card : c.kind)).toSorted(), [stolen.id, dropped.id, buried.id].toSorted());
  g.apply(d.options.find((c) => c.kind === "fetch" && c.card === buried.id)!);
  assert.ok(g.players[0].guild.includes(buried));
  assert.ok([...g.courtDeck, ...g.court.map((c) => c.card)].some((c) => c.id === "BO05"));
});

test("BO10 The Mighty Do What they Will: every player's Weapon icons count for Tyrant", () => {
  const g = start("F28", 3);
  for (const p of g.players) [p.slots, p.guild, p.extra] = [p.slots.map(() => null), [], []];
  g.players[0].captives = [0, 2, 0];
  g.players[1].captives = [1, 0, 0];
  g.players[1].slots[0] = "weapon";
  g.players[1].guild = [card("KC13")];
  assert.deepEqual(
    g.players.map((p) => g.count("tyrant", p)),
    [2, 3, 0],
  );
});

test("BO09 the Boss's grand ambitions: more agent Trophies and more Weapon icons than each Rival", () => {
  const g = start("F28", 2);
  g.era = 3;
  g.objective[0] = 0;
  for (const p of g.players) [p.slots, p.guild, p.extra] = [p.slots.map(() => null), [], []];
  g.players[0].trophies[1][AGENT] = 1;
  assert.deepEqual(g.grand(0), [true, false]);
  g.players[0].slots[0] = "weapon";
  assert.deepEqual(g.grand(0), [true, true]);
  g.players[2].trophies[0][AGENT] = 1;
  g.players[1].slots[0] = "weapon";
  assert.deepEqual(g.grand(0), [false, false]);
});

test("the Boss's Act II Resolution adds three Weapon cards, and Violent Rhetoric for a completed objective", () => {
  for (const done of [true, false]) {
    const g = start("F28", 2);
    g.objective[0] = done ? 0 : 3;
    g.courtDeck = [];
    g.conclude(0);
    assert.deepEqual(g.courtDeck.map((c) => c.id).toSorted(), [...(done ? ["BO05"] : []), "KC11", "KC13", "KC14"]);
  }
});

test("the new Fates: random campaigns play all three Acts, and every piece stays accounted for", () => {
  const r = spawnSync(process.execPath, ["--test", "--test-name-pattern", "^random campaigns", "src/campaign.test.ts"], {
    env: { ...process.env, KIT: "1", HALLS: "1", NODE_TEST_CONTEXT: undefined },
    encoding: "utf8",
  });
  assert.equal(r.status, 0, r.stdout);
  assert.match(r.stdout, /pass 1\b/);
});
