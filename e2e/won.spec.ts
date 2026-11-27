import { expect, test } from "./fixtures";

test("dragging a deal to Won makes its main contact a customer, and the dashboard changes", async ({ page, api }) => {
  const org = await api.organization("Victory Ventures");
  const contact = await api.contact("Wendy Winner", { organization_id: org.id, status: "qualified" });
  await api.deal("Trophy cabinet", org.id, { contact_id: contact.id, stage: "negotiation", value: 42000 });

  const before = await api.get<{ figures: { won_this_month: number; deals_won_this_month: number } }>("/dashboard");

  await page.goto("/pipeline");
  const source = page.locator(".card", { hasText: "Trophy cabinet" });
  const target = page.locator('section[data-stage="won"] .card').first();
  const from = (await source.boundingBox())!;
  const to = (await target.boundingBox())!;
  await page.mouse.move(from.x + from.width / 2, from.y + 20);
  await page.mouse.down();
  await page.mouse.move(from.x + from.width / 2, from.y + 32, { steps: 4 });
  await page.mouse.move(to.x + to.width / 2, to.y + 8, { steps: 18 });
  await page.waitForTimeout(150);
  await page.mouse.move(to.x + to.width / 2, to.y + 6, { steps: 2 });
  await page.mouse.up();
  await expect(page.locator('section[data-stage="won"]')).toContainText("Trophy cabinet");
  await page.waitForLoadState("networkidle");

  await page.goto(`/contacts/${contact.id}`);
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Customer");
  await expect(page.getByRole("list", { name: "Timeline" })).toContainText(
    "Status changed from Qualified to Customer, after Trophy cabinet was won",
  );

  await page.goto("/");
  const wonThisMonth = before.figures.won_this_month + 42000;
  await expect(page.getByTestId("won-this-month")).toHaveText(`$${wonThisMonth.toLocaleString("en-US")}`);
  await expect(page.getByTestId("deals-won-this-month")).toHaveText(String(before.figures.deals_won_this_month + 1));
  await expect(page.getByRole("region", { name: "Recent activity" })).toContainText("Moved from Negotiation to Won");
});
