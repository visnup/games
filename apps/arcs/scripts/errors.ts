// Prints the errors browsers, Next's server and the bots reported to production, newest first, then the games stuck on a bot.
// `pnpm errors`. `--hours 6` shows only the last 6 hours, `--stack` adds each stack, and
// `--deployment ""` reads the local backend.
import { execFileSync } from "node:child_process";
import { parseArgs } from "node:util";
import type { FunctionReturnType } from "convex/server";
import type { internal } from "../convex/_generated/api";

const { values: args } = parseArgs({ options: { deployment: { type: "string", default: "visnup:arcs:prod" }, hours: { type: "string", default: "24" }, stack: { type: "boolean" } } });
const run = (name: string) => JSON.parse(execFileSync("pnpm", ["exec", "convex", "run", ...(args.deployment ? ["--deployment", args.deployment] : []), name], { encoding: "utf8", maxBuffer: 1 << 26 }));
const errors: FunctionReturnType<typeof internal.errors.all> = run("errors:all");
const since = Date.now() - Number(args.hours) * 3600e3;
const recent = errors.filter((e) => e.last >= since && e.resolved === undefined);
console.log(`${recent.length} open errors in the last ${args.hours} hours, of ${errors.length} kept\n`);
for (const e of recent) {
  console.log(
    `${new Date(e.last).toLocaleString()} · ${e.where} · ×${e.count}${e.reopened ? " · reopened" : ""} · ${e.message}${e.url ? ` · ${e.url}` : ""}${e.link ? ` · https://arcs.place${e.link}` : ""}${e.agent ? ` · ${e.agent}` : ""}`,
  );
  if (args.stack && e.stack) console.log(`${e.stack.replace(/^/gm, "    ")}\n`);
}
const stuck: FunctionReturnType<typeof internal.errors.stuck> = run("errors:stuck");
console.log(`\n${stuck.length} games waiting on a bot for over 5 minutes`);
for (const g of stuck) console.log(`${new Date(g.since).toLocaleString()} · ${g.step ?? "?"} · https://arcs.place/${g.table}`);
