import assert from "node:assert/strict";
import test from "node:test";
import { Campaign } from "./campaign.ts";
import { mulberry32 } from "./game.ts";
import { hard } from "./hard.ts";
import { SETUPS } from "./map.ts";
import { replay, undoTo, unseized } from "./replay.ts";
import { decisions, LEAST } from "./plays.ts";
import { point, review } from "./review.ts";

test("a game replays the same from its picks", () => {
  for (const players of [2, 3, 4]) {
    const setup = { players, seed: players * 7, bots: Array(players).fill("hard") };
    const played = replay(setup, [], { hard });
    assert.equal(played.decision, null);
    const again = replay({ ...setup, bots: Array(players).fill(false) }, played.made);
    assert.equal(again.decision, null);
    assert.equal(again.game.winner, played.game.winner);
    assert.deepEqual(
      again.game.players.map((p) => p.power),
      played.game.players.map((p) => p.power),
    );
  }
});

test("a replay stops at a person's decision", () => {
  const { decision, n, made } = replay({ players: 3, seed: 1, bots: [false, "default", "default"] }, []);
  assert.ok(decision && decision.seat === 0);
  assert.equal(made.length, n);
});

test("a campaign the bots played replays from its log", () => {
  const setup = { players: 3, seed: 3, bots: Array(3).fill("default"), campaign: true };
  const { made } = replay(setup, []);
  assert.equal(replay({ ...setup, bots: [false, false, false] }, made).n, made.length);
});

test("Campaign Kit One is each game's own choice, and its campaign replays from its log", () => {
  const setup = { players: 3, seed: 3, bots: ["default", "default", "default"], campaign: true };
  const [today, kit] = [replay(setup, []), replay({ ...setup, kit: true }, [])];
  assert.deepEqual([(today.game as Campaign).kit, (kit.game as Campaign).kit], [false, true]);
  assert.notDeepEqual(kit.made, today.made);
  assert.equal(replay({ ...setup, kit: true }, kit.made).game.winner, kit.game.winner);
});

test("a bot that throws plays as Medium", (t) => {
  t.mock.method(console, "error", () => {});
  const setup = { players: 3, seed: 1, bots: Array(3).fill("hard") };
  const thrown = replay(setup, [], {
    hard: {
      choose: () => {
        throw new Error("boom");
      },
    },
  });
  const medium = replay({ ...setup, bots: Array(3).fill("default") }, []);
  assert.deepEqual(thrown.made, medium.made);
});

test("a pick can be taken back only while it draws nothing hidden", () => {
  const setup = { players: 3, seed: 5, bots: [false, false, false] as false[] };
  const { made } = replay({ ...setup, bots: Array(3).fill("default") }, []);
  const kinds = { undoable: new Set<string>(), not: new Set<string>() };
  for (let k = 1; k <= made.length; k++) {
    const r = replay(setup, made.slice(0, k));
    const before = replay(setup, made.slice(0, k - 1));
    const kind = before.decision!.options[made[k - 1]].kind;
    kinds[undoTo(r, r.last, setup.bots)[0] === k - 1 ? "undoable" : "not"].add(kind);
  }
  assert.ok(kinds.undoable.has("move"));
  assert.ok(!kinds.undoable.has("battle"));
  assert.ok(!kinds.undoable.has("secure"));
});

test("a look at a hand with Farseers can't be taken back, even when only one Rival has a hand", () => {
  for (const players of [2, 3]) {
    const bots = Array(players).fill(false) as false[];
    let looks = 0;
    for (let seed = 1; seed <= 60 && looks < 3; seed++) {
      const { made } = replay({ players, seed, bots: Array(players).fill("default") }, []);
      const at: number[] = [];
      replay({ players, seed, bots }, made, {}, (g, d) => {
        const t = g.stack.at(-1);
        if (t?.t === "farseers" && t.of !== undefined && d.options.some((c) => c.kind === "swap")) at.push(d.seat);
        else at.push(-1);
      });
      for (const [n, seat] of at.entries()) if (seat >= 0) assert.deepEqual([++looks > 0, undoTo(replay({ players, seed, bots }, made.slice(0, n)), seat, bots)], [true, []]);
    }
    assert.ok(looks > 0, `${players} players`);
  }
});

