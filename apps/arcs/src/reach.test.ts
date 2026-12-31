import assert from "node:assert/strict";
import { test } from "node:test";
import { Campaign, TWISTED } from "./campaign.ts";
import { CAMPAIGN_COURT, COUNCIL, FATE_CARDS } from "./fates.ts";
import { describe, say } from "./describe.ts";
import { type Choice, face, type Game, mulberry32, RAID } from "./game.ts";
import { TYPE } from "./map.ts";
import { blank, card, court, fleet, give, learns, leads, turn } from "./test.ts";

/** Rules of the campaign's Act I that the audit of 2026-12-28 found, by their words. */
const kindsOf = (g: Game) => [...new Set(g.decision()!.options.map((c) => c.kind))];

function begin(fates: string[], kit = false) {
  const g = new Campaign({ players: 3, rng: mulberry32(7), first: 0, fates, kit });
  const settles: number[] = [];
  for (let d = g.decision()!; g.stack.at(-1)!.t !== "lead"; d = g.decision()!) {
    if (g.stack.at(-1)!.t === "settle") settles.push(d.seat);
    g.apply(d.options[0]);
  }
  turn(g, 0, "aggression", 3);
  g.stack = [{ t: "act", seat: 0 }];
  return { g, settles };
}
function clear(g: Campaign, s: number) {
  g.fresh[s].fill(0);
  g.damaged[s].fill(0);
}
const planet = (g: Campaign) => 4 * g.clusters[0] + 1;

test("Campaign Kit One: placements follow the initiative the Steward or the Admiral took in setup", () => {
  // 3.2.2.7: "In turn order, each player places", after the Fates' setup
  for (const fate of ["F1", "F7"]) assert.deepEqual(begin(["F2", "F3", fate], true).settles, [2, 0, 1, 1, 0, 2], fate);
  assert.deepEqual(begin(["F2", "F3", "F7"]).settles, [0, 1, 2, 2, 1, 0]);
});

test("14.3.2: a Regent raids when only Imperial ships survive the attack", () => {
  // 7.7.5: "If any attacking ships remain after taking hits"
  const { g } = begin(["F2", "F3", "F6"]);
  const s = planet(g);
  clear(g, s);
  g.fresh[s][g.E] = 2;
  g.players[1].slots = ["fuel", null, null, null, null, null];
  g.battle = { attacker: 0, defender: 1, system: s, roll: face(""), razed: [], fresh: true, assaults: 0, assault: null, imperial: true };
  assert.ok(g.options({ t: "raid", keys: 3 })?.some((c) => c.kind === "steal"));
  g.battle.imperial = undefined;
  assert.equal(g.options({ t: "raid", keys: 3 }), null);
});

test("L12 Railgun Arrays: a hit that destroys the only Imperial ship leaves the Loyal ships their battle", () => {
  const { g } = begin(["F2", "F3", "F6"]);
  const s = planet(g);
  g.regent = [true, false, true];
  clear(g, s);
  g.fresh[s][0] = 3;
  g.damaged[s][g.E] = 1;
  g.fresh[s][1] = 2;
  learns(g, 1, "L12");
  const c = g.actions(0, ["battle"]).find((c) => c.kind === "battle" && c.defender === 1 && c.system === s && c.imperial && c.assault === 3)!;
  g.stack = [];
  g.act(0, c);
  g.apply(g.decision()!.options.find((c) => c.kind === "hit" && c.target === "damaged imperial")!);
  const d = g.decision()!;
  assert.ok(d.options.some((c) => c.kind === "battle" && c.assault === 3));
});

test("7.6.1.3: Council Intrigue's new card takes its space when the Council comes back", () => {
  const { g } = begin(["F2", "F3", "F6"]);
  const guild = [...g.court.map((c) => c.card), ...g.courtDeck].filter((c) => c.kind === "guild");
  g.court = [guild[0], CAMPAIGN_COURT.find((c) => c.id === "CC12")!, guild[1], guild[2]].map((c) => g.seated(c));
  g.court[1].agents = [1, 0, 0];
  g.players[0].agents--;
  g.courtDeck = guild.slice(3);
  [g.session, g.tucked] = [false, 1];
  g.stack = [{ t: "act", seat: 0 }];
  g.apply({ kind: "secure", card: 1 });
  for (let d = g.decision()!; g.stack.at(-1)!.t !== "act"; d = g.decision()!) g.apply(d.options[0]);
  assert.deepEqual(
    g.court.map((c) => c.card.id),
    [COUNCIL.id, guild[0].id, guild[3].id, guild[1].id, guild[2].id],
  );
});

