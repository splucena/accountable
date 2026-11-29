import { dialog, expect, test, type Api } from "./fixtures";
import type { Locator, Page } from "@playwright/test";

function column(page: Page, stage: string): Locator {
  return page.locator(`section[data-stage="${stage}"]`);
}

function card(page: Page, name: string): Locator {
  return page.locator(".card", { hasText: name }).first();
}

async function cardNames(page: Page, stage: string): Promise<string[]> {
  return column(page, stage).locator(".card .n").allInnerTexts();
}

/** Drag with small mouse steps, as dnd-kit needs, dropping above or below the target. */
async function drag(page: Page, source: Locator, target: Locator, where: "above" | "below" | "into" = "into") {
  const from = (await source.boundingBox())!;
  const to = (await target.boundingBox())!;
  await page.mouse.move(from.x + from.width / 2, from.y + 20);
  await page.mouse.down();
  await page.mouse.move(from.x + from.width / 2, from.y + 32, { steps: 4 });
  const y = where === "above" ? to.y + 8 : where === "below" ? to.y + to.height - 8 : to.y + Math.min(40, to.height / 2);
  await page.mouse.move(to.x + to.width / 2, y, { steps: 18 });
  await page.waitForTimeout(150);
  await page.mouse.move(to.x + to.width / 2, y + (where === "above" ? -2 : 2), { steps: 2 });
  await page.mouse.up();
}

async function seedColumn(api: Api) {
  const org = await api.organization("Drag Co");
  // Added in this order, so the board shows them C1 on top, then B1, then A1.
  await api.deal("A1 lanyards", org.id, { stage: "proposal", value: 1000 });
  await api.deal("B1 badges", org.id, { stage: "proposal", value: 2000 });
  await api.deal("C1 banners", org.id, { stage: "proposal", value: 3000 });
  return org;
}

test("dragging a card to another column changes its stage and probability, shown in the Deals table", async ({ page, api }) => {
  const org = await api.organization("Moveable Ltd");
  await api.deal("Movable feast", org.id, { stage: "new", value: 20000 });
  await page.goto("/pipeline");
  const openValue = await page.getByTestId("open-expected").innerText();
  const qualifiedCount = Number(await column(page, "qualified").getByTestId("column-count").innerText());

  await drag(page, card(page, "Movable feast"), column(page, "qualified").locator(".card").first(), "above");

  // The figures change as soon as the card drops (R35).
  await expect(column(page, "qualified").getByTestId("column-count")).toHaveText(String(qualifiedCount + 1));
  await expect(page.getByTestId("open-expected")).not.toHaveText(openValue);
  await expect(column(page, "qualified")).toContainText("Movable feast");
  await expect(card(page, "Movable feast")).toContainText("25%");

  await page.goto("/deals?q=Movable");
  const row = page.getByRole("row").filter({ hasText: "Movable feast" });
  await expect(row).toContainText("Qualified");
  await expect(row).toContainText("25%");
  await page.goto("/pipeline");
  await expect(column(page, "qualified")).toContainText("Movable feast");
});

test("a card can be dropped higher or lower in its own column, and the order survives a reload", async ({ page, api }) => {
  await seedColumn(api);
  await page.goto("/pipeline");
  const ours = async () => (await cardNames(page, "proposal")).filter((n) => /^[ABC]1 /.test(n));
  await expect.poll(ours).toEqual(["C1 banners", "B1 badges", "A1 lanyards"]);

  await drag(page, card(page, "C1 banners"), card(page, "A1 lanyards"), "below");
  await expect.poll(ours).toEqual(["B1 badges", "A1 lanyards", "C1 banners"]);
  await page.waitForLoadState("networkidle");
  await page.reload();
  await expect.poll(ours).toEqual(["B1 badges", "A1 lanyards", "C1 banners"]);

  await drag(page, card(page, "A1 lanyards"), card(page, "B1 badges"), "above");
  await expect.poll(ours).toEqual(["A1 lanyards", "B1 badges", "C1 banners"]);
  await page.waitForLoadState("networkidle");
  await page.reload();
  await expect.poll(ours).toEqual(["A1 lanyards", "B1 badges", "C1 banners"]);
});

