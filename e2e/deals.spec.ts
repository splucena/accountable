import { chooseRecord, dialog, expect, row, search, test } from "./fixtures";

test("add a deal, find, sort and edit it; changing the stage fills in its probability", async ({ page }) => {
  await page.goto("/deals");
  await expect(page.getByText("60 deals")).toBeVisible();

  await page.getByRole("button", { name: "Add deal" }).click();
  await dialog(page).getByLabel("Name").fill("Courier lockers");
  await chooseRecord(page, "Organization", "Bluefin", "Bluefin Freight");
  await dialog(page).getByLabel("Stage").selectOption("qualified");
  await expect(dialog(page).getByLabel("Probability of close")).toHaveValue("25");
  await dialog(page).getByLabel("Value").fill("48250");
  await dialog(page).getByLabel("Close date").fill("2030-03-31");
  await dialog(page).getByRole("button", { name: "Add deal" }).click();
  await expect(dialog(page)).toBeHidden();

  await search(page, "Search deals", "courier");
  const deal = row(page, "Courier lockers");
  await expect(deal).toContainText("Bluefin Freight");
  await expect(deal).toContainText("Qualified");
  await expect(deal).toContainText("$48,250");
  await expect(deal).toContainText("25%");
  await expect(deal).toContainText("31 Mar 2030");
  await search(page, "Search deals", "bluefin");
  await expect(row(page, "Courier lockers")).toHaveCount(1);

  await row(page, "Courier lockers").getByRole("button", { name: "Edit Courier lockers" }).click();
  await dialog(page).getByLabel("Stage").selectOption("negotiation");
  await expect(dialog(page).getByLabel("Probability of close")).toHaveValue("75");
  await dialog(page).getByLabel("Probability of close").fill("70");
  await dialog(page).getByRole("button", { name: "Save changes" }).click();
  await expect(row(page, "Courier lockers")).toContainText("Negotiation");
  await expect(row(page, "Courier lockers")).toContainText("70%");
  await page.reload();
  await expect(row(page, "Courier lockers")).toContainText("70%");

  await page.goto("/deals");
  await page.getByRole("columnheader", { name: "Value" }).getByRole("button").click();
  await page.getByRole("columnheader", { name: "Value" }).getByRole("button").click();
  await expect(page.getByRole("columnheader", { name: "Value" })).toHaveAttribute("aria-sort", "descending");
  const values = await page.locator("tbody tr td:nth-child(5)").allInnerTexts();
  const numbers = values.map((v) => Number(v.replace(/[$,]/g, "")));
  expect(numbers).toEqual([...numbers].sort((a, b) => b - a));
});

test("late deals carry a Late badge in the table and on their page", async ({ page }) => {
  await page.goto("/deals");
  await page.getByLabel("Late only").click();
  await expect(page.getByLabel("Late only")).toBeChecked();
  await expect(page).toHaveURL(/late=true/);
  const rows = page.locator("tbody tr");
  expect(await rows.count()).toBeGreaterThanOrEqual(4);
  for (const late of await rows.all()) await expect(late.getByText("Late", { exact: true })).toBeVisible();
  await rows.first().locator("td").nth(3).click();
  await expect(page.getByRole("heading", { level: 1 }).getByText("Late", { exact: true })).toBeVisible();
});

test("a deal's page shows its organization, main contact and timeline; deleting it asks first", async ({ page, api }) => {
  const org = await api.organization("Harper Vets");
  const contact = await api.contact("Noor Hale", { organization_id: org.id });
  const deal = await api.deal("Kennel monitors", org.id, { contact_id: contact.id, stage: "proposal", value: 12500 });
  await api.activity({ description: "Sent the proposal", deal_id: deal.id });

  await page.goto(`/deals/${deal.id}`);
  await expect(page.getByRole("heading", { name: /Kennel monitors/, level: 1 })).toBeVisible();
  await expect(page.getByText("$12,500").first()).toBeVisible();
  await expect(page.getByRole("region", { name: "Organization" }).getByRole("link", { name: "Harper Vets" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Main contact" }).getByRole("link", { name: "Noor Hale" })).toBeVisible();
  await expect(page.getByRole("list", { name: "Timeline" })).toContainText("Sent the proposal");

  await page.getByRole("button", { name: "Delete deal" }).click();
  await expect(page.getByRole("alertdialog")).toContainText("Its 1 activity will be deleted.");
  await page.getByRole("alertdialog").getByRole("button", { name: "Delete deal" }).click();
  await expect(page).toHaveURL(/\/deals$/);
  await search(page, "Search deals", "Kennel");
  await expect(page.getByText("No deals match “Kennel”")).toBeVisible();
});
