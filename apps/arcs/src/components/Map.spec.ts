import { expect, test } from "@playwright/test";

test.use({ launchOptions: {} });

// after a change to how the map draws, look over what `pnpm exec playwright test Map.spec --update-snapshots` changes

for (const [name, query, systems] of [
  ["ships and tokens pack into every system", "", 24],
  ["ships and tokens pack with two clusters out of play", "?out=2,5", 16],
  ["counted ships pack into every system", "?counts", 24],
] as const)
  test(name, async ({ page }) => {
    await page.setViewportSize({ width: 1400, height: 1400 });
    await page.goto(`/-/test/ships${query}`);
    await expect(page.locator("[data-system]")).toHaveCount(systems);
    // fleets run on past the map's rim
    await page.getByTitle("Zoom out").click();
    // the map sharpens once the zoom settles
    await expect(page.locator("[style*=will-change]")).toHaveCount(0);
    await expect(page).toHaveScreenshot();
  });

test("panning stops with the map's edge in the middle", async ({ page }) => {
  await page.setViewportSize({ width: 1000, height: 1000 });
  await page.goto("/-/test/ships?out=1,2,3,4,5");
  const map = page.getByRole("img", { name: "The map", exact: true });
  await expect(map).toBeVisible();
  await page.mouse.move(500, 500);
  for (let i = 0; i < 5; i++) await page.mouse.wheel(-1001, 1);
  await expect.poll(async () => (await map.boundingBox())!.x).toBeCloseTo(500, -1);
});
