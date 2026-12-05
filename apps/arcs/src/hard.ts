import { unpack } from "kit/trees.ts";
import { learned } from "./learned.ts";
import model from "./packed/model.ts";

/** The default, with card play by the packed model: round 2, fit to v14's games and round 1's. */
export const hard = learned(unpack(model));
