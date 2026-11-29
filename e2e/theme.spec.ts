import { expect, test, type Page } from "./fixtures";
import { unreadableText } from "./contrast";

const button = (page: Page) => page.getByRole("button", { name: "Account menu" });
const html = (page: Page) => page.locator("html");
const background = (page: Page, selector: string) =>
  page
    .locator(selector)
    .first()
    .evaluate((el) => getComputedStyle(el).backgroundColor);

async function choose(page: Page, theme: "Light" | "Dark" | "System") {
  await button(page).click();
  await page.getByRole("menuitemradio", { name: theme }).click();
}

test("System follows the device, including a change while the app is open", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/");
  await expect(html(page)).toHaveAttribute("data-theme", "dark");
  expect(await background(page, "body")).toBe("rgb(4, 35, 46)");

  await page.emulateMedia({ colorScheme: "light" });
  await expect(html(page)).toHaveAttribute("data-theme", "light");
  expect(await background(page, "body")).toBe("rgb(240, 244, 245)");
});

test("choosing Light on a dark device is light", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/");
  await choose(page, "Light");
  await expect(html(page)).toHaveAttribute("data-theme", "light");
  await page.reload();
  await expect(html(page)).toHaveAttribute("data-theme", "light");
  // A device that changes now doesn't matter.
  await page.emulateMedia({ colorScheme: "light" });
  await page.emulateMedia({ colorScheme: "dark" });
  await expect(html(page)).toHaveAttribute("data-theme", "light");
});

test("Dark is kept over a reload, and over signing out and in again", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/");
  await choose(page, "Dark");
  await expect(html(page)).toHaveAttribute("data-theme", "dark");
  await page.reload();
  await expect(html(page)).toHaveAttribute("data-theme", "dark");

  await button(page).click();
  await page.getByRole("menuitem", { name: "Sign out" }).click();
  await expect(page.getByRole("heading", { name: "Sign in to Accountable" })).toBeVisible();
  await expect(html(page)).toHaveAttribute("data-theme", "dark");
  await page.getByLabel("Email").fill("tester@example.com");
  await page.getByLabel("Password").fill("test-password");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(button(page)).toBeVisible();
  await expect(html(page)).toHaveAttribute("data-theme", "dark");
});

test("the dark page and panels are the colors the spec gives", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("accountable-theme", "dark"));
  await page.goto("/deals");
  await expect(page.getByText("60 deals")).toBeVisible();
  expect(await background(page, "body")).toBe("rgb(4, 35, 46)");
  expect(await background(page, ".table-panel")).toBe("rgb(0, 0, 0)");
  expect(await page.locator("body").evaluate((el) => getComputedStyle(el).color)).toBe(
    "rgb(205, 216, 219)",
  );
});

// Text the sweep can't judge fairly. Each says why, instead of the check being turned off.
const KNOWN: Record<string, string> = {};

test.describe("dark", () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem("accountable-theme", "dark"));
  });

  const screens: [string, string][] = [
    ["/", "Dashboard"],
    ["/pipeline", "Pipeline"],
    ["/deals", "Deals"],
    ["/contacts", "Contacts"],
    ["/organizations", "Organizations"],
    ["/deals/1", "Added by"],
    ["/contacts/1", "Added by"],
    ["/organizations/1", "Added by"],
  ];
  for (const [path, text] of screens) {
    test(`${path} is readable in dark`, async ({ page }) => {
      await page.goto(path);
      await expect(page.getByText(text).first()).toBeVisible();
      await page.waitForLoadState("networkidle");
      await expect(html(page)).toHaveAttribute("data-theme", "dark");
      expect(await unreadableText(page, KNOWN)).toEqual([]);
    });
  }

  test("every dialog is readable in dark", async ({ page }) => {
    await page.goto("/deals");
    await page.getByRole("button", { name: "Add deal" }).click();
    await expect(page.getByRole("dialog")).toBeVisible();
    expect(await background(page, '[role="dialog"]')).toBe("rgb(0, 0, 0)");
    expect(await unreadableText(page, KNOWN)).toEqual([]);
    await page.keyboard.press("Escape");

    await page.getByRole("button", { name: /^Delete / }).first().click();
    await expect(page.getByRole("alertdialog")).toBeVisible();
    expect(await unreadableText(page, KNOWN)).toEqual([]);
    await page.keyboard.press("Escape");

    await page.goto("/contacts/1");
    await page.getByRole("button", { name: "Log activity" }).first().click();
    await expect(page.getByRole("dialog")).toBeVisible();
    expect(await unreadableText(page, KNOWN)).toEqual([]);
  });

  test("the menu is readable in dark", async ({ page }) => {
    await page.goto("/");
    await button(page).click();
    await expect(page.getByRole("menu")).toBeVisible();
    expect(await unreadableText(page, KNOWN)).toEqual([]);
  });

  test.describe("signed out", () => {
    test.use({ person: null });
    test("the sign-in screen is readable in dark", async ({ page }) => {
      await page.goto("/");
      await expect(page.getByRole("heading", { name: "Sign in to Accountable" })).toBeVisible();
      expect(await background(page, ".sign-in-panel")).toBe("rgb(0, 0, 0)");
      expect(await unreadableText(page, KNOWN)).toEqual([]);
    });
  });
});

test("light screens are readable too", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/");
  await expect(page.getByText("Dashboard").first()).toBeVisible();
  await page.waitForLoadState("networkidle");
  expect(await unreadableText(page, KNOWN)).toEqual([]);
});
