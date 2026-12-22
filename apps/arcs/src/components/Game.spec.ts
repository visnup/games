import { expect, type Locator, type Page, test } from "@playwright/test";
import { randomUUID } from "crypto";

test("starts a game against two bots", async ({ page }) => {
  await page.goto(`/${randomUUID()}`);
  await page.getByRole("button", { name: "Start 3-player game" }).click();
  await expect(page.getByText(/\(you\)/)).toBeVisible();
  await expect(page.locator("section.seat").filter({ hasText: "(Medium)" })).toHaveCount(2);
  await expect(page.getByRole("img", { name: "The map", exact: true })).toBeVisible();
});

test("a reload keeps your seat", async ({ page }) => {
  await page.goto(`/${randomUUID()}`);
  await page.getByRole("button", { name: "Start 3-player game" }).click();
  await expect(page.getByText(/\(you\)/)).toBeVisible();
  await page.reload();
  await expect(page.getByText(/\(you\)/)).toBeVisible();
});

test("moves ships on the map", async ({ page }) => {
  test.setTimeout(12e3);
  await page.goto(`/${randomUUID()}`);
  const start = page.getByRole("button", { name: "Start 3-player game" });
  await expect(start).toBeVisible();
  await start.click();
  const move = page.getByRole("button", { name: "Move", exact: true });
  // a lit system, then a lit neighbor
  await play(page, move, (k) => [k.lit, k.option, k.confirm, k.end]);
  const log = page.locator("ol li");
  const before = await log.count();
  await move.click();
  await expect(log.filter({ hasText: /Move \d+ ship/ }).last()).toBeVisible();
  expect(await log.count()).toBeGreaterThanOrEqual(Math.min(before, 9));
});

test("plays a whole game against Hard", async ({ page }) => {
  test.setTimeout(60e3);
  await page.goto(`/${randomUUID()}`);
  await expect(page.getByRole("button", { name: "Start 3-player game" })).toBeVisible();
  for (const hard of await page.getByRole("button", { name: "Hard" }).all()) await hard.click();
  await page.getByRole("button", { name: "Start 3-player game" }).click();
  await playToTheEnd(page, 10e3);
  await page.getByRole("button", { name: "Start a new game" }).click();
  await expect(page.getByRole("button", { name: "Start 3-player game" })).toBeVisible();
  await expect(page.getByRole("img", { name: "The map", exact: true })).toHaveCount(0);
});

test("plays a whole campaign", async ({ page }) => {
  test.setTimeout(300e3);
  await page.goto(`/${randomUUID()}`);
  await page.getByLabel("The Blighted Reach").check();
  await page.getByRole("button", { name: "Start 3-player game" }).click();
  await expect(page.getByText("Act 1").first()).toBeVisible();
  await playToTheEnd(page, 30e3);
});

async function playToTheEnd(page: Page, bots?: number) {
  await play(page, page.getByText(/ won with \d+ Power|The game ended/), (k) => [k.end, k.option, k.confirm, k.lit], bots);
  await expect(page.getByText(/wins with \d+ Power/)).toBeVisible();
}

/** Clicks the first of `order`'s locators that's there, at each of your decisions, until `until` shows. `bots` is how long the bots may take. */
async function play(page: Page, until: Locator, order: (k: Record<"end" | "option" | "confirm" | "lit", Locator>) => Locator[], bots = 2e3) {
  const box = page.locator("[data-decision]");
  const k = {
    end: box.getByRole("button", { name: /^(End my turn|Start the next chapter|Pass|Keep my hand|Don’t seize|Don’t reroll|Stop)$/ }),
    option: box.locator("button.option"),
    confirm: box.getByRole("button", { name: /^(Lead|Surpass|Copy|Pivot|Battle|Move)$/ }),
    lit: page.locator("g[data-system]:has(.animate-pulse)"),
  };
  for (;;) {
    await expect(until.or(box).first()).toBeVisible({ timeout: bots });
    if (await until.isVisible()) return;
    const n = await box.getAttribute("data-decision");
    let picked: Locator | undefined;
    for (const l of order(k))
      if (await l.count()) {
        picked = l;
        break;
      }
    if (!picked) continue;
    // a wedge's middle can lie in a neighbor, where a click at it lands
    if (picked === k.lit) await picked.first().dispatchEvent("click");
    else await picked.first().click();
    // picking a system only lights its neighbors
    if (picked !== k.lit) await expect(page.locator(`[data-decision="${n}"]`)).toHaveCount(0, { timeout: bots });
  }
}

test("two people at one table each see the game", async ({ browser }) => {
  const table = randomUUID();
  const [a, b] = await Promise.all([browser.newPage(), browser.newPage()]);
  await a.goto(`/${table}`);
  await b.goto(`/${table}`);
  await expect(a.getByText("Player 2")).toBeVisible();
  await a.getByRole("button", { name: "Remove bot" }).first().click();
  await a.getByRole("button", { name: "Start 3-player game" }).click();
  for (const page of [a, b]) await expect(page.getByText(/\(you\)/)).toBeVisible();
});

test("closing a tab leaves the table at once", async ({ browser }) => {
  const url = `/${randomUUID()}`;
  // browser.newPage()'s close would end its whole context before the page unloads
  const [a, b] = await Promise.all([0, 1].map(async () => (await browser.newContext()).newPage()));
  await a.goto(url);
  await expect(a.getByRole("button", { name: "Start 3-player game" })).toBeVisible();
  await b.goto(url);
  await expect(a.getByRole("button", { name: "Start 4-player game" })).toBeVisible();
  await b.close({ runBeforeUnload: true });
  await expect(a.getByRole("button", { name: "Start 3-player game" })).toBeVisible({ timeout: 5e3 });
});
