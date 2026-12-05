import { expect, type Page } from "@playwright/test";

export type Job = { id: string; name: string; updatedAt: string };

export const job = (id: string, name: string): Job => ({ id, name, updatedAt: "2026-12-01T00:00:00.000Z" });

/** Replace all app storage with `entries` (values are JSON-encoded unless `raw`), then reload. */
export async function seedStorage(page: Page, entries: Record<string, unknown>, raw: Record<string, string> = {}) {
  await page.goto("/");
  await page.evaluate(
    ([e, r]) => {
      localStorage.clear();
      for (const [k, v] of Object.entries(e)) localStorage.setItem(k, JSON.stringify(v));
      for (const [k, v] of Object.entries(r)) localStorage.setItem(k, v);
    },
    [entries, raw] as const
  );
  await page.reload();
  await expect(jobMenuButton(page)).toBeVisible();
}

export function readStorage<T = unknown>(page: Page, key: string): Promise<T | null> {
  return page.evaluate((k) => {
    const v = localStorage.getItem(k);
    if (v === null) return null;
    try {
      return JSON.parse(v);
    } catch {
      return v;
    }
  }, key);
}

export const jobMenuButton = (page: Page) => page.locator("button", { hasText: "📁" }).first();

export async function switchToJob(page: Page, name: string) {
  await jobMenuButton(page).click();
  await page.getByText(name, { exact: true }).last().click();
  await expect(jobMenuButton(page)).toContainText(name);
}

export async function openBackup(page: Page) {
  await page.locator('[title^="Backup, export, or restore"]').first().click();
  await expect(page.getByText("Download Backup (.json)")).toBeVisible();
}

export async function downloadBackup(page: Page): Promise<string> {
  await openBackup(page);
  const [download] = await Promise.all([page.waitForEvent("download"), page.getByText("Download Backup (.json)").click()]);
  const stream = await download.createReadStream();
  const chunks: Buffer[] = [];
  for await (const chunk of stream) chunks.push(chunk as Buffer);
  await page.keyboard.press("Escape");
  return Buffer.concat(chunks).toString("utf8");
}

/** Paste a backup into Backup & Sync and apply it; the app reloads afterwards. */
export async function restoreBackup(page: Page, json: string, mode: "merge" | "replace") {
  await openBackup(page);
  if (mode === "replace") await page.getByText("Full Restore").click();
  else await page.locator("button", { hasText: /merge/i }).first().click();
  await page.getByText("📝 Paste").click();
  await page.getByPlaceholder("Paste backup JSON string here...").fill(json);
  await Promise.all([page.waitForEvent("load"), page.getByText("Apply Pasted Data").click()]);
  await expect(jobMenuButton(page)).toBeVisible();
}

/** Inputs' current values, to check which job's data is on screen. */
export const inputValues = (page: Page) => page.locator("input").evaluateAll((els) => els.map((e) => (e as HTMLInputElement).value));

/** Fail the test on uncaught page errors. */
export function trackPageErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  return errors;
}
