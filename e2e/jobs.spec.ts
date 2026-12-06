import { test, expect } from "@playwright/test";
import { job, seedStorage, readStorage, jobMenuButton, switchToJob, inputValues, trackPageErrors, type Job } from "./helpers";

test.beforeEach(async ({ page }) => {
  await seedStorage(page, {
    "ust-hub-jobList": [job("default-job", "Default Job Site"), job("job-2", "Shell 4471")],
    "ust-hub-activeJobId": "default-job",
    "ust-hub-v2-default-job-excavation": { excInputMode: "decimal", decTransitShot: "3.10" },
    "ust-hub-v2-job-2-excavation": { excInputMode: "decimal", decTransitShot: "6.25" },
  });
});

test("each job keeps its own data when switching", async ({ page }) => {
  const errors = trackPageErrors(page);
  expect(await inputValues(page)).toContain("3.10");

  await switchToJob(page, "Shell 4471");
  expect(await inputValues(page)).toContain("6.25");
  await page.locator('input[value="6.25"]').first().fill("7.75");

  await switchToJob(page, "Default Job Site");
  expect(await inputValues(page)).toContain("3.10");
  expect(await inputValues(page)).not.toContain("7.75");

  await switchToJob(page, "Shell 4471");
  expect(await inputValues(page)).toContain("7.75");
  expect(errors).toEqual([]);
});

test("duplicating a job copies its data, deleting it removes it", async ({ page }) => {
  page.on("dialog", (d) => d.accept());
  await switchToJob(page, "Shell 4471");

  await jobMenuButton(page).click();
  await page.locator('[title="Duplicate this job site"]').last().click();
  await expect(jobMenuButton(page)).toContainText("Shell 4471 (Copy)");
  expect(await inputValues(page)).toContain("6.25");
  const copyId = await readStorage<string>(page, "ust-hub-activeJobId");
  expect(copyId).not.toBe("job-2");

  await jobMenuButton(page).click();
  await page.locator('[title="Delete job"]').last().click();
  await expect
    .poll(async () => (await readStorage<Job[]>(page, "ust-hub-jobList"))?.map((j) => j.name))
    .toEqual(["Default Job Site", "Shell 4471"]);
  const leftover = await page.evaluate((id) => Object.keys(localStorage).filter((k) => k.includes(`-${id}-`)), copyId);
  expect(leftover).toEqual([]);
});
