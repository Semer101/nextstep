import { test, expect } from "@playwright/test";

test("research can switch back to supplied notes when live search is disabled", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Get started" }).click();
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
test("switching workspaces clears unfinished tasks and waits for the selected data", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Get started" }).click();
  await page.getByLabel("Email").fill(`switch-${Date.now()}@example.org`);
  await page.getByLabel("Password").fill("test-only-passphrase");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByRole("button", { name: "Sign out" })).toBeVisible();
  const session = await (await page.request.get("/api/auth/me")).json();
  const created = await page.request.post("/api/founders", {
    headers: { "X-CSRF-Token": session.csrf },
    data: { business_name: "Other profile", business_description: "Separate studio", main_goal: "Launch", available_minutes_per_day: 60 },
  });
  expect(created.status()).toBe(201);
  const id = (await created.json()).id;
  await page.getByRole("button", { name: /Load Atelier Nord demo/i }).first().click();
  const selector = page.getByLabel("Active workspace");
  await expect(selector).toContainText("Atelier Nord");
  await page.getByRole("button", { name: /Tasks & Goals/ }).click();
  const draft = page.getByPlaceholder("e.g. Research potential suppliers");
  await draft.fill("Private demo draft");
  await selector.selectOption(String(id));
  await expect(selector).toHaveValue(String(id));
  await expect(draft).toHaveValue("");
  await expect(page.getByText("Collect quotes from three suppliers", { exact: true })).toHaveCount(0);
});

test("Try the demo requires authentication and isolates two visitors", async ({ browser, page, baseURL }) => {
  const other = await browser.newPage({ baseURL });
  const ids = [];
  for (const visitor of [page, other]) {
    await visitor.goto("/");
    await visitor.getByRole("button", { name: /Try the demo/i }).first().click();
    await expect(visitor.getByLabel("Email")).toBeVisible();
    await visitor.getByLabel("Email").fill(`demo-${Date.now()}@example.org`);
    await visitor.getByLabel("Password").fill("test-only-passphrase");
    await visitor.getByRole("button", { name: "Create account" }).click();
    const workspace = visitor.getByLabel("Active workspace");
    await expect(workspace).toContainText("Atelier Nord (Demo)");
    ids.push(await workspace.inputValue());
  }
  expect(ids[0]).not.toEqual(ids[1]);
  for (const [index, visitor] of [page, other].entries()) {
    const response = await visitor.request.get(`/api/founders/${ids[1-index]}/tasks`);
    expect(response.status()).toBe(404);
  }
  await other.close();
});
