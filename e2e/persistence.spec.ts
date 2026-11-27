import { API, dialog, expect, test } from "./fixtures";

// Surviving a restart is proven in backend/tests/test_persistence.py, since these servers stay up.

test("changes survive a reload, and resetting brings back the sample data", async ({ page, request }) => {
  await page.goto("/organizations");
  await page.getByRole("button", { name: "Add organization" }).click();
  await dialog(page).getByLabel("Name").fill("Lasting Impressions");
  await dialog(page).getByRole("button", { name: "Add organization" }).click();
  await expect(page.getByText("26 organizations")).toBeVisible();

  await page.reload();
  await expect(page.getByText("26 organizations")).toBeVisible();
  await page.goto("/");
  await page.goto("/organizations");
  await expect(page.getByText("26 organizations")).toBeVisible();

  // The same reset `npm run seed` does.
  expect((await request.post(`${API}/test/reset`)).ok()).toBeTruthy();
  await page.reload();
  await expect(page.getByText("25 organizations")).toBeVisible();
  await page.getByRole("searchbox", { name: "Search organizations" }).fill("Lasting");
  await expect(page.getByText("No organizations match “Lasting”")).toBeVisible();
});
