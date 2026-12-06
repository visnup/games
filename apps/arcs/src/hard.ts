import { unpack } from "kit/trees.ts";
import { defaultPolicy } from "./players.ts";
import { learned } from "./learned.ts";
import actions from "./packed/actions.ts";
import model from "./packed/model.ts";

/**
 * The default, with card play by the packed model (round 3, fit to v14's games and rounds 1 and
 * 2's) and action decisions by the packed action model (round 2, fit to games of round 3 and of round 3 with action round 1).
 */
export const forest = unpack(model);
export const hard = learned(forest, defaultPolicy, unpack(actions));
