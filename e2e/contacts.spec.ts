import { chooseRecord, dialog, expect, row, search, test } from "./fixtures";

test("add a contact at an organization, find, sort and edit it; it survives a reload", async ({ page }) => {
  await page.goto("/contacts");
  await expect(page.getByText("80 contacts")).toBeVisible();

  await page.getByRole("button", { name: "Add contact" }).click();
  await dialog(page).getByLabel("Name").fill("Ada Quill");
  await dialog(page).getByLabel("Email").fill("ada.quill@halvorsenlogistics.com");
  await dialog(page).getByLabel("Phone").fill("(555) 555-0142");
  await dialog(page).getByLabel("Job title").fill("Logistics Analyst");
  await chooseRecord(page, "Organization", "Halvorsen", "Halvorsen Logistics");
  await dialog(page).getByLabel("Status").selectOption("qualified");
  await dialog(page).getByRole("button", { name: "Add contact" }).click();
  await expect(dialog(page)).toBeHidden();

  await search(page, "Search contacts", "quill");
  await expect(row(page, "Ada Quill")).toContainText("Halvorsen Logistics");
  await expect(row(page, "Ada Quill")).toContainText("Qualified");
  // Search also finds by phone and job title.
  await search(page, "Search contacts", "555-0142");
  await expect(row(page, "Ada Quill")).toHaveCount(1);
  await search(page, "Search contacts", "logistics analyst");
  await expect(row(page, "Ada Quill")).toHaveCount(1);

  await row(page, "Ada Quill").getByRole("button", { name: "Edit Ada Quill" }).click();
  await dialog(page).getByLabel("Status").selectOption("customer");
  await dialog(page).getByRole("button", { name: "Save changes" }).click();
  await expect(row(page, "Ada Quill")).toContainText("Customer");
  await page.reload();
  await expect(row(page, "Ada Quill")).toContainText("Customer");

  await page.goto("/contacts");
  const header = page.getByRole("columnheader", { name: "Name" });
  await header.getByRole("button").click();
  await expect(header).toHaveAttribute("aria-sort", "descending");
  await page.getByRole("columnheader", { name: "Status" }).getByRole("button").click();
  await expect(page.getByRole("row").nth(1)).toContainText("Lead");
});

test("the status filter works with search and paging", async ({ page }) => {
  await page.goto("/contacts");
  const status = page.getByRole("radiogroup", { name: "Status" });
  const statuses = () => page.locator("tbody tr td:nth-child(6)").allInnerTexts();
  const total = async () => Number((await page.getByText(/^\d+ contacts?$/).innerText()).split(" ")[0]);

  await status.getByRole("radio", { name: "Customer" }).click();
  await expect(page).toHaveURL(/status=customer/);
  await expect.poll(async () => new Set(await statuses())).toEqual(new Set(["Customer"]));
  const customers = await total();

  await status.getByRole("radio", { name: "Lead" }).click();
  await expect.poll(async () => new Set(await statuses())).toEqual(new Set(["Lead"]));
  const leads = await total();

  // The filter works with search: only leads whose details match.
  await page.getByRole("searchbox", { name: "Search contacts" }).fill("a");
  await expect(page).toHaveURL(/q=a/);
  await expect.poll(async () => new Set(await statuses())).toEqual(new Set(["Lead"]));

  await page.getByRole("searchbox", { name: "Search contacts" }).fill("");
  await expect(page).not.toHaveURL(/q=/);
  await status.getByRole("radio", { name: "All" }).click();
  await expect(page.getByText("80 contacts")).toBeVisible();
  expect(customers + leads).toBeLessThan(80);

  await page.getByRole("button", { name: "Next" }).click();
  await expect(page.getByText("Page 2 of 4")).toBeVisible();
});

test("deleting a contact keeps its deals with no main contact", async ({ page, api }) => {
  const org = await api.organization("Quarry Lane Builders");
  const contact = await api.contact("Mo Reyes", { organization_id: org.id });
  const deal = await api.deal("Site cabins", org.id, { contact_id: contact.id });
  await api.activity({ description: "Only about Mo", contact_id: contact.id });
  await api.activity({ description: "About Mo and the cabins", contact_id: contact.id, deal_id: deal.id });

  await page.goto("/contacts");
  await search(page, "Search contacts", "Mo Reyes");
  await row(page, "Mo Reyes").getByRole("button", { name: "Delete Mo Reyes" }).click();
  const confirm = page.getByRole("alertdialog");
  await expect(confirm).toContainText("The deal it's the main contact on will be kept, with no main contact.");
  await expect(confirm).toContainText("Its 1 activity will be deleted.");
  await expect(confirm).toContainText("1 activity also linked to a deal will stay with the deal.");
  await confirm.getByRole("button", { name: "Delete contact" }).click();
  await expect(page.getByText("No contacts match “Mo Reyes”")).toBeVisible();

  await page.goto(`/deals/${deal.id}`);
  await expect(page.getByText("No main contact.")).toBeVisible();
  const timeline = page.getByRole("list", { name: "Timeline" });
  await expect(timeline).toContainText("About Mo and the cabins");
  await expect(timeline).not.toContainText("Only about Mo");
});

test("a contact's page shows its organization, deals and timeline", async ({ page, api }) => {
  const org = await api.organization("Ferris Opticians");
  const contact = await api.contact("Iris Moon", { organization_id: org.id, email: "iris@ferris.com", job_title: "Owner" });
  await api.deal("Frame display", org.id, { contact_id: contact.id, stage: "qualified" });
  await api.activity({ description: "Met at the trade show", contact_id: contact.id, occurred_at: "2026-01-05T10:00" });

  await page.goto("/contacts");
  await search(page, "Search contacts", "Iris Moon");
  await row(page, "Iris Moon").getByRole("cell", { name: "Owner" }).click();
  await expect(page.getByRole("heading", { name: /Iris Moon/, level: 1 })).toBeVisible();
  await expect(page.getByRole("region", { name: "Organization" }).getByRole("link", { name: "Ferris Opticians" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Deals" }).getByRole("link", { name: "Frame display" })).toBeVisible();
  await expect(page.getByRole("list", { name: "Timeline" })).toContainText("Met at the trade show");
  await page.getByRole("region", { name: "Organization" }).getByRole("link", { name: "Ferris Opticians" }).click();
  await expect(page.getByRole("heading", { name: "Ferris Opticians", level: 1 })).toBeVisible();
});
