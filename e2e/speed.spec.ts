import { dialog, expect, test } from "./fixtures";

// With the sample data, each screen loads and each main action responds in under a second (criterion 8).
const LIMIT = 1000;

async function timed(action: () => Promise<unknown>): Promise<number> {
  const start = Date.now();
  await action();
  return Date.now() - start;
}

test("each screen loads in under a second", async ({ page }) => {
  // Moving between screens inside the app, as someone does all day. A full browser reload in
  // development also downloads Vite's unbundled modules, which says nothing about the app.
  await page.goto("/");
  await expect(page.getByTestId("open-pipeline")).toBeVisible();
  const nav = page.getByRole("navigation", { name: "Main" });
  const screens: [string, () => Promise<void>][] = [
    ["Pipeline", () => expect(page.locator(".card").first()).toBeVisible()],
    ["Deals", () => expect(page.getByText("60 deals")).toBeVisible()],
    ["Contacts", () => expect(page.getByText("80 contacts")).toBeVisible()],
    ["Organizations", () => expect(page.getByText("25 organizations")).toBeVisible()],
    ["Dashboard", () => expect(page.getByTestId("deals-won-chart").locator(".recharts-bar-rectangle").first()).toBeVisible()],
  ];
  for (const [name, ready] of screens) {
    const ms = await timed(async () => {
      await nav.getByRole("link", { name }).click();
      await ready();
    });
    expect(ms, `${name} took ${ms} ms`).toBeLessThan(LIMIT);
  }
  await nav.getByRole("link", { name: "Deals" }).click();
  await expect(page.getByText("60 deals")).toBeVisible();
  const recordMs = await timed(async () => {
    await page.locator("tbody tr").first().locator("td").nth(3).click();
    await expect(page.getByRole("list", { name: "Timeline" }).or(page.getByText("Nothing logged yet."))).toBeVisible();
  });
  expect(recordMs, `a deal's page took ${recordMs} ms`).toBeLessThan(LIMIT);
});

test("main actions respond in under a second", async ({ page }) => {
  await page.goto("/contacts");
  await expect(page.getByText("80 contacts")).toBeVisible();

  const searchMs = await timed(async () => {
    await page.getByRole("searchbox", { name: "Search contacts" }).fill("Diego");
    await expect(page.locator("tbody tr").first()).toContainText("Diego");
  });
  expect(searchMs).toBeLessThan(LIMIT);

  const sortMs = await timed(async () => {
    await page.getByRole("columnheader", { name: "Email" }).getByRole("button").click();
    await expect(page.getByRole("columnheader", { name: "Email" })).toHaveAttribute("aria-sort", "ascending");
  });
  expect(sortMs).toBeLessThan(LIMIT);

  await page.getByRole("button", { name: "Add contact" }).click();
  await dialog(page).getByLabel("Name").fill("Speedy Gonzalez");
  const saveMs = await timed(async () => {
    await dialog(page).getByRole("button", { name: "Add contact" }).click();
    await expect(dialog(page)).toBeHidden();
  });
  expect(saveMs).toBeLessThan(LIMIT);
});
