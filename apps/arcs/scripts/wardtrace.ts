// Where a Warden's Act II steps come from, under a test player. Run from apps/arcs.
import { shuffle } from "kit/rng.ts";
import { Campaign, READY } from "../src/campaign.ts";
import { fated } from "../src/fated.ts";
import { mulberry32, type Policy } from "../src/game.ts";
import { player } from "../scripts/campaign.ts";

const n = Number(process.argv[2] ?? 300);
const test = player(process.argv[3] ?? "fated");
const bot = fated();
const ends: Record<string, number> = {};
const tally = (k: string, v = 1) => (ends[k] = (ends[k] ?? 0) + v);
let runs = 0;
let done = 0;
for (let i = 0; i < n; i++) {
  const players = 3 + (i % 2);
  const seat = Math.floor(i / 2) % players;
  const pick: Policy = {
    choose: (g, d) => {
      const k = d.options.findIndex((c) => c.kind === "fate" && c.fate === "F16");
      return k >= 0 ? k : bot.choose(g, d);
    },
  };
  const rng = mulberry32(i);
  const g = new Campaign({ players, rng, fates: shuffle(READY.slice(), rng).slice(0, players), policies: Array.from({ length: players }, (_, s) => (s === seat ? pick : bot)) });
  try {
    let d = g.decision();
    for (; d && g.era < 2; d = g.decision()) g.apply(d.options[g.policies[d.seat].choose(g, d)]);
    if (!d || g.fate[seat] !== "F16") continue;
    g.policies = g.policies.map((_, s) => (s === seat ? test : bot));
    runs++;
    let ch = g.chapter;
    const end = () => {
      const lords = g.seats.filter((_, c) => g.lord(c) === seat).length;
      const held = g.seats.filter((x) => x && g.holds(x[0], seat)).length;
      let cities = 0;
      g.seats.forEach((_, c) => {
        if (g.lord(c) === seat) for (let s = 4 * c; s < 4 * c + 4; s++) cities += g.buildings[s].filter((b) => b?.kind === "city").length;
      });
      tally(`ch${ch} fiefs`, lords);
      tally(`ch${ch} seats held`, held);
      tally(`ch${ch} fief cities`, cities);
      tally(`ch${ch} my cities`, g.players[seat].cities === undefined ? 0 : 0);
      const where = g.players[seat].lore.includes("F1602") ? "mine" : g.players.some((p) => p.lore.includes("F1602")) ? "rival" : g.attachments.some((x) => x.card.id === "F1602") ? "attached" : "gone";
      tally(`ch${ch} claims ${where}`);
    };
    for (; d && g.era === 2; d = g.decision()) {
      if (g.chapter !== ch) {
        end();
        ch = g.chapter;
      }
      const k = g.policies[d.seat].choose(g, d);
      const o = d.options[k];
      if (d.seat === seat) {
        if (d.options.some((x) => x.kind === "fief")) {
          tally("fief offered");
          if (o.kind === "fief") tally(o.system === undefined ? "fief taken, no seat" : "fief taken, seat");
        }
        if (d.options.some((x) => x.kind === "tax")) tally("tax decisions");
        if (d.options.some((x) => x.kind === "secure" && g.attachments.some((a) => a.card.id === "F1602" && a.under === g.court[x.card]?.card))) {
          tally("claims securable");
          if (o.kind === "secure" && g.attachments.some((a) => a.card.id === "F1602" && a.under === g.court[o.card]?.card)) tally("claims secured");
        }
      } else if (o.kind === "secure" && g.attachments.some((a) => a.card.id === "F1602" && a.under === g.court[o.card]?.card)) tally("rival secured claims");
      g.apply(o);
    }
    if (g.era === 2) end();
    else end();
    done += +!g.objective[seat];
  } catch (e) {
    console.error(e);
  }
}
console.log(JSON.stringify({ runs, done, ends }, null, 1));
