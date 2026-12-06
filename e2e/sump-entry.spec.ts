import { test, expect } from "@playwright/test";
import { job, seedStorage } from "./helpers";

// Defaults: 4.50' shot, 118" tank, 56" cover, 40 ft run @ 1/8"/ft (values verified by hand in PR #4)
test.beforeEach(async ({ page }) => {
  await seedStorage(page, { "ust-hub-jobList": [job("default-job", "Default Job Site")], "ust-hub-activeJobId": "default-job" });
});

const cases = [
  { entry: "12", expected: /ABOVE sump entry/ },
  { entry: "22.5", expected: /Pipe lands on sump entry/ },
  { entry: "24", expected: /BELOW sump entry/ },
];

for (const { entry, expected } of cases) {
  test(`sump entry ${entry}" above tank top -> ${expected.source}`, async ({ page }) => {
    await page.getByPlaceholder(/entry boot centerline/i).fill(entry);
    await expect(page.getByText(expected).first()).toBeVisible();
  });
}

test("no sump card when entry height is blank", async ({ page }) => {
  await expect(page.getByText(/Pipe lands on sump entry|BELOW sump entry|ABOVE sump entry/)).toHaveCount(0);
});
