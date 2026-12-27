import assert from "node:assert/strict";
import { test } from "node:test";
import { mulberry32 } from "kit/rng.ts";
import { type Choice, Game } from "../game.ts";
import { changes } from "./changes.ts";
import { moving } from "./moving.ts";

const board = ({ fresh, damaged, buildings }: Game) => structuredClone({ fresh, damaged, buildings }) as Game;
const home = (g: Game) => g.fresh.findIndex((x) => x[0]);

test("each piece a pick changes is marked", () => {
  const g = new Game({ players: 3, rng: mulberry32(1), first: 0 });
  const s = home(g);
  const does = (f: () => void) => {
    const before = board(g);
    f();
    return changes(before, g, null).map(({ what, piece, damaged }) => [what, piece, damaged]);
  };
  const i = g.buildings[s].findIndex(Boolean);
  const b = g.buildings[s][i];
  assert.deepEqual(
    does(() => g.fresh[s][0]++),
    [["gain", "ship", false]],
  );
  assert.deepEqual(
    does(() => (g.fresh[s][0]--, g.damaged[s][0]++)),
    [["hit", "ship", false]],
  );
  assert.deepEqual(
    does(() => (g.fresh[s][0]++, g.damaged[s][0]--)),
    [["gain", "ship", false]],
  );
  assert.deepEqual(
    does(() => g.fresh[s][0]--),
    [["loss", "ship", false]],
  );
  assert.deepEqual(
    does(() => (g.buildings[s][i] = { ...b!, damaged: true })),
    [["hit", b!.kind, true]],
  );
  assert.deepEqual(
    does(() => (g.buildings[s][i] = null)),
    [["loss", b!.kind, true]],
  );
  assert.deepEqual(
    does(() => (g.buildings[s][i] = b)),
    [["gain", b!.kind, false]],
  );
});

test("a move marks none of the ships it carries", () => {
  let moves = 0;
  for (let seed = 1; seed <= 8; seed++) {
    const g = new Game({ players: 3, rng: mulberry32(seed) });
    const rng = mulberry32(seed);
    for (let d = g.decision(), i = 0; d && i < 2000; d = g.decision(), i++) {
      const c: Choice = d.options[Math.floor(rng() * d.options.length)];
      const [before, m] = [board(g), moving(g, d.seat, c)];
      g.apply(c);
      if (!m) continue;
      moves++;
      assert.deepEqual(changes(before, g, m), []);
    }
  }
  assert.ok(moves > 100);
});
