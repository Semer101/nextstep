import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Get started" }).click();
  await page.getByLabel("Email").fill(`founder-${Date.now()}@example.org`);
  await page.getByLabel("Password").fill("test-only-passphrase");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByRole("button", { name: "Sign out" })).toBeVisible();
});

test.describe("NextStep Critical Founder Journeys", () => {
  test("founder setup, goal & task creation, knowledge search, and progress", async ({ page }) => {

    // 1. Founder Setup
    await page.getByRole("button", { name: /Founder Setup/i }).click();
    await page.getByPlaceholder("e.g. Atelier Nord").fill("E2E Apparel");
    await page.getByPlaceholder("What are you building and for whom?").fill("E2E clothing studio.");
    await page
      .getByPlaceholder("e.g. Validate supplier pricing and finalize launch checklist")
      .fill("Ship first capsule");
    await page.getByRole("button", { name: /Create Profile/i }).click();
    await expect(page.getByText(/New founder profile created/i)).toBeVisible();

    // 2. Goal and Task Creation
    await page.getByRole("button", { name: /Tasks & Goals/i }).click();
    await page.getByPlaceholder(/Add a business goal/i).fill("Get 3 supplier quotes");
    await page.getByRole("button", { name: /Add Goal/i }).click();
    await expect(page.getByText("Get 3 supplier quotes")).toBeVisible();

    await page.getByPlaceholder("e.g. Research potential suppliers").fill("Contact 3 textile mills");
    await page.getByRole("button", { name: /Add Task/i }).click();
    await expect(page.getByText("Contact 3 textile mills")).toBeVisible();

    // 3. Knowledge Base creation and search
    await page.getByRole("button", { name: /Knowledge Base/i }).click();
    await page
      .getByPlaceholder(/Title \(e\.g\./i)
      .fill("Discovery Call #1");
    await page
      .getByPlaceholder(/Content, observations/i)
      .fill("Customer prefers heavyweight organic cotton.");
    await page.getByRole("button", { name: /Save to Knowledge Base/i }).click();
    await expect(page.getByText("Discovery Call #1")).toBeVisible();

    await page.getByPlaceholder(/Search knowledge base/i).fill("heavyweight");
    await expect(page.getByText("Discovery Call #1")).toBeVisible();

    // 4. Progress Overview
    await page.getByRole("button", { name: /Progress & Time Saved/i }).click();
    await expect(page.getByRole("heading", { name: "Remaining", exact: true })).toBeVisible();
  });

  test("demo workspace and proposed plan generation", async ({ page }) => {
    await page.getByRole("button", { name: /Load Atelier Nord demo/i }).first().click();
    await expect(page.getByLabel("Active workspace")).toContainText("Atelier Nord (Demo)");

    // Deterministic AI plan generation endpoint mock for E2E without requiring Ollama
    await page.route("**/api/founders/*/plans/generate", async (route) => {
      await route.fulfill({
        status: 201,
        contentType: "application/json",
        body: JSON.stringify({
          id: 999,
          founder_id: 1,
          created_at: new Date().toISOString(),
          reviewed_at: null,
          status: "proposed",
          total_estimated_minutes: 45,
          available_minutes_snapshot: 120,
          assumptions: ["Assumes supplier research provides MOQ."],
          clarifications: [],
          blockers: [],
          summary: "Start with supplier research.",
          rejection_reason: null,
          ai_provider: "mock-e2e",
          ai_model: "qwen2.5:3b",
          generation_duration_ms: 50,
          items: [
            {
              id: 1,
              plan_id: 999,
              task_id: 1,
              task_title: "Collect quotes from three suppliers",
              task_status: "todo",
              task_estimated_minutes: 45,
              suggested_order: 1,
              allocated_minutes: 45,
              explanation: "Unblocks unit economics.",
              is_deferred: false,
            },
          ],
        }),
      });
    });

    await page.getByRole("button", { name: /AI Assistants/i }).click();
    await page.getByRole("button", { name: /Generate Proposed Plan/i }).click();
    await expect(page.getByText(/Proposed daily plan generated/i)).toBeVisible();
  });
});

test("session survives reload and logout requires a fresh login", async ({ page }) => {
  const email = await page.getByText(/@example.org/).innerText();
  await page.reload();
  await expect(page.getByText(email)).toBeVisible();
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page.getByRole("button", { name: "Founder Setup" })).toHaveCount(0);
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill("test-only-passphrase");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByText(email)).toBeVisible();
});
