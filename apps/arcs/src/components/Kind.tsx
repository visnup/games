import type { FunctionReturnType } from "convex/server";
import type { api } from "../../convex/_generated/api";
import { FEATURES } from "../features.ts";
import { POLITICS } from "../politics.ts";

type Game = Partial<Pick<NonNullable<FunctionReturnType<typeof api.usage.tables>[number]>, "campaign" | "leaders" | "lores" | "kit" | "halls" | "vaults" | "artifacts" | "politics" | "feature" | "card">>;

/** A length of `ms` in its two largest units: "42m", "1h 5m" or "2d 3h". */
export function length(ms: number) {
  const m = Math.round(ms / 60e3);
  if (!(m > 0)) return "";
  const [d, h] = [Math.floor(m / 1440), Math.floor(m / 60) % 24];
  return d ? `${d}d ${h}h` : h ? `${h}h ${m % 60}m` : `${m}m`;
}

/** "Base", "Leaders & Lore", "Leaders & 3 Lore" or "Campaign". */
export const kind = ({ campaign, leaders, lores = 1 }: Game) => (campaign ? "Campaign" : leaders ? (lores > 1 ? `Leaders & ${lores} Lore` : "Leaders & Lore") : "Base");

/** What a game was set to play with beyond its kind, like "Fated Leaders" or "Bloody Politics". */
const extras = ({ kit, halls, vaults, artifacts, politics, feature, card }: Game) => [
  ...(card ? [card.replace(/^\d Player /, "")] : []),
  ...(vaults ? ["Scavengers & Scouts"] : []),
  ...(artifacts ? ["Fated Leaders"] : []),
  ...(politics ? [POLITICS.find((x) => x.id === politics)?.name ?? "Random Politics"] : []),
  ...(feature ? [FEATURES.find((x) => x.id === feature)?.name ?? "Random Reach Feature"] : []),
  ...(kit ? ["Kit One"] : []),
  ...(halls ? ["Beyond the Reach & Halls of Power"] : []),
];

/** A game's kind, then a tag for each thing it was set to play with. */
export function Kind({ game }: { game: Game }) {
  return (
    <span className="-mx-1.5 flex flex-wrap items-baseline gap-1">
      <span className="px-1.5 opacity-75">{kind(game)}</span>
      {extras(game).map((o) => (
        <span key={o} className="rounded-sm bg-white/10 px-1.5 py-0.5 text-2xs text-white/75">
          {o}
        </span>
      ))}
    </span>
  );
}
