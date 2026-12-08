import { expect, test } from "@playwright/test";
import { randomUUID } from "crypto";

test("deals a game against four bots", async ({ page }) => {
  await page.goto(`/${randomUUID()}`);
  await page.getByRole("button", { name: "Deal 5 players" }).click();
  await expect(page.getByText("Your hand")).toBeVisible();
  await expect(page.locator("section.seat").getByText("Medium", { exact: true })).toHaveCount(4);
});

test("a reload keeps your seat", async ({ page }) => {
  await page.goto(`/${randomUUID()}`);
  await page.getByRole("button", { name: "Deal 5 players" }).click();
  await expect(page.getByText("Your hand")).toBeVisible();
  await page.reload();
  await expect(page.getByText("Your hand")).toBeVisible();
});

test("plays a whole game against Medium", async ({ page }) => {
  test.setTimeout(120e3);
  await page.goto(`/${randomUUID()}`);
  await page.getByRole("button", { name: "Deal 5 players" }).click();
  const box = page.locator("[data-decision]");
  const end = page.getByText(/ won with |No one won/);
  for (;;) {
    await expect(end.or(box).first()).toBeVisible({ timeout: 10e3 });
    if (await end.isVisible()) break;
    const n = await box.getAttribute("data-decision");
    await page
      .getByRole("button", { name: /^Reveal / })
      .first()
      .click();
    await expect(page.locator(`[data-decision="${n}"]`)).toHaveCount(0);
  }
});