test("16.2.2: an Event card doesn't resolve once the Council was secured that round, even if it flipped back", () => {
  const { g } = begin(["F2", "F3", "F6"]);
  const ends = (secured: boolean) => {
    g.stack = [];
    g.lead = g.players[0].hand[0];
    g.events = 1;
    g.tucked = secured ? 1 : null;
    g.court = g.court.filter((c) => c.card !== COUNCIL);
    if (secured) g.convene();
    g.endRound();
    return g.stack.some((t) => t.t === "event");
  };
  assert.deepEqual([ends(true), ends(false)], [false, true]);
});

test("22.1.2: with Campaign Kit One, the player with initiative orders an Outlaw title and an Event card", () => {
  const { g } = begin(["F2", "F3", "F6"], true);
  g.rebels[0] = true;
  [g.events, g.tucked, g.stack] = [1, null, []];
  g.endRound();
  assert.equal(g.stack.at(-1)!.t, "titles");
  assert.equal(g.stack.at(-2)!.t, "event");
});

test("Magnate: a resource given in the Call to Order doesn't advance them when it comes back, and a like-for-like trade does", () => {
  // F301B: "each time a Rival gives you a Favor or resource, except one that you gave them during this Summit"
  const forced = begin(["F2", "F3", "F6"]).g;
  forced.lent = [[], [], []];
  forced.players[0].slots = forced.players[1].slots = [null, null, null, null, null, null];
  forced.players[1].slots = ["fuel", null, null, null, null, null];
  const start = forced.objective[1];
  forced.deal(1, 0, { a: "resource", slot: 0 });
  const back = forced.players[0].slots.indexOf("fuel");
  assert.ok(back >= 0);
  forced.exchange(0, 1, { give: { a: "resource", slot: back }, get: null });
  assert.equal(forced.objective[1], start);

  for (const from of [0, 1]) {
    const { g } = begin(["F2", "F3", "F6"]);
    g.lent = [[], [], []];
    for (const seat of [0, 1]) g.players[seat].slots = ["fuel", null, null, null, null, null];
    const before = g.objective[1];
    g.exchange(from, 1 - from, { give: { a: "resource", slot: 0 }, get: { a: "resource", slot: 0 } });
    assert.equal(g.objective[1], before - 2, `proposed by ${from}`);
  }
});

test("9.3.2: Merchant League's resources return to the supply when Outrage discards it", () => {
  const { g } = begin(["F2", "F3", "F6"]);
  g.supply.fuel--;
  g.league = ["fuel"];
  const fuel = g.supply.fuel;
  g.drop(1, "F302");
  assert.deepEqual([g.league, g.supply.fuel], [[], fuel + 1]);
});

test("F702 Imperial Officers: Imperial ships keep moving alone by Catapult, and build with no Loyal piece", () => {
  // 7.3.2: "dropping them off as you want". 14.1.2: "build at them"
  const { g } = begin(["F7", "F3", "F6"]);
  const s = planet(g);
  const gate = s - 1;
  for (const x of [s, gate]) clear(g, x);
  g.buildings[s] = g.buildings[s].map(() => null);
  g.fresh[s][g.E] = 2;
  assert.deepEqual([...new Set(g.actions(0, ["build"]).flatMap((c) => (c.kind === "build" && c.system === s ? [c.piece] : [])))], ["city", "starport"]);
  g.buildings[s][0] = { owner: 0, kind: "starport", damaged: false };
  g.fresh[s][0] = 1;
  g.apply({ kind: "move", from: s, to: gate, fresh: 1, damaged: 0, imperial: [2, 0] });
  assert.equal(g.stack.at(-1)!.t, "catapult");
  const on = g.decision()!.options.find((c): c is Extract<Choice, { kind: "move" }> => c.kind === "move" && !c.fresh && c.imperial?.[0] === 2)!;
  g.apply(on);
  assert.deepEqual([g.fresh[gate][0], g.fresh[on.to][g.E] >= 2], [1, true]);
});

