import { dialog, expect, row, search, test } from "./fixtures";

test("add, find, edit and sort organizations; changes survive a reload", async ({ page }) => {
  await page.goto("/organizations");
  await expect(page.getByRole("heading", { name: "Organizations", level: 1 })).toBeVisible();
  await expect(page.getByText("25 organizations")).toBeVisible();

  await page.getByRole("button", { name: "Add organization" }).click();
  await dialog(page).getByLabel("Name").fill("Zephyr Analytics");
  await dialog(page).getByLabel("Website").fill("zephyr.io");
  await dialog(page).getByLabel("Industry").fill("Technology");
  await dialog(page).getByRole("button", { name: "Add organization" }).click();
  await expect(dialog(page)).toBeHidden();

  await search(page, "Search organizations", "zephyr");
  await expect(row(page, "Zephyr Analytics")).toHaveCount(1);
  await expect(page.getByText("1 organization", { exact: true })).toBeVisible();

  await row(page, "Zephyr Analytics").getByRole("button", { name: "Edit Zephyr Analytics" }).click();
  await expect(dialog(page).getByLabel("Name")).toHaveValue("Zephyr Analytics");
  await dialog(page).getByLabel("Industry").fill("Data and analytics");
  await dialog(page).getByRole("button", { name: "Save changes" }).click();
  await expect(row(page, "Zephyr Analytics")).toContainText("Data and analytics");

  await page.reload();
  await expect(row(page, "Zephyr Analytics")).toContainText("Data and analytics");

  // Sorting by name both ways.
  await page.goto("/organizations");
  const nameHeader = page.getByRole("columnheader", { name: "Name" });
  await expect(nameHeader).toHaveAttribute("aria-sort", "ascending");
  await expect(page.getByRole("row").nth(1)).toContainText("Atlas Precision Parts");
  await nameHeader.getByRole("button").click();
  await expect(nameHeader).toHaveAttribute("aria-sort", "descending");
  await expect(page.getByRole("row").nth(1)).toContainText("Zephyr Analytics");
  await page.getByRole("columnheader", { name: "Contacts" }).getByRole("button").click();
  await expect(page.getByRole("columnheader", { name: "Contacts" })).toHaveAttribute("aria-sort", "ascending");
  await expect(page.getByRole("row").nth(1)).toContainText("Zephyr Analytics");
});

test("deleting asks first and keeps the contacts and deals, with no organization", async ({ page, api }) => {
  const org = await api.organization("Northwind Traders", { industry: "Retail" });
  const contact = await api.contact("Hana Ito", { organization_id: org.id });
  const deal = await api.deal("Shelf labels", org.id, { contact_id: contact.id });

  await page.goto("/organizations");
  await search(page, "Search organizations", "Northwind");
  await row(page, "Northwind Traders").getByRole("button", { name: "Delete Northwind Traders" }).click();
  const confirm = page.getByRole("alertdialog");
  await expect(confirm.getByRole("heading", { name: "Delete Northwind Traders?" })).toBeVisible();
  await expect(confirm).toContainText("Its 1 contact and 1 deal will be kept, with no organization.");

  await confirm.getByRole("button", { name: "Cancel" }).click();
  await expect(row(page, "Northwind Traders")).toHaveCount(1);

  await row(page, "Northwind Traders").getByRole("button", { name: "Delete Northwind Traders" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Delete organization" }).click();
  await expect(page.getByText("No organizations match “Northwind”")).toBeVisible();

  await page.goto(`/contacts/${contact.id}`);
  await expect(page.getByRole("heading", { name: "Hana Ito", level: 1 })).toBeVisible();
  await expect(page.getByText("Hana Ito isn't linked to an organization.")).toBeVisible();
  await page.goto(`/deals/${deal.id}`);
  await expect(page.getByRole("heading", { name: /Shelf labels/, level: 1 })).toBeVisible();
  await expect(page.getByText(/No organization\. Its organization was deleted/)).toBeVisible();
});

test("an organization's page lists its contacts and deals", async ({ page, api }) => {
  const org = await api.organization("Juniper Dental", { website: "juniperdental.com", industry: "Healthcare", notes: "Two sites." });
  await api.contact("Lena Ford", { organization_id: org.id, job_title: "Practice Manager" });
  await api.deal("Imaging upgrade", org.id, { stage: "proposal", value: 18000 });

  await page.goto("/organizations");
  await search(page, "Search organizations", "Juniper");
  await row(page, "Juniper Dental").getByRole("cell", { name: "Healthcare" }).click();
  await expect(page).toHaveURL(`/organizations/${org.id}`);
  await expect(page.getByRole("heading", { name: "Juniper Dental", level: 1 })).toBeVisible();
  await expect(page.getByText("Two sites.")).toBeVisible();
  const contacts = page.getByRole("region", { name: "Contacts" });
  await expect(contacts.getByRole("link", { name: "Lena Ford" })).toBeVisible();
  const deals = page.getByRole("region", { name: "Deals" });
  await expect(deals.getByRole("link", { name: "Imaging upgrade" })).toBeVisible();
  await expect(deals).toContainText("$18,000");
  await deals.getByRole("link", { name: "Imaging upgrade" }).click();
  await expect(page).toHaveURL(/\/deals\/\d+$/);
});
