import { count, serve, trees } from "kit/status.ts";

// rough minutes for each player count's games in an action round; update from a round's log
const counts = [
  [5, 35],
  [4, 28],
  [3, 22],
  [2, 17],
] as const;

serve({
  port: 3051,
  counts,
  minutes: { data: counts.reduce((s, [, m]) => s + m, 0), train: 1, compare: 5 },
  progress(run, stage, dir) {
    if (stage === "train") return trees(`${dir}/trees.txt`, run.trees);
    if (stage === "compare") return count(`${dir}/compare.txt`, /^hard@/gm) / run.compares!;
  },
  colors: { background: "#120f24", ink: "#ece8ff", bar: "#ece8ff14", accent: "#e0a33c", temp: "#d1495b" },
});