test("F1402 Witnesses with F702 Imperial Officers: a Witness moves along with Imperial ships", () => {
  // F1402: "You may move Witnesses you control. When you Catapult move ships, you may move Witnesses along with them."
  const { g: from } = begin(["F7", "F3", "F6"]);
  learns(from, 0, "F1402");
  const s = planet(from);
  const gate = s - 1;
  for (const x of [s, gate]) clear(from, x);
  from.fresh[s][from.E] = 1;
  from.witnesses = [s];
  const move: Extract<Choice, { kind: "move" }> = { kind: "move", from: s, to: gate, fresh: 0, damaged: 0, imperial: [1, 0] };
  const rides = (g: Campaign, c: Choice) => {
    g.apply(c);
    assert.deepEqual(kindsOf(g), ["tag"]);
    g.apply({ kind: "tag", k: 1 });
    assert.deepEqual(g.witnesses, [gate]);
  };
  rides(from.clone(), move);
  // control counts before the last Imperial ship leaves: without it, seats 0 and 1 tie
  const tied = from.clone();
  tied.fresh[s][0] = tied.fresh[s][1] = 1;
  rides(tied, { ...move, fresh: 1 });
  const port = from.clone();
  port.buildings[s][0] = { owner: 0, kind: "starport", damaged: false };
  rides(port, move);
  // the same Imperial ships Catapult on, with the Witness or with a Loyal ship too
  const onward = (g: Campaign) => g.decision()!.options.filter((c) => c.kind === "move" && c.from === gate && c.imperial).length;
  assert.equal(port.stack.at(-1)!.t, "catapult");
  assert.ok(onward(port));
  const both = from.clone();
  both.fresh[s][0] = 1;
  both.buildings[s][0] = { owner: 0, kind: "starport", damaged: false };
  rides(both, { ...move, fresh: 1 });
  assert.ok(onward(both));
});

test("LEAD08 Bold with BC17 Farseers: the player picks which comes first", () => {
  // 22.1.2
  const g = blank(3);
  fleet(g);
  leads(g, 0, "LEAD08");
  give(g, 0, "BC17");
  const look = (first: boolean) => {
    const h = g.clone();
    h.stack = [{ t: "act", seat: 0 }];
    turn(h, 0);
    h.players.forEach((p, i) => (p.hand = [card("mobilization", i + 2)]));
    h.declare(0, "tycoon");
    assert.deepEqual(kindsOf(h), ["stop", "look"]);
    h.apply(h.decision()!.options.find((c) => c.kind === (first ? "look" : "stop"))!);
    if (first) {
      h.apply({ kind: "stop" });
      assert.ok(!h.stack.some((t) => t.t === "farseers"), "it looks once");
    }
    return h.stack.map((t) => t.t).slice(1);
  };
  assert.deepEqual([look(true), look(false)], [["bold"], ["farseers", "bold"]]);
});

test("LEAD14 Mythic: the player picks which copy to place when their raid costs differ", () => {
  // "you may place 1 resource you have"
  const g = blank(3);
  leads(g, 0, "LEAD14");
  g.players[0].slots = ["relic", null, "relic", null, null, null];
  const system = TYPE.findIndex((r) => r === "fuel");
  g.stack = [{ t: "mythic", seat: 0, system }];
  g.apply({ kind: "mythic", resource: "relic", slot: 2 });
  assert.deepEqual(g.players[0].slots, ["relic", null, null, null, null, null]);
});

test("L19 Empath's Vision: with Campaign Kit One, the player with initiative may reroll the dice for the Edicts", () => {
  // "if you roll any dice (even outside battle), you may reroll any number of them once"
  const { g } = begin(["F2", "F3", "F6"], true);
  g.markers[0].box = "empath";
  learns(g, 0, "L19");
  g.initiative = 0;
  g.stack = [{ t: "choose", seat: 0 }];
  g.apply({ kind: "resolve", what: "edicts" });
  assert.deepEqual([g.decision()!.seat, g.stack.at(-1)!.t], [0, "omen"]);
});

test("Campaign Kit One: an Event card gives no pips after the Council was secured that round, even if it flipped back", () => {
  // "the card gives no action pips if an event was already played this round or the Imperial Council was secured this round"
  for (const kit of [true, false]) {
    const { g } = begin(["F2", "F3", "F6"], kit);
    const event = g.cards().find((c) => c.event)!;
    g.lead = { suit: "mobilization", number: 2, pips: 4 };
    g.players[1].hand = [event, card("aggression", 2)];
    g.returned = true;
    g.stack = [{ t: "follow", seat: 1 }];
    g.apply(g.decision()!.options.find((c) => c.kind === "event")!);
    const task = g.stack.find((t) => t.t === "turn")!;
    assert.equal(task.t === "turn" && task.pips, kit ? 0 : 4);
  }
});

test("Campaign Kit One: a Founder who became an Outlaw by Parade Fleets isn't asked to place an Outlaw title", () => {
  // only the Regent titles say "you may place an Outlaw title on your played card"
  const { g } = begin(["F2", "F3", "F6"], true);
  assert.ok(g.options({ t: "rebel", seat: 0 }));
  g.outlaw(0);
  assert.equal(g.options({ t: "rebel", seat: 0 }), null);
});

