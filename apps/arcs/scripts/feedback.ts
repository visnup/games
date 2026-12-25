// Prints the chats waiting for a reply, newest first.
// `pnpm feedback`. `--all` prints every chat kept, and `--deployment ""` reads the local backend.
import { execFileSync } from "node:child_process";
import { parseArgs } from "node:util";

const { values: args } = parseArgs({ options: { deployment: { type: "string", default: "visnup:arcs:prod" }, all: { type: "boolean" } } });
type Chat = { link: string; resolved?: number; people: { seat: number; name?: string }[]; messages: { at: number; text: string; seat?: number; pick?: number; rating?: "up" | "down" }[] };
const chats: Chat[] = JSON.parse(execFileSync("pnpm", ["exec", "convex", "run", ...(args.deployment ? ["--deployment", args.deployment] : []), "chats:all"], { encoding: "utf8", maxBuffer: 1 << 26 }));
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
