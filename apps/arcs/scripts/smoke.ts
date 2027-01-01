// After a deploy: deals a game against two Medium bots on the live site, makes a few picks, reloads,
// then deletes the game. Exits 1 if any step or the page fails.
// `pnpm smoke`. `--local` tries it on the dev server.
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { parseArgs } from "node:util";
import { chromium } from "@playwright/test";

const { values: args } = parseArgs({ options: { local: { type: "boolean" } } });
const site = args.local ? "http://localhost:3050" : "https://arcs.place";
const PICKS = 5;

const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  page.setDefaultTimeout(20e3);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.addInitScript(() => localStorage.setItem("step", "off"));
  await page.goto(`${site}/smoke-test-${randomUUID().slice(0, 8)}`);
  await page.getByRole("button", { name: "Start with 2 bots" }).click();
  const box = page.locator("[data-decision]");
  // what's under a closed "No effect" is hidden
  const button = box
    .locator("button.option, [data-stop]")
    .or(box.getByRole("button", { name: /^(Move|End my turn|Keep this arrangement|Pass|Don’t seize)$/ }))
    .filter({ visible: true });
  const lit = page.locator("g[data-system]:has(.animate-pulse)");
  for (let k = 0; k < PICKS; k++) {
    const next = page.locator(`[data-decision]:not([data-decision="${await box.getAttribute("data-decision")}"])`);
    await button.or(lit).first().waitFor();
    // some decisions are only moves: from one lit system, to another
    for (let c = 0; c < 4 && !(await button.count()) && !(await next.count()); c++) {
      await lit.first().dispatchEvent("click");
      await page.waitForTimeout(300);
    }
    if (await button.count()) await button.first().click();
    await next.waitFor();
  }
  await page.reload();
  await page.locator("section.seat").getByText("you", { exact: true }).waitFor();
  await page.locator("[data-decision]").waitFor();
  if (errors.length) throw new Error(errors.join("\n"));
  const { git } = await (await page.request.get(`${site}/api/version`)).json();
  console.log(`${site} plays, at ${git}`);
} catch (e) {
  console.error(`${site} failed:`, e);
  process.exitCode = 1;
} finally {
  await browser.close();
  const games = execFileSync("pnpm", ["exec", "convex", "run", ...(args.local ? [] : ["--deployment", "visnup:arcs:prod"]), "test:clear"], { encoding: "utf8" });
  console.log(`deleted ${games.trim()} test game`);
}