test("Campaign Kit One: with too few Imperial ships, the player with initiative picks which Regent's starport gets one", () => {
  // 22.1.2, as when War's Weapons run short
  const { g } = begin(["F2", "F3", "F6"], true);
  const [a, b] = [planet(g), planet(g) + 1];
  g.buildings[a][0] = { owner: 1, kind: "starport", damaged: false };
  g.buildings[b][0] = { owner: 2, kind: "starport", damaged: false };
  g.imperial = 1;
  const before = g.fresh[b][g.E];
  g.stack = [{ t: "garrison", seat: 0, regents: [1, 2] }];
  g.apply(g.options(g.stack[0])!.find((c) => c.kind === "requisition" && c.system === b)!);
  assert.deepEqual([g.fresh[b][g.E], g.imperial, g.stack], [before + 1, 0, [{ t: "garrison", seat: 0, regents: [1] }]]);
});

test("Campaign Kit One: a short Escalation advances the Admiral as First Regent, whoever orders the ships", () => {
  // 19.3: "the First Regent must take the Imperial Action"
  for (const first of [0, 1]) {
    const { g } = begin(["F2", "F3", "F7"], true);
    const admiral = g.fate.indexOf("F7");
    const other = (admiral + 1) % 3;
    const at = planet(g);
    g.buildings[at][0] = { owner: other, kind: "starport", damaged: false };
    g.imperial = 1;
    const before = g.objective[admiral];
    g.stack = [{ t: "garrison", seat: first ? other : admiral, by: first ? admiral : other, regents: [other, admiral] }];
    g.apply(g.options(g.stack[0])!.find((c) => c.kind === "requisition" && c.system === at)!);
    assert.equal(g.objective[admiral], before - first);
  }
});

test("16.2.2: a Council secured after the round ended doesn't stop the next round's Event card", () => {
  const { g } = begin(["F2", "F3", "F6"]);
  g.lead = null;
  g.court = g.court.filter((c) => c.card !== COUNCIL);
  g.convene();
  [g.events, g.tucked, g.stack] = [1, null, []];
  g.lead = g.players[0].hand[0];
  g.endRound();
  assert.ok(g.stack.some((t) => t.t === "event"));
});

test("Railgun Arrays: in a campaign too, Gatekeepers' dice roll with no attacking ship left", () => {
  const { g } = begin(["F2", "F3", "F6"]);
  const gate = 4 * g.clusters[0];
  g.fresh[gate].fill(0);
  g.damaged[gate].fill(0);
  [g.damaged[gate][0], g.fresh[gate][1]] = [1, 2];
  give(g, 0, "BC08");
  learns(g, 1, "L12");
  turn(g, 0, "aggression", 3);
  g.stack = [{ t: "act", seat: 0 }];
  g.apply(g.actions(0, ["battle"]).find((c) => c.kind === "battle" && c.system === gate && c.defender === 1 && c.assault === 2 && !c.imperial)!);
  const dice = g.decision()!.options.map((c) => (c.kind === "battle" ? c.assault + c.skirmish + c.raid : 0));
  assert.equal(Math.max(...dice), 2);
});

test("F504 Stone-Speakers: a Caretaker who declares on another player's turn has no turn to end", () => {
  // "you may end your turn immediately. If you do, take any Golems from Rivals"
  const { g } = begin(["F1", "F5", "F3"]);
  turn(g, 0, "administration", 3);
  assert.equal(g.options({ t: "speakers", seat: 1 }), null);
  assert.ok(g.options({ t: "speakers", seat: 0 }));
});

test("L21 Keeper's Trust covers the Imperial Trust, which is the First Regent's", () => {
  // "Rivals cannot steal resources from you that are the same as resources they have already"
  const { g } = begin(["F1", "F3", "F6"], true);
  g.outlaw(1);
  g.first = 0;
  learns(g, 0, "L21");
  g.trust = ["relic", "fuel"];
  g.markers[0].box = "keeper";
  g.players[1].slots = ["relic", null, null, null, null, null];
  const loot = g.options({ t: "loot", seat: 1, n: 2 })!.flatMap((c) => (c.kind === "loot" ? [c.resource] : []));
  assert.deepEqual(loot, ["fuel"]);
  // the Outlaw's steal is one steal (designer, LederCards/cards#186)
  g.trust = ["relic", "fuel", "fuel", "fuel"];
  g.chapter = 3;
  g.stack = [{ t: "crown", seat: 1 }];
  g.players[1].cities = 0;
  for (let k = 0; k < 3; k++) {
    while (g.decision() && g.stack.at(-1)!.t === "arrange") g.apply(g.decision()!.options[0]);
    g.apply(g.decision()!.options.find((c) => c.kind === "loot" && c.resource === "fuel")!);
  }
  assert.deepEqual(g.trust, ["relic"]);
});

