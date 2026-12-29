import assert from "node:assert/strict";
import { test } from "node:test";
import { Campaign } from "./campaign.ts";
import { FATED, TRY } from "./fated.ts";
import { mulberry32 } from "./game.ts";
import { NAMES } from "./players.ts";

// `fated(drop)` drops a step by name from every table at once
test("step names are unique across FATED, TRY and Medium's steps", () => {
  const names = [...Object.keys(FATED), ...Object.keys(TRY), ...NAMES];
  assert.deepEqual(
    names.filter((n, i) => names.indexOf(n) !== i),
    [],
  );
});

test("an Outlaw Founder in Act I battles only Imperial ships that keep it from control", () => {
  const g = new Campaign({ players: 3, rng: mulberry32(1) });
  Object.assign(g, { era: 1, fate: ["F2", "F1", "F3"], objective: [16, 16, 12], regent: [false, true, true] });
  const battle = { kind: "battle", defender: g.E, assault: 1, skirmish: 1, raid: 0 } as const;
  const place = (s: number, founder: number, rival: number) => {
    g.fresh[s].fill(0);
    [g.fresh[s][0], g.fresh[s][1], g.fresh[s][g.E]] = [founder, rival, 1];
  };
  place(1, 1, 2);
  place(2, 2, 1);
  const d = { seat: 0, options: [{ kind: "stop" as const }, { ...battle, system: 1 }, { ...battle, system: 2 }] };
  assert.equal(TRY.evict(g, d), 2);
  g.regent[0] = true;
  assert.equal(TRY.evict(g, d), undefined);
});
