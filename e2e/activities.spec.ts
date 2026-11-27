import { dialog, expect, test } from "./fixtures";

test("log a note, call and email with a follow-up on a contact; newest first", async ({ page, api }) => {
  const contact = await api.contact("Tess Lowry");
  await page.goto(`/contacts/${contact.id}`);
  await expect(page.getByText("Nothing logged yet.")).toBeVisible();

  const entries: [string, string, string][] = [
    ["note", "Prefers email to calls", "2026-02-01T09:00"],
    ["call", "Discussed a spring start", "2026-02-03T11:30"],
    ["email", "Sent the price list", "2026-02-02T15:00"],
  ];
  for (const [type, description, when] of entries) {
    await page.getByRole("button", { name: "Log activity" }).click();
    await dialog(page).getByLabel("Type").selectOption(type);
    await dialog(page).getByLabel("What happened").fill(description);
    await dialog(page).getByLabel("Date and time").fill(when);
    if (type === "call") await dialog(page).getByLabel("Follow-up date").fill("2030-04-01");
    await dialog(page).getByRole("button", { name: "Log activity" }).click();
    await expect(dialog(page)).toBeHidden();
  }
  const timeline = page.getByRole("list", { name: "Timeline" });
  await expect(timeline.getByRole("listitem")).toHaveCount(3);
  await expect(timeline.getByRole("listitem").nth(0)).toContainText("Discussed a spring start");
  await expect(timeline.getByRole("listitem").nth(0)).toContainText("Follow-up: Due");
  await expect(timeline.getByRole("listitem").nth(1)).toContainText("Sent the price list");
  await expect(timeline.getByRole("listitem").nth(2)).toContainText("Prefers email to calls");
});

test("an activity on a deal naming a contact shows in both timelines; edit and delete it", async ({ page, api }) => {
  const org = await api.organization("Orchard Bikes");
  const contact = await api.contact("Cal Ng", { organization_id: org.id });
  const deal = await api.deal("Fleet servicing", org.id, { contact_id: contact.id });

  await page.goto(`/deals/${deal.id}`);
  await page.getByRole("button", { name: "Log activity" }).click();
  // The deal's main contact is chosen to start with (Concern 11).
  await expect(dialog(page).getByRole("combobox", { name: "Contact" })).toContainText("Cal Ng");
  await dialog(page).getByLabel("What happened").fill("Agreed the service schedule");
  await dialog(page).getByLabel("Follow-up date").fill("2030-05-01");
  await dialog(page).getByRole("button", { name: "Log activity" }).click();
  await expect(page.getByRole("list", { name: "Timeline" })).toContainText("Agreed the service schedule");
  await expect(page.getByRole("list", { name: "Timeline" }).getByRole("link", { name: "Cal Ng" })).toBeVisible();

  await page.goto(`/contacts/${contact.id}`);
  const timeline = page.getByRole("list", { name: "Timeline" });
  await expect(timeline).toContainText("Agreed the service schedule");
  await expect(timeline.getByRole("link", { name: "Fleet servicing" })).toBeVisible();

  await timeline.getByRole("button", { name: 'Edit "Agreed the service schedule"' }).click();
  await dialog(page).getByLabel("What happened").fill("Agreed a quarterly service schedule");
  await dialog(page).getByRole("button", { name: "Save changes" }).click();
  await expect(timeline).toContainText("Agreed a quarterly service schedule");

  await timeline.getByRole("button", { name: "Mark done" }).click();
  await expect(timeline).toContainText("Follow-up done");

  await timeline.getByRole("button", { name: 'Delete "Agreed a quarterly service schedule"' }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Delete activity" }).click();
  await expect(page.getByText("Nothing logged yet.")).toBeVisible();
  await page.goto(`/deals/${deal.id}`);
  await expect(page.getByRole("list", { name: "Timeline" })).toHaveCount(0);
});

test("a stage change adds an entry that can't be edited or deleted", async ({ page, api }) => {
  const org = await api.organization("Stage Co");
  const deal = await api.deal("Stage test", org.id, { stage: "proposal" });
  await page.goto(`/deals/${deal.id}`);
  await page.getByRole("button", { name: "Edit deal" }).click();
  await dialog(page).getByLabel("Stage").selectOption("negotiation");
  await dialog(page).getByRole("button", { name: "Save changes" }).click();
  const entry = page.getByRole("list", { name: "Timeline" }).getByRole("listitem").first();
  await expect(entry).toContainText("Moved from Proposal to Negotiation");
  await expect(entry.getByRole("button")).toHaveCount(0);
});