test("L19 Empath's Vision: the Caretaker may reroll Stone-Speakers' event die, whoever has the initiative", () => {
  // "if you roll any dice (even outside battle), you may reroll any number of them once"
  for (const kit of [true, false]) {
    const { g } = begin(["F5", "F3", "F6"], kit);
    learns(g, 0, "L19");
    g.markers[0].box = "empath";
    g.initiative = 1;
    turn(g, 0, "administration", 3);
    g.stack = [{ t: "speakers", seat: 0 }];
    g.apply({ kind: "hush", ...(!kit && { golems: [] }) });
    const d = g.decision()!;
    assert.deepEqual([d.seat, d.options], [0, [{ kind: "stop" }, { kind: "omen", event: true }]]);
    g.apply(d.options[1]);
    g.decision();
    assert.ok(!g.stack.some((t) => t.t === "hushed"));
  }
});

test("Railgun Arrays: a Regent's Imperial ships still collect dice when its hit destroys their last Loyal ship", () => {
  // RULINGS.md: "After the hit, the attacker picks dice for the ships left"
  const { g } = begin(["F2", "F3", "F6"]);
  const at = 4 * g.clusters[0];
  g.fresh[at].fill(0);
  g.damaged[at].fill(0);
  [g.damaged[at][0], g.fresh[at][g.E], g.fresh[at][1]] = [1, 2, 2];
  g.regent = [true, false, true];
  learns(g, 1, "L12");
  turn(g, 0, "aggression", 3);
  g.stack = [{ t: "act", seat: 0 }];
  g.apply(g.actions(0, ["battle"]).find((c) => c.kind === "battle" && c.system === at && c.defender === 1 && !!c.imperial && c.skirmish === 3)!);
  g.apply(g.decision()!.options.find((c) => c.kind === "hit" && c.target === "damaged")!);
  const dice = g.decision()!.options.map((c) => (c.kind === "battle" ? c.assault + c.skirmish + c.raid : 0));
  assert.equal(Math.max(...dice), 2);
});

test("20.3 Armor protects its Upgrade at the Intermission", () => {
  // "While an Upgrade has Armor, the Upgrade cannot be hit or destroyed."
  const { g } = begin(["F2", "F3", "F6"]);
  const piece = (damaged: boolean) => ({ kind: "city" as const, damaged });
  const system = g.fresh.findIndex((r) => r[0] > 0);
  g.flagship[0] = { system, upgrades: [piece(true), piece(true), piece(true), null, null, null], armor: [piece(false), null, piece(true), null, null, null] };
  g.intermission();
  // the user ruled on 2026-12-28: "Destroy all damaged" is one event, so damaged Armor saves its Upgrade too
  assert.deepEqual(
    [g.flagship[0]!.upgrades.slice(0, 3), g.flagship[0]!.armor.slice(0, 3)],
    [
      [piece(true), null, piece(true)],
      [piece(false), null, null],
    ],
  );
});

test("Imperial Demand: the First Regent picks which copy of a resource goes, by raid cost", () => {
  // FAQ on 19.2: "the First Regent alone decides which resource to take from any slot"
  const { g } = begin(["F2", "F3", "F6"]);
  g.first = 0;
  g.regent = [true, true, true];
  g.govern = ["escalation", ...g.govern.filter((x) => x !== "escalation")];
  const [dear, cheap] = [0, RAID.findIndex((k) => k !== RAID[0])];
  g.players[1].slots.fill(null);
  g.players[1].slots[dear] = g.players[1].slots[cheap] = "weapon";
  g.stack = [{ t: "demand", seat: 0, from: 1 }];
  const weapons = g.decision()!.options.filter((c) => c.kind === "demand" && c.resource === "weapon");
  assert.equal(weapons.length, 2);
  const labels = weapons.map((c) => describe(g, 0, c));
  assert.notEqual(labels[0], labels[1]);
  g.apply(weapons[1]);
  assert.deepEqual([g.players[1].slots[dear], g.players[1].slots[cheap]], ["weapon", null]);
});

