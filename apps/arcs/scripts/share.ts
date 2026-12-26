/**
 * Draws the share cards' art: `public/share.jpg` for the site, `public/share-base.jpg` and `public/share-campaign.jpg`
 * behind tables with no game yet, from bot games on the test page, and `public/share-title.png` for the rest.
 * Needs `pnpm dev`. `node scripts/share.ts http://localhost:3050`
 */
import { chromium } from "@playwright/test";

const site = process.argv[2] ?? "http://localhost:3050";
const browser = await chromium.launch();
const open = async (path: string) => {
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
  await page.goto(`${site}${path}`);
  return page;
};
type Page = Awaited<ReturnType<typeof open>>;
const word = (size: number) => `<span style="font:700 ${size}px/1 var(--font-display);font-variant-caps:small-caps;letter-spacing:.05em">Arcs</span>`;
const title = `<div style="position:absolute;left:64px;top:48px;display:flex;align-items:center;gap:16px"><img src="/favicon.svg" width="48" height="48">${word(52)}</div>`;
const shade = (to: number) => `<div style="position:absolute;inset:0;background:linear-gradient(90deg,#14112afa 28%,#14112ad0 ${to - 20}%,#14112a00 ${to}%)"></div>`;
const cover = (page: Page, html: string) => page.evaluate((html) => document.body.insertAdjacentHTML("beforeend", `<div id="card" style="position:fixed;inset:0;z-index:99;color:#f4f1ea">${html}</div>`), html);

/** The map alone, off to the right, under `html`. */
async function map(file: string, query: string, html: string) {
  const page = await open(`/-/test/game?${query}`);
  await page.locator("svg g path").nth(200).waitFor({ state: "attached", timeout: 60e3 });
  await page.evaluate(() => {
    const size = (e: Element) => e.querySelectorAll("*").length;
    const map = [...document.querySelectorAll("svg")].reduce((a, b) => (size(b) > size(a) ? b : a));
    for (let e: Element = map; e !== document.body; e = e.parentElement!) for (const s of e.parentElement!.children) if (s !== e) (s as HTMLElement).style.visibility = "hidden";
    const { x, y, width, height } = map.getBoundingClientRect();
    const pane = map.parentElement!.parentElement!;
    pane.style.transform = `translate(${840 - x - width / 2}px, ${325 - y - height / 2}px) scale(1.3)`;
    pane.style.transformOrigin = `${x + width / 2}px ${y + height / 2}px`;
    pane.style.overflow = "visible";
  });
  await cover(page, html);
  await page.waitForTimeout(500);
  await page.screenshot({ path: `public/${file}`, type: "jpeg", quality: 86 });
}

/** The home page's sky under the title. */
async function sky() {
  const page = await open("/");
  await page.locator("main").evaluate((e) => (e.style.visibility = "hidden"));
  await cover(
    page,
    `<div style="height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:26px;text-align:center">
      <img src="/favicon.svg" width="120" height="120">
      ${word(170)}
      <div style="font:500 34px/1.35 var(--font-sans);width:760px;text-wrap:balance">Fleets, cities, and a fickle Court. Play online with friends or bots.</div>
    </div>`,
  );
  await page.waitForTimeout(2500);
  await page.screenshot({ path: "public/share.jpg", type: "jpeg", quality: 90 });
  await page.evaluate(
    (title) => {
      document.documentElement.style.background = document.body.style.background = "none";
      for (const e of document.body.children) if (e.id !== "card") (e as HTMLElement).style.display = "none";
      document.querySelector("#card")!.innerHTML = title;
    },
    title.replace("left:64px;top:48px", "left:0;top:8px"),
  );
  await page.screenshot({ path: "public/share-title.png", omitBackground: true, clip: { x: 0, y: 0, width: 200, height: 64 } });
}

await Promise.all([map("share-base.jpg", "seed=8&players=4&leaders&at=260", shade(72) + title), map("share-campaign.jpg", "seed=5&players=4&campaign&at=900", shade(72) + title), sky()]);
await browser.close();
