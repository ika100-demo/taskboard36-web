import { randomUUID } from "node:crypto";

import { expect, test } from "@playwright/test";

import { LOAD_ERROR_MESSAGE } from "../lib/tasks/model";

test.skip(!process.env.SMOKE_BASE_URL, "SMOKE_BASE_URL not set");

// Read-only, so it runs in every environment. A smoke test that creates or changes data also carries
// @writes in its title (or { tag: "@writes" }) and then runs only in dev (#474).

test("the root page loads at the base URL @smoke", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
});

test("the task list loads without an error @smoke", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 2, name: "Your tasks" })).toBeVisible();
  await expect(page.getByText(LOAD_ERROR_MESSAGE)).toHaveCount(0);
});

test("a added task shows as the last entry @smoke @writes", async ({ page }) => {
  const title = `smoke-${randomUUID()}`;
  await page.goto("/");
  await page.getByLabel("Title").fill(title);
  await page.getByRole("button", { name: "Add task" }).click();
  await expect(page.getByRole("listitem").last()).toContainText(title);
});