test("F106 Tax Collectors: the taxer picks which copy leaves the Outlaw's board", () => {
  // "you may take the resource from their player board"
  const { g } = begin(["F2", "F3", "F6"]);
  const cheap = RAID.findIndex((k) => k !== RAID[0]);
  g.players[1].slots.fill(null);
  g.players[1].slots[0] = g.players[1].slots[cheap] = "fuel";
  g.stack = [{ t: "collect", seat: 0, from: 1, resource: "fuel" }];
  g.apply(g.decision()!.options.find((c) => c.kind === "collect" && c.slot === cheap)!);
  assert.deepEqual([g.players[1].slots[0], g.players[1].slots[cheap]], ["fuel", null]);
});

test("Requisition Ships replaces a ship of every Regent at a starport, or none", () => {
  // "you may replace a ship of each Regent at one of their starports with an Imperial ship"
  const { g } = begin(["F7", "F2", "F3"], true);
  g.regent = [true, true, true];
  g.buildings.forEach((row, s) => row.forEach((b) => b && b.owner < 3 && ((b.kind = "starport"), g.fresh[s][b.owner]++)));
  const task = { t: "ships" as const, seat: 0, regents: g.order().filter((s) => g.requisitions(s).length) };
  assert.ok(task.regents.length > 1);
  const kinds = () => new Set(g.decision()!.options.map((c) => c.kind));
  g.stack = [{ t: "lead" }, structuredClone(task)];
  assert.ok(kinds().has("stop"));
  g.apply(g.decision()!.options.find((c) => c.kind === "foundry")!);
  assert.deepEqual([g.stack.at(-1)!.t, [...kinds()]], ["ships", ["foundry"]]);
  g.stack = [{ t: "lead" }, structuredClone(task)];
  g.apply({ kind: "stop" });
  assert.equal(g.stack.at(-1)!.t, "lead");
});

test("the log names who Fire Rifles hits, and a chapter's Power below 0", () => {
  const who = (s: number) => ["Red", "Teal", "Gold"][s];
  assert.match(say("0 fires rifles from 2.0 at 1 in 2.3: 2 hits", who)!, /^Red fires rifles from .* at Teal in .*: 2 hits$/);
  assert.equal(say("tycoon: 0 2 (2) → -3 3 +0 3", who), "Tycoon scores: Teal +3");
  assert.equal(say("tyrant: 1 0 (0) → -3 0 +-3 0", who), "Tyrant scores: Red −3");
});

test("a Summit names the raid cost of a resource when copies of it cost different keys", () => {
  const { g } = begin(["F2", "F3", "F6"]);
  g.players[0].slots = ["fuel", "fuel", null, null, null, null];
  const labels = [0, 1].map((slot) => describe(g, 0, { kind: "offer", to: 1, deal: { a: "resource", slot } }));
  assert.notEqual(labels[0], labels[1]);
});

test("08 Becoming an Outlaw: a Regent who hasn't played a card this round has nowhere to place the title", () => {
  // "you may place an Outlaw title on your played card"
  for (const seat of [0, 1]) {
    const { g } = begin(["F1", "F2", "F3"], true);
    g.regent = [true, true, true];
    g.played = [{ seat: 0, card: card("administration", 3), up: true }];
    g.stack = [{ t: "act", seat: 0 }];
    g.declare(seat, "tycoon");
    assert.equal(
      g.stack.some((t) => t.t === "rebel"),
      seat === 0,
    );
  }
});

// F706 and F707 in Campaign Kit One: "Crisis: Bury any Guild card you hold."
test("Campaign Kit One: Rogue Admirals' Crisis buries a Guild card its holder picks", () => {
  const { g } = begin(["F2", "F3", "F6"], true);
  g.players[0].guild = [];
  give(g, 0, "BC02");
  give(g, 0, "BC09");
  g.stack = [{ t: "rogue", seat: 0 }];
  assert.deepEqual(g.options(g.stack[0]), [
    { kind: "drop", card: 0 },
    { kind: "drop", card: 1 },
  ]);
  g.apply({ kind: "drop", card: 1 });
  assert.deepEqual([g.players[0].guild.map((c) => c.id), g.courtDeck.at(-1)!.id, g.stack.length], [["BC02"], "BC09", 0]);
  g.players[0].guild = [];
  assert.equal(g.options({ t: "rogue", seat: 0 }), null);
});

