import assert from "node:assert/strict";
import { test } from "node:test";
import { load, save } from "./board.ts";
import { Campaign, TWISTED } from "./campaign.ts";
import { FATE_CARDS } from "./fates.ts";
import { Game, mulberry32 } from "./game.ts";

const kinds = {
  base: (rng: () => number) => new Game({ players: 4, rng, split: true }),
  leaders: (rng: () => number) => new Game({ players: 3, rng, leaders: true, lores: 2 }),
  campaign: (rng: () => number) => new Campaign({ players: 4, rng, split: true }),
  kit: (rng: () => number) => new Campaign({ players: 4, rng, split: true, kit: true }),
};

/** `board` from an earlier engine, loaded. */
const from = (g: Campaign, old: object) => {
  const { o } = JSON.parse(save(g));
  return load(new Campaign({ players: 3, rng: mulberry32(0) }), JSON.stringify({ o: { ...o, ...old } }));
};

test("a board from before 2026-12-29 keeps which Sycophants asks, and takes Pilgrims off broken gates", () => {
  const g = new Campaign({ players: 3, rng: mulberry32(1) });
  g.players[1].guild = [FATE_CARDS.F1702];
  g.stack = [{ t: "sycophants", seat: 1, resource: "fuel" } as never];
  [g.passages, g.pilgrims] = [[4], [4, 9]];
  const h = from(g, { fawned: false });
  assert.deepEqual([(h.stack[0] as { card?: string }).card, h.pilgrims], ["F1702", [TWISTED, 9]]);
});

test("a board from before 2026-12-29 finishes giving out War's Weapons", () => {
  const g = new Campaign({ players: 3, rng: mulberry32(1) });
  [g.supply.weapon, g.trust] = [1, []];
  g.stack = [{ t: "arms", seat: 0, among: [1, 2] } as never];
  const h = from(g, {});
  h.apply({ kind: "anoint", seat: 2 });
  assert.equal(h.supply.weapon, 0);
});

test("a board from before 2026-12-31 finishes Resilient's repairs and Logistics Chief's placing", () => {
  const g = new Game({ players: 3, rng: mulberry32(1) });
  g.buildings[1][0] = { owner: 0, kind: "starport", damaged: false };
  [g.fresh[1][0], g.damaged[5][0]] = [1, 2];
  g.battle = { attacker: 1, defender: 0, system: 5 } as never;
  g.stack = [{ t: "muster", seat: 0, from: 3 } as never, { t: "resilient", seat: 0 } as never];
  const h = load(new Game({ players: 3, rng: mulberry32(0) }), save(g));
  const { options } = h.decision()!;
  assert.deepEqual([h.damaged[5][0], h.fresh[5][0]], [2 - h.docks(0), h.docks(0)]);
  assert.ok(options.some((c) => c.kind === "use" && c.card === "KC09"));
});

for (const [kind, make] of Object.entries(kinds))
  test(`a ${kind} game saved and loaded every 25 picks plays the same`, () => {
    for (let seed = 1; seed <= 12; seed++) {
      const game = make(mulberry32(seed));
      let twin = make(mulberry32(seed));
      const pick = mulberry32(seed + 1e6);
      for (let n = 0; n < 1500; n++) {
        const [d, e] = [game.decision(), twin.decision()];
        assert.deepEqual(e, d, `seed ${seed}, decision ${n}`);
        if (!d) break;
        const i = Math.floor(pick() * d.options.length);
        game.apply(d.options[i]);
        twin.apply(e!.options[i]);
        if (n % 25) continue;
        const board = save(twin);
        const { rng } = twin;
        twin = Object.assign(load(make(mulberry32(0)), board), { rng });
        assert.equal(save(twin), board, `seed ${seed}, decision ${n}`);
      }
    }
  });
