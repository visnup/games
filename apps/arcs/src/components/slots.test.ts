import assert from "node:assert/strict";
import test from "node:test";
import { Campaign } from "../campaign.ts";
import { type Game, mulberry32 } from "../game.ts";
import { type Resource, RESOURCES } from "../map.ts";
import { blank } from "../test.ts";
import { held, matching, shift, swap, usable } from "./slots.ts";

/** Every shift and swap from what seat 0 holds, and the options they reach. */
function reach(g: Game) {
  g.exact = true;
  g.stack = [{ t: "arrange", seat: 0 }];
  const options = g.options(g.stack[0])!;
  const slots = usable(g, 0);
  const seen = new Set<string>();
  const found = new Set<number>();
  const queue = [held(g, 0)];
  for (let chips; (chips = queue.pop());) {
    const k = chips
      .map((c) => `${c.slot} ${c.what}`)
      .sort()
      .join();
    if (seen.has(k)) continue;
    seen.add(k);
    const i = matching(options, chips);
    assert.ok(i >= 0, `no option for ${JSON.stringify(chips)}`);
    found.add(i);
    for (const c of chips) for (const s of slots) if (s !== c.slot) queue.push(swap(chips, c.id, s), shift(chips, slots, c.id, s));
  }
  assert.equal(found.size, options.length);
}

test("every arrangement has its option, and every option an arrangement", () => {
  const rng = mulberry32(1);
  for (let i = 0; i < 40; i++) {
    const g = blank();
    const p = g.players[0];
    p.cities = [5, 4, 3, 2][i % 4];
    // Ancient Holdings
    if (i % 5 === 0) (p.lore.push("L13"), p.slots.push(null));
    const slots = usable(g, 0);
    for (const s of slots) if (rng() < 0.7) p.slots[s] = RESOURCES[Math.floor(rng() * 5)];
    if (slots.every((s) => !p.slots[s])) p.slots[0] = "fuel";
    if (g.arrangements(p).length > 1) reach(g);
  }
});

test("Golems move among the slots too", () => {
  for (const [golems, slots] of [
    [[0], ["fuel", null, "relic", null, null, null]],
    [
      [5, 1],
      ["fuel", null, "relic", "weapon", null, null],
    ],
  ] as const) {
    const g = new Campaign({ players: 3, rng: mulberry32(1), first: 0, fates: ["F1", "F2", "F3"] });
    const p = g.players[0];
    p.cities = 2;
    p.slots = slots.map((r, i) => ((golems as readonly number[]).includes(i) ? null : r));
    g.golems = golems.map((slot, kind) => ({ kind, awake: true, system: null, seat: 0, slot }));
    reach(g);
  }
});

/** Seat 0's resources by slot, with all 6 open. */
function layout(...slots: (Resource | null)[]) {
  const g = blank();
  Object.assign(g.players[0], { cities: 2, slots });
  g.stack = [{ t: "arrange", seat: 0 }];
  const show = (chips: ReturnType<typeof held>) => Array.from({ length: 6 }, (_, s) => chips.find((c) => c.slot === s)?.what ?? null);
  return { g, chips: held(g, 0), slots: usable(g, 0), show };
}

test("a dragged resource shifts the others toward the gap, as far as the first empty slot", () => {
  const full = layout("fuel", "relic", "weapon", "material", "psionic", "fuel");
  assert.deepEqual(full.show(shift(full.chips, full.slots, 0, 3)), ["relic", "weapon", "material", "fuel", "psionic", "fuel"]);
  const gap = layout("fuel", null, "weapon", "material", null, null);
  assert.deepEqual(gap.show(shift(gap.chips, gap.slots, 0, 3)), [null, "weapon", "material", "fuel", null, null]);
  assert.deepEqual(gap.show(shift(gap.chips, gap.slots, 0, 5)), [null, null, "weapon", "material", null, "fuel"]);
});
