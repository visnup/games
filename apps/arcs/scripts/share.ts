/**
 * Draws `public/share.jpg`, the site's share card, from the home page's sky, and `public/share-title.png`, the title on
 * the tables' cards. Needs `pnpm dev`. `node scripts/share.ts http://localhost:3050`
 */
import { chromium } from "@playwright/test";

const site = process.argv[2] ?? "http://localhost:3050";
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
await page.goto(site);
const word = (size: number) => `<span style="font:700 ${size}px/1 var(--font-display);font-variant-caps:small-caps;letter-spacing:.05em">Arcs</span>`;
const title = `<div style="position:absolute;left:0;top:8px;display:flex;align-items:center;gap:16px"><img src="/favicon.svg" width="48" height="48">${word(52)}</div>`;
await page.locator("main").evaluate((e) => (e.style.visibility = "hidden"));
await page.evaluate(
  (html) => document.body.insertAdjacentHTML("beforeend", `<div id="card" style="position:fixed;inset:0;z-index:99;color:#f4f1ea">${html}</div>`),
  `<div style="height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:26px;text-align:center">
    <img src="/favicon.svg" width="120" height="120">
    ${word(170)}
    <div style="font:500 34px/1.35 var(--font-sans);width:760px;text-wrap:balance">Fleets, cities, and a fickle Court. Play online with friends or bots.</div>
  </div>`,
);
await page.waitForTimeout(2500);
await page.screenshot({ path: "public/share.jpg", type: "jpeg", quality: 90 });
await page.evaluate((title) => {
  document.documentElement.style.background = document.body.style.background = "none";
  for (const e of document.body.children) if (e.id !== "card") (e as HTMLElement).style.display = "none";
  document.querySelector("#card")!.innerHTML = title;
}, title);
await page.screenshot({ path: "public/share-title.png", omitBackground: true, clip: { x: 0, y: 0, width: 200, height: 64 } });
await browser.close();
