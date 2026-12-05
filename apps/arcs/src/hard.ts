import { unpack } from "kit/trees.ts";
import { learned } from "./learned.ts";
import model from "./packed/model.ts";

/** The default, with card play by the packed model: round 3, fit to v14's games and rounds 1 and 2's. */
export const forest = unpack(model);
export const hard = learned(forest);
