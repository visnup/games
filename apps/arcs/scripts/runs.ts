/**
 * The newest runs in `dataset/runs/` at localhost:3052: chunks done, an ETA, the test seat's fair
 * share so far, and each Fate's holders' wins and completion. A chunk's rows land when it finishes.
 * Charts: the fair share as chunks land, each Fate's completion against its wins beside people's, and
 * the spaces left by chapter of a Fate (`--fate`'s, or `?fate=F2`). `?vs=<run>` draws that run as the
 * baseline in each, and `?run=<run>,<run>` picks the runs to show.
 * `node scripts/runs.ts`
 */
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { gunzipSync } from "node:zlib";
import { B_FATES, C_FATES, FATES } from "../src/fates.ts";
import type { Row } from "./campaign.ts";
import { PEOPLE, SEATS } from "./reality.ts";

const ROOT = new URL("../dataset/runs/", import.meta.url).pathname;
const NAMES: Record<string, string> = Object.fromEntries([...FATES, ...B_FATES, ...C_FATES].map((f) => [f.id, f.name]));
const A = new Set(FATES.map((f) => f.id));
const B = new Set(B_FATES.map((f) => f.id));
const ACTS = ["I", "II", "III"];
const THIS = "#d28e05";
const BASE = "#338ced";
const INK = "#ece8ff";
const MUTED = "#ece8ff80";
const pct = (k: number, of: number) => (of ? `${Math.round((100 * k) / of)}%` : "");
const time = (s: number) => (s < 60 ? `${Math.round(s)}s` : s < 3600 ? `${Math.round(s / 60)}m` : `${(s / 3600).toFixed(1)}h`);
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");

type Run = ReturnType<typeof load>;

function load(name: string) {
  const dir = ROOT + name;
  const meta = JSON.parse(readFileSync(`${dir}/meta.json`, "utf8"));
  const files = readdirSync(dir)
    .filter((f) => f.endsWith(".jsonl.gz"))
    .map((f) => ({ f, at: statSync(`${dir}/${f}`).mtimeMs }))
    .sort((a, b) => a.at - b.at);
  const chunks = files.map(({ f }) =>
    gunzipSync(readFileSync(`${dir}/${f}`))
      .toString()
      .trim()
      .split("\n")
      .filter(Boolean)
      .map((l) => JSON.parse(l) as Row),
  );
  const rows = chunks.flat();
  const every = meta.field === meta.test;
  const seats = (r: Row) => (every ? r.power.map((_, s) => s) : [r.me]);
  return { name, meta, files, chunks, rows, every, seats, start: statSync(`${dir}/meta.json`).mtimeMs };
}

/** Each act and Fate's holders: [held, won, done]. */
function fates(run: Run) {
  const out: Record<string, [number, number, number]> = {};
  for (const r of run.rows)
    r.acts?.forEach((a, act) =>
      run.seats(r).forEach((seat) => {
        const f = a.fate[seat];
        if (!f) return;
        const t = (out[`${act}|${f}`] ??= [0, 0, 0]);
        t[0]++;
        if (r.winner === seat) t[1]++;
        if (a.done[seat]) t[2]++;
      }),
    );
  return out;
}

const share = (rows: Row[]) => {
  const x = rows.map((r) => (r.winner === r.me ? r.players : 0));
  const m = x.reduce((a, b) => a + b, 0) / x.length;
  const sd = Math.sqrt(x.reduce((a, b) => a + (b - m) ** 2, 0) / Math.max(1, x.length - 1));
  return { m, se: sd / Math.sqrt(x.length) };
};