test("a pick can't be taken back past a card you draw, a card a rival plays or a hand you peek at", () => {
  const found = new Set<string>();
  for (let seed = 1; seed <= 150; seed++) {
    const setup = { players: 2, seed, leaders: true, artifacts: seed % 2 === 0, bots: [false, false] as false[] };
    const { made } = replay({ ...setup, bots: ["default", "default"] }, []);
    const sights: Record<string, Set<unknown>>[] = [];
    const known = new Set<unknown>();
    replay(setup, made, {}, (g) => {
      const drawn = new Set(g.players[0].hand.filter((c) => !known.has(c) && !g.seen.includes(c)));
      for (const c of g.players[0].hand) known.add(c);
      const t = g.stack.at(-1);
      if (t?.t === "farseers" && t.seat === 0 && t.of !== undefined) for (const c of g.players[t.of].hand) known.add(c);
      sights.push({
        drawn,
        played: new Set(g.played.filter((x) => x.seat !== 0)),
        // a card you give away is in `peeks` too
        peeked: new Set(g.trove?.peeks.flatMap((x) => (x.by === 0 ? x.cards.filter((c) => !known.has(c)) : []))),
      });
      const n = sights.length - 1;
      const why = n && Object.keys(sights[n]).find((k) => sights[n][k].difference(sights[n - 1][k]).size);
      if (!why || (found.has(why) && n % 10)) return;
      found.add(why);
      assert.deepEqual(undoTo(replay(setup, made.slice(0, n)), 0, [false, "default"]), [], `${why} by pick ${n} of seed ${seed}`);
    });
  }
  assert.deepEqual([...found].sort(), ["drawn", "peeked", "played"]);
});

test("a campaign's guesses can't be taken back: a foil, a Clue or a search for the Haven", () => {
  const kinds = new Set<string>();
  for (let seed = 1; seed <= 12; seed++) {
    const setup = { players: 3, seed, campaign: true, bots: [false, false, false] as false[] };
    const { made } = replay({ ...setup, bots: Array(3).fill("default") }, []);
    const tells: [number, number, string][] = [];
    let n = 0;
    replay(setup, made, {}, (_, d, c) => (n++, ["foil", "clue", "guess"].includes(c.kind) && !kinds.has(c.kind) && (kinds.add(c.kind), tells.push([n, d.seat, c.kind]))));
    for (const [k, seat, kind] of tells) assert.deepEqual(undoTo(replay(setup, made.slice(0, k)), seat, setup.bots), [], kind);
  }
  assert.ok(kinds.size, "no guesses");
});

test("a table sets how far back undo goes, and any point needs one person", () => {
  const setup = { players: 3, seed: 5, bots: [false, "default", "default"] as (string | false)[] };
  const { made } = replay({ ...setup, bots: Array(3).fill("default") }, []);
  const r = replay({ ...setup, bots: [false, false, false] }, made.slice(0, 150));
  const mine = r.seats.flatMap((s, k) => (s === 0 ? [k] : [])).reverse();
  assert.ok(mine.length > undoTo(r, 0, setup.bots).length);
  assert.deepEqual(undoTo(r, 0, setup.bots, "any"), mine);
  assert.deepEqual(undoTo(r, 0, setup.bots, "off"), []);
  const friend = [false, false, "default"] as (string | false)[];
  assert.deepEqual(undoTo(r, 0, friend, "any"), undoTo(r, 0, friend, "turn"));
  const over = replay({ ...setup, bots: [false, false, false] }, made);
  assert.deepEqual(undoTo(over, 0, setup.bots, "any"), []);
});

test("a person may take back picks past bots' picks, but not past another person's", () => {
  const { made } = replay({ players: 3, seed: 5, leaders: true, bots: Array(3).fill("default") }, []);
  let past = 0;
  for (let k = 1; k <= made.length; k++) {
    const r = replay({ players: 3, seed: 5, leaders: true, bots: [false, false, false] }, made.slice(0, k));
    const withBots = undoTo(r, 0, [false, "default", "default"]);
    past += +withBots.some((j) => r.seats.slice(j + 1).some((s) => s !== 0));
    for (const j of undoTo(r, 0, [false, false, "default"])) assert.ok(!r.seats.slice(j).includes(1));
  }
  assert.ok(past > 0);
});

test("a turn's first options show without passing up seizing first", () => {
  let asked = 0;
  for (let seed = 1; seed <= 20; seed++) {
    const { made } = replay({ players: 3, seed, bots: Array(3).fill("default") }, []);
    let expected: ReturnType<typeof unseized> = null;
    replay({ players: 3, seed, bots: [] }, made, {}, (g, d, c) => {
      // Medium never seizes, so its next decision is the one shown early
      if (expected) assert.deepEqual([d.seat, d.options], [expected.decision.seat, expected.decision.options]);
      expected = c.kind === "seize" && !c.card ? unseized(g, d) : null;
      if (expected) asked++;
    });
  }
  assert.ok(asked > 100);
});

