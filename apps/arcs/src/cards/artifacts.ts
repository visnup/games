// The artifacts, and the Fated Leaders' cards that give a power.
import { type Game, SHIP } from "../game.ts";
import { type Resource, RESOURCES } from "../map.ts";
import type { Power, Rule } from "./rule.ts";

/** Crystal Egg and Soul Waters, for the resource `r`. */
const reaps = (r: Resource, says: string): Power<Game> => ({
  says,
  on: "declare",
  offers: (g, t, id, out) => g.offers({ t: "reap", seat: t.seat, r, n: 1 }) && out.push({ kind: "use", card: id }),
  does(g, t, c) {
    g.shed(c.card);
    g.stack.push({ t: "reap", seat: t.seat, r, n: g.chapter });
  },
});

export const ARTIFACT_RULES: Record<string, Rule<Game>> = {
  // Jade Box
  KA01: {
    powers: [
      {
        says: "When you declare an ambition, add a resource from the supply to Jade Box.",
        on: "declare",
        must: true,
        offers(g, t, id, out) {
          for (const resource of RESOURCES) if (g.supply[resource]) out.push({ kind: "use", card: id, resource });
        },
        does(g, t, c) {
          g.supply[c.resource!]--;
          g.artifact(c.card)!.resources.push(c.resource!);
          g.log?.(`${t.seat} adds ${c.resource} to KA01`);
        },
      },
    ],
  },
  // Hegemon's Scepter
  KA02: {
    powers: [
      {
        says: "When you declare an ambition, you may discard this to clear all your Outrage, then influence a number of times up to the Chapter.",
        on: "declare",
        offers: (g, t, id, out) => out.push({ kind: "use", card: id }),
        does(g, t, c) {
          g.shed(c.card);
          g.calm(t.seat);
          g.stack.push({ t: "lobby", seat: t.seat, n: g.chapter });
        },
      },
    ],
  },
  // Void Key
  KA03: {
    powers: [
      {
        says: "When you seize the initiative, you may discard this to damage all ships. (Even yours! Take Rival ships you destroy as Trophies.)",
        on: "seize",
        offers: (g, t, id, out) => out.push({ kind: "use", card: id }),
        does(g, { seat }, c) {
          g.shed(c.card);
          for (let s = 0; s < g.fresh.length; s++)
            for (const { seat: owner } of g.players) {
              const lost = g.damaged[s][owner];
              g.damaged[s][owner] = g.fresh[s][owner];
              g.fresh[s][owner] = 0;
              if (g.sink(s, owner, lost)) continue;
              if (owner === seat) g.restore(owner, SHIP, lost);
              else g.mount(seat, owner, SHIP, lost);
            }
        },
      },
    ],
  },
  // The Monolith
  KA04: {
    powers: [
      {
        says: "When you declare an ambition, reveal and tuck the bottom Guild card from the Court deck here, keeping its suit visible, or scrap this to take its tucked Guild cards.",
        on: "declare",
        must: true,
        offers(g, t, id, out) {
          if (g.courtDeck.some((c) => c.kind === "guild")) out.push({ kind: "use", card: id });
          out.push({ kind: "use", card: id, scrap: true });
        },
        does(g, { seat }, c) {
          const a = g.artifact(c.card)!;
          if (c.scrap) {
            g.shed(a.id);
            g.players[seat].guild.push(...a.tucked);
            return;
          }
          const [card] = g.courtDeck.splice(
            g.courtDeck.findLastIndex((x) => x.kind === "guild"),
            1,
          );
          a.tucked.push(card);
          g.log?.(`${seat} tucks ${card.id}`);
        },
      },
    ],
  },
  // Crystal Egg and Soul Waters
  KA05: { powers: [reaps("relic", "When you declare an ambition, you may discard this to gain or steal Relics up to the Chapter number.")] },
  KA06: { powers: [reaps("psionic", "When you declare an ambition, you may discard this to gain or steal Psionic up to the Chapter number.")] },
  // Emperor's Writ
  KA08: {
    powers: [
      {
        says: "Once per game, when you declare an ambition, you may place the marker here",
        on: "declare",
        offers: (g, t, id, out) => !g.artifact(id)!.used && t.marker !== undefined && g.markers[t.marker].box && out.push({ kind: "use", card: id }),
        does(g, t, c) {
          const a = g.artifact(c.card)!;
          a.used = true;
          const m = g.markers[t.marker!];
          g.log?.(`the ${m.first}/${m.second} marker on ${m.box} moves to KA08`);
          [m.box, m.on] = [null, a.id];
        },
      },
    ],
  },
  // Glass Diadem
  KA11: {
    powers: [
      {
        says: "When you declare an ambition, you may discard this to return Trophies or Captives equal to the Chapter number from one Rival.",
        on: "declare",
        offers(g, { seat }, id, out) {
          for (const q of g.players) if (q.seat !== seat && (g.trophied(q) || g.count("tyrant", q.seat))) out.push({ kind: "use", card: id, target: q.seat });
        },
        does(g, t, c) {
          g.shed(c.card);
          g.stack.push({ t: "repatriate", seat: t.seat, from: c.target!, n: g.chapter });
        },
      },
    ],
  },
  // Evergreen Vaults
  FL14: {
    powers: [
      {
        says: "When you declare an ambition, you may place any number of Material or Fuel from your resource slots into your Captives (but not the reverse).",
        on: "declare",
        offers(g, { seat }, id, out) {
          const { slots } = g.players[seat];
          const [material, most] = (["material", "fuel"] as const).map((r) => slots.filter((x) => x === r).length);
          for (let count = 0; count <= material; count++)
            for (let fuel = 0; fuel <= most; fuel++) {
              const ways = g.mixes(seat, "material", count).flatMap((x) => g.mixes(seat, "fuel", fuel).map((y) => [...x, ...y]));
              if (count + fuel) for (const way of ways) out.push({ kind: "use", card: id, count, fuel, ...(ways.length > 1 && { slots: way }) });
            }
        },
        does(g, { seat }, c) {
          const crates = g.trove!.crates![seat];
          if (c.slots) return void crates.push(...c.slots.map((slot) => g.vacate(seat, slot)));
          for (const [r, k] of [
            ["material", c.count!],
            ["fuel", c.fuel!],
          ] as const)
            for (let i = 0; i < k; i++) {
              g.part(seat, r);
              crates.push(r);
            }
        },
      },
    ],
  },
};
