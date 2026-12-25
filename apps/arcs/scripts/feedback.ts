// Prints the feedback without a reply, newest first. A rating with no words shows only with `--all`.
// `pnpm feedback`. `--all` shows everything kept, with its replies, and `--deployment ""` reads the local backend.
import { execFileSync } from "node:child_process";
import { parseArgs } from "node:util";

const { values: args } = parseArgs({ options: { deployment: { type: "string", default: "visnup:arcs:prod" }, all: { type: "boolean" } } });
type Feedback = { _creationTime: number; text: string; rating?: "up" | "down"; reply?: string; thread?: { text: string; reply: string }[]; url: string; link?: string; seat?: number };
const feedback: Feedback[] = JSON.parse(execFileSync("pnpm", ["exec", "convex", "run", ...(args.deployment ? ["--deployment", args.deployment] : []), "feedback:list"], { encoding: "utf8", maxBuffer: 1 << 26 }));
const open = feedback.filter((f) => f.text.trim() && !f.reply);
console.log(`${open.length} without a reply, of ${feedback.length} kept\n`);
for (const f of args.all ? feedback : open) {
  const rating = f.rating ? ` · ${f.rating === "up" ? "👍" : "👎"}` : "";
  console.log(`${new Date(f._creationTime).toLocaleString()}${rating}${f.seat === undefined ? "" : ` · seat ${f.seat}`} · ${f.link ? `https://arcs.place${f.link}` : f.url}`);
  for (const { text, reply } of [...(f.thread ?? []), f]) {
    if (text.trim()) console.log(text.trim().replace(/^/gm, "    "));
    if (reply) console.log(reply.replace(/^/gm, "    > "));
  }
  console.log();
}
