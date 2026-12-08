import { expect, test } from "@playwright/test";
import { randomUUID } from "crypto";

test("deals a game against three bots", async ({ page }) => {
  await page.goto(`/${randomUUID()}`);
  await page.getByRole("button", { name: "Deal 4 players" }).click();
  await expect(page.getByRole("heading", { name: /^You/ })).toBeVisible();
  await expect(page.getByRole("heading", { name: /^Bot/ })).toHaveCount(3);
});

test("a reload keeps your seat", async ({ page }) => {
  await page.goto(`/${randomUUID()}`);
  await page.getByRole("button", { name: "Deal 4 players" }).click();
  await expect(page.getByRole("heading", { name: /^You/ })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("heading", { name: /^You/ })).toBeVisible();
  await expect(page.getByRole("heading", { name: /^Bot/ })).toHaveCount(3);
});

test("plays a whole game by taking the Hint", async ({ page }) => {
  test.setTimeout(40e3);
  await page.goto(`/${randomUUID()}`);
  await page.getByRole("button", { name: "Remove bot" }).first().click();
  await page.getByRole("button", { name: "Deal 3 players" }).click();
  const over = page.getByText(/ won$| share the win$/);
  const buttons = [/^Skip$/, /^Continue$/].map((name) => page.getByRole("button", { name }).first());
  buttons.push(page.getByRole("button", { name: "Hint", pressed: false }));
  const hinted = page.locator("[data-hinted]");
  for (;;) {
    await expect(buttons.reduce((a, b) => a.or(b), over.or(hinted)).first()).toBeVisible();
    if (await over.isVisible()) break;
    for (const button of buttons)
      // the bar redraws with every play, so a button can go before the click lands
      if (await button.isVisible()) await button.click({ timeout: 1e3 }).catch(() => {});
    // the hinted card can be under its neighbor, so a click at its middle would play that one
    if (await hinted.isVisible()) await hinted.dispatchEvent("click", undefined, { timeout: 1e3 }).catch(() => {});
  }
  await expect(over).toBeVisible();
});

test("two people at one table each see the game", async ({ browser }) => {
  const table = randomUUID();
  const [a, b] = await Promise.all([browser.newPage(), browser.newPage()]);
  await a.goto(`/${table}`);
  await b.goto(`/${table}`);
  await expect(a.getByText("Player 2")).toBeVisible();
  await a.getByRole("button", { name: "Remove bot" }).first().click();
  await a.getByRole("button", { name: "Deal 4 players" }).click();
  for (const page of [a, b]) await expect(page.getByRole("heading", { name: /^You/ })).toBeVisible();
});