const W = 640;
const H = 260;
const M = { l: 58, r: 26, t: 12, b: 30 };
const sx = (v: number, lo: number, hi: number) => M.l + ((v - lo) / (hi - lo || 1)) * (W - M.l - M.r);
const sy = (v: number, lo: number, hi: number, h = H) => h - M.b - ((v - lo) / (hi - lo || 1)) * (h - M.t - M.b);
const svg = (body: string, h = H) => `<svg viewBox="0 0 ${W} ${h}" width="100%" role="img" style="max-width:${W}px">${body}</svg>`;
const ticks = (lo: number, hi: number, n = 4) => Array.from({ length: n + 1 }, (_, i) => lo + ((hi - lo) * i) / n);
const legend = (items: [string, string][]) => `<p class="legend">${items.map(([c, t]) => `<span><i style="background:${c}"></i>${esc(t)}</span>`).join("")}</p>`;

/** The fair share after each chunk, with its 2 standard errors, and the baseline's final number. */
function progress(run: Run, vs?: Run) {
  const pts: { n: number; m: number; se: number }[] = [];
  const acc: Row[] = [];
  for (const c of run.chunks) {
    acc.push(...c);
    if (acc.length >= 20) pts.push({ n: acc.length, ...share(acc) });
  }
  if (pts.length < 2) return "";
  const base = vs?.rows.length ? share(vs.rows) : undefined;
  const ys = pts.flatMap((p) => [p.m - 2 * p.se, p.m + 2 * p.se]).concat(base ? [base.m] : [], [1]);
  const [lo, hi] = [Math.max(0, Math.min(...ys) - 0.05), Math.max(...ys) + 0.05];
  const total = Math.max(Number(run.meta.n), pts.at(-1)!.n);
  const x = (n: number) => sx(n, 0, total);
  const y = (v: number) => sy(v, lo, hi);
  const band = `${pts.map((p) => `${x(p.n)},${y(p.m + 2 * p.se)}`).join(" ")} ${pts
    .slice()
    .reverse()
    .map((p) => `${x(p.n)},${y(p.m - 2 * p.se)}`)
    .join(" ")}`;
  const grid = ticks(lo, hi)
    .map((v) => `<line x1="${M.l}" x2="${W - M.r}" y1="${y(v)}" y2="${y(v)}" class="grid"/><text x="${M.l - 6}" y="${y(v) + 4}" text-anchor="end">${v.toFixed(2)}×</text>`)
    .join("");
  const xt = ticks(0, total)
    .map((v) => `<text x="${x(v)}" y="${H - 10}" text-anchor="middle">${Math.round(v).toLocaleString()}</text>`)
    .join("");
  const last = pts.at(-1)!;
  const hits = pts.map((p) => `<circle cx="${x(p.n)}" cy="${y(p.m)}" r="8" fill="transparent"><title>${p.n} campaigns: ${p.m.toFixed(3)}× (±${(2 * p.se).toFixed(3)})</title></circle>`).join("");
  return `<h3>Fair share as chunks land</h3>${
    base
      ? legend([
          [THIS, run.meta.test],
          [BASE, `${vs!.meta.test}, ${vs!.name}`],
        ])
      : ""
  }${svg(`${grid}${xt}
<line x1="${M.l}" x2="${W - M.r}" y1="${y(1)}" y2="${y(1)}" stroke="${MUTED}" stroke-dasharray="1 3"/><text x="${(M.l + W - M.r) / 2}" y="${y(1) - 4}" text-anchor="middle">fair</text>
<polygon points="${band}" fill="${THIS}" opacity=".18"/>
<polyline points="${pts.map((p) => `${x(p.n)},${y(p.m)}`).join(" ")}" fill="none" stroke="${THIS}" stroke-width="2"/>
<text x="${x(last.n) - 4}" y="${y(last.m) - 8}" text-anchor="end" class="ink">${last.m.toFixed(2)}× ±${(2 * last.se).toFixed(2)}</text>
${base ? `<line x1="${M.l}" x2="${W - M.r}" y1="${y(base.m)}" y2="${y(base.m)}" stroke="${BASE}" stroke-width="2" stroke-dasharray="6 4"/><text x="${M.l + 4}" y="${y(base.m) - 6}" class="ink">${base.m.toFixed(2)}× baseline</text>` : ""}
${hits}`)}`;
}

