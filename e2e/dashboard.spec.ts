import { dialog, expect, test } from "./fixtures";
import type { Page } from "@playwright/test";

const money = (value: number) => `$${value.toLocaleString("en-US")}`;

interface DashboardData {
  figures: {
    open_value: number;
    open_expected: number;
    open_count: number;
    late_count: number;
    won_this_month: number;
    deals_won_this_month: number;
  };
  months: { deals: number }[];
  follow_ups: Record<string, unknown[]>;
}

async function lane(page: Page, name: string) {
  return page.getByRole("region", { name });
}

test("the figures match the API's data, and every chart is drawn", async ({ page, api }) => {
  const data = await api.get<DashboardData>("/dashboard");
  await page.goto("/");
  await expect(page.getByTestId("open-pipeline")).toHaveText(money(data.figures.open_value));
  await expect(page.getByTestId("expected-revenue")).toHaveText(money(data.figures.open_expected));
  await expect(page.getByTestId("won-this-month")).toHaveText(money(data.figures.won_this_month));
  await expect(page.getByTestId("deals-won-this-month")).toHaveText(String(data.figures.deals_won_this_month));
  await expect(page.getByText(`${data.figures.open_count} deals · ${data.figures.late_count} late`)).toBeVisible();

  // The line chart, the bar chart, the pipeline visual and the funnel with its Lost category.
  await expect(page.getByTestId("revenue-chart").locator("path.recharts-area-curve")).toHaveCount(1);
  const bars = page.getByTestId("deals-won-chart").locator(".recharts-bar-rectangle");
  await expect(bars).toHaveCount(data.months.filter((m) => m.deals > 0).length);
  await expect(page.getByTestId("deals-won-total")).toContainText(String(data.months.reduce((s, m) => s + m.deals, 0)));
  await expect(page.getByRole("img", { name: "Open pipeline split by stage" }).locator("div")).toHaveCount(4);
  await expect(page.getByTestId("funnel").locator("path")).toHaveCount(5);
  await expect(page.getByTestId("lost")).toContainText("At Proposal");

  await page.getByRole("button", { name: "Deals", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Deals won", exact: true }).first()).toBeVisible();

  await expect(page.getByRole("region", { name: "Recent activity" }).getByRole("listitem")).toHaveCount(10);
  for (const name of ["Overdue", "Due today", "Coming up"]) {
    const count = data.follow_ups[{ Overdue: "overdue", "Due today": "today", "Coming up": "upcoming" }[name]!].length;
    await expect((await lane(page, name)).locator("article")).toHaveCount(count);
  }
});

test("a new follow-up shows in the right lane and leaves when marked done", async ({ page, api }) => {
  const contact = await api.contact("Fen Follow");
  await page.goto(`/contacts/${contact.id}`);
  await page.getByRole("button", { name: "Log activity" }).click();
  await dialog(page).getByLabel("What happened").fill("Call Fen about the renewal");
  const today = await api.get<{ today: string }>("/dashboard").then((d) => d.today);
  await dialog(page).getByLabel("Follow-up date").fill(today);
  await dialog(page).getByRole("button", { name: "Log activity" }).click();
  await expect(dialog(page)).toBeHidden();

  await page.getByRole("link", { name: "Dashboard" }).click();
  const dueToday = await lane(page, "Due today");
  const card = dueToday.locator("article", { hasText: "Call Fen about the renewal" });
  await expect(card).toBeVisible();
  await expect(card.getByRole("link", { name: "Fen Follow" })).toBeVisible();
  await card.getByRole("button", { name: /Mark .* done/ }).click();
  await expect(card).toHaveCount(0);
  await page.reload();
  await expect((await lane(page, "Due today")).getByText("Call Fen about the renewal")).toHaveCount(0);
});

test("recent activity links to its records", async ({ page }) => {
  await page.goto("/");
  const recent = page.getByRole("region", { name: "Recent activity" });
  const link = recent.getByRole("link").filter({ hasNotText: "View deals" }).first();
  const name = await link.innerText();
  await link.click();
  await expect(page.getByRole("heading", { level: 1 })).toContainText(name);
});