// F713: "When Secured: Influence once. You may become a Regent."
test("Command Chaos: its When Secured influences once, then an Outlaw may become a Regent", () => {
  const { g } = begin(["F2", "F3", "F6"]);
  g.regent[0] = false;
  g.stack = [
    { t: "enlist", seat: 0 },
    { t: "sway", seat: 0 },
  ];
  const sway = g.options(g.stack[1])!;
  assert.deepEqual([...new Set(sway.map((c) => c.kind))], ["influence"]);
  const [agents, pips] = [g.players[0].agents, g.turn!.pips];
  const pick = sway.at(-1) as Extract<Choice, { kind: "influence" }>;
  g.apply(pick);
  assert.deepEqual([g.court[pick.card].agents[0], g.players[0].agents, g.turn!.pips, g.stack.length], [1, agents - 1, pips, 1]);
  assert.deepEqual(g.options(g.stack[0]), [{ kind: "stop" }, { kind: "enlist" }]);
  g.apply({ kind: "enlist" });
  assert.deepEqual([g.regent[0], g.stack.length], [true, 0]);
  assert.equal(g.options({ t: "enlist", seat: 0 }), null);
  g.players[0].agents = 0;
  assert.equal(g.options({ t: "sway", seat: 0 }), null);
});

// RA Lore 21: "you may place resources you hold onto that ambition box."
test("Reach Congress: each resource placed goes on the declared ambition's box, which competes with one more", () => {
  const { g } = begin(["F2", "F3", "F6"], true);
  g.pledges = [[], [], [], [], []];
  g.neutral = { tycoon: 0, tyrant: 0, warlord: 0, keeper: 0, empath: 0 };
  g.players[0].slots = ["psionic", "fuel", "psionic", null, null, null];
  g.stack = [{ t: "pledge", seat: 0, a: "empath" }];
  const options = g.options(g.stack[0])!;
  assert.deepEqual(options[0], { kind: "stop" });
  assert.ok(options.slice(1).every((c) => c.kind === "pledge" && c.slot !== 1));
  g.apply({ kind: "pledge", slot: 0 });
  assert.deepEqual([g.pledges[4], g.neutral.empath, g.players[0].slots[0], g.stack.length], [["psionic"], 1, null, 1]);
  g.apply({ kind: "stop" });
  assert.equal(g.stack.length, 0);
});

// F319 in Campaign Kit One: "Return the Monopoly with the fewest resources to the supply. The player with initiative breaks ties."
test("Campaign Kit One: Monopolies' Crisis has the player with initiative pick which tied Monopoly returns", () => {
  const { g } = begin(["F2", "F3", "F6"], true);
  g.monopolies = [1, 2, null, null, null];
  g.stack = [{ t: "unmonopoly", seat: 0, tied: [0, 1] }];
  assert.deepEqual(g.options(g.stack[0]), [
    { kind: "gain", resource: "material" },
    { kind: "gain", resource: "fuel" },
  ]);
  const held = g.players[0].slots.slice();
  g.apply({ kind: "gain", resource: "fuel" });
  assert.deepEqual([g.monopolies, g.players[0].slots, g.stack.length], [[1, null, null, null, null], held, 0]);
});

// F1509: "the First Regent may flip 1 Ceasefire token to War in a cluster where the Empire controls at least 2 systems."
test("Empire Balks at Peace: the First Regent may end the Peace of a cluster with Imperial ships in 2 systems", () => {
  const { g } = begin(["F2", "F3", "F6"]);
  const c = g.clusters[0];
  g.peace = [0, 1, 2, 3, 4, 5].map((x) => x === c);
  for (let s = 4 * c; s < 4 * c + 4; s++) g.fresh[s][g.E] = 0;
  g.fresh[4 * c + 1][g.E] = 1;
  assert.equal(g.options({ t: "balk", seat: 0 }), null);
  g.fresh[4 * c + 2][g.E] = 1;
  g.stack = [{ t: "balk", seat: 0 }];
  assert.deepEqual(g.options(g.stack[0]), [{ kind: "stop" }, { kind: "balk", cluster: c }]);
  g.apply({ kind: "balk", cluster: c });
  assert.deepEqual([g.peace[c], g.stack.length], [false, 0]);
});

// F7 Edict 03 in Campaign Kit One: "you may replace a ship of each Regent at one of their starports with an Imperial ship."
test("Campaign Kit One: Requisition Ships with too few Imperial ships asks the player with initiative for the Regents", () => {
  const { g } = begin(["F2", "F3", "F6"], true);
  g.imperial = 2;
  g.stack = [{ t: "short", seat: 0, among: [0, 1, 2], picked: [] }];
  assert.deepEqual(
    g.options(g.stack[0]),
    [0, 1, 2].map((seat) => ({ kind: "anoint", seat })),
  );
  g.apply({ kind: "anoint", seat: 2 });
  assert.deepEqual(g.stack, [{ t: "short", seat: 0, among: [0, 1], picked: [2] }]);
  g.apply({ kind: "anoint", seat: 0 });
  assert.deepEqual(g.stack, [{ t: "ships", seat: -1, regents: [2, 0] }]);
});

