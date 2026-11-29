import { expect, test, type Page } from "./fixtures";

test.use({ person: "jane.doe@company.com" });

const button = (page: Page) => page.getByRole("button", { name: "Account menu" });

test("the initials show in the bar on every kind of screen", async ({ page }) => {
  for (const path of ["/", "/pipeline", "/deals", "/organizations/1"]) {
    await page.goto(path);
    await expect(button(page), path).toHaveText("JD");
  }
});

test.describe("one-part emails", () => {
  test.use({ person: "sumilang@company.com" });
  test("show the first two letters", async ({ page }) => {
    await page.goto("/");
    await expect(button(page)).toHaveText("SU");
  });
});

test("the menu shows the email, the three themes and Sign out", async ({ page }) => {
  await page.goto("/");
  await button(page).click();
  const menu = page.getByRole("menu");
  await expect(menu.getByText("jane.doe@company.com")).toBeVisible();
  await expect(menu.getByRole("menuitemradio")).toHaveText(["Light", "Dark", "System"]);
  await expect(menu.getByRole("menuitemradio", { name: "System" })).toBeChecked();
  await expect(menu.getByRole("menuitem", { name: "Sign out" })).toBeVisible();
});

test("it works from the keyboard, and Escape returns focus to the button", async ({ page }) => {
  await page.goto("/");
  await button(page).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("menu")).toBeVisible();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter"); // Dark
  await expect(page.getByRole("menu")).toHaveCount(0);
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");

  await page.keyboard.press("Space");
  await expect(page.getByRole("menu")).toBeVisible();
  await expect(page.getByRole("menuitemradio", { name: "Dark" })).toBeChecked();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("menu")).toHaveCount(0);
  await expect(button(page)).toBeFocused();
});

test("Sign out returns to the sign-in screen, and a refresh stays there", async ({ page }) => {
  await page.goto("/deals");
  await expect(page.getByText("60 deals")).toBeVisible();
  await button(page).click();
  await page.getByRole("menuitem", { name: "Sign out" }).click();
  await expect(page.getByRole("heading", { name: "Sign in to Accountable" })).toBeVisible();
  await expect(page.getByRole("navigation")).toHaveCount(0);
  await expect(page.getByText("60 deals")).toHaveCount(0);

  await page.reload();
  await expect(page.getByRole("heading", { name: "Sign in to Accountable" })).toBeVisible();

  // Signing in again lands on the same address.
  await page.getByLabel("Email").fill("jane.doe@company.com");
  await page.getByLabel("Password").fill("test-password");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByText("60 deals")).toBeVisible();
  await expect(page).toHaveURL(/\/deals$/);
});
