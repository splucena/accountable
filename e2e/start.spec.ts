import { expect, test } from "./fixtures";

test("the app opens on the dashboard, and every screen shows sample data", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Dashboard", level: 1 })).toBeVisible();
  await expect(page.getByText(/Here's how sales are going in/)).toBeVisible();
  await expect(page).toHaveTitle("Dashboard · Accountable");

  const nav = page.getByRole("navigation", { name: "Main" });
  await nav.getByRole("link", { name: "Pipeline" }).click();
  await expect(page.getByRole("heading", { name: "Pipeline", level: 1 })).toBeVisible();
  await expect(page.locator(".card")).not.toHaveCount(0);

  await nav.getByRole("link", { name: "Deals" }).click();
  await expect(page.getByText("60 deals")).toBeVisible();
  await expect(page.locator("tbody tr")).toHaveCount(25);

  await nav.getByRole("link", { name: "Contacts" }).click();
  await expect(page.getByText("80 contacts")).toBeVisible();

  await nav.getByRole("link", { name: "Organizations" }).click();
  await expect(page.getByText("25 organizations")).toBeVisible();
  await expect(nav.getByRole("link", { name: "Organizations" })).toHaveClass(/active/);

  await nav.getByRole("link", { name: "Dashboard" }).click();
  await expect(page).toHaveURL(/\/$/);
});
