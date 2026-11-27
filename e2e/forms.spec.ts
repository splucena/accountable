import { dialog, expect, test } from "./fixtures";

test("bad input shows a message beside each field and saves nothing", async ({ page, api }) => {
  await page.goto("/contacts");
  await page.getByRole("button", { name: "Add contact" }).click();
  await dialog(page).getByLabel("Email").fill("priya@");
  await dialog(page).getByRole("button", { name: "Add contact" }).click();
  await expect(dialog(page).getByText("Enter a name.")).toBeVisible();
  await expect(dialog(page).getByText("Enter an email address like name@company.com.")).toBeVisible();
  await expect(dialog(page).getByLabel("Email")).toHaveAttribute("aria-invalid", "true");
  await dialog(page).getByRole("button", { name: "Cancel" }).click();
  expect((await api.get<{ total: number }>("/contacts")).total).toBe(80);

  await page.goto("/organizations");
  await page.getByRole("button", { name: "Add organization" }).click();
  await dialog(page).getByLabel("Name").fill("Webless Ltd");
  await dialog(page).getByLabel("Website").fill("not a website");
  await dialog(page).getByRole("button", { name: "Add organization" }).click();
  await expect(dialog(page).getByText("Enter a web address like company.com.")).toBeVisible();
  await page.keyboard.press("Escape");
  expect((await api.get<{ total: number }>("/organizations")).total).toBe(25);

  await page.goto("/deals");
  await page.getByRole("button", { name: "Add deal" }).click();
  await dialog(page).getByLabel("Value").fill("-5");
  await dialog(page).getByLabel("Probability of close").fill("140");
  await dialog(page).getByRole("button", { name: "Add deal" }).click();
  await expect(dialog(page).getByText("Enter a name.")).toBeVisible();
  await expect(dialog(page).getByText("Choose an organization.")).toBeVisible();
  await expect(dialog(page).getByText("Enter a value of 0 or more.")).toBeVisible();
  await expect(dialog(page).getByText("Enter a probability from 0 to 100.")).toBeVisible();
  await page.keyboard.press("Escape");
  expect((await api.get<{ total: number }>("/deals")).total).toBe(60);
});

test("a form can be filled and submitted from the keyboard, and Escape closes it", async ({ page }) => {
  await page.goto("/organizations");
  const add = page.getByRole("button", { name: "Add organization" });
  await add.focus();
  await page.keyboard.press("Enter");
  await expect(dialog(page)).toBeVisible();
  await expect(dialog(page).getByLabel("Name")).toBeFocused();
  await page.keyboard.type("Keyboard Kitchens");
  await page.keyboard.press("Tab");
  await page.keyboard.type("keyboardkitchens.com");
  await page.keyboard.press("Tab");
  await page.keyboard.type("Retail");
  await page.keyboard.press("Enter");
  await expect(dialog(page)).toBeHidden();
  await expect(add).toBeFocused();

  await page.getByRole("searchbox", { name: "Search organizations" }).fill("Keyboard");
  await expect(page.getByRole("row").filter({ hasText: "Keyboard Kitchens" })).toContainText("Retail");

  await add.click();
  await page.keyboard.type("Never saved");
  await page.keyboard.press("Escape");
  await expect(dialog(page)).toBeHidden();
  await expect(add).toBeFocused();
  await page.getByRole("searchbox", { name: "Search organizations" }).fill("Never saved");
  await expect(page.getByText("No organizations match “Never saved”")).toBeVisible();
});

test("the searchable select works from the keyboard", async ({ page }) => {
  await page.goto("/contacts");
  await page.getByRole("button", { name: "Add contact" }).click();
  await page.keyboard.type("Keys Person");
  await dialog(page).getByRole("combobox", { name: "Organization" }).focus();
  await page.keyboard.press("Enter");
  await page.keyboard.type("Lumen");
  await expect(page.getByRole("option", { name: /Lumen Health/ })).toBeVisible();
  await page.keyboard.press("Enter");
  await expect(dialog(page).getByRole("combobox", { name: "Organization" })).toContainText("Lumen Health");
  // Escape in the list closes only the list, not the dialog.
  await page.keyboard.press("Enter");
  await page.keyboard.press("Escape");
  await expect(dialog(page)).toBeVisible();
  await dialog(page).getByRole("button", { name: "Add contact" }).click();
  await expect(dialog(page)).toBeHidden();
});
