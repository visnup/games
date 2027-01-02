// Prints the chats waiting for a reply, newest first.
// `pnpm feedback`. `--all` prints every chat kept, and `--deployment ""` uses the local backend.
// `pnpm feedback --reply /<table>/<n> "<text>"` replies in that game's chat as the site's owner.
import { execFileSync } from "node:child_process";
import { parseArgs } from "node:util";
import type { FunctionReturnType } from "convex/server";
import type { internal } from "../convex/_generated/api";

const { values: args, positionals } = parseArgs({
  options: { deployment: { type: "string", default: "visnup:arcs:prod" }, all: { type: "boolean" }, reply: { type: "string" } },
  allowPositionals: true,
});
const run = (...call: string[]) => execFileSync("pnpm", ["exec", "convex", "run", ...(args.deployment ? ["--deployment", args.deployment] : []), ...call], { encoding: "utf8", maxBuffer: 1 << 26 });
const chats: FunctionReturnType<typeof internal.chats.all> = JSON.parse(run("chats:all"));
if (args.reply) {
  const chat = chats.find((c) => c.link === args.reply);
  const text = positionals.join(" ").trim();
  if (!chat || !text) throw new Error(chat ? "No text to send" : `No chat at ${args.reply}`);
  run("chats:respond", JSON.stringify({ id: chat._id, text }));
  console.log(`Replied at https://arcs.place${chat.link}: ${text}`);
  process.exit();
}
chats.sort((a, b) => b.messages.at(-1)!.at - a.messages.at(-1)!.at);
const open = chats.filter((c) => {
  const last = c.messages.findLast((m) => m.text);
  return last?.seat !== undefined && last.at > (c.resolved ?? 0);
});
console.log(`${open.length} waiting for a reply, of ${chats.length} kept\n`);
for (const { link, people, messages } of args.all ? chats : open) {
  console.log(`https://arcs.place${link}`);
  for (const { at, text, seat, pick, rating } of messages) {
    const who = seat === undefined ? "you" : (people.find((p) => p.seat === seat)?.name ?? `seat ${seat}`);
    console.log(`  ${new Date(at).toLocaleString()} · ${who}${pick === undefined ? "" : ` · ?at=${pick}`}${rating ? ` · ${rating === "up" ? "👍" : "👎"}` : ""}`);
    if (text) console.log(text.trim().replace(/^/gm, "    "));
  }
  console.log();
}
