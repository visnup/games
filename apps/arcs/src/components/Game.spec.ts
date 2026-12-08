import { expect, type Locator, type Page, test } from "@playwright/test";
import { randomUUID } from "crypto";

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("step", "off"));
});

test("deals a game against two bots", async ({ page }) => {
  await page.goto(`/${randomUUID()}`);
  await page.getByRole("button", { name: "Deal 3 players" }).click();
  await expect(page.getByText(/\(you\)/)).toBeVisible();
  await expect(page.locator("section.seat").filter({ hasText: "(Hard)" })).toHaveCount(2);
  await expect(page.getByRole("img", { name: "The map" })).toBeVisible();
});

test("a reload keeps your seat", async ({ page }) => {
  await page.goto(`/${randomUUID()}`);
  await page.getByRole("button", { name: "Deal 3 players" }).click();
  await expect(page.getByText(/\(you\)/)).toBeVisible();
  await page.reload();
  await expect(page.getByText(/\(you\)/)).toBeVisible();
});

test("moves ships on the map", async ({ page }) => {
  test.setTimeout(60e3);
  await page.goto(`/${randomUUID()}`);
  await page.getByRole("button", { name: "Deal 3 players" }).click();
  const move = page.getByRole("button", { name: "Move", exact: true });
  // lead and act until a move is on offer: a lit system with a lit neighbor
  while (!(await move.isVisible())) {
    const lit = page.locator("g[data-system]:has(.animate-pulse)");
    if (await lit.count()) {
      await lit.first().click();
      const to = page.locator("g[data-system]:has(.animate-pulse)");
      if (await to.count()) {
        await to.first().click();
        continue;
      }
      await page.getByRole("button", { name: "Back" }).click();
    }
    await page.locator("button.option").first().click();
    await page.waitForTimeout(100);
  }
  const log = page.locator("ol li");
  const before = await log.count();
  await move.click();
  await expect(log.filter({ hasText: /Move \d+ ship/ }).last()).toBeVisible();
  expect(await log.count()).toBeGreaterThanOrEqual(Math.min(before, 9));
});

for (const campaign of [false, true])
  test(`plays a whole ${campaign ? "campaign" : "game"}`, async ({ page }) => {
    test.setTimeout(campaign ? 600e3 : 120e3);
    await page.goto(`/${randomUUID()}`);
    if (campaign) await page.getByLabel("The Blighted Reach campaign").check();
    await page.getByRole("button", { name: "Deal 3 players" }).click();
    if (campaign) await expect(page.getByText("Act 1").first()).toBeVisible();
    await playToTheEnd(page);
  });

async function playToTheEnd(page: Page) {
  const over = page.getByText(/ won with \d+ Power|The game ended/);
  while (!(await over.isVisible())) {
    const end = page.getByRole("button", { name: /^(End my turn|Pass|Keep my hand|Don't seize|Don't reroll|Stop)$/ });
    const option = page.locator("button.option");
    const play = page.getByRole("button", { name: /^(Lead|Surpass|Copy|Pivot)$/ });
    // a campaign's End my turn sometimes never passed click()'s stability check, and the decision can change under a click
    const click = (l: Locator) => l.dispatchEvent("click", undefined, { timeout: 5e3 }).catch(() => {});
    if (await end.count()) await click(end.first());
    else if (await option.count()) await click(option.first());
    else if (await play.count()) await click(play.first());
    else if (await page.getByRole("button", { name: "Back" }).isVisible()) await page.getByRole("button", { name: "Back" }).click();
    else if (await page.locator("g[data-system]:has(.animate-pulse)").count()) await page.locator("g[data-system]:has(.animate-pulse)").first().click();
    await page.waitForTimeout(100);
  }
  await expect(page.getByText(/wins with \d+ Power/)).toBeVisible();
}

test("two people at one table each see the game", async ({ browser }) => {
  const table = randomUUID();
  const [a, b] = await Promise.all([browser.newPage(), browser.newPage()]);
  await a.goto(`/${table}`);
  await b.goto(`/${table}`);
  await expect(a.getByText("Player 2")).toBeVisible({ timeout: 10e3 });
  await a.getByRole("button", { name: "Remove bot" }).first().click();
  await a.getByRole("button", { name: "Deal 3 players" }).click();
  for (const page of [a, b]) await expect(page.getByText(/\(you\)/)).toBeVisible();
});
