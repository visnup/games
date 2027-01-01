import type { ObjectType } from "convex/values";
import type { settings } from "../convex/schema.ts";
import { setups } from "./map.ts";

/** The most people at a table. */
export const most = 5;

/** The game a lobby's settings make with `people` people: its bots, and only the options that kind of game plays with. */
export function gameOf(s: ObjectType<typeof settings>, people: number) {
  const { campaign, leaders, lores = 1, kit, halls, artifacts } = s;
  // people come before bots, and a bot is back once they leave
  const bots = s.bots.slice(0, Math.max(0, (campaign ? 4 : most) - people));
  return {
    ...s,
    people: undefined,
    bots,
    leaders: !campaign && leaders,
    lores: !campaign && leaders && lores > 1 ? lores : undefined,
    kit: campaign && kit,
    halls: campaign && kit && halls,
    vaults: !campaign && s.vaults,
    artifacts: !campaign && leaders && artifacts,
    politics: campaign ? undefined : s.politics,
    feature: campaign ? undefined : s.feature,
    // the pick waits while the table has another number of players
    card: campaign ? undefined : setups(people + bots.length).find((x) => x.name === s.card)?.name,
    hints: s.hints ?? people < 2,
    undo: s.undo === "any" && people > 1 ? ("turn" as const) : s.undo,
  };
}
