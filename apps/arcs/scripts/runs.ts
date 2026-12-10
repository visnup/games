/**
 * The newest runs in `dataset/runs/` at localhost:3052: chunks done, an ETA, the test seat's fair
 * share so far, and each Fate's holders' wins and completion. A chunk's rows land when it finishes.
 * `node scripts/runs.ts`
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { gunzipSync } from "node:zlib";
import { B_FATES, C_FATES, FATES } from "../src/fates.ts";
import type { Row } from "./campaign.ts";

const ROOT = new URL("../dataset/runs/", import.meta.url).pathname;
const NAMES = Object.fromEntries([...FATES, ...B_FATES, ...C_FATES].map((f) => [f.id, f.name]));
const ACTS = ["I", "II", "III"];
const pct = (k: number, of: number) => (of ? `${Math.round((100 * k) / of)}%` : "");
const time = (s: number) => (s < 60 ? `${Math.round(s)}s` : s < 3600 ? `${Math.round(s / 60)}m` : `${(s / 3600).toFixed(1)}h`);

function run(name: string) {
  const dir = ROOT + name;
  const meta = JSON.parse(readFileSync(`${dir}/meta.json`, "utf8"));
  const files = readdirSync(dir).filter((f) => f.endsWith(".jsonl.gz"));
  const rows: Row[] = files.flatMap((f) =>
    gunzipSync(readFileSync(`${dir}/${f}`))
      .toString()
      .trim()
      .split("\n")
      .filter(Boolean)
      .map((l) => JSON.parse(l)),
  );
  const chunks = Math.min(256, Number(meta.n));
  const start = statSync(`${dir}/meta.json`).mtimeMs;
  const last = Math.max(start, ...files.map((f) => statSync(`${dir}/${f}`).mtimeMs));
  const elapsed = ((files.length === chunks ? last : Date.now()) - start) / 1000;
  const eta = files.length && files.length < chunks ? ((last - start) / 1000 / files.length) * (chunks - files.length) - (Date.now() - last) / 1000 : 0;
  const share = rows.length ? rows.reduce((s, r) => s + (r.winner === r.me ? r.players : 0), 0) / rows.length : 0;
  const fates: Record<string, [number, number, number]> = {};
  const every = meta.field === meta.test;
  for (const r of rows)
    r.acts.forEach((a, act) =>
      a.fate.forEach((f, seat) => {
        if (!f || (!every && seat !== r.me)) return;
        const t = (fates[`${act}|${f}`] ??= [0, 0, 0]);
        t[0]++;
        if (r.winner === seat) t[1]++;
        if (a.done[seat]) t[2]++;
      }),
    );
  const table = Object.entries(fates)
    .sort(([a], [b]) => a.localeCompare(b, undefined, { numeric: true }))
    .map(([k, [held, won, done]]) => {
      const [act, f] = k.split("|");
      return `<tr><td>${ACTS[+act]}</td><td>${NAMES[f] ?? f}</td><td>${held}</td><td>${pct(won, held)}</td><td>${pct(done, held)}</td></tr>`;
    })
    .join("");
  return `<section><h2>${name}</h2>
<p>${meta.test} against ${meta.field}${meta.fate ? `, ${meta.fate}` : ""} · ${String(meta.commit).slice(0, 7)}${meta.dirty ? " dirty" : ""}</p>
<div class="bar"><div style="width:${(100 * files.length) / chunks}%"></div></div>
<p>${files.length} of ${chunks} chunks · ${rows.length} of ${meta.n} campaigns · ${time(elapsed)} in${eta > 0 ? ` · about ${time(eta)} left` : files.length === chunks ? " · done" : ""}</p>
${rows.length ? `<p>${meta.test} wins ${share.toFixed(2)}× a fair share so far${every ? " (every seat plays it)" : ""}</p>` : ""}
${table && `<table><tr><th>act</th><th>Fate</th><th>held</th><th>won</th><th>done</th></tr>${table}</table>`}</section>`;
}

createServer((_, res) => {
  const names = readdirSync(ROOT).sort().reverse().slice(0, 3);
  res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
  res.end(`<!doctype html><meta http-equiv="refresh" content="30"><title>arcs runs</title>
<style>body{background:#120f24;color:#ece8ff;font:14px/1.5 system-ui;margin:2rem auto;max-width:44rem}h2{color:#e0a33c;font-size:1rem;margin:2rem 0 0}
.bar{background:#ece8ff14;height:.5rem}.bar div{background:#e0a33c;height:100%}table{border-collapse:collapse}td,th{padding:0 1rem 0 0;text-align:left}td:nth-child(n+3){text-align:right}</style>
${names.map(run).join("")}`);
}).listen(3052, () => console.log("http://localhost:3052"));
