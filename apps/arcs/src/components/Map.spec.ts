import { expect, test } from "@playwright/test";

// after a change to how the map draws, look over what `pnpm exec playwright test Map.spec --update-snapshots` changes
for (const [name, query] of [
  ["fleets that fit keep their blocks", "out=2,5&gates=2"],
  ["a big fleet lines up along its gate, or counts beside a token", "out=2,5&gates=7"],
  ["two fleets line up together", "out=2,5&gates=4,3"],
  ["narrow gates", "gates=5"],
  ["a fleet too big for any gate counts", "gates=12"],
])
  test(name, async ({ page }) => {
    await page.setViewportSize({ width: 1000, height: 1000 });
    await page.goto(`/-/test/ships?${query}`);
    await expect(page.locator("[data-system]")).toHaveCount(query.startsWith("out") ? 16 : 24);
    // the gates' ring
    await expect(page).toHaveScreenshot({ clip: { x: 210, y: 210, width: 580, height: 580 } });
  });
