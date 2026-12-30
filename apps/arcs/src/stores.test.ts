// Resources on cards and tiles: who can spend them, steal them and scrap them.
import assert from "node:assert/strict";
import { test } from "node:test";
import { Campaign } from "./campaign.ts";
import { FATE_CARDS } from "./fates.ts";
import { mulberry32 } from "./game.ts";
import { HALLS_CARDS } from "./halls.ts";
import { RESOURCES } from "./map.ts";

function start() {
  const g = new Campaign({ players: 3, rng: mulberry32(7), first: 0, fates: ["F2", "F3", "F6"] });
  for (let d = g.decision()!; g.stack.at(-1)!.t !== "lead"; d = g.decision()!) g.apply(d.options[0]);
  for (const p of g.players) p.slots = p.slots.map(() => null);
  return g;
}

test("RA12 Council Sympathizer: its Psionic pays a cost, and a steal outside battle takes it", () => {
  const g = start();
  g.players[1].guild.push(HALLS_CARDS.RA12);
  g.sympathy = 1;
  // RULINGS.md: "Every cost can use a resource held on a card, and the payer picks which. That covers the Well of Empathy, the Pirate Hoard, Council Sympathizer and a thawed Green Vault."
  assert.deepEqual([g.purse(1, "psionic"), g.purse(0, "psionic")], [1, 0]);
  // RULINGS.md: "Raids can't take the Psionic alone. Other steals can."
  assert.deepEqual([g.stealable(1, "psionic"), g.stealable(0, "psionic"), g.stealable(1, "fuel")], [true, false, false]);
});

test("F2002 Green Vault: its holder spends what has thawed, and nothing still frozen", () => {
  const g = start();
  [g.keeper, g.vault, g.cells[1]] = [1, ["fuel"], ["material"]];
  // F2002 FAQ: "still Captives, but they are no longer frozen". RULINGS.md: "Their holder may spend them in a Prelude"
  assert.deepEqual([g.purse(1, "fuel"), g.purse(1, "material"), g.purse(0, "fuel")], [1, 1, 0]);
  // 13.3.1: "The player holding the frozen resources cannot remove them from the freezing piece"
  g.players[1].lore.push("F2002");
  assert.deepEqual([g.purse(1, "fuel"), g.purse(1, "material")], [0, 1]);
});

test("Content with Your Riches scraps the type from the Arsenal and from the Captives box", () => {
  // F325B: "Scrap all resources in your play area" of the Monopoly's type. RULINGS.md: "Counting covers everything in the play area", the Arsenal and the Vault included
  const g = start();
  const [weapon, fuel] = [RESOURCES.indexOf("weapon"), RESOURCES.indexOf("fuel")];
  g.players[0].guild.push(FATE_CARDS.F1503);
  [g.arsenal, g.cells[0]] = [2, ["fuel", "material", "fuel"]];
  const [weapons, fuels] = [g.supply.weapon, g.supply.fuel];
  g.riches(0, weapon);
  assert.deepEqual([g.arsenal, g.removed[weapon]], [0, weapons + 2]);
  g.riches(0, fuel);
  assert.deepEqual([g.cells[0], g.removed[fuel]], [["material"], fuels + 2]);
  // another player's Arsenal stays
  const h = start();
  h.players[1].guild.push(FATE_CARDS.F1503);
  h.arsenal = 2;
  h.riches(0, weapon);
  assert.equal(h.arsenal, 2);
});

const prelude = (g: Campaign, seat: number, secured: string[] = []) =>
  (g.turn = { seat, suit: "administration", pips: 3, mode: "lead", prelude: true, weapon: false, taxed: [], built: [], spent: [], preludes: 0, secured, fenced: 0, summoned: false });

test("RA12 Spend Psionic: its Psionic can be spent in the Prelude that secured it", () => {
  const g = start();
  g.players[1].guild.push(HALLS_CARDS.RA12);
  g.sympathy = 1;
  prelude(g, 1, ["RA12"]);
  g.lead = g.players[0].hand[0];
  assert.equal(g.preludes(1).filter((c) => c.kind === "spend" && c.as === "psionic").length, 1);
});

test("F1202 Pirate Hoard: its Weapons add to Warlord only with War Profiteering", () => {
  const g = start();
  g.players[0].lore.push("F1202");
  const [warlord, tycoon] = [g.count("warlord", 0), g.count("tycoon", 0)];
  g.hoard = ["weapon", "weapon", "fuel"];
  assert.deepEqual([g.count("warlord", 0), g.count("tycoon", 0)], [warlord, tycoon + 1]);
  g.laws.push("F320");
  assert.equal(g.count("warlord", 0), warlord + g.weapons(g.players[0]));
});