/** People's completion number for a Fate held in `act`, and the seats behind it. */
function people(f: string, act: number) {
  const p = PEOPLE[NAMES[f]];
  if (!p) return;
  const done = act === 0 && A.has(f) ? p.done : act === 1 && A.has(f) ? p.kept : act === 1 && B.has(f) ? p.done : undefined;
  if (done === undefined) return;
  const n = (SEATS * p.pick) / 100;
  const n2 = act === 1 && A.has(f) ? (n * (p.done ?? 0)) / 100 : n;
  const e = (q: number, k: number) => 200 * Math.sqrt(((q / 100) * (1 - q / 100)) / Math.max(1, k));
  return { win: p.win, done, ew: e(p.win, n), ed: e(done, n2) };
}

/** Each act and Fate held at least 30 times, or only `focus`'s: completion across, wins up, beside people's 2-standard-error box. */
function scatter(run: Run, vs: Run | undefined, focus: string[]) {
  const t = fates(run);
  const b = vs ? fates(vs) : {};
  const keys = Object.keys(t).filter((k) => t[k][0] >= 30 && (!focus.length || focus.includes(k.split("|")[1])));
  if (!keys.length) return "";
  const h = 420;
  const x = (v: number) => sx(v, 0, 100);
  const y = (v: number) => sy(v, 0, 100, h);
  const grid = ticks(0, 100)
    .map(
      (v) =>
        `<line x1="${M.l}" x2="${W - M.r}" y1="${y(v)}" y2="${y(v)}" class="grid"/><text x="${M.l - 6}" y="${y(v) + 4}" text-anchor="end">${v}%</text><line y1="${M.t}" y2="${h - M.b}" x1="${x(v)}" x2="${x(v)}" class="grid"/><text x="${x(v)}" y="${h - 10}" text-anchor="middle">${v}%</text>`,
    )
    .join("");
  let boxes = "";
  let marks = "";
  for (const k of keys) {
    const [a, f] = k.split("|");
    const [held, won, done] = t[k];
    const [px, py] = [(100 * done) / held, (100 * won) / held];
    const label = `${NAMES[f] ?? f} ${ACTS[+a]}`;
    const p = people(f, +a);
    if (p && keys.length <= 8)
      boxes += `<rect x="${x(Math.max(0, p.done - p.ed))}" y="${y(Math.min(100, p.win + p.ew))}" width="${x(Math.min(100, p.done + p.ed)) - x(Math.max(0, p.done - p.ed))}" height="${y(Math.max(0, p.win - p.ew)) - y(Math.min(100, p.win + p.ew))}" class="people"><title>people, ${esc(label)}: done ${p.done}%, won ${p.win}%</title></rect>`;
    const o = b[k];
    if (o && o[0] >= 30) {
      const [bx, by] = [(100 * o[2]) / o[0], (100 * o[1]) / o[0]];
      marks += `<line x1="${x(bx)}" y1="${y(by)}" x2="${x(px)}" y2="${y(py)}" stroke="${MUTED}" stroke-width="1.5"/><circle cx="${x(bx)}" cy="${y(by)}" r="4" fill="${BASE}" stroke="#120f24" stroke-width="2"><title>${esc(label)}, baseline: done ${bx.toFixed(0)}%, won ${by.toFixed(0)}% (${o[0]} held)</title></circle>`;
    }
    marks += `<circle cx="${x(px)}" cy="${y(py)}" r="5" fill="${THIS}" stroke="#120f24" stroke-width="2"><title>${esc(label)}: done ${px.toFixed(0)}%, won ${py.toFixed(0)}% (${held} held)${p ? `; people ${p.done}% and ${p.win}%` : ""}</title></circle><text x="${x(px) + 8}" y="${y(py) + 4}" class="small">${esc(label)}</text>`;
  }
  return `<h3>Completion across, wins up</h3>${legend([[THIS, run.meta.test], ...(vs ? ([[BASE, `${vs.meta.test}, ${vs.name}`]] as [string, string][]) : []), ["#ece8ff33", "people's ±2 standard errors, 3 and 4 players"]])}${svg(
    `${grid}${boxes}${marks}<text x="${W - M.r}" y="${h - M.b - 6}" text-anchor="end">done →</text><text x="${M.l + 6}" y="${M.t + 10}">won ↑</text>`,
    h,
  )}`;
}

