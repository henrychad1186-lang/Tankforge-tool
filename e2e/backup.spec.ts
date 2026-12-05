import { test, expect } from "@playwright/test";
import { job, seedStorage, readStorage, downloadBackup, restoreBackup, inputValues, switchToJob, trackPageErrors, type Job } from "./helpers";

const DEVICE_JOBS = [job("default-job", "Default Job Site"), job("job-b", "Field Job B")];

test("full restore brings back jobs, active job, job data and raw-text keys", async ({ page }) => {
  const errors = trackPageErrors(page);
  await seedStorage(
    page,
    {
      "ust-hub-jobList": DEVICE_JOBS,
      "ust-hub-activeJobId": "job-b",
      "ust-hub-v2-job-b-excavation": { excInputMode: "decimal", decTransitShot: "6.25" },
    },
    { "ust-hub-gemini-key": "AIzaTESTKEY" }
  );
  const backup = await downloadBackup(page);

  await seedStorage(page, {});
  await restoreBackup(page, backup, "replace");

  expect((await readStorage<Job[]>(page, "ust-hub-jobList"))?.map((j) => j.name)).toEqual(["Default Job Site", "Field Job B"]);
  expect(await readStorage(page, "ust-hub-activeJobId")).toBe("job-b");
  expect(await page.evaluate(() => localStorage.getItem("ust-hub-gemini-key"))).toBe("AIzaTESTKEY");
  expect(await inputValues(page)).toContain("6.25");
  expect(errors).toEqual([]);
});

test("merge restore keeps this device's jobs and active job", async ({ page }) => {
  const errors = trackPageErrors(page);
  const backupJobs = [job("default-job", "Default Job Site"), job("job-c", "Office Job C")];
  const backup = JSON.stringify({
    app: "UST Field Hub",
    version: "2.1.0",
    exportedAt: "2026-12-01T00:00:00Z",
    jobList: backupJobs,
    activeJobId: "job-c",
    records: {
      "ust-hub-jobList": backupJobs,
      "ust-hub-activeJobId": "job-c",
      "ust-hub-v2-job-c-excavation": { excInputMode: "decimal", decTransitShot: "9.99" },
    },
    photos: [],
  });
  await seedStorage(page, { "ust-hub-jobList": DEVICE_JOBS, "ust-hub-activeJobId": "job-b" });

  await restoreBackup(page, backup, "merge");

  expect((await readStorage<Job[]>(page, "ust-hub-jobList"))?.map((j) => j.name)).toEqual([
    "Default Job Site",
    "Field Job B",
    "Office Job C",
  ]);
  expect(await readStorage(page, "ust-hub-activeJobId")).toBe("job-b");
  // Regression check for #16: nothing written under the v2 prefix for the job list
  expect(await readStorage(page, "ust-hub-v2-jobList")).toBeNull();
  await switchToJob(page, "Office Job C");
  expect(await inputValues(page)).toContain("9.99");
  expect(errors).toEqual([]);
});

test("recovers jobs a bad merge (#16) left in the stray v2 job list", async ({ page }) => {
  await seedStorage(page, {
    "ust-hub-jobList": [job("default-job", "Default Job Site"), job("job-c", "Office Job C")],
    "ust-hub-activeJobId": "job-c",
    "ust-hub-v2-jobList": [
      job("default-job", "Default Job Site"),
      job("job-b", "Field Job B"),
      job("job-c", "Office Job C"),
      job("job-d", "Deleted Job D"),
    ],
    "ust-hub-v2-activeJobId": "job-b",
    "ust-hub-v2-job-b-excavation": { excInputMode: "decimal", decTransitShot: "7.25" },
  });

  // Field Job B has saved data -> restored; Deleted Job D has none -> stays gone
  await expect
    .poll(async () => (await readStorage<Job[]>(page, "ust-hub-jobList"))?.map((j) => j.name))
    .toEqual(["Default Job Site", "Office Job C", "Field Job B"]);
  expect(await readStorage(page, "ust-hub-v2-jobList")).toBeNull();
  expect(await readStorage(page, "ust-hub-v2-activeJobId")).toBeNull();
  await switchToJob(page, "Field Job B");
  expect(await inputValues(page)).toContain("7.25");
});
