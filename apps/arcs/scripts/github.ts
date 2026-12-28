/**
 * Saves Josh Yearsley's answers on GitHub's Arcs issues to `rules/github.yml`, and lists what's new. It needs `gh`, signed in.
 * `node scripts/github.ts`
 * Mark each entry by hand: `ruling`, `leaning`, `published` (already in the FAQ, the errata or the card data) or `none`. A rerun keeps the marks.
 */
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { parse, stringify } from "yaml";

type Entry = { url: string; title: string; date: string; mark: "ruling" | "leaning" | "published" | "none" | null; note?: string; question: string; answers: { date: string; text: string }[] };
type Issue = { html_url: string; url: string; title: string; created_at: string; body: string | null; labels: { name: string }[]; user: { login: string } };
type Comment = { issue_url: string; created_at: string; body: string; user: { login: string } };

const FILE = new URL("../rules/github.yml", import.meta.url).pathname;
const DESIGNER = "jdyearsley";
// the first repository has every Leder game's cards
const REPOS = [
  ["LederCards/cards", "arcs"],
  ["buriedgiantstudios/cards", null],
  ["buriedgiantstudios/rules", null],
] as const;

const get = <T>(path: string): T[] => JSON.parse(execFileSync("gh", ["api", "--paginate", "--slurp", path], { encoding: "utf8", maxBuffer: 1 << 28 })).flat();
const clean = (text: string | null) =>
  (text ?? "")
    .replace(/\r/g, "")
    .replace(/<!--.*?-->/gs, "")
    .trim();

const old = new Map<string, Entry>(existsSync(FILE) ? (parse(readFileSync(FILE, "utf8")) as Entry[]).map((e) => [e.url, e]) : []);
const entries: Entry[] = [];
for (const [repo, label] of REPOS) {
  const answers = Map.groupBy(
    get<Comment>(`repos/${repo}/issues/comments?per_page=100`).filter((c) => c.user.login === DESIGNER),
    (c) => c.issue_url,
  );
  for (const i of get<Issue>(`repos/${repo}/issues?state=all&per_page=100`)) {
    const mine = answers.get(i.url);
    if (!mine || (label && !i.labels.some((l) => l.name === label))) continue;
    const was = old.get(i.html_url);
    const entry: Entry = {
      url: i.html_url,
      title: i.title,
      date: i.created_at.slice(0, 10),
      mark: was?.mark ?? null,
      ...(was?.note && { note: was.note }),
      question: clean(i.body),
      answers: mine.map((c) => ({ date: c.created_at.slice(0, 10), text: clean(c.body) })),
    };
    if (!was) console.log(`new: ${entry.url} ${entry.title}`);
    else if (was.answers.length !== entry.answers.length) console.log(`${entry.answers.length - was.answers.length} more answers: ${entry.url} ${entry.title}`);
    entries.push(entry);
  }
}
entries.sort((a, b) => a.date.localeCompare(b.date));
// entries added by hand, from elsewhere
for (const e of old.values()) if (!entries.some((x) => x.url === e.url)) entries.push(e);
writeFileSync(FILE, `# Josh Yearsley's answers on GitHub. \`node scripts/github.ts\` writes this and keeps each \`mark\` and \`note\`.\n${stringify(entries, { lineWidth: 0 })}`);
console.log(`${entries.length} entries, ${entries.filter((e) => !e.mark).length} unmarked`);