/** Mean spaces left at each chapter's end for the seats holding `fate`. */
function spaces(run: Run, fate: string) {
  const sum = new Map<number, [number, number]>();
  for (const r of run.rows)
    for (const ch of r.chapters)
      for (const seat of run.seats(r)) {
        if (r.acts?.[ch.era - 1]?.fate[seat] !== fate) continue;
        const k = 3 * (ch.era - 1) + ch.chapter;
        const e = sum.get(k) ?? [0, 0];
        sum.set(k, [e[0] + ch.seats[seat].f[8], e[1] + 1]);
      }
  return [...sum].filter(([, [, n]]) => n >= 20).map(([k, [s, n]]) => ({ k, m: s / n, n }));
}

function chapters(run: Run, fate: string, vs?: Run) {
  const lines = [{ run, c: THIS, pts: spaces(run, fate) }, ...(vs ? [{ run: vs, c: BASE, pts: spaces(vs, fate) }] : [])].filter((l) => l.pts.length);
  if (!lines.length) return "";
  const hi = Math.max(...lines.flatMap((l) => l.pts.map((p) => p.m))) + 1;
  const x = (k: number) => sx(k, 1, 10);
  const y = (v: number) => sy(v, 0, hi);
  const name = (k: number) => (k <= 3 ? `I.${k}` : k <= 6 ? `II.${k - 3}` : `III.${k - 6}`);
  const grid =
    ticks(0, hi)
      .map((v) => `<line x1="${M.l}" x2="${W - M.r}" y1="${y(v)}" y2="${y(v)}" class="grid"/><text x="${M.l - 6}" y="${y(v) + 4}" text-anchor="end">${v.toFixed(0)}</text>`)
      .join("") + Array.from({ length: 10 }, (_, i) => `<text x="${x(i + 1)}" y="${H - 10}" text-anchor="middle">${name(i + 1)}</text>`).join("");
  const body = lines
    .map(({ run, c, pts }) => {
      const acts = [1, 2, 3].map((era) => pts.filter((p) => (p.k <= 3 ? 1 : p.k <= 6 ? 2 : 3) === era)).filter((s) => s.length);
      return (
        acts.map((s) => `<polyline points="${s.map((p) => `${x(p.k)},${y(p.m)}`).join(" ")}" fill="none" stroke="${c}" stroke-width="2"/>`).join("") +
        pts
          .map(
            (p) =>
              `<circle cx="${x(p.k)}" cy="${y(p.m)}" r="4" fill="${c}" stroke="#120f24" stroke-width="2"/><circle cx="${x(p.k)}" cy="${y(p.m)}" r="10" fill="transparent"><title>${esc(run.meta.test)}, ${name(p.k)}: ${p.m.toFixed(1)} spaces left (${p.n} seats)</title></circle>`,
          )
          .join("")
      );
    })
    .join("");
  return `<h3>${esc(NAMES[fate] ?? fate)}: spaces left at each chapter's end</h3>${lines.length > 1 ? legend(lines.map((l) => [l.c, `${l.run.meta.test}, ${l.run.name}`])) : ""}${svg(`${grid}${body}`)}`;
}

