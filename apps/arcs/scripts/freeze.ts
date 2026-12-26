// Bundles this commit's engine into `engines/`, named by its hash, for the games it plays to replay
// on for good. `pnpm freeze` after committing an engine change, then commit the file. `--check`
// fails unless the newest file is this engine. A file that was never pushed is replaced.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync, rmSync, writeFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { build } from "esbuild";

const { values: args } = parseArgs({ options: { check: { type: "boolean" } } });
const git = (...a: string[]) => execFileSync("git", a, { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
const LIST = "engines/list.json";

const { outputFiles } = await build({ entryPoints: ["src/frozen.ts"], bundle: true, minify: true, format: "esm", target: "es2022", write: false });
const code = outputFiles[0].text;
const id = createHash("sha256").update(code).digest("hex").slice(0, 12);
const list: string[] = JSON.parse(readFileSync(LIST, "utf8"));
const newest = list.at(-1)!;

if (args.check) {
  for (const x of list) {
    const file = readFileSync(`engines/${x}.js`, "utf8");
    if (
      createHash("sha256")
        .update(file.slice(file.indexOf("\n") + 1))
        .digest("hex")
        .slice(0, 12) !== x
    )
      throw new Error(`engines/${x}.js changed since it was frozen`);
  }
  if (newest !== id) throw new Error(`the engine is ${id}, and the newest frozen one is ${newest}: run pnpm freeze`);
} else if (newest !== id) {
  if (list.includes(id)) throw new Error(`${id} is frozen already, before ${newest}`);
  if (git("status", "--porcelain", "src", "../../packages/kit")) throw new Error("commit the engine first: its file names the commit it's built from");
  const pushed = git("ls-tree", "--name-only", "origin/main", "engines/").split("\n");
  if (list.length > 1 && !pushed.includes(`engines/${newest}.js`)) {
    list.pop();
    for (const f of [`engines/${newest}.js`, `convex/engines/e${newest}.ts`]) rmSync(f, { force: true });
  }
  list.push(id);
  writeFileSync(`engines/${id}.js`, `// Built from ${git("rev-parse", "--short=12", "HEAD")} by scripts/freeze.ts. Never edit it.\n${code}`);
  writeFileSync(
    `convex/engines/e${id}.ts`,
    `import { play } from "../../engines/${id}.js";
import { internalQuery } from "../_generated/server.js";
import { handoff, leaving } from "../handoff.js";

/** Plays \`picks\` on engine ${id} and hands the game on. */
export const leave = internalQuery({ args: leaving, returns: handoff, handler: async (_, { setup, picks, from }) => play(setup, picks, from).leave() });
`,
  );
  writeFileSync(LIST, `${JSON.stringify(list)}\n`);
  writeFileSync(
    "engines/index.ts",
    `import type { play, save } from "../src/frozen.ts";\n\n// Written by scripts/freeze.ts, oldest first.\nexport const ENGINES: Record<string, () => Promise<{ play: typeof play; save: typeof save }>> = {\n${list.map((x) => `  "${x}": () => import("./${x}.js") as never,\n`).join("")}};\n`,
  );
}
console.log(id);