// 9.3.2: "If it is buried, discarded or scrapped, the resources on it return to the supply."
test("The Caretaker scraps Ancient Holdings: its resource returns to the supply, and the Golem in its slot leaves play", () => {
  const { g } = begin(["F2", "F3", "F5"]);
  const p = g.players[2];
  p.lore = ["F503", "L13"];
  p.slots = [...p.slots.slice(0, 6), "relic"];
  g.golems = [{ kind: 0, system: null, seat: 2, slot: 6, awake: true }];
  const [had, issued] = [g.supply.relic, g.issued];
  g.stack = [{ t: "feed", seat: 2, lore: true }];
  g.apply({ kind: "feed", lore: "L13" });
  assert.deepEqual([g.supply.relic, p.slots.length, p.lore, g.golems, g.issued], [had + 1, 6, ["F503"], [{ kind: 0, system: null, seat: null, slot: null, awake: true }], issued - 1]);
});

test("F2202 Catapult Overdrive: Rival starports its holder controls, and on through the Twisted Passage", () => {
  // "You may Catapult move with Rival starports you control." "When you Catapult move into the Twisted Passage, you may continue your Catapult move, ignoring control and Blight."
  const { g } = begin(["F2", "F3", "F6"]);
  const s = planet(g);
  clear(g, s);
  g.buildings[s] = [{ owner: 1, kind: "starport", damaged: false }];
  g.fresh[s][0] = 2;
  g.fresh.push(g.fresh[0].map(() => 0));
  g.damaged.push(g.damaged[0].map(() => 0));
  g.fresh[TWISTED][g.B] = 1;
  g.fresh[TWISTED][1] = 3;
  assert.deepEqual([g.catapults(0, s), g.launchers(0, s), g.halts(0, TWISTED, 1)], [false, [], true]);
  g.players[0].lore.push("F2202");
  assert.deepEqual([g.catapults(0, s), g.launchers(0, s), g.halts(0, TWISTED, 1)], [true, [0], false]);
  // only into the Twisted Passage
  const gate = s - (s % 4);
  clear(g, gate);
  g.fresh[gate][g.B] = 1;
  assert.ok(g.halts(0, gate, null));
});

test("F1302 Spore Ships: Blight ends no Catapult move of its holder's", () => {
  // "When you take a Catapult move, Blight no longer ends it."
  const { g } = begin(["F2", "F3", "F6"]);
  const gate = planet(g) - 1;
  clear(g, gate);
  g.fresh[gate][g.B] = 1;
  assert.ok(g.halts(0, gate, null));
  g.hire(0, FATE_CARDS.F1302);
  assert.ok(!g.halts(0, gate, null));
  // a Rival's control still ends it
  assert.ok(g.halts(0, gate, 1));
});

test("F705 Honor Guard: no Rival steals its holder's Weapon cards while they have a Weapon", () => {
  // "Your Weapon Guild cards cannot be stolen while you have any Weapons."
  const { g } = begin(["F2", "F3", "F6"]);
  g.players[1].guild = [court("BC06"), court("BC11")];
  g.hire(1, FATE_CARDS.F705);
  const card = (suit: string) => g.players[1].guild.findIndex((c) => c.suit === suit && c.id !== "F705");
  const take = (suit: string): Choice => ({ kind: "take", from: 1, card: card(suit) });
  g.players[1].slots = ["fuel", null, null, null, null, null];
  assert.deepEqual([g.honored(0, take("weapon")), g.honored(0, take("fuel"))], [false, false]);
  g.players[1].slots = ["weapon", null, null, null, null, null];
  assert.deepEqual([g.honored(0, take("weapon")), g.honored(0, take("fuel"))], [true, false]);
});

test("F1402 Witnesses: its holder is present where a Witness is", () => {
  // "Witness tokens are your Loyal pieces."
  const { g } = begin(["F2", "F3", "F6"]);
  const s = planet(g);
  clear(g, s);
  g.buildings[s] = g.buildings[s].map(() => null);
  g.witnesses = [s];
  assert.ok(!g.present(s, 0));
  g.players[0].lore.push("F1402");
  assert.deepEqual([g.present(s, 0), g.present(s, 1), g.defends(s, 0)], [true, false, false]);
});
