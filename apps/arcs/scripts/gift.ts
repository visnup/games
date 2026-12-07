/**
 * What holding each Guild card is worth to Hard. Each game plays Hard in every seat to the start of
 * a random chapter, takes a random Guild card out of the Court deck, and plays on twice from there
 * on the same dice: once with the card gone, once with a random seat holding it. The difference in
 * that seat's wins and Power margin is the card's worth, by chapter, since the gift is random.
 * `node scripts/gift.ts --players 4 --n 200000`
 */
import { parseArgs } from "node:util";
import { parallel } from "kit/parallel.ts";
import { COURT, courtName } from "../src/court.ts";
import { Game, mulberry32 } from "../src/game.ts";
import { hard } from "../src/hard.ts";

type Tally = Record<string, number>;

function finish(g: Game, seat: number, id: string | null, t: Tally, key: string) {
  for (let d = g.decision(); d; d = g.decision()) {
    const c = d.options[hard.choose(g, d)];
    if (id && d.seat === seat && c.kind === "prelude" && c.card === id) t[`${key}|uses`] = (t[`${key}|uses`] ?? 0) + 1;
    g.apply(c);
  }
  return [+(g.winner === seat), g.margin(seat)];
}

export function gifts(players: number, seed: number, n: number): Tally {
  const rng = mulberry32(seed);
  const t: Tally = {};
  const add = (k: string, x: number) => (t[k] = (t[k] ?? 0) + x);
  for (let i = 0; i < n; i++) {
    const chapter = 1 + Math.floor(rng() * 3);
    const g = new Game({ players, rng, policies: hard });
    try {
      let d = g.decision();
      for (; d && g.chapter < chapter; d = g.decision()) g.apply(d.options[hard.choose(g, d)]);
      const guild = g.courtDeck.filter((c) => c.kind === "guild");
      if (!d || !guild.length) continue;
      const card = guild[Math.floor(rng() * guild.length)];
      const seat = Math.floor(rng() * players);
      g.courtDeck = g.courtDeck.filter((c) => c !== card);
      const dice = Math.floor(rng() * 2 ** 31);
      const without = g.clone();
      const withCard = g.clone();
      without.rng = mulberry32(dice);
      withCard.rng = mulberry32(dice);
      withCard.players[seat].guild.push(card);
      const key = `${card.id}|${chapter}`;
      const [w0, m0] = finish(without, seat, null, t, key);
      const [w1, m1] = finish(withCard, seat, card.id, t, key);
      add(`${key}|n`, 1);
      add(`${key}|win`, w1 - w0);
      add(`${key}|win2`, (w1 - w0) ** 2);
      add(`${key}|margin`, m1 - m0);
      add(`${key}|margin2`, (m1 - m0) ** 2);
      add(`${key}|kept`, +withCard.players[seat].guild.includes(card));
    } catch {
      continue;
    }
  }
  return t;
}

if (import.meta.main) {
  const { values: args } = parseArgs({ options: { n: { type: "string", default: "20000" }, players: { type: "string", default: "4" } } });
  const players = Number(args.players);
  const t = await parallel<Tally>(import.meta.url, "gifts", [players], Number(args.n), (a, b) => {
    for (const [k, v] of Object.entries(b)) a[k] = (a[k] ?? 0) + v;
    return a;
  });
  const get = (k: string) => t[k] ?? 0;
  const se = (key: string, x: string) => {
    const k = get(`${key}|n`);
    const m = get(`${key}|${x}`) / k;
    return Math.sqrt((get(`${key}|${x}2`) / k - m * m) / k);
  };
  console.log(`${args.n} games of ${players}: a Guild card given at the start of chapter 1, 2 or 3, against the card out of the game`);
  console.log("card                        chapter   games   win (±2se)       margin (±2se)  uses  kept");
  const rows: [string, number][] = [];
  for (const c of COURT.filter((c) => c.kind === "guild"))
    for (const ch of [1, 2, 3]) {
      const key = `${c.id}|${ch}`;
      const k = get(`${key}|n`);
      if (!k) continue;
      const win = (100 * get(`${key}|win`)) / k;
      rows.push([
        `${courtName(c.id).padEnd(28)}${String(ch).padStart(7)}${String(k).padStart(8)}  ${win >= 0 ? "+" : ""}${win.toFixed(1).padStart(5)} (${(200 * se(key, "win")).toFixed(1)})   ${(get(`${key}|margin`) / k).toFixed(2).padStart(6)} (${(2 * se(key, "margin")).toFixed(2)})  ${(get(`${key}|uses`) / k).toFixed(1).padStart(4)}  ${((100 * get(`${key}|kept`)) / k).toFixed(0).padStart(3)}%`,
        win,
      ]);
    }
  for (const [r] of rows) console.log(r);
  const all = ["n", "win", "margin"].map((x) => Object.entries(t).reduce((a, [k, v]) => a + (k.endsWith(`|${x}`) ? v : 0), 0));
  console.log(`\nall: ${all[0]} games, ${((100 * all[1]) / all[0]).toFixed(2)} points of win rate and ${(all[2] / all[0]).toFixed(2)} Power of margin a card`);
}
