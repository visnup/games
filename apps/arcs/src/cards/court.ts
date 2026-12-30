// The Court cards of the base game and the campaign, as the campaign plays them.
import { AMBITIONS } from "../cards.ts";
import type { CampaignTask } from "../campaign.ts";
import { cluster, RESOURCES, SYSTEMS, TYPE } from "../map.ts";
import { prints, type Rule } from "./rule.ts";

export const COURT_RULES: Record<string, Rule> = {
  // Mass Uprising
  BC26: {
    secured(g, seat, card) {
      g.stack.push({ t: "uprising", seat });
      g.ditch(card);
    },
    crisis(g, card) {
      // every damaged ship
      for (let o = 0; o <= g.E; o++)
        g.report(
          `${card.id} destroys ${o}'s damaged ships`,
          g.damaged.map((x) => x[o]),
        );
      for (let s = 0; s < g.fresh.length; s++)
        for (let o = 0; o <= g.E; o++) {
          g.perish(o, g.damaged[s][o]);
          g.damaged[s][o] = 0;
        }
      g.bury(g.leave(card));
    },
  },
  // Outrage Spreads
  BC28: {
    secured(g, seat, card) {
      g.stack.push({ t: "spreads", seat });
      g.ditch(card);
    },
    crisis(g, card) {
      const r = TYPE[g.rolled.cluster * 4 + g.rolled.symbol]!;
      g.ditch(g.leave(card));
      for (const seat of g.order()) g.outrage(seat, r, null);
    },
  },
  // Call to Action
  BC31: {
    secured(g, seat, card) {
      g.players[seat].hand.push(...g.facedown(1).splice(0, 1));
      g.ditch(card);
    },
    crisis(g, card) {
      // the most resources, first in turn order on a tie
      const wealth = (seat: number) => RESOURCES.reduce((x, r) => x + g.owned(seat, r), 0);
      const seat = g.order().reduce((a, b) => (wealth(b) > wealth(a) ? b : a));
      g.players[seat].hand.push(...g.facedown(1).splice(0, 1));
      g.ditch(g.leave(card));
    },
  },
  // Populist Demands
  CC11: {
    secured(g, seat, card) {
      if (g.markers.some((m) => !m.box)) g.stack.push({ t: "declare", seat, ambitions: AMBITIONS });
      g.bury(card);
    },
    crisis(g) {
      const m = g.markers.filter((m) => m.box).sort((a, b) => b.first - a.first)[0];
      if (!m) return;
      g.log?.(`the ${m.first}/${m.second} marker on ${m.box} returns to the Available Ambitions`);
      m.box = null;
    },
  },
  CC12: prints(
    // Council Intrigue
    {
      secured(g, seat, card, loyal) {
        g.convene();
        g.stack.push({ t: "agents", seat, n: loyal });
        g.bury(card);
      },
      crisis(g, card) {
        // its agents go to the Imperial Council, and its spot refills
        const i = g.court.findIndex((c) => c.card === card) + +(g.tucked !== null);
        g.convene();
        const [{ agents }] = g.court.splice(
          g.court.findIndex((c) => c.card === card),
          1,
        );
        const council = g.court.find((c) => c.card.kind === "council")!;
        agents.forEach((k, owner) => (council.agents[owner] += k));
        g.bury(card);
        g.refill(i);
      },
    },
    // Guild Conspiracy
    {
      secured(g, seat, card) {
        if (g.canSeize(seat)) g.seizes(seat);
        // in place of the secure's refill
        const k = g.stack.findLastIndex((x) => x.t === "refill");
        const [{ i }] = g.stack.splice(k, 1) as Extract<CampaignTask, { t: "refill" }>[];
        g.conspire(i, card);
      },
      crisis(g, card) {
        const i = g.court.findIndex((c) => c.card === card);
        // an attached card slides down with the agents (rule 13.2.4)
        if (g.attachments.some((x) => x.under === card)) return g.shuffleIn(g.remove(i));
        const [{ agents }] = g.court.splice(i, 1);
        g.disperse(agents);
        g.conspire(i, card);
      },
    },
  ),
  CC13: prints(
    // Diplomatic Fiasco
    {
      secured(g, seat, card) {
        g.each((rival) => rival !== seat && { t: "fiasco", seat: rival });
        g.bury(card);
      },
      crisis(g, card) {
        g.bury(g.leave(card));
        g.each((seat) => ({ t: "fiasco", seat }));
      },
    },
    // Campaign Kit One's print
    {
      secured(g, seat, card) {
        const rivals = g.order().filter((s) => s !== seat && (g.players[s].agents || g.court.some((c) => c.agents[s])));
        if (rivals.length) g.stack.push({ t: "poach", seat, rivals });
        g.bury(card);
      },
      crisis: (g) => g.each((seat) => g.favors[seat].some(Boolean) && { t: "forfeit", seat }),
    },
  ),
  CC14: prints(
    // Song of Freedom
    {
      secured(g, seat, card) {
        g.shuffleIn(card);
        g.stack.push({ t: "song", seat });
      },
      crisis: (g) => void g.stack.push({ t: "anthem", seat: g.ahead()[0] }),
    },
    // Free States Revolt: free a city they control for its resources
    {
      secured(g, seat, card) {
        g.stack.push({ t: "song", seat });
        g.bury(card);
      },
      crisis: (g) => void (g.first !== null && g.stack.push({ t: "anthem", seat: g.first })),
    },
  ),
  // Blight Looms: ships in a system, 1 for each Blight in its cluster
  CC15: {
    secured(g, seat, card) {
      g.stack.push({ t: "looms", seat });
      g.bury(card);
    },
    crisis(g, card) {
      const c = g.rolled.cluster;
      g.report(
        `${card.id} repairs ${g.B}'s ships`,
        g.damaged.map((x, s) => (s < SYSTEMS && cluster(s) === c ? x[g.B] : 0)),
      );
      const before = g.damaged.map((x) => x[g.B]);
      for (let s = c * 4; s < c * 4 + 4; s++) [g.fresh[s][g.B], g.damaged[s][g.B]] = [g.ships(s, g.B), 0];
      for (let s = g.rolled.symbol; s < SYSTEMS; s += 4) if (!g.fresh[s][g.B] && !g.damaged[s][g.B]) g.infest(s, 1, true);
      g.report(
        `${card.id} places ${g.B}'s damaged ships`,
        g.damaged.map((x, s) => (s < SYSTEMS && cluster(s) === c ? x[g.B] : x[g.B] - before[s])),
      );
      g.bury(g.leave(card));
    },
  },
};
