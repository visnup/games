import { writeFileSync } from "node:fs";
import { unpack } from "../../../packages/kit/trees.ts";
import model from "../src/packed/rollout.ts";

const { roots, feature, threshold, right } = unpack(model);
const num = (v: number) => (Number.isInteger(v) ? `${v}.0` : `${v}`);
const tree = (i: number): string => (feature[i] < 0 ? num(threshold[i]) : `if x[${feature[i]}] <= ${num(threshold[i])} { ${tree(i + 1)} } else { ${tree(right[i])} }`);
const widest = Math.max(...feature);
const body = Array.from(roots, (r) => `    s += ${tree(r)};`).join("\n");
writeFileSync(
  new URL("./src/rollout.rs", import.meta.url),
  `// generated from apps/fives/src/packed/rollout.ts by gen-rollout.ts\n#[allow(clippy::all)]\npub fn score(x: &[f64]) -> f64 {\n    let x: &[f64; ${widest + 1}] = x[..${widest + 1}].try_into().unwrap();\n    let mut s = 0.0;\n${body}\n    s\n}\n`,
);
