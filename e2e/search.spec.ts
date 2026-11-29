import { expect, test, type Page } from "./fixtures";

const box = (page: Page) => page.getByRole("combobox", { name: "Search by name" });
const results = (page: Page) => page.getByRole("listbox", { name: "Search results" });
const group = (page: Page, name: string) => results(page).getByRole("group", { name });

test("typing part of a name in any case finds each kind under its group", async ({ page, api }) => {
  const org = await api.organization("Zephyr Quantum Labs");
  const contact = await api.contact("Quentin Zephyrson", { organization_id: org.id });
  await api.deal("Zephyr rollout", org.id, { contact_id: contact.id });

  await page.goto("/");
  for (const text of ["zephyr", "ZEPHYR", "phyr q"]) {
    await box(page).fill(text);
    await expect(group(page, "Organizations").getByRole("option", { name: /Zephyr Quantum Labs/ })).toBeVisible();
    if (text.includes(" ")) continue;
    await expect(group(page, "Contacts").getByRole("option", { name: /Quentin Zephyrson/ })).toBeVisible();
    await expect(group(page, "Deals").getByRole("option", { name: /Zephyr rollout/ })).toBeVisible();
  }
  // A contact or a deal shows its organization, to tell two of the same name apart.
  await box(page).fill("zephyr");
  await expect(group(page, "Contacts").getByRole("option", { name: /Quentin Zephyrson/ })).toContainText("Zephyr Quantum Labs");
  await expect(group(page, "Deals").getByRole("option", { name: /Zephyr rollout/ })).toContainText("Zephyr Quantum Labs");
});

test("the box is on the dashboard, a table and a record page", async ({ page }) => {
  for (const path of ["/", "/pipeline", "/deals", "/contacts", "/organizations", "/organizations/1", "/deals/1", "/contacts/1"]) {
    await page.goto(path);
    await expect(box(page), path).toBeVisible();
  }
});

test("the arrow keys and Enter open a result", async ({ page, api }) => {
  const org = await api.organization("Keyboard Kiln Ltd");
  await api.deal("Keyboard Kiln refit", org.id);
  await page.goto("/deals");
  await box(page).fill("keyboard kiln");
  await expect(results(page)).toBeVisible();
  await box(page).press("ArrowDown");
  await box(page).press("ArrowDown");
  await expect(group(page, "Deals").getByRole("option", { name: /Keyboard Kiln refit/ })).toHaveAttribute("aria-selected", "true");
  await box(page).press("Enter");
  await expect(page).toHaveURL(/\/deals\/\d+$/);
  await expect(page.getByRole("heading", { name: "Keyboard Kiln refit" })).toBeVisible();
  await expect(results(page)).toHaveCount(0);
});

test("Escape closes the results and keeps the text", async ({ page }) => {
  await page.goto("/");
  await box(page).fill("north");
  await expect(results(page)).toBeVisible();
  await box(page).press("Escape");
  await expect(results(page)).toHaveCount(0);
  await expect(box(page)).toHaveValue("north");
});

test("a click opens a result", async ({ page, api }) => {
  await api.organization("Clickable Cobblers");
  await page.goto("/contacts");
  await box(page).fill("clickable");
  await group(page, "Organizations").getByRole("option", { name: /Clickable Cobblers/ }).click();
  await expect(page).toHaveURL(/\/organizations\/\d+$/);
  await expect(page.getByRole("heading", { name: "Clickable Cobblers" })).toBeVisible();
  await expect(results(page)).toHaveCount(0);
});

test("nonsense says there is no match", async ({ page }) => {
  await page.goto("/");
  await box(page).fill("qqzzxx");
  await expect(page.getByText("No match for ‘qqzzxx’.")).toBeVisible();
});

test("the tables' own search boxes still filter their rows", async ({ page, api }) => {
  await api.organization("Filterable Fabrics");
  await page.goto("/organizations");
  await page.getByRole("searchbox", { name: "Search organizations" }).fill("Filterable");
  await expect(page).toHaveURL(/q=Filterable/);
  await expect(page.getByRole("table").getByRole("row")).toHaveCount(2); // the header and one row
  // The top bar's box is a different box, and is still empty.
  await expect(box(page)).toHaveValue("");
});
