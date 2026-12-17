import { test, expect } from "@playwright/test";

test("research can switch back to supplied notes when live search is disabled", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Create an account" }).click();
  await page.getByLabel("Email").fill(`market-${Date.now()}@example.org`);
  await page.getByLabel("Password").fill("test-only-passphrase");
  await page.getByRole("button", { name: "Create account" }).click();
  await page.getByRole("button", { name: /Load Atelier Nord demo/i }).first().click();
  await expect(page.getByLabel("Active workspace")).toContainText("Atelier Nord (Demo)");
  await page.getByRole("button", { name: "AI Assistants" }).click();
  await page.getByRole("tab", { name: /Research Assistant/ }).click();
  await page.getByRole("button", { name: "Live market research" }).click();
  await page.getByLabel("Business idea").fill("Bike courier");
  await page.getByLabel("Target audience").fill("Retailers");
  await page.getByLabel("Geographic market").fill("Addis Ababa");
  await page.getByLabel("Industry").fill("Logistics");
  await page.getByLabel("Research questions").fill("Which delivery options exist?");
  await page.getByRole("button", { name: "Search and analyze" }).click();
  await expect(page.getByRole("alert")).toContainText("Live search is not configured");
  await page.getByRole("button", { name: "Supplied material" }).click();
  await expect(page.getByRole("button", { name: "Propose Research Synthesis" })).toBeVisible();
});