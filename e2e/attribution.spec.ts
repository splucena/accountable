import { expect, test } from "./fixtures";

const ALICE = "alice@example.com";
const BOB = "bob@example.com";

test.use({ person: ALICE });

test("sample records show Sample data, in place of an email", async ({ page }) => {
  await page.goto("/organizations/1");
  await expect(page.getByText(/^Added by Sample data on /)).toBeVisible();
  await page.goto("/deals/1");
  await expect(page.getByText(/^Added by Sample data on /)).toBeVisible();
  await expect(page.getByRole("list", { name: "Timeline" }).getByText("by Sample data").first()).toBeVisible();
});

test("a record shows who added it, and who last changed it once someone has", async ({ page, api, apiAs }) => {
  const org = await api.organization("Shared Ledger Ltd");
  await page.goto(`/organizations/${org.id}`);
  await expect(page.getByText(`Added by ${ALICE} on `)).toBeVisible();
  await expect(page.getByText(/Last changed by/)).toHaveCount(0);

  const bob = await apiAs(BOB);
  await bob.put(`/organizations/${org.id}`, { name: "Shared Ledger Ltd", industry: "Finance" });
  await page.reload();
  await expect(page.getByText(`Added by ${ALICE} on `)).toBeVisible();
  await expect(page.getByText(`Last changed by ${BOB} on `)).toBeVisible();
});

test("a logged activity, a stage change and the new customer are attributed", async ({ page, api, apiAs }) => {
  const org = await api.organization("Attribution Co");
  const contact = await api.contact("Casey Moore", { organization_id: org.id });
  const deal = await api.deal("Attribution deal", org.id, { contact_id: contact.id, stage: "proposal" });
  await api.activity({ description: "Sent the proposal", contact_id: contact.id, deal_id: deal.id });

  const bob = await apiAs(BOB);
  await bob.post(`/deals/${deal.id}/move`, { stage: "won" });

  await page.goto(`/deals/${deal.id}`);
  const dealTimeline = page.getByRole("list", { name: "Timeline" });
  await expect(dealTimeline.locator("li", { hasText: "Sent the proposal" }).getByText(`by ${ALICE}`)).toBeVisible();
  await expect(dealTimeline.locator("li", { hasText: "Moved from Proposal to Won" }).getByText(`by ${BOB}`)).toBeVisible();
  await expect(page.getByText(`Last changed by ${BOB} on `)).toBeVisible();

  await page.goto(`/contacts/${contact.id}`);
  const contactTimeline = page.getByRole("list", { name: "Timeline" });
  await expect(contactTimeline.locator("li", { hasText: "Status changed from" }).getByText(`by ${BOB}`)).toBeVisible();
  await expect(page.getByText(`Last changed by ${BOB} on `)).toBeVisible();
});
