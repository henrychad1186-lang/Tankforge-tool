import { test, expect } from "@playwright/test";
import { job, seedStorage, readStorage, trackPageErrors } from "./helpers";

test("storage-full banner shows, keeps edits in memory, and clears once space frees up", async ({ page }) => {
  const errors = trackPageErrors(page);
  await seedStorage(page, { "ust-hub-jobList": [job("default-job", "Default Job Site")], "ust-hub-activeJobId": "default-job" });
  // Toggle a simulated quota error
  await page.evaluate(() => {
    const real = Storage.prototype.setItem;
    (window as unknown as { __full: boolean }).__full = false;
    Storage.prototype.setItem = function (k: string, v: string) {
      if ((window as unknown as { __full: boolean }).__full) throw new DOMException("full", "QuotaExceededError");
      return real.call(this, k, v);
    };
  });
  const banner = page.getByText(/Device storage is full/);
  const sump = page.getByPlaceholder(/entry boot centerline/i);

  await page.evaluate(() => ((window as unknown as { __full: boolean }).__full = true));
  await sump.fill("18");
  await expect(banner).toBeVisible();
  await expect(sump).toHaveValue("18");

  // Space frees up; any later save (here: sunlight mode, a different key) retries the held edit
  await page.evaluate(() => ((window as unknown as { __full: boolean }).__full = false));
  await page.locator('[title^="Toggle High-Contrast Outdoor Sunlight"]').click();
  await expect(banner).toBeHidden();
  const exc = await readStorage<{ sumpEntryHeightIn?: string }>(page, "ust-hub-v2-default-job-excavation");
  expect(exc?.sumpEntryHeightIn).toBe("18");
  expect(errors).toEqual([]);
});