test("a card can be moved with the keyboard", async ({ page, api }) => {
  const org = await api.organization("Keys Ltd");
  await api.deal("Keyboard deal", org.id, { stage: "qualified", value: 5000 });
  await page.goto("/pipeline");
  const target = card(page, "Keyboard deal");
  await target.focus();
  await page.keyboard.press("Space");
  await page.waitForTimeout(150);
  await page.keyboard.press("ArrowRight");
  await page.waitForTimeout(250);
  await page.keyboard.press("Space");
  await expect(column(page, "proposal")).toContainText("Keyboard deal");
  await expect(card(page, "Keyboard deal")).toContainText("50%");
  await page.waitForLoadState("networkidle");
  await page.reload();
  await expect(column(page, "proposal")).toContainText("Keyboard deal");

  // Enter opens the deal (R36).
  await card(page, "Keyboard deal").focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { name: /Keyboard deal/, level: 1 })).toBeVisible();
});

test("adding a deal in a column starts it at that stage, on top", async ({ page }) => {
  await page.goto("/pipeline");
  await page.getByRole("button", { name: "Add deal in Negotiation" }).click();
  await expect(dialog(page).getByLabel("Stage")).toHaveValue("negotiation");
  await expect(dialog(page).getByLabel("Probability of close")).toHaveValue("75");
  await dialog(page).getByLabel("Name").fill("Column-added deal");
  await dialog(page).getByRole("combobox", { name: "Organization" }).click();
  await page.getByRole("textbox", { name: /^Search/ }).fill("Corbel");
  await page.getByRole("option", { name: /Corbel Software/ }).click();
  await dialog(page).getByLabel("Value").fill("15000");
  await dialog(page).getByRole("button", { name: "Add deal" }).click();
  await expect(dialog(page)).toBeHidden();
  await expect.poll(() => cardNames(page, "negotiation").then((n) => n[0])).toBe("Column-added deal");
});

test("late cards stand out, and clicking a card opens the deal", async ({ page }) => {
  await page.goto("/pipeline");
  const late = page.locator(".card.late");
  await expect(late.first()).toBeVisible(); // the board loads after the page does
  expect(await late.count()).toBeGreaterThanOrEqual(4);
  await expect(late.first().getByText("Late", { exact: true })).toBeVisible();
  const name = await late.first().locator(".n").innerText();
  await late.first().click();
  await expect(page.getByRole("heading", { name: new RegExp(name), level: 1 })).toBeVisible();
});

test("Won and Lost show the latest 50 cards with Show all", async ({ page, api }) => {
  const org = await api.organization("Busy Winner");
  for (let i = 0; i < 30; i++) {
    const deal = await api.deal(`Extra win ${i}`, org.id, { stage: "negotiation" });
    await api.post(`/deals/${deal.id}/move`, { stage: "won" });
  }
  await page.goto("/pipeline");
  await expect(column(page, "won").getByTestId("column-count")).toHaveText("54");
  await expect(column(page, "won").locator(".card")).toHaveCount(50);
  await column(page, "won").getByRole("button", { name: "Show all 54" }).click();
  await expect(column(page, "won").locator(".card")).toHaveCount(54);
});

test("if the save fails, the card goes back and a message says so", async ({ page, api, consoleProblems }) => {
  const org = await api.organization("Fragile Ltd");
  await api.deal("Fragile deal", org.id, { stage: "new", value: 7000 });
  await page.route("**/api/deals/*/move", (route) =>
    route.fulfill({ status: 500, contentType: "application/json", body: JSON.stringify({ detail: "The database is busy." }) }),
  );
  await page.goto("/pipeline");
  const newCount = await column(page, "new").getByTestId("column-count").innerText();
  await drag(page, card(page, "Fragile deal"), column(page, "proposal").locator(".card").first(), "above");
  await expect(page.getByRole("status", { name: "Messages" })).toContainText("Fragile deal couldn't be moved, so it's back where it was.");
  await expect(column(page, "new")).toContainText("Fragile deal");
  await expect(column(page, "proposal")).not.toContainText("Fragile deal");
  await expect(column(page, "new").getByTestId("column-count")).toHaveText(newCount);
  // The failed request is expected here; anything else in the console still fails the test.
  const expected = consoleProblems.filter((p) => p.includes("status of 500"));
  expect(expected).toHaveLength(1);
  consoleProblems.splice(0, consoleProblems.length, ...consoleProblems.filter((p) => !p.includes("status of 500")));
});