function section(run: Run, vs: Run | undefined, fate: string | undefined) {
  const { meta, files, rows } = run;
  const chunks = Math.min(256, Number(meta.n));
  const last = Math.max(run.start, ...files.map((f) => f.at));
  const elapsed = ((files.length === chunks ? last : Date.now()) - run.start) / 1000;
  const eta = files.length && files.length < chunks ? ((last - run.start) / 1000 / files.length) * (chunks - files.length) - (Date.now() - last) / 1000 : 0;
  const table = Object.entries(fates(run))
    .sort(([a], [b]) => a.localeCompare(b, undefined, { numeric: true }))
    .map(([k, [held, won, done]]) => {
      const [act, f] = k.split("|");
      return `<tr><td>${ACTS[+act]}</td><td>${NAMES[f] ?? f}</td><td>${held}</td><td>${pct(won, held)}</td><td>${pct(done, held)}</td></tr>`;
    })
    .join("");
  const focus = (fate ?? String(meta.fate ?? "")).split(",").filter(Boolean);
  const f = focus[0];
  return `<section><h2>${run.name}</h2>
<p>${meta.test} against ${meta.field}${meta.fate ? `, ${meta.fate}` : ""} · ${String(meta.commit).slice(0, 7)}${meta.dirty ? " dirty" : ""}</p>
<div class="bar"><div style="width:${(100 * files.length) / chunks}%"></div></div>
<p>${files.length} of ${chunks} chunks · ${rows.length} of ${meta.n} campaigns · ${time(elapsed)} in${eta > 0 ? ` · about ${time(eta)} left` : files.length === chunks ? " · done" : ""}</p>
${rows[0]?.acts ? `<p>${meta.test} wins ${share(rows).m.toFixed(2)}× a fair share so far${run.every ? " (every seat plays it)" : ""}</p>` : ""}
${progress(run, vs)}${scatter(run, vs, focus)}${f ? chapters(run, f, vs) : ""}
${table && `<details><summary>Table</summary><table><tr><th>act</th><th>Fate</th><th>held</th><th>won</th><th>done</th></tr>${table}</table></details>`}</section>`;
}

createServer((req, res) => {
  const q = new URL(req.url ?? "/", "http://x").searchParams;
  const ok = (n: string) => n && existsSync(`${ROOT}${n}/meta.json`);
  const names = q.get("run")?.split(",").filter(ok) ?? readdirSync(ROOT).sort().reverse().filter(ok).slice(0, 3);
  const vs = ok(q.get("vs") ?? "") ? load(q.get("vs")!) : undefined;
  res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
  res.end(`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta http-equiv="refresh" content="30"><title>arcs runs</title>
<style>body{background:#120f24;color:${INK};font:14px/1.5 system-ui;margin:2rem auto;max-width:44rem;padding:0 1rem}h2{overflow-wrap:anywhere}h2{color:#e0a33c;font-size:1rem;margin:2rem 0 0}h3{font-size:.9rem;margin:1.5rem 0 .25rem}
.bar{background:#ece8ff14;height:.5rem}.bar div{background:#e0a33c;height:100%}table{border-collapse:collapse}td,th{padding:0 1rem 0 0;text-align:left}td:nth-child(n+3){text-align:right}
svg text{fill:${MUTED};font-size:11px}svg text.ink{fill:${INK};font-size:12px}svg text.small{fill:${INK};font-size:10px}.grid{stroke:#ece8ff14}.people{fill:#ece8ff1f;stroke:#ece8ff33}
.legend{display:flex;gap:1rem;flex-wrap:wrap;margin:0;font-size:12px}.legend i{display:inline-block;width:.7rem;height:.7rem;border-radius:2px;margin-right:.35rem;vertical-align:-1px}summary{cursor:pointer;margin-top:1rem}details{overflow-x:auto}
@media (max-width:500px){body{font-size:13px;margin:1rem auto}svg text{font-size:18px}svg text.ink{font-size:19px}svg text.small{font-size:17px}td,th{padding-right:.6rem}}</style>
${vs ? `<p>Baseline: ${vs.name}</p>` : ""}${names.map((n) => section(load(n), vs, q.get("fate") ?? undefined)).join("")}`);
}).listen(3052, () => console.log("http://localhost:3052"));
