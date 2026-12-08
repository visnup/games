import { expect, test } from "@playwright/test";
import { randomUUID } from "crypto";

test("deals a game against two bots", async ({ page }) => {
  await page.goto(`/${randomUUID()}`);
  await page.getByRole("button", { name: "Deal 3 players" }).click();
  await expect(page.getByText("Your hand")).toBeVisible();
  await expect(page.locator("section.seat").filter({ hasText: "(Hard)" })).toHaveCount(2);
});

test("a reload keeps your seat", async ({ page }) => {
  await page.goto(`/${randomUUID()}`);
  await page.getByRole("button", { name: "Deal 3 players" }).click();
  await expect(page.getByText("Your hand")).toBeVisible();
  await page.reload();
  await expect(page.getByText("Your hand")).toBeVisible();
});

test("takes back a pick", async ({ page }) => {
  test.setTimeout(30e3);
  await page.goto(`/${randomUUID()}`);
  for (const medium of await page.getByRole("button", { name: "Medium" }).all()) await medium.click();
  await page.getByRole("button", { name: "Deal 3 players" }).click();
  const box = page.locator("[data-decision]");
  const undo = page.getByRole("button", { name: "Undo" });
  for (;;) {
    await expect(box).toBeVisible({ timeout: 10e3 });
    if (await undo.isVisible()) break;
    const n = await box.getAttribute("data-decision");
    await box.locator("button.option").first().click();
    await expect(page.locator(`[data-decision="${n}"]`)).toHaveCount(0);
  }
  const n = Number(await box.getAttribute("data-decision"));
  await undo.click();
  await expect.poll(async () => Number(await box.getAttribute("data-decision"))).toBeLessThan(n);
});

test("plays a whole game against Medium", async ({ page }) => {
  test.setTimeout(120e3);
  await page.goto(`/${randomUUID()}`);
  for (const medium of await page.getByRole("button", { name: "Medium" }).all()) await medium.click();
  await page.getByRole("button", { name: "Deal 3 players" }).click();
  const box = page.locator("[data-decision]");
  const end = page.getByText(/ won with \d+ Influence/);
  for (;;) {
    await expect(end.or(box).first()).toBeVisible({ timeout: 10e3 });
    if (await end.isVisible()) break;
    const n = await box.getAttribute("data-decision");
    await box.locator("button.option").first().click();
    await expect(page.locator(`[data-decision="${n}"]`)).toHaveCount(0);
  }
});
