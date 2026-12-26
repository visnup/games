/**
 * Draws the share cards' art from a bot game on the test page: `public/share.jpg` for the site,
 * `public/share-table.jpg` behind a table with no game yet, and `public/share-title.png` for the rest. Needs `pnpm dev`.
 * `node scripts/share.ts http://localhost:3050`
 */
import { chromium } from "@playwright/test";

const site = process.argv[2] ?? "http://localhost:3050";
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
await page.goto(`${site}/-/test/game?seed=8&players=4&leaders&at=260`);
await page.locator("svg g path").nth(200).waitFor({ state: "attached", timeout: 60e3 });
// the map alone, off to the right
await page.evaluate(() => {
  const size = (e: Element) => e.querySelectorAll("*").length;
  const map = [...document.querySelectorAll("svg")].reduce((a, b) => (size(b) > size(a) ? b : a));
  for (let e: Element = map; e !== document.body; e = e.parentElement!) for (const s of e.parentElement!.children) if (s !== e) (s as HTMLElement).style.visibility = "hidden";
  const { x, y, width, height } = map.getBoundingClientRect();
  const pane = map.parentElement!.parentElement!;
  pane.style.transform = `translate(${840 - x - width / 2}px, ${325 - y - height / 2}px) scale(1.3)`;
  pane.style.transformOrigin = `${x + width / 2}px ${y + height / 2}px`;
  pane.style.overflow = "visible";
  document.body.insertAdjacentHTML("beforeend", '<div id="card" style="position:fixed;inset:0;z-index:99;color:#f4f1ea"></div>');
});
const draw = async (file: string, html: string) => {
  await page.locator("#card").evaluate((e, html) => (e.innerHTML = html), html);
  await page.waitForTimeout(500);
  await page.screenshot({ path: `public/${file}`, type: "jpeg", quality: 86 });
};
const shade = (to: number) => `<div style="position:absolute;inset:0;background:linear-gradient(90deg,#14112afa 28%,#14112ad0 ${to - 20}%,#14112a00 ${to}%)"></div>`;
const word = (size: number) => `<span style="font:700 ${size}px/1 var(--font-display);font-variant-caps:small-caps;letter-spacing:.05em">Arcs</span>`;
await draw(
  "share.jpg",
  `${shade(62)}<div style="position:absolute;left:72px;top:0;height:100%;width:470px;display:flex;flex-direction:column;justify-content:center;gap:22px">
    <img src="/favicon.svg" width="104" height="104">
    ${word(150)}
    <div style="font:500 32px/1.35 var(--font-sans);text-wrap:balance">Fleets, cities, and a fickle Court. Play online with friends or bots.</div>
  </div>`,
);
await draw("share-table.jpg", `${shade(72)}<div style="position:absolute;left:64px;top:48px;display:flex;align-items:center;gap:16px"><img src="/favicon.svg" width="48" height="48">${word(52)}</div>`);
await page.evaluate(() => {
  document.documentElement.style.background = document.body.style.background = "none";
  for (const e of document.body.children) if (e.id !== "card") (e as HTMLElement).style.display = "none";
});
await page.locator("#card").evaluate((e) => (e.firstElementChild!.remove(), ((e.firstElementChild as HTMLElement).style.cssText += "left:0;top:8px")));
await page.screenshot({ path: "public/share-title.png", omitBackground: true, clip: { x: 0, y: 0, width: 200, height: 64 } });
await browser.close();
