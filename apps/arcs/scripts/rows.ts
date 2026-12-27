import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import type { Row } from "./campaign.ts";

/** The campaigns in one `.jsonl.gz` of a `campaign.ts` run. */
export const rowsOf = (path: string): Row[] =>
  gunzipSync(readFileSync(path))
    .toString()
    .split("\n")
    .filter(Boolean)
    .map((l) => JSON.parse(l));
