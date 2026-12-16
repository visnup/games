import { unpack } from "kit/trees.ts";
import { defaultPolicy } from "./players.ts";
import { learned } from "./learned.ts";
import actions from "./packed/actions.ts";
import model from "./packed/model.ts";

/**
 * The default, with card play by the packed model (round 3's data plus 1,500 games of 5 played by
 * Hard) and action decisions by the packed action model (round 3, fit to action rounds 1 to 3's games).
 */
export const forest = unpack(model);
export const actionForest = unpack(actions);
export const hard = learned(forest, defaultPolicy, actionForest);
