import assert from "node:assert/strict";
import { test } from "node:test";
import { mulberry32 } from "kit/rng.ts";
import { type Choice, Game } from "../game.ts";
import type { Resource } from "../map.ts";
import { changes, crossing, steps } from "./changes.ts";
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

test("a tax, an influence, a secure and a steal each cross the page", () => {
  const seen: Record<string, number> = {};
  for (let seed = 1; seed <= 12; seed++) {
    const g = new Game({ players: 3, rng: mulberry32(seed) });
    const rng = mulberry32(seed);
    for (let d = g.decision(), i = 0; d && i < 2000; d = g.decision(), i++) {
      const c = d.options[Math.floor(rng() * d.options.length)];
      const before = structuredClone({ court: g.court, players: g.players, supply: g.supply, turn: g.turn }) as Game;
      g.apply(c);
      const x = crossing(before, g, d.seat, c).find((x) => !x.to.startsWith("spent") && !x.to.startsWith("supply"));
      if (!x || c.kind === "arrange") continue;
      seen[c.kind] = (seen[c.kind] ?? 0) + 1;
      assert.equal("resource" in x.piece, c.kind === "tax" || c.kind === "steal");
      if ("card" in x.piece) assert.ok(g.players[d.seat].guild.includes(x.piece.card));
      if (c.kind === "steal" && "resource" in x.piece) assert.equal(x.piece.resource, before.players[c.from].slots[c.slot]);
    }
  }
  assert.deepEqual(Object.keys(seen).sort(), ["influence", "secure", "steal", "tax"]);
});

test("a taken card crosses to its new owner", () => {
  const g = new Game({ players: 3, rng: mulberry32(1) });
  const card = g.court.find((x) => x.card.id.startsWith("BC"))!.card;
  g.players[1].guild.push(card);
  const before = structuredClone({ court: g.court, players: g.players, supply: g.supply, turn: g.turn }) as Game;
  g.players[0].guild.push(g.players[1].guild.pop()!);
  assert.deepEqual(crossing(before, g, 0, { kind: "take", from: 1, card: 0 }), [{ from: `guild ${card.id}`, to: `guild ${card.id}`, piece: { card } }]);
});

test("a resource spent in the Prelude waits on the played card, then returns to the supply", () => {
  let [spent, returned, straight] = [0, 0, 0];
  for (let seed = 1; seed <= 12; seed++) {
    const g = new Game({ players: 3, rng: mulberry32(seed) });
    const rng = mulberry32(seed);
    for (let d = g.decision(), i = 0; d && i < 2000; d = g.decision(), i++) {
      const c = d.options[Math.floor(rng() * d.options.length)];
      const before = structuredClone({ court: g.court, players: g.players, supply: g.supply, turn: g.turn }) as Game;
      g.apply(c);
      const xs = crossing(before, g, d.seat, c);
      const [was, is] = [before.turn?.spent ?? [], g.turn?.spent ?? []];
      const carried = (to: string, from: string) => xs.filter((x) => x.to.startsWith(to) && x.from.startsWith(from)).map((x) => "resource" in x.piece && x.piece.resource);
      if (c.kind === "spend") {
        spent++;
        assert.deepEqual(xs, [{ from: `resource ${d.seat} ${c.slot}`, to: `spent ${was.length}`, piece: { resource: before.players[d.seat].slots[c.slot] } }]);
      }
      if (was.length && !is.length) {
        returned++;
        assert.deepEqual(carried("supply", "spent"), was);
      } else assert.deepEqual(carried("supply", "spent"), []);
      straight += carried("supply", "resource").length;
    }
  }
  assert.ok(spent > 50 && returned > 50 && straight > 0, `${spent} ${returned} ${straight}`);
});

test("a rearranged resource crosses from its old slot to its new one", () => {
  const g = new Game({ players: 3, rng: mulberry32(1) });
  const does = (from: (Resource | null)[], to: (Resource | null)[]) => {
    g.players[1].slots = from;
    const before = structuredClone({ court: g.court, players: g.players, supply: g.supply, turn: g.turn }) as Game;
    g.players[1].slots = to;
    return crossing(before, g, 1, { kind: "arrange", slots: to }).map((x) => [x.from, x.to, "resource" in x.piece && x.piece.resource]);
  };
  assert.deepEqual(does(["fuel", "relic", null], ["relic", "fuel", null]), [
    ["resource 1 1", "resource 1 0", "relic"],
    ["resource 1 0", "resource 1 1", "fuel"],
  ]);
  // like resources stay put
  assert.deepEqual(does(["fuel", "fuel", null, "relic"], ["fuel", "relic", "fuel", null]), [
    ["resource 1 3", "resource 1 1", "relic"],
    ["resource 1 1", "resource 1 2", "fuel"],
  ]);
  // one that had no slot has nowhere to cross from
  assert.deepEqual(does(["fuel"], ["relic"]), []);
});

test("a take and the rearrange after it cross as one", () => {
  let [taken, slid] = [0, 0];
  for (let seed = 1; seed <= 24; seed++) {
    const g = new Game({ players: 3, rng: mulberry32(seed) });
    const rng = mulberry32(seed);
    let last = null as { before: Game; seat: number; c: Choice } | null;
    for (let d = g.decision(), i = 0; d && i < 2000; d = g.decision(), i++) {
      const c = d.options[Math.floor(rng() * d.options.length)];
      const before = structuredClone({ court: g.court, players: g.players, supply: g.supply, turn: g.turn }) as Game;
      g.apply(c);
      if (c.kind === "arrange" && last?.seat === d.seat && (last.c.kind === "tax" || last.c.kind === "steal")) {
        const [was, is] = [last.before.players[d.seat].slots, g.players[d.seat].slots];
        const xs = crossing(last.before, g, d.seat, last.c).filter((x) => x.to.startsWith(`resource ${d.seat}`));
        const [own, others] = [xs.filter((x) => x.from.startsWith(`resource ${d.seat}`)), xs.filter((x) => !x.from.startsWith(`resource ${d.seat}`))];
        // every slot with something new in it gets one piece: the one taken, or one that slid
        assert.deepEqual(xs.map((x) => x.to).sort(), is.flatMap((r, k) => (r && r !== was[k] ? [`resource ${d.seat} ${k}`] : [])).sort());
        assert.equal(others.length, 1);
        for (const x of xs) assert.equal("resource" in x.piece && x.piece.resource, is[Number(x.to.split(" ")[2])]);
        taken++;
        slid += own.length;
      }
      last = { before, seat: d.seat, c };
    }
  }
  assert.ok(taken > 50 && slid > 10, `${taken} ${slid}`);
});

test("what follows a pick steps through the map one place at a time", () => {
  const g = new Game({ players: 3, rng: mulberry32(1), first: 0 });
  const boards = [board(g)];
  const then = (f: () => void) => (f(), boards.push(board(g)));
  then(() => g.fresh[3][0]++);
  then(() => g.fresh[3][1]++); // the same system
  then(() => {});
  then(() => g.fresh[7][0]++);
  then(() => (g.fresh[3][0]--, g.fresh[7][0]--)); // both at once
  assert.deepEqual(steps(boards), [boards[3], boards[4]]);
  assert.deepEqual(steps(boards.slice(0, 4)), []);
  assert.deepEqual(steps([]), []);
});
