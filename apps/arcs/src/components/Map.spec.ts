import { expect, test } from "@playwright/test";

test.use({ launchOptions: {} });

// after a change to how the map draws, look over what `pnpm exec playwright test Map.spec --update-snapshots` changes

test("ships and tokens pack into every system", async ({ page }) => {
  await page.setViewportSize({ width: 1400, height: 1400 });
  await page.goto("/-/test/ships");
  await expect(page.locator("[data-system]")).toHaveCount(24);
  // fleets run on past the map's rim
  await page.getByTitle("Zoom out").click();
  await expect(page).toHaveScreenshot();
});

test("panning stops with the map's edge in the middle", async ({ page }) => {
  await page.setViewportSize({ width: 1000, height: 1000 });
  await page.goto("/-/test/ships");
  const map = page.getByRole("img", { name: "The map", exact: true });
  await expect(map).toBeVisible();
  await page.mouse.move(500, 500);
  for (let i = 0; i < 5; i++) await page.mouse.wheel(-1001, 1);
  await expect.poll(async () => (await map.boundingBox())!.x).toBeCloseTo(500, -1);
});
