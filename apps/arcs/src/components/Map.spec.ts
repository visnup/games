import { expect, test } from "@playwright/test";

test.use({ launchOptions: {} });

// after a change to how the map draws, look over what `pnpm exec playwright test Map.spec --update-snapshots` changes

test("fleets that fit keep their blocks", async ({ page }) => {
  await page.setViewportSize({ width: 1000, height: 1000 });
  await page.goto("/-/test/ships?out=2,5&gates=2");
  await expect(page.locator("[data-system]")).toHaveCount(16);
  await expect(page).toHaveScreenshot({ clip: { x: 210, y: 210, width: 580, height: 580 } });
});

for (const [i, name] of [
  [8, "a lone fleet of 11 in a gate"],
  [12, "4 fleets in a gate"],
  [15, "4 fleets, a Flagship and tokens at a planet"],
  [20, "3 fleets and Blight in a gate"],
  [22, "5 fleets at a planet"],
  [25, "5 fleets in a gate"],
] as const)
  test(name, async ({ page }) => {
    await page.goto(`/-/test/crowds?i=${i}`);
    await expect(page.locator("[data-system]").first()).toBeAttached();
    await expect(page).toHaveScreenshot({ clip: { x: 0, y: 0, width: 340, height: 340 } });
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
