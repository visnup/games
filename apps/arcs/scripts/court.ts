/**
 * Plays games with `--test` in every seat and reports how players use the Court: secures and
 * influences per player per game, each card's secures and its holder's win rate, and each action
 * card's plays by mode and the player's win rate.
 */
import { parseArgs } from "node:util";
import { Game, mulberry32 } from "../src/game.ts";
import { hard } from "../src/hard.ts";
import { defaultPolicy } from "../src/players.ts";
import { COURT } from "../src/court.ts";

const { values: args } = parseArgs({ options: { n: { type: "string", default: "500" }, players: { type: "string", default: "4" }, test: { type: "string", default: "hard" } } });
const policy = args.test === "hard" ? hard : defaultPolicy;
const n = Number(args.n);
const players = Number(args.players);
const rng = mulberry32(1);
const secured = new Map<string, { k: number; wins: number }>();
const held = new Map<string, { k: number; wins: number }>();
const plays = new Map<string, { k: number; wins: number }>();
let secures = 0;
let influences = 0;
let guilds = 0;
let winnerGuilds = 0;
const bump = (m: Map<string, { k: number; wins: number }>, key: string, win: boolean) => {
  const x = m.get(key) ?? { k: 0, wins: 0 };
  x.k++;
  x.wins += +win;
  m.set(key, x);
};
for (let i = 0; i < n; i++) {
  const g = new Game({ players, rng, policies: policy });
  const log: [number, string, string][] = [];
  for (let d = g.decision(); d; d = g.decision()) {
    const c = d.options[policy.choose(g, d)];
    if (c.kind === "secure") log.push([d.seat, "secure", g.court[c.card].card.id]);
    if (c.kind === "influence") influences++;
    if (c.kind === "lead") log.push([d.seat, "play", `${c.card.suit} ${c.card.number} lead${c.declare ? " declare" : ""}`]);
    if (c.kind === "play") log.push([d.seat, "play", `${c.card.suit} ${c.card.number} ${c.mode}`]);
    g.apply(c);
  }
  for (const [seat, what, key] of log) {
    if (what === "secure") secures++;
    bump(what === "secure" ? secured : plays, key, g.winner === seat);
  }
  for (const p of g.players) {
    guilds += p.guild.length;
    if (g.winner === p.seat) winnerGuilds += p.guild.length;
    for (const c of p.guild) bump(held, c.id, g.winner === p.seat);
  }
}
const fair = 100 / players;
console.log(`${args.test}, ${n} games of ${players} (a fair share is ${fair.toFixed(1)}%)`);
console.log(
  `per player per game: ${(secures / n / players).toFixed(2)} secures, ${(influences / n / players).toFixed(2)} influences, ${(guilds / n / players).toFixed(2)} Guild cards held at the end (the winner ${(winnerGuilds / n).toFixed(2)})`,
);
console.log("\nCourt card: secures a game, the securer's win rate, and the holder's at the end");
const name = (id: string) => COURT.find((c) => c.id === id)!.name;
for (const [id, x] of [...secured].sort((a, b) => b[1].wins / b[1].k - a[1].wins / a[1].k)) {
  const h = held.get(id);
  console.log(`${(x.k / n).toFixed(2).padStart(5)} ${((100 * x.wins) / x.k).toFixed(0).padStart(4)}% ${h ? ((100 * h.wins) / h.k).toFixed(0).padStart(4) + "%" : "    -"}  ${name(id)}`);
}
console.log("\naction card and mode: plays a game, the player's win rate");
for (const [k, x] of [...plays].filter(([, x]) => x.k >= n / 10).sort((a, b) => b[1].wins / b[1].k - a[1].wins / a[1].k))
  console.log(`${(x.k / n).toFixed(2).padStart(5)} ${((100 * x.wins) / x.k).toFixed(0).padStart(4)}%  ${k}`);