test("a review flags only a difference of 3% or more in the chance of winning, and says what did better", () => {
  const setup = { players: 3, seed: 2, bots: ["default", "default", "default"] };
  const log = replay(setup, []).made;
  const all = decisions(setup, log, 0, true);
  for (const j of [0, 40, 80]) {
    const r = review(setup, 0, all[j], log[all[j].n]);
    assert.ok(r.medium, "Medium played this seat");
    assert.ok((r.lost === 0 || r.lost >= LEAST) && (r.beat === 0 || r.beat >= LEAST));
    if (r.lost) assert.notEqual(r.best, r.chose);
    if (r.hard) assert.equal(r.beat, 0);
  }
});

test("a game's lines cover everyone's decisions, and end near the real winner and Power", () => {
  const setup = { players: 3, seed: 2, bots: ["default", "default", "default"] };
  const { made, game } = replay(setup, []);
  const all = decisions(setup, made, undefined, true);
  assert.deepEqual(new Set(all.map((a) => a.d.seat)), new Set([0, 1, 2]));
  const last = point(setup, all.at(-1)!, made[all.at(-1)!.n]);
  assert.equal(last.win.indexOf(Math.max(...last.win)), game.winner);
  last.power.forEach((p, s) => assert.ok(Math.abs(p - game.players[s].power) < 10, `${p} for ${game.players[s].power}`));
});

test("starting resources stay in a Leaders & Lore game's 2 leftmost slots, unless it was saved without `fixed`", () => {
  // "placing them in their 2 leftmost resource slots in the order shown". FAQ: "They always go in your two leftmost slots."
  const arranges = (fixed?: boolean) => {
    const out: number[] = [];
    replay({ players: 3, seed: 4, leaders: true, bots: Array(3).fill("default"), fixed }, [], {}, (g, d, c) => {
      if (c.kind === "arrange" && !g.players[d.seat].hand.length && !g.turn) out.push(d.seat);
    });
    return out;
  };
  assert.equal(arranges().length, 3);
  assert.equal(arranges(true).length, 0);
});

test("a game with a picked setup card uses that card, and replays from its picks", () => {
  for (const { name, seats } of SETUPS) {
    const setup = { players: seats.length, seed: 5, bots: seats.map(() => "default"), card: name };
    const { game, made } = replay(setup, []);
    assert.equal(game.setup.name, name);
    const again = replay({ ...setup, bots: seats.map(() => false as const) }, made);
    assert.equal(again.decision, null);
    assert.deepEqual(again.game.players, game.players);
  }
});

test("a person may make any number of proposals in a Summit, and a bot 3", () => {
  const at = (exact: boolean) => {
    const g = new Campaign({ players: 3, rng: mulberry32(1) });
    g.exact = exact;
    return g.choices({ t: "talks", seat: 0, passes: 0, made: [3, 0, 0] } as Parameters<typeof g.choices>[0])!;
  };
  const [bot, person] = [at(false), at(true)];
  assert.ok(!bot.some((c) => c.kind === "offer"));
  assert.ok(person.some((c) => c.kind === "offer"));
  assert.deepEqual(person.slice(0, bot.length), bot);
});

test("bots in a campaign make at most 3 proposals a Summit", () => {
  let most = 0;
  for (const seed of [1, 2, 3, 4]) {
    replay({ players: 3, seed, campaign: true, bots: ["default", "default", "default"] }, [], {}, (g, d, c) => {
      if (c.kind !== "offer") return;
      const t = g.stack.at(-1) as unknown as { made: number[] };
      most = Math.max(most, t.made[d.seat] + 1);
    });
  }
  assert.ok(most > 0 && most <= 3, `${most}`);
});

test("a rearrange offers people every layout, after the short list bots see", () => {
  let asked = 0;
  replay({ players: 3, seed: 1, bots: ["default", "default", "default"] }, [], {}, (g, d, c) => {
    if (c.kind !== "arrange") return;
    asked++;
    const short = Object.assign(g.clone(), { exact: false }).decision()!.options;
    const keys = d.options.map((x) => JSON.stringify(x));
    assert.deepEqual(d.options.slice(0, short.length), short);
    assert.ok(d.options.indexOf(c) < short.length);
    assert.equal(new Set(keys).size, keys.length);
    assert.ok(keys.includes(JSON.stringify({ kind: "arrange", slots: g.players[d.seat].slots })));
  });
  assert.ok(asked > 5);
});
