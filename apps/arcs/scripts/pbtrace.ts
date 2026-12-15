// The Planet Breaker's Act II, chapter by chapter, under a test player. Run from apps/arcs.
import { shuffle } from "kit/rng.ts";
import { Campaign, READY } from "../src/campaign.ts";
import { fated } from "../src/fated.ts";
import { mulberry32, type Policy } from "../src/game.ts";
import { player } from "../scripts/campaign.ts";

const n = Number(process.argv[2] ?? 300);
const test = player(process.argv[3] ?? "fated");
const bot = fated();
const t: Record<string, number> = {};
const tally = (k: string, v = 1) => (t[k] = (t[k] ?? 0) + v);
let runs = 0;
for (let i = 0; i < n; i++) {
  const players = 3 + (i % 2);
  const seat = Math.floor(i / 2) % players;
  const pick: Policy = {
    choose: (g, d) => {
      const k = d.options.findIndex((c) => c.kind === "fate" && c.fate === "F11");
      return k >= 0 ? k : bot.choose(g, d);
    },
  };
  const rng = mulberry32(i);
  const g = new Campaign({ players, rng, fates: shuffle(READY.slice(), rng).slice(0, players), policies: Array.from({ length: players }, (_, s) => (s === seat ? pick : bot)) });
  try {
    let d = g.decision();
    for (; d && g.era < 2; d = g.decision()) g.apply(d.options[g.policies[d.seat].choose(g, d)]);
    if (!d || g.fate[seat] !== "F11") continue;
    g.policies = g.policies.map((_, s) => (s === seat ? test : bot));
    runs++;
    let ch = g.chapter;
    const end = () => {
      tally(`ch${ch} hammers`, g.hammers);
      tally(`ch${ch} fragments controlled`, g.fragments.filter((s) => g.controls(s, seat)).length);
      tally(`ch${ch} fragments left`, g.fragments.length);
      tally(`ch${ch} hammer placed`, +(g.hammer !== null));
    };
    for (; d && g.era === 2; d = g.decision()) {
      if (g.chapter !== ch) {
        end();
        ch = g.chapter;
      }
      const k = g.policies[d.seat].choose(g, d);
      const o = d.options[k];
      if (d.seat === seat) {
        for (const kind of ["fragment", "prepare", "breakWorld", "battle"])
          if (d.options.some((x) => x.kind === kind)) {
            tally(`${kind} offered`);
            if (o.kind === kind) tally(`${kind} taken`);
          }
        if (d.options.some((x) => x.kind === "move")) tally("move decisions");
      }
      g.apply(o);
    }
    end();
  } catch (e) {
    console.error(e);
  }
}
console.log(JSON.stringify({ runs, t }, null, 1));
